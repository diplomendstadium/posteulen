/**
 * Version 2.0.2: kilometres at every landing, the gift holidays (Christmas, Easter), the
 * maintenance mode and pictures without metadata (also on import).
 */
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as client from '@posteulen/shared/crypto/opaque-client.ts';
import { toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { sealLetter, type LetterMeta } from '@posteulen/shared/crypto/letter.ts';
import { MAINTENANCE, TIME } from '@posteulen/shared/constants.ts';
import { flownKm, type Segment } from '@posteulen/shared/game/flight.ts';
import { findMetadata } from '@posteulen/shared/media/metadata.ts';
import { setInitialAdminPassword } from '../src/admin/admin-auth.ts';
import { exportBots, applyImport } from '../src/central/transfer.ts';
import { storeMedia } from '../src/central/media.ts';
import { cleanImage, keepOrClean } from '../src/media/images.ts';
import { announceGiftHoliday, initGiftHoliday } from '../src/messages/holidays.ts';
import { setMaintenanceBackup } from '../src/ops/maintenance.ts';
import { utcDay } from '../src/security/ids.ts';
import {
  ADMIN_ORIGIN,
  advanceTo,
  Agent,
  BOTS_ORIGIN,
  buyOwl,
  couple,
  HAMBURG,
  person,
  setGold,
  testApp,
  withoutBots,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp;

afterEach(async () => {
  await app.close();
});

interface Prepared {
  token: string;
  letters: { recipientId: string; letterId: string; sentAt: number }[];
}

async function sendLetter(from: Person, to: Person, owlId: string) {
  const prepared = await from.agent.json<Prepared>('POST', '/api/letters/prepare', {
    recipients: [to.id],
    parchment: 'small',
    owlId,
  });
  expect(prepared.status, JSON.stringify(prepared.body)).toBe(200);
  const letter = prepared.body.letters[0]!;
  const meta: LetterMeta = {
    letterId: letter.letterId,
    senderId: from.id,
    recipientId: to.id,
    sentAt: letter.sentAt,
    kind: 'letter',
    parchment: 'small',
  };
  const sealed = await sealLetter(meta, 'Hallo!', {
    senderEd25519Secret: from.identity.ed25519Secret,
    senderKemPublic: null,
    recipientKemPublic: null,
    senderX25519Public: from.identity.x25519Public,
    recipientX25519Public: to.identity.x25519Public,
  });
  const sent = await from.agent.json<{ letters: { arrivesAt: number }[]; returnsAt: number }>(
    'POST',
    '/api/letters/send',
    {
      token: prepared.body.token,
      items: [
        {
          letterId: letter.letterId,
          ciphertext: toBase64Url(sealed.ciphertext),
          wrapRecipient: toBase64Url(sealed.wrapRecipient),
          wrapSender: toBase64Url(sealed.wrapSender),
        },
      ],
    },
  );
  expect(sent.status, JSON.stringify(sent.body)).toBe(200);
  return { ...sent.body, letterId: letter.letterId };
}

async function panelAgent(panel: 'admin' | 'bots'): Promise<Agent> {
  const table = panel === 'admin' ? 'admin' : 'bots_admin';
  const password = await setInitialAdminPassword(app.panelDb, app.secrets.opaqueServerSetup, table);
  app.panelDb.run(`UPDATE ${table} SET must_change_password = 0`);
  const agent =
    panel === 'admin' ? new Agent(app.adminApi, ADMIN_ORIGIN) : new Agent(app.botsApi, BOTS_ORIGIN);
  await client.ready();
  const start = client.startLogin(password);
  const first = await agent.json<{ attemptId: string; loginResponse: string }>(
    'POST',
    '/api/login/start',
    { startLoginRequest: start.request },
  );
  const result = client.finishLogin(password, start.state, first.body.loginResponse)!;
  await agent.json('POST', '/api/login/finish', {
    attemptId: first.body.attemptId,
    finishLoginRequest: result.finishRequest,
  });
  return agent;
}

const kmOf = (owlId: string): number =>
  app.db.get<{ km_flown: number }>('SELECT km_flown FROM owls WHERE id = ?', owlId)!.km_flown;

// ── Kilometres at every landing (SPEC 9.2.1) ────────────────────────────────────────────

describe('kilometres grow at every landing (v2.0.2, SPEC 9.2.1)', () => {
  let anna: Person;
  let ben: Person;
  beforeEach(async () => {
    app = await testApp();
    anna = await person(app, 'Anna');
    ben = await person(app, 'Ben', HAMBURG);
    withoutBots(app);
    await couple(anna, ben);
  });

  it('at the recipient the way there counts, at home the rest – nothing twice', async () => {
    setGold(app, anna, 1000);
    const owl = await buyOwl(app, anna, 'virginiauhu', 'Uhu');
    app.db.run('UPDATE owls SET energy = 1300 WHERE id = ?', owl);
    const sent = await sendLetter(anna, ben, owl);
    const arrival = sent.letters[0]!.arrivesAt;
    advanceTo(app, arrival - TIME.MINUTE);
    expect(kmOf(owl)).toBe(0);
    advanceTo(app, arrival + TIME.MINUTE);
    // Berlin – Hamburg: about 255 km, already shown before the owl is back.
    const there = kmOf(owl);
    expect(there).toBeGreaterThan(230);
    expect(there).toBeLessThan(290);
    const owlView = (
      await anna.agent.json<{ owls: { id: string; km: number | null }[] }>('GET', '/api/owls')
    ).body.owls.find((item) => item.id === owl);
    expect(owlView?.km).toBe(Math.round(there));
    advanceTo(app, sent.returnsAt + TIME.MINUTE);
    const flight = app.db.get<{ plan: string; km_credited: number }>(
      'SELECT plan, km_credited FROM flights WHERE owl_id = ?',
      owl,
    )!;
    const total = flownKm(JSON.parse(flight.plan) as Segment[]);
    expect(kmOf(owl)).toBeCloseTo(total, 6);
    expect(flight.km_credited).toBeCloseTo(total, 6);
    expect(kmOf(owl)).toBeGreaterThan(2 * there - 1);
  });
});

// ── Gift holidays (SPEC 9.1.5) ──────────────────────────────────────────────────────────

describe('gift holidays (v2.0.2, SPEC 9.1.5)', () => {
  let carla: Person;
  let dora: Person;
  beforeEach(async () => {
    app = await testApp({ giftRule: true });
    app.clock.now = Date.UTC(2026, 11, 20, 12);
    // The daily jobs from this day on (the test app starts its queue without them).
    app.ctx.queue.ensureDailyJobs();
    carla = await person(app, 'Carla');
    dora = await person(app, 'Dora', HAMBURG);
    withoutBots(app);
    await couple(carla, dora);
  });

  function active(who: Person): void {
    for (let index = 0; index < 30; index++) {
      app.db.run(
        `INSERT OR REPLACE INTO activity_days (user_id, day, active, sent_human, received_human)
         VALUES (?, ?, 1, 1, 1)`,
        who.id,
        utcDay(Date.UTC(2026, 11, 10) + index * TIME.DAY),
      );
    }
  }

  async function giveGold(owlId: string) {
    const prepared = await carla.agent.json<{ token: string; code?: string }>(
      'POST',
      '/api/gold/prepare',
      { recipient: dora.id, amount: 1, owlId, withCover: false },
    );
    if (prepared.status !== 200) return prepared;
    return carla.agent.json('POST', '/api/gold/send', { token: prepared.body.token });
  }

  const profile = async () =>
    (
      await carla.agent.json<{
        profile: { canGift: boolean; giftAgainAt: number | null; giftHolidayUntil: number | null };
      }>('GET', '/api/sync')
    ).body.profile;

  const messages = (who: Person) =>
    app.db.all<{ type: string; params: string }>(
      "SELECT type, params FROM system_messages WHERE user_id = ? AND type LIKE 'gift_holiday%'",
      who.id,
    );

  it('from 21 to 24 December gifts are not limited to one in 14 days; the last one counts after', async () => {
    active(carla);
    setGold(app, carla, 500);
    const owls = [
      await buyOwl(app, carla, 'bartkauz'),
      await buyOwl(app, carla, 'bartkauz'),
      await buyOwl(app, carla, 'bartkauz'),
    ];
    // 20 December: one gift, then the usual rule.
    expect((await giveGold(owls[0]!)).status).toBe(200);
    expect((await giveGold(owls[1]!)).body).toMatchObject({ code: 'gift_recent' });
    expect((await profile()).giftHolidayUntil).toBeNull();
    // 21 December, 00:00 UTC: the holidays begin – a friendly message to everybody, once.
    advanceTo(app, Date.UTC(2026, 11, 21, 0, 0, 1));
    for (const who of [carla, dora]) {
      expect(messages(who)).toEqual([
        {
          type: 'gift_holiday_christmas',
          params: JSON.stringify({ until: Date.UTC(2026, 11, 25) }),
        },
      ]);
    }
    expect(announceGiftHoliday(app.ctx, app.clock.now)).toBe(0);
    expect(initGiftHoliday(app.ctx)).toBe(0);
    const during = await profile();
    expect(during).toMatchObject({ canGift: true, giftAgainAt: null });
    expect(during.giftHolidayUntil).toBe(Date.UTC(2026, 11, 25));
    expect((await giveGold(owls[1]!)).status).toBe(200);
    app.clock.now = Date.UTC(2026, 11, 24, 23, 59);
    expect((await giveGold(owls[2]!)).status).toBe(200);
    // 25 December: the gift of 24 December holds back for two weeks again.
    app.clock.now = Date.UTC(2026, 11, 25, 0, 1);
    const after = await profile();
    expect(after.canGift).toBe(false);
    expect(after.giftHolidayUntil).toBeNull();
    expect(after.giftAgainAt).toBe(Date.UTC(2026, 11, 24) + 14 * TIME.DAY);
  });

  it('the activity conditions stay during the holidays', async () => {
    setGold(app, carla, 500);
    const owl = await buyOwl(app, carla, 'bartkauz');
    app.clock.now = Date.UTC(2026, 11, 22, 12);
    expect((await giveGold(owl)).body).toMatchObject({ code: 'gift_not_allowed' });
  });

  it('Easter: from Good Friday to Easter Sunday (2027: 26 to 28 March)', async () => {
    expect(announceGiftHoliday(app.ctx, Date.UTC(2027, 2, 25, 12))).toBe(0);
    expect(announceGiftHoliday(app.ctx, Date.UTC(2027, 2, 26, 0))).toBe(2);
    expect(messages(dora)).toEqual([
      { type: 'gift_holiday_easter', params: JSON.stringify({ until: Date.UTC(2027, 2, 29) }) },
    ]);
    expect(announceGiftHoliday(app.ctx, Date.UTC(2027, 2, 28, 23))).toBe(0);
  });

  it('the bazaar is open and says until when the holidays last', async () => {
    active(carla);
    app.clock.now = Date.UTC(2026, 11, 22, 12);
    const view = await carla.agent.json<{ open: boolean; holidayUntil: number | null }>(
      'GET',
      '/api/bazaar',
    );
    expect(view.body).toMatchObject({ open: true, holidayUntil: Date.UTC(2026, 11, 25) });
  });
});

// ── Maintenance mode (SPEC 13 item 17) ──────────────────────────────────────────────────

describe('maintenance mode (v2.0.2, SPEC 13 item 17)', () => {
  let anna: Person;
  let ben: Person;
  let admin: Agent;
  beforeEach(async () => {
    app = await testApp();
    anna = await person(app, 'Anna');
    ben = await person(app, 'Ben', HAMBURG);
    withoutBots(app);
    await couple(anna, ben);
    admin = await panelAgent('admin');
  });

  const status = async (agent: Agent = anna.agent) =>
    (
      await agent.json<{ phase: string; startsAt: number | null; endsAt: number | null }>(
        'GET',
        '/api/maintenance',
      )
    ).body;
  /** After a jump of the clock the admin session (10 minutes) has ended: sign in again. */
  const fresh = async (): Promise<Agent> => (admin = await panelAgent('admin'));
  const view = async () =>
    (
      await (
        await fresh()
      ).json<{
        state: string | null;
        backup: string;
        startedAt: number | null;
        endsAt: number | null;
      }>('GET', '/api/maintenance')
    ).body;

  it('checks the plan: end after start, at most 72 hours, at most 90 days ahead', async () => {
    const now = app.clock.now;
    const plan = (startsAt: number | null, endsAt: number, announceAt: number | null = null) =>
      admin.json('PUT', '/api/maintenance', { startsAt, endsAt, announceAt });
    expect((await plan(now + TIME.HOUR, now + TIME.HOUR)).body).toMatchObject({
      code: 'maintenance_period',
    });
    expect((await plan(now - TIME.HOUR, now + TIME.HOUR)).body).toMatchObject({
      code: 'maintenance_period',
    });
    expect(
      (await plan(now + TIME.HOUR, now + TIME.HOUR + (MAINTENANCE.MAX_HOURS + 1) * TIME.HOUR)).body,
    ).toMatchObject({ code: 'maintenance_too_long' });
    expect((await plan(now + 91 * TIME.DAY, now + 91 * TIME.DAY + TIME.HOUR)).body).toMatchObject({
      code: 'maintenance_too_far',
    });
    expect((await admin.json('DELETE', '/api/maintenance')).body).toMatchObject({
      code: 'maintenance_none',
    });
    expect((await admin.json('POST', '/api/maintenance/end', {})).body).toMatchObject({
      code: 'maintenance_none',
    });
    // Nobody but the admin plans (the user API has only the status).
    expect((await anna.agent.json('PUT', '/api/maintenance', {})).status).toBe(404);
  });

  it('announced from the chosen time; cancelled, nothing remains', async () => {
    const now = app.clock.now;
    const start = now + 3 * TIME.DAY;
    const planned = await admin.json('PUT', '/api/maintenance', {
      startsAt: start,
      endsAt: start + 2 * TIME.HOUR,
      announceAt: start - 2 * TIME.DAY,
    });
    expect(planned.body).toMatchObject({ state: 'planned', announceAt: start - 2 * TIME.DAY });
    expect(await status()).toEqual({ phase: 'none', startsAt: null, endsAt: null });
    app.clock.now = start - 2 * TIME.DAY;
    expect(await status()).toEqual({
      phase: 'announced',
      startsAt: start,
      endsAt: start + 2 * TIME.HOUR,
    });
    // Without login (start page) and in the control centre alike.
    expect(await status(new Agent(app.userApi, 'https://posteulen.test'))).toMatchObject({
      phase: 'announced',
    });
    expect(await status(new Agent(app.botsApi, BOTS_ORIGIN))).toMatchObject({
      phase: 'announced',
    });
    expect((await (await fresh()).json('DELETE', '/api/maintenance')).body).toMatchObject({
      state: null,
    });
    expect(await status()).toMatchObject({ phase: 'none' });
  });

  it('closes app and control centre, rests the world, backs up, and catches up afterwards', async () => {
    setGold(app, anna, 1000);
    const owl = await buyOwl(app, anna, 'virginiauhu', 'Uhu');
    app.db.run('UPDATE owls SET energy = 1300 WHERE id = ?', owl);
    const sent = await sendLetter(anna, ben, owl);
    const arrival = sent.letters[0]!.arrivesAt;
    const start = arrival - 30 * TIME.MINUTE;
    const end = arrival + 3 * TIME.HOUR;
    await admin.json('PUT', '/api/maintenance', {
      startsAt: start,
      endsAt: end,
      announceAt: null,
    });
    expect(await status()).toMatchObject({ phase: 'announced' });
    // The letter would arrive during the maintenance: it waits.
    advanceTo(app, arrival + TIME.MINUTE);
    const letterState = () =>
      app.db.get<{ status: string; arrives_at: number }>(
        'SELECT status, arrives_at FROM letters WHERE id = ?',
        sent.letterId,
      )!;
    expect(letterState().status).toBe('in_flight');
    // It began when the clock first passed the start (here: the run of the queue).
    expect(await view()).toMatchObject({
      state: 'active',
      backup: 'requested',
      startedAt: arrival + TIME.MINUTE,
    });
    // Everything but the status answers 503 – with the planned end.
    const sync = await anna.agent.json('GET', '/api/sync');
    expect(sync).toEqual({ status: 503, body: { code: 'maintenance', endsAt: end } });
    expect((await anna.agent.json('POST', '/api/logout', {})).status).toBe(503);
    expect((await anna.agent.json('GET', '/api/health')).status).toBe(200);
    expect(await status()).toEqual({ phase: 'active', startsAt: start, endsAt: end });
    const centre = new Agent(app.botsApi, BOTS_ORIGIN);
    expect((await centre.json('GET', '/api/session')).body).toMatchObject({
      code: 'maintenance',
    });
    expect(await status(centre)).toMatchObject({ phase: 'active' });
    // The admin panel works; the backup reports back.
    expect(setMaintenanceBackup(app.db, 'ok', app.clock.now)).toBe(true);
    expect(setMaintenanceBackup(app.db, 'failed', app.clock.now)).toBe(false);
    expect(await view()).toMatchObject({ backup: 'ok' });
    // A later end: at most 72 hours after the start.
    expect(
      (
        await (
          await fresh()
        ).json('PUT', '/api/maintenance', {
          startsAt: null,
          endsAt: start + (MAINTENANCE.MAX_HOURS + 1) * TIME.HOUR,
          announceAt: null,
        })
      ).body,
    ).toMatchObject({ code: 'maintenance_too_long' });
    // Ended early: the world catches up – the letter arrives at its planned time.
    const ended = app.clock.now;
    expect((await (await fresh()).json('POST', '/api/maintenance/end', {})).body).toMatchObject({
      state: 'done',
    });
    advanceTo(app, app.clock.now);
    expect(letterState()).toEqual({ status: 'delivered', arrives_at: arrival });
    expect((await anna.agent.json('GET', '/api/sync')).status).toBe(200);
    expect(await status()).toMatchObject({ phase: 'none' });
    // The days of the maintenance count as active days.
    const user = app.db.get<{ idle_ref: string | null }>(
      'SELECT idle_ref FROM users WHERE id = ?',
      ben.id,
    )!;
    expect(user.idle_ref).toBe(utcDay(ended - 1));
  });

  it('starts at once and ends by itself at the planned end', async () => {
    const now = app.clock.now;
    const result = await admin.json('PUT', '/api/maintenance', {
      startsAt: null,
      endsAt: now + TIME.HOUR,
      announceAt: null,
    });
    expect(result.body).toMatchObject({ state: 'active', startedAt: now });
    expect((await anna.agent.json('GET', '/api/sync')).status).toBe(503);
    // The end moves (the start stays).
    await admin.json('PUT', '/api/maintenance', {
      startsAt: null,
      endsAt: now + 2 * TIME.HOUR,
      announceAt: null,
    });
    expect(await view()).toMatchObject({ state: 'active', endsAt: now + 2 * TIME.HOUR });
    app.clock.now = now + 2 * TIME.HOUR;
    expect((await anna.agent.json('GET', '/api/sync')).status).toBe(200);
    expect(await view()).toMatchObject({ state: 'done' });
  });
});

// ── Pictures without metadata (SPEC 10.11) ──────────────────────────────────────────────

describe('pictures without metadata (v2.0.2, SPEC 2.2, 10.11)', () => {
  beforeEach(async () => {
    app = await testApp();
  });

  const exif = { IFD0: { Make: 'Testkamera', Model: 'PE-1', Copyright: 'Anna' } };
  const picture = () =>
    sharp({ create: { width: 64, height: 48, channels: 3, background: '#a0522d' } });

  it('a photo with camera data loses everything on upload', async () => {
    const jpeg = await picture().jpeg().withMetadata({ exif }).toBuffer();
    expect(findMetadata(jpeg).found).toContain('exif');
    const png = await picture().png().withMetadata({ exif }).toBuffer();
    expect(findMetadata(png).found.length).toBeGreaterThan(0);
    for (const input of [jpeg, png]) {
      const clean = await cleanImage(input);
      expect(findMetadata(clean.data)).toEqual({ format: 'webp', found: [] });
      expect(clean).toMatchObject({ width: 64, height: 48 });
      const meta = await sharp(clean.data).metadata();
      expect(meta.exif).toBeUndefined();
      expect(meta.icc).toBeUndefined();
    }
    await expect(cleanImage(Buffer.from('kein Bild'))).rejects.toMatchObject({
      code: 'media_invalid',
    });
    await expect(cleanImage(new Uint8Array())).rejects.toMatchObject({
      code: 'media_too_large',
    });
  });

  it('a clean WebP stays as it is; one with metadata or too large is cleaned', async () => {
    const clean = await picture().webp().toBuffer();
    const kept = await keepOrClean(clean);
    expect(Buffer.compare(kept.data, clean)).toBe(0);
    const dirty = await picture().webp().withMetadata({ exif }).toBuffer();
    expect(findMetadata(dirty).found).toContain('exif');
    expect(findMetadata((await keepOrClean(dirty)).data).found).toEqual([]);
    const large = await sharp({
      create: { width: 2000, height: 100, channels: 3, background: '#fff' },
    })
      .webp()
      .toBuffer();
    expect(await keepOrClean(large)).toMatchObject({ width: 1600, height: 80 });
  });

  it('an imported bot file cannot bring in pictures with metadata', async () => {
    const centre = await panelAgent('bots');
    const created = await centre.json<{ id: string }>('POST', '/api/bots', {
      name: 'Kapitän Bild',
    });
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    const botId = created.body.id;
    // A picture with camera data, as an old or hand-made file could carry it.
    const dirty = await picture().webp().withMetadata({ exif }).toBuffer();
    const sha = (await import('node:crypto')).createHash('sha256').update(dirty).digest('hex');
    storeMedia(app.ctx, botId, { data: dirty, width: 64, height: 48, sha256: sha }, app.clock.now);
    const zip = exportBots(app.ctx, { botId });
    app.db.run('DELETE FROM central_bot_media WHERE bot_id = ?', botId);
    await applyImport(app.ctx, zip, botId);
    const stored = app.db.all<{ data: Uint8Array; sha256: string }>(
      'SELECT data, sha256 FROM central_bot_media WHERE bot_id = ?',
      botId,
    );
    expect(stored).toHaveLength(1);
    expect(findMetadata(stored[0]!.data)).toEqual({ format: 'webp', found: [] });
    expect(stored[0]!.sha256).not.toBe(sha);
  });
});
