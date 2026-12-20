/**
 * Version 3.3.0 (chicks): a chick no longer flies itself – an adult owl that carries gold brings
 * it (SPEC 9.9): an own owl that flies home afterwards, a loan owl at its regular price or, for a
 * chick that must be given away without either, a free owl of the post office.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIME } from '@posteulen/shared/constants.ts';
import { cargoOf, loanPrice } from '@posteulen/shared/game/owls.ts';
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
  type TestApp,
} from './auth-helpers.ts';

let app: TestApp;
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

function setRandom(value: number): void {
  (app.ctx as { random: () => number }).random = () => value;
}

interface OwlRow {
  id: string;
  owner_id: string;
  state: string;
  is_chick: number;
  energy: number;
  km_flown: number;
  clutch_id: string | null;
}
const owlRow = (id: string) => app.db.get<OwlRow>('SELECT * FROM owls WHERE id = ?', id);

interface Carrier {
  id: string;
  kind: 'own' | 'loan';
  offer?: boolean;
  free?: boolean;
  species: string;
  price?: number;
  arrivesAt: number;
}

async function carriers(chickId: string, clutchId?: string): Promise<Carrier[]> {
  const result = await anna.agent.json<{ carriers: Carrier[] }>('POST', '/api/chicks/carriers', {
    chickId,
    recipient: ben.id,
    ...(clutchId ? { clutchId } : {}),
  });
  expect(result.status).toBe(200);
  return result.body.carriers;
}

/** A Waldkauz mother of Anna hatches two chicks, both named; returns clutch and chicks. */
async function brood(): Promise<{ clutchId: string; chicks: string[] }> {
  setGold(app, anna, 500);
  const mother = await buyOwl(app, anna, 'waldkauz', 'Mama');
  app.db.run("UPDATE owls SET sex = 'f' WHERE id = ?", mother);
  await anna.agent.json('POST', `/api/owls/${mother}/menagerie`, {});
  setRandom(0);
  advanceTo(app, app.clock.now + 7 * TIME.DAY);
  setRandom(0.5);
  advanceTo(app, app.clock.now + 7 * TIME.DAY);
  const list = (
    await anna.agent.json<{ owls: { id: string; isChick: boolean }[]; clutches: { id: string }[] }>(
      'GET',
      '/api/owls',
    )
  ).body;
  const chicks = list.owls.filter((owl) => owl.isChick).map((owl) => owl.id);
  for (const [index, id] of chicks.entries()) {
    await anna.agent.json('POST', `/api/owls/${id}/name`, { name: `Flaum ${index}` });
  }
  return { clutchId: list.clutches[0]!.id, chicks };
}

async function sendClutchChick(
  clutchId: string,
  chickId: string,
  carrier: string,
): Promise<{ status: number; body: { code?: string; arrivesAt?: number } }> {
  const prepared = await anna.agent.json<{ token: string; arrivesAt: number; code?: string }>(
    'POST',
    `/api/clutches/${clutchId}/gift/prepare`,
    { chickId, recipient: ben.id, withCover: false, carrier },
  );
  if (prepared.status !== 200) return prepared;
  return anna.agent.json('POST', `/api/clutches/${clutchId}/gift/send`, {
    token: prepared.body.token,
  });
}

interface FlightRow {
  id: string;
  owl_id: string;
  owl_kind: string;
  owl_species: string;
  chick_id: string | null;
  ends_at: number;
  profile: string;
  route: string;
  state: string;
}
const activeFlight = () =>
  app.db.get<FlightRow>("SELECT * FROM flights WHERE state = 'active' AND purpose = 'gift'");

/** Without loan owls in the offer: only own owls (or the free owl) remain. */
function noLoans(): void {
  app.db.run('UPDATE users SET gold = 0 WHERE id = ?', anna.id);
}

describe('chicks carried by an owl that carries gold (SPEC 9.9)', () => {
  it('an own Schneeeule carries the chick, gets the kilometres and flies home', async () => {
    const { clutchId, chicks } = await brood();
    setGold(app, anna, 1000);
    const carrier = await buyOwl(app, anna, 'schneeeule', 'Träger');
    // A Waldkauz carries only long parchment: never a carrier.
    const choices = await carriers(chicks[0]!, clutchId);
    expect(choices[0]).toMatchObject({ id: carrier, kind: 'own' });
    expect(choices.every((choice) => cargoOf(choice.species) === 'gold')).toBe(true);
    expect(choices.some((choice) => choice.free)).toBe(false);
    const chickBefore = owlRow(chicks[0]!)!;
    const sent = await sendClutchChick(clutchId, chicks[0]!, carrier);
    expect(sent.status).toBe(200);
    expect(sent.body.arrivesAt).toBe(choices[0]!.arrivesAt);
    const flight = activeFlight()!;
    expect(flight).toMatchObject({ owl_id: carrier, chick_id: chicks[0], owl_kind: 'own' });
    expect(JSON.parse(flight.profile)).toMatchObject({ mode: 'adult' });
    expect(owlRow(carrier)?.state).toBe('flying');
    expect(owlRow(chicks[0]!)?.state).toBe('gift_flight');
    // On the giver's map and the owl card: an owl bringing a chick.
    const map = await anna.agent.json<{ flights: { id: string; purpose: string }[] }>(
      'GET',
      '/api/map',
    );
    expect(map.body.flights.find((entry) => entry.id === flight.id)?.purpose).toBe('chick');
    const handover = JSON.parse(
      app.db.get<{ route: string }>('SELECT route FROM flights WHERE id = ?', flight.id)!.route,
    ) as { type: string; arrivesAt: number }[];
    advanceTo(app, handover[0]!.arrivesAt + TIME.MINUTE);
    const chick = owlRow(chicks[0]!)!;
    expect(chick).toMatchObject({ owner_id: ben.id, state: 'home', is_chick: 1, clutch_id: null });
    // The chick neither flew nor used any energy.
    expect(chick.km_flown).toBe(chickBefore.km_flown);
    expect(chick.energy).toBe(chickBefore.energy);
    advanceTo(app, flight.ends_at + TIME.MINUTE);
    const back = owlRow(carrier)!;
    expect(back).toMatchObject({ owner_id: anna.id, state: 'home' });
    expect(back.km_flown).toBeGreaterThan(400);
  });

  it('a loan owl of the day carries it at its regular price and ends after the handover', async () => {
    const { clutchId, chicks } = await brood();
    setGold(app, anna, 1000);
    const choices = await carriers(chicks[0]!, clutchId);
    const offer = choices.find((choice) => choice.offer);
    expect(offer).toBeDefined();
    expect(offer!.price).toBe(loanPrice(offer!.species));
    const sent = await sendClutchChick(clutchId, chicks[0]!, offer!.id);
    expect(sent.status).toBe(200);
    expect(app.db.get<{ gold: number }>('SELECT gold FROM users WHERE id = ?', anna.id)?.gold).toBe(
      1000 - offer!.price!,
    );
    const flight = activeFlight()!;
    expect(flight).toMatchObject({ owl_kind: 'loan', owl_species: offer!.species });
    advanceTo(app, flight.ends_at + TIME.MINUTE);
    expect(owlRow(chicks[0]!)?.owner_id).toBe(ben.id);
    expect(owlRow(flight.owl_id)).toBeUndefined();
  });

  it('the free owl only for a chick that must go and without any other carrier', async () => {
    const { clutchId, chicks } = await brood();
    // A voluntary gift never gets the free owl.
    expect((await carriers(chicks[0]!)).some((choice) => choice.free)).toBe(false);
    // With an own owl that carries gold the free owl is not offered and not accepted.
    setGold(app, anna, 1000);
    const own = await buyOwl(app, anna, 'schneeeule', 'Träger');
    expect((await carriers(chicks[0]!, clutchId)).some((choice) => choice.free)).toBe(false);
    expect((await sendClutchChick(clutchId, chicks[0]!, 'free')).body).toMatchObject({
      code: 'carrier_not_free',
    });
    // Without it and without gold for a loan owl: the post office lends a free owl.
    app.db.run("UPDATE owls SET state = 'menagerie' WHERE id = ?", own);
    noLoans();
    const choices = await carriers(chicks[0]!, clutchId);
    expect(choices).toHaveLength(1);
    expect(choices[0]).toMatchObject({ id: 'free', free: true, kind: 'loan' });
    // The same owl in the preview and on sending (by chick and day).
    expect(await carriers(chicks[0]!, clutchId)).toEqual(choices);
    const sent = await sendClutchChick(clutchId, chicks[0]!, 'free');
    expect(sent.status).toBe(200);
    const flight = activeFlight()!;
    expect(flight).toMatchObject({ owl_kind: 'loan', owl_species: choices[0]!.species });
    // Nothing paid, no loan of the day used.
    expect(app.db.get<{ gold: number }>('SELECT gold FROM users WHERE id = ?', anna.id)?.gold).toBe(
      0,
    );
    expect(app.db.all('SELECT 1 FROM loan_days WHERE user_id = ?', anna.id)).toEqual([]);
    advanceTo(app, flight.ends_at + TIME.MINUTE);
    expect(owlRow(chicks[0]!)?.owner_id).toBe(ben.id);
    expect(owlRow(flight.owl_id)).toBeUndefined();
  });

  it('owls that do not carry gold, chicks and missing carriers are refused', async () => {
    const { clutchId, chicks } = await brood();
    setGold(app, anna, 1000);
    const kauz = await buyOwl(app, anna, 'waldkauz', 'Kauz');
    expect((await sendClutchChick(clutchId, chicks[0]!, kauz)).body).toMatchObject({
      code: 'owl_cannot_carry',
    });
    expect((await sendClutchChick(clutchId, chicks[0]!, chicks[1]!)).status).toBe(400);
    expect((await sendClutchChick(clutchId, chicks[0]!, chicks[0]!)).status).toBe(400);
    const missing = await anna.agent.json('POST', `/api/clutches/${clutchId}/gift/prepare`, {
      chickId: chicks[0],
      recipient: ben.id,
      withCover: false,
    });
    expect(missing.status).toBe(400);
    // An adult owl given away never takes a carrier.
    const adult = await anna.agent.json('POST', `/api/owls/${kauz}/gift/prepare`, {
      recipient: ben.id,
      withCover: false,
      carrier: kauz,
    });
    expect(adult.status).toBe(400);
    expect(activeFlight()).toBeUndefined();
    expect(owlRow(chicks[0]!)?.state).toBe('home');
  });

  it('a carrier that turns back brings the chick back to the giver', async () => {
    const { clutchId, chicks } = await brood();
    setGold(app, anna, 1000);
    const carrier = await buyOwl(app, anna, 'schneeeule', 'Träger');
    expect((await sendClutchChick(clutchId, chicks[0]!, carrier)).status).toBe(200);
    app.clock.now += 30 * TIME.MINUTE;
    await ben.agent.json('DELETE', `/api/contacts/${anna.id}`);
    const flight = activeFlight()!;
    advanceTo(app, flight.ends_at + TIME.MINUTE);
    expect(owlRow(chicks[0]!)).toMatchObject({ owner_id: anna.id, state: 'home', is_chick: 1 });
    expect(owlRow(carrier)).toMatchObject({ owner_id: anna.id, state: 'home' });
    expect(owlRow(carrier)!.km_flown).toBeGreaterThan(0);
  });

  it('the lot after the deadline sends a free owl of the post office', async () => {
    const { chicks } = await brood();
    setGold(app, anna, 1000);
    await buyOwl(app, anna, 'schneeeule', 'Träger');
    const gold = () =>
      app.db.get<{ gold: number }>('SELECT gold FROM users WHERE id = ?', anna.id)!.gold;
    const before = gold();
    advanceTo(app, app.clock.now + 5 * TIME.DAY);
    // Even with an own owl that carries gold: the lot never takes owls or gold of the holder.
    const flight = activeFlight()!;
    expect(chicks).toContain(flight.chick_id);
    expect(flight.owl_kind).toBe('loan');
    expect(cargoOf(flight.owl_species)).toBe('gold');
    expect(gold()).toBe(before);
    expect(app.db.all('SELECT 1 FROM loan_days WHERE user_id = ?', anna.id)).toEqual([]);
    advanceTo(app, flight.ends_at + TIME.MINUTE);
    expect(owlRow(flight.chick_id!)?.owner_id).toBe(ben.id);
    expect(owlRow(flight.owl_id)).toBeUndefined();
  });

  it('a chick flight started before the update still lands under the old rule', async () => {
    const { clutchId, chicks } = await brood();
    setGold(app, anna, 1000);
    const carrier = await buyOwl(app, anna, 'schneeeule', 'Träger');
    expect((await sendClutchChick(clutchId, chicks[0]!, carrier)).status).toBe(200);
    // As before v3.3.0: the chick itself is the flying owl, no carrier.
    app.db.run(
      "UPDATE flights SET owl_id = chick_id, chick_id = NULL, profile = json_set(profile, '$.mode', 'chick') WHERE state = 'active' AND purpose = 'gift'",
    );
    app.db.run("UPDATE owls SET state = 'home' WHERE id = ?", carrier);
    // Old chick flights had no home stop – the chick stays where it landed.
    const flight = activeFlight()!;
    const route = (JSON.parse(flight.route) as { type: string; arrivesAt: number }[]).filter(
      (stop) => stop.type !== 'home',
    );
    app.db.run(
      'UPDATE flights SET route = ?, ends_at = ? WHERE id = ?',
      JSON.stringify(route),
      route.at(-1)!.arrivesAt,
      flight.id,
    );
    advanceTo(app, route.at(-1)!.arrivesAt + TIME.MINUTE);
    expect(owlRow(chicks[0]!)).toMatchObject({ owner_id: ben.id, state: 'home', is_chick: 1 });
    const received = (
      await ben.agent.json<{ messages: { type: string }[] }>('GET', '/api/system-messages')
    ).body.messages.map((m) => m.type);
    expect(received).toContain('chick_gift_received');
  });
});
