/**
 * Owl flight (SPEC 9.4, 9.9): step-wise simulation of the whole route at departure, a compact
 * segment list for storage, interpolation of the position at any time, and re-planning from
 * the current state (move of home, SPEC 9.4.6; turning back, SPEC 9.5). Pure functions: the
 * environment (land mask, day/night) and all times are passed in.
 */
import { FLIGHT, TIME } from '../constants.ts';
import {
  curvePath,
  curvePoint,
  curveSeed,
  legPath,
  straightPath,
  type Curve,
  type LegPath,
} from './curve.ts';
import { distanceKm, interpolate, roundPoint, type Point } from './geo.ts';

export interface FlightProfile {
  readonly speedKmh: number;
  readonly maxEnergy: number;
  /** adult: energy and sleep rules (9.4); chick: 1 h flight / 1 h rest (9.9). */
  readonly mode: 'adult' | 'chick';
  /** Bot owl of the Erklärbär: never tired (Anhang A). */
  readonly unlimitedEnergy?: boolean;
  /**
   * v0.5: energy regained per hour of sleep on the way (adult), in the units of `maxEnergy`.
   * Plans from before v0.5 have none: then the owl is full after 10 hours as before.
   */
  readonly recoveryPerHour?: number;
  /**
   * v0.5: motivation at departure (factor 0.8–1.2). Speed, maximum, start energy and recovery
   * of this profile are already multiplied with it; energies of the plan are divided by it to
   * get back to the owl's own energy. Missing = 1.
   */
  readonly motivation?: number;
  /**
   * Only for automated local tests: all durations are divided by this factor (the owl flies
   * faster and sleeps shorter), the energy rules stay the same. Never set on servers.
   */
  readonly timeScale?: number;
  /**
   * v0.7: energies of the plan (segments, arrivals, start state) are the owl's own energy, not
   * the motivated one – so a re-plan can switch to another motivation at a stop (motivation
   * counts per leg). Plans from before v0.7 have none: their energies are in motivated units.
   */
  readonly ownUnits?: boolean;
  /**
   * v0.7: energy regained per hour while resting at a recipient (as at home: 10 % of the
   * maximum × recovery factor), in the units of `maxEnergy`.
   */
  readonly restRecoveryPerHour?: number;
  /**
   * v3.3.0: every leg between two real stops lasts at least this many minutes in the air
   * (SPEC 9.4.7) – a shorter one becomes a curve (`curve.ts`). Plans from before v3.3.0 have
   * none and keep their straight legs.
   */
  readonly minLegMinutes?: number;
}

export interface FlightEnvironment {
  isLand(lat: number, lon: number): boolean;
  isDay(at: number, lat: number, lon: number): boolean;
}

export interface FlightState {
  readonly at: number;
  readonly position: Point;
  readonly energy: number;
  /** A sleep pause (adult) or rest (chick) that is still running at `at`. */
  readonly pausedUntil?: number;
  /** v0.7: a rest at a recipient that is still running at `at` (the owl recovers as at home). */
  readonly restUntil?: number;
  /** Chick: flight time already flown in the current one-hour block. */
  readonly chickFlownMs?: number;
  /** v1.5.1: the owl is waiting before a recipient for its planned arrival (planned delivery). */
  readonly waiting?: boolean;
  /**
   * v3.3.0: time already flown in the current leg (ms of the plan, since the last real stop) –
   * a re-plan does not start the minimum flight time again (SPEC 9.4.7).
   */
  readonly legMs?: number;
  /** v3.3.0: on a curved leg: its curve and how far along it the owl is (km). */
  readonly path?: { readonly curve: Curve; readonly km: number };
}

export type Segment =
  | {
      readonly kind: 'fly';
      readonly t0: number;
      readonly t1: number;
      readonly from: Point;
      readonly to: Point;
      readonly e0: number;
      readonly e1: number;
      /**
       * v3.3.0: a part of a curved leg (SPEC 9.4.7) – from `k0` to `k1` km along `curve`;
       * `from` and `to` are its (rounded) end points.
       */
      readonly curve?: Curve;
      readonly k0?: number;
      readonly k1?: number;
    }
  | {
      readonly kind: 'sleep';
      readonly t0: number;
      readonly t1: number;
      readonly at: Point;
      readonly e0: number;
      readonly e1: number;
      /**
       * v1.5.1: a long nap before a recipient until the planned arrival (planned delivery,
       * SPEC 9.4.2) – the owl recovers as in a sleep and then just waits.
       */
      readonly wait?: true;
    }
  | {
      /** v0.7: the owl rests at a recipient (recovers as at home) before flying on. */
      readonly kind: 'rest';
      readonly t0: number;
      readonly t1: number;
      readonly at: Point;
      readonly e0: number;
      readonly e1: number;
    }
  | {
      readonly kind: 'stop';
      readonly t0: number;
      readonly t1: number;
      readonly at: Point;
      /** Index of the stop in the caller's route. */
      readonly index: number;
      readonly e0: number;
      readonly e1: number;
    };

export interface PlannedStop {
  readonly index: number;
  readonly point: Point;
  /** v0.7: the owl rests this long at this stop (ms, before the time scale). */
  readonly restMs?: number;
  /**
   * v1.5.1: planned delivery (SPEC 9.4.2) – the owl should arrive here at this time (ms). If it
   * could be here earlier, it waits napping `waitKm` before the stop (on land) until it is time
   * for the last stretch.
   */
  readonly arriveAt?: number;
  readonly waitKm?: number;
}

/** Inside the simulation: a point on the way (no delivery) where the owl naps `holdMs`. */
interface RunStop extends PlannedStop {
  readonly holdMs?: number;
}

export interface Arrival {
  readonly index: number;
  readonly at: number;
  readonly energy: number;
}

export interface Simulation {
  readonly segments: Segment[];
  readonly arrivals: Arrival[];
  readonly end: { readonly at: number; readonly energy: number; readonly position: Point };
}

/**
 * v1.2.4: the distance an owl has flown along a plan (km) – the sum of its flight segments.
 * A finished flight adds this to the kilometres of its owl (SPEC 9.2).
 */
export function flownKm(segments: readonly Segment[]): number {
  let km = 0;
  for (const segment of segments) if (segment.kind === 'fly') km += segmentKm(segment);
  return km;
}

type FlySegment = Extract<Segment, { kind: 'fly' }>;

/** v3.3.0: the way of a flight segment in km – along its curve for a curved leg. */
export function segmentKm(segment: FlySegment): number {
  if (segment.curve && segment.k0 !== undefined && segment.k1 !== undefined)
    return Math.max(0, segment.k1 - segment.k0);
  return distanceKm(segment.from, segment.to);
}

/** v3.3.0: the point at `fraction` (0…1) of a flight segment – on its curve if it has one. */
export function segmentPoint(segment: FlySegment, fraction: number): Point {
  if (segment.curve && segment.k0 !== undefined && segment.k1 !== undefined) {
    if (fraction <= 0)
      return segment.k0 <= 0 ? segment.curve.a : curvePoint(segment.curve, segment.k0);
    return curvePoint(
      segment.curve,
      segment.k0 + (segment.k1 - segment.k0) * Math.min(1, fraction),
    );
  }
  return interpolate(segment.from, segment.to, fraction);
}

/** v3.3.0: the same point (a curve continues only towards the stop it was planned for). */
function samePoint(a: Point, b: Point): boolean {
  return a.lat === b.lat && a.lon === b.lon;
}

/** Before v0.5 an empty owl slept 10 hours and was full again (old plans without recovery). */
const LEGACY_SLEEP_HOURS = 10;
/** Precision of the sleep duration (v0.5): the owl sleeps at most this much longer than needed. */
const SLEEP_PRECISION_MS = 5 * TIME.MINUTE;

/** v1.5.1: the planned arrival is met to within this (the sleeps are 5 minutes precise). */
const SCHEDULE_TOLERANCE_MS = TIME.MINUTE;

/** Closer than 1 m counts as arrived (avoids a sleep pause metres before the goal). */
const EPS_KM = 1e-3;
const EPS_ENERGY = 1e-9;

/** Speed of an owl in km/h: 25 km/h × speed factor of the species (9.4.1). */
export function owlSpeedKmh(speedFactor: number): number {
  return FLIGHT.BASE_SPEED_KMH * speedFactor;
}

/** Smallest x in (0, length] with `test(x)`, given `test(length)` (about 1 m precision). */
function bisect(length: number, test: (x: number) => boolean): number {
  let lo = 0;
  let hi = length;
  while (hi - lo > 1e-3) {
    const mid = (lo + hi) / 2;
    if (test(mid)) hi = mid;
    else lo = mid;
  }
  return Math.max(hi, 1e-6);
}

function roundEnergy(value: number): number {
  return Math.round(value * 100) / 100;
}

/** v3.3.0: positions along a curve, 1 mm precise. */
function roundKm(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/**
 * Simulates the flight from `start` through all `stops` in order. Step width at most 2 km
 * and 5 minutes; day/night is evaluated in the middle of each step; when the energy runs out
 * inside a step, the step is shortened to exactly that point (9.4.3).
 *
 * v0.5: an empty owl sleeps on land only as long as it needs to reach the next stop (the
 * shortest sleep after which it arrives there without sleeping again, 5 minutes precise),
 * regaining `recoveryPerHour`; if even full energy is not enough, it sleeps until it is full.
 */
export function simulate(
  profile: FlightProfile,
  start: FlightState,
  stops: readonly PlannedStop[],
  env: FlightEnvironment,
): Simulation {
  // v0.7: in and out in the owl's own energy; inside, the motivated units of this profile.
  const unit = profile.ownUnits ? (profile.motivation ?? 1) : 1;
  const inner = { ...start, energy: start.energy * unit };
  const result = stops.some((stop) => stop.arriveAt !== undefined)
    ? scheduled(profile, inner, stops, env)
    : run(profile, inner, stops, env, false);
  if (!result) throw new Error('simulation stopped');
  return unit === 1 ? result : scaleEnergies(result, 1 / unit);
}

/**
 * v1.5.1: where the owl waits for its planned arrival – `waitKm` before the stop on the way
 * there (at most half the way), on land: over water it moves closer to the stop until it is
 * over land. An owl that is already waiting near the stop stays where it is.
 */
export function waitPoint(
  from: Point,
  to: Point,
  waitKm: number,
  env: Pick<FlightEnvironment, 'isLand'>,
  waiting = false,
): Point {
  const total = distanceKm(from, to);
  if (waiting && total <= waitKm + 1) return from;
  if (total < EPS_KM) return to;
  for (let km = Math.min(waitKm, total / 2); km > 0.25; km -= 0.5) {
    const point = roundPoint(interpolate(to, from, km / total));
    if (env.isLand(point.lat, point.lon)) return point;
  }
  return to;
}

/**
 * v1.5.1: a simulation with planned arrivals (SPEC 9.4.2). For each stop with `arriveAt` the
 * owl flies as usual; if it would be there earlier, it naps at its wait point (`waitPoint`) as
 * long as needed. The nap is found by trying: arriving too early makes it longer. Longer naps
 * never make the owl arrive earlier (the nap recovers like a sleep on the way), so this ends.
 */
function scheduled(
  profile: FlightProfile,
  start: FlightState,
  stops: readonly PlannedStop[],
  env: FlightEnvironment,
): Simulation | null {
  let plan: RunStop[] = [...stops];
  const minDelay = (FLIGHT.SCHEDULE_MIN_DELAY_MINUTES * TIME.MINUTE) / (profile.timeScale ?? 1);
  for (const stop of stops) {
    if (stop.arriveAt === undefined) continue;
    const direct = run(profile, start, plan, env, false);
    const first = direct?.arrivals.find((arrival) => arrival.index === stop.index);
    if (!direct || !first || first.at >= stop.arriveAt - minDelay) continue;
    const at = plan.indexOf(stop);
    let previous: RunStop | undefined;
    for (const candidate of plan.slice(0, at))
      if (candidate.holdMs === undefined) previous = candidate;
    const from = previous ? previous.point : start.position;
    const point = waitPoint(
      from,
      stop.point,
      stop.waitKm ?? FLIGHT.SCHEDULE_WAIT_MIN_KM,
      env,
      !previous && start.waiting === true,
    );
    let holdMs = stop.arriveAt - first.at;
    let best = plan;
    for (let attempt = 0; attempt < 8 && holdMs > 0; attempt++) {
      const candidate = [...plan.slice(0, at), { index: -1, point, holdMs }, ...plan.slice(at)];
      const result = run(profile, start, candidate, env, false);
      const arrival = result?.arrivals.find((entry) => entry.index === stop.index);
      if (!arrival) break;
      best = candidate;
      const missing = stop.arriveAt - arrival.at;
      if (Math.abs(missing) <= SCHEDULE_TOLERANCE_MS) break;
      holdMs = Math.max(0, holdMs + missing);
    }
    plan = best;
  }
  return run(profile, start, plan, env, false);
}

function scaleEnergies(result: Simulation, factor: number): Simulation {
  const e = (value: number): number => roundEnergy(value * factor);
  return {
    segments: result.segments.map((segment) => ({
      ...segment,
      e0: e(segment.e0),
      e1: e(segment.e1),
    })),
    arrivals: result.arrivals.map((arrival) => ({ ...arrival, energy: e(arrival.energy) })),
    end: { ...result.end, energy: e(result.end.energy) },
  };
}

/** `probe`: only checks whether the owl reaches the stops without sleeping (null if not). */
function run(
  profile: FlightProfile,
  start: FlightState,
  stops: readonly RunStop[],
  env: FlightEnvironment,
  probe: boolean,
): Simulation | null {
  const segments: Segment[] = [];
  const arrivals: Arrival[] = [];
  const scale = profile.timeScale ?? 1;
  const speed = profile.speedKmh * scale;
  const kmPerMs = speed / TIME.HOUR;
  const recoveryPerHour = profile.recoveryPerHour ?? profile.maxEnergy / LEGACY_SLEEP_HOURS;
  const regenPerMs = (recoveryPerHour * scale) / TIME.HOUR;
  // v0.7: resting at a recipient, the owl recovers as at home (without the sleep's motivation).
  const restRegenPerMs = ((profile.restRecoveryPerHour ?? recoveryPerHour) * scale) / TIME.HOUR;
  const precisionMs = SLEEP_PRECISION_MS / scale;
  const CHICK_FLY_MS = (FLIGHT.CHICK_FLY_HOURS * TIME.HOUR) / scale;
  const CHICK_REST_MS = (FLIGHT.CHICK_REST_HOURS * TIME.HOUR) / scale;
  const adult = profile.mode === 'adult';
  const unlimited = profile.unlimitedEnergy === true;
  const maxStep = Math.min(FLIGHT.MAX_STEP_KM, (profile.speedKmh * FLIGHT.MAX_STEP_MINUTES) / 60);

  let t = start.at;
  let position = start.position;
  let energy = Math.max(0, Math.min(start.energy, profile.maxEnergy));
  let chickFlown = start.chickFlownMs ?? 0;
  // v3.3.0: minimum flight time per leg (SPEC 9.4.7) – in ms of the plan, time scale included.
  const minLegMs = ((profile.minLegMinutes ?? 0) * TIME.MINUTE) / scale;
  let legMs = start.legMs ?? 0;
  let carried = start.path;
  /** Where on the current curve the owl is (for the probes of `sleepNeeded`). */
  let onCurve: { curve: Curve; km: number } | undefined;

  const pause = (until: number, at: Point, after: number): void => {
    segments.push({
      kind: 'sleep',
      t0: Math.round(t),
      t1: Math.round(until),
      at: roundPoint(at),
      e0: roundEnergy(energy),
      e1: roundEnergy(after),
    });
    t = until;
    energy = after;
    chickFlown = 0;
  };

  /** Shortest sleep at `here` after which the owl reaches `stop` without another sleep. */
  const sleepNeeded = (here: Point, stop: RunStop): number => {
    const fullMs = Math.max(0, (profile.maxEnergy - energy) / regenPerMs);
    const reaches = (ms: number): boolean =>
      run(
        profile,
        {
          at: t + ms,
          position: here,
          energy: Math.min(profile.maxEnergy, energy + regenPerMs * ms),
          // v3.3.0: the probe flies on along the same leg (its minimum and its curve).
          legMs,
          ...(onCurve ? { path: onCurve } : {}),
        },
        [stop],
        env,
        true,
      ) !== null;
    if (!reaches(fullMs)) return fullMs;
    let lo = 0;
    let hi = fullMs;
    while (hi - lo > precisionMs) {
      const mid = (lo + hi) / 2;
      if (reaches(mid)) hi = mid;
      else lo = mid;
    }
    return hi;
  };

  /**
   * v0.7: a rest at a recipient – recovers as at home up to the maximum. Once full, a second
   * rest segment keeps the energy (so the energy between the stored points stays exact).
   */
  const rest = (until: number, at: Point): void => {
    const fullAt =
      restRegenPerMs > 0 ? t + Math.max(0, profile.maxEnergy - energy) / restRegenPerMs : until;
    const parts = fullAt < until ? [fullAt, until] : [until];
    for (const end of parts) {
      const after = Math.min(profile.maxEnergy, energy + restRegenPerMs * (end - t));
      segments.push({
        kind: 'rest',
        t0: Math.round(t),
        t1: Math.round(end),
        at: roundPoint(at),
        e0: roundEnergy(energy),
        e1: roundEnergy(after),
      });
      t = end;
      energy = after;
    }
  };

  /**
   * v1.5.1: the nap before a recipient until the planned arrival – recovers as a sleep on the
   * way up to the maximum (a chick keeps its energy); once full, a second segment keeps it.
   */
  const hold = (until: number, at: Point): void => {
    const regen = adult ? regenPerMs : 0;
    const fullAt = regen > 0 ? t + Math.max(0, profile.maxEnergy - energy) / regen : until;
    const parts = fullAt < until ? [fullAt, until] : [until];
    for (const end of parts) {
      const after = Math.min(profile.maxEnergy, energy + regen * (end - t));
      segments.push({
        kind: 'sleep',
        t0: Math.round(t),
        t1: Math.round(end),
        at: roundPoint(at),
        e0: roundEnergy(energy),
        e1: roundEnergy(after),
        wait: true,
      });
      t = end;
      energy = after;
    }
    chickFlown = 0;
  };

  if (start.pausedUntil !== undefined && start.pausedUntil > t) {
    pause(start.pausedUntil, position, energy);
  }
  if (start.restUntil !== undefined && start.restUntil > t) rest(start.restUntil, position);

  /**
   * v3.3.0: the way of the leg to `stop` (SPEC 9.4.7). A wait point before a planned arrival is
   * no leg of its own: straight there, the minimum counts on to the stop. A real stop gets what
   * is left of the minimum – the rest of the curve the owl is on, if it still leads there.
   */
  const wayTo = (stop: RunStop, from: Point): LegPath => {
    const continued = carried;
    carried = undefined;
    if (stop.holdMs !== undefined || minLegMs <= 0) return straightPath(from, stop.point);
    const needKm = Math.max(0, minLegMs - legMs) * kmPerMs;
    if (
      continued &&
      samePoint(continued.curve.b, stop.point) &&
      Math.abs(continued.curve.len - continued.km - needKm) <= kmPerMs * 1000
    )
      return curvePath(continued.curve, continued.km);
    return legPath(from, stop.point, needKm, curveSeed(from, stop.point, t));
  };

  for (const stop of stops) {
    const from = position;
    const to = stop.point;
    const way = wayTo(stop, from);
    const total = way.total;
    const pointAt = way.pointAt;
    const curve = way.curve;
    const offset = way.offset ?? 0;
    let km = 0;
    let open: { t0: number; km0: number; e0: number; phase: string } | undefined;

    const close = (): void => {
      if (!open) return;
      if (t > open.t0) {
        segments.push({
          kind: 'fly',
          t0: Math.round(open.t0),
          t1: Math.round(t),
          from: roundPoint(pointAt(open.km0)),
          to: roundPoint(pointAt(km)),
          e0: roundEnergy(open.e0),
          e1: roundEnergy(energy),
          ...(curve ? { curve, k0: roundKm(offset + open.km0), k1: roundKm(offset + km) } : {}),
        });
      }
      open = undefined;
    };

    while (km < total - EPS_KM) {
      const here = pointAt(km);
      onCurve = curve ? { curve, km: offset + km } : undefined;
      let glide = false;
      if (adult && !unlimited && energy <= EPS_ENERGY) {
        energy = 0;
        if (env.isLand(here.lat, here.lon)) {
          if (probe) return null;
          close();
          const sleepMs = sleepNeeded(here, stop);
          pause(t + sleepMs, here, Math.min(profile.maxEnergy, energy + regenPerMs * sleepMs));
          continue;
        }
        // Over water the owl flies on without using energy until it is over land (9.4.2).
        glide = true;
      }
      if (!adult && chickFlown >= CHICK_FLY_MS - 1e-6) {
        if (env.isLand(here.lat, here.lon)) {
          close();
          pause(t + CHICK_REST_MS, here, energy);
          continue;
        }
        glide = true;
      }

      let step = Math.min(maxStep, total - km);
      if (open) step = Math.min(step, Math.max(EPS_KM, open.km0 + FLIGHT.WAYPOINT_SPACING_KM - km));
      if (!adult && !glide) step = Math.min(step, (CHICK_FLY_MS - chickFlown) * kmPerMs);
      let rate = 0;
      let phase = glide ? 'glide' : 'fly';
      if (glide) {
        // Shorten the step to the first point over land (coast line within the step).
        const end = pointAt(km + step);
        if (env.isLand(end.lat, end.lon)) {
          step = bisect(step, (x) => {
            const p = pointAt(km + x);
            return env.isLand(p.lat, p.lon);
          });
        }
      } else if (adult && !unlimited) {
        const dayAt = (x: number): boolean => {
          const p = pointAt(km + x);
          return env.isDay(t + x / kmPerMs, p.lat, p.lon);
        };
        const day = dayAt(0);
        // Day/night change within the step: end the step exactly there.
        if (dayAt(step) !== day) step = bisect(step, (x) => dayAt(x) !== day);
        rate = day ? FLIGHT.ENERGY_PER_KM_DAY : FLIGHT.ENERGY_PER_KM_NIGHT;
        phase = day ? 'day' : 'night';
        if (energy < rate * step) step = energy / rate;
      }
      if (open && (open.phase !== phase || km - open.km0 >= FLIGHT.WAYPOINT_SPACING_KM - EPS_KM)) {
        close();
      }
      open ??= { t0: t, km0: km, e0: energy, phase };
      km += step;
      t += step / kmPerMs;
      legMs += step / kmPerMs;
      energy = Math.max(0, energy - rate * step);
      if (!adult) chickFlown += step / kmPerMs;
    }
    km = total;
    close();
    onCurve = undefined;
    position = to;
    // v1.5.1: a wait point (no delivery): nap until it is time for the last stretch.
    if (stop.holdMs !== undefined) {
      if (!probe && stop.holdMs > 0) hold(t + stop.holdMs, to);
      continue;
    }
    // v3.3.0: a real stop – the next leg starts its own minimum.
    legMs = 0;
    arrivals.push({ index: stop.index, at: Math.round(t), energy: roundEnergy(energy) });
    segments.push({
      kind: 'stop',
      t0: Math.round(t),
      t1: Math.round(t),
      at: roundPoint(to),
      index: stop.index,
      e0: roundEnergy(energy),
      e1: roundEnergy(energy),
    });
    if (adult && (stop.restMs ?? 0) > 0) rest(t + (stop.restMs ?? 0) / scale, to);
  }
  return {
    segments,
    arrivals,
    end: { at: Math.round(t), energy: roundEnergy(energy), position },
  };
}

function findSegment(segments: readonly Segment[], at: number): number {
  // Last segment that starts at or before `at`.
  let lo = 0;
  let hi = segments.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const segment = segments[mid];
    if (segment && segment.t0 <= at) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

export interface PositionInfo {
  readonly position: Point;
  readonly energy: number;
  /** v0.7: 'rest' – resting at a recipient. */
  readonly phase: 'before' | 'fly' | 'sleep' | 'rest' | 'stop' | 'done';
  /** v1.5.1: the sleep is the nap before a recipient until the planned arrival. */
  readonly waiting?: boolean;
}

/**
 * Position and energy at time `at`, interpolated along the great circle (9.4.3); during a sleep
 * the energy rises evenly (v0.5).
 */
export function positionAt(segments: readonly Segment[], at: number): PositionInfo | undefined {
  const first = segments[0];
  const last = segments[segments.length - 1];
  if (!first || !last) return undefined;
  if (at < first.t0) {
    const point = first.kind === 'fly' ? first.from : first.at;
    return { position: point, energy: first.e0, phase: 'before' };
  }
  if (at >= last.t1) {
    const point = last.kind === 'fly' ? last.to : last.at;
    return { position: point, energy: last.e1, phase: 'done' };
  }
  const index = findSegment(segments, at);
  const segment = segments[index];
  if (!segment) return undefined;
  if (at > segment.t1) {
    // Between a stop and the next segment (same instant in practice).
    const point = segment.kind === 'fly' ? segment.to : segment.at;
    return { position: point, energy: segment.e1, phase: 'stop' };
  }
  if (segment.kind === 'fly') {
    const fraction = segment.t1 > segment.t0 ? (at - segment.t0) / (segment.t1 - segment.t0) : 1;
    return {
      // v3.3.0: along its curve for a curved leg (SPEC 9.4.7).
      position: segmentPoint(segment, fraction),
      energy: segment.e0 + (segment.e1 - segment.e0) * fraction,
      phase: 'fly',
    };
  }
  if (segment.kind === 'sleep' || segment.kind === 'rest') {
    const fraction = segment.t1 > segment.t0 ? (at - segment.t0) / (segment.t1 - segment.t0) : 1;
    return {
      position: segment.at,
      energy: segment.e0 + (segment.e1 - segment.e0) * fraction,
      phase: segment.kind,
      ...(segment.kind === 'sleep' && segment.wait ? { waiting: true } : {}),
    };
  }
  return { position: segment.at, energy: segment.e0, phase: 'stop' };
}

/** The complete state at `at` – the starting point for a re-plan (9.4.6, 9.5). */
export function stateAt(segments: readonly Segment[], at: number): FlightState | undefined {
  const info = positionAt(segments, at);
  if (!info) return undefined;
  const index = findSegment(segments, at);
  const segment = segments[index];
  let pausedUntil: number | undefined;
  // A chick's rest continues (its energy does not change). An adult's sleep is cut: from its
  // energy so far the re-plan decides anew how long it still has to sleep (v0.5).
  // v1.5.1: the nap before a recipient is planned anew from the planned arrival (`waiting`).
  const waiting = segment?.kind === 'sleep' && segment.wait === true && at < segment.t1;
  if (
    segment &&
    segment.kind === 'sleep' &&
    !waiting &&
    at < segment.t1 &&
    segment.e1 === segment.e0
  )
    pausedUntil = segment.t1;
  // v0.7: a rest at a recipient continues until its last rest segment ends.
  let restUntil: number | undefined;
  if (segment && segment.kind === 'rest' && at < segment.t1) {
    restUntil = segment.t1;
    for (let i = index + 1; i < segments.length; i++) {
      const next = segments[i];
      if (!next || next.kind !== 'rest' || next.t0 !== restUntil) break;
      restUntil = next.t1;
    }
  }
  // Chick: sum of flight time since the last rest (9.9).
  let chickFlownMs = 0;
  for (let i = index; i >= 0; i--) {
    const s = segments[i];
    if (!s || s.kind === 'sleep') break;
    if (s.kind === 'fly') chickFlownMs += Math.min(at, s.t1) - s.t0;
  }
  // v3.3.0: time in the air since the last real stop, and the curve the owl is on (9.4.7).
  let legMs = 0;
  let path: FlightState['path'];
  let latest = true;
  for (let i = index; i >= 0; i--) {
    const s = segments[i];
    if (!s || s.kind === 'stop') break;
    if (s.kind !== 'fly' || at <= s.t0) continue;
    const until = Math.min(at, s.t1);
    legMs += until - s.t0;
    // Only the latest flight part counts: after a straight part the owl is on no curve.
    if (latest && s.curve && s.k0 !== undefined && s.k1 !== undefined) {
      const fraction = s.t1 > s.t0 ? (until - s.t0) / (s.t1 - s.t0) : 1;
      path = { curve: s.curve, km: s.k0 + (s.k1 - s.k0) * fraction };
    }
    latest = false;
  }
  return {
    at,
    position: info.position,
    energy: info.energy,
    ...(pausedUntil !== undefined ? { pausedUntil } : {}),
    ...(restUntil !== undefined ? { restUntil } : {}),
    chickFlownMs: Math.max(0, chickFlownMs),
    ...(waiting ? { waiting: true } : {}),
    ...(legMs > 0 ? { legMs } : {}),
    ...(path ? { path } : {}),
  };
}

/** The segments up to `at`; a running segment is cut at `at` (history for the map). */
export function segmentsUntil(segments: readonly Segment[], at: number): Segment[] {
  const kept: Segment[] = [];
  for (const segment of segments) {
    if (segment.t1 <= at) {
      kept.push(segment);
      continue;
    }
    if (segment.t0 >= at) break;
    const info = positionAt([segment], at);
    if (!info) break;
    if (segment.kind === 'fly') {
      const cut = {
        ...segment,
        t1: Math.round(at),
        to: roundPoint(info.position),
        e1: roundEnergy(info.energy),
      };
      // v3.3.0: a curved part ends where on its curve the owl is now.
      if (segment.curve && segment.k0 !== undefined && segment.k1 !== undefined) {
        const fraction =
          segment.t1 > segment.t0 ? (at - segment.t0) / (segment.t1 - segment.t0) : 1;
        kept.push({ ...cut, k1: roundKm(segment.k0 + (segment.k1 - segment.k0) * fraction) });
      } else {
        kept.push(cut);
      }
    }
    // v0.5: an adult's running sleep is cut at `at` (the re-plan decides anew how long it
    // still sleeps); a chick's rest is continued by the re-plan (pausedUntil).
    // v1.5.1: a running nap before a recipient is cut as well (it is planned anew).
    if (segment.kind === 'sleep' && (segment.e1 !== segment.e0 || segment.wait)) {
      kept.push({ ...segment, t1: Math.round(at), e1: roundEnergy(info.energy) });
    }
    // v0.7: a running rest is cut, too; the re-plan continues or ends it.
    if (segment.kind === 'rest') {
      kept.push({ ...segment, t1: Math.round(at), e1: roundEnergy(info.energy) });
    }
    break;
  }
  return kept;
}

/**
 * Re-plans the rest of a flight from its state at `at` (move of home 9.4.6, turning back
 * 9.5): the past stays, the future is simulated anew with the given stops.
 */
export function replan(
  profile: FlightProfile,
  segments: readonly Segment[],
  at: number,
  stops: readonly PlannedStop[],
  env: FlightEnvironment,
  /**
   * v0.7: changes the state before planning on – e.g. a rest that ends now (departure after a
   * reply) or more energy after the recipient fed the resting owl.
   */
  adjust: (state: FlightState) => FlightState = (state) => state,
): Simulation {
  const found = stateAt(segments, at);
  if (!found) throw new Error('flight has no plan');
  const state = adjust(found);
  const past = segmentsUntil(segments, at);
  const next = simulate(profile, state, stops, env);
  return { ...next, segments: [...past, ...next.segments] };
}
