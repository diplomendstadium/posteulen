/**
 * Version 3.0.0: the live view in the browser (SPEC 8.14) – the engine with a fake clock, fake
 * frames and a fake picture service, and the consent of exactly 28 days per account.
 */
import { describe, expect, it } from 'vitest';
import { LIVE, TIME } from '@posteulen/shared/constants.ts';
import type { Segment } from '@posteulen/shared/game/flight.ts';
import { distanceKm } from '@posteulen/shared/game/geo.ts';
import { toGrid } from '@posteulen/shared/live/laea.ts';
import { tilePixel, type LiveTrack } from '@posteulen/shared/live/live.ts';
import { consentUntil, grantConsent, revokeConsent } from '../src/lib/live/consent.ts';
import { LiveEngine, type EngineState, type Frame, type Picture } from '../src/lib/live/engine.ts';

const HAMBURG = { lat: 53.55, lon: 10.0 };
const BERLIN = { lat: 52.52, lon: 13.4 };
const NOON = Date.UTC(2026, 5, 21, 10, 0);

function flight(t0: number, kmh = 25): LiveTrack {
  const t1 = t0 + (distanceKm(HAMBURG, BERLIN) / kmh) * TIME.HOUR;
  const segments: Segment[] = [
    { kind: 'fly', t0, t1, from: HAMBURG, to: BERLIN, e0: 400, e1: 100 },
    { kind: 'sleep', t0: t1, t1: t1 + TIME.HOUR, at: BERLIN, e0: 100, e1: 140 },
  ];
  return { segments };
}

/** A tiny world: a clock, timers, frames and a picture service that answers on command. */
class World {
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

  constructor(now: number) {
    this.now = now;
  }

  engine(track: LiveTrack): LiveEngine {
    return new LiveEngine(track, {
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

describe('the engine of the live view', () => {
  it('asks for one picture at once and shows it only when it is complete', async () => {
    const world = new World(NOON + TIME.HOUR);
    const engine = world.engine(flight(NOON));
    engine.start();
    expect(world.pending).toHaveLength(1);
    expect(world.pending[0]!.url).toMatch(/^https:\/\/sgx\.geodatenzentrum\.de\/wms_sen2europe\?/);
    await world.run(500);
    expect(world.drawn.at(-1)?.picture).toBeNull();
    await world.answer();
    expect(engine.current).toEqual({ kind: 'running', slow: false });
    await world.run(100);
    expect(world.drawn.at(-1)?.picture).not.toBeNull();
    engine.destroy();
    expect(world.closed).toBe(1);
  });

  it('moves at the real speed, the same at 60 or 20 frames per second', async () => {
    const positions: number[] = [];
    for (const frameMs of [1000 / 60, 1000 / 20]) {
      const world = new World(NOON + TIME.HOUR);
      const engine = world.engine(flight(NOON));
      engine.start();
      await world.answer();
      await world.run(10_000, frameMs);
      const last = world.drawn.at(-1)!;
      const first = toGrid({ lat: 0, lon: 0 });
      void first;
      positions.push(last.position.e, last.position.n);
      // Not more often than 30 frames per second.
      expect(world.drawn.length).toBeLessThanOrEqual((10_000 / 1000) * LIVE.MAX_FPS + 2);
      engine.destroy();
    }
    expect(Math.abs(positions[0]! - positions[2]!)).toBeLessThan(0.2);
    expect(Math.abs(positions[1]! - positions[3]!)).toBeLessThan(0.2);
  });

  it('the landscape moves smoothly: no jumps from frame to frame, also across a new picture', async () => {
    const world = new World(NOON + TIME.HOUR);
    // A fast owl (90 km/h), so a new piece is needed within a few minutes.
    const engine = world.engine(flight(NOON, 90));
    engine.start();
    await world.answer();
    let switches = 0;
    let previous: { x: number; y: number; px: number } | null = null;
    let worst = 0;
    for (let step = 0; step < 10 * 60 * 10; step++) {
      await world.run(100, 100);
      if (world.pending.length > 0) {
        expect(world.pending).toHaveLength(1);
        await world.answer();
        switches += 1;
      }
      const frame = world.drawn.at(-1)!;
      const at = tilePixel(frame.tile!, frame.position);
      // Where the owl is in the landscape, in metres from a fixed point: must change steadily.
      const metres = {
        x: frame.tile!.minE + at.x * 10,
        y: frame.tile!.minN + (frame.tile!.px - at.y) * 10,
        px: 0,
      };
      if (previous)
        worst = Math.max(worst, Math.hypot(metres.x - previous.x, metres.y - previous.y));
      previous = metres;
      // The visible circle always lies inside the picture.
      expect(at.x * 10).toBeGreaterThanOrEqual(1860);
      expect((frame.tile!.px - at.x) * 10).toBeGreaterThanOrEqual(1860);
    }
    expect(switches).toBeGreaterThan(1);
    // 90 km/h = 2.5 m per 100 ms – never more than that between two frames.
    expect(worst).toBeLessThan(2.6);
    engine.destroy();
  });

  it('never two requests at once, at least 5 seconds apart, waiting longer after failures', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const engine = world.engine(flight(NOON, 400));
    engine.start();
    expect(world.pending).toHaveLength(1);
    await world.run(30_000);
    expect(world.pending).toHaveLength(1);
    await world.answer(false);
    expect(engine.current).toEqual({ kind: 'loading', slow: true });
    await world.run(9_000);
    expect(world.pending).toHaveLength(0);
    await world.run(2_000);
    expect(world.pending).toHaveLength(1);
    await world.answer(false);
    await world.run(19_000);
    expect(world.pending).toHaveLength(0);
    await world.run(2_000);
    expect(world.pending).toHaveLength(1);
    await world.answer();
    expect(engine.current.kind).toBe('running');
    // A very fast owl needs the next piece at once – but not before 5 seconds have passed.
    const shownAt = world.now;
    while (world.pending.length === 0) await world.run(100, 100);
    expect(world.now - shownAt).toBeGreaterThanOrEqual(LIVE.MIN_FETCH_GAP_MS);
    // A request that hangs is given up after 45 seconds.
    const hanging = world.pending[0]!;
    await world.run(LIVE.FETCH_TIMEOUT_MS + 1000, 500);
    expect(hanging.signal.aborted).toBe(true);
    engine.destroy();
    expect(engine.requests).toBeLessThan(10);
  });

  it('keeps the old picture while the new ones fail, with a friendly notice', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const engine = world.engine(flight(NOON, 400));
    engine.start();
    await world.answer();
    while (world.pending.length === 0) await world.run(200, 200);
    await world.answer(false);
    expect(engine.current).toEqual({ kind: 'running', slow: false });
    while (world.pending.length === 0) await world.run(200, 200);
    await world.answer(false);
    expect(engine.current).toEqual({ kind: 'running', slow: true });
    await world.run(100);
    expect(world.drawn.at(-1)?.picture).not.toBeNull();
    engine.destroy();
  });

  it('ends at once when it gets dark, and fetches nothing more', async () => {
    const evening = Date.UTC(2026, 5, 21, 19, 30);
    const world = new World(evening);
    const engine = world.engine(flight(evening - TIME.HOUR));
    engine.start();
    await world.answer();
    await world.run(3 * TIME.HOUR, 1000);
    expect(engine.current).toEqual({ kind: 'ended', reason: 'dark' });
    expect(world.states.at(-1)).toEqual({ kind: 'ended', reason: 'dark' });
    expect(world.timers.size).toBe(0);
    expect(world.frames.size).toBe(0);
    expect(world.pending).toHaveLength(0);
  });

  it('ends when the owl lands or leaves the mosaic', async () => {
    const world = new World(NOON + TIME.HOUR);
    const track = flight(NOON);
    const engine = world.engine(track);
    engine.start();
    await world.answer();
    world.covered = false;
    await world.run(1500);
    expect(engine.current).toEqual({ kind: 'ended', reason: 'no_imagery' });
    engine.start();
    expect(world.pending).toHaveLength(0);

    const late = new World(NOON - TIME.HOUR);
    const waiting = late.engine(track);
    waiting.start();
    expect(waiting.current).toEqual({ kind: 'ended', reason: 'not_flying' });
    expect(late.pending).toHaveLength(0);
  });

  it('pauses completely in the background and goes on from the real position', async () => {
    const world = new World(NOON + TIME.HOUR);
    const engine = world.engine(flight(NOON));
    engine.start();
    const first = world.pending[0]!;
    engine.stop();
    expect(first.signal.aborted).toBe(true);
    expect(world.timers.size).toBe(0);
    expect(world.frames.size).toBe(0);
    world.pending.length = 0;
    world.now += 20 * TIME.MINUTE;
    engine.start();
    expect(world.pending).toHaveLength(1);
    await world.answer();
    await world.run(100);
    const frame = world.drawn.at(-1)!;
    const expected = toGrid(
      (await import('@posteulen/shared/live/live.ts')).trackAt(flight(NOON), world.now)!.position,
    );
    expect(Math.hypot(frame.position.e - expected.e, frame.position.n - expected.n)).toBeLessThan(
      1,
    );
    engine.destroy();
  });

  it('after a long pause the old picture is dropped when the owl has left it', async () => {
    const world = new World(NOON + TIME.HOUR);
    const engine = world.engine(flight(NOON));
    engine.start();
    await world.answer();
    engine.stop();
    world.now += 2 * TIME.HOUR;
    engine.start();
    expect(world.closed).toBe(1);
    expect(engine.current).toEqual({ kind: 'loading', slow: false });
    expect(world.pending).toHaveLength(1);
    engine.destroy();
  });
});

describe('consent: per account, in this browser, exactly 28 days', () => {
  class Store {
    data = new Map<string, string>();
    getItem(key: string) {
      return this.data.get(key) ?? null;
    }
    setItem(key: string, value: string) {
      this.data.set(key, value);
    }
    removeItem(key: string) {
      this.data.delete(key);
    }
  }

  it('holds 28 days, then asks again; separately per account; revocable', () => {
    const store = new Store();
    const now = Date.UTC(2026, 11, 12, 8);
    expect(consentUntil('anna', now, store)).toBeNull();
    expect(grantConsent('anna', now, store)).toBe(true);
    expect(consentUntil('anna', now, store)).toBe(now + 28 * TIME.DAY);
    expect(consentUntil('ben', now, store)).toBeNull();
    expect(consentUntil('anna', now + 28 * TIME.DAY - 1, store)).not.toBeNull();
    expect(consentUntil('anna', now + 28 * TIME.DAY, store)).toBeNull();
    // Run out: gone from the storage, too.
    expect(store.data.size).toBe(0);
    grantConsent('anna', now, store);
    revokeConsent('anna', store);
    expect(consentUntil('anna', now, store)).toBeNull();
  });

  it('values not written by the app count as no consent', () => {
    const store = new Store();
    const now = Date.UTC(2026, 11, 12, 8);
    for (const value of ['ja', '1e20', String(now + 400 * TIME.DAY), '-5']) {
      store.setItem('posteulen.live-consent.anna', value);
      expect(consentUntil('anna', now, store)).toBeNull();
    }
    expect(consentUntil('anna', now, null)).toBeNull();
    expect(grantConsent('anna', now, null)).toBe(false);
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(consentUntil('anna', now, broken)).toBeNull();
    expect(grantConsent('anna', now, broken)).toBe(false);
    expect(() => revokeConsent('anna', broken)).not.toThrow();
  });
});
