/**
 * Registration, login, logout, re-authentication and password change (SPEC 5.2–5.6, 5.10).
 * The server never sees the password or any unencrypted private key.
 */
import { owlOrderOf } from '@posteulen/shared/game/owl-order.ts';
import { DEFAULT_LANGUAGE, isLanguage } from '@posteulen/shared/i18n.ts';
import { hasKemKey } from '../accounts/kem.ts';
import { giftAgainAt, giftBlockOf } from '../accounts/stats.ts';
import { giftHolidayAt } from '@posteulen/shared/game/holidays.ts';
import { dailyWage } from '@posteulen/shared/game/gold.ts';
import * as opaque from '@serenity-kit/opaque';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ACCOUNT, GOLD, LETTER, TIME, TWO_FACTOR } from '@posteulen/shared/constants.ts';
import { privilegeOf } from '../gold/privilege.ts';
import { fromBase64Url, toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { isLand, roundHome } from '@posteulen/shared/map/landmask.ts';
import { checkUserName, normalizeName } from '@posteulen/shared/names.ts';
import {
  LoginFinish,
  LoginStart,
  LoginTwoFactor,
  PasswordFinish,
  PasswordStart,
  ReauthFinish,
  ReauthStart,
  TwoFactorDisable,
  TwoFactorEnable,
  TwoFactorSetup,
  RegisterFinish,
  RegisterStart,
  type LoginStartResponse,
} from '@posteulen/shared/schemas/auth.ts';
import type { Context } from '../context.ts';
import { vacationView } from '../owls/vacation.ts';
import { clutchNotice } from '../owls/clutch-notice.ts';
import { HttpError, parse, emptyBody } from '../http/errors.ts';
import { hmac, randomId, utcDay } from '../security/ids.ts';
import { addSystemMessage } from '../messages/system.ts';
import { cancelDeletion } from '../accounts/lifecycle.ts';
import { createBots } from '../bots/service.ts';
import { scheduleDonations } from '../messages/periodic.ts';
import { accountClientKey, clientKey, TOR_CLIENT_KEY, TOR_LOGIN_KEY } from '../security/ip.ts';
import { footerOnionLink, instanceLinks } from '../ops/tor.ts';
import { cachedInstanceStats, webHost } from '../accounts/instance.ts';
import { effectiveRegistrationMode, inviteHmac, findValidInvite } from '../admin/settings.ts';
import { checkPublicKeys, checkRegistrationRecord, opaqueStep } from './opaque-guard.ts';
import {
  checkSecondFactor,
  countTicketTry,
  disableTwoFactor,
  finishSetup,
  startSetup,
  twoFactorActive,
  twoFactorStatus,
  userSubject,
} from './two-factor.ts';
import {
  clearSessionCookie,
  userCookieSpec,
  createUserSession,
  requireUser,
  renewCookie,
  resolveSession,
  setSessionCookie,
  userOf,
} from './sessions.ts';

const ATTEMPT_TTL = TIME.MINUTE;

function limit(
  ctx: Context,
  limiter: 'general' | 'expensive' | 'registration',
  request: FastifyRequest,
): string {
  const ip = clientKey(request);
  // v1.0: over Tor all visitors share one key. With the tight budget for expensive requests a
  // single person could keep everybody from signing in – so sign-in requests over Tor have a
  // budget of their own, as generous as the general one; every Tor login needs the captcha.
  const wait =
    limiter === 'expensive' && request.viaTor
      ? ctx.limits.general.hit(TOR_LOGIN_KEY, ctx.now())
      : ctx.limits[limiter].hit(ip, ctx.now());
  if (wait > 0)
    throw new HttpError(429, 'rate_limited', { retryAfterSeconds: Math.ceil(wait / 1000) });
  return ip;
}

/** Expensive requests of a signed-in account: per address, over Tor per account (v1.0). */
function accountLimit(ctx: Context, request: FastifyRequest): string {
  const wait = ctx.limits.expensive.hit(accountClientKey(request, userOf(request).id), ctx.now());
  if (wait > 0)
    throw new HttpError(429, 'rate_limited', { retryAfterSeconds: Math.ceil(wait / 1000) });
  return clientKey(request);
}

/** Deterministic credential ID for unknown names, in the format of real user IDs (SPEC 5.3). */
export function fakeCredentialId(ctx: Context, nameKey: string): string {
  return hmac(ctx.keys.fakeCredential, nameKey).subarray(0, 16).toString('base64url');
}

export function nameLocked(ctx: Context, nameKey: string, now: number): boolean {
  const row = ctx.db.get(
    'SELECT 1 FROM name_locks WHERE hmac = ? AND expires_on >= ?',
    hmac(ctx.keys.nameLock, nameKey),
    utcDay(now),
  );
  return row !== undefined;
}

interface Throttle {
  readonly status: 'wait' | 'captcha_required';
  readonly retryAfterSeconds?: number;
}

/**
 * Same rules for every name, known or not (SPEC 5.10). An attempt that may go on is counted as a
 * failure right here, in the same step as the last look at the waiting time (v3.3.4) – so no
 * number of requests sent at the same time gets past it. A completed login takes it back (D-19).
 *
 * v1.0: over Tor all visitors share one address key. Its waiting time would let a single person
 * lock everybody out, so there the shared key never waits – instead every login over Tor needs
 * the captcha. The waiting time per name protects against guessing as before.
 */
async function loginThrottle(
  ctx: Context,
  keys: { name: string; ip: string; admin?: boolean; panel?: 'admin' | 'bots' },
  altcha: Parameters<Context['altcha']['verify']>[0] | undefined,
): Promise<Throttle | null> {
  // v0.8: admin panel and bots control centre each have their own guard.
  const nameGuard = keys.panel
    ? ctx.guards[keys.panel]
    : keys.admin
      ? ctx.guards.admin
      : ctx.guards.names;
  const tor = keys.ip === TOR_CLIENT_KEY;
  const waiting = (): Throttle | null => {
    const now = ctx.now();
    const wait = Math.max(
      nameGuard.waitMs(keys.name, now),
      tor ? 0 : ctx.guards.ips.waitMs(keys.ip, now),
    );
    return wait > 0 ? { status: 'wait', retryAfterSeconds: Math.ceil(wait / 1000) } : null;
  };
  const admit = (): Throttle | null => {
    const wait = waiting();
    if (wait) return wait;
    nameGuard.fail(keys.name, ctx.now());
    ctx.guards.ips.fail(keys.ip, ctx.now());
    return null;
  };
  const before = waiting();
  if (before) return before;
  const now = ctx.now();
  const needsCaptcha =
    tor ||
    nameGuard.captchaRequired(keys.name, now) ||
    ctx.guards.ips.captchaRequired(keys.ip, now);
  if (!needsCaptcha) return admit();
  if (!(altcha && (await ctx.altcha.verify(altcha, now)))) return { status: 'captcha_required' };
  // v0.6.1: requests sent at the same time may have counted failures while the solution was
  // checked – without this second look they would all pass the waiting time.
  return admit();
}

export { loginThrottle };

export function registerUserRoutes(app: FastifyInstance, ctx: Context): void {
  const spec = userCookieSpec(ctx.config);
  const authenticated = requireUser(ctx, spec);

  app.get('/api/registration', async (request) => {
    limit(ctx, 'general', request);
    return { mode: effectiveRegistrationMode(ctx, ctx.now()) };
  });

  // v0.9: target of the footer link „Tor-Netz“ – only once Tor is set up and running (SPEC 8.1).
  app.get('/api/onion', async (request) => {
    limit(ctx, 'general', request);
    return { url: footerOnionLink(ctx, request.viaTor) };
  });

  // v1.3.2: "Über diese Instanz" on the start page and the address of the app on the web (8.1).
  const instance = cachedInstanceStats(ctx);
  app.get('/api/instance', async (request) => {
    limit(ctx, 'general', request);
    // v1.4: the six addresses – start page, admin panel, bots control centre, web and Tor.
    return { host: webHost(ctx), stats: instance(ctx.now()), links: instanceLinks(ctx) };
  });

  app.get('/api/altcha/challenge', async (request) => {
    limit(ctx, 'expensive', request);
    return ctx.altcha.create(ctx.now());
  });

  // ── Registrierung (SPEC 5.2) ──
  app.post('/api/register/start', async (request) => {
    limit(ctx, 'registration', request);
    const body = parse(RegisterStart, request.body);
    const now = ctx.now();
    const mode = effectiveRegistrationMode(ctx, now);
    if (mode === 'closed') throw new HttpError(403, 'registration_closed');
    let invite: Buffer | null = null;
    if (mode === 'invite') {
      if (!body.inviteCode) throw new HttpError(403, 'invite_invalid');
      invite = inviteHmac(ctx, body.inviteCode);
      if (!findValidInvite(ctx, invite, now)) throw new HttpError(403, 'invite_invalid');
    }
    if (!(await ctx.altcha.verify(body.altcha, now))) throw new HttpError(400, 'captcha_invalid');
    const name = checkUserName(body.name);
    if (typeof name === 'string') throw new HttpError(400, `name_${name}`);
    const taken =
      ctx.db.get('SELECT 1 FROM users WHERE name_key = ?', name.key) !== undefined ||
      // v0.8: nobody may be called like a bot of the control centre.
      ctx.db.get('SELECT 1 FROM central_bots WHERE name_key = ?', name.key) !== undefined ||
      nameLocked(ctx, name.key, now) ||
      ctx.reservations.values(now).some((r) => r.key === name.key);
    if (taken) throw new HttpError(409, 'name_unavailable');

    const userId = randomId();
    const reservationId = randomId();
    // Before the reservation: a malformed request reserves nothing (v0.6.1).
    const { registrationResponse } = opaqueStep(() =>
      opaque.server.createRegistrationResponse({
        serverSetup: ctx.secrets.opaqueServerSetup,
        userIdentifier: userId,
        registrationRequest: body.registrationRequest,
      }),
    );
    ctx.reservations.set(
      reservationId,
      { userId, display: name.display, key: name.key, inviteHmac: invite },
      ACCOUNT.REGISTRATION_RESERVATION_MINUTES * TIME.MINUTE,
      now,
    );
    return { reservationId, userId, registrationResponse };
  });

  app.post('/api/register/finish', async (request, reply) => {
    limit(ctx, 'expensive', request);
    const body = parse(RegisterFinish, request.body);
    const now = ctx.now();
    const reservation = ctx.reservations.get(body.reservationId, now);
    if (!reservation) throw new HttpError(410, 'reservation_expired');
    const { latE2, lonE2 } = roundHome(body.home.lat, body.home.lon);
    if (!isLand(ctx.landMask, latE2 / 100, lonE2 / 100)) throw new HttpError(400, 'home_invalid');
    // v0.6.1: only usable records and keys are stored (no broken accounts).
    checkRegistrationRecord(
      ctx.secrets.opaqueServerSetup,
      reservation.userId,
      body.registrationRecord,
    );
    await checkPublicKeys(fromBase64Url(body.ed25519Public), fromBase64Url(body.x25519Public));

    const today = utcDay(now);
    const token = ctx.db.transaction(() => {
      if (
        ctx.db.get(
          'SELECT 1 FROM users WHERE name_key = ? UNION SELECT 1 FROM central_bots WHERE name_key = ?',
          reservation.key,
          reservation.key,
        )
      ) {
        throw new HttpError(409, 'name_unavailable');
      }
      if (reservation.inviteHmac) {
        const used = ctx.db.run(
          'DELETE FROM invite_codes WHERE hmac = ? AND expires_at > ?',
          reservation.inviteHmac,
          now,
        );
        if (used.changes !== 1) throw new HttpError(403, 'invite_invalid');
      } else if (effectiveRegistrationMode(ctx, now) !== 'open') {
        throw new HttpError(403, 'registration_closed');
      }
      ctx.db.run(
        `INSERT INTO users (id, name_display, name_key, created_on, opaque_record, ed25519_pub, x25519_pub,
                            key_format, wrapped_master_key, private_keys, home_lat, home_lon,
                            home_changed_on, gold, last_active_date, language, via_onion,
                            letter_retention_days)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        reservation.userId,
        reservation.display,
        reservation.key,
        today,
        body.registrationRecord,
        fromBase64Url(body.ed25519Public),
        fromBase64Url(body.x25519Public),
        body.keyPackage.format,
        fromBase64Url(body.keyPackage.wrappedMasterKey),
        fromBase64Url(body.keyPackage.privateKeys),
        latE2,
        lonE2,
        today,
        GOLD.START,
        today,
        body.language ?? DEFAULT_LANGUAGE,
        // v1.1: created through the onion service (admin statistics only, SPEC 13).
        request.viaTor === true ? 1 : 0,
        // v1.3.1: new accounts keep letters 180 days (older accounts keep their choice, 8.4.1).
        LETTER.RETENTION_DEFAULT_DAYS,
      );
      ctx.db.run(
        "UPDATE stats_counters SET value = value + 1 WHERE key = 'accounts_created_total'",
      );
      // Three own bots, the Erklärbär's first letter already in the box (SPEC 10, D-50).
      createBots(ctx, reservation.userId, now);
      // A friendly request for donations every five weeks (v0.3).
      scheduleDonations(ctx, reservation.userId, now);
      // Automatic login: the session is created in the same transaction (SPEC 5.2 step 6).
      return createUserSession(ctx.db, reservation.userId, now);
    });
    ctx.reservations.delete(body.reservationId);
    setSessionCookie(reply, spec, token);
    return { userId: reservation.userId, profile: profileOf(ctx, reservation.userId) };
  });

  // ── Anmeldung (SPEC 5.3) ──
  app.post('/api/login/start', async (request): Promise<LoginStartResponse> => {
    const ip = limit(ctx, 'expensive', request);
    const body = parse(LoginStart, request.body);
    const nameKey = normalizeName(body.name);
    const throttle = await loginThrottle(ctx, { name: nameKey, ip }, body.altcha);
    if (throttle) return throttle as LoginStartResponse;
    const now = ctx.now();
    const user = ctx.db.get<{ id: string; opaque_record: string }>(
      "SELECT id, opaque_record FROM users WHERE name_key = ? AND state != 'deleting'",
      nameKey,
    );
    const { serverLoginState, loginResponse } = opaqueStep(() =>
      opaque.server.startLogin({
        serverSetup: ctx.secrets.opaqueServerSetup,
        userIdentifier: user?.id ?? fakeCredentialId(ctx, nameKey),
        registrationRecord: user?.opaque_record ?? null,
        startLoginRequest: body.startLoginRequest,
      }),
    );
    const attemptId = randomId();
    ctx.attempts.set(
      attemptId,
      {
        kind: 'user',
        userId: user?.id ?? null,
        nameKey,
        ipKey: ip,
        serverLoginState,
        record: user?.opaque_record ?? null,
      },
      ATTEMPT_TTL,
      now,
    );
    return { status: 'ok', attemptId, loginResponse };
  });

  app.post('/api/login/finish', async (request, reply) => {
    limit(ctx, 'expensive', request);
    const body = parse(LoginFinish, request.body);
    const now = ctx.now();
    const attempt = ctx.attempts.take(body.attemptId, now);
    if (!attempt || attempt.kind !== 'user') throw new HttpError(401, 'login_failed');
    try {
      opaque.server.finishLogin({
        serverLoginState: attempt.serverLoginState,
        finishLoginRequest: body.finishLoginRequest,
      });
    } catch {
      throw new HttpError(401, 'login_failed');
    }
    if (attempt.userId === null || attempt.record === null)
      throw new HttpError(401, 'login_failed');
    // v1.4.3: with a second factor the password alone opens nothing yet – the login waits for a
    // code (SPEC 5.11). Until then it still counts as a failure (D-19).
    if (twoFactorActive(ctx, userSubject(attempt.userId))) {
      const current = ctx.db.get<{ opaque_record: string }>(
        "SELECT opaque_record FROM users WHERE id = ? AND state != 'deleting'",
        attempt.userId,
      );
      if (current?.opaque_record !== attempt.record) throw new HttpError(401, 'login_failed');
      const ticket = randomId();
      ctx.twoFactorTickets.set(
        ticket,
        {
          subject: userSubject(attempt.userId),
          userId: attempt.userId,
          nameKey: attempt.nameKey,
          ipKey: attempt.ipKey,
          record: attempt.record,
          tries: 0,
        },
        TWO_FACTOR.TICKET_MINUTES * TIME.MINUTE,
        now,
      );
      return { twoFactor: true, ticket };
    }
    return completeLogin(attempt.userId, attempt.nameKey, attempt.ipKey, attempt.record, reply);
  });

  // v1.4.3: second step of a login with a second factor (SPEC 5.11).
  app.post('/api/login/two-factor', async (request, reply) => {
    limit(ctx, 'expensive', request);
    const body = parse(LoginTwoFactor, request.body);
    const now = ctx.now();
    const ticket = ctx.twoFactorTickets.get(body.ticket, now);
    if (!ticket || ticket.userId === null) throw new HttpError(401, 'login_failed');
    countTicketTry(ctx, body.ticket, ticket);
    const matched = await checkSecondFactor(
      ctx,
      ticket.subject as `user:${string}`,
      body.code,
      now,
    );
    if (!matched) {
      ctx.guards.names.fail(ticket.nameKey, now);
      throw new HttpError(
        401,
        ticket.tries >= TWO_FACTOR.TICKET_TRIES ? 'login_failed' : 'two_factor_wrong',
      );
    }
    ctx.twoFactorTickets.delete(body.ticket);
    return completeLogin(ticket.userId, ticket.nameKey, ticket.ipKey, ticket.record, reply);
  });

  /** The end of every successful login: one session, keys and profile (SPEC 5.3). */
  function completeLogin(
    userId: string,
    nameKey: string,
    ipKey: string,
    record: string,
    reply: import('fastify').FastifyReply,
  ) {
    const now = ctx.now();
    ctx.guards.names.reset(nameKey);
    ctx.guards.ips.succeed(ipKey);
    const result = ctx.db.transaction(() => {
      const user = ctx.db.get<{ state: string; opaque_record: string }>(
        'SELECT state, opaque_record FROM users WHERE id = ?',
        userId,
      );
      if (!user || user.state === 'deleting') throw new HttpError(401, 'login_failed');
      // v1.0: a login that started before a password change must not finish after it – the old
      // password would otherwise still open a session for up to a minute.
      if (user.opaque_record !== record) throw new HttpError(401, 'login_failed');
      // Only one session: a login ends all others, including their push subscription (SPEC 5.3).
      ctx.db.run('DELETE FROM sessions WHERE user_id = ?', userId);
      ctx.db.run('DELETE FROM push_subscriptions WHERE user_id = ?', userId);
      const deletionCancelled = user.state === 'deletion_pending';
      if (deletionCancelled) {
        ctx.db.run(
          "UPDATE users SET state = 'active', deletion_requested_at = NULL WHERE id = ?",
          userId,
        );
        cancelDeletion(ctx, userId, now, (work) => work());
      }
      ctx.db.run(
        'UPDATE users SET last_active_date = ?, inactivity_warned_on = NULL WHERE id = ?',
        utcDay(now),
        userId,
      );
      return { token: createUserSession(ctx.db, userId, now), deletionCancelled };
    });
    ctx.hub.close(userId);
    setSessionCookie(reply, spec, result.token);
    return {
      userId,
      deletionCancelled: result.deletionCancelled,
      ...keyMaterial(ctx, userId),
      profile: profileOf(ctx, userId),
    };
  }

  app.post('/api/logout', { preHandler: [authenticated, emptyBody] }, async (request, reply) => {
    const user = userOf(request);
    // Logout ends the session and the push subscription of this device (SPEC 11.3).
    ctx.db.run('DELETE FROM sessions WHERE token_hash = ?', user.tokenHash);
    ctx.db.run('DELETE FROM push_subscriptions WHERE user_id = ?', user.id);
    ctx.hub.close(user.id);
    clearSessionCookie(reply, spec);
    return { ok: true };
  });

  // App start: never answers 401, so a missing session is not an error (SPEC 5.5).
  app.get('/api/session', async (request, reply) => {
    limit(ctx, 'general', request);
    const session = resolveSession(ctx, spec, request);
    if ('reason' in session) {
      return { state: session.reason === 'session_expired' ? 'expired' : 'none' };
    }
    renewCookie(request, reply, spec, session);
    return { state: 'active', profile: profileOf(ctx, session.id) };
  });

  app.get('/api/sync', { preHandler: authenticated }, async (request) => {
    return { profile: profileOf(ctx, userOf(request).id) };
  });

  // ── Erneute Anmeldung vor kritischen Aktionen (SPEC 5.6) ──
  app.post(
    '/api/reauth/start',
    { preHandler: authenticated },
    async (request): Promise<LoginStartResponse> => {
      const ip = accountLimit(ctx, request);
      const body = parse(ReauthStart, request.body);
      const userId = userOf(request).id;
      const user = ctx.db.get<{ name_key: string; opaque_record: string }>(
        'SELECT name_key, opaque_record FROM users WHERE id = ?',
        userId,
      );
      if (!user) throw new HttpError(401, 'unauthorized', { reason: 'no_session' });
      const throttle = await loginThrottle(ctx, { name: user.name_key, ip }, body.altcha);
      if (throttle) return throttle as LoginStartResponse;
      const now = ctx.now();
      const { serverLoginState, loginResponse } = opaqueStep(() =>
        opaque.server.startLogin({
          serverSetup: ctx.secrets.opaqueServerSetup,
          userIdentifier: userId,
          registrationRecord: user.opaque_record,
          startLoginRequest: body.startLoginRequest,
        }),
      );
      const attemptId = randomId();
      ctx.attempts.set(
        attemptId,
        {
          kind: 'reauth',
          userId,
          nameKey: user.name_key,
          ipKey: ip,
          serverLoginState,
          purpose: body.purpose,
          record: user.opaque_record,
        },
        ATTEMPT_TTL,
        now,
      );
      return { status: 'ok', attemptId, loginResponse };
    },
  );

  app.post('/api/reauth/finish', { preHandler: authenticated }, async (request) => {
    accountLimit(ctx, request);
    const body = parse(ReauthFinish, request.body);
    const now = ctx.now();
    const attempt = ctx.attempts.take(body.attemptId, now);
    if (!attempt || attempt.kind !== 'reauth' || attempt.userId !== userOf(request).id) {
      throw new HttpError(401, 'login_failed');
    }
    const current = ctx.db.get<{ opaque_record: string }>(
      'SELECT opaque_record FROM users WHERE id = ?',
      attempt.userId,
    );
    if (current?.opaque_record !== attempt.record) throw new HttpError(401, 'login_failed');
    try {
      opaque.server.finishLogin({
        serverLoginState: attempt.serverLoginState,
        finishLoginRequest: body.finishLoginRequest,
      });
    } catch {
      throw new HttpError(401, 'login_failed');
    }
    // v1.4.3: before a critical action also the second factor, if it is on (SPEC 5.11).
    const subject = userSubject(attempt.userId);
    if (
      twoFactorActive(ctx, subject) &&
      (body.code === undefined || !(await checkSecondFactor(ctx, subject, body.code, now)))
    ) {
      ctx.guards.names.fail(attempt.nameKey, now);
      throw new HttpError(401, 'two_factor_wrong');
    }
    ctx.guards.names.reset(attempt.nameKey);
    ctx.guards.ips.succeed(attempt.ipKey);
    const token = randomId();
    ctx.reauthTokens.set(
      token,
      { subject: attempt.userId, purpose: attempt.purpose ?? '' },
      ACCOUNT.REAUTH_TOKEN_MINUTES * TIME.MINUTE,
      now,
    );
    return { token, ...keyMaterial(ctx, attempt.userId) };
  });

  // ── Zweiter Faktor (SPEC 5.11) – ein- und ausschalten nur nach erneuter Anmeldung ──
  const reauthFor = (request: FastifyRequest, token: string): string => {
    const userId = userOf(request).id;
    const found = ctx.reauthTokens.get(token, ctx.now());
    if (!found || found.subject !== userId || found.purpose !== 'two_factor')
      throw new HttpError(403, 'reauth_required');
    return userId;
  };

  app.post('/api/two-factor/setup', { preHandler: authenticated }, async (request) => {
    accountLimit(ctx, request);
    const body = parse(TwoFactorSetup, request.body);
    const userId = reauthFor(request, body.token);
    ctx.reauthTokens.delete(body.token);
    const name = ctx.db.get<{ name_display: string }>(
      'SELECT name_display FROM users WHERE id = ?',
      userId,
    );
    return startSetup(ctx, userSubject(userId), name?.name_display ?? 'PostEulen', ctx.now());
  });

  app.post('/api/two-factor/enable', { preHandler: authenticated }, async (request) => {
    accountLimit(ctx, request);
    const body = parse(TwoFactorEnable, request.body);
    const userId = userOf(request).id;
    const now = ctx.now();
    const codes = await finishSetup(ctx, userSubject(userId), userId, body.code, now);
    addSystemMessage(ctx, userId, 'two_factor_on', {}, now);
    return { backupCodes: codes, profile: profileOf(ctx, userId) };
  });

  app.post('/api/two-factor/disable', { preHandler: authenticated }, async (request) => {
    accountLimit(ctx, request);
    const body = parse(TwoFactorDisable, request.body);
    const userId = reauthFor(request, body.token);
    ctx.reauthTokens.delete(body.token);
    if (twoFactorActive(ctx, userSubject(userId))) {
      disableTwoFactor(ctx, userSubject(userId));
      addSystemMessage(ctx, userId, 'two_factor_off', {}, ctx.now());
    }
    return { profile: profileOf(ctx, userId) };
  });

  // ── Passwortwechsel (SPEC 5.6) ──
  app.post('/api/password/start', { preHandler: authenticated }, async (request) => {
    accountLimit(ctx, request);
    const body = parse(PasswordStart, request.body);
    const userId = userOf(request).id;
    const token = ctx.reauthTokens.get(body.token, ctx.now());
    if (!token || token.subject !== userId || token.purpose !== 'password') {
      throw new HttpError(403, 'reauth_required');
    }
    const { registrationResponse } = opaqueStep(() =>
      opaque.server.createRegistrationResponse({
        serverSetup: ctx.secrets.opaqueServerSetup,
        userIdentifier: userId,
        registrationRequest: body.registrationRequest,
      }),
    );
    return { registrationResponse };
  });

  app.post('/api/password/finish', { preHandler: authenticated }, async (request, reply) => {
    accountLimit(ctx, request);
    const body = parse(PasswordFinish, request.body);
    const userId = userOf(request).id;
    const now = ctx.now();
    const token = ctx.reauthTokens.get(body.token, now);
    if (!token || token.subject !== userId || token.purpose !== 'password') {
      throw new HttpError(403, 'reauth_required');
    }
    // v0.6.1: a record the server cannot use would lock the account out.
    checkRegistrationRecord(ctx.secrets.opaqueServerSetup, userId, body.registrationRecord);
    ctx.reauthTokens.delete(body.token);
    // Record and key package are replaced together, or not at all (SPEC 5.6 step 3).
    const session = ctx.db.transaction(() => {
      const updated = ctx.db.run(
        `UPDATE users SET opaque_record = ?, key_format = ?, wrapped_master_key = ?, private_keys = ?
          WHERE id = ? AND private_keys = ?`,
        body.registrationRecord,
        body.keyPackage.format,
        fromBase64Url(body.keyPackage.wrappedMasterKey),
        fromBase64Url(body.keyPackage.privateKeys),
        userId,
        fromBase64Url(body.keyPackage.privateKeys),
      );
      // The private keys must stay unchanged (SPEC 5.6 step 5).
      if (updated.changes !== 1) throw new HttpError(400, 'bad_request');
      ctx.db.run('DELETE FROM sessions WHERE user_id = ?', userId);
      // The push subscription may belong to a device of an ended session: it goes, as at every
      // login; notifications are switched on again in the settings (11.3).
      ctx.db.run('DELETE FROM push_subscriptions WHERE user_id = ?', userId);
      addSystemMessage(ctx, userId, 'password_changed', {}, now);
      return createUserSession(ctx.db, userId, now);
    });
    // v0.6.1: live connections of the ended sessions close, too (the app reconnects).
    ctx.hub.close(userId);
    setSessionCookie(reply, spec, session);
    return { ok: true };
  });
}

function keyMaterial(ctx: Context, userId: string) {
  const row = ctx.db.get<{
    ed25519_pub: Uint8Array;
    x25519_pub: Uint8Array;
    key_format: number;
    wrapped_master_key: Uint8Array;
    private_keys: Uint8Array;
  }>(
    'SELECT ed25519_pub, x25519_pub, key_format, wrapped_master_key, private_keys FROM users WHERE id = ?',
    userId,
  );
  if (!row) throw new HttpError(401, 'login_failed');
  return {
    ed25519Public: toBase64Url(row.ed25519_pub),
    x25519Public: toBase64Url(row.x25519_pub),
    keyPackage: {
      format: row.key_format,
      wrappedMasterKey: toBase64Url(row.wrapped_master_key),
      privateKeys: toBase64Url(row.private_keys),
    },
  };
}

/** Calendar month (UTC) of a point in time, e.g. `2026-11`. */
export function utcMonth(at: number): string {
  return new Date(at).toISOString().slice(0, 7);
}

/** Moves left this month and the first day a move is possible again (7.3). */
export function homeChanges(month: string | null, count: number, now: number) {
  const used = month === utcMonth(now) ? count : 0;
  const left = Math.max(0, ACCOUNT.HOME_CHANGES_PER_MONTH - used);
  const date = new Date(now);
  const nextMonth = utcDay(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  return { homeChangesLeft: left, homeChangeFrom: left > 0 ? utcDay(now) : nextMonth };
}

export function profileOf(ctx: Context, userId: string) {
  const row = ctx.db.get<{
    name_display: string;
    gold: number;
    home_lat: number;
    home_lon: number;
    created_on: string;
    home_moves_month: string | null;
    home_moves_count: number;
    name_changed_year: number | null;
    letter_retention_days: number;
    letters_print: number;
    language: string;
    feedback_sent_on: string | null;
    links_clickable: number;
    ascii_mode: number;
    bag_biscuits: number;
    bag_treats: number;
    bag_mealworms: number;
    hide_paid_care: number;
    scheduled_delivery: number;
    owl_order: string;
  }>(
    `SELECT name_display, gold, home_lat, home_lon, created_on, home_moves_month, home_moves_count,
            name_changed_year, letter_retention_days, letters_print, language, feedback_sent_on,
            links_clickable, ascii_mode, bag_biscuits, bag_treats, bag_mealworms, hide_paid_care,
            scheduled_delivery, owl_order
       FROM users WHERE id = ?`,
    userId,
  );
  if (!row) throw new HttpError(401, 'unauthorized', { reason: 'no_session' });
  return {
    id: userId,
    name: row.name_display,
    gold: row.gold,
    home: { lat: row.home_lat / 100, lon: row.home_lon / 100 },
    createdOn: row.created_on,
    // Name: once per calendar year (7.4); home: three times per calendar month (7.3).
    nameChangedYear: row.name_changed_year,
    ...homeChanges(row.home_moves_month, row.home_moves_count, ctx.now()),
    letterRetentionDays: row.letter_retention_days,
    lettersPrint: row.letters_print === 1,
    // v0.8.2: links in letters clickable (setting).
    linksClickable: row.links_clickable !== 0,
    language: isLanguage(row.language) ? row.language : DEFAULT_LANGUAGE,
    // v0.4: today's wage (higher during the first days after registration).
    dailyGold: dailyWage(row.created_on, ctx.now()),
    // v0.7.1: a message to the admin was already sent today (UTC).
    feedbackSentToday: row.feedback_sent_on === utcDay(ctx.now()),
    // v1.3: ASCII mode (SPEC 8.10) and whether gold or an owl may be given now (SPEC 9.1.5).
    asciiMode: row.ascii_mode === 1,
    canGift: giftBlockOf(ctx, userId, ctx.now()) === null,
    // v1.5.2: only held back by a gift in the last two weeks – from when it goes again.
    giftAgainAt: giftAgainAt(ctx, userId, ctx.now()),
    // v2.0.2: the end of the gift holidays running now (Christmas, Easter), or null.
    giftHolidayUntil: giftHolidayAt(ctx.now())?.endsAt ?? null,
    // v1.3.1: the pouch (SPEC 9.1.6) and the privilege set by the admin (SPEC 9.1.7).
    bag: { biscuits: row.bag_biscuits, treats: row.bag_treats, mealworms: row.bag_mealworms },
    // v1.5.1: hide paid feeding, planned delivery (SPEC 8.4, 8.10).
    hidePaidCare: row.hide_paid_care === 1,
    scheduledDelivery: row.scheduled_delivery === 1,
    // v3.3.5: without an X-Wing key the browser hands one in (SPEC 5.12).
    kemKey: hasKemKey(ctx, userId),
    // v3.3.1: the order of one's own owls (SPEC 8.10).
    owlOrder: owlOrderOf(row.owl_order),
    privileged: privilegeOf(ctx.db, userId, ctx.now()),
    // v1.4: a planned or running holiday – the banner at the top (SPEC 8.10, 9.12).
    vacation: vacationView(ctx, userId, ctx.now()).current,
    // v1.4.3: second factor switched on, backup codes left (SPEC 5.11).
    twoFactor: twoFactorStatus(ctx, userSubject(userId)),
    // v1.5.0: a chick to give away – banner and daily notice (SPEC 8.5, 9.9).
    clutch: clutchNotice(ctx, userId, ctx.now()),
  };
}
