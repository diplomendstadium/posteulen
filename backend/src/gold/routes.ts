/**
 * Finance overview, transfers by owl and the daily gold (SPEC 8.6, 9.1). Transfers are
 * debited at departure and credited at arrival; a returning owl brings the gold back.
 */
import type { FastifyInstance } from 'fastify';
import { GOLD } from '@posteulen/shared/constants.ts';
import { transferProblem } from '@posteulen/shared/game/gold.ts';
import { CoverSend, GoldPrepare } from '@posteulen/shared/schemas/owls.ts';
import type { Context } from '../context.ts';
import { atOnce, pruneOffers } from '../bazaar/service.ts';
import { HttpError, parse } from '../http/errors.ts';
import { recordGift, requireGiftAllowed } from '../accounts/stats.ts';
import { randomId, utcDay } from '../security/ids.ts';
import { accountClientKey } from '../security/ip.ts';
import { userCookieSpec, requireUser, userOf } from '../auth/sessions.ts';
import { ACTIVE_DAY_SQL, displayName, findContact } from '../contacts/model.ts';
import { ACCOUNT, TIME } from '@posteulen/shared/constants.ts';
import { planFlight } from '../flights/service.ts';
import {
  checkLetters,
  checkRecipients,
  checkSchedule,
  chooseOwl,
  depart,
  newLetters,
  publicKeys,
  TOKEN_MS,
} from '../flights/transport.ts';
import { balance } from './ledger.ts';
import { isPrivileged, pay } from './privilege.ts';
import { redeemVoucher } from '../admin/vouchers.ts';
import { VoucherRedeem } from '@posteulen/shared/schemas/vouchers.ts';

/**
 * Daily gold at 03:00 UTC (v0.7; before 15:00) for every active account, once per (missed) day
 * (9.1.1, 4.5):
 * GOLD.DAILY during the first GOLD.DAILY_HIGH_DAYS days after the account was created,
 * GOLD.DAILY_LATER afterwards (v0.4).
 */
export function registerGoldJobs(ctx: Context): void {
  ctx.queue.registerDaily({
    name: 'daily_gold',
    hourUtc: GOLD.DAILY_HOUR_UTC,
    catchUpEveryDay: true,
    run: (_day, logicalAt, tools) => {
      // Active at the time of the (catch-up) run (SPEC Anhang L.5).
      const activeSince = utcDay(
        Math.max(ctx.now(), logicalAt) - ACCOUNT.INACTIVE_AFTER_DAYS * TIME.DAY,
      );
      // created_on is the UTC day of the registration: that day and the following 29 pay more.
      const highSince = utcDay(logicalAt - GOLD.DAILY_HIGH_DAYS * TIME.DAY);
      const wage = 'CASE WHEN created_on > ? THEN ? ELSE ? END';
      ctx.db.run(
        `INSERT INTO transactions (user_id, at, type, amount)
           SELECT id, ?, 'daily', ${wage} FROM users u WHERE state != 'deleting' AND ${ACTIVE_DAY_SQL('u')} >= ?`,
        logicalAt,
        highSince,
        GOLD.DAILY,
        GOLD.DAILY_LATER,
        activeSince,
      );
      ctx.db.run(
        `UPDATE users AS u SET gold = gold + ${wage} WHERE state != 'deleting' AND ${ACTIVE_DAY_SQL('u')} >= ?`,
        highSince,
        GOLD.DAILY,
        GOLD.DAILY_LATER,
        activeSince,
      );
      ctx.db.run(
        `DELETE FROM transactions WHERE id IN (
           SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY at DESC, id DESC) AS n
                             FROM transactions) WHERE n > ?)`,
        GOLD.TRANSACTIONS_KEPT,
      );
      // v0.7: the gold in the status bar follows at once for everybody with the app open.
      tools.after(() => ctx.hub.notifyAll('profile', 'finance'));
    },
  });
}

/** The gold a player can spend: endless for a privileged player (SPEC 9.1.7). */
function spendable(ctx: Context, userId: string, now: number): number {
  return isPrivileged(ctx.db, userId, now) ? Number.POSITIVE_INFINITY : balance(ctx.db, userId);
}

export function registerGoldRoutes(app: FastifyInstance, ctx: Context): void {
  const authenticated = requireUser(ctx, userCookieSpec(ctx.config));

  /** v0.7: redeem a voucher of the admin – gold or an owl (SPEC 8.10, 13). */
  app.post('/api/vouchers/redeem', { preHandler: authenticated }, async (request) => {
    if (ctx.limits.expensive.hit(accountClientKey(request, userOf(request).id), ctx.now()) > 0)
      throw new HttpError(429, 'rate_limited');
    const body = parse(VoucherRedeem, request.body);
    const me = userOf(request).id;
    const now = ctx.now();
    const result = ctx.db.transaction(() => redeemVoucher(ctx, me, body.code, now));
    ctx.hub.notify(me, 'profile', 'finance', 'owls');
    return result;
  });

  app.get('/api/finance', { preHandler: authenticated }, async (request) => {
    const me = userOf(request).id;
    const rows = ctx.db.all<{
      id: number;
      at: number;
      type: string;
      amount: number;
      counterpart_id: string | null;
      counterpart_label: string | null;
    }>(
      'SELECT id, at, type, amount, counterpart_id, counterpart_label FROM transactions WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT ?',
      me,
      GOLD.TRANSACTIONS_KEPT,
    );
    return {
      gold: balance(ctx.db, me),
      transactions: rows.map((row) => ({
        id: row.id,
        at: row.at,
        type: row.type,
        amount: row.amount,
        // Current name while connected, "unbekannt" otherwise (like the chat list, 8.4).
        counterpart:
          row.counterpart_label ??
          (row.counterpart_id
            ? findContact(ctx.db, me, row.counterpart_id)
              ? displayName(ctx.db, row.counterpart_id)
              : null
            : undefined),
      })),
    };
  });

  app.post('/api/gold/prepare', { preHandler: authenticated }, async (request) => {
    if (ctx.limits.expensive.hit(accountClientKey(request, userOf(request).id), ctx.now()) > 0)
      throw new HttpError(429, 'rate_limited');
    const body = parse(GoldPrepare, request.body);
    const me = userOf(request).id;
    const now = ctx.now();
    // v1.3: only active players, one gift of gold or an owl in two weeks (SPEC 9.1.5).
    requireGiftAllowed(ctx, me, now);
    checkRecipients(ctx, me, [body.recipient], now);
    const problem = transferProblem(spendable(ctx, me, now), body.amount);
    if (problem) throw new HttpError(400, problem);
    // v0.10: only species that carry gold (SPEC 9.2.1).
    const owl = chooseOwl(ctx, me, body.owlId, now, { parchment: 'small', gold: true });
    // v0.7: a visiting owl only carries a reply letter.
    if (owl.guest) throw new HttpError(400, 'owl_not_ready');
    // v1.5.1: planned delivery (SPEC 8.4, 9.4.2).
    checkSchedule(ctx, me, [body.recipient], body.arriveAt);
    const planned = planFlight(ctx, {
      holderId: me,
      owl,
      recipients: [body.recipient],
      returnsHome: owl.returnsHome,
      now,
      ...(body.arriveAt !== undefined ? { arriveAt: body.arriveAt } : {}),
    });
    const letters = body.withCover ? newLetters(ctx, [body.recipient], now) : [];
    const token = randomId();
    ctx.letterTokens.set(
      token,
      {
        senderId: me,
        purpose: 'gold',
        owlId: body.owlId,
        kind: 'cover_gold',
        parchment: 'small',
        recipients: [body.recipient],
        letters,
        gold: body.amount,
        ...(body.arriveAt !== undefined ? { arriveAt: body.arriveAt } : {}),
      },
      TOKEN_MS,
      now,
    );
    return {
      token,
      letters,
      keys: body.withCover ? publicKeys(ctx, [body.recipient]) : [],
      arrivesAt: planned.route[0]?.arrivesAt ?? now,
    };
  });

  app.post('/api/gold/send', { preHandler: authenticated }, async (request) => {
    const body = parse(CoverSend, request.body);
    const me = userOf(request).id;
    const now = ctx.now();
    const token = ctx.letterTokens.get(body.token, now);
    if (!token || token.senderId !== me || token.purpose !== 'gold') {
      throw new HttpError(410, 'letter_token_expired');
    }
    const letters = checkLetters(ctx, token, body.cover ? [body.cover] : []);
    // Used up only once the request is well-formed (audit B-05).
    ctx.letterTokens.delete(body.token);
    checkRecipients(ctx, me, token.recipients, now);
    const result = ctx.db.transaction(() => {
      // Checked again inside the transaction: the balance may have changed meanwhile.
      requireGiftAllowed(ctx, me, now);
      const problem = transferProblem(spendable(ctx, me, now), token.gold);
      if (problem) throw new HttpError(400, problem);
      const paid = pay(ctx.db, me, 'transfer_out', token.gold, now, token.recipients[0] ?? null);
      recordGift(ctx, me, now);
      const { route, owl, flightId } = depart(ctx, token, letters, now);
      // v2.0.0: who gave something may not swap either – their offers go (SPEC 9.13).
      pruneOffers(ctx, me, now, atOnce);
      // v1.3.1: gold a privileged player sent for free is not refunded if the owl turns back.
      if (!paid) ctx.db.run('UPDATE flights SET gold_paid = 0 WHERE id = ?', flightId);
      return {
        owl: { name: owl.name, species: owl.species },
        arrivesAt: route.find((stop) => stop.type === 'deliver')?.arrivesAt ?? now,
      };
    });
    ctx.hub.notify(me, 'profile', 'finance', 'owls', 'map', 'chats');
    return result;
  });
}
