/**
 * Version 1.5.1 (shared rules): the planned delivery – the owl naps 10–30 km before the first
 * recipient until it is time for the last stretch (SPEC 8.4, 9.4.2) – and the Christmas
 * pictures of the second look (SPEC 9.2.6).
 */
import { describe, expect, it } from 'vitest';
import { FLIGHT, TIME } from '../src/constants.ts';
import {
  positionAt,
  replan,
  simulate,
  stateAt,
  waitPoint,
  type FlightEnvironment,
  type FlightProfile,
  type Segment,
} from '../src/game/flight.ts';
import { distanceKm } from '../src/game/geo.ts';
import { imageKindsOf, owlImageFileName, SPECIES } from '../src/species.ts';

const T0 = Date.parse('2026-03-01T00:00:00Z');
const night: FlightEnvironment = { isLand: () => true, isDay: () => false };
const owl: FlightProfile = { speedKmh: 25, maxEnergy: 100, mode: 'adult', recoveryPerHour: 10 };
const KM_PER_DEG = distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 1 });
const east = (km: number) => ({ lat: 0, lon: km / KM_PER_DEG });
const home = { lat: 0, lon: 0 };

const waits = (segments: readonly Segment[]) =>
  segments.filter((segment) => segment.kind === 'sleep' && segment.wait === true);

describe('planned delivery (SPEC 9.4.2)', () => {
  it('arrives at the planned time after a nap 20 km before the recipient', () => {
    const arriveAt = T0 + 26 * TIME.HOUR;
    const plan = simulate(
      owl,
      { at: T0, position: home, energy: 100 },
      [{ index: 0, point: east(50), arriveAt, waitKm: 20 }],
      night,
    );
    // Without the plan it would be there after 2 hours.
    expect(Math.abs((plan.arrivals[0]?.at ?? 0) - arriveAt)).toBeLessThanOrEqual(TIME.MINUTE);
    const naps = waits(plan.segments);
    expect(naps.length).toBeGreaterThan(0);
    const nap = naps[0];
    expect(nap && nap.kind === 'sleep' && distanceKm(nap.at, east(50))).toBeCloseTo(20, 0);
    // The nap recovers up to the maximum and then just waits (no flight kilometres).
    expect(naps.at(-1)?.e1).toBe(100);
    const during = positionAt(plan.segments, T0 + 12 * TIME.HOUR);
    expect(during?.phase).toBe('sleep');
    expect(during?.waiting).toBe(true);
  });

  it('flies straight there when the planned time is not later than possible', () => {
    const plan = simulate(
      owl,
      { at: T0, position: home, energy: 100 },
      [{ index: 0, point: east(50), arriveAt: T0 + TIME.HOUR, waitKm: 20 }],
      night,
    );
    expect(plan.arrivals[0]?.at).toBe(T0 + 2 * TIME.HOUR);
    expect(waits(plan.segments)).toHaveLength(0);
  });

  it('waits at most half the way before a close recipient, and only on land', () => {
    const land = { isLand: (_lat: number, lon: number) => lon > 0.15 };
    expect(distanceKm(waitPoint(home, east(16), 20, night), east(16))).toBeCloseTo(8, 0);
    // 20 km before the recipient is water (lon < 0.15 ≈ 16.7 km): closer to it, over land.
    const point = waitPoint(home, east(30), 20, land);
    expect(point.lon).toBeGreaterThan(0.15);
    expect(distanceKm(point, east(30))).toBeLessThan(13.4);
    // An owl already waiting near the recipient stays where it is.
    expect(waitPoint(east(10), east(30), 20, night, true)).toEqual(east(10));
  });

  it('keeps the planned time when re-planned during the nap (move of the holder)', () => {
    const arriveAt = T0 + 30 * TIME.HOUR;
    const stops = [
      { index: 0, point: east(50), arriveAt, waitKm: 15 },
      { index: 1, point: home },
    ];
    const plan = simulate(owl, { at: T0, position: home, energy: 60 }, stops, night);
    const at = T0 + 10 * TIME.HOUR;
    expect(stateAt(plan.segments, at)?.waiting).toBe(true);
    const again = replan(owl, plan.segments, at, stops, night);
    expect(Math.abs((again.arrivals[0]?.at ?? 0) - arriveAt)).toBeLessThanOrEqual(TIME.MINUTE);
    // It stays at its wait point (no second approach).
    const flights = again.segments.filter((s) => s.kind === 'fly' && s.t0 >= at && s.t0 < arriveAt);
    expect(flights.every((s) => s.kind === 'fly' && distanceKm(s.from, east(50)) <= 15.1)).toBe(
      true,
    );
  });

  it('waits near the new home of a recipient who moved', () => {
    const arriveAt = T0 + 30 * TIME.HOUR;
    const plan = simulate(
      owl,
      { at: T0, position: home, energy: 100 },
      [{ index: 0, point: east(50), arriveAt, waitKm: 15 }],
      night,
    );
    const at = T0 + 10 * TIME.HOUR;
    const again = replan(
      owl,
      plan.segments,
      at,
      [{ index: 0, point: east(120), arriveAt, waitKm: 15 }],
      night,
    );
    expect(Math.abs((again.arrivals[0]?.at ?? 0) - arriveAt)).toBeLessThanOrEqual(TIME.MINUTE);
    const nap = waits(again.segments).find((segment) => segment.t0 > at);
    expect(nap && nap.kind === 'sleep' && distanceKm(nap.at, east(120))).toBeCloseTo(15, 0);
  });

  it('a chick waits as well (its energy does not matter)', () => {
    const chick: FlightProfile = { speedKmh: 10, maxEnergy: 100, mode: 'chick' };
    const arriveAt = T0 + 48 * TIME.HOUR;
    const plan = simulate(
      chick,
      { at: T0, position: home, energy: 100 },
      [{ index: 0, point: east(40), arriveAt, waitKm: 12 }],
      night,
    );
    expect(Math.abs((plan.arrivals[0]?.at ?? 0) - arriveAt)).toBeLessThanOrEqual(TIME.MINUTE);
    expect(waits(plan.segments).length).toBeGreaterThan(0);
  });

  it('has the limits of Anhang A', () => {
    expect(FLIGHT.SCHEDULE_MAX_DELAY_HOURS).toBe(72);
    expect([FLIGHT.SCHEDULE_WAIT_MIN_KM, FLIGHT.SCHEDULE_WAIT_MAX_KM]).toEqual([10, 30]);
  });
});

describe('Christmas pictures of the second look (SPEC 9.2.6)', () => {
  it('every species but the phoenix has them by day, by night and napping', () => {
    for (const species of SPECIES) {
      const kinds = imageKindsOf(species).map((entry) => entry.kind);
      expect(kinds.includes('secondXmasDay')).toBe(!species.mythical);
      expect(kinds.includes('secondXmasNight')).toBe(!species.mythical);
      expect(kinds.includes('secondXmasNap')).toBe(!species.mythical);
    }
    expect(owlImageFileName('Waldkauz', 'Zweit-Weihnachten-Schlaf')).toBe(
      'Waldkauz-Zweit-Weihnachten-Schlaf.png',
    );
  });
});
