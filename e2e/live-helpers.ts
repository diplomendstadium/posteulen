import type { Page, Route } from '@playwright/test';
import sharp from 'sharp';
import { LIVE_HOST } from './fixtures.ts';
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
