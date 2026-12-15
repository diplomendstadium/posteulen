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
 *   ahead of the owl, and with every piece its heights are loaded; picture and heights take over
 *   together. Heights that cannot be had (`onMissing`) leave the picture in use – the view then
 *   goes on in 2D. Switching to 3D later loads the heights of the current piece only.
 */
import { LIVE } from '@posteulen/shared/constants.ts';
import type { Point } from '@posteulen/shared/game/geo.ts';
import { toGrid, type GridPoint } from '@posteulen/shared/live/laea.ts';
import type { HeightGrid } from '@posteulen/shared/live/terrain.ts';
import {
  countedSpan,
  liveStatus,
  motionAt,
  needsNext,
  nextFetchAt,
  northInGrid,
  planTile,
  roomAhead,
  smoothAngle,
  tileUrl,
  trackAt,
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
  /** v3.1.0: heights of the piece (3D only, null while there are none). */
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
    // Back after a pause: if the owl has left the old picture meanwhile, it is of no use.
    const where = this.position(this.deps.now());
    if (this.tile && where) {
      const circle = this.circle(where.grid, this.heading ?? this.targetHeading);
      if (!covers(this.tile, circle.centre, circle.radius)) {
        this.picture?.close();
        this.picture = null;
        this.tile = null;
        this.heights = null;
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

  /** The circle the piece must hold: around the owl in 2D, ahead of it in 3D. */
  private circle(point: GridPoint, heading: number): { centre: GridPoint; radius: number } {
    const terrain = this.deps.terrain;
    if (!terrain?.active()) return { centre: point, radius: this.deps.radius() };
    const ahead = terrain.ahead();
    return {
      centre: { e: point.e + Math.sin(heading) * ahead, n: point.n + Math.cos(heading) * ahead },
      radius: terrain.radius(),
    };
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
    if (!this.running || this.controller) return;
    const where = this.position(now);
    if (!where) return;
    const heading = this.heading ?? this.targetHeading;
    const circle = this.circle(where.grid, heading);
    const target = this.circle(where.grid, this.targetHeading);
    const needed =
      !this.tile ||
      needsNext(roomAhead(this.tile, target.centre, this.targetHeading, target.radius), this.speed);
    if (!needed) {
      // v3.1.0: switched to 3D – the heights of the piece in use.
      if (this.tile && this.wantsHeights(this.tile)) void this.fetchHeights(this.tile);
      return;
    }
    if (now < nextFetchAt(this.lastShownAt, this.failures, this.lastFailureAt)) return;
    void this.fetch(planTile(circle.centre, heading, circle.radius));
  }

  /** 3D is shown, and the heights of this piece are neither there, on their way nor missing. */
  private wantsHeights(tile: Tile | null): boolean {
    return (
      tile !== null &&
      this.deps.terrain?.active() === true &&
      this.heights?.tile !== tile &&
      this.heightsMissing !== tile &&
      this.terrainController === null
    );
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

  private async fetchHeights(tile: Tile): Promise<void> {
    const controller = new AbortController();
    this.terrainController = controller;
    const heights = await this.loadHeights(tile, controller.signal);
    if (this.terrainController !== controller) return;
    this.terrainController = null;
    if (!this.running || this.tile !== tile) return;
    if (heights) this.heights = heights;
    else this.missing(tile);
  }

  private missing(tile: Tile): void {
    this.heightsMissing = tile;
    this.deps.terrain?.onMissing();
  }

  private async fetch(tile: Tile): Promise<void> {
    const controller = new AbortController();
    this.controller = controller;
    this.requests += 1;
    const timeout = this.deps.setTimer(() => controller.abort(), LIVE.FETCH_TIMEOUT_MS);
    this.timeoutId = timeout;
    // v3.1.0: in 3D the heights of the piece come along (from their own service, at once).
    const heightsOf = this.deps.terrain?.active()
      ? this.loadHeights(tile, controller.signal)
      : null;
    try {
      const picture = await this.deps.fetchPicture(tileUrl(tile), controller.signal);
      const heights = heightsOf ? await heightsOf : null;
      if (this.controller !== controller || !this.running) {
        picture.close();
        return;
      }
      // Double buffering: the new picture takes over only now, completely decoded – in 3D
      // together with its heights.
      this.picture?.close();
      this.picture = picture;
      this.tile = tile;
      this.heights = heights;
      this.terrainController?.abort();
      this.terrainController = null;
      if (heightsOf && !heights) this.missing(tile);
      this.failures = 0;
      this.lastFailureAt = null;
      this.lastShownAt = this.deps.now();
      this.setState({ kind: 'running', slow: false });
    } catch {
      if (this.controller !== controller || !this.running) return;
      this.failures += 1;
      this.lastFailureAt = this.deps.now();
      // The old picture stays in use as long as it lasts. A friendly notice at once while there
      // is no picture yet, otherwise from the second failure in a row.
      if (this.picture === null) this.setState({ kind: 'loading', slow: true });
      else if (this.failures >= 2) this.setState({ kind: 'running', slow: true });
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
      heights: this.heights?.tile === this.tile ? this.heights : null,
      at: now,
      elapsed,
      speed: this.speed,
    });
  }
}
