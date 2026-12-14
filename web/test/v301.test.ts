/**
 * Version 3.0.1: watching time of the live view (SPEC 8.14) – one opening ends after 5 minutes,
 * an account watches at most 60 minutes per UTC day in this browser; only time the view really
 * runs counts. And the owl wears the colours of its species.
 */
import { describe, expect, it } from 'vitest';
import { LIVE, TIME } from '@posteulen/shared/constants.ts';
import {
  countedSpan,
  encodeLiveTime,
  liveDay,
  liveTimeLeft,
  liveTimeUsed,
  nextLiveDay,
} from '@posteulen/shared/live/live.ts';
import { PLUMAGE, plumageOf } from '@posteulen/shared/live/plumage.ts';
import { SPECIES } from '@posteulen/shared/species.ts';
import { forgetWatchTime, spendWatchTime, watchTimeLeft } from '../src/lib/live/watch-time.ts';
import { flight, NOON, World } from './live-world.ts';

const SECOND = 1000;

describe('the live view ends after 5 minutes and when today’s time is used up', () => {
  it('one opening ends by itself after 5 minutes of watching and fetches nothing more', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const engine = world.engine(flight(NOON));
    engine.start();
    await world.answer();
    await world.run(LIVE.SESSION_MS - 2 * SECOND, 500);
    expect(engine.current.kind).toBe('running');
    await world.run(3 * SECOND, 500);
    expect(engine.current).toEqual({ kind: 'ended', reason: 'session' });
    expect(world.timers.size).toBe(0);
    expect(world.frames.size).toBe(0);
    expect(world.pending).toHaveLength(0);
    // Counted to the second (checks every second).
    expect(world.spent).toBeGreaterThanOrEqual(LIVE.SESSION_MS);
    expect(world.spent).toBeLessThanOrEqual(LIVE.SESSION_MS + LIVE.CHECK_INTERVAL_MS);
    // Over: a new opening needs a new engine.
    engine.start();
    expect(engine.current.kind).toBe('ended');
  });

  it('time in the background does not count', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const engine = world.engine(flight(NOON));
    engine.start();
    await world.answer();
    await world.run(2 * TIME.MINUTE, 500);
    engine.stop();
    world.now += 30 * TIME.MINUTE;
    engine.start();
    await world.answer();
    await world.run(2 * TIME.MINUTE, 500);
    expect(engine.current.kind).toBe('running');
    expect(world.spent).toBeLessThanOrEqual(4 * TIME.MINUTE + 2 * SECOND);
    await world.run(TIME.MINUTE + 2 * SECOND, 500);
    expect(engine.current).toEqual({ kind: 'ended', reason: 'session' });
    engine.destroy();
  });

  it('a device asleep with the view open does not use up the day', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const engine = world.engine(flight(NOON));
    engine.start();
    await world.answer();
    // The clock jumps an hour without a single frame or timer in between.
    world.now += TIME.HOUR;
    await world.run(SECOND, 500);
    expect(world.spent).toBeLessThanOrEqual(LIVE.MAX_COUNTED_STEP_MS + SECOND);
    expect(engine.current.kind).not.toBe('ended');
    engine.destroy();
  });

  it('ends when today’s time runs out, also within the 5 minutes', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    world.dayLeft = 90 * SECOND;
    const engine = world.engine(flight(NOON));
    engine.start();
    await world.answer();
    await world.run(88 * SECOND, 500);
    expect(engine.current.kind).toBe('running');
    await world.run(3 * SECOND, 500);
    expect(engine.current).toEqual({ kind: 'ended', reason: 'today' });
    expect(world.pending).toHaveLength(0);
  });

  it('with nothing left today it ends at once, before any picture is asked for', () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    world.dayLeft = 0;
    const engine = world.engine(flight(NOON));
    engine.start();
    expect(engine.current).toEqual({ kind: 'ended', reason: 'today' });
    expect(engine.requests).toBe(0);
    expect(world.pending).toHaveLength(0);
  });
});

describe('watching time: per account, per UTC day, only in this browser', () => {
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
  const morning = Date.UTC(2026, 11, 14, 8);

  it('60 minutes a day, counted per account, new on the next UTC day', () => {
    const store = new Store();
    expect(watchTimeLeft('anna', morning, store)).toBe(LIVE.DAY_MS);
    spendWatchTime('anna', 5 * TIME.MINUTE, morning, store);
    spendWatchTime('anna', 5 * TIME.MINUTE, morning + TIME.HOUR, store);
    expect(watchTimeLeft('anna', morning + 2 * TIME.HOUR, store)).toBe(50 * TIME.MINUTE);
    expect(watchTimeLeft('ben', morning, store)).toBe(LIVE.DAY_MS);
    spendWatchTime('anna', 2 * TIME.HOUR, morning, store);
    expect(watchTimeLeft('anna', morning, store)).toBe(0);
    // A new UTC day: all there again, and only that day is stored.
    const tomorrow = nextLiveDay(morning);
    expect(watchTimeLeft('anna', tomorrow, store)).toBe(LIVE.DAY_MS);
    spendWatchTime('anna', TIME.MINUTE, tomorrow, store);
    expect(store.data.get('posteulen.live-time.anna')).toBe(`${liveDay(tomorrow)}:60000`);
    forgetWatchTime('anna', store);
    expect(store.data.has('posteulen.live-time.anna')).toBe(false);
  });

  it('values not written by the app count as nothing watched; a refusing browser counts nothing', () => {
    const store = new Store();
    for (const value of ['ja', '1:2:3', `${liveDay(morning) + 3}:100`, '-1:5']) {
      store.setItem('posteulen.live-time.anna', value);
      expect(watchTimeLeft('anna', morning, store)).toBe(LIVE.DAY_MS);
    }
    store.setItem('posteulen.live-time.anna', `${liveDay(morning)}:999999999`);
    expect(watchTimeLeft('anna', morning, store)).toBe(0);
    expect(watchTimeLeft('anna', morning, null)).toBe(LIVE.DAY_MS);
    spendWatchTime('anna', TIME.MINUTE, morning, null);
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
    expect(watchTimeLeft('anna', morning, broken)).toBe(LIVE.DAY_MS);
    expect(() => spendWatchTime('anna', TIME.MINUTE, morning, broken)).not.toThrow();
    expect(() => forgetWatchTime('anna', broken)).not.toThrow();
  });

  it('pure helpers: days, encoding, what is left, what counts', () => {
    expect(nextLiveDay(morning)).toBe(Date.UTC(2026, 11, 15));
    expect(encodeLiveTime(7, -5)).toBe('7:0');
    expect(encodeLiveTime(7, 2 * LIVE.DAY_MS)).toBe(`7:${LIVE.DAY_MS}`);
    expect(liveTimeUsed(null, morning)).toBe(0);
    expect(liveTimeLeft(LIVE.DAY_MS + 1)).toBe(0);
    expect(countedSpan(10_000, 9_000)).toBe(0);
    expect(countedSpan(10_000, 11_000)).toBe(1000);
    expect(countedSpan(0, TIME.HOUR)).toBe(LIVE.MAX_COUNTED_STEP_MS);
  });
});

describe('the owl in the live view wears the colours of its species', () => {
  it('every species has its own colours, unknown ones those of the tawny owl', () => {
    for (const species of SPECIES) {
      const colours = PLUMAGE[species.id];
      expect(colours, species.id).toBeDefined();
      for (const value of Object.values(colours!)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(new Set(Object.values(PLUMAGE).map((colours) => colours.body)).size).toBe(
      Object.keys(PLUMAGE).length,
    );
    expect(plumageOf('waldkauz')).toBe(PLUMAGE['waldkauz']);
    expect(plumageOf('greif')).toBe(PLUMAGE['waldkauz']);
    expect(plumageOf(null)).toBe(PLUMAGE['waldkauz']);
    // White for the snowy owl, fiery for the phoenix.
    expect(plumageOf('schneeeule').body).toBe('#f7f5ef');
    expect(plumageOf('phoenix').body).toBe('#e8641f');
  });
});
