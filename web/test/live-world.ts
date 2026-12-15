/**
 * The tiny world the live view's engine runs in for tests (SPEC 8.14): a fake clock, timers,
 * frames and a picture service that answers on command; v3.0.1 also today's watching time.
 */
import { LIVE, TIME } from '@posteulen/shared/constants.ts';
import type { Segment } from '@posteulen/shared/game/flight.ts';
import { distanceKm } from '@posteulen/shared/game/geo.ts';
import type { LiveTrack } from '@posteulen/shared/live/live.ts';
import {
  LiveEngine,
  type EngineState,
  type Frame,
  type Picture,
  type TerrainSource,
} from '../src/lib/live/engine.ts';

export const HAMBURG = { lat: 53.55, lon: 10.0 };
export const BERLIN = { lat: 52.52, lon: 13.4 };
export const NOON = Date.UTC(2026, 5, 21, 10, 0);

export function flight(t0: number, kmh = 25): LiveTrack {
  const t1 = t0 + (distanceKm(HAMBURG, BERLIN) / kmh) * TIME.HOUR;
  const segments: Segment[] = [
    { kind: 'fly', t0, t1, from: HAMBURG, to: BERLIN, e0: 400, e1: 100 },
    { kind: 'sleep', t0: t1, t1: t1 + TIME.HOUR, at: BERLIN, e0: 100, e1: 140 },
  ];
  return { segments };
}

/** A tiny world: a clock, timers, frames and a picture service that answers on command. */
export class World {
  now: number;
  timers = new Map<number, { at: number; callback: () => void }>();
  frames = new Map<number, () => void>();
  nextId = 1;
  pending: {
    url: string;
    signal: AbortSignal;
    resolve: (p: Picture) => void;
    reject: (e: Error) => void;
  }[] = [];
  drawn: Frame[] = [];
  states: EngineState[] = [];
  closed = 0;
  covered = true;
  /** v3.0.1: watching time left today, and all that was counted. */
  dayLeft: number = LIVE.DAY_MS;
  spent = 0;

  constructor(now: number) {
    this.now = now;
  }

  /** v3.1.0: `terrain` makes it a 3D view. */
  engine(track: LiveTrack, terrain?: TerrainSource): LiveEngine {
    return new LiveEngine(track, {
      ...(terrain ? { terrain } : {}),
      now: () => this.now,
      requestFrame: (callback) => {
        const id = this.nextId++;
        this.frames.set(id, callback);
        return id;
      },
      cancelFrame: (id) => this.frames.delete(id),
      setTimer: (callback, ms) => {
        const id = this.nextId++;
        this.timers.set(id, { at: this.now + ms, callback });
        return id;
      },
      clearTimer: (id) => this.timers.delete(id),
      fetchPicture: (url, signal) =>
        new Promise<Picture>((resolve, reject) => {
          this.pending.push({ url, signal, resolve, reject });
          signal.addEventListener('abort', () => {
            this.pending = this.pending.filter((request) => request.signal !== signal);
            reject(new Error('aborted'));
          });
        }),
      draw: (frame) => this.drawn.push(frame),
      onState: (state) => this.states.push(state),
      covered: () => this.covered,
      radius: () => 1860,
      timeLeft: () => Math.max(0, this.dayLeft),
      spend: (ms) => {
        this.dayLeft -= ms;
        this.spent += ms;
      },
    });
  }

  picture(): Picture {
    return { width: 1024, height: 1024, close: () => (this.closed += 1) };
  }

  /** Lets time pass in steps of `frameMs`, running frames and timers on the way. */
  async run(ms: number, frameMs = 1000 / 60): Promise<void> {
    const end = this.now + ms;
    while (this.now < end) {
      this.now = Math.min(end, this.now + frameMs);
      for (const [id, timer] of [...this.timers]) {
        if (timer.at <= this.now) {
          this.timers.delete(id);
          timer.callback();
        }
      }
      const frames = [...this.frames];
      this.frames.clear();
      for (const [, callback] of frames) callback();
      await Promise.resolve();
    }
  }

  async answer(ok = true): Promise<void> {
    const request = this.pending.shift();
    if (!request) throw new Error('nothing asked');
    if (ok) request.resolve(this.picture());
    else request.reject(new Error('down'));
    for (let i = 0; i < 5; i++) await Promise.resolve();
  }
}
