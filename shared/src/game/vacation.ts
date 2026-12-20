/**
 * Holiday mode (SPEC 8.10, 9.12): rules for planning a holiday and the straight flights of the
 * owls to the owl care station on the island of Inchlonaig in Loch Lomond and back. Pure
 * functions with the clock passed in.
 *
 * The owls fly at the speed of their species (chicks at chick speed) along the great circle,
 * without using energy and without sleeping – so the return can be planned to the minute: all
 * owls are home exactly when the holiday ends. If there is not enough time to reach the island
 * and come back, an owl turns round on the way in time.
 *
 * v3.3.0: each way lasts at least five minutes in the air (SPEC 9.4.7) – for a home right by the
 * island it is a curve of exactly that length (`curve.ts`), stored as its length with the trip.
 */
import { FLIGHT, TIME, VACATION } from '../constants.ts';
import { curvePath, curveSeed, makeCurve, minLegKm, straightPath, type LegPath } from './curve.ts';
import { distanceKm, interpolate, type Point } from './geo.ts';

export type VacationState = 'planned' | 'active' | 'done' | 'cancelled';

export interface VacationRecord {
  readonly startsAt: number;
  readonly endsAt: number;
  readonly state: VacationState;
}

export type VacationProblem =
  | 'vacation_exists'
  | 'vacation_start_past'
  | 'vacation_start_too_late'
  | 'vacation_too_short'
  | 'vacation_too_long'
  | 'vacation_year_full';

/** Some slack for "start now": the moment the form was sent may lie a little in the past. */
export const START_SLACK_MS = 10 * TIME.MINUTE;

/** The calendar year (UTC) a holiday counts for: the year of its start. */
export function vacationYear(startsAt: number): number {
  return new Date(startsAt).getUTCFullYear();
}

/** Holidays that count in a year: all but those cancelled before they began. */
export function vacationsUsed(year: number, existing: readonly VacationRecord[]): number {
  return existing.filter(
    (vacation) => vacation.state !== 'cancelled' && vacationYear(vacation.startsAt) === year,
  ).length;
}

/** Why this holiday cannot be planned, or null (SPEC 8.10). */
export function vacationProblem(input: {
  readonly startsAt: number;
  readonly endsAt: number;
  readonly now: number;
  readonly existing: readonly VacationRecord[];
}): VacationProblem | null {
  const { startsAt, endsAt, now, existing } = input;
  if (existing.some((vacation) => vacation.state === 'planned' || vacation.state === 'active'))
    return 'vacation_exists';
  if (startsAt < now - START_SLACK_MS) return 'vacation_start_past';
  if (startsAt > now + VACATION.PLAN_AHEAD_DAYS * TIME.DAY) return 'vacation_start_too_late';
  const start = Math.max(startsAt, now);
  if (endsAt - start < VACATION.MIN_HOURS * TIME.HOUR) return 'vacation_too_short';
  if (endsAt - start > VACATION.MAX_DAYS * TIME.DAY) return 'vacation_too_long';
  if (vacationsUsed(vacationYear(start), existing) >= VACATION.PER_YEAR)
    return 'vacation_year_full';
  return null;
}

/**
 * The day from which inactivity counts again after a holiday (SPEC 9.10): the holiday does not
 * count as days away. Last active on day L, holiday from day S to day E: reference L + (E − max(S, L)).
 */
export function inactivityReference(
  lastActiveDay: string,
  startsAt: number,
  endedAt: number,
): string {
  const day = (value: string): number => Math.round(Date.parse(`${value}T00:00:00Z`) / TIME.DAY);
  const last = day(lastActiveDay);
  const start = Math.floor(startsAt / TIME.DAY);
  const end = Math.floor(endedAt / TIME.DAY);
  const reference = last + Math.max(0, end - Math.max(start, last));
  return new Date(reference * TIME.DAY).toISOString().slice(0, 10);
}

/** Speed of an owl on its holiday flights in km/h. */
export function vacationSpeedKmh(speedFactor: number, chick: boolean): number {
  return chick ? FLIGHT.CHICK_SPEED_KMH : FLIGHT.BASE_SPEED_KMH * speedFactor;
}

/**
 * One owl's holiday trip: from `from` (departure `outAt`) straight towards the island, from
 * `backFrom` (the island, or the point where it turned round; departure `backAt`) straight home.
 */
export interface VacationTrip {
  readonly from: Point;
  readonly outAt: number;
  readonly speedKmh: number;
  readonly backFrom: Point;
  readonly backAt: number;
  readonly home: Point;
  readonly homeAt: number;
  /** v3.3.0: the way to the island is a curve of this length (km) – too short otherwise. */
  readonly outLen?: number;
  /** v3.3.0: the way home is a curve of this length (km). */
  readonly backLen?: number;
}

export type TripPhase = 'out' | 'island' | 'back' | 'home';

export const ISLAND: Point = VACATION.ISLAND;

function hoursToMs(hours: number): number {
  return Math.round(hours * TIME.HOUR);
}

/** v3.3.0: the way to the island – a curve if the trip has one (SPEC 9.4.7). */
function outWay(trip: VacationTrip): LegPath {
  return trip.outLen === undefined
    ? straightPath(trip.from, ISLAND)
    : curvePath(
        makeCurve(trip.from, ISLAND, trip.outLen, curveSeed(trip.from, ISLAND, trip.outAt)),
        0,
      );
}

/** v3.3.0: the way home. */
function backWay(trip: VacationTrip): LegPath {
  return trip.backLen === undefined
    ? straightPath(trip.backFrom, trip.home)
    : curvePath(
        makeCurve(
          trip.backFrom,
          trip.home,
          trip.backLen,
          curveSeed(trip.backFrom, trip.home, trip.backAt),
        ),
        0,
      );
}

/** Where the owl is on the way to the island `ms` after leaving `from` (it stops at the island). */
function outboundPoint(trip: VacationTrip, ms: number): Point {
  const way = outWay(trip);
  if (way.total < 1e-9) return ISLAND;
  return way.pointAt(Math.min(way.total, (trip.speedKmh * ms) / TIME.HOUR));
}

/** Position and phase of a trip at a moment. */
export function tripPosition(trip: VacationTrip, at: number): { point: Point; phase: TripPhase } {
  if (at >= trip.homeAt) return { point: trip.home, phase: 'home' };
  if (at >= trip.backAt) {
    const span = trip.homeAt - trip.backAt;
    const fraction = span <= 0 ? 1 : (at - trip.backAt) / span;
    if (trip.backLen === undefined) {
      return { point: interpolate(trip.backFrom, trip.home, fraction), phase: 'back' };
    }
    const way = backWay(trip);
    return { point: way.pointAt(fraction * way.total), phase: 'back' };
  }
  const elapsed = Math.max(0, at - trip.outAt);
  const reached = trip.speedKmh * (elapsed / TIME.HOUR) >= outKm(trip) - 1e-6;
  return { point: outboundPoint(trip, elapsed), phase: reached ? 'island' : 'out' };
}

/** v3.3.0: the length of the way to the island in km (the curve, if it has one). */
function outKm(trip: VacationTrip): number {
  return trip.outLen ?? distanceKm(trip.from, ISLAND);
}

/** When the owl reaches the island, or null if it turns round before. */
export function islandArrival(trip: VacationTrip): number | null {
  const arrival = trip.outAt + hoursToMs(outKm(trip) / trip.speedKmh);
  return arrival <= trip.backAt ? arrival : null;
}

/**
 * v3.3.0: the way home from `from` – its length and, if the direct way is shorter than `needKm`,
 * the length of its curve (SPEC 9.4.7).
 */
function homeway(from: Point, home: Point, needKm: number): { km: number; backLen?: number } {
  const direct = distanceKm(from, home);
  return direct < needKm ? { km: needKm, backLen: needKm } : { km: direct };
}

/**
 * Plans the rest of a trip from a point on the way to the island (or from home): on to the island
 * and back so that the owl is home exactly at `endsAt`; if that is too far, it turns round on the
 * way at the right moment; if even turning round at once is too late, it turns round at once.
 */
export function planTrip(input: {
  readonly at: Point;
  readonly now: number;
  readonly endsAt: number;
  readonly home: Point;
  readonly speedKmh: number;
  /**
   * v3.3.0: how long the owl has already flown towards the island (a re-plan after a move) –
   * the minimum flight time of that way does not start again (SPEC 9.4.7).
   */
  readonly outFlownMs?: number;
}): VacationTrip {
  const { at, now, endsAt, home, speedKmh } = input;
  const hours = (km: number): number => km / speedKmh;
  const left = Math.max(0, endsAt - now) / TIME.HOUR;
  // v3.3.0: each way at least five minutes in the air (SPEC 9.4.7).
  const minKm = minLegKm(speedKmh);
  const outNeed = Math.max(0, minKm - (speedKmh * (input.outFlownMs ?? 0)) / TIME.HOUR);
  const direct = distanceKm(at, ISLAND);
  const toIsland = Math.max(direct, outNeed);
  const outCurve = direct < outNeed ? { outLen: outNeed } : {};
  const islandHome = homeway(ISLAND, home, minKm);
  const base = { from: at, outAt: now, speedKmh, home };
  const back = (from: Point) => {
    const way = homeway(from, home, minKm);
    return { way, extra: way.backLen === undefined ? {} : { backLen: way.backLen } };
  };
  if (hours(toIsland + islandHome.km) <= left) {
    return {
      ...base,
      ...outCurve,
      backFrom: ISLAND,
      backAt: endsAt - hoursToMs(hours(islandHome.km)),
      homeAt: endsAt,
      ...(islandHome.backLen === undefined ? {} : { backLen: islandHome.backLen }),
    };
  }
  const fromHere = back(at);
  if (hours(fromHere.way.km) >= left) {
    return {
      ...base,
      backFrom: at,
      backAt: now,
      homeAt: now + hoursToMs(hours(fromHere.way.km)),
      ...fromHere.extra,
    };
  }
  // Turn round after x km towards the island: x / v + way(turn, home) / v = time left.
  let low = 0;
  let high = direct;
  for (let step = 0; step < 60; step++) {
    const middle = (low + high) / 2;
    const turn = interpolate(at, ISLAND, middle / direct);
    if (hours(middle + homeway(turn, home, minKm).km) <= left) low = middle;
    else high = middle;
  }
  const turn = direct < 1e-9 ? at : interpolate(at, ISLAND, low / direct);
  const backAt = now + hoursToMs(hours(low));
  return { ...base, backFrom: turn, backAt, homeAt: endsAt, ...back(turn).extra };
}

/** v3.3.0: the trip without the curve of its way home (that way is planned anew). */
function withoutBackLen(trip: VacationTrip): VacationTrip {
  const copy: { -readonly [K in keyof VacationTrip]: VacationTrip[K] } = { ...trip };
  delete copy.backLen;
  return copy;
}

/**
 * Holiday ended early (SPEC 8.10): every owl not yet on its way back sets off home at once – a
 * new way with a minimum flight time of its own (v3.3.0).
 */
export function endTripEarly(trip: VacationTrip, now: number): VacationTrip {
  if (now >= trip.backAt) return trip;
  const { point } = tripPosition(trip, now);
  const way = homeway(point, trip.home, minLegKm(trip.speedKmh));
  const rest = withoutBackLen(trip);
  return {
    ...rest,
    backFrom: point,
    backAt: now,
    homeAt: now + hoursToMs(way.km / trip.speedKmh),
    ...(way.backLen === undefined ? {} : { backLen: way.backLen }),
  };
}

/** The holder moved during the holiday (9.4.6): the rest of the trip leads to the new home. */
export function tripAfterMove(
  trip: VacationTrip,
  now: number,
  home: Point,
  endsAt: number,
): VacationTrip {
  const { point } = tripPosition(trip, now);
  if (now >= trip.backAt) {
    // v3.3.0: what the owl has flown home already counts towards the minimum (SPEC 9.4.7).
    const flownKm = (trip.speedKmh * (now - trip.backAt)) / TIME.HOUR;
    const need = Math.max(0, minLegKm(trip.speedKmh) - flownKm);
    const way = homeway(point, home, need);
    const rest = withoutBackLen(trip);
    return {
      ...rest,
      backFrom: point,
      backAt: now,
      home,
      homeAt: now + hoursToMs(way.km / trip.speedKmh),
      ...(way.backLen === undefined ? {} : { backLen: way.backLen }),
    };
  }
  // v3.3.0: a curved way to the island stays as it is – the island did not move; only the way
  // home changes (planned as if from the departure, which gives the same way out).
  if (trip.outLen !== undefined) {
    const same = planTrip({
      at: trip.from,
      now: trip.outAt,
      endsAt,
      home,
      speedKmh: trip.speedKmh,
    });
    if (same.outLen === trip.outLen && same.backAt >= now) return same;
  }
  return planTrip({
    at: point,
    now,
    endsAt,
    home,
    speedKmh: trip.speedKmh,
    outFlownMs: now - trip.outAt,
  });
}
