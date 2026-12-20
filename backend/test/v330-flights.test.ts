/**
 * Version 3.3.0: minimum flight time per leg in the running game (SPEC 9.4.7) – neighbours on
 * the same spot, previews, the way home, turning back, moves, kilometres, holidays by the island
 * and the letters of the Erklärbär.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FLIGHT, TIME } from '@posteulen/shared/constants.ts';
import { minLegKm } from '@posteulen/shared/game/curve.ts';
import {
  flownKm,
  positionAt,
  type FlightProfile,
  type Segment,
} from '@posteulen/shared/game/flight.ts';
import { destination, distanceKm } from '@posteulen/shared/game/geo.ts';
import { ISLAND } from '@posteulen/shared/game/vacation.ts';
import {
  advanceTo,
  BERLIN,
  buyOwl,
  couple,
  person,
  setGold,
  testApp,
  withoutBots,
  type Person,
  type TestApp,
} from './auth-helpers.ts';

const MIN = FLIGHT.MIN_LEG_MINUTES * TIME.MINUTE;

let app: TestApp;
let anna: Person;
let ben: Person;

beforeEach(async () => {
  app = await testApp();
  anna = await person(app, 'Anna', BERLIN);
  ben = await person(app, 'Ben', BERLIN);
  await couple(anna, ben);
  withoutBots(app);
});
afterEach(async () => {
  await app.close();
});

interface FlightRow {
  id: string;
  plan: string;
  profile: string;
  route: string;
  started_at: number;
  ends_at: number;
  state: string;
}
const flightOf = (owlId: string) =>
  app.db.get<FlightRow>('SELECT * FROM flights WHERE owl_id = ? ORDER BY started_at DESC', owlId)!;
const planOf = (row: FlightRow) => JSON.parse(row.plan) as Segment[];
const routeOf = (row: FlightRow) =>
  JSON.parse(row.route) as { type: string; status: string; arrivesAt: number }[];
const kmOf = (owlId: string) =>
  app.db.get<{ km_flown: number }>('SELECT km_flown FROM owls WHERE id = ?', owlId)!.km_flown;

/** Anna sends Ben a little gold with her Schneeeule (no letter needed). */
async function sendGold(): Promise<{ owl: string; arrivesAt: number; sentAt: number }> {
  setGold(app, anna, 1000);
  const owl = await buyOwl(app, anna, 'schneeeule', 'Flocke');
  const sentAt = app.clock.now;
  const prepared = await anna.agent.json<{ token: string; arrivesAt: number }>(
    'POST',
    '/api/gold/prepare',
    { recipient: ben.id, amount: 5, owlId: owl, withCover: false },
  );
  expect(prepared.status).toBe(200);
  const sent = await anna.agent.json<{ arrivesAt: number }>('POST', '/api/gold/send', {
    token: prepared.body.token,
  });
  expect(sent.status).toBe(200);
  // The preview promised the same arrival.
  expect(sent.body.arrivesAt).toBe(prepared.body.arrivesAt);
  return { owl, arrivesAt: sent.body.arrivesAt, sentAt };
}

describe('minimum flight time in the game (SPEC 9.4.7)', () => {
  it('neighbours on the same spot: five minutes there, five minutes home, all kilometres', async () => {
    const { owl, arrivesAt, sentAt } = await sendGold();
    expect(arrivesAt).toBe(sentAt + MIN);
    const flight = flightOf(owl);
    const profile = JSON.parse(flight.profile) as FlightProfile;
    expect(profile.minLegMinutes).toBe(FLIGHT.MIN_LEG_MINUTES);
    const route = routeOf(flight);
    expect(route.map((stop) => stop.arrivesAt)).toEqual([sentAt + MIN, sentAt + 2 * MIN]);
    // On its round, not at home – on the map as in the plan.
    const map = await anna.agent.json<{ flights: { id: string; segments: Segment[] }[] }>(
      'GET',
      '/api/map',
    );
    const shown = map.body.flights.find((entry) => entry.id === flight.id)!;
    const middle = positionAt(shown.segments, sentAt + MIN / 2)!;
    expect(middle.phase).toBe('fly');
    expect(distanceKm(middle.position, BERLIN)).toBeGreaterThan(0.1);
    advanceTo(app, sentAt + 2 * MIN + TIME.MINUTE);
    expect(flightOf(owl).state).toBe('done');
    const speed = profile.speedKmh;
    expect(kmOf(owl)).toBeCloseTo(2 * minLegKm(speed), 2);
  });

  it('the preview of a gift shows the earliest arrival with the minimum', async () => {
    setGold(app, anna, 1000);
    const owl = await buyOwl(app, anna, 'waldkauz', 'Kauz');
    const earliest = await anna.agent.json<{ arrivesAt: number }>('POST', '/api/flights/earliest', {
      owlId: owl,
      recipient: ben.id,
    });
    expect(earliest.status).toBe(200);
    expect(earliest.body.arrivesAt).toBe(app.clock.now + MIN);
  });

  it('turning back halfway: a new way home of its own five minutes, nothing lost', async () => {
    const { owl, sentAt } = await sendGold();
    app.clock.now = sentAt + 2 * TIME.MINUTE;
    await ben.agent.json('DELETE', `/api/contacts/${anna.id}`);
    const flight = flightOf(owl);
    const home = routeOf(flight).find((stop) => stop.type === 'home')!;
    expect(home.arrivesAt).toBe(sentAt + 2 * TIME.MINUTE + MIN);
    const speed = (JSON.parse(flight.profile) as FlightProfile).speedKmh;
    expect(flownKm(planOf(flight))).toBeCloseTo((2 / 5 + 1) * minLegKm(speed), 2);
    advanceTo(app, home.arrivesAt + TIME.MINUTE);
    expect(kmOf(owl)).toBeCloseTo((2 / 5 + 1) * minLegKm(speed), 2);
  });

  it('a move during the round does not start the minimum again', async () => {
    const { owl, sentAt } = await sendGold();
    const before = routeOf(flightOf(owl));
    app.clock.now = sentAt + 2 * TIME.MINUTE;
    const moved = await ben.agent.json('PATCH', '/api/account/home', {
      home: { lat: 52.53, lon: 13.41 },
    });
    expect(moved.status).toBe(200);
    const after = routeOf(flightOf(owl));
    expect(Math.abs((after[0]?.arrivesAt ?? 0) - (before[0]?.arrivesAt ?? 0))).toBeLessThanOrEqual(
      2,
    );
    // The same plan read again gives the same positions (after a restart, on another device).
    const stored = planOf(flightOf(owl));
    const again = JSON.parse(JSON.stringify(stored)) as Segment[];
    for (const at of [sentAt + 3 * TIME.MINUTE, sentAt + 4 * TIME.MINUTE])
      expect(positionAt(again, at)).toEqual(positionAt(stored, at));
  });

  it('flights from before the update keep their plan; turning back gets the minimum', async () => {
    const { owl, sentAt } = await sendGold();
    const flight = flightOf(owl);
    const old = JSON.parse(flight.profile) as FlightProfile & { minLegMinutes?: number };
    delete old.minLegMinutes;
    app.db.run('UPDATE flights SET profile = ? WHERE id = ?', JSON.stringify(old), flight.id);
    // A technical re-plan of the old flight (Ben moves next door): no minimum for its legs.
    app.clock.now = sentAt + TIME.MINUTE;
    await ben.agent.json('PATCH', '/api/account/home', { home: { lat: 52.53, lon: 13.4 } });
    const moved = routeOf(flightOf(owl));
    const home = moved.find((stop) => stop.type === 'home')!;
    expect(home.arrivesAt - (moved[0]?.arrivesAt ?? 0)).toBeLessThan(MIN);
    // Turning back is a new leg: five minutes from now.
    app.clock.now = sentAt + 2 * TIME.MINUTE;
    await ben.agent.json('DELETE', `/api/contacts/${anna.id}`);
    const back = routeOf(flightOf(owl)).find((stop) => stop.type === 'home')!;
    expect(back.arrivesAt).toBeGreaterThanOrEqual(sentAt + 2 * TIME.MINUTE + MIN);
  });

  it('a holiday by the island: five minutes there and five back, home exactly at the end', async () => {
    const home = destination(ISLAND, 300, 0.4);
    const carla = await person(app, 'Carla', {
      lat: Math.round(home.lat * 100) / 100,
      lon: Math.round(home.lon * 100) / 100,
    });
    setGold(app, carla, 1000);
    const owl = await buyOwl(app, carla, 'waldkauz', 'Inselkauz');
    const end = app.clock.now + 2 * TIME.DAY;
    const started = await carla.agent.json('POST', '/api/vacation', {
      startsAt: null,
      endsAt: end,
    });
    expect(started.status).toBe(200);
    const trip = app.db.get<{
      out_at: number;
      out_len: number | null;
      back_at: number;
      home_at: number;
    }>('SELECT out_at, out_len, back_at, home_at FROM owl_vacations WHERE owl_id = ?', owl)!;
    const near = distanceKm(
      { lat: Math.round(home.lat * 100) / 100, lon: Math.round(home.lon * 100) / 100 },
      ISLAND,
    );
    expect(near).toBeLessThan(minLegKm(25 * 0.95));
    expect(trip.out_len).not.toBeNull();
    expect(trip.out_len!).toBeGreaterThan(near);
    expect(trip.home_at).toBe(end);
    expect(trip.home_at - trip.back_at).toBeGreaterThanOrEqual(MIN - 1);
  });

  it('the letters of the Erklärbär take at least five minutes as well', async () => {
    const dora = await person(app, 'Dora', BERLIN);
    const registered = app.clock.now;
    advanceTo(app, registered + 3 * TIME.DAY);
    // The first letter is in the letter box from the start (no flight); the later ones fly.
    const letters = app.db.all<{ sent_at: number; arrives_at: number }>(
      'SELECT sent_at, arrives_at FROM letters WHERE recipient_id = ? AND plaintext IS NOT NULL AND sent_at > ?',
      dora.id,
      registered,
    );
    expect(letters.length).toBeGreaterThan(0);
    for (const letter of letters)
      expect(letter.arrives_at - letter.sent_at).toBeGreaterThanOrEqual(MIN);
  });
});
