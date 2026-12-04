/**
 * Version 2.0.0: the owl bazaar (SPEC 9.13) – offers, anonymity, the swap at home and on the
 * way, the hidden start of the flight to the new holder, expiry and offers that no longer hold –
 * and the system messages that are gone (Anhang C).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BAZAAR, TIME } from '@posteulen/shared/constants.ts';
import { startFlight } from '../src/flights/service.ts';
import { leftHome } from '../src/owls/care.ts';
import { beginFinalDeletion } from '../src/accounts/lifecycle.ts';
import {
  advanceTo,
  BERLIN,
  HAMBURG,
  looksActive,
  PARIS,
  person,
  testApp,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp;
let anna: Person;
let ben: Person;
let carla: Person;

beforeEach(async () => {
  // The rule on gifts applies (a swap counts as one, SPEC 9.1.5); everyone looks active.
  app = await testApp({ giftRule: true });
  app.clock.now = Date.UTC(2026, 11, 7, 9);
  anna = await person(app, 'Anna', BERLIN);
  ben = await person(app, 'Ben', HAMBURG);
  carla = await person(app, 'Carla', PARIS);
  for (const who of [anna, ben, carla]) looksActive(app, who.id);
});
afterEach(async () => {
  await app.ctx.centralBots.idle();
  await app.close();
});

const idOf = (text: string): string => `${text}${'x'.repeat(22)}`.slice(0, 22);

function addOwl(
  who: Person,
  key: string,
  species = 'waldkauz',
  sex: 'f' | 'm' = 'f',
  extra: { name?: string | null; chick?: boolean } = {},
): string {
  const id = idOf(key);
  app.db.run(
    `INSERT INTO owls (id, owner_id, kind, species, sex, name, energy, energy_at, owned_since, created_at, is_chick)
     VALUES (?, ?, 'own', ?, ?, ?, 400, 0, '2026-11-01', 0, ?)`,
    id,
    who.id,
    species,
    sex,
    extra.name === undefined ? `Eule ${key}` : extra.name,
    extra.chick ? 1 : 0,
  );
  return id;
}

const owlRow = (id: string) =>
  app.db.get<{ owner_id: string; name: string | null; state: string; km_flown: number }>(
    'SELECT owner_id, name, state, km_flown FROM owls WHERE id = ?',
    id,
  );

const systemTypes = (who: Person): string[] =>
  app.db
    .all<{ type: string }>(
      'SELECT type FROM system_messages WHERE user_id = ? ORDER BY created_at, id',
      who.id,
    )
    .map((row) => row.type);

function offer(who: Person, owlId: string, wantSpecies: string | null, wantSex: 'f' | 'm' | null) {
  return who.agent.json<{ ok?: boolean; code?: string }>('POST', '/api/bazaar/offers', {
    owlId,
    wantSpecies,
    wantSex,
  });
}

interface View {
  open: boolean;
  giftAgainAt: number | null;
  offers: { id: string; species: string; sex: string; matches: string[]; expiresAt: number }[];
  mine: { id: string; owlId: string; expiresAt: number }[];
  owls: { id: string }[];
}

async function view(who: Person): Promise<View> {
  const result = await who.agent.json<View>('GET', '/api/bazaar');
  expect(result.status).toBe(200);
  return result.body;
}

/** Sends an own owl on a letter flight to `to` (directly in the flight engine). */
function flyTo(from: Person, owlId: string, to: Person): void {
  app.db.transaction(() => {
    app.db.run("UPDATE owls SET state = 'flying' WHERE id = ?", owlId);
    leftHome(app.ctx, owlId, app.clock.now);
    startFlight(app.ctx, {
      holderId: from.id,
      owl: {
        id: owlId,
        kind: 'own',
        name: owlRow(owlId)?.name ?? '',
        species: 'waldkauz',
        energy: 400,
        motivation: 10,
      },
      recipients: [to.id],
      returnsHome: true,
      now: app.clock.now,
      purpose: 'letter',
    });
  });
}

const tradeFlightOf = (owlId: string) =>
  app.db.get<{ id: string; holder_id: string; reveal_at: number | null; ends_at: number }>(
    "SELECT id, holder_id, reveal_at, ends_at FROM flights WHERE owl_id = ? AND state = 'active' AND reveal_at IS NOT NULL",
    owlId,
  );

describe('offers (SPEC 9.13)', () => {
  it('one concrete owl against a wish; at most three; no phoenix, no chick, no unnamed owl', async () => {
    const owls = ['a1', 'a2', 'a3', 'a4'].map((key) => addOwl(anna, key));
    expect((await offer(anna, owls[0]!, null, null)).body.code).toBe('bazaar_wish_invalid');
    expect((await offer(anna, owls[0]!, 'phoenix', null)).body.code).toBe('bazaar_wish_invalid');
    for (const owl of owls.slice(0, 3))
      expect((await offer(anna, owl, null, 'm')).status).toBe(200);
    expect((await offer(anna, owls[3]!, 'waldkauz', null)).body.code).toBe('bazaar_offer_limit');
    expect((await offer(anna, owls[0]!, 'waldkauz', null)).body.code).toBe('bazaar_owl_offered');
    const phoenix = addOwl(ben, 'phx', 'phoenix');
    const chick = addOwl(ben, 'chick', 'waldkauz', 'f', { chick: true });
    const unnamed = addOwl(ben, 'unnamed', 'waldkauz', 'f', { name: null });
    for (const owl of [phoenix, chick, unnamed])
      expect((await offer(ben, owl, null, 'f')).body.code).toBe('bazaar_owl_not_ready');
    // Others' owls stay invisible.
    expect((await offer(ben, owls[3]!, null, 'f')).status).toBe(404);
  });

  it('others see up to four offers – first those they can take up – with nothing about who made them', async () => {
    const mine = addOwl(carla, 'c1', 'schneeeule', 'm');
    for (const [index, sex] of (['f', 'm', 'f', 'm', 'f'] as const).entries()) {
      const owl = addOwl(index < 3 ? anna : ben, `o${index}`, 'waldkauz', sex);
      // Only the offer of o4 wants a male snowy owl – Carla can take it up.
      await offer(index < 3 ? anna : ben, owl, index === 4 ? 'schneeeule' : 'bartkauz', null);
    }
    const seen = await view(carla);
    expect(seen.open).toBe(true);
    expect(seen.offers).toHaveLength(BAZAAR.SHOWN);
    expect(seen.offers[0]?.matches).toEqual([mine]);
    expect(seen.offers.slice(1).every((item) => item.matches.length === 0)).toBe(true);
    expect(seen.mine).toEqual([]);
    const raw = JSON.stringify(seen);
    for (const secret of [anna.id, ben.id, 'Anna', 'Ben', 'Eule o', idOf('o0'), idOf('o4')])
      expect(raw).not.toContain(secret);
    // Valid for two weeks, shown to the full hour.
    expect(seen.offers[0]!.expiresAt % TIME.HOUR).toBe(0);
    const own = await view(anna);
    expect(own.mine).toHaveLength(3);
    expect(own.offers.length).toBe(2);
  });

  it('runs out after two weeks with a system message', async () => {
    const owl = addOwl(anna, 'a1');
    await offer(anna, owl, null, 'm');
    advanceTo(app, app.clock.now + BAZAAR.OFFER_DAYS * TIME.DAY);
    expect(app.db.all('SELECT 1 FROM bazaar_offers')).toEqual([]);
    expect(systemTypes(anna)).toContain('bazaar_offer_expired');
  });

  it('goes when its owl cannot be swapped any more (here: lent to the post office)', async () => {
    const owl = addOwl(anna, 'a1');
    await offer(anna, owl, null, 'm');
    const lent = await anna.agent.json('POST', `/api/owls/${owl}/menagerie`);
    expect(lent.status).toBe(200);
    expect(app.db.all('SELECT 1 FROM bazaar_offers')).toEqual([]);
    expect(systemTypes(anna)).toContain('bazaar_offer_removed');
  });

  it('can be changed (keeping its two weeks) and withdrawn', async () => {
    const owl = addOwl(anna, 'a1');
    const other = addOwl(anna, 'a2', 'bartkauz', 'm');
    await offer(anna, owl, null, 'm');
    const before = (await view(anna)).mine[0]!;
    app.clock.now += TIME.DAY;
    const changed = await anna.agent.json('PUT', `/api/bazaar/offers/${before.id}`, {
      owlId: other,
      wantSpecies: 'schneeeule',
      wantSex: null,
    });
    expect(changed.status).toBe(200);
    const after = (await view(anna)).mine[0]!;
    expect(after).toMatchObject({ id: before.id, owlId: other, expiresAt: before.expiresAt });
    expect((await anna.agent.json('DELETE', `/api/bazaar/offers/${before.id}`)).status).toBe(200);
    expect((await view(anna)).mine).toEqual([]);
  });
});

describe('the swap (SPEC 9.13)', () => {
  it('both owls change hands at once, wait for a name and fly hidden at first; both count as a gift', async () => {
    const annas = addOwl(anna, 'a1', 'waldkauz', 'f');
    const spare = addOwl(anna, 'a2', 'bartkauz', 'f');
    const bens = addOwl(ben, 'b1', 'schneeeule', 'm');
    app.db.run('UPDATE owls SET km_flown = 1234 WHERE id = ?', annas);
    await offer(anna, annas, 'schneeeule', null);
    await offer(anna, spare, null, 'm');
    const seen = await view(ben);
    const target = seen.offers.find((item) => item.matches.includes(bens))!;
    expect(
      (
        await ben.agent.json('POST', `/api/bazaar/offers/${target.id}/accept`, {
          owlId: idOf('nobody'),
        })
      ).status,
    ).toBe(404);
    const swapped = await ben.agent.json<{ owlId: string }>(
      'POST',
      `/api/bazaar/offers/${target.id}/accept`,
      { owlId: bens },
    );
    expect(swapped.status).toBe(200);
    expect(swapped.body.owlId).toBe(annas);
    expect(owlRow(annas)).toMatchObject({ owner_id: ben.id, name: null, state: 'flying' });
    expect(owlRow(bens)).toMatchObject({ owner_id: anna.id, name: null, state: 'flying' });
    // Both may not give or swap for two weeks – Anna's other offer went silently.
    expect(app.db.all('SELECT 1 FROM bazaar_offers')).toEqual([]);
    expect((await view(anna)).open).toBe(false);
    expect((await view(ben)).giftAgainAt).not.toBeNull();
    expect((await offer(anna, spare, null, 'm')).body.code).toBe('gift_recent');
    expect(systemTypes(anna)).toContain('bazaar_trade');
    expect(systemTypes(ben)).toContain('bazaar_trade');
    expect(systemTypes(anna)).not.toContain('bazaar_offers_closed');
    await app.ctx.push.idle();

    // On its way to Ben: not on the map before 5–25 % of the way, then only from there on.
    const flight = tradeFlightOf(annas)!;
    expect(flight.holder_id).toBe(ben.id);
    const map = () =>
      ben.agent.json<{ flights: { id: string; trade: boolean; segments: { t0: number }[] }[] }>(
        'GET',
        '/api/map',
      );
    expect((await map()).body.flights).toEqual([]);
    const owls = await ben.agent.json<{
      owls: { id: string; absence: { purpose: string; returnsAt: number; trade: unknown } }[];
    }>('GET', '/api/owls');
    const coming = owls.body.owls.find((owl) => owl.id === annas)!;
    expect(coming.absence).toMatchObject({ purpose: 'trade', trade: { phase: 'coming' } });
    expect(coming.absence.returnsAt % TIME.HOUR).toBe(0);
    advanceTo(app, flight.reveal_at!);
    const shown = (await map()).body.flights;
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ id: flight.id, trade: true });
    expect(shown[0]!.segments[0]!.t0).toBe(flight.reveal_at);

    // Naming changes the name only on the new holder's flight.
    expect(
      (await ben.agent.json('POST', `/api/owls/${annas}/name`, { name: 'Neuling' })).status,
    ).toBe(200);
    advanceTo(app, flight.ends_at);
    await app.ctx.push.idle();
    expect(owlRow(annas)).toMatchObject({ owner_id: ben.id, name: 'Neuling', state: 'home' });
    expect(owlRow(annas)!.km_flown).toBeGreaterThan(1234);
    const homecoming = app.db.get<{ kind: string; owl_name: string }>(
      'SELECT kind, owl_name FROM homecomings WHERE user_id = ?',
      ben.id,
    );
    expect(homecoming).toEqual({ kind: 'trade', owl_name: 'Neuling' });
    // Without a push subscription the notices wait under "Neuigkeiten" (SPEC 11.5): the one who
    // offered learns of the swap, the new holder of the landing.
    const news = (who: Person) =>
      app.db
        .all<{ type: string }>('SELECT type FROM notifications WHERE user_id = ?', who.id)
        .map((row) => row.type);
    expect(news(anna)).toContain('bazaar_trade');
    expect(news(ben)).not.toContain('bazaar_trade');
    expect(news(ben)).toContain('bazaar_owl');
  });

  it('an owl on its way finishes its job first; the new holder only learns roughly when it sets off', async () => {
    const annas = addOwl(anna, 'a1', 'waldkauz', 'f');
    const carlas = addOwl(carla, 'c1', 'bartkauz', 'm');
    flyTo(anna, annas, ben);
    expect((await offer(anna, annas, null, 'm')).status).toBe(200);
    const target = (await view(carla)).offers[0]!;
    expect(
      (
        await carla.agent.json('POST', `/api/bazaar/offers/${target.id}/accept`, {
          owlId: carlas,
        })
      ).status,
    ).toBe(200);
    expect(owlRow(annas)).toMatchObject({ owner_id: carla.id, state: 'flying' });
    const owls = await carla.agent.json<{
      owls: {
        id: string;
        absence: { recipients: unknown[]; trade: { phase: string; departsAt: number } };
      }[];
    }>('GET', '/api/owls');
    const busy = owls.body.owls.find((owl) => owl.id === annas)!;
    expect(busy.absence.recipients).toEqual([]);
    expect(busy.absence.trade.phase).toBe('busy');
    expect(busy.absence.trade.departsAt % TIME.HOUR).toBe(0);
    expect(JSON.stringify(owls.body)).not.toContain('Ben');
    // Anna's map still shows her flight with the old name; it no longer is among her owls.
    const annasOwls = await anna.agent.json<{ owls: { id: string }[] }>('GET', '/api/owls');
    expect(annasOwls.body.owls.map((owl) => owl.id)).not.toContain(annas);

    // Home at Anna's: no homecoming for her; straight on to Carla.
    const first = app.db.get<{ ends_at: number }>(
      "SELECT ends_at FROM flights WHERE owl_id = ? AND holder_id = ? AND state = 'active'",
      annas,
      anna.id,
    )!;
    advanceTo(app, first.ends_at);
    expect(app.db.all('SELECT 1 FROM homecomings WHERE user_id = ?', anna.id)).toEqual([]);
    const onward = tradeFlightOf(annas)!;
    expect(onward.holder_id).toBe(carla.id);
    advanceTo(app, onward.ends_at);
    expect(owlRow(annas)).toMatchObject({ owner_id: carla.id, state: 'home' });
  });

  it('an owl that is back too late (48 hours or more) cannot be offered', async () => {
    const owl = addOwl(anna, 'a1');
    flyTo(anna, owl, ben);
    app.db.run(
      `UPDATE flights SET route = json_set(route, '$[1].arrivesAt', ?) WHERE owl_id = ?`,
      app.clock.now + 49 * TIME.HOUR,
      owl,
    );
    expect((await offer(anna, owl, null, 'm')).body.code).toBe('bazaar_owl_not_ready');
  });

  it('privileged players may swap again at once and keep their other offers', async () => {
    app.db.run(
      'INSERT INTO privileged_users (user_id, since_at, until_at) VALUES (?, ?, NULL)',
      anna.id,
      app.clock.now,
    );
    const first = addOwl(anna, 'a1', 'waldkauz', 'f');
    const second = addOwl(anna, 'a2', 'bartkauz', 'f');
    const bens = addOwl(ben, 'b1', 'schneeeule', 'm');
    await offer(anna, first, null, 'm');
    await offer(anna, second, 'virginiauhu', null);
    const target = (await view(ben)).offers.find((item) => item.matches.length > 0)!;
    await ben.agent.json('POST', `/api/bazaar/offers/${target.id}/accept`, { owlId: bens });
    expect((await view(anna)).open).toBe(true);
    expect((await view(anna)).mine.map((item) => item.owlId)).toEqual([second]);
    expect((await view(ben)).open).toBe(false);
  });

  it('a former holder who deletes the account still lets the swapped owl fly on', async () => {
    const annas = addOwl(anna, 'a1', 'waldkauz', 'f');
    const carlas = addOwl(carla, 'c1', 'bartkauz', 'm');
    flyTo(anna, annas, ben);
    await offer(anna, annas, null, 'm');
    const target = (await view(carla)).offers[0]!;
    await carla.agent.json('POST', `/api/bazaar/offers/${target.id}/accept`, { owlId: carlas });
    app.db.transaction(() => beginFinalDeletion(app.ctx, anna.id, app.clock.now, () => undefined));
    advanceTo(app, app.clock.now + 10 * TIME.DAY);
    expect(owlRow(annas)).toMatchObject({ owner_id: carla.id, state: 'home' });
    expect(app.db.get('SELECT 1 FROM users WHERE id = ?', anna.id)).toBeUndefined();
  });
});
