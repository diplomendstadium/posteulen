/**
 * v3.3.0: the minimum flight time (SPEC 9.4.7). A leg between two real stops that the owl would
 * fly in less than five minutes becomes a naturally curved path of exactly the length it flies
 * in five minutes at its regular speed – it never flies slower and never waits for it.
 *
 * - Somewhat too short: a circular arc from A to B. The closer the direct way comes to five
 *   minutes, the flatter the arc; at five minutes it is the direct line (no step in between).
 * - Very close homes or the same place: a round about the midpoint – a gentle spiral out, about
 *   one full turn, a gentle spiral in, landing exactly at B. For the same place the owl starts
 *   at home, circles round it and lands at home again.
 *
 * A curve is stored with the flight plan (start, end, length, sense and – for the same place –
 * the direction of the round), so the way never changes once planned. Positions are computed
 * on a small local plane about the midpoint (azimuthal equidistant, exact for the distances that
 * matter here) and the curve is followed at constant speed (arc length).
 */
import { FLIGHT } from '../constants.ts';
import { bearingDeg, destination, distanceKm, interpolate, type Point } from './geo.ts';

/** A curved leg as stored in the plan. */
export interface Curve {
  /** Start of the curve (where the owl was when the leg began, 1e-6° precise). */
  readonly a: Point;
  /** End of the curve: the stop. */
  readonly b: Point;
  /** Length of the curve in km (the owl flies exactly this far). */
  readonly len: number;
  /** 1: the owl circles clockwise (seen from above), −1: counter-clockwise. */
  readonly cw: 1 | -1;
  /** For the same place (A = B): the direction of the round's axis (degrees from north). */
  readonly dir: number;
}

/** The way of a leg: its length and the point after `km` of it (0 … `total`). */
export interface LegPath {
  readonly total: number;
  pointAt(km: number): Point;
  /** A curved leg: its curve and where on it this way starts (km). */
  readonly curve?: Curve;
  readonly offset?: number;
}

const RAD = Math.PI / 180;
/** Closer than 1 m counts as arrived (as in the simulation). */
const EPS_KM = 1e-3;
/** A direct way within this share of the minimum stays straight (floating point only). */
const STRAIGHT_TOLERANCE = 1e-9;
/** From this ratio of path length to direct distance on, the owl circles about the midpoint. */
const ROUND_FROM_RATIO = 6;
/** Sweep of the round about the midpoint: half a turn out, a full turn, half a turn in (rad). */
const ROUND_SWEEP = 3 * Math.PI;
/** Share of the sweep for the spiral out and the spiral in each. */
const SPIRAL_SHARE = 1 / 6;
/** Points of the table along the round (arc length). */
const TABLE_STEPS = 1024;

/** A straight leg along the great circle (as before v3.3.0). */
export function straightPath(from: Point, to: Point): LegPath {
  const total = distanceKm(from, to);
  return {
    total,
    pointAt: (km) => (total < EPS_KM ? to : interpolate(from, to, km / total)),
  };
}

/**
 * The way from `from` to `to` that takes at least `minKm`: straight if the direct way is long
 * enough, else a new curve of exactly `minKm` (sense and direction from `seed`).
 */
export function legPath(from: Point, to: Point, minKm: number, seed: number): LegPath {
  const direct = distanceKm(from, to);
  if (!(minKm > 0) || direct >= minKm * (1 - STRAIGHT_TOLERANCE)) return straightPath(from, to);
  return curvePath(makeCurve(from, to, minKm, seed), 0);
}

/** The rest of a curve from `offset` km on. */
export function curvePath(curve: Curve, offset: number): LegPath {
  return {
    total: Math.max(0, curve.len - offset),
    pointAt: (km) => curvePoint(curve, offset + km),
    curve,
    offset,
  };
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

export function makeCurve(a: Point, b: Point, len: number, seed: number): Curve {
  return {
    a: { lat: round6(a.lat), lon: round6(a.lon) },
    b,
    len: round6(len),
    cw: (seed & 1) === 1 ? 1 : -1,
    dir: (seed >>> 1) % 360,
  };
}

function mix(hash: number, value: number): number {
  let h = hash;
  h = Math.imul(h ^ (value & 0xffff), 16777619);
  h = Math.imul(h ^ ((value >>> 16) & 0xffff), 16777619);
  return h;
}

/**
 * A fixed number for a leg: start, end and the second it begins – so sense and direction vary
 * between legs but a plan always gives the same curve.
 */
export function curveSeed(a: Point, b: Point, at: number): number {
  let hash = 2166136261;
  for (const value of [a.lat, a.lon, b.lat, b.lon]) hash = mix(hash, Math.round(value * 1e4));
  hash = mix(hash, Math.floor(at / 1000) % 0x7fffffff);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d);
  hash ^= hash >>> 12;
  return hash >>> 0;
}

/**
 * x ∈ [0, 1] → [0, 1]: the share of the way out to the plateau. It leaves the start already
 * heading outwards (no sharp swing right after take-off) and joins the plateau without a kink
 * (slope and curvature 0 at x = 1).
 */
function ease(x: number): number {
  const rest = 1 - x;
  return 1 - rest * rest * rest;
}

/** Φ / (2 sin(Φ/2)): path length over chord of a circular arc with sweep Φ. */
function arcRatio(sweep: number): number {
  if (sweep < 1e-6) return 1 + (sweep * sweep) / 24;
  return sweep / (2 * Math.sin(sweep / 2));
}

type Shape = (fraction: number) => readonly [number, number];

/**
 * The curve in its own plane: A = (−h, 0), B = (h, 0), bulging to +Y and flown clockwise; the
 * argument is the share of the path length (0 … 1).
 */
function canonicalShape(h: number, len: number): Shape {
  const ratio = h > 0 ? len / (2 * h) : Number.POSITIVE_INFINITY;
  if (ratio <= 1 + STRAIGHT_TOLERANCE) return (f) => [-h + 2 * h * f, 0];
  if (ratio <= ROUND_FROM_RATIO) {
    // Circular arc through A and B with exactly this length.
    let lo = 0;
    let hi = 2 * Math.PI;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (arcRatio(mid) < ratio) lo = mid;
      else hi = mid;
    }
    const sweep = (lo + hi) / 2;
    const radius = len / sweep;
    const yc = -radius * Math.cos(sweep / 2);
    const start = Math.atan2(-yc, -h);
    return (f) => {
      const theta = start - sweep * f;
      return [radius * Math.cos(theta), yc + radius * Math.sin(theta)];
    };
  }
  // A round about the midpoint: radius h at A and B, ρ on the plateau.
  const spiral = SPIRAL_SHARE;
  const weight = (s: number): number =>
    s < spiral ? ease(s / spiral) : s > 1 - spiral ? ease((1 - s) / spiral) : 1;
  const pointOf = (rho: number, s: number): readonly [number, number] => {
    const r = h + (rho - h) * weight(s);
    const theta = Math.PI - ROUND_SWEEP * s;
    return [r * Math.cos(theta), r * Math.sin(theta)];
  };
  const lengthOf = (rho: number): number => {
    let total = 0;
    let [px, py] = pointOf(rho, 0);
    for (let i = 1; i <= TABLE_STEPS; i++) {
      const [x, y] = pointOf(rho, i / TABLE_STEPS);
      total += Math.hypot(x - px, y - py);
      px = x;
      py = y;
    }
    return total;
  };
  let lo = h;
  let hi = h + len;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (lengthOf(mid) < len) lo = mid;
    else hi = mid;
  }
  const rho = (lo + hi) / 2;
  const xs = new Float64Array(TABLE_STEPS + 1);
  const ys = new Float64Array(TABLE_STEPS + 1);
  const cumulative = new Float64Array(TABLE_STEPS + 1);
  for (let i = 0; i <= TABLE_STEPS; i++) {
    const [x, y] = pointOf(rho, i / TABLE_STEPS);
    xs[i] = x;
    ys[i] = y;
    if (i > 0) {
      cumulative[i] =
        (cumulative[i - 1] ?? 0) + Math.hypot(x - (xs[i - 1] ?? 0), y - (ys[i - 1] ?? 0));
    }
  }
  const total = cumulative[TABLE_STEPS] ?? len;
  return (f) => {
    const target = f * total;
    let low = 0;
    let high = TABLE_STEPS;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if ((cumulative[mid] ?? 0) <= target) low = mid;
      else high = mid;
    }
    const c0 = cumulative[low] ?? 0;
    const c1 = cumulative[high] ?? c0;
    const t = c1 > c0 ? (target - c0) / (c1 - c0) : 0;
    const x0 = xs[low] ?? 0;
    const y0 = ys[low] ?? 0;
    return [x0 + ((xs[high] ?? x0) - x0) * t, y0 + ((ys[high] ?? y0) - y0) * t];
  };
}

interface Geometry {
  point(km: number): Point;
}

const cache = new Map<string, Geometry>();
const CACHE_SIZE = 256;

function buildGeometry(curve: Curve): Geometry {
  const { a, b, len } = curve;
  const direct = distanceKm(a, b);
  const h = direct / 2;
  const middle = direct > 0 ? interpolate(a, b, 0.5) : a;
  const axis = direct > 1e-9 ? bearingDeg(middle, b) * RAD : curve.dir * RAD;
  const ux = Math.sin(axis);
  const uy = Math.cos(axis);
  // Left of the axis for clockwise, right of it for counter-clockwise (mirrored plane).
  const nx = -uy * curve.cw;
  const ny = ux * curve.cw;
  const shape = canonicalShape(h, len);
  return {
    point(km: number): Point {
      if (km <= 0) return a;
      if (km >= len) return b;
      const [X, Y] = shape(km / len);
      const x = X * ux + Y * nx;
      const y = X * uy + Y * ny;
      const d = Math.hypot(x, y);
      return d < 1e-12 ? middle : destination(middle, Math.atan2(x, y) / RAD, d);
    },
  };
}

function geometryOf(curve: Curve): Geometry {
  const key = `${curve.a.lat},${curve.a.lon},${curve.b.lat},${curve.b.lon},${curve.len},${curve.cw},${curve.dir}`;
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = buildGeometry(curve);
    if (cache.size >= CACHE_SIZE) cache.clear();
    cache.set(key, geometry);
  }
  return geometry;
}

/** The point `km` along a curve (exactly A at 0 and B at its length). */
export function curvePoint(curve: Curve, km: number): Point {
  return geometryOf(curve).point(km);
}

/** v3.3.0: the minimum way of a leg in km at `speedKmh` (SPEC 9.4.7). */
export function minLegKm(speedKmh: number): number {
  return (speedKmh * FLIGHT.MIN_LEG_MINUTES) / 60;
}
