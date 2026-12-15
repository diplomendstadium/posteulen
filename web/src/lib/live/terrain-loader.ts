/**
 * v3.1.0: heights for the 3D live view (SPEC 8.14) – Terrain Tiles (Terrarium PNG) fetched
 * straight from the AWS open data bucket, only after the player agreed to it, only from exactly
 * this address: without cookies (`credentials: 'omit'`), without the address of the page
 * (`no-referrer`), without redirects and without keeping anything in the browser's cache. Decoded
 * tiles stay in a small cache in memory (at most 48, the oldest goes first) while the view is
 * open; closing the view empties it.
 */
import { LIVE_3D } from '@posteulen/shared/constants.ts';
import {
  decodeTerrarium,
  growHeightGrid,
  terrainKeyId,
  terrainTilesFor,
  terrainTileUrl,
  type HeightGrid,
  type TerrainKey,
} from '@posteulen/shared/live/terrain.ts';
import type { Tile } from '@posteulen/shared/live/live.ts';

/** Decoded terrain tiles, the least recently used goes first. */
export class TerrainCache {
  private readonly entries = new Map<string, Float32Array>();
  private readonly max: number;

  constructor(max: number = LIVE_3D.TERRAIN_CACHE_TILES) {
    this.max = Math.max(1, max);
  }

  get(id: string): Float32Array | null {
    const heights = this.entries.get(id);
    if (!heights) return null;
    // Used again: to the end of the line.
    this.entries.delete(id);
    this.entries.set(id, heights);
    return heights;
  }

  set(id: string, heights: Float32Array): void {
    this.entries.delete(id);
    this.entries.set(id, heights);
    while (this.entries.size > this.max) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  get size(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }
}

/** Fetches and decodes one terrain tile (RGBA → heights in metres). */
export async function fetchTerrainTile(
  key: TerrainKey,
  signal: AbortSignal,
): Promise<Float32Array> {
  const url = terrainTileUrl(key);
  if (!url.startsWith(`${LIVE_3D.TERRAIN_URL}/`)) throw new Error('terrain_wrong_host');
  const response = await fetch(url, {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    redirect: 'error',
    signal,
  });
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !/^image\/png\b/.test(type)) throw new Error('terrain_missing');
  const blob = await response.blob();
  if (blob.size === 0 || blob.size > LIVE_3D.TERRAIN_MAX_BYTES) throw new Error('terrain_bad');
  // The colours are numbers here: no colour management, no premultiplied alpha.
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  try {
    const px = LIVE_3D.TERRAIN_TILE_PX;
    if (bitmap.width !== px || bitmap.height !== px) throw new Error('terrain_size');
    const canvas = new OffscreenCanvas(px, px);
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('terrain_canvas');
    g.drawImage(bitmap, 0, 0);
    return decodeTerrarium(g.getImageData(0, 0, px, px).data, px);
  } finally {
    bitmap.close();
  }
}

export interface TerrainLoaderDeps {
  readonly cache: TerrainCache;
  fetchTile(key: TerrainKey, signal: AbortSignal): Promise<Float32Array>;
}

/**
 * The height grid of a picture piece: missing terrain tiles are fetched (at most four at a time),
 * known ones come from the cache. Rejects if a tile cannot be had or the work was aborted.
 */
export async function loadHeights(
  tile: Tile,
  signal: AbortSignal,
  deps: TerrainLoaderDeps,
): Promise<HeightGrid> {
  const keys = terrainTilesFor(tile);
  const missing = keys.filter((key) => deps.cache.get(terrainKeyId(key)) === null);
  // Tiles of this piece, kept here as well: the cache may push out some of them meanwhile.
  const fetched = new Map<string, Float32Array>();
  let next = 0;
  // One tile that cannot be had is enough: the others are not asked for any more.
  let failed = false;
  const worker = async (): Promise<void> => {
    while (next < missing.length && !failed) {
      if (signal.aborted) throw new Error('aborted');
      const key = missing[next++];
      if (!key) break;
      try {
        const heights = await deps.fetchTile(key, signal);
        fetched.set(terrainKeyId(key), heights);
        deps.cache.set(terrainKeyId(key), heights);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(LIVE_3D.TERRAIN_PARALLEL, missing.length) }, () => worker()),
  );
  if (signal.aborted) throw new Error('aborted');
  // In steps, with a pause for the next frame in between.
  const steps = growHeightGrid(
    tile,
    (key) => fetched.get(terrainKeyId(key)) ?? deps.cache.get(terrainKeyId(key)),
  );
  let step = steps.next();
  while (!step.done) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (signal.aborted) throw new Error('aborted');
    step = steps.next();
  }
  const grid = step.value;
  if (!grid) throw new Error('terrain_missing');
  return grid;
}
