import type { Page, Route } from '@playwright/test';
import sharp from 'sharp';
import { LIVE_HOST, TERRAIN_HOST } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { addOwls } from './db-helpers.ts';

/**
 * Helpers for the tests of the live view (SPEC 8.14, versions 3.0.0 and 3.0.1). The clock of the
 * page is set to a summer morning and the owl list carries a made-up flight over Germany, so the
 * tests do not depend on the time of day. The picture service never sees a request: page.route
 * answers in its place with a plain test picture, and the guard of the fixtures counts every
 * request to it.
 */

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const MORNING = Date.UTC(2026, 5, 21, 8, 0);
export const HAMBURG = { lat: 53.55, lon: 10.0 };
export const BERLIN = { lat: 52.52, lon: 13.4 };
export const NORTH_SEA = { lat: 55.0, lon: 3.0 };
export const NORTH_SEA_2 = { lat: 56.0, lon: 4.0 };
/** v3.1: near the Zugspitze (2962 m) – a made-up relief of the same height stands there. */
export const ZUGSPITZE = { lat: 47.421, lon: 10.985 };
export const GARMISCH = { lat: 47.49, lon: 11.1 };
export const EHRWALD = { lat: 47.4, lon: 10.92 };

let picture: Buffer | null = null;
async function testPicture(): Promise<Buffer> {
  picture ??= await sharp({
    create: { width: 1024, height: 1024, channels: 3, background: { r: 70, g: 120, b: 60 } },
  })
    .jpeg({ quality: 60 })
    .toBuffer();
  return picture;
}

export interface Track {
  from: { lat: number; lon: number };
  to: { lat: number; lon: number };
  t0: number;
  t1: number;
}

/** The first owl of the list flies (as far as the live view is concerned) along `track`. */
export async function flyFirstOwl(page: Page, track: Track): Promise<void> {
  await page.route('**/api/owls', async (route) => {
    const response = await route.fetch();
    const json = (await response.json()) as { owls: { live?: unknown }[] };
    const first = json.owls[0];
    if (first) {
      first.live = {
        segments: [
          { kind: 'fly', ...track, e0: 400, e1: 100 },
          { kind: 'sleep', t0: track.t1, t1: track.t1 + HOUR, at: track.to, e0: 100, e1: 140 },
        ],
      };
    }
    await route.fulfill({ response, json });
  });
}

export interface Seen {
  urls: string[];
  headers: Record<string, string>[];
}

/** Answers for the picture service: a picture, an error, or nothing at all. */
export async function servePictures(page: Page, mode: 'ok' | 'fail' = 'ok'): Promise<Seen> {
  const seen: Seen = { urls: [], headers: [] };
  const origin = 'http://localhost:18080';
  await page.route(`https://${LIVE_HOST}/**`, async (route: Route) => {
    seen.urls.push(route.request().url());
    seen.headers.push(await route.request().allHeaders());
    if (mode === 'fail') return route.fulfill({ status: 503, body: 'busy' });
    return route.fulfill({
      status: 200,
      contentType: 'image/jpeg',
      headers: { 'access-control-allow-origin': origin },
      body: await testPicture(),
    });
  });
  return seen;
}

export async function setup(
  page: Page,
  track: Partial<Track> = {},
  species = 'waldkauz',
): Promise<void> {
  await page.clock.install({ time: MORNING });
  const { name } = await registerViaUi(page);
  addOwls(name, species, 1);
  await flyFirstOwl(page, {
    from: HAMBURG,
    to: BERLIN,
    t0: MORNING - 30 * MINUTE,
    t1: MORNING + 10 * HOUR,
    ...track,
  });
}

/**
 * v3.1: a made-up relief for the height tiles – a valley floor at 700 m with a massif of 2962 m
 * at the Zugspitze, flat land at 30 m elsewhere in Germany, sea floor at −40 m on the North Sea and −20 m in
 * the Bay of Kiel.
 */
export function relief(lat: number, lon: number): number {
  const dLat = (lat - ZUGSPITZE.lat) * 111_000;
  const dLon = (lon - ZUGSPITZE.lon) * 111_000 * Math.cos((ZUGSPITZE.lat * Math.PI) / 180);
  const distance = Math.hypot(dLat, dLon);
  if (lat < 48.2) return 700 + 2262 * Math.exp(-((distance / 3500) ** 2));
  if (lon < 7 && lat > 53.6) return -40;
  // The Bay of Kiel.
  if (lat > 54.42 && lon > 10.2 && lon < 11.0) return -20;
  return 30;
}

function tileToLatLon(z: number, x: number, y: number): { lat: number; lon: number } {
  const n = 2 ** z;
  const lon = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return { lat, lon };
}

/** One Terrarium PNG (256 × 256) of `relief` for tile z/x/y. */
export async function terrariumTile(z: number, x: number, y: number): Promise<Buffer> {
  const px = 256;
  const raw = Buffer.alloc(px * px * 3);
  for (let row = 0; row < px; row++) {
    for (let col = 0; col < px; col++) {
      const where = tileToLatLon(z, x + (col + 0.5) / px, y + (row + 0.5) / px);
      const value = relief(where.lat, where.lon) + 32768;
      const i = (row * px + col) * 3;
      raw[i] = Math.floor(value / 256);
      raw[i + 1] = Math.floor(value) % 256;
      raw[i + 2] = Math.floor((value % 1) * 256);
    }
  }
  return sharp(raw, { raw: { width: px, height: px, channels: 3 } })
    .png()
    .toBuffer();
}

/** Answers for the height tiles: made-up relief, or an error for every tile. */
export async function serveTerrain(page: Page, mode: 'ok' | 'fail' = 'ok'): Promise<Seen> {
  const seen: Seen = { urls: [], headers: [] };
  const cache = new Map<string, Buffer>();
  await page.route(`https://${TERRAIN_HOST}/**`, async (route: Route) => {
    const url = route.request().url();
    seen.urls.push(url);
    seen.headers.push(await route.request().allHeaders());
    if (mode === 'fail') return route.fulfill({ status: 403, body: 'denied' });
    const match = /\/terrarium\/(\d+)\/(\d+)\/(\d+)\.png$/.exec(new URL(url).pathname);
    if (!match) return route.fulfill({ status: 404, body: 'none' });
    const [, z, x, y] = match.map(Number) as [number, number, number, number];
    const id = `${z}/${x}/${y}`;
    let body = cache.get(id);
    if (!body) {
      body = await terrariumTile(z, x, y);
      cache.set(id, body);
    }
    return route.fulfill({
      status: 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body,
    });
  });
  return seen;
}
