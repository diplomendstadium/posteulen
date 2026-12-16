/**
 * Version 3.1.0: the 3D live view (SPEC 8.14) – Terrarium heights, the way back from the grid of
 * the mosaic to longitude and latitude, seamless height grids across terrain tiles and picture
 * pieces, the camera over the owl's shoulder, simulated flights over the Zugspitze, flat land and
 * the sea; and the encrypted letter drafts (SPEC 8.4).
 */
import { describe, expect, it } from 'vitest';
import { DRAFT, LIVE_3D } from '../src/constants.ts';
import {
  cameraPose,
  levelOfDetail,
  owlAltitude,
  sightDistance,
  stepAltitude,
  targetAltitude,
  viewCentre,
  viewGeometry,
  type Altitude,
  type GroundAt,
} from '../src/live/camera.ts';
import { fromGrid, toGrid, type GridPoint } from '../src/live/laea.ts';
import { planTile, type Tile } from '../src/live/live.ts';
import {
  buildHeightGrid,
  decodeTerrarium,
  growHeightGrid,
  ROWS_PER_STEP,
  heightAt,
  heightGridSize,
  mercatorPixel,
  packedNormals,
  samplePoint,
  terrainKeyId,
  terrainTilesFor,
  terrainTileUrl,
  terrariumHeight,
  type HeightGrid,
  type TerrainKey,
} from '../src/live/terrain.ts';
import { cleanDraft, openDraft, sealDraft, type LetterDraft } from '../src/crypto/draft.ts';
import { sodium } from '../src/crypto/sodium.ts';

const ZUGSPITZE = { lat: 47.421, lon: 10.985 };
const PX = LIVE_3D.TERRAIN_TILE_PX;

/** A made-up Zugspitze: valley floor at 700 m, a massif of 2962 m; elsewhere flat land and sea. */
function relief(lat: number, lon: number): number {
  const dLat = (lat - ZUGSPITZE.lat) * 111_000;
  const dLon = (lon - ZUGSPITZE.lon) * 111_000 * Math.cos((ZUGSPITZE.lat * Math.PI) / 180);
  if (lat < 48.2) return 700 + 2262 * Math.exp(-((Math.hypot(dLat, dLon) / 3500) ** 2));
  if (lon < 7 && lat > 53.6) return -40;
  return 30;
}

/** Longitude and latitude of a global Web Mercator pixel position at zoom z. */
function fromMercator(x: number, y: number, z: number): { lat: number; lon: number } {
  const world = PX * 2 ** z;
  return {
    lon: (x / world) * 360 - 180,
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / world))) * 180) / Math.PI,
  };
}

/** Terrain tiles of a height function, as the Terrarium PNGs would decode (in 1/256 m). */
function tilesOf(height: (lat: number, lon: number) => number) {
  const made = new Map<string, Float32Array>();
  return (key: TerrainKey): Float32Array => {
    const id = terrainKeyId(key);
    let tile = made.get(id);
    if (!tile) {
      const rgba = new Uint8Array(PX * PX * 4);
      for (let row = 0; row < PX; row++) {
        for (let col = 0; col < PX; col++) {
          const where = fromMercator(key.x * PX + col + 0.5, key.y * PX + row + 0.5, key.z);
          const value = Math.round((height(where.lat, where.lon) + 32768) * 256) / 256;
          const i = (row * PX + col) * 4;
          rgba[i] = Math.floor(value / 256);
          rgba[i + 1] = Math.floor(value) % 256;
          rgba[i + 2] = Math.round((value % 1) * 256);
          rgba[i + 3] = 255;
        }
      }
      tile = decodeTerrarium(rgba);
      made.set(id, tile);
    }
    return tile;
  };
}

/** A square piece of `km` kilometres around a place, aligned like the mosaic's. */
function pieceAround(point: { lat: number; lon: number }, km: number): Tile {
  const grid = toGrid(point);
  const size = km * 1000;
  return {
    minE: Math.floor((grid.e - size / 2) / 10) * 10,
    minN: Math.floor((grid.n - size / 2) / 10) * 10,
    size,
    px: size / 10,
  };
}

describe('Terrarium heights (SPEC 8.14)', () => {
  it('decodes R × 256 + G + B / 256 − 32768', () => {
    expect(terrariumHeight(128, 0, 0)).toBe(0);
    expect(terrariumHeight(0, 0, 0)).toBe(-32768);
    expect(terrariumHeight(139, 146, 0)).toBe(2962);
    expect(terrariumHeight(139, 146, 128)).toBe(2962.5);
    expect(terrariumHeight(127, 216, 0)).toBe(-40);
    expect(terrariumHeight(255, 255, 255)).toBeCloseTo(32767.996, 3);
    const rgba = new Uint8Array(PX * PX * 4);
    rgba.set([139, 146, 64, 255], 0);
    rgba.set([128, 30, 0, 0], 4);
    const heights = decodeTerrarium(rgba);
    expect(heights).toHaveLength(PX * PX);
    expect(heights[0]).toBe(2962.25);
    // The alpha channel means nothing.
    expect(heights[1]).toBe(30);
    expect(() => decodeTerrarium(new Uint8Array(100))).toThrow('terrain_size');
  });

  it('asks only the AWS open data bucket, tile by tile', () => {
    expect(terrainTileUrl({ z: 12, x: 2172, y: 1433 })).toBe(
      'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/12/2172/1433.png',
    );
    expect(LIVE_3D.TERRAIN_ORIGIN).toBe('https://elevation-tiles-prod.s3.amazonaws.com');
    expect(LIVE_3D.TERRAIN_URL.startsWith(LIVE_3D.TERRAIN_ORIGIN)).toBe(true);
  });
});

describe('from the grid of the mosaic back to longitude and latitude', () => {
  it('fromGrid undoes toGrid to far below a millimetre all over Europe', () => {
    for (const point of [
      ZUGSPITZE,
      { lat: 52, lon: 10 },
      { lat: 38.7, lon: -9.14 },
      { lat: 71.17, lon: 25.78 },
      { lat: 35.1, lon: 33.4 },
      { lat: 64.1, lon: -21.9 },
      { lat: 55.0, lon: 3.0 },
    ]) {
      const back = fromGrid(toGrid(point));
      expect(Math.abs(back.lat - point.lat)).toBeLessThan(1e-11);
      expect(Math.abs(back.lon - point.lon)).toBeLessThan(1e-11);
      const grid = toGrid(point);
      const again = toGrid(back);
      expect(Math.hypot(again.e - grid.e, again.n - grid.n)).toBeLessThan(1e-3);
    }
    // The centre of the projection (52° N, 10° E) at the false origin.
    const centre = fromGrid({ e: 4321000, n: 3210000 });
    expect(centre.lat).toBeCloseTo(52, 9);
    expect(centre.lon).toBeCloseTo(10, 9);
  });

  it('Web Mercator pixels of the terrain tiles', () => {
    const zero = mercatorPixel({ lat: 0, lon: -180 }, 0);
    expect(zero.x).toBe(0);
    expect(zero.y).toBeCloseTo(128, 9);
    const pixel = mercatorPixel(ZUGSPITZE, 12);
    expect(Math.floor(pixel.x / PX)).toBe(2172);
    expect(Math.floor(pixel.y / PX)).toBe(1433);
    const back = fromMercator(pixel.x, pixel.y, 12);
    expect(back.lat).toBeCloseTo(ZUGSPITZE.lat, 9);
    expect(back.lon).toBeCloseTo(ZUGSPITZE.lon, 9);
    // Beyond the poles of Web Mercator: held at its edge.
    expect(mercatorPixel({ lat: 89.9, lon: 0 }, 0).y).toBeCloseTo(0, 6);
  });
});

describe('height grids of picture pieces', () => {
  it('a piece needs every terrain tile below it and nothing far away', () => {
    const tile = pieceAround(ZUGSPITZE, 20.48);
    const keys = terrainTilesFor(tile);
    const ids = keys.map(terrainKeyId);
    expect(new Set(ids).size).toBe(ids.length);
    // 20 km at 47° N: about three to five tiles of 6.6 km each way.
    expect(keys.length).toBeGreaterThanOrEqual(9);
    expect(keys.length).toBeLessThanOrEqual(30);
    for (let row = 0; row <= 10; row++) {
      for (let col = 0; col <= 10; col++) {
        const pixel = mercatorPixel(fromGrid(samplePoint(tile, 11, col, row)), 12);
        expect(ids).toContain(`12/${Math.floor(pixel.x / PX)}/${Math.floor(pixel.y / PX)}`);
      }
    }
    expect(heightGridSize(tile)).toBe(LIVE_3D.HEIGHT_GRID_MAX);
    expect(heightGridSize({ ...tile, size: 4000 })).toBe(101);
  });

  it('is seamless across the edges of terrain tiles (exact for a plane)', () => {
    // A plane in Web Mercator: bilinear sampling must give it back exactly, also where four
    // terrain tiles meet – any mistake at a tile edge would show as a step.
    const origin = mercatorPixel(ZUGSPITZE, 12);
    const plane = (x: number, y: number): number =>
      1000 + 0.25 * (x - origin.x) + 0.1 * (y - origin.y);
    const lookup = (key: TerrainKey): Float32Array => {
      const tile = new Float32Array(PX * PX);
      for (let row = 0; row < PX; row++) {
        for (let col = 0; col < PX; col++)
          tile[row * PX + col] = plane(key.x * PX + col + 0.5, key.y * PX + row + 0.5);
      }
      return tile;
    };
    const tile = pieceAround(ZUGSPITZE, 20.48);
    const grid = buildHeightGrid(tile, lookup)!;
    expect(grid.size).toBe(512);
    let worst = 0;
    for (let row = 0; row < grid.size; row += 7) {
      for (let col = 0; col < grid.size; col += 7) {
        const pixel = mercatorPixel(fromGrid(samplePoint(tile, grid.size, col, row)), 12);
        worst = Math.max(
          worst,
          Math.abs(grid.heights[row * grid.size + col]! - plane(pixel.x, pixel.y)),
        );
      }
    }
    // The geographic positions between the 17 × 17 exact ones are interpolated: centimetres.
    expect(worst).toBeLessThan(0.05);
  });

  it('in steps the grid is the same, with a pause every 64 rows', () => {
    const tile = pieceAround(ZUGSPITZE, 20.48);
    const lookup = tilesOf(relief);
    const whole = buildHeightGrid(tile, lookup)!;
    const steps = growHeightGrid(tile, lookup);
    let pauses = 0;
    let step = steps.next();
    while (!step.done) {
      pauses++;
      step = steps.next();
    }
    expect(pauses).toBe(whole.size / ROWS_PER_STEP - 1);
    expect(step.value!.heights).toEqual(whole.heights);
  });

  it('neighbouring pieces agree where they overlap – no step when the picture changes', () => {
    const lookup = tilesOf(relief);
    const owl = toGrid({ lat: 47.421, lon: 10.9 });
    const first = planTile(owl, Math.PI / 2, 4000);
    const second = planTile({ e: owl.e + 6000, n: owl.n + 500 }, Math.PI / 2 - 0.2, 4000);
    const a = buildHeightGrid(first, lookup)!;
    const b = buildHeightGrid(second, lookup)!;
    let compared = 0;
    let worst = 0;
    for (let e = second.minE; e <= first.minE + first.size; e += 97) {
      for (
        let n = Math.max(first.minN, second.minN);
        n <= Math.min(first.minN, second.minN) + first.size;
        n += 89
      ) {
        worst = Math.max(worst, Math.abs(heightAt(a, e, n) - heightAt(b, e, n)));
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(500);
    // Mountains of 2 km height: both grids agree to well within a metre.
    expect(worst).toBeLessThan(1);
    expect(a.max).toBeGreaterThan(2900);
    expect(a.max).toBeLessThan(2963);
  });

  it('a missing terrain tile means no heights for the piece', () => {
    const lookup = tilesOf(relief);
    const tile = pieceAround(ZUGSPITZE, 12);
    let calls = 0;
    expect(buildHeightGrid(tile, (key) => (++calls === 2 ? null : lookup(key)))).toBeNull();
    expect(buildHeightGrid(tile, () => new Float32Array(10))).toBeNull();
  });

  it('the sea floor counts as sea level – the picture shows the water', () => {
    const grid = buildHeightGrid(pieceAround({ lat: 55, lon: 3 }, 10.24), tilesOf(relief))!;
    expect(grid.min).toBe(0);
    expect(grid.max).toBe(0);
    const flat = buildHeightGrid(pieceAround({ lat: 52.52, lon: 13.4 }, 10.24), tilesOf(relief))!;
    expect(flat.min).toBeCloseTo(30, 2);
    expect(flat.max).toBeCloseTo(30, 2);
  });

  it('heightAt reads between samples and holds the edge outside the piece', () => {
    const tile: Tile = { minE: 0, minN: 0, size: 100, px: 10 };
    const heights = new Float32Array([10, 20, 30, 40]);
    const grid: HeightGrid = { tile, size: 2, heights, min: 10, max: 40 };
    // Row 0 is the north edge.
    expect(heightAt(grid, 0, 100)).toBe(10);
    expect(heightAt(grid, 100, 100)).toBe(20);
    expect(heightAt(grid, 0, 0)).toBe(30);
    expect(heightAt(grid, 50, 50)).toBe(25);
    expect(heightAt(grid, -500, 500)).toBe(10);
    expect(heightAt(grid, 500, -500)).toBe(40);
  });

  it('shading normals: up on flat ground, tilted away from the slope', () => {
    const tile: Tile = { minE: 0, minN: 0, size: 200, px: 20 };
    const flat = packedNormals({
      tile,
      size: 3,
      heights: new Float32Array(9).fill(5),
      min: 5,
      max: 5,
    });
    expect([...flat.subarray(16, 20)]).toEqual([128, 255, 128, 255]);
    // Rising towards the east: the normal leans west (x below the middle).
    const east = new Float32Array([0, 100, 200, 0, 100, 200, 0, 100, 200]);
    const tilted = packedNormals({ tile, size: 3, heights: east, min: 0, max: 200 });
    expect(tilted[16]!).toBeLessThan(128);
    expect(tilted[18]).toBe(128);
  });
});

describe('the camera over the owl’s shoulder', () => {
  it('sees 6 to 10 km ahead – farther on tall screens', () => {
    expect(sightDistance(390, 844)).toBe(LIVE_3D.SIGHT_MAX_M);
    expect(sightDistance(1920, 1080)).toBe(LIVE_3D.SIGHT_MIN_M);
    const tablet = sightDistance(1024, 768);
    expect(tablet).toBeGreaterThan(6000);
    expect(tablet).toBeLessThan(10000);
    expect(sightDistance(390, 844, 2)).toBe(8000);
    expect(sightDistance(1920, 1080, 2)).toBe(6000);
    expect(sightDistance(100, 0)).toBeGreaterThanOrEqual(6000);
  });

  it('40° tilt (v3.1.1), the owl a little below the middle, the top edge at the sight distance', () => {
    for (const [width, height] of [
      [390, 844],
      [1920, 1080],
      [800, 800],
    ] as const) {
      const view = viewGeometry(width, height);
      expect(view.tilt).toBeCloseTo((40 * Math.PI) / 180, 12);
      expect(LIVE_3D.CAMERA_TILT_DEG).toBe(40);
      // The owl's ray: 58 % down the screen.
      const offset = Math.tan(view.tilt - view.rayTilt) / Math.tan(view.fov / 2);
      expect(0.5 + offset / 2).toBeCloseTo(LIVE_3D.OWL_SCREEN_Y, 9);
      // Where the top edge of the screen meets the ground.
      const eyeHeight = view.distance * Math.cos(view.rayTilt) + LIVE_3D.OWL_CLEARANCE_M;
      const back = view.distance * Math.sin(view.rayTilt);
      const far = eyeHeight * Math.tan(view.tilt + view.fov / 2) - back;
      expect(far).toBeCloseTo(view.sight, 6);
      expect(view.distance).toBeGreaterThan(1000);
      expect(view.radius).toBeGreaterThan((view.sight + view.behind) / 2);
      const centre = viewCentre({ e: 0, n: 0 }, Math.PI / 2, view);
      expect(centre.e).toBeCloseTo(view.ahead, 9);
      expect(centre.n).toBeCloseTo(0, 9);
    }
  });

  it('the covered circle holds the four corners of the screen on the ground (up to its cap)', () => {
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1440, 900],
      [1920, 1080],
      [2560, 1080],
    ] as const) {
      const view = viewGeometry(width, height);
      const eyeHeight = view.distance * Math.cos(view.rayTilt) + LIVE_3D.OWL_CLEARANCE_M;
      const back = view.distance * Math.sin(view.rayTilt);
      const aspect = width / height;
      let corner = 0;
      for (const edge of [-1, 1]) {
        const angle = view.tilt + (edge * view.fov) / 2;
        const along = eyeHeight * Math.tan(angle) - back;
        // Distance along the axis of the camera: the width of the picture grows with it.
        const depth = (eyeHeight / Math.cos(angle)) * Math.cos(view.fov / 2);
        const side = depth * aspect * Math.tan(view.fov / 2);
        corner = Math.max(corner, Math.hypot(along - view.ahead, side));
      }
      expect(view.radius).toBeLessThanOrEqual(LIVE_3D.VIEW_RADIUS_MAX_M);
      if (view.radius < LIVE_3D.VIEW_RADIUS_MAX_M) expect(view.radius).toBeGreaterThan(corner);
      else expect(width / height).toBeGreaterThan(1.7);
    }
  });

  it('the damped height is the same at any frame rate and never below the floor', () => {
    const start: Altitude = { height: 1000, climb: 0 };
    let fast = start;
    for (let i = 0; i < 120; i++) fast = stepAltitude(fast, 2000, 0, 1000 / 60);
    let slow = start;
    for (let i = 0; i < 20; i++) slow = stepAltitude(slow, 2000, 0, 100);
    const once = stepAltitude(start, 2000, 0, 2000);
    expect(fast.height).toBeCloseTo(once.height, 6);
    expect(slow.height).toBeCloseTo(once.height, 6);
    expect(fast.climb).toBeCloseTo(once.climb, 6);
    // Critically damped: no overshoot.
    let state = start;
    for (let i = 0; i < 1200; i++) {
      state = stepAltitude(state, 2000, 0, 50);
      expect(state.height).toBeLessThanOrEqual(2000 + 1e-9);
    }
    expect(state.height).toBeCloseTo(2000, 3);
    // The floor holds.
    const held = stepAltitude({ height: 500, climb: -50 }, 0, 400, 5000);
    expect(held.height).toBe(400);
    expect(held.climb).toBe(0);
    expect(stepAltitude(start, 2000, 0, -5)).toEqual(start);
  });

  it('looks ahead: the target rises before a mountain, not on flat land', () => {
    const view = viewGeometry(390, 844);
    const flat: GroundAt = () => 100;
    expect(targetAltitude(flat, { e: 0, n: 0 }, 0, 10, view)).toBe(100 + LIVE_3D.OWL_CLEARANCE_M);
    // A wall 1 km ahead to the north.
    const wall: GroundAt = (_e, n) => (n > 1000 && n < 1200 ? 1100 : 100);
    const target = targetAltitude(wall, { e: 0, n: 0 }, 0, 10, view);
    expect(target).toBeCloseTo(1100 + LIVE_3D.OWL_CLEARANCE_M - LIVE_3D.CLIMB_SLOPE * 1100, 6);
    // Flying away from it (south): nothing to climb.
    expect(targetAltitude(wall, { e: 0, n: 0 }, Math.PI, 10, view)).toBeLessThan(600);
  });

  it('keeps the camera clear of a ridge behind the owl, with the owl in the same place', () => {
    const view = viewGeometry(390, 844);
    const owl = { e: 0, n: 0 };
    const flat = cameraPose(owl, 500, 0, view, () => 0);
    expect(flat.eye.h).toBeCloseTo(500 + view.distance * Math.cos(view.rayTilt), 6);
    expect(flat.eye.n).toBeLessThan(0);
    const ridge: GroundAt = (_e, n) => (n < -500 ? 3000 : 0);
    const pose = cameraPose(owl, 500, 0, view, ridge);
    expect(pose.eye.h).toBeGreaterThanOrEqual(3000 + LIVE_3D.CAMERA_CLEARANCE_M);
    // On the same ray: the owl stays where it is on the screen.
    const angle = (p: typeof pose) => Math.atan2(-p.eye.n, p.eye.h - 500);
    expect(angle(pose)).toBeCloseTo(angle(flat), 9);
    // The axis is tilted 35° from the vertical.
    const axis = Math.atan2(pose.look.n - pose.eye.n, pose.eye.h - pose.look.h);
    expect(axis).toBeCloseTo(view.tilt, 9);
  });

  it('levels of detail: fine near the owl, coarser far away and on slow devices', () => {
    expect(levelOfDetail(1000, 10000)).toBe(0);
    expect(levelOfDetail(5000, 10000)).toBe(1);
    expect(levelOfDetail(9000, 10000)).toBe(2);
    expect(levelOfDetail(1000, 10000, 1)).toBe(1);
    expect(levelOfDetail(1000, 10000, 5)).toBe(2);
  });
});

/** A straight flight at `speed` m/s, 30 frames per second, over the ground of `grid`. */
function simulate(grid: HeightGrid, from: GridPoint, to: GridPoint, speed: number) {
  const view = viewGeometry(390, 844);
  const ground: GroundAt = (e, n) => heightAt(grid, e, n) * LIVE_3D.EXAGGERATION;
  const length = Math.hypot(to.e - from.e, to.n - from.n);
  const heading = Math.atan2(to.e - from.e, to.n - from.n);
  const dt = 1000 / 30;
  const out: {
    s: number;
    ground: number;
    height: number;
    climb: number;
    eye: number;
    eyeGround: number;
  }[] = [];
  let altitude: Altitude | null = null;
  for (let s = 0; s <= length; s += (speed * dt) / 1000) {
    const owl = { e: from.e + Math.sin(heading) * s, n: from.n + Math.cos(heading) * s };
    altitude = owlAltitude(altitude, ground, owl, heading, speed, view, dt);
    const pose = cameraPose(owl, altitude.height, heading, view, ground);
    out.push({
      s,
      ground: ground(owl.e, owl.n),
      height: altitude.height,
      climb: altitude.climb,
      eye: pose.eye.h,
      eyeGround: ground(pose.eye.e, pose.eye.n),
    });
  }
  return out;
}

describe('simulated flights (heights drawn 1.5 times, v3.1.1)', () => {
  const lookup = tilesOf(relief);

  it('over the Zugspitze: climbs in good time, never into the mountain, glides down after', () => {
    const tile = pieceAround(ZUGSPITZE, 30);
    const grid = buildHeightGrid(tile, lookup)!;
    const peak = toGrid(ZUGSPITZE);
    const from = { e: peak.e - 12000, n: peak.n };
    const to = { e: peak.e + 12000, n: peak.n };
    // About 40 km/h, as owls fly.
    const path = simulate(grid, from, to, 11);
    const valley = 700 * LIVE_3D.EXAGGERATION;
    let worstClearance = Infinity;
    let worstJerk = 0;
    for (let i = 0; i < path.length; i++) {
      const p = path[i]!;
      worstClearance = Math.min(worstClearance, p.height - p.ground);
      expect(p.eye - p.eyeGround).toBeGreaterThanOrEqual(LIVE_3D.CAMERA_CLEARANCE_M - 1e-6);
      if (i > 0) worstJerk = Math.max(worstJerk, Math.abs(p.climb - path[i - 1]!.climb) * 30);
    }
    // Never into the terrain, never even close.
    expect(worstClearance).toBeGreaterThanOrEqual(LIVE_3D.OWL_MIN_CLEARANCE_M);
    // No sudden moves: vertical acceleration stays below 2 m/s² (drawn).
    expect(worstJerk).toBeLessThan(2);
    // On the gentle foot of the mountain it keeps its usual height above the ground …
    const foot = path.find((p) => p.s >= 5000)!;
    expect(foot.height - foot.ground).toBeCloseTo(LIVE_3D.OWL_CLEARANCE_M, -1);
    // … and climbs in good time before it gets steep: 5 km before the summit the ground has
    // risen by only about 300 m (real), the owl by far more.
    expect(LIVE_3D.EXAGGERATION).toBe(1.5);
    const early = path.find((p) => p.s >= 7000)!;
    expect(early.ground - valley).toBeLessThan(350 * LIVE_3D.EXAGGERATION);
    expect(early.height - early.ground).toBeGreaterThan(LIVE_3D.OWL_CLEARANCE_M + 120);
    // Climbing at most about as fast as an owl can (drawn heights, metres per second).
    expect(Math.max(...path.map((p) => p.climb))).toBeLessThan(12);
    // Over the summit itself, clear of it.
    const top = path.reduce((a, b) => (b.ground > a.ground ? b : a));
    expect(top.ground).toBeGreaterThan(2900 * LIVE_3D.EXAGGERATION);
    expect(top.height - top.ground).toBeGreaterThanOrEqual(LIVE_3D.OWL_MIN_CLEARANCE_M);
    // Back in the valley it glides down to its usual height above the ground.
    const end = path[path.length - 1]!;
    expect(end.height - end.ground).toBeCloseTo(LIVE_3D.OWL_CLEARANCE_M, -1);
  });

  it('over flat land: a steady height, no bobbing', () => {
    const tile = pieceAround({ lat: 52.52, lon: 13.0 }, 20);
    const grid = buildHeightGrid(tile, lookup)!;
    const centre = toGrid({ lat: 52.52, lon: 13.0 });
    const path = simulate(
      grid,
      { e: centre.e - 8000, n: centre.n - 3000 },
      { e: centre.e + 8000, n: centre.n + 3000 },
      11,
    );
    for (const p of path) {
      expect(p.height).toBeCloseTo(30 * LIVE_3D.EXAGGERATION + LIVE_3D.OWL_CLEARANCE_M, 1);
      expect(Math.abs(p.climb)).toBeLessThan(0.01);
    }
  });

  it('over the sea: at sea level, the sea floor plays no part', () => {
    const tile = pieceAround({ lat: 55, lon: 3 }, 20);
    const grid = buildHeightGrid(tile, lookup)!;
    const centre = toGrid({ lat: 55, lon: 3 });
    const path = simulate(
      grid,
      { e: centre.e, n: centre.n - 8000 },
      { e: centre.e, n: centre.n + 8000 },
      11,
    );
    for (const p of path) {
      expect(p.ground).toBe(0);
      expect(p.height).toBeCloseTo(LIVE_3D.OWL_CLEARANCE_M, 6);
    }
  });
});

describe('letter drafts (SPEC 8.4)', () => {
  const draft: LetterDraft = {
    text: 'Liebe Eule, fast fertig …',
    recipients: ['AAAAAAAAAAAAAAAAAAAAAA'],
    owlId: 'BBBBBBBBBBBBBBBBBBBBBB',
    rest: null,
    mono: false,
    arriveAt: null,
  };
  const me = 'MMMMMMMMMMMMMMMMMMMMMM';
  const peer = 'PPPPPPPPPPPPPPPPPPPPPP';

  it('only the writer opens them, only in their own chat', async () => {
    const s = await sodium();
    const key = s.randombytes_buf(32);
    const blob = await sealDraft(key, me, peer, draft);
    expect(blob).not.toContain('Eule');
    expect(await openDraft(key, me, peer, blob)).toEqual(draft);
    expect(await openDraft(key, me, 'QQQQQQQQQQQQQQQQQQQQQQ', blob)).toBeNull();
    expect(await openDraft(key, peer, me, blob)).toBeNull();
    expect(await openDraft(s.randombytes_buf(32), me, peer, blob)).toBeNull();
    expect(await openDraft(key, me, peer, 'AAAA')).toBeNull();
    expect(await openDraft(key, me, peer, '!!!')).toBeNull();
    // A fresh nonce every time.
    expect(await sealDraft(key, me, peer, draft)).not.toBe(blob);
  });

  it('padded to blocks of 4 KiB: the server learns only the rough size', async () => {
    const s = await sodium();
    const key = s.randombytes_buf(32);
    const short = await sealDraft(key, me, peer, { ...draft, text: 'a' });
    const longer = await sealDraft(key, me, peer, { ...draft, text: 'a'.repeat(3000) });
    const long = await sealDraft(key, me, peer, { ...draft, text: 'a'.repeat(5000) });
    expect(short.length).toBe(longer.length);
    expect(long.length).toBeGreaterThan(short.length);
    // nonce + one block + tag, base64url.
    expect(short.length).toBe(Math.ceil(((24 + DRAFT.PADDED_BLOCK_BYTES + 16) * 4) / 3));
  });

  it('keeps only what the writing field can use', () => {
    expect(cleanDraft(null)).toBeNull();
    expect(cleanDraft({ text: 5 })).toBeNull();
    expect(
      cleanDraft({
        text: 'x',
        recipients: [
          'bad',
          'AAAAAAAAAAAAAAAAAAAAAA',
          7,
          'CCCCCCCCCCCCCCCCCCCCCC',
          'DDDDDDDDDDDDDDDDDDDDDD',
          'EEEEEEEEEEEEEEEEEEEEEE',
        ],
        owlId: '../x',
        rest: 5,
        mono: 'yes',
        arriveAt: Number.NaN,
        extra: 'dropped',
      }),
    ).toEqual({
      text: 'x',
      recipients: ['AAAAAAAAAAAAAAAAAAAAAA', 'CCCCCCCCCCCCCCCCCCCCCC', 'DDDDDDDDDDDDDDDDDDDDDD'],
      owlId: null,
      rest: null,
      mono: false,
      arriveAt: null,
    });
    expect(cleanDraft({ text: 'x', recipients: 'no', rest: 0, mono: true, arriveAt: 5 })).toEqual({
      text: 'x',
      recipients: [],
      owlId: null,
      rest: 0,
      mono: true,
      arriveAt: 5,
    });
  });
});
