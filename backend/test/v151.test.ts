/**
 * Version 1.5.1 (backend): mealworms in the pouch from vouchers (SPEC 9.1.6, 13), the settings
 * „Kostenpflichtige Fütterungen ausblenden“ and „Geplante Zustellung“ (8.10) and the planned
 * delivery of letters, gold and gifts (8.4, 9.4.2).
 */
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { sealLetter, type LetterMeta } from '@posteulen/shared/crypto/letter.ts';
import { FLIGHT, GOLD, TIME } from '@posteulen/shared/constants.ts';
import type { Segment } from '@posteulen/shared/game/flight.ts';
import { distanceKm } from '@posteulen/shared/game/geo.ts';
import { createVoucher } from '../src/admin/vouchers.ts';
import { openDatabase } from '../src/db/database.ts';
import { loadMigrations, migrate } from '../src/db/migrate.ts';
import { tempDir } from './helpers.ts';
import { routeOf, type FlightRow } from '../src/flights/service.ts';
import {
  advanceTo,
  buyOwl,
  couple,
  HAMBURG,
  person,
  setGold,
  testApp,
  withoutBots,
  type Person,
  type SentPush,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp & { pushes: SentPush[] };
let anna: Person;
let ben: Person;

beforeEach(async () => {
  app = await testApp();
  anna = await person(app, 'Anna');
  ben = await person(app, 'Ben', HAMBURG);
  await couple(anna, ben);
  withoutBots(app);
});
afterEach(async () => {
  await app.close();
});

interface Prepared {
  token: string;
  letters: { recipientId: string; letterId: string; sentAt: number }[];
}

async function settings(who: Person, values: { hidePaid?: boolean; scheduled?: boolean }) {
  return who.agent.json<{ profile: { hidePaidCare: boolean; scheduledDelivery: boolean } }>(
    'PATCH',
    '/api/account/letters',
    { retentionDays: 180, print: false, ...values },
  );
}

async function send(from: Person, to: Person, owlId: string, arriveAt?: number) {
  const prepared = await from.agent.json<Prepared>('POST', '/api/letters/prepare', {
    recipients: [to.id],
    parchment: 'small',
    owlId,
    ...(arriveAt !== undefined ? { arriveAt } : {}),
  });
  if (prepared.status !== 200) return prepared as never;
  const letter = prepared.body.letters[0]!;
  const meta: LetterMeta = {
    letterId: letter.letterId,
    senderId: from.id,
    recipientId: to.id,
    sentAt: letter.sentAt,
    kind: 'letter',
    parchment: 'small',
  };
  const sealed = await sealLetter(meta, 'Bis bald!', {
    senderEd25519Secret: from.identity.ed25519Secret,
    senderKemPublic: null,
    recipientKemPublic: null,
    senderX25519Public: from.identity.x25519Public,
    recipientX25519Public: to.identity.x25519Public,
  });
  return from.agent.json<{ letters: { id: string; arrivesAt: number }[]; code?: string }>(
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
}

/** The earliest arrival of Anna's owl at Ben (the preview of the owl choice). */
async function earliest(owlId: string): Promise<number> {
  const preview = await anna.agent.json<{
    owls: { id: string; arrivals: { at: number }[] }[];
  }>('POST', '/api/flights/preview', { recipients: [ben.id] });
  return preview.body.owls.find((owl) => owl.id === owlId)!.arrivals[0]!.at;
}

function flightOf(owlId: string): FlightRow {
  return app.db.get<FlightRow>(
    "SELECT * FROM flights WHERE owl_id = ? AND state = 'active'",
    owlId,
  )!;
}

function naps(flight: FlightRow): Segment[] {
  return (JSON.parse(flight.plan) as Segment[]).filter(
    (segment) => segment.kind === 'sleep' && segment.wait === true,
  );
}

describe('mealworms in the pouch (SPEC 9.1.6)', () => {
  it('a voucher for mealworms; a chick gets its mealworm from the pouch, then for gold', async () => {
    setGold(app, anna, 100);
    const chick = await buyOwl(app, anna, 'waldkauz', 'Flaum');
    app.db.run('UPDATE owls SET is_chick = 1 WHERE id = ?', chick);
    const voucher = createVoucher(app.ctx, { kind: 'mealworms', count: 1 }, app.clock.now);
    expect(
      (await anna.agent.json('POST', '/api/vouchers/redeem', { code: voucher.code })).body,
    ).toEqual({ kind: 'mealworms', count: 1 });
    const sync = await anna.agent.json<{ profile: { bag: unknown } }>('GET', '/api/sync');
    expect(sync.body.profile.bag).toEqual({ biscuits: 0, treats: 0, mealworms: 1 });
    const gold = () =>
      app.db.get<{ gold: number }>('SELECT gold FROM users WHERE id = ?', anna.id)?.gold;
    const before = gold();
    expect((await anna.agent.json('POST', `/api/owls/${chick}/feed`)).status).toBe(200);
    expect(gold()).toBe(before);
    expect(app.db.get('SELECT bag_mealworms FROM users WHERE id = ?', anna.id)).toEqual({
      bag_mealworms: 0,
    });
    // The next day the pouch is empty: gold again.
    app.clock.now += TIME.DAY;
    expect((await anna.agent.json('POST', `/api/owls/${chick}/feed`)).status).toBe(200);
    expect(gold()).toBe((before ?? 0) - GOLD.MEALWORM_PRICE);
  });

  it('owl biscuits do not feed chicks and mealworms do not feed grown owls', async () => {
    setGold(app, anna, 100);
    const owl = await buyOwl(app, anna, 'waldkauz', 'Waldi');
    app.db.run('UPDATE owls SET energy = 0 WHERE id = ?', owl);
    app.db.run('UPDATE users SET bag_mealworms = 3 WHERE id = ?', anna.id);
    const before = app.db.get<{ gold: number }>('SELECT gold FROM users WHERE id = ?', anna.id);
    expect((await anna.agent.json('POST', `/api/owls/${owl}/feed`)).status).toBe(200);
    expect(app.db.get('SELECT gold, bag_mealworms FROM users WHERE id = ?', anna.id)).toEqual({
      gold: (before?.gold ?? 0) - GOLD.FEED_PRICE,
      bag_mealworms: 3,
    });
  });
});

describe('settings for letters (SPEC 8.10)', () => {
  it('hiding paid feeding and the planned delivery are off by default and switch on', async () => {
    const before = await anna.agent.json<{
      profile: { hidePaidCare: boolean; scheduledDelivery: boolean };
    }>('GET', '/api/sync');
    expect(before.body.profile).toMatchObject({ hidePaidCare: false, scheduledDelivery: false });
    const after = await settings(anna, { hidePaid: true, scheduled: true });
    expect(after.body.profile).toMatchObject({ hidePaidCare: true, scheduledDelivery: true });
    // Missing values stay as they are.
    const again = await settings(anna, {});
    expect(again.body.profile).toMatchObject({ hidePaidCare: true, scheduledDelivery: true });
  });
});

describe('planned delivery (SPEC 8.4, 9.4.2)', () => {
  it('needs the setting', async () => {
    setGold(app, anna, 100);
    const owl = await buyOwl(app, anna);
    const at = (await earliest(owl)) + 5 * TIME.HOUR;
    expect((await send(anna, ben, owl, at)).body).toMatchObject({ code: 'schedule_off' });
  });

  it('the owl naps 10–30 km before the recipient and arrives at the planned time', async () => {
    setGold(app, anna, 100);
    const owl = await buyOwl(app, anna);
    await settings(anna, { scheduled: true });
    const first = await earliest(owl);
    const planned = first + 20 * TIME.HOUR;
    const sent = await send(anna, ben, owl, planned);
    expect(sent.status).toBe(200);
    expect(Math.abs(sent.body.letters[0]!.arrivesAt - planned)).toBeLessThanOrEqual(TIME.MINUTE);
    const flight = flightOf(owl);
    const stop = routeOf(flight)[0]!;
    expect(stop.arriveAt).toBe(planned);
    expect(stop.waitKm).toBeGreaterThanOrEqual(FLIGHT.SCHEDULE_WAIT_MIN_KM);
    expect(stop.waitKm).toBeLessThanOrEqual(FLIGHT.SCHEDULE_WAIT_MAX_KM);
    const nap = naps(flight)[0];
    expect(nap && nap.kind === 'sleep' && distanceKm(nap.at, HAMBURG)).toBeCloseTo(
      stop.waitKm ?? 0,
      0,
    );
    // During the nap the owl card says so; the letter is not there yet.
    advanceTo(app, first + 10 * TIME.HOUR);
    const owls = await anna.agent.json<{
      owls: { id: string; absence: { waiting: boolean; sleeping: boolean } | null }[];
    }>('GET', '/api/owls');
    expect(owls.body.owls.find((entry) => entry.id === owl)?.absence).toMatchObject({
      waiting: true,
      sleeping: true,
    });
    const letter = sent.body.letters[0]!.id;
    const status = () =>
      app.db.get<{ status: string }>('SELECT status FROM letters WHERE id = ?', letter)?.status;
    expect(status()).toBe('in_flight');
    advanceTo(app, planned + TIME.MINUTE);
    expect(status()).toBe('delivered');
  });

  it('keeps the planned time when the recipient moves during the nap', async () => {
    setGold(app, anna, 100);
    const owl = await buyOwl(app, anna);
    await settings(anna, { scheduled: true });
    const planned = (await earliest(owl)) + 30 * TIME.HOUR;
    await send(anna, ben, owl, planned);
    advanceTo(app, planned - 10 * TIME.HOUR);
    const moved = await ben.agent.json('PATCH', '/api/account/home', {
      home: { lat: 53.08, lon: 8.8 },
    });
    expect(moved.status).toBe(200);
    const flight = flightOf(owl);
    expect(Math.abs(routeOf(flight)[0]!.arrivesAt - planned)).toBeLessThanOrEqual(TIME.MINUTE);
    const nap = naps(flight).find((segment) => segment.t0 >= app.clock.now);
    expect(
      nap && nap.kind === 'sleep' && distanceKm(nap.at, { lat: 53.08, lon: 8.8 }),
    ).toBeLessThan(FLIGHT.SCHEDULE_WAIT_MAX_KM + 0.5);
  });

  it('at most three days later than possible; earlier than possible flies straight there', async () => {
    setGold(app, anna, 100);
    const owl = await buyOwl(app, anna);
    await settings(anna, { scheduled: true });
    const first = await earliest(owl);
    const tooLate = first + (FLIGHT.SCHEDULE_MAX_DELAY_HOURS + 1) * TIME.HOUR;
    expect((await send(anna, ben, owl, tooLate)).body).toMatchObject({ code: 'arrive_too_late' });
    const sent = await send(anna, ben, owl, first - TIME.HOUR);
    expect(sent.body.letters[0]!.arrivesAt).toBe(first);
    expect(routeOf(flightOf(owl))[0]!.arriveAt).toBeUndefined();
    expect(naps(flightOf(owl))).toHaveLength(0);
  });

  it('gold and a gift arrive at the planned time; the earliest arrival of a gift', async () => {
    setGold(app, anna, 500);
    const goldOwl = await buyOwl(app, anna, 'bartkauz', 'Bart');
    const giftOwl = await buyOwl(app, anna, 'schleiereule', 'Schleier');
    await settings(anna, { scheduled: true });
    // Gold and an owl as gifts on the same day: a privileged player may (SPEC 9.1.5, 9.1.7).
    app.db.run(
      'INSERT INTO privileged_users (user_id, since_at, until_at) VALUES (?, ?, NULL)',
      anna.id,
      app.clock.now,
    );
    const goldAt = (await earliest(goldOwl)) + 6 * TIME.HOUR;
    const gold = await anna.agent.json<{ token: string; arrivesAt: number }>(
      'POST',
      '/api/gold/prepare',
      { recipient: ben.id, amount: 20, owlId: goldOwl, withCover: false, arriveAt: goldAt },
    );
    expect(Math.abs(gold.body.arrivesAt - goldAt)).toBeLessThanOrEqual(TIME.MINUTE);
    const goldSent = await anna.agent.json<{ arrivesAt: number }>('POST', '/api/gold/send', {
      token: gold.body.token,
    });
    expect(Math.abs(goldSent.body.arrivesAt - goldAt)).toBeLessThanOrEqual(TIME.MINUTE);

    const giftFirst = await anna.agent.json<{ arrivesAt: number }>(
      'POST',
      '/api/flights/earliest',
      { owlId: giftOwl, recipient: ben.id },
    );
    expect(giftFirst.status).toBe(200);
    const giftAt = giftFirst.body.arrivesAt + 2 * TIME.DAY;
    const gift = await anna.agent.json<{ token: string; arrivesAt: number }>(
      'POST',
      `/api/owls/${giftOwl}/gift/prepare`,
      { recipient: ben.id, withCover: false, arriveAt: giftAt },
    );
    expect(Math.abs(gift.body.arrivesAt - giftAt)).toBeLessThanOrEqual(TIME.MINUTE);
  });
});

describe('migration 0030 (v1.5.1)', () => {
  it('keeps vouchers and switches the new settings off', () => {
    const db = openDatabase(path.join(tempDir(), 'db.sqlite'));
    const migrations = loadMigrations();
    migrate(db, migrations.slice(0, 29));
    db.run(
      `INSERT INTO vouchers (id, hmac, hint, kind, gold, species, count, created_at, expires_at)
       VALUES ('v', x'01', 'ABCD', 'treats', NULL, NULL, 7, 1, 2)`,
    );
    expect(migrate(db, migrations.slice(0, 30))).toEqual([30]);
    expect(db.get('SELECT kind, count FROM vouchers')).toEqual({ kind: 'treats', count: 7 });
    db.run(
      `INSERT INTO vouchers (id, hmac, hint, kind, gold, species, count, created_at, expires_at)
       VALUES ('w', x'02', 'EFGH', 'mealworms', NULL, NULL, 3, 1, 2)`,
    );
    expect(db.all('SELECT kind FROM vouchers ORDER BY id')).toEqual([
      { kind: 'treats' },
      { kind: 'mealworms' },
    ]);
    db.close();
  });
});
