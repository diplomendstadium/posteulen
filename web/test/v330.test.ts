/**
 * Version 3.3.0: the engine of the 3D live view (SPEC 8.14) – heights without pictures are drawn
 * like the map, pictures that fail never let the ground run out, the piece follows the predicted
 * way (also around the rounds of short legs) and the size the device can take.
 */
import { describe, expect, it } from 'vitest';
import { LIVE, LIVE_3D, TIME } from '@posteulen/shared/constants.ts';
import type { Segment } from '@posteulen/shared/game/flight.ts';
import type { HeightGrid } from '@posteulen/shared/live/terrain.ts';
import { holdsArea, viewArea, type LiveTrack, type Tile } from '@posteulen/shared/live/live.ts';
import { toGrid } from '@posteulen/shared/live/laea.ts';
import { simulate } from '@posteulen/shared/game/flight.ts';
import type { TerrainSource } from '../src/lib/live/engine.ts';
import { BERLIN, flight, NOON, World } from './live-world.ts';

function terrain(maxPx: number = LIVE.TILE_MAX_PX, ahead = 3000, radius = 6400) {
  const calls: {
    tile: Tile;
    resolve: (grid: HeightGrid) => void;
    reject: (error: Error) => void;
  }[] = [];
  const state = { missing: 0 };
  const source: TerrainSource = {
    active: () => true,
    load: (tile, signal) =>
      new Promise<HeightGrid>((resolve, reject) => {
        calls.push({ tile, resolve, reject });
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
    ahead: () => ahead,
    radius: () => radius,
    maxPx: () => maxPx,
    onMissing: () => {
      state.missing += 1;
    },
  };
  const grid = (tile: Tile): HeightGrid => ({
    tile,
    size: 2,
    heights: new Float32Array([10, 20, 30, 40]),
    min: 10,
    max: 40,
  });
  const flush = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };
  return { calls, state, source, grid, flush, ahead, radius };
}

describe('the 3D view without pictures: the terrain like the map (v3.3.0)', () => {
  it('heights first: drawn at once, the picture follows', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain();
    const engine = world.engine(flight(NOON), t.source);
    engine.start();
    t.calls[0]!.resolve(t.grid(t.calls[0]!.tile));
    await t.flush();
    await world.run(200, 100);
    expect(engine.current).toEqual({ kind: 'running', slow: false });
    const frame = world.drawn.at(-1)!;
    expect(frame.picture).toBeNull();
    expect(frame.heights?.tile).toBe(t.calls[0]!.tile);
    await world.answer();
    await world.run(100, 100);
    expect(world.drawn.at(-1)?.picture).not.toBeNull();
    expect(world.drawn.at(-1)?.tile).toBe(t.calls[0]!.tile);
    engine.destroy();
  });

  it('pictures that do not come: a calm note, the heights alone as the owl needs them', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain();
    // A fast owl (100 km/h): it needs new ground every minute or so.
    const track = flight(NOON, 100);
    const engine = world.engine(track, t.source);
    engine.start();
    let alone = 0;
    // Almost the five minutes of one opening: every picture fails, every height grid comes.
    for (let second = 0; second < 290; second++) {
      while (world.pending.length > 0) await world.answer(false);
      for (const call of t.calls.splice(0)) call.resolve(t.grid(call.tile));
      await t.flush();
      const requests = engine.requests;
      await world.run(1000, 250);
      if (t.calls.length > 0 && engine.requests === requests) alone += 1;
      const frame = world.drawn.at(-1);
      if (second < 2 || !frame) continue;
      // Always ground under the whole view – never an edge.
      expect(frame.heights).not.toBeNull();
      const area = viewArea(track, world.now, 0, t.ahead, t.radius, frame.heading)!;
      expect(holdsArea(frame.heights!.tile, area)).toBe(true);
      expect(frame.picture).toBeNull();
    }
    expect(engine.current).toEqual({ kind: 'running', slow: true });
    // Heights were fetched on their own while the pictures were waiting for their next try.
    expect(alone).toBeGreaterThan(0);
    // Pictures: no more than the waiting times allow (10 s, 20 s, 40 s, 80 s, 160 s).
    expect(engine.requests).toBeLessThanOrEqual(6);
    expect(t.state.missing).toBe(0);
    engine.destroy();
  });
});

describe('the piece of the 3D view (v3.3.0)', () => {
  it('holds the next two minutes along the way, with room ahead', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain();
    const track = flight(NOON);
    const engine = world.engine(track, t.source);
    engine.start();
    const piece = t.calls[0]!.tile;
    const area = viewArea(track, world.now, 120_000, t.ahead, t.radius, 0)!;
    // The heading of the first frame is not smoothed yet: the piece holds the area either way.
    const wide = { ...area, minN: area.minN - t.ahead, maxN: area.maxN + t.ahead };
    expect(piece.minE).toBeLessThanOrEqual(wide.minE + t.ahead);
    expect(piece.size).toBe(piece.px * 10);
    expect(piece.px).toBeLessThanOrEqual(LIVE.TILE_MAX_PX);
    expect(world.pending[0]?.url).toContain(`WIDTH=${piece.px}`);
    engine.destroy();
  });

  it('a strong device fetches larger pieces; the size of the pixels follows the area', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain(LIVE_3D.TILE_MAX_PX_STRONG, 9000, 14_000);
    const engine = world.engine(flight(NOON), t.source);
    engine.start();
    const piece = t.calls[0]!.tile;
    expect(piece.px).toBeGreaterThan(LIVE.TILE_MAX_PX);
    expect(piece.px).toBeLessThanOrEqual(LIVE_3D.TILE_MAX_PX_STRONG);
    expect(piece.size / piece.px).toBeLessThanOrEqual(LIVE_3D.MAX_METRES_PER_PX);
    engine.destroy();
  });

  it('on the round of a short leg the piece holds the view turned all around', async () => {
    const start = NOON + 10 * TIME.MINUTE;
    const plan = simulate(
      { speedKmh: 25, maxEnergy: 1000, mode: 'adult', recoveryPerHour: 100, minLegMinutes: 5 },
      { at: start - TIME.MINUTE, position: BERLIN, energy: 1000 },
      [{ index: 0, point: BERLIN }],
      { isLand: () => true, isDay: () => true },
    );
    const track: LiveTrack = { segments: plan.segments as Segment[] };
    const world = new World(start);
    const t = terrain();
    const engine = world.engine(track, t.source);
    engine.start();
    t.calls[0]!.resolve(t.grid(t.calls[0]!.tile));
    await world.answer();
    await t.flush();
    // Two minutes of the round: the view swings around the owl, the ground never runs out.
    for (let second = 0; second < 120; second++) {
      while (world.pending.length > 0) await world.answer();
      for (const call of t.calls.splice(1)) call.resolve(t.grid(call.tile));
      await t.flush();
      await world.run(1000, 250);
      const frame = world.drawn.at(-1)!;
      const owl = toGrid(BERLIN);
      expect(Math.hypot(frame.position.e - owl.e, frame.position.n - owl.n)).toBeLessThan(600);
      const area = viewArea(track, world.now, 0, t.ahead, t.radius, frame.heading)!;
      expect(holdsArea(frame.heights!.tile, area)).toBe(true);
      expect(holdsArea(frame.tile!, area)).toBe(true);
    }
    // One piece suffices for the whole round.
    expect(engine.requests).toBe(1);
    engine.destroy();
  });
});
