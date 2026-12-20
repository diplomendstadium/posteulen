/**
 * Version 3.3.0: minimum flight time per leg (SPEC 9.4.7) – the curves, the simulation with them,
 * re-plans, energy and sleep, kilometres, planned arrivals, holiday flights and the live view.
 */
import { describe, expect, it } from 'vitest';
import { FLIGHT, TIME } from '../src/constants.ts';
import { curvePoint, legPath, makeCurve, minLegKm } from '../src/game/curve.ts';
import {
  flownKm,
  positionAt,
  replan,
  segmentsUntil,
  simulate,
  stateAt,
  type FlightEnvironment,
  type FlightProfile,
  type FlightState,
  type Segment,
} from '../src/game/flight.ts';
import { revealTime, segmentsFrom } from '../src/game/bazaar.ts';
import { bearingDeg, destination, distanceKm, interpolate, type Point } from '../src/game/geo.ts';
import {
  endTripEarly,
  ISLAND,
  islandArrival,
  planTrip,
  tripAfterMove,
  tripPosition,
} from '../src/game/vacation.ts';
import { motionAt } from '../src/live/live.ts';

const T0 = Date.parse('2026-03-01T00:00:00Z');
const MIN = FLIGHT.MIN_LEG_MINUTES * TIME.MINUTE;
const land: FlightEnvironment = { isLand: () => true, isDay: () => false };
const profile = (speedKmh = 25, extra: Partial<FlightProfile> = {}): FlightProfile => ({
  speedKmh,
  maxEnergy: 1000,
  mode: 'adult',
  recoveryPerHour: 100,
  minLegMinutes: FLIGHT.MIN_LEG_MINUTES,
  ...extra,
});
const HOME: Point = { lat: 52.52, lon: 13.4 };
const near = (km: number, bearing = 70): Point => destination(HOME, bearing, km);

function fly(p: FlightProfile, stops: Point[], start: Partial<FlightState> = {}) {
  return simulate(
    p,
    { at: T0, position: HOME, energy: p.maxEnergy, ...start },
    stops.map((point, index) => ({ index, point })),
    land,
  );
}

/** Flight time (ms) of the plan between two moments – sleeps and rests do not count. */
function airborne(segments: readonly Segment[], from = -Infinity, to = Infinity): number {
  let ms = 0;
  for (const s of segments)
    if (s.kind === 'fly') ms += Math.max(0, Math.min(to, s.t1) - Math.max(from, s.t0));
  return ms;
}

/** Samples the way of a plan: total length and the largest turn between 1-second steps. */
function sample(segments: readonly Segment[], from: number, to: number) {
  let km = 0;
  let turn = 0;
  let previous = positionAt(segments, from)!.position;
  let heading: number | null = null;
  for (let t = from + 1000; t <= to; t += 1000) {
    const point = positionAt(segments, t)!.position;
    const step = distanceKm(previous, point);
    km += step;
    if (step > 1e-6) {
      const now = bearingDeg(previous, point);
      if (heading !== null) {
        const d = Math.abs(((now - heading + 540) % 360) - 180);
        turn = Math.max(turn, d);
      }
      heading = now;
    }
    previous = point;
  }
  return { km, turn };
}

describe('minimum flight time: the curves (SPEC 9.4.7)', () => {
  it('a long enough way stays the straight great circle', () => {
    const way = legPath(HOME, near(5), minLegKm(25), 1);
    expect(way.curve).toBeUndefined();
    expect(way.total).toBeCloseTo(5, 9);
    expect(distanceKm(way.pointAt(2.5), interpolate(HOME, near(5), 0.5))).toBeLessThan(1e-9);
  });

  it('a shorter way becomes a curve of exactly the minimum, from A exactly to B', () => {
    const min = minLegKm(25);
    expect(min).toBeCloseTo(25 / 12, 12);
    for (const km of [0, 1e-6, 0.01, 0.2, 0.34, 0.5, 1, 1.5, 2, 2.08]) {
      for (const seed of [0, 1, 2, 3]) {
        const b = near(km, 33 + seed * 50);
        const way = legPath(HOME, b, min, seed);
        expect(way.curve).toBeDefined();
        expect(way.total).toBeCloseTo(min, 6);
        expect(way.pointAt(0)).toEqual(HOME);
        expect(way.pointAt(way.total)).toEqual(b);
        // The polyline through 2000 points is as long as the curve (to a few millimetres).
        let length = 0;
        let previous = way.pointAt(0);
        let closest = Infinity;
        for (let i = 1; i <= 2000; i++) {
          const point = way.pointAt((i / 2000) * way.total);
          length += distanceKm(previous, point);
          if (i < 1700) closest = Math.min(closest, distanceKm(point, b));
          previous = point;
        }
        expect(Math.abs(length - min)).toBeLessThan(2e-5);
        // It never passes over the stop before landing there (except the same place: home).
        if (km > 0.05) expect(closest).toBeGreaterThan(0.03);
      }
    }
  });

  it('the closer the way comes to five minutes, the flatter the arc – no step to the line', () => {
    const min = minLegKm(25);
    let previous = Infinity;
    for (const share of [0.5, 0.8, 0.9, 0.99, 0.999, 0.99999]) {
      const b = near(min * share);
      const way = legPath(HOME, b, min, 1);
      let bulge = 0;
      for (let i = 1; i < 100; i++) {
        const point = way.pointAt((i / 100) * way.total);
        const onLine = interpolate(HOME, b, i / 100);
        bulge = Math.max(bulge, distanceKm(point, onLine));
      }
      expect(bulge).toBeLessThan(previous);
      previous = bulge;
    }
    expect(previous).toBeLessThan(0.01);
  });

  it('the same place: a round about home, in both senses and every direction', () => {
    const min = minLegKm(25);
    const sides = new Set<number>();
    for (let seed = 0; seed < 8; seed++) {
      const curve = makeCurve(HOME, HOME, min, seed * 97);
      sides.add(curve.cw);
      const far = Math.max(
        ...Array.from({ length: 50 }, (_, i) =>
          distanceKm(HOME, curvePoint(curve, (i / 50) * min)),
        ),
      );
      // Out to about a third of a kilometre – a round, not a dash away and back.
      expect(far).toBeGreaterThan(0.2);
      expect(far).toBeLessThan(0.5);
      // Halfway the owl is on the round (not at home).
      expect(distanceKm(HOME, curvePoint(curve, min / 2))).toBeGreaterThan(0.2);
    }
    expect(sides).toEqual(new Set([1, -1]));
  });

  it('works across the date line and near the pole', () => {
    for (const a of [
      { lat: -17.7, lon: 179.999 },
      { lat: 84.5, lon: -30 },
    ]) {
      const b = destination(a, 90, 0.4);
      const way = legPath(a, b, minLegKm(30), 5);
      expect(way.pointAt(way.total)).toEqual(b);
      let length = 0;
      let previous = way.pointAt(0);
      for (let i = 1; i <= 1000; i++) {
        const point = way.pointAt((i / 1000) * way.total);
        expect(Math.abs(point.lon)).toBeLessThanOrEqual(180);
        length += distanceKm(previous, point);
        previous = point;
      }
      expect(length).toBeCloseTo(minLegKm(30), 3);
    }
  });
});

describe('minimum flight time: the simulation (SPEC 9.4.7)', () => {
  it('the same home: five minutes in the air, the full way in kilometres', () => {
    for (const speed of [10, 25, 31.25, 62.5, 200]) {
      const result = fly(profile(speed), [HOME]);
      expect(result.arrivals[0]?.at).toBe(T0 + MIN);
      expect(flownKm(result.segments)).toBeCloseTo(minLegKm(speed), 5);
      expect(positionAt(result.segments, T0 + MIN)?.position).toEqual(HOME);
    }
  });

  it('just under, at and over five minutes', () => {
    const p = profile(25);
    const min = minLegKm(25);
    expect(fly(p, [near(min * 0.97)]).arrivals[0]?.at).toBe(T0 + MIN);
    expect(fly(p, [near(min)]).arrivals[0]?.at).toBe(T0 + MIN);
    const longer = fly(p, [near(min * 1.5)]);
    expect(longer.arrivals[0]?.at).toBe(T0 + 1.5 * MIN);
    expect(longer.segments.every((s) => s.kind !== 'fly' || s.curve === undefined)).toBe(true);
    // Without the rule (plans from before v3.3.0) nothing changes.
    const before: { -readonly [K in keyof FlightProfile]: FlightProfile[K] } = profile(25);
    delete before.minLegMinutes;
    const old = fly(before, [HOME]);
    expect(old.arrivals[0]?.at).toBe(T0);
  });

  it('every leg between real stops: to a neighbour and back home', () => {
    const result = fly(profile(25), [near(0.3), HOME]);
    expect(result.arrivals[0]?.at).toBe(T0 + MIN);
    expect(result.arrivals[1]?.at).toBe(T0 + 2 * MIN);
    expect(flownKm(result.segments)).toBeCloseTo(2 * minLegKm(25), 5);
  });

  it('the time scale of local tests divides the minimum', () => {
    const result = fly(profile(25, { timeScale: 60 }), [HOME]);
    expect(result.arrivals[0]?.at).toBe(T0 + MIN / 60);
    expect(flownKm(result.segments)).toBeCloseTo(minLegKm(25), 5);
  });

  it('the owl follows the curve smoothly at its speed', () => {
    const result = fly(profile(25), [near(0.2)]);
    const way = sample(result.segments, T0, T0 + MIN);
    expect(way.km).toBeCloseTo(minLegKm(25), 2);
    // At most a few degrees between two seconds (7 m) – no corners.
    expect(way.turn).toBeLessThan(15);
    const motion = motionAt({ segments: result.segments }, T0 + 2 * TIME.MINUTE)!;
    expect(motion.speed).toBeCloseTo((25 * 1000) / 3600, 1);
  });

  it('an empty owl sleeps on its round and flies on along it afterwards', () => {
    const p = profile(25, { maxEnergy: 100, recoveryPerHour: 10 });
    const result = fly(p, [HOME], { energy: 1 });
    const sleeps = result.segments.filter((s) => s.kind === 'sleep');
    expect(sleeps.length).toBeGreaterThan(0);
    expect(airborne(result.segments)).toBeCloseTo(MIN, -3);
    expect(flownKm(result.segments)).toBeCloseTo(minLegKm(25), 5);
    const sleep = sleeps[0]!;
    const curves = result.segments
      .filter((s) => s.kind === 'fly')
      .map((s) => s.kind === 'fly' && s.curve);
    expect(new Set(curves.map((c) => JSON.stringify(c))).size).toBe(1);
    expect(positionAt(result.segments, sleep.t0 + 1)?.phase).toBe('sleep');
  });

  it('a technical re-plan keeps the curve and the arrival – also several times', () => {
    const p = profile(25);
    const first = fly(p, [near(0.1), HOME]);
    let segments = first.segments;
    for (const at of [T0 + 60_000, T0 + 61_000, T0 + 150_000, T0 + 299_000]) {
      const next = replan(
        p,
        segments,
        at,
        [
          { index: 0, point: near(0.1) },
          { index: 1, point: HOME },
        ],
        land,
      );
      expect(
        Math.abs((next.arrivals[0]?.at ?? 0) - (first.arrivals[0]?.at ?? 0)),
      ).toBeLessThanOrEqual(2);
      for (const t of [at + 1000, T0 + 299_500]) {
        if (t <= at) continue;
        expect(
          distanceKm(
            positionAt(next.segments, t)!.position,
            positionAt(first.segments, t)!.position,
          ),
        ).toBeLessThan(0.002);
      }
      expect(flownKm(next.segments)).toBeCloseTo(flownKm(first.segments), 3);
      segments = next.segments;
    }
  });

  it('a moved stop: only the rest of the minimum, from where the owl is', () => {
    const p = profile(25);
    const first = fly(p, [near(0.1)]);
    const at = T0 + 2 * TIME.MINUTE;
    const moved = replan(p, first.segments, at, [{ index: 0, point: near(0.4, 200) }], land);
    // Still five minutes in the air in all – not five more.
    expect(Math.abs((moved.arrivals[0]?.at ?? 0) - (T0 + MIN))).toBeLessThanOrEqual(2);
    expect(airborne(moved.segments)).toBeCloseTo(MIN, -2);
    // No jump where the plan changed.
    expect(
      distanceKm(
        positionAt(moved.segments, at - 1)!.position,
        positionAt(moved.segments, at + 1)!.position,
      ),
    ).toBeLessThan(0.01);
    // A far move: the direct way is long enough – straight on.
    const far = replan(p, first.segments, at, [{ index: 0, point: near(10, 200) }], land);
    const last = far.segments.at(-2)!;
    expect(last.kind === 'fly' && last.curve).toBeFalsy();
  });

  it('turning back is a new leg with its own minimum', () => {
    const p = profile(25);
    const first = fly(p, [near(0.3)]);
    const at = T0 + 3 * TIME.MINUTE;
    const back = replan(p, first.segments, at, [{ index: 1, point: HOME }], land, (state) => {
      const { at: t, position, energy } = state;
      return { at: t, position, energy };
    });
    expect(back.arrivals[0]?.at).toBe(at + MIN);
    expect(flownKm(back.segments)).toBeCloseTo((3 / 5) * minLegKm(25) + minLegKm(25), 4);
  });

  it('a planned arrival: no earlier than the minimum, later by napping', () => {
    const p = profile(25);
    const result = simulate(
      p,
      { at: T0, position: HOME, energy: 1000 },
      [{ index: 0, point: HOME, arriveAt: T0 + 2 * TIME.HOUR, waitKm: 10 }],
      land,
    );
    expect(Math.abs((result.arrivals[0]?.at ?? 0) - (T0 + 2 * TIME.HOUR))).toBeLessThan(
      TIME.MINUTE,
    );
    expect(airborne(result.segments)).toBeCloseTo(MIN, -3);
    const waits = result.segments.filter((s) => s.kind === 'sleep' && s.wait);
    expect(waits.length).toBeGreaterThan(0);
  });

  it('the plan cut at a moment keeps the kilometres flown so far', () => {
    const result = fly(profile(25), [HOME]);
    const at = T0 + 2 * TIME.MINUTE;
    expect(flownKm(segmentsUntil(result.segments, at))).toBeCloseTo((2 / 5) * minLegKm(25), 4);
    const state = stateAt(result.segments, at)!;
    expect(state.legMs).toBe(2 * TIME.MINUTE);
    expect(state.path?.km).toBeCloseTo((2 / 5) * minLegKm(25), 4);
    // Stored and read again (JSON), the plan gives the same positions.
    const stored = JSON.parse(JSON.stringify(result.segments)) as Segment[];
    expect(positionAt(stored, at)).toEqual(positionAt(result.segments, at));
  });

  it('the bazaar view of a curved leg starts where the owl is', () => {
    const result = fly(profile(25), [HOME]);
    const at = T0 + 90_000;
    const shown = segmentsFrom(result.segments, at);
    expect(
      distanceKm(
        positionAt(shown, at + 1)!.position,
        positionAt(result.segments, at + 1)!.position,
      ),
    ).toBeLessThan(0.001);
    expect(revealTime(result.segments, 0.5)).toBeCloseTo(T0 + MIN / 2, -2);
  });
});

describe('minimum flight time: holiday flights (SPEC 9.4.7, 9.12)', () => {
  const ends = T0 + 3 * TIME.DAY;

  it('a home by the island: five minutes there, five minutes back', () => {
    const home = destination(ISLAND, 10, 0.3);
    const trip = planTrip({ at: home, now: T0, endsAt: ends, home, speedKmh: 25 });
    expect(trip.outLen).toBeCloseTo(minLegKm(25), 6);
    expect(trip.backLen).toBeCloseTo(minLegKm(25), 6);
    expect(islandArrival(trip)).toBe(T0 + MIN);
    expect(trip.backAt).toBe(ends - MIN);
    expect(trip.homeAt).toBe(ends);
    expect(tripPosition(trip, T0 + MIN / 2).phase).toBe('out');
    expect(distanceKm(tripPosition(trip, T0 + MIN).point, ISLAND)).toBeLessThan(1e-9);
    expect(tripPosition(trip, ends - MIN / 2).phase).toBe('back');
    // Chicks at their own speed.
    const chick = planTrip({ at: home, now: T0, endsAt: ends, home, speedKmh: 10 });
    expect(chick.outLen).toBeCloseTo(minLegKm(10), 6);
  });

  it('far away: straight as before', () => {
    const trip = planTrip({ at: HOME, now: T0, endsAt: ends, home: HOME, speedKmh: 25 });
    expect(trip.outLen).toBeUndefined();
    expect(trip.backLen).toBeUndefined();
  });

  it('ended early: a new way home with its own minimum; a move keeps the way out', () => {
    const home = destination(ISLAND, 200, 0.5);
    const trip = planTrip({ at: home, now: T0, endsAt: ends, home, speedKmh: 25 });
    const early = endTripEarly(trip, T0 + 2 * TIME.MINUTE);
    expect(early.homeAt).toBe(T0 + 2 * TIME.MINUTE + MIN);
    const moved = tripAfterMove(trip, T0 + 2 * TIME.MINUTE, destination(ISLAND, 20, 0.2), ends);
    expect(moved.outLen).toBe(trip.outLen);
    expect(moved.outAt).toBe(trip.outAt);
    expect(tripPosition(moved, T0 + 3 * TIME.MINUTE)).toEqual(
      tripPosition(trip, T0 + 3 * TIME.MINUTE),
    );
    expect(moved.homeAt).toBe(ends);
  });
});
