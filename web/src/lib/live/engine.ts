/**
 * v3.0: the engine of the live view (SPEC 8.14) – plain TypeScript with everything from outside
 * passed in (clock, frames, timers, fetching, drawing), so that web/test can run it with a fake
 * clock.
 *
 * - Motion is time-based: every frame asks the flight plan where the owl is *now*, so the
 *   picture stays in step with the game at any frame rate (at most 30 frames per second).
 * - Pictures: one piece of the mosaic at a time, ahead of the owl. The next one is fetched only
 *   when less than two minutes of flight are left in the current one, at least 5 seconds after
 *   the current one was shown, never two at once, after failures with growing waits. A new piece
 *   replaces the old one only once it is completely loaded and decoded (double buffering); both
 *   lie in the same grid, so the switch shows no jump.
 * - Every second: does the owl still fly, in daylight, over covered ground? If not, the view
 *   ends at once and no picture is fetched any more.
 * - `stop()` (view closed, app in the background, page hidden) ends frames, timers and any
 *   running fetch; `start()` computes the real position anew and goes on.
 * - v3.0.1: watching time counts only while the engine runs (not in the background, not while
 *   asking for consent, not after the end). One opening ends after 5 minutes, and the view ends
 *   as soon as today's watching time of the account is used up.
 * - v3.1.0: in 3D (`terrain` active) the piece must hold the whole circle of the tilted view
 *   ahead of the owl, and with every piece its heights are loaded. Heights that cannot be had
 *   (`onMissing`) leave the picture in use – the view then goes on in 2D. Switching to 3D later
 *   loads the heights of the current piece only.
 * - v3.3.0: in 3D the piece must hold the whole area the view needs over the next two minutes
 *   along the predicted way (`viewArea`: curves and rounds turn the view around the owl), and
 *   it is as large as the stage, the ground and the device need (`planArea`). Picture and
 *   heights are kept apart: heights take over as soon as they are there – the terrain is then
 *   drawn in the style of the map wherever no picture lies (also while pictures fail; the
 *   heights then come alone, as they are needed) – and a picture as soon as it is there (the
 *   very first only together with the first heights, so nothing is drawn flat before the 3D).
 */
import { LIVE } from '@posteulen/shared/constants.ts';
import type { Point } from '@posteulen/shared/game/geo.ts';
import { toGrid, type GridPoint } from '@posteulen/shared/live/laea.ts';
import type { HeightGrid } from '@posteulen/shared/live/terrain.ts';
import {
  countedSpan,
  holdsArea,
  liveStatus,
  motionAt,
  needsNext,
  nextFetchAt,
  northInGrid,
  planArea,
  planTile,
  roomAhead,
  smoothAngle,
  tileUrl,
  trackAt,
  viewArea,
  type Area,
  type LiveStatus,
  type LiveTrack,
  type Tile,
} from '@posteulen/shared/live/live.ts';

/** A decoded picture (ImageBitmap in the browser). */
export interface Picture {
  readonly width: number;
  readonly height: number;
  close(): void;
}

export interface Frame {
  readonly picture: Picture | null;
  readonly tile: Tile | null;
  readonly position: GridPoint;
  /** Direction of flight (radians clockwise from grid north), smoothed. */
  readonly heading: number;
  /** Where true north is, in the grid. */
  readonly north: number;
  /**
   * v3.1.0: heights (3D only, null while there are none). v3.3.0: they may belong to another
   * piece than the picture (`heights.tile`); the picture lies where both are.
   */
  readonly heights: HeightGrid | null;
  /** v3.1.0: the moment of this frame and the time since the last one (ms). */
  readonly at: number;
  readonly elapsed: number;
  /** v3.1.0: ground speed in metres per second (the camera looks ahead by it). */
  readonly speed: number;
}

/** v3.1.0: the terrain of the 3D view – asked anew every time, so the view can switch. */
export interface TerrainSource {
  /** Is the 3D view shown right now? */
  active(): boolean;
  /** Heights of a piece; rejects if they cannot be had. */
  load(tile: Tile, signal: AbortSignal): Promise<HeightGrid>;
  /** The circle of the view: its centre so far ahead of the owl, so wide (metres). */
  ahead(): number;
  radius(): number;
  /** v3.3.0: the largest piece for this device right now (pixels each way). */
  maxPx?(): number;
  /** No heights for this piece: the view goes on in 2D. */
  onMissing(): void;
}

/**
 * Why the view ended: the owl no longer flies, darkness, no pictures there – or (v3.0.1) the
 * 5 minutes of this opening are over (`session`) or today's watching time is used up (`today`).
 */
export type EndReason = Exclude<LiveStatus, 'ok'> | 'session' | 'today';

/** `slow`: pictures do not arrive (failures) – a friendly notice, the owl flies on. */
export type EngineState =
  | { readonly kind: 'loading'; readonly slow: boolean }
  | { readonly kind: 'running'; readonly slow: boolean }
  | { readonly kind: 'ended'; readonly reason: EndReason };

export interface EngineDeps {
  now(): number;
  requestFrame(callback: () => void): number;
  cancelFrame(id: number): void;
  setTimer(callback: () => void, ms: number): number;
  clearTimer(id: number): void;
  fetchPicture(url: string, signal: AbortSignal): Promise<Picture>;
  draw(frame: Frame): void;
  onState(state: EngineState): void;
  /** Speed and direction for the heading line (km/h, radians from true north). */
  onMotion?(speedKmh: number, bearing: number): void;
  covered(point: Point): boolean;
  /** Radius of the visible circle in metres (stage size). */
  radius(): number;
  /** v3.0.1: watching time left today (ms) for this account in this browser. */
  timeLeft(): number;
  /** v3.0.1: so much more was watched (ms). */
  spend(ms: number): void;
  /** v3.1.0: the terrain of the 3D view (missing: 2D only). */
  terrain?: TerrainSource;
}

/** Does the piece hold the whole visible circle around this point? */
function covers(tile: Tile, point: GridPoint, radius: number): boolean {
  return (
    point.e - radius >= tile.minE &&
    point.e + radius <= tile.minE + tile.size &&
    point.n - radius >= tile.minN &&
    point.n + radius <= tile.minN + tile.size
  );
}

export class LiveEngine {
  private running = false;
  private ended = false;
  private frameId: number | null = null;
  private checkId: number | null = null;
  private lastFrameAt = -Infinity;
  private picture: Picture | null = null;
  private tile: Tile | null = null;
  /** v3.1.0: heights of the current piece (3D). */
  private heights: HeightGrid | null = null;
  /** v3.1.0: the piece whose heights could not be had (no new try for it). */
  private heightsMissing: Tile | null = null;
  private terrainController: AbortController | null = null;
  /** v3.3.0: the heights on their way (the very first picture waits for them). */
  private heightsPending: Promise<void> | null = null;
  private controller: AbortController | null = null;
  private timeoutId: number | null = null;
  private lastShownAt: number | null = null;
  private failures = 0;
  private lastFailureAt: number | null = null;
  private heading: number | null = null;
  private targetHeading = 0;
  private speed = 0;
  private state: EngineState = { kind: 'loading', slow: false };
  /** Since when the running time has not been counted yet (null while stopped). */
  private countedUntil: number | null = null;
  /** Watching time of this opening. */
  private watched = 0;
  /** How many pictures were asked for (tests, and the data used). */
  requests = 0;
  /** v3.1.0: how many height grids were asked for. */
  heightRequests = 0;

  private readonly track: LiveTrack;
  private readonly deps: EngineDeps;

  constructor(track: LiveTrack, deps: EngineDeps) {
    this.track = track;
    this.deps = deps;
  }

  /** Begins or continues (also after the page was hidden): position computed anew. */
  start(): void {
    if (this.ended || this.running) return;
    this.running = true;
    this.countedUntil = this.deps.now();
    this.lastFrameAt = -Infinity;
    this.heading = null;
    // Back after a pause: if the owl has left the old picture meanwhile, it is of no use (in 3D
    // it still lies where it reaches, the rest is drawn like the map until the next one).
    const where = this.position(this.deps.now());
    if (this.tile && where && !this.in3d()) {
      if (!covers(this.tile, where.grid, this.deps.radius())) {
        this.picture?.close();
        this.picture = null;
        this.tile = null;
        this.lastShownAt = null;
        this.setState({ kind: 'loading', slow: false });
      }
    }
    if (!this.check()) return;
    this.frame();
  }

  /** Pauses: no frames, no timers, no fetching (the current picture stays for later). */
  stop(): void {
    if (this.running) this.count(this.deps.now());
    this.countedUntil = null;
    this.running = false;
    if (this.frameId !== null) this.deps.cancelFrame(this.frameId);
    if (this.checkId !== null) this.deps.clearTimer(this.checkId);
    this.frameId = null;
    this.checkId = null;
    if (this.timeoutId !== null) this.deps.clearTimer(this.timeoutId);
    this.timeoutId = null;
    this.controller?.abort();
    this.controller = null;
    this.terrainController?.abort();
    this.terrainController = null;
    this.heightsPending = null;
  }

  /** Closed: everything stops and the pictures are released. */
  destroy(): void {
    this.stop();
    this.ended = true;
    this.picture?.close();
    this.picture = null;
    this.tile = null;
    this.heights = null;
  }

  /**
   * v3.1.0: the view switched between 2D and 3D – look at once whether a piece or heights are
   * needed (a larger circle in 3D) and draw the next frame without waiting.
   */
  refresh(): void {
    if (!this.running) return;
    this.lastFrameAt = -Infinity;
    this.maybeFetch(this.deps.now());
  }

  /** v3.1.0: is the view in 3D right now? */
  private in3d(): boolean {
    return this.deps.terrain?.active() === true;
  }

  /** v3.3.0: the area the 3D view needs over the next two minutes. */
  private area(now: number, heading: number): Area | null {
    const terrain = this.deps.terrain;
    if (!terrain) return null;
    return viewArea(
      this.track,
      now,
      LIVE.PREFETCH_LEAD_SECONDS * 1000,
      terrain.ahead(),
      terrain.radius(),
      heading,
    );
  }

  /** v3.3.0: something to draw – a picture, or in 3D heights (drawn like the map). */
  private showing(): boolean {
    return this.picture !== null || (this.in3d() && this.heights !== null);
  }

  get current(): EngineState {
    return this.state;
  }

  private setState(state: EngineState): void {
    const before = this.state;
    this.state = state;
    const same =
      before.kind === state.kind &&
      (state.kind === 'ended' || ('slow' in before && before.slow === state.slow));
    if (!same) this.deps.onState(state);
  }

  /** Adds the time since the last count to this opening and to today's watching time. */
  private count(now: number): void {
    if (this.countedUntil === null) return;
    const span = countedSpan(this.countedUntil, now);
    this.countedUntil = now;
    if (span <= 0) return;
    this.watched += span;
    this.deps.spend(span);
  }

  private end(reason: EndReason): void {
    this.stop();
    this.ended = true;
    this.setState({ kind: 'ended', reason });
  }

  /** The check every second; false when the view ended. */
  private check(): boolean {
    if (!this.running) return false;
    const now = this.deps.now();
    this.count(now);
    if (this.deps.timeLeft() <= 0) {
      this.end('today');
      return false;
    }
    if (this.watched >= LIVE.SESSION_MS) {
      this.end('session');
      return false;
    }
    const status = liveStatus(this.track, now, (point) => this.deps.covered(point));
    if (status !== 'ok') {
      this.end(status);
      return false;
    }
    const motion = motionAt(this.track, now);
    if (motion) {
      this.targetHeading = motion.heading;
      this.speed = motion.speed;
      if (this.heading === null) this.heading = motion.heading;
      const where = trackAt(this.track, now)?.position;
      if (where && this.deps.onMotion) {
        this.deps.onMotion(motion.speed * 3.6, motion.heading - northInGrid(where));
      }
    }
    this.maybeFetch(now);
    this.checkId = this.deps.setTimer(() => {
      this.checkId = null;
      this.check();
    }, LIVE.CHECK_INTERVAL_MS);
    return true;
  }

  private position(now: number): { point: Point; grid: GridPoint } | null {
    const state = trackAt(this.track, now);
    return state ? { point: state.position, grid: toGrid(state.position) } : null;
  }

  private maybeFetch(now: number): void {
    if (!this.running) return;
    const where = this.position(now);
    if (!where) return;
    if (this.in3d()) {
      this.maybeFetch3d(now);
      return;
    }
    if (this.controller) return;
    const radius = this.deps.radius();
    const needed =
      !this.tile ||
      needsNext(roomAhead(this.tile, where.grid, this.targetHeading, radius), this.speed);
    if (!needed) return;
    if (now < nextFetchAt(this.lastShownAt, this.failures, this.lastFailureAt)) return;
    void this.fetch(planTile(where.grid, this.heading ?? this.targetHeading, radius), false);
  }

  /**
   * v3.3.0: in 3D, picture and heights each as they are needed: a new piece when the picture
   * no longer holds the area of the next two minutes (with its heights, if those do not hold it
   * either); the heights of the piece in use after switching to 3D; the heights alone while
   * pictures do not come.
   */
  private maybeFetch3d(now: number): void {
    const heading = this.heading ?? this.targetHeading;
    const area = this.area(now, heading);
    if (!area) return;
    const heightsHold = this.heights !== null && holdsArea(this.heights.tile, area);
    const heightsFree = this.terrainController === null;
    if (this.controller) return;
    const pictureHolds = this.tile !== null && holdsArea(this.tile, area);
    if (pictureHolds) {
      // Switched to 3D: the heights of the piece in use (no new picture).
      if (this.tile && !heightsHold && heightsFree && this.heightsMissing !== this.tile)
        void this.fetchHeights(this.tile);
      return;
    }
    const plan = planArea(area, heading, this.deps.terrain?.maxPx?.() ?? LIVE.TILE_MAX_PX);
    if (now >= nextFetchAt(this.lastShownAt, this.failures, this.lastFailureAt)) {
      void this.fetch(plan, !heightsHold && heightsFree);
      return;
    }
    // Waiting for the next try at a picture: the ground must not run out meanwhile.
    if (!heightsHold && heightsFree && this.heightsMissing === null) void this.fetchHeights(plan);
  }

  /** v3.1.0: heights of a piece; null (and the view goes on in 2D) if there are none. */
  private async loadHeights(tile: Tile, signal: AbortSignal): Promise<HeightGrid | null> {
    const terrain = this.deps.terrain;
    if (!terrain) return null;
    this.heightRequests += 1;
    try {
      return await terrain.load(tile, signal);
    } catch {
      return null;
    }
  }

  /** v3.3.0: heights take over as soon as they are there (drawn like the map without picture). */
  private fetchHeights(tile: Tile): Promise<void> {
    const controller = new AbortController();
    this.terrainController = controller;
    const done = (async () => {
      const heights = await this.loadHeights(tile, controller.signal);
      if (this.terrainController !== controller) return;
      this.terrainController = null;
      this.heightsPending = null;
      if (!this.running) return;
      if (!heights) {
        this.missing(tile);
        return;
      }
      this.heights = heights;
      this.heightsMissing = null;
      if (this.in3d() && this.state.kind === 'loading')
        this.setState({ kind: 'running', slow: this.failures > 0 });
    })();
    this.heightsPending = done;
    return done;
  }

  private missing(tile: Tile): void {
    this.heightsMissing = tile;
    this.deps.terrain?.onMissing();
  }

  private async fetch(tile: Tile, withHeights: boolean): Promise<void> {
    const controller = new AbortController();
    this.controller = controller;
    this.requests += 1;
    const timeout = this.deps.setTimer(() => controller.abort(), LIVE.FETCH_TIMEOUT_MS);
    this.timeoutId = timeout;
    // v3.1.0: in 3D the heights of the piece come along (from their own service, at once).
    if (withHeights) void this.fetchHeights(tile);
    try {
      const picture = await this.deps.fetchPicture(tileUrl(tile), controller.signal);
      // v3.3.0: the very first picture in 3D waits for its heights – no flat picture first.
      if (this.in3d() && this.heights === null && this.heightsPending) await this.heightsPending;
      if (this.controller !== controller || !this.running) {
        picture.close();
        return;
      }
      // Double buffering: the new picture takes over only now, completely decoded.
      this.picture?.close();
      this.picture = picture;
      this.tile = tile;
      this.failures = 0;
      this.lastFailureAt = null;
      this.lastShownAt = this.deps.now();
      this.setState({ kind: 'running', slow: false });
    } catch {
      if (this.controller !== controller || !this.running) return;
      this.failures += 1;
      this.lastFailureAt = this.deps.now();
      // The old picture stays in use as long as it lasts. A friendly notice at once while there
      // is nothing to draw yet (v3.3.0: or only the terrain like the map), otherwise from the
      // second failure in a row.
      if (!this.showing()) this.setState({ kind: 'loading', slow: true });
      else if (this.picture === null || this.failures >= 2)
        this.setState({ kind: 'running', slow: true });
    } finally {
      if (this.timeoutId === timeout) {
        this.deps.clearTimer(timeout);
        this.timeoutId = null;
      }
      if (this.controller === controller) this.controller = null;
    }
  }

  private frame(): void {
    if (!this.running) return;
    this.frameId = this.deps.requestFrame(() => {
      this.frameId = null;
      this.render();
      this.frame();
    });
  }

  private render(): void {
    const now = this.deps.now();
    if (now - this.lastFrameAt < 1000 / LIVE.MAX_FPS - 1) return;
    const elapsed = Number.isFinite(this.lastFrameAt) ? now - this.lastFrameAt : 0;
    this.lastFrameAt = now;
    const where = this.position(now);
    if (!where) return;
    this.heading =
      this.heading === null
        ? this.targetHeading
        : smoothAngle(this.heading, this.targetHeading, elapsed);
    this.deps.draw({
      picture: this.picture,
      tile: this.tile,
      position: where.grid,
      heading: this.heading,
      north: northInGrid(where.point),
      heights: this.in3d() ? this.heights : null,
      at: now,
      elapsed,
      speed: this.speed,
    });
  }
}
