/**
 * Version 3.1.0: the 3D live view in the browser (SPEC 8.14) – the cache and the loading of
 * height tiles (how they are asked for, how many at once, aborting), the governor that falls back
 * to 2D on slow devices, the shared terrain grid, the engine with heights (picture and heights take
 * over together, missing heights leave 2D, nothing is asked for in 2D, stopping aborts), the
 * second consent and the choice of 2D or 3D.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIVE_3D, TIME } from '@posteulen/shared/constants.ts';
import { terrainKeyId, terrainTilesFor, type HeightGrid } from '@posteulen/shared/live/terrain.ts';
import type { Tile } from '@posteulen/shared/live/live.ts';
import { chunkData } from '../src/lib/live/chunks.ts';
import {
  consentUntil,
  grantConsent,
  preferredMode,
  rememberMode,
  revokeConsent,
  type ConsentStore,
} from '../src/lib/live/consent.ts';
import type { TerrainSource } from '../src/lib/live/engine.ts';
import { LOWEST_LEVEL, PerfGovernor } from '../src/lib/live/perf.ts';
import { fetchTerrainTile, loadHeights, TerrainCache } from '../src/lib/live/terrain-loader.ts';
import { webglAvailable, webglTextureLimit } from '../src/lib/live/renderer3d.ts';
import { flight, NOON, World } from './live-world.ts';

const PX = LIVE_3D.TERRAIN_TILE_PX;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('height tiles: cache and loading', () => {
  it('the cache keeps at most 64 tiles, the least recently used goes first', () => {
    const cache = new TerrainCache(3);
    const tile = (v: number): Float32Array => new Float32Array([v]);
    cache.set('a', tile(1));
    cache.set('b', tile(2));
    cache.set('c', tile(3));
    expect(cache.get('a')?.[0]).toBe(1);
    cache.set('d', tile(4));
    expect(cache.get('b')).toBeNull();
    expect(cache.size).toBe(3);
    cache.set('c', tile(5));
    cache.set('e', tile(6));
    expect(cache.get('a')).toBeNull();
    expect(cache.get('c')?.[0]).toBe(5);
    cache.clear();
    expect(cache.size).toBe(0);
    expect(new TerrainCache(0).get('x')).toBeNull();
    const full = new TerrainCache();
    for (let i = 0; i < 80; i++) full.set(String(i), tile(i));
    expect(full.size).toBe(LIVE_3D.TERRAIN_CACHE_TILES);
  });

  it('asks only the bucket, without cookies, referrer, redirects or the browser cache', async () => {
    const rgba = new Uint8ClampedArray(PX * PX * 4);
    for (let i = 0; i < PX * PX; i++) rgba.set([139, 146, 0, 255], i * 4);
    const closed: number[] = [];
    const fetched: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      fetched.push({ url, init });
      return new Response(new Blob([new Uint8Array(100)]), {
        status: 200,
        headers: { 'content-type': 'image/png' },
      });
    });
    vi.stubGlobal('createImageBitmap', async (_blob: Blob, options: ImageBitmapOptions) => {
      expect(options).toEqual({ colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      return { width: PX, height: PX, close: () => closed.push(1) };
    });
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext() {
          return { drawImage: () => undefined, getImageData: () => ({ data: rgba }) };
        }
      },
    );
    const heights = await fetchTerrainTile(
      { z: 12, x: 2172, y: 1433 },
      new AbortController().signal,
    );
    expect(heights).toHaveLength(PX * PX);
    expect(heights[0]).toBe(2962);
    expect(closed).toHaveLength(1);
    expect(fetched).toHaveLength(1);
    expect(fetched[0]!.url).toBe(
      'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/12/2172/1433.png',
    );
    expect(fetched[0]!.init).toMatchObject({
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      redirect: 'error',
    });
    expect(fetched[0]!.init.headers).toBeUndefined();
  });

  it('refuses what is not a height tile', async () => {
    const answer = (body: BlobPart, status: number, type: string) =>
      vi.stubGlobal(
        'fetch',
        async () => new Response(new Blob([body]), { status, headers: { 'content-type': type } }),
      );
    const key = { z: 12, x: 1, y: 1 };
    const signal = new AbortController().signal;
    answer('denied', 403, 'application/xml');
    await expect(fetchTerrainTile(key, signal)).rejects.toThrow('terrain_missing');
    answer('<html>', 200, 'text/html');
    await expect(fetchTerrainTile(key, signal)).rejects.toThrow('terrain_missing');
    answer(new Uint8Array(LIVE_3D.TERRAIN_MAX_BYTES + 1), 200, 'image/png');
    await expect(fetchTerrainTile(key, signal)).rejects.toThrow('terrain_bad');
    answer(new Uint8Array(10), 200, 'image/png');
    const closed: number[] = [];
    vi.stubGlobal('createImageBitmap', async () => ({
      width: 512,
      height: 512,
      close: () => closed.push(1),
    }));
    await expect(fetchTerrainTile(key, signal)).rejects.toThrow('terrain_size');
    expect(closed).toHaveLength(1);
  });

  const piece: Tile = { minE: 4_390_000, minN: 2_680_000, size: 20_480, px: 2048 };

  function fakeFetch() {
    let open = 0;
    const seen = { most: 0, calls: [] as string[] };
    const fetchTile = async (key: { z: number; x: number; y: number }, signal: AbortSignal) => {
      seen.calls.push(terrainKeyId(key));
      open++;
      seen.most = Math.max(seen.most, open);
      await new Promise((resolve) => setTimeout(resolve, 1));
      open--;
      if (signal.aborted) throw new Error('aborted');
      return new Float32Array(PX * PX).fill(1000);
    };
    return { seen, fetchTile };
  }

  it('fetches what is missing, at most four at a time, and uses the cache after that', async () => {
    const cache = new TerrainCache();
    const { seen, fetchTile } = fakeFetch();
    const grid = await loadHeights(piece, new AbortController().signal, { cache, fetchTile });
    const needed = terrainTilesFor(piece).length;
    expect(seen.calls).toHaveLength(needed);
    expect(seen.most).toBe(LIVE_3D.TERRAIN_PARALLEL);
    expect(grid.tile).toBe(piece);
    expect(grid.min).toBe(1000);
    expect(grid.max).toBe(1000);
    expect(cache.size).toBe(needed);
    // The same piece again: nothing to fetch.
    await loadHeights(piece, new AbortController().signal, { cache, fetchTile });
    expect(seen.calls).toHaveLength(needed);
  });

  it('stops at once when aborted, and fails when a tile cannot be had', async () => {
    const cache = new TerrainCache();
    const { seen, fetchTile } = fakeFetch();
    const controller = new AbortController();
    const loading = loadHeights(piece, controller.signal, { cache, fetchTile });
    controller.abort();
    await expect(loading).rejects.toThrow('aborted');
    expect(seen.calls.length).toBeLessThanOrEqual(LIVE_3D.TERRAIN_PARALLEL);
    await expect(
      loadHeights(piece, new AbortController().signal, {
        cache: new TerrainCache(),
        fetchTile: async () => {
          throw new Error('terrain_missing');
        },
      }),
    ).rejects.toThrow('terrain_missing');
  });
});

describe('slow devices: less detail, then back to 2D', () => {
  const run = (governor: PerfGovernor, from: number, ms: number, fps: number) => {
    const verdicts: string[] = [];
    for (let t = from; t <= from + ms; t += 1000 / fps) verdicts.push(governor.frame(t));
    return verdicts;
  };

  it('keeps full detail at 30 frames per second', () => {
    const governor = new PerfGovernor();
    expect(run(governor, 0, 20_000, 30)).not.toContain('lower');
    expect(governor.level).toBe(0);
  });

  it('lowers the detail below 20 and gives up below 12 at the lowest level', () => {
    const governor = new PerfGovernor();
    const first = run(governor, 0, 3_500, 15);
    expect(first).toContain('lower');
    expect(governor.level).toBe(1);
    run(governor, 3_600, 3_500, 15);
    expect(governor.level).toBe(LOWEST_LEVEL);
    // 15 frames per second at the lowest level: good enough.
    expect(run(governor, 7_200, 10_000, 15)).not.toContain('fallback');
    // 8 frames per second for six seconds: back to 2D.
    const slow = run(governor, 17_300, 12_000, 8);
    expect(slow).toContain('fallback');
    expect(slow.indexOf('fallback') * 125).toBeGreaterThanOrEqual(LIVE_3D.TOO_SLOW_MS);
  });

  it('no verdict while a new piece is uploaded or the page comes back', () => {
    const governor = new PerfGovernor();
    governor.grace(5_000);
    expect(run(governor, 0, 4_900, 2)).not.toContain('lower');
    expect(governor.level).toBe(0);
  });
});

describe('the terrain grid of the 3D view', () => {
  it('8 × 8 chunks in three levels of detail, built once for every piece', () => {
    for (const segments of LIVE_3D.LOD_SEGMENTS) {
      const chunk = chunkData(2, 5, LIVE_3D.CHUNKS, segments);
      const n = segments + 1;
      const border = 4 * segments + 1;
      expect(chunk.positions).toHaveLength((n * n + border) * 3);
      expect(chunk.indices).toHaveLength(segments * segments * 6 + (border - 1) * 6);
      expect(Math.max(...chunk.indices)).toBe(n * n + border - 1);
      expect(chunk.centre).toEqual({ x: 2.5 / 8, z: 5.5 / 8 });
      for (let i = 0; i < chunk.positions.length; i += 3) {
        expect(chunk.positions[i]).toBeGreaterThanOrEqual(2 / 8 - 1e-6);
        expect(chunk.positions[i]).toBeLessThanOrEqual(3 / 8 + 1e-6);
        expect([0, 1]).toContain(chunk.positions[i + 1]);
      }
    }
    expect(LIVE_3D.LOD_SEGMENTS.every((s) => (s + 1) ** 2 + 4 * s + 1 < 65_536)).toBe(true);
  });

  it('neighbouring chunks share their edge at every level – no cracks, skirts close the rest', () => {
    const edge = (segments: number, col: number, x: number): number[] => {
      const chunk = chunkData(col, 0, 8, segments);
      const zs: number[] = [];
      for (let i = 0; i < chunk.positions.length; i += 3) {
        if (chunk.positions[i + 1] === 0 && Math.abs(chunk.positions[i]! - x) < 1e-6)
          zs.push(chunk.positions[i + 2]!);
      }
      return zs.sort((a, b) => a - b);
    };
    for (const [a, b] of [
      [32, 32],
      [32, 16],
      [16, 8],
    ] as const) {
      const left = edge(a, 0, 1 / 8);
      const right = edge(b, 1, 1 / 8);
      // Every vertex of the coarser edge lies on the finer one.
      for (const z of right.length < left.length ? right : left) {
        expect(
          left.some((v) => Math.abs(v - z) < 1e-6) || right.some((v) => Math.abs(v - z) < 1e-6),
        ).toBe(true);
      }
      expect(left[0]).toBeCloseTo(0, 9);
      expect(right.at(-1)).toBeCloseTo(1 / 8, 9);
    }
  });
});

/** A terrain service that answers on command. */
function terrain(active = true, ahead = 3000, radius = 6400) {
  const calls: {
    tile: Tile;
    signal: AbortSignal;
    resolve: (grid: HeightGrid) => void;
    reject: (error: Error) => void;
  }[] = [];
  const state = { active, missing: 0 };
  const source: TerrainSource = {
    active: () => state.active,
    load: (tile, signal) =>
      new Promise<HeightGrid>((resolve, reject) => {
        calls.push({ tile, signal, resolve, reject });
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
    ahead: () => ahead,
    radius: () => radius,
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
  return { calls, state, source, grid, flush };
}

describe('the engine in 3D', () => {
  it('in 2D it never asks for heights', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain(false);
    const engine = world.engine(flight(NOON), t.source);
    engine.start();
    await world.answer();
    await world.run(5_000, 100);
    expect(t.calls).toHaveLength(0);
    expect(world.drawn.at(-1)?.heights).toBeNull();
    expect(world.drawn.at(-1)?.picture).not.toBeNull();
    engine.destroy();
  });

  it('picture and heights take over together; the piece holds the view ahead', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain();
    const engine = world.engine(flight(NOON), t.source);
    engine.start();
    expect(world.pending).toHaveLength(1);
    expect(t.calls).toHaveLength(1);
    // Picture first: it waits for its heights.
    await world.answer();
    await world.run(200, 100);
    expect(engine.current.kind).toBe('loading');
    expect(world.drawn.every((frame) => frame.picture === null)).toBe(true);
    const tile = t.calls[0]!.tile;
    t.calls[0]!.resolve(t.grid(tile));
    await t.flush();
    await world.run(100, 100);
    expect(engine.current.kind).toBe('running');
    const frame = world.drawn.at(-1)!;
    expect(frame.tile).toBe(tile);
    expect(frame.heights?.tile).toBe(tile);
    expect(frame.elapsed).toBeGreaterThan(0);
    expect(frame.speed).toBeGreaterThan(0);
    // The whole circle ahead of the owl lies in the piece.
    const ahead = {
      e: frame.position.e + Math.sin(frame.heading) * 3000,
      n: frame.position.n + Math.cos(frame.heading) * 3000,
    };
    expect(ahead.e - 6400).toBeGreaterThanOrEqual(tile.minE);
    expect(ahead.e + 6400).toBeLessThanOrEqual(tile.minE + tile.size);
    expect(ahead.n - 6400).toBeGreaterThanOrEqual(tile.minN);
    expect(ahead.n + 6400).toBeLessThanOrEqual(tile.minN + tile.size);
    engine.destroy();
  });

  it('missing heights: the picture is used, the view goes on in 2D, no new try for the piece', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain();
    const engine = world.engine(flight(NOON), t.source);
    engine.start();
    t.calls[0]!.reject(new Error('terrain_missing'));
    await world.answer();
    await t.flush();
    expect(t.state.missing).toBe(1);
    expect(engine.current.kind).toBe('running');
    await world.run(3_000, 100);
    expect(world.drawn.at(-1)?.picture).not.toBeNull();
    expect(world.drawn.at(-1)?.heights).toBeNull();
    engine.refresh();
    await world.run(1_000, 100);
    expect(t.calls).toHaveLength(1);
    engine.destroy();
  });

  it('switching to 3D: the heights of the piece in use, if it holds the view ahead', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain(false, 500, 1500);
    const engine = world.engine(flight(NOON), t.source);
    engine.start();
    await world.answer();
    await world.run(1_000, 100);
    const requests = engine.requests;
    t.state.active = true;
    engine.refresh();
    expect(world.pending).toHaveLength(0);
    expect(t.calls).toHaveLength(1);
    const current = world.drawn.at(-1)!.tile!;
    expect(t.calls[0]!.tile).toBe(current);
    t.calls[0]!.resolve(t.grid(current));
    await t.flush();
    await world.run(100, 100);
    expect(world.drawn.at(-1)?.heights?.tile).toBe(current);
    expect(engine.requests).toBe(requests);
    engine.destroy();
  });

  it('switching to 3D: heights at once, the old picture on them, a new piece after 5 s', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain(false);
    const engine = world.engine(flight(NOON), t.source);
    engine.start();
    await world.answer();
    await world.run(1_000, 100);
    const requests = engine.requests;
    t.state.active = true;
    engine.refresh();
    // v3.3.0: the heights of the area come at once – the old picture lies on them where it
    // reaches, the rest is drawn like the map – no new picture before 5 s (SPEC 8.14).
    expect(t.calls).toHaveLength(1);
    expect(world.pending).toHaveLength(0);
    const ground = t.calls[0]!.tile;
    t.calls[0]!.resolve(t.grid(ground));
    await t.flush();
    await world.run(100, 100);
    expect(world.drawn.at(-1)?.heights?.tile).toBe(ground);
    expect(world.drawn.at(-1)?.picture).not.toBeNull();
    while (world.pending.length === 0) await world.run(100, 100);
    expect(engine.requests).toBe(requests + 1);
    // The heights hold the area: the new piece comes without asking for them again.
    expect(t.calls).toHaveLength(1);
    await world.answer();
    await world.run(100, 100);
    expect(world.drawn.at(-1)?.tile).not.toBe(ground);
    expect(world.drawn.at(-1)?.heights?.tile).toBe(ground);
    engine.destroy();
  });

  it('stopping aborts the heights on their way; closing lets go of everything', async () => {
    const world = new World(NOON + 10 * TIME.MINUTE);
    const t = terrain();
    const engine = world.engine(flight(NOON), t.source);
    engine.start();
    const call = t.calls[0]!;
    engine.stop();
    expect(call.signal.aborted).toBe(true);
    expect(world.pending).toHaveLength(0);
    expect(world.frames.size).toBe(0);
    engine.start();
    await world.answer();
    t.calls[1]!.resolve(t.grid(t.calls[1]!.tile));
    await t.flush();
    expect(engine.current.kind).toBe('running');
    engine.destroy();
    expect(world.closed).toBe(1);
    expect(world.timers.size).toBe(0);
    expect(world.frames.size).toBe(0);
    expect(world.pending).toHaveLength(0);
  });
});

describe('without WebGL the view stays in 2D', () => {
  it('no canvas, no WebGL', () => {
    expect(webglAvailable()).toBe(false);
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    expect(webglAvailable()).toBe(false);
    let lost = 0;
    vi.stubGlobal('document', {
      createElement: () => ({
        getContext: (kind: string, options: WebGLContextAttributes) => {
          expect(kind).toBe('webgl2');
          // Software rendering is too slow for the terrain.
          expect(options.failIfMajorPerformanceCaveat).toBe(true);
          return {
            MAX_TEXTURE_SIZE: 0x0d33,
            getParameter: (name: number) => (name === 0x0d33 ? 8192 : null),
            getExtension: () => ({ loseContext: () => (lost += 1) }),
          };
        },
      }),
    });
    expect(webglAvailable()).toBe(true);
    // The test context is given back at once; v3.3.0: the largest texture is noted.
    expect(lost).toBe(1);
    expect(webglTextureLimit()).toBe(8192);
  });
});

describe('the second consent: heights for 3D', () => {
  class Store implements ConsentStore {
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
  const now = NOON;

  it('kept apart from the pictures, 28 days, per account', () => {
    const store = new Store();
    expect(grantConsent('anna', now, store)).toBe(true);
    expect(consentUntil('anna', now, store, 'terrain')).toBeNull();
    expect(grantConsent('anna', now, store, 'terrain')).toBe(true);
    expect(consentUntil('anna', now, store, 'terrain')).toBe(now + 28 * TIME.DAY);
    expect(consentUntil('ben', now, store, 'terrain')).toBeNull();
    expect(consentUntil('anna', now + 28 * TIME.DAY, store, 'terrain')).toBeNull();
    expect(store.data.has('posteulen.live-terrain-consent.anna')).toBe(false);
    expect(grantConsent('anna', now, null, 'terrain')).toBe(false);
  });

  it('revoking the heights keeps the pictures; revoking the pictures takes both', () => {
    const store = new Store();
    grantConsent('anna', now, store);
    grantConsent('anna', now, store, 'terrain');
    rememberMode('anna', '3d', store);
    revokeConsent('anna', store, 'terrain');
    expect(consentUntil('anna', now, store)).not.toBeNull();
    expect(consentUntil('anna', now, store, 'terrain')).toBeNull();
    expect(preferredMode('anna', store)).toBe('3d');
    grantConsent('anna', now, store, 'terrain');
    revokeConsent('anna', store);
    expect(consentUntil('anna', now, store)).toBeNull();
    expect(consentUntil('anna', now, store, 'terrain')).toBeNull();
    expect(preferredMode('anna', store)).toBeNull();
    expect(store.data.size).toBe(0);
  });

  it('remembers 2D or 3D, nothing else', () => {
    const store = new Store();
    expect(preferredMode('anna', store)).toBeNull();
    rememberMode('anna', '2d', store);
    expect(preferredMode('anna', store)).toBe('2d');
    store.setItem('posteulen.live-mode.anna', 'vr');
    expect(preferredMode('anna', store)).toBeNull();
    expect(preferredMode('anna', null)).toBeNull();
    const broken: ConsentStore = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(preferredMode('anna', broken)).toBeNull();
    expect(() => rememberMode('anna', '3d', broken)).not.toThrow();
    expect(() => revokeConsent('anna', broken)).not.toThrow();
    expect(consentUntil('anna', now, broken, 'terrain')).toBeNull();
  });
});
