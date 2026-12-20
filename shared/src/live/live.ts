/**
 * Live view (SPEC 8.14): everything the browser computes for it – pure functions with the time
 * passed in. Where an owl is and whether it flies comes from the flight plan (`positionAt`) or
 * the holiday trip (`tripPosition`) that the browser already has; daylight is the day of the game
 * (`isDay`, the sun above −6°); covered ground comes from the local coverage mask. Nothing here
 * talks to a server.
 */
import { LIVE, LIVE_3D, TIME } from '../constants.ts';
import { positionAt, type Segment } from '../game/flight.ts';
import type { Point } from '../game/geo.ts';
import { isDay } from '../game/sun.ts';
import { tripPosition, type VacationTrip } from '../game/vacation.ts';
import { toGrid, type GridPoint } from './laea.ts';

/** What the browser knows about an owl on its way: a flight plan or a holiday trip. */
export type LiveTrack = { readonly segments: readonly Segment[] } | { readonly trip: VacationTrip };

export interface TrackState {
  readonly flying: boolean;
  readonly position: Point;
}

/** Position at `at` and whether the owl is in the air right then (not asleep, resting, home). */
export function trackAt(track: LiveTrack, at: number): TrackState | null {
  if ('segments' in track) {
    const info = positionAt(track.segments, at);
    return info ? { flying: info.phase === 'fly', position: info.position } : null;
  }
  const { trip } = track;
  const state = tripPosition(trip, at);
  const flying = at >= trip.outAt && (state.phase === 'out' || state.phase === 'back');
  return { flying, position: state.point };
}

export type LiveStatus = 'ok' | 'not_flying' | 'dark' | 'no_imagery';

/**
 * May the live view be offered or go on (SPEC 8.14)? Only while the owl flies, it is light where
 * it is and the mosaic has pictures there – checked in this order.
 */
export function liveStatus(
  track: LiveTrack,
  at: number,
  covered: (point: Point) => boolean,
): LiveStatus {
  const state = trackAt(track, at);
  if (!state || !state.flying) return 'not_flying';
  if (!isDay(at, state.position.lat, state.position.lon)) return 'dark';
  if (!covered(state.position)) return 'no_imagery';
  return 'ok';
}

const PROBE_MS = 10_000;

function gridDistance(a: GridPoint, b: GridPoint): number {
  return Math.hypot(b.e - a.e, b.n - a.n);
}

/**
 * Direction of flight at `at` in the grid of the mosaic: radians clockwise from grid north, and
 * the speed in metres per second – from the positions 10 seconds apart. Null while the owl does
 * not move.
 */
export function motionAt(
  track: LiveTrack,
  at: number,
): { readonly heading: number; readonly speed: number } | null {
  const half = PROBE_MS / 2;
  for (const [t0, t1, both] of [
    // v3.3.0: centred on `at` while the owl flies on both sides – exact on the curves of short
    // legs (SPEC 9.4.7), where a probe ahead would point into the turn.
    [at - half, at + half, true],
    [at, at + PROBE_MS, false],
    [at - PROBE_MS, at, false],
  ] as const) {
    const a = trackAt(track, t0);
    const b = trackAt(track, t1);
    if (!a || !b) continue;
    if (both && !(a.flying && b.flying)) continue;
    const ga = toGrid(a.position);
    const gb = toGrid(b.position);
    const distance = gridDistance(ga, gb);
    if (distance < 0.01) continue;
    return {
      heading: Math.atan2(gb.e - ga.e, gb.n - ga.n),
      speed: distance / ((t1 - t0) / 1000),
    };
  }
  return null;
}

/** Where true north points at this place, in the grid (radians clockwise from grid north). */
export function northInGrid(point: Point): number {
  const a = toGrid(point);
  const b = toGrid({ lat: Math.min(89.9, point.lat + 0.01), lon: point.lon });
  return Math.atan2(b.e - a.e, b.n - a.n);
}

/** Eight compass points from a bearing in radians (0 = north, clockwise): 0 = N … 7 = NW. */
export function compassPoint(bearing: number): number {
  const turn = (((bearing / (2 * Math.PI)) % 1) + 1) % 1;
  return Math.round(turn * 8) % 8;
}

/** The angle a little closer to `target`, the short way round, independent of the frame rate. */
export function smoothAngle(current: number, target: number, elapsedMs: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const share = 1 - Math.exp(-Math.max(0, elapsedMs) / LIVE.HEADING_SMOOTH_MS);
  return current + diff * share;
}

/** Radius of the visible circle (metres) for a stage of this size in CSS pixels. */
export function viewRadius(widthCss: number, heightCss: number): number {
  return (Math.hypot(widthCss, heightCss) / 2) * LIVE.METRES_PER_CSS_PX;
}

/** A square piece of the mosaic in its native grid (metres; `px` pixels each way). */
export interface Tile {
  readonly minE: number;
  readonly minN: number;
  readonly size: number;
  readonly px: number;
}

/**
 * The piece to fetch for an owl at `center` flying towards `heading`: four times the visible
 * radius (1 024 to 2 048 pixels of 10 m), shifted ahead so that the visible circle starts just
 * inside its back edge, and aligned to the 10 m grid of the mosaic (no resampling).
 */
export function planTile(center: GridPoint, heading: number, radius: number): Tile {
  const step = LIVE.NATIVE_METRES_PER_PX;
  const wanted = Math.ceil((4 * radius) / step / 64) * 64;
  const px = Math.min(LIVE.TILE_MAX_PX, Math.max(LIVE.TILE_MIN_PX, wanted));
  const size = px * step;
  const ahead = Math.max(0, size / 2 - radius - LIVE.TILE_MARGIN_M);
  const e = center.e + Math.sin(heading) * ahead;
  const n = center.n + Math.cos(heading) * ahead;
  return {
    minE: Math.floor((e - size / 2) / step) * step,
    minN: Math.floor((n - size / 2) / step) * step,
    size,
    px,
  };
}

/** v3.3.0: a rectangle in the grid of the mosaic (metres). */
export interface Area {
  readonly minE: number;
  readonly minN: number;
  readonly maxE: number;
  readonly maxN: number;
}

/**
 * v3.3.0: the ground the 3D view needs from `at` for `horizonMs` – every circle of the view
 * (`radius` wide, `ahead` metres in front of the owl) along the way the flight plan predicts,
 * sampled every 5 seconds with the direction there; `heading` is the (smoothed) direction drawn
 * right now. Curves and the rounds of short legs (SPEC 9.4.7) turn the circle around the owl –
 * the area then holds all of it. Null while there is no position.
 */
export function viewArea(
  track: LiveTrack,
  at: number,
  horizonMs: number,
  ahead: number,
  radius: number,
  heading: number,
): Area | null {
  const now = trackAt(track, at);
  if (!now) return null;
  let minE = Infinity;
  let minN = Infinity;
  let maxE = -Infinity;
  let maxN = -Infinity;
  const add = (point: GridPoint, direction: number): void => {
    const e = point.e + Math.sin(direction) * ahead;
    const n = point.n + Math.cos(direction) * ahead;
    minE = Math.min(minE, e - radius);
    maxE = Math.max(maxE, e + radius);
    minN = Math.min(minN, n - radius);
    maxN = Math.max(maxN, n + radius);
  };
  add(toGrid(now.position), heading);
  const steps = Math.ceil(Math.max(0, horizonMs) / LIVE_3D.AREA_STEP_MS);
  for (let i = 0; i <= steps; i++) {
    const t = at + Math.min(horizonMs, i * LIVE_3D.AREA_STEP_MS);
    const state = trackAt(track, t);
    if (!state) break;
    const motion = motionAt(track, t);
    add(toGrid(state.position), motion ? motion.heading : heading);
  }
  return { minE, minN, maxE, maxN };
}

/** v3.3.0: does the piece hold the whole area? */
export function holdsArea(tile: Tile, area: Area): boolean {
  return (
    area.minE >= tile.minE &&
    area.maxE <= tile.minE + tile.size &&
    area.minN >= tile.minN &&
    area.maxN <= tile.minN + tile.size
  );
}

/**
 * v3.3.0: the piece of the 3D view for an area: square, around the area with a margin and
 * reaching 4 km farther in the direction of flight, at most `maxPx` pixels each way – 10 m per
 * pixel as long as that suffices, otherwise coarser (whole metres, at most 20; a larger area is
 * then cut down around its middle). Corners on the 10 m grid of the mosaic.
 */
export function planArea(area: Area, heading: number, maxPx: number = LIVE.TILE_MAX_PX): Tile {
  const native = LIVE.NATIVE_METRES_PER_PX;
  const margin = LIVE.TILE_MARGIN_M;
  const base = Math.max(area.maxE - area.minE, area.maxN - area.minN) + 2 * margin;
  const wanted = base + LIVE_3D.AREA_ROOM_M;
  const px = Math.max(LIVE.TILE_MIN_PX, Math.min(maxPx, Math.ceil(wanted / native / 64) * 64));
  const step = Math.min(LIVE_3D.MAX_METRES_PER_PX, Math.max(native, Math.ceil(wanted / px)));
  const size = px * step;
  // The spare room lies ahead (in the direction of flight), the area itself in the middle.
  const spare = Math.max(0, (size - base) / 2);
  const e = (area.minE + area.maxE) / 2 + Math.sin(heading) * spare;
  const n = (area.minN + area.maxN) / 2 + Math.cos(heading) * spare;
  return {
    minE: Math.floor((e - size / 2) / native) * native,
    minN: Math.floor((n - size / 2) / native) * native,
    size,
    px,
  };
}

/**
 * GetMap request for a piece (WMS 1.3.0, EPSG:3035 with northing first, JPEG). Without TIME the
 * service answers with its newest mosaic.
 */
export function tileUrl(tile: Tile): string {
  const bbox = [tile.minN, tile.minE, tile.minN + tile.size, tile.minE + tile.size].join(',');
  const query = [
    'SERVICE=WMS',
    'VERSION=1.3.0',
    'REQUEST=GetMap',
    `LAYERS=${LIVE.WMS_LAYER}`,
    'STYLES=',
    `CRS=${LIVE.WMS_CRS}`,
    `BBOX=${bbox}`,
    `WIDTH=${tile.px}`,
    `HEIGHT=${tile.px}`,
    'FORMAT=image/jpeg',
  ].join('&');
  return `${LIVE.WMS_URL}?${query}`;
}

/**
 * How far (metres) the owl can still fly towards `heading` before the visible circle around it
 * leaves the piece; 0 when it already does.
 */
export function roomAhead(tile: Tile, point: GridPoint, heading: number, radius: number): number {
  const minE = tile.minE + radius;
  const maxE = tile.minE + tile.size - radius;
  const minN = tile.minN + radius;
  const maxN = tile.minN + tile.size - radius;
  if (point.e < minE || point.e > maxE || point.n < minN || point.n > maxN) return 0;
  const de = Math.sin(heading);
  const dn = Math.cos(heading);
  let room = Infinity;
  if (de > 1e-9) room = Math.min(room, (maxE - point.e) / de);
  if (de < -1e-9) room = Math.min(room, (minE - point.e) / de);
  if (dn > 1e-9) room = Math.min(room, (maxN - point.n) / dn);
  if (dn < -1e-9) room = Math.min(room, (minN - point.n) / dn);
  return Number.isFinite(room) ? room : 0;
}

/** Time to fetch the next piece: less than two minutes of flight left in this one. */
export function needsNext(room: number, speed: number): boolean {
  return room <= Math.max(speed, 0) * LIVE.PREFETCH_LEAD_SECONDS;
}

/** Waiting time after `failures` failed fetches in a row: 10 s, 20 s, 40 s … at most 5 min. */
export function backoffMs(failures: number): number {
  if (failures <= 0) return 0;
  return Math.min(LIVE.BACKOFF_MAX_MS, LIVE.BACKOFF_BASE_MS * 2 ** Math.min(failures - 1, 20));
}

/**
 * Earliest moment for the next fetch: at least 5 seconds after the last piece was shown, and
 * after failures the growing wait from the last failure.
 */
export function nextFetchAt(
  lastShownAt: number | null,
  failures: number,
  lastFailureAt: number | null,
): number {
  const gap = lastShownAt === null ? 0 : lastShownAt + LIVE.MIN_FETCH_GAP_MS;
  const wait = lastFailureAt === null ? 0 : lastFailureAt + backoffMs(failures);
  return Math.max(gap, wait);
}

/** Where a grid point lies in the piece's picture (pixels from its top-left corner). */
export function tilePixel(tile: Tile, point: GridPoint): { x: number; y: number } {
  const step = tile.size / tile.px;
  return {
    x: (point.e - tile.minE) / step,
    y: (tile.minN + tile.size - point.n) / step,
  };
}

/** Consent (SPEC 8.14): valid for exactly 28 days from the moment it was given. */
export function consentExpiry(grantedAt: number): number {
  return grantedAt + LIVE.CONSENT_DAYS * TIME.DAY;
}

/** A stored consent counts only before it expires (and never for longer than 28 days). */
export function consentValid(expiresAt: number | null, now: number): boolean {
  if (expiresAt === null || !Number.isFinite(expiresAt)) return false;
  return now < expiresAt && expiresAt - now <= LIVE.CONSENT_DAYS * TIME.DAY;
}

// ── Watching time (v3.0.1) ──────────────────────────────────────────────────────────────────

/** The UTC day of a moment (days since 1970) – the watching time starts anew each day. */
export function liveDay(at: number): number {
  return Math.floor(at / TIME.DAY);
}

/** When the next UTC day begins (the watching time is there again). */
export function nextLiveDay(at: number): number {
  return (liveDay(at) + 1) * TIME.DAY;
}

/** The stored watching time of a day: "day:milliseconds". */
export function encodeLiveTime(day: number, usedMs: number): string {
  return `${day}:${Math.round(Math.min(LIVE.DAY_MS, Math.max(0, usedMs)))}`;
}

/**
 * Milliseconds already watched today, read from the stored value. Only a value of today counts;
 * anything else (another day, nothing stored, a value the app cannot have written) is 0 and is
 * overwritten with the next second watched. Strictness would gain nothing – the player can
 * empty the storage of the browser anyway – but could lock someone out after a wrong clock.
 */
export function liveTimeUsed(stored: string | null, now: number): number {
  const match = stored === null ? null : /^(\d{1,9}):(\d{1,9})$/.exec(stored);
  if (!match || Number(match[1]) !== liveDay(now)) return 0;
  return Math.min(LIVE.DAY_MS, Number(match[2]));
}

/** What is left of today's watching time. */
export function liveTimeLeft(usedMs: number): number {
  return Math.max(0, LIVE.DAY_MS - usedMs);
}

/**
 * The time between two checks that counts as watching: never backwards, at most a few seconds
 * (a device that slept with the view open does not use up the day).
 */
export function countedSpan(from: number, to: number): number {
  return Math.min(LIVE.MAX_COUNTED_STEP_MS, Math.max(0, to - from));
}
