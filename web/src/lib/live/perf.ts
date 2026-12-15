/**
 * v3.1.0: how the 3D live view keeps up on slow devices (SPEC 8.14) – plain TypeScript, the
 * clock passed in. It counts the frames that were really drawn: if fewer than 20 per second
 * arrive over three seconds, the detail goes down one level (coarser terrain, fewer pixels,
 * shorter sight); at the lowest level, below 12 per second for six seconds, the view goes back to
 * 2D. A new picture piece or a return to the page gives a short grace (uploading takes a moment).
 */
import { LIVE_3D } from '@posteulen/shared/constants.ts';

export type PerfVerdict = 'ok' | 'lower' | 'fallback';

export const LOWEST_LEVEL = 2;

export class PerfGovernor {
  level = 0;
  private windowStart: number | null = null;
  private frames = 0;
  private slowSince: number | null = null;
  private graceUntil = -Infinity;

  /** No verdict before `until` (new piece, back from the background). */
  grace(until: number): void {
    this.graceUntil = Math.max(this.graceUntil, until);
    this.windowStart = null;
    this.frames = 0;
    this.slowSince = null;
  }

  /** A frame was drawn at `now`. */
  frame(now: number): PerfVerdict {
    if (now < this.graceUntil) return 'ok';
    if (this.windowStart === null) {
      this.windowStart = now;
      this.frames = 0;
      return 'ok';
    }
    this.frames += 1;
    const span = now - this.windowStart;
    if (span < LIVE_3D.PERF_WINDOW_MS) return 'ok';
    const fps = (this.frames * 1000) / span;
    this.windowStart = now;
    this.frames = 0;
    if (this.level < LOWEST_LEVEL) {
      if (fps >= LIVE_3D.SLOW_FPS) return 'ok';
      this.level += 1;
      return 'lower';
    }
    if (fps >= LIVE_3D.TOO_SLOW_FPS) {
      this.slowSince = null;
      return 'ok';
    }
    this.slowSince ??= now - span;
    return now - this.slowSince >= LIVE_3D.TOO_SLOW_MS ? 'fallback' : 'ok';
  }
}
