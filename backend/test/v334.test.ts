/**
 * Version 3.3.4: the findings of the external audit of v3.3.3 (login counters under parallel
 * requests, drafts, care, chicks, deletion, bots, limits) and the new rules of the game – active
 * players (SPEC 9.1.5) and chicks in the owl bazaar (SPEC 9.13).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { ServerResponse } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OWL, SECURITY, TIME, TWO_FACTOR } from '@posteulen/shared/constants.ts';
import * as client from '@posteulen/shared/crypto/opaque-client.ts';
import { toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { sealLetter } from '@posteulen/shared/crypto/letter.ts';
import { maxOwnOwls } from '@posteulen/shared/game/owls.ts';
import { openDatabase } from '../src/db/database.ts';
import { loadMigrations, migrate } from '../src/db/migrate.ts';
import { finishSetup, startSetup, userSubject } from '../src/auth/two-factor.ts';
import { base32Decode, hotp, timeStep } from '../src/auth/totp.ts';
import { giftBlockOf, recordGift } from '../src/accounts/stats.ts';
import { beginFinalDeletion } from '../src/accounts/lifecycle.ts';
import { grantPrivilege, revokePrivilege } from '../src/gold/privilege.ts';
import { eggChanceOf } from '../src/owls/pairs.ts';
import { currentEnergy, type OwlRow } from '../src/owls/model.ts';
import { admit } from '../src/rescue/service.ts';
import { EventHub } from '../src/events/hub.ts';
import { routeOf, turnBackBetween, type FlightRow } from '../src/flights/service.ts';
import { utcDay } from '../src/security/ids.ts';
import { generateCaddyfile } from '../src/ops/caddyfile.ts';
import { setPanelTorEnabled, setTorEnabled } from '../src/ops/tor.ts';
import { tempDir } from './helpers.ts';
import {
  advanceTo,
  Agent,
  buyOwl,
  couple,
  HAMBURG,
  login,
  looksActive,
  panelAgent,
  person,
  setGold,
  testApp,
  USER_ORIGIN,
  withoutBots,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp;
let anna: Person;
let ben: Person;

beforeEach(async () => {
  app = await testApp({ giftRule: true });
  anna = await person(app, 'Anna');
  ben = await person(app, 'Ben', HAMBURG);
  withoutBots(app);
});
afterEach(async () => {
  await app.ctx.centralBots.idle();
  await app.close();
});

const PASSWORD = 'ein sehr langes Passwort';
const owlRow = (id: string) => app.db.get<OwlRow>('SELECT * FROM owls WHERE id = ?', id)!;
const flightOf = (owlId: string) =>
  app.db.get<FlightRow>("SELECT * FROM flights WHERE owl_id = ? AND state = 'active'", owlId)!;
const idOf = (text: string): string => `${text}${'x'.repeat(22)}`.slice(0, 22);

function addOwl(who: Person, key: string, over: Record<string, string | number | null> = {}) {
  const id = idOf(key);
  const row = {
    id,
    owner_id: who.id,
    kind: 'own',
    species: 'waldkauz',
    sex: 'f',
    name: `Eule ${key}`,
    energy: 300,
    energy_at: app.clock.now,
    owned_since: '2026-01-01',
    created_at: 0,
    is_chick: 0,
    ...over,
  };
  app.db.run(
    `INSERT INTO owls (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row)
      .map(() => '?')
      .join(', ')})`,
    ...Object.values(row),
  );
  return id;
}

async function send(
  from: Person,
  to: Person[],
  owlId: string,
  extra: { restHours?: number; draftOf?: string } = {},
) {
  const prepared = await from.agent.json<{
    token: string;
    letters: { recipientId: string; letterId: string; sentAt: number }[];
  }>('POST', '/api/letters/prepare', {
    recipients: to.map((who) => who.id),
    parchment: 'small',
    owlId,
    ...(extra.restHours ? { rest: extra.restHours } : {}),
  });
  expect(prepared.status, JSON.stringify(prepared.body)).toBe(200);
  const items = [];
  for (const letter of prepared.body.letters) {
    const sealed = await sealLetter(
      {
        letterId: letter.letterId,
        senderId: from.id,
        recipientId: letter.recipientId,
        sentAt: letter.sentAt,
        kind: 'letter',
        parchment: 'small',
      },
      'Hallo!',
      {
        senderEd25519Secret: from.identity.ed25519Secret,
        senderKemPublic: null,
        recipientKemPublic: null,
        senderX25519Public: from.identity.x25519Public,
        recipientX25519Public: to.find((who) => who.id === letter.recipientId)!.identity
          .x25519Public,
      },
    );
    items.push({
      letterId: letter.letterId,
      ciphertext: toBase64Url(sealed.ciphertext),
      wrapRecipient: toBase64Url(sealed.wrapRecipient),
      wrapSender: toBase64Url(sealed.wrapSender),
    });
  }
  const sent = await from.agent.json<{ letters: { arrivesAt: number }[] }>(
    'POST',
    '/api/letters/send',
    {
      token: prepared.body.token,
      items,
      ...(extra.draftOf ? { draftOf: extra.draftOf } : {}),
    },
  );
  expect(sent.status, JSON.stringify(sent.body)).toBe(200);
  return sent.body.letters[0]!.arrivesAt;
}

describe('counters under parallel requests (audit H-02, M-03, L-01, L-02)', () => {
  it('a login ticket allows five codes, however many are sent at the same time', async () => {
    const subject = userSubject(anna.id);
    const { secret } = startSetup(app.ctx, subject, 'Anna', app.clock.now);
    const code = () => hotp(base32Decode(secret), timeStep(app.clock.now));
    await finishSetup(app.ctx, subject, anna.id, code(), app.clock.now);
    app.clock.now += TWO_FACTOR.PERIOD_SECONDS * 1000;
    const agent = new Agent(app.userApi, USER_ORIGIN);
    const ticket = (await login(agent, 'Anna', PASSWORD)).body['ticket'];
    const wrong = code() === '000000' ? '111111' : '000000';
    const answers = await Promise.all(
      Array.from({ length: 20 }, () =>
        agent.json<{ code: string }>('POST', '/api/login/two-factor', { ticket, code: wrong }),
      ),
    );
    const count = (text: string) => answers.filter((answer) => answer.body.code === text).length;
    // Four times "wrong", the fifth and everything after it: the ticket is used up.
    expect(count('two_factor_wrong') + count('login_failed')).toBe(20);
    expect(count('two_factor_wrong')).toBeLessThan(TWO_FACTOR.TICKET_TRIES);
    // Not even the right code opens it now.
    const late = await agent.json('POST', '/api/login/two-factor', { ticket, code: code() });
    expect(late.body).toMatchObject({ code: 'login_failed' });
    // Only tries that were checked count as failures of the name (at most five and the login).
    expect(app.ctx.guards.names.waitMs('anna', app.clock.now)).toBeLessThanOrEqual(4000);
  });

  it('the fifth code of a ticket may still be the right one', async () => {
    const subject = userSubject(anna.id);
    const { secret } = startSetup(app.ctx, subject, 'Anna', app.clock.now);
    const code = () => hotp(base32Decode(secret), timeStep(app.clock.now));
    await finishSetup(app.ctx, subject, anna.id, code(), app.clock.now);
    app.clock.now += TWO_FACTOR.PERIOD_SECONDS * 1000;
    const agent = new Agent(app.userApi, USER_ORIGIN);
    const ticket = (await login(agent, 'Anna', PASSWORD)).body['ticket'];
    const wrong = code() === '000000' ? '111111' : '000000';
    for (let i = 1; i < TWO_FACTOR.TICKET_TRIES; i++)
      await agent.json('POST', '/api/login/two-factor', { ticket, code: wrong });
    expect(
      (await agent.json('POST', '/api/login/two-factor', { ticket, code: code() })).status,
    ).toBe(200);
  });

  it('logins sent at the same time do not pass the captcha threshold together', async () => {
    await client.ready();
    const start = client.startLogin(PASSWORD);
    const answers = await Promise.all(
      Array.from({ length: 12 }, () =>
        new Agent(app.userApi, USER_ORIGIN).json<{ status: string }>('POST', '/api/login/start', {
          name: 'Niemand',
          startLoginRequest: start.request,
        }),
      ),
    );
    const ok = answers.filter((answer) => answer.body.status === 'ok').length;
    expect(ok).toBe(SECURITY.LOGIN_CAPTCHA_FROM_FAILURE);
  });

  it('a second-factor setup is gone after five wrong codes', async () => {
    const subject = userSubject(anna.id);
    const { secret } = startSetup(app.ctx, subject, 'Anna', app.clock.now);
    const right = hotp(base32Decode(secret), timeStep(app.clock.now));
    const wrong = right === '000000' ? '111111' : '000000';
    const attempt = (code: string) =>
      finishSetup(app.ctx, subject, anna.id, code, app.clock.now).then(
        () => 'ok',
        (error: { code: string }) => error.code,
      );
    for (let i = 1; i < TWO_FACTOR.TICKET_TRIES; i++)
      expect(await attempt(wrong)).toBe('two_factor_wrong');
    expect(await attempt(wrong)).toBe('two_factor_setup_expired');
    expect(await attempt(right)).toBe('two_factor_setup_expired');
  });

  it('a fresh login in a panel needs the captcha after three failures, like the login', async () => {
    const admin = await panelAgent(app);
    await client.ready();
    const start = client.startLogin('falsches Passwort');
    const request = { startLoginRequest: start.request, purpose: 'password' };
    const tryOnce = (extra = {}) =>
      admin.json<{ status: string }>('POST', '/api/reauth/start', { ...request, ...extra });
    for (let i = 0; i < SECURITY.LOGIN_CAPTCHA_FROM_FAILURE; i++)
      expect((await tryOnce()).body.status).toBe('ok');
    expect((await tryOnce()).body.status).toBe('captcha_required');
    expect((await tryOnce({ altcha: await admin.altcha() })).body.status).toBe('ok');
  });
});

it('a closed live stream never removes the one of a newer login (audit L-03)', () => {
  const hub = new EventHub();
  const stream = () => {
    const closers: (() => void)[] = [];
    const written: string[] = [];
    const response = {
      on: (_event: string, work: () => void) => closers.push(work),
      write: (text: string) => written.push(text),
      end: () => undefined,
    } as unknown as ServerResponse;
    return { response, written, close: () => closers.forEach((work) => work()) };
  };
  const before = stream();
  hub.add('u', before.response);
  hub.close('u');
  const after = stream();
  hub.add('u', after.response);
  // The socket of the old stream closes only now.
  before.close();
  hub.notify('u', 'chats');
  expect(after.written).toHaveLength(1);
  hub.shutdown();
});

describe('letter drafts go with the letter (audit M-02, SPEC 8.4)', () => {
  const BLOB = 'A'.repeat(5500);
  const drafts = () =>
    app.db
      .all<{ peer_id: string }>('SELECT peer_id FROM letter_drafts WHERE owner_id = ?', anna.id)
      .map((row) => row.peer_id);

  it('in the same transaction: of the conversation it was written in, else of the only recipient', async () => {
    const carla = await person(app, 'Carla', HAMBURG);
    await couple(anna, ben);
    await couple(anna, carla);
    setGold(app, anna, 500);
    const owl = await buyOwl(app, anna, 'schneeeule');
    for (const who of [ben, carla])
      expect((await anna.agent.json('PUT', `/api/drafts/${who.id}`, { blob: BLOB })).status).toBe(
        200,
      );
    // Written to both in Ben's conversation: the draft for Carla stays.
    await send(anna, [ben, carla], owl, { draftOf: ben.id });
    expect(drafts()).toEqual([carla.id]);
    // An older app does not say where: the only recipient's.
    const other = await buyOwl(app, anna, 'waldkauz', 'Zweite');
    await send(anna, [carla], other);
    expect(drafts()).toEqual([]);
  });
});

describe('owls (audit M-06, M-07, M-15, M-16)', () => {
  it('the last feeding in the rescue centre still counts for the energy', async () => {
    setGold(app, anna, 500);
    const id = addOwl(anna, 'krank', { energy: 100 });
    app.db.transaction(() => admit(app.ctx, owlRow(id), app.clock.now, (work) => work()));
    app.db.run('UPDATE rescue_cases SET needed = 1 WHERE owl_id = ?', id);
    const before = currentEnergy(app.ctx, owlRow(id), app.clock.now);
    const fed = await anna.agent.json('POST', `/api/rescue/own/${id}/feed`, {});
    expect(fed.status, JSON.stringify(fed.body)).toBe(200);
    expect(owlRow(id).state).toBe('home');
    expect(owlRow(id).energy).toBeGreaterThan(before);
  });

  it('a male counts as a partner only from the day it grew up', () => {
    const now = app.clock.now;
    const female = addOwl(anna, 'frau');
    const male = addOwl(anna, 'mann', {
      sex: 'm',
      is_chick: 1,
      hatched_at: now - 14 * TIME.DAY,
      adult_at: now,
    });
    const alone = eggChanceOf(app.ctx, owlRow(female), now);
    app.ctx.queue.schedule('chick_adult', male, now);
    advanceTo(app, now);
    expect(owlRow(male)).toMatchObject({ is_chick: 0, adult_at: null, grown_at: now });
    expect(eggChanceOf(app.ctx, owlRow(female), now)).toBe(alone);
    expect(eggChanceOf(app.ctx, owlRow(female), now + 3 * TIME.DAY)).toBeCloseTo(2 * alone, 10);
  });

  it('a gift that turns back does not come home bored by its own flight', async () => {
    await couple(anna, ben);
    for (const who of [anna, ben]) looksActive(app, who.id);
    setGold(app, anna, 500);
    const owl = await buyOwl(app, anna, 'waldkauz');
    const idle = 5 * TIME.DAY;
    app.db.run('UPDATE owls SET idle_ms = ?, idle_at = ? WHERE id = ?', idle, app.clock.now, owl);
    const prepared = await anna.agent.json<{ token: string }>(
      'POST',
      `/api/owls/${owl}/gift/prepare`,
      { recipient: ben.id, withCover: false },
    );
    expect(prepared.status, JSON.stringify(prepared.body)).toBe(200);
    const sent = await anna.agent.json('POST', `/api/owls/${owl}/gift/send`, {
      token: prepared.body.token,
    });
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    app.clock.now += 3 * TIME.HOUR;
    app.db.transaction(() =>
      turnBackBetween(app.ctx, anna.id, ben.id, app.clock.now, (work) => work()),
    );
    const home = routeOf(flightOf(owl)).find((stop) => stop.type === 'home')!.arrivesAt;
    advanceTo(app, home);
    const row = app.db.get('SELECT state, idle_ms, idle_at FROM owls WHERE id = ?', owl);
    expect(row).toMatchObject({ state: 'home', idle_ms: idle });
    expect(Math.abs(Number((row as { idle_at: number }).idle_at) - home)).toBeLessThan(2);
  });

  it('owls on their way as a gift count for the limit – buying and hatching', async () => {
    setGold(app, anna, 5000);
    const owned = app.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM owls WHERE owner_id = ? AND kind = 'own'",
      anna.id,
    )!.n;
    for (let i = owned; i < maxOwnOwls() - 1; i++) addOwl(anna, `o${i}`);
    const list = () => anna.agent.json<{ canBuy: boolean }>('GET', '/api/owls');
    expect((await list()).body.canBuy).toBe(true);
    // Ben's gift is on its way to Anna.
    await couple(anna, ben);
    looksActive(app, ben.id);
    setGold(app, ben, 500);
    const gift = await buyOwl(app, ben, 'waldkauz', 'Geschenk');
    const prepared = await ben.agent.json<{ token: string }>(
      'POST',
      `/api/owls/${gift}/gift/prepare`,
      { recipient: anna.id, withCover: false },
    );
    const sent = await ben.agent.json('POST', `/api/owls/${gift}/gift/send`, {
      token: prepared.body.token,
    });
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    expect((await list()).body.canBuy).toBe(false);
  });
});

it('an owl resting with a deleted account flies home at once (audit M-09)', async () => {
  await couple(anna, ben);
  setGold(app, anna, 500);
  const owl = await buyOwl(app, anna, 'schneeeule');
  advanceTo(app, await send(anna, [ben], owl, { restHours: 24 }));
  expect(routeOf(flightOf(owl))[0]!.status).toBe('resting');
  app.db.transaction(() => beginFinalDeletion(app.ctx, ben.id, app.clock.now, (work) => work()));
  const route = routeOf(flightOf(owl));
  expect(route[0]!.status).toBe('done');
  expect(route[1]!.arrivesAt - app.clock.now).toBeLessThan(24 * TIME.HOUR);
});

it('gifts of a privileged player leave no waiting time behind (audit L-04)', () => {
  looksActive(app, anna.id);
  grantPrivilege(app.ctx, 'Anna', null, app.clock.now, (work) => work());
  recordGift(app.ctx, anna.id, app.clock.now);
  revokePrivilege(app.ctx, 'Anna', app.clock.now, (work) => work());
  expect(giftBlockOf(app.ctx, anna.id, app.clock.now)).toBeNull();
  recordGift(app.ctx, anna.id, app.clock.now);
  expect(giftBlockOf(app.ctx, anna.id, app.clock.now)).toBe('recent_gift');
});

describe('active players (SPEC 9.1.5)', () => {
  it('one pen friendship is enough: three letters each way, looking in every three days', async () => {
    await couple(anna, ben);
    setGold(app, anna, 500);
    setGold(app, ben, 500);
    const annas = await buyOwl(app, anna, 'schneeeule');
    const bens = await buyOwl(app, ben, 'schneeeule');
    const start = app.clock.now;
    for (let visit = 0; visit < 5; visit++) {
      if (visit > 0) advanceTo(app, start + visit * 3 * TIME.DAY);
      expect(giftBlockOf(app.ctx, anna.id, app.clock.now)).not.toBeNull();
      app.db.run('UPDATE users SET last_active_date = ?', utcDay(app.clock.now));
      if (visit < 3) {
        await send(anna, [ben], annas);
        await send(ben, [anna], bens);
      }
    }
    expect(giftBlockOf(app.ctx, anna.id, app.clock.now)).toBeNull();
    expect(giftBlockOf(app.ctx, ben.id, app.clock.now)).toBeNull();
  });
});

describe('chicks in the owl bazaar (SPEC 9.13)', () => {
  interface Offer {
    id: string;
    isChick: boolean;
    matches: string[];
    want: { age: string | null };
  }
  const offer = (who: Person, owlId: string, wantAge?: string | null) =>
    who.agent.json<{ code?: string }>('POST', '/api/bazaar/offers', {
      owlId,
      wantSpecies: null,
      wantSex: 'f',
      ...(wantAge === undefined ? {} : { wantAge }),
    });
  const bazaar = async (who: Person) =>
    (
      await who.agent.json<{ offers: Offer[]; owls: { id: string; isChick: boolean }[] }>(
        'GET',
        '/api/bazaar',
      )
    ).body;
  const chickOf = (who: Person, key: string, giftState: string) => {
    const clutch = idOf(`c${key}`);
    const now = app.clock.now;
    app.db.run(
      'INSERT INTO clutches (id, owner_id, species, hatched_at, gift_state) VALUES (?, ?, ?, ?, ?)',
      clutch,
      who.id,
      'waldkauz',
      now - TIME.DAY,
      giftState,
    );
    const id = addOwl(who, key, {
      is_chick: 1,
      clutch_id: clutch,
      hatched_at: now - TIME.DAY,
      adult_at: now + 13 * TIME.DAY,
    });
    app.ctx.queue.schedule('chick_adult', id, now + 13 * TIME.DAY);
    return { id, clutch };
  };
  beforeEach(() => {
    for (const who of [anna, ben]) looksActive(app, who.id);
  });

  it('not while a chick of the clutch must still be given away', async () => {
    const { id, clutch } = chickOf(anna, 'kueken', 'open');
    expect((await offer(anna, id, null)).body.code).toBe('bazaar_owl_not_ready');
    app.db.run("UPDATE clutches SET gift_state = 'sent' WHERE id = ?", clutch);
    expect((await offer(anna, id, null)).status).toBe(200);
  });

  it('a wish may ask for a chick; offers of older apps mean grown-up owls', async () => {
    const bens = chickOf(ben, 'kueken', 'none').id;
    await offer(anna, addOwl(anna, 'eins'));
    await offer(anna, addOwl(anna, 'zwei'), 'chick');
    await offer(anna, addOwl(anna, 'drei'), null);
    const seen = await bazaar(ben);
    expect(seen.owls).toMatchObject([{ id: bens, isChick: true }]);
    const matching = (age: string | null) =>
      seen.offers.find((item) => item.want.age === age)!.matches;
    expect(matching('adult')).toEqual([]);
    expect(matching('chick')).toEqual([bens]);
    expect(matching(null)).toEqual([bens]);
  });

  it('an owl of the post office brings the chick, which grows up a week after its arrival', async () => {
    const { id } = chickOf(anna, 'kueken', 'none');
    const bens = addOwl(ben, 'alt');
    app.db.run('UPDATE owls SET energy = 123 WHERE id = ?', id);
    const energy = currentEnergy(app.ctx, owlRow(id), app.clock.now);
    await offer(anna, id, 'adult');
    const target = (await bazaar(ben)).offers[0]!;
    expect(target).toMatchObject({ isChick: true, matches: [bens] });
    const swapped = await ben.agent.json('POST', `/api/bazaar/offers/${target.id}/accept`, {
      owlId: bens,
    });
    expect(swapped.status, JSON.stringify(swapped.body)).toBe(200);
    expect(owlRow(id)).toMatchObject({
      owner_id: ben.id,
      name: null,
      state: 'flying',
      clutch_id: null,
      adult_at: null,
    });
    const message = app.db.get<{ params: string }>(
      "SELECT params FROM system_messages WHERE user_id = ? AND type = 'bazaar_trade'",
      ben.id,
    )!;
    expect(JSON.parse(message.params)).toMatchObject({ chick: 1, species: 'waldkauz' });
    const flight = flightOf(id);
    expect(flight).toMatchObject({ chick_id: id, holder_id: ben.id });
    // The carrier's pace, not the one of a chick (1 hour of flight, 1 hour of rest).
    expect((JSON.parse(flight.profile) as { mode: string }).mode).toBe('adult');
    expect(currentEnergy(app.ctx, owlRow(id), app.clock.now + TIME.HOUR)).toBe(energy);
    const list = await ben.agent.json<{
      owls: { id: string; isChick: boolean; absence: { trade: unknown } | null }[];
    }>('GET', '/api/owls');
    expect(list.body.owls.find((owl) => owl.id === id)).toMatchObject({
      isChick: true,
      absence: { trade: { phase: 'coming' } },
    });
    advanceTo(app, flight.ends_at);
    const landed = owlRow(id);
    expect(landed).toMatchObject({ state: 'home', is_chick: 1, energy, km_flown: 0 });
    expect(
      Math.abs(landed.adult_at! - flight.ends_at - OWL.CHICK_ADULT_AT_RECIPIENT_DAYS * TIME.DAY),
    ).toBeLessThan(2);
    const homecomings = await ben.agent.json<{ homecomings: Record<string, unknown>[] }>(
      'GET',
      '/api/homecomings',
    );
    expect(homecomings.body.homecomings).toMatchObject([{ kind: 'trade', species: 'waldkauz' }]);
    expect(homecomings.body.homecomings[0]!['chickLook']).toBeTypeOf('number');
    // The old date (still with its first keeper) no longer counts, the new one does.
    advanceTo(app, landed.adult_at!);
    expect(owlRow(id).is_chick).toBe(0);
  });

  it('stays open while the deletion of the account is only asked for (audit M-08, SPEC 7.5)', async () => {
    app.db.run("UPDATE users SET state = 'deletion_pending' WHERE id = ?", anna.id);
    expect((await offer(anna, addOwl(anna, 'eins'), null)).status).toBe(200);
    expect((await bazaar(ben)).offers).toHaveLength(1);
  });
});

it('migration 0041: letters still stored are counted, offers mean grown-up owls', () => {
  const db = openDatabase(path.join(tempDir(), 'db.sqlite'));
  const migrations = loadMigrations();
  migrate(db, migrations.slice(0, 40));
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('PRAGMA ignore_check_constraints = ON');
  const day = Date.UTC(2026, 11, 20, 8);
  // Two accounts, only what the migration looks at.
  const columns = db
    .all<{ name: string; notnull: number; dflt_value: unknown; type: string }>(
      'SELECT name, "notnull", dflt_value, type FROM pragma_table_info(\'users\')',
    )
    .filter((column) => column.notnull === 1 && column.dflt_value === null);
  for (const id of ['a', 'b']) {
    const values = columns.map((column) => {
      if (column.name === 'id' || column.name.startsWith('name_')) return id;
      if (column.name === 'last_active_date' || column.name === 'created_on') return '2026-12-20';
      return column.type === 'BLOB' ? new Uint8Array(1) : column.type === 'TEXT' ? 'x' : 1;
    });
    db.run(
      `INSERT INTO users (${columns.map((column) => column.name).join(', ')}) VALUES (${values.map(() => '?').join(', ')})`,
      ...values,
    );
  }
  for (const [index, kind] of (['letter', 'letter', 'cover_gold'] as const).entries())
    db.run(
      `INSERT INTO letters (id, sender_id, recipient_id, kind, parchment, sent_at, arrives_at, status, owl_name, owl_species)
       VALUES (?, 'a', 'b', ?, 'small', ?, ?, 'delivered', 'Wilma', 'waldkauz')`,
      `l${index}`,
      kind,
      day,
      day,
    );
  db.run(
    "INSERT OR REPLACE INTO activity_days (user_id, day, active, sent_human, received_human) VALUES ('a', '2026-12-20', 1, 1, 0), ('b', '2026-12-20', 1, 0, 1), ('b', '2026-12-19', 1, 0, 1)",
  );
  db.run(
    "INSERT INTO bazaar_offers (id, user_id, owl_id, want_sex, created_at, expires_at) VALUES ('o', 'a', 'x', 'f', 1, 2)",
  );
  expect(migrate(db, migrations.slice(0, 41))).toEqual([41]);
  expect(
    db.all('SELECT user_id, day, sent_human, received_human FROM activity_days ORDER BY 1, 2'),
  ).toEqual([
    { user_id: 'a', day: '2026-12-20', sent_human: 2, received_human: 0 },
    // The letter of that day is no longer stored: it still counts as one.
    { user_id: 'b', day: '2026-12-19', sent_human: 0, received_human: 1 },
    { user_id: 'b', day: '2026-12-20', sent_human: 0, received_human: 2 },
  ]);
  expect(db.all('SELECT want_age FROM bazaar_offers')).toEqual([{ want_age: 'adult' }]);
  db.close();
});

// ── Server scripts and Caddy (audit H-01, M-01, M-05, M-10, M-13) ──

const REPO = path.resolve(import.meta.dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(REPO, file), 'utf8');

/** Runs bash with lib.sh and server-check.sh read in; `$1…` are the arguments. */
function bash(script: string, ...args: string[]) {
  return spawnSync(
    'bash',
    ['-c', `source "$1/deploy/server-check.sh"; set +e; shift; ${script}`, '_', REPO, ...args],
    { encoding: 'utf8' },
  );
}

describe('Caddyfile (SPEC 16.2, 16.5)', () => {
  const onion = (letter: string) => `${letter.repeat(56)}.onion`;
  const file = (adminOn: boolean) =>
    generateCaddyfile({
      domain: 'posteulen.de',
      testMode: false,
      webRoot: '/w',
      adminRoot: '/a',
      botsRoot: '/b',
      localDir: '/etc/posteulen/local',
      userPort: 3001,
      adminPort: 3002,
      botsPort: 3003,
      onion: { host: onion('a'), listenPort: 3005, apiPort: 3004, active: true },
      adminOnion: { host: onion('b'), listenPort: 3006, apiPort: 3008, enabled: adminOn },
      botsOnion: { host: onion('c'), listenPort: 3007, apiPort: 3009 },
    }).split(/\n(?=[^\s}])/);
  const block = (sites: string[], start: string) => sites.find((s) => s.startsWith(start)) ?? '';

  it('H-01: the own rules stand in a route before everything that answers', () => {
    const sites = file(true);
    for (const [start, rules] of [
      ['admin.posteulen.de {', 'admin'],
      ['bots.posteulen.de {', 'bots'],
      [`http://${onion('b')}:3006 {`, 'admin'],
      [`http://${onion('c')}:3007 {`, 'bots'],
    ] as const) {
      const site = block(sites, start);
      const route = site.indexOf(
        '\troute {\n\t\timport /etc/posteulen/local/' + rules + '-*.caddy',
      );
      expect(route, start).toBeGreaterThan(0);
      // Nothing answers outside of the route: `respond` in a rule would come too late there.
      expect(site.slice(0, route)).not.toMatch(/handle|file_server|reverse_proxy/);
      expect(site.slice(route)).not.toMatch(/\n\t(handle|file_server|reverse_proxy)/);
      expect(site.match(/\{/g)?.length).toBe(site.match(/\}/g)?.length);
    }
    expect(block(sites, 'posteulen.de {')).not.toContain('import');
  });

  it('M-05: a panel switched off in the Tor network serves nothing and is not announced', () => {
    const off = file(false);
    const site = block(off, `http://${onion('b')}:3006 {`);
    expect(site).toContain('\trespond 503\n');
    expect(site).toContain('bind 127.0.0.1');
    expect(site).not.toMatch(/file_server|reverse_proxy|root/);
    expect(block(off, 'admin.posteulen.de {')).not.toContain('Onion-Location');
    expect(block(off, 'bots.posteulen.de {')).toContain(`http://${onion('c')}{uri}`);
    expect(block(file(true), 'admin.posteulen.de {')).toContain(`http://${onion('b')}{uri}`);
  });
});

it('M-05: the switches of the panels reach the server scripts', () => {
  const files = app.config.torPanelSwitchFiles;
  setPanelTorEnabled(app.panelCtx, 'admin', false);
  expect(fs.readFileSync(files.admin, 'utf8')).toBe('off\n');
  expect(fs.readFileSync(files.bots, 'utf8')).toBe('on\n');
  // The main switch leaves them alone: switched on again, each panel is as it was.
  setTorEnabled(app.panelCtx, false);
  setTorEnabled(app.panelCtx, true);
  expect(fs.readFileSync(files.admin, 'utf8')).toBe('off\n');
  setPanelTorEnabled(app.panelCtx, 'admin', true);
  expect(fs.readFileSync(files.admin, 'utf8')).toBe('on\n');
});

it('M-05: a switch changed while the helper runs is not lost', () => {
  const { torApplyFile, torPanelSwitchFiles } = app.config;
  // The helper has taken the last request and is still at work …
  fs.rmSync(torApplyFile, { force: true });
  setPanelTorEnabled(app.panelCtx, 'admin', false);
  // … then the change asks for another run; without a change there is none.
  expect(fs.existsSync(torApplyFile)).toBe(true);
  expect(fs.readFileSync(torPanelSwitchFiles.admin, 'utf8')).toBe('off\n');
  fs.rmSync(torApplyFile);
  setPanelTorEnabled(app.panelCtx, 'admin', false);
  expect(fs.existsSync(torApplyFile)).toBe(false);
  // systemd looks at an existing file again after each run; watched files it would miss.
  const unit = read('deploy/systemd/posteulen-tor.path');
  expect(unit).toContain(`PathExists=/var/lib/posteulen-panel/${path.basename(torApplyFile)}\n`);
  expect(unit).not.toMatch(/^Path(Modified|Changed)=/m);
  // The request goes before the switches are read, never after.
  const apply = read('deploy/tor.sh').split('cmd_apply() {')[1]!;
  expect(apply.indexOf('rm -f -- "$PE_TOR_APPLY"')).toBeGreaterThan(apply.indexOf('flock'));
  expect(apply.indexOf('rm -f -- "$PE_TOR_APPLY"')).toBeLessThan(apply.indexOf('tor_wanted'));
});

it('M-10: the firewall opens the ports sshd really uses', () => {
  const ports = (sshd: string, listening = '', socket = '') =>
    bash(
      `sshd() { printf '%s' "$SSHD"; }; ss() { printf '%s' "$SS"; }
       systemctl() { case $1 in is-active) [[ -n $SOCKET ]] ;; show) printf '%s' "$SOCKET" ;; esac; }
       SSHD=$1 SS=$2 SOCKET=$3; ssh_ports`,
      sshd,
      listening,
      socket,
    ).stdout;
  expect(ports('port 22\nlistenaddress [::]:22\nlistenaddress 0.0.0.0:22\n')).toBe('22\n');
  expect(ports('port 2222\nlistenaddress [::]:2222\nlistenaddress 0.0.0.0:2222\n')).toBe('2222\n');
  // Changed in the configuration, not reloaded yet: both, or the open session is the last one.
  const running = 'LISTEN 0 128 0.0.0.0:22 0.0.0.0:* users:(("sshd",pid=1,fd=3))\n';
  expect(ports('listenaddress 0.0.0.0:2222\n', running)).toBe('22\n2222\n');
  expect(ports('', '', '[::]:2022 (Stream)\n')).toBe('2022\n');
  // Only on loopback, or nothing found: never an empty list.
  expect(ports('listenaddress 127.0.0.1:2200\n')).toBe('22\n');
  expect(ports('')).toBe('22\n');
});

it('M-01: installation and the hourly check only offer signed versions', () => {
  expect(read('deploy/install.sh')).toMatch(/verify -eq 1.*?newest_signed_tag/s);
  expect(read('deploy/server-check.sh')).toMatch(/check_updates\(\).*?newest_signed_tag/s);
});

it('M-13: findings taken over are kept in a file of root and listed without the service', () => {
  const dir = tempDir('pe-ioc-');
  fs.writeFileSync(path.join(dir, 'baseline'), 'port 22\n');
  fs.writeFileSync(path.join(dir, 'baseline-at'), '1790000000');
  fs.writeFileSync(
    path.join(dir, 'pending'),
    'aaaaaaaaaaaa tmp /tmp/x\nbbbbbbbbbbbb konto fremd\n',
  );
  fs.writeFileSync(path.join(dir, 'accept'), 'aaaaaaaaaaaa\n');
  const result = bash(
    `as_panel() { "$@"; }; logger() { :; }; ioc_write_state() { :; }
     ioc_accept "$1" "$1/accept"; ioc_list "$1"`,
    dir,
  );
  const [open, taken] = result.stdout.split('Im Adminpanel mit');
  expect(open).toContain('konto fremd');
  expect(open).not.toContain('/tmp/x');
  expect(taken).toMatch(/\d{4}-\d\d-\d\d \d\d:\d\d aaaaaaaaaaaa tmp \/tmp\/x/);
  expect(taken).not.toContain('konto fremd');
});

it('M-04: every unit that runs as root is locked down', () => {
  for (const unit of ['nightly', 'tor-apply', 'tor-failed', 'backup', 'ioc-accept']) {
    const text = read(`deploy/systemd/posteulen-${unit}.service`);
    for (const line of [
      'NoNewPrivileges=yes',
      'ProtectKernelModules=yes',
      'RestrictNamespaces=yes',
    ])
      expect(text, unit).toContain(`\n${line}\n`);
    expect(text, unit).toMatch(/\nProtectSystem=(full|strict)\n/);
  }
});
