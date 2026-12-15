/**
 * v3.1.0: the terrain of the 3D live view (SPEC 8.14) – pure functions, nothing here talks to a
 * server. Heights come as Terrain Tiles in the Terrarium format (PNG, 256 × 256 pixels, Web
 * Mercator EPSG:3857, height = R × 256 + G + B / 256 − 32768 metres); the satellite pictures lie
 * in the grid of the mosaic (LAEA Europe, EPSG:3035). For every picture piece a square height
 * grid in the picture's own grid is computed: every sample is turned back into longitude and
 * latitude (`fromGrid`), from there into the Web Mercator pixel of the terrain and read with
 * bilinear interpolation – across the edges of terrain tiles, so that neighbouring pieces fit
 * seamlessly.
 */
import { LIVE_3D } from '../constants.ts';
import type { Point } from '../game/geo.ts';
import { fromGrid } from './laea.ts';
import type { Tile } from './live.ts';

/** Height in metres of one Terrarium pixel. */
export function terrariumHeight(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}

/** All heights of a decoded Terrarium tile (RGBA, row by row from the top). */
export function decodeTerrarium(rgba: ArrayLike<number>, px: number = LIVE_3D.TERRAIN_TILE_PX) {
  const heights = new Float32Array(px * px);
  if (rgba.length < px * px * 4) throw new Error('terrain_size');
  for (let i = 0; i < px * px; i++) {
    heights[i] = terrariumHeight(rgba[i * 4] ?? 0, rgba[i * 4 + 1] ?? 0, rgba[i * 4 + 2] ?? 0);
  }
  return heights;
}

/** A terrain tile of the Web Mercator pyramid. */
export interface TerrainKey {
  readonly z: number;
  readonly x: number;
  readonly y: number;
}

export function terrainKeyId(key: TerrainKey): string {
  return `${key.z}/${key.x}/${key.y}`;
}

export function terrainTileUrl(key: TerrainKey): string {
  return `${LIVE_3D.TERRAIN_URL}/${key.z}/${key.x}/${key.y}.png`;
}

const MAX_LAT = 85.05112878;

/** Position → global Web Mercator pixel (256 per tile) at zoom `z`. */
export function mercatorPixel(point: Point, z: number): { x: number; y: number } {
  const world = LIVE_3D.TERRAIN_TILE_PX * 2 ** z;
  const lat = (Math.max(-MAX_LAT, Math.min(MAX_LAT, point.lat)) * Math.PI) / 180;
  return {
    x: ((point.lon + 180) / 360) * world,
    y: ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * world,
  };
}

/** Samples per side of the height grid of a piece: one every 40 m, at most 512. */
export function heightGridSize(tile: Tile): number {
  return Math.max(
    2,
    Math.min(LIVE_3D.HEIGHT_GRID_MAX, Math.round(tile.size / LIVE_3D.HEIGHT_SAMPLE_M) + 1),
  );
}

/** Grid position of sample (col, row) of a piece – row 0 is the northern edge. */
export function samplePoint(tile: Tile, size: number, col: number, row: number) {
  const step = tile.size / (size - 1);
  return { e: tile.minE + col * step, n: tile.minN + tile.size - row * step };
}

/**
 * Exact positions on a coarse lattice (17 × 17), as Web Mercator pixels of zoom `z`; everything
 * between is interpolated (both projections are smooth: well below a hundredth of a pixel).
 */
const LATTICE = 17;

function lattice(tile: Tile, z: number): Float64Array {
  const out = new Float64Array(LATTICE * LATTICE * 2);
  for (let row = 0; row < LATTICE; row++) {
    for (let col = 0; col < LATTICE; col++) {
      const pixel = mercatorPixel(fromGrid(samplePoint(tile, LATTICE, col, row)), z);
      out[(row * LATTICE + col) * 2] = pixel.x;
      out[(row * LATTICE + col) * 2 + 1] = pixel.y;
    }
  }
  return out;
}

/** The terrain tiles a piece needs (its outline in Web Mercator, one pixel to spare). */
export function terrainTilesFor(tile: Tile, z: number = LIVE_3D.TERRAIN_ZOOM): TerrainKey[] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    for (const [col, row] of [
      [i, 0],
      [i, steps],
      [0, i],
      [steps, i],
    ] as const) {
      const pixel = mercatorPixel(fromGrid(samplePoint(tile, steps + 1, col, row)), z);
      minX = Math.min(minX, pixel.x);
      maxX = Math.max(maxX, pixel.x);
      minY = Math.min(minY, pixel.y);
      maxY = Math.max(maxY, pixel.y);
    }
  }
  const px = LIVE_3D.TERRAIN_TILE_PX;
  const count = 2 ** z;
  const keys: TerrainKey[] = [];
  const y0 = Math.max(0, Math.floor((minY - 2) / px));
  const y1 = Math.min(count - 1, Math.floor((maxY + 2) / px));
  for (let y = y0; y <= y1; y++) {
    for (let x = Math.floor((minX - 2) / px); x <= Math.floor((maxX + 2) / px); x++) {
      keys.push({ z, x: ((x % count) + count) % count, y });
    }
  }
  return keys;
}

/** The heights of a piece in its own grid (row 0 north), lowest and highest value. */
export interface HeightGrid {
  readonly tile: Tile;
  readonly size: number;
  readonly heights: Float32Array;
  readonly min: number;
  readonly max: number;
}

/**
 * Height grid of a piece from decoded terrain tiles (`lookup`, null for a missing tile). Null if
 * a tile it needs is missing – the view then shows the picture flat (in 2D). Heights of the sea
 * floor count as sea level: the satellite picture shows the water surface.
 */
export function buildHeightGrid(
  tile: Tile,
  lookup: (key: TerrainKey) => Float32Array | null,
  z: number = LIVE_3D.TERRAIN_ZOOM,
  size: number = heightGridSize(tile),
): HeightGrid | null {
  const steps = growHeightGrid(tile, lookup, z, size);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** Rows of samples computed between two pauses of `growHeightGrid`. */
export const ROWS_PER_STEP = 64;

/**
 * The same, in steps of 64 rows: the browser can draw frames in between (a phone needs a few
 * hundred milliseconds for a whole grid).
 */
export function* growHeightGrid(
  tile: Tile,
  lookup: (key: TerrainKey) => Float32Array | null,
  z: number = LIVE_3D.TERRAIN_ZOOM,
  size: number = heightGridSize(tile),
): Generator<void, HeightGrid | null> {
  const px = LIVE_3D.TERRAIN_TILE_PX;
  const count = 2 ** z;
  // The tiles in a small array by position (no lookups by name in the loop below).
  const keys = terrainTilesFor(tile, z);
  const x0Tile = Math.min(...keys.map((key) => key.x));
  const y0Tile = Math.min(...keys.map((key) => key.y));
  const across = Math.max(...keys.map((key) => key.x)) - x0Tile + 1;
  const down = Math.max(...keys.map((key) => key.y)) - y0Tile + 1;
  const grid = new Array<Float32Array | undefined>(across * down);
  for (const key of keys) {
    const heights = lookup(key);
    if (!heights || heights.length < px * px) return null;
    grid[(key.y - y0Tile) * across + (key.x - x0Tile)] = heights;
  }
  const world = count * px;
  const read = (gx: number, gy: number): number => {
    const y = Math.max(0, Math.min(world - 1, gy));
    const x = ((gx % world) + world) % world;
    const tx = Math.floor(x / px) - x0Tile;
    const ty = Math.floor(y / px) - y0Tile;
    const heights =
      tx >= 0 && tx < across && ty >= 0 && ty < down ? grid[ty * across + tx] : undefined;
    // Only at the very edge of the outline (rounding); the nearest known value is close enough.
    if (!heights) return Number.NaN;
    return heights[(y % px) * px + (x % px)] ?? Number.NaN;
  };
  const points = lattice(tile, z);
  const heights = new Float32Array(size * size);
  let min = Infinity;
  let max = -Infinity;
  let last: number = LIVE_3D.SEA_LEVEL_M;
  const cells = LATTICE - 1;
  // One row of the lattice, interpolated to the row of samples (x and y alternating).
  const across17 = new Float64Array(LATTICE * 2);
  for (let row = 0; row < size; row++) {
    if (row > 0 && row % ROWS_PER_STEP === 0) yield;
    const fy = (row / (size - 1)) * cells;
    const r0 = Math.min(cells - 1, Math.floor(fy));
    const ty = fy - r0;
    for (let i = 0; i < LATTICE * 2; i++) {
      const upper = points[r0 * LATTICE * 2 + i] ?? 0;
      const lower = points[(r0 + 1) * LATTICE * 2 + i] ?? 0;
      across17[i] = upper + (lower - upper) * ty;
    }
    for (let col = 0; col < size; col++) {
      const fx = (col / (size - 1)) * cells;
      const c0 = Math.min(cells - 1, Math.floor(fx));
      const tx = fx - c0;
      const ax = across17[c0 * 2] ?? 0;
      const ay = across17[c0 * 2 + 1] ?? 0;
      const pixelX = ax + ((across17[c0 * 2 + 2] ?? 0) - ax) * tx;
      const pixelY = ay + ((across17[c0 * 2 + 3] ?? 0) - ay) * tx;
      // Pixel values belong to pixel centres.
      const px0 = pixelX - 0.5;
      const py0 = pixelY - 0.5;
      const ix = Math.floor(px0);
      const iy = Math.floor(py0);
      const sx = px0 - ix;
      const sy = py0 - iy;
      const top = read(ix, iy) * (1 - sx) + read(ix + 1, iy) * sx;
      const bottom = read(ix, iy + 1) * (1 - sx) + read(ix + 1, iy + 1) * sx;
      let height = top * (1 - sy) + bottom * sy;
      if (!Number.isFinite(height)) height = last;
      height = Math.max(LIVE_3D.SEA_LEVEL_M, height);
      last = height;
      heights[row * size + col] = height;
      if (height < min) min = height;
      if (height > max) max = height;
    }
  }
  return { tile, size, heights, min, max };
}

/** Height (metres, not exaggerated) at a grid point, bilinear; outside the piece its edge. */
export function heightAt(grid: HeightGrid, e: number, n: number): number {
  const { tile, size, heights } = grid;
  const fx = Math.max(0, Math.min(size - 1, ((e - tile.minE) / tile.size) * (size - 1)));
  const fy = Math.max(
    0,
    Math.min(size - 1, ((tile.minN + tile.size - n) / tile.size) * (size - 1)),
  );
  const x0 = Math.min(size - 2, Math.floor(fx));
  const y0 = Math.min(size - 2, Math.floor(fy));
  const tx = fx - x0;
  const ty = fy - y0;
  const h = (x: number, y: number): number => heights[y * size + x] ?? 0;
  return (
    (h(x0, y0) * (1 - tx) + h(x0 + 1, y0) * tx) * (1 - ty) +
    (h(x0, y0 + 1) * (1 - tx) + h(x0 + 1, y0 + 1) * tx) * ty
  );
}

/**
 * Surface normals of the (exaggerated) terrain, packed as RGBA bytes for a texture (x east,
 * y up, z south, each mapped from −1…1 to 0…255) – the gentle shading of slopes.
 */
export function packedNormals(grid: HeightGrid, exaggeration: number = LIVE_3D.EXAGGERATION) {
  const { size, heights, tile } = grid;
  const step = tile.size / (size - 1);
  const out = new Uint8Array(size * size * 4);
  const h = (x: number, y: number): number =>
    heights[Math.max(0, Math.min(size - 1, y)) * size + Math.max(0, Math.min(size - 1, x))] ?? 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((h(x + 1, y) - h(x - 1, y)) * exaggeration) / (2 * step);
      const dz = ((h(x, y + 1) - h(x, y - 1)) * exaggeration) / (2 * step);
      const length = Math.hypot(dx, 1, dz);
      const i = (y * size + x) * 4;
      out[i] = Math.round(((-dx / length) * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round(((-dz / length) * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}
