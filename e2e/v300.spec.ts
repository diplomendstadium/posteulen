import type { Page, Route } from '@playwright/test';
import sharp from 'sharp';
import { expect, LIVE_HOST, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { addOwls } from './db-helpers.ts';
import { expectAccessible } from './a11y-helpers.ts';

/**
 * Version 3.0.0: the live view (SPEC 8.14). The clock of the page is set to a summer morning and
 * the owl list carries a made-up flight over Germany, so the tests do not depend on the time of
 * day. The picture service never sees a request: page.route answers in its place with a plain
 * test picture, and the guard of the fixtures counts every request to it.
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const MORNING = Date.UTC(2026, 5, 21, 8, 0);
const HAMBURG = { lat: 53.55, lon: 10.0 };
const BERLIN = { lat: 52.52, lon: 13.4 };
const NORTH_SEA = { lat: 55.0, lon: 3.0 };
const NORTH_SEA_2 = { lat: 56.0, lon: 4.0 };

let picture: Buffer | null = null;
async function testPicture(): Promise<Buffer> {
  picture ??= await sharp({
    create: { width: 1024, height: 1024, channels: 3, background: { r: 70, g: 120, b: 60 } },
  })
    .jpeg({ quality: 60 })
    .toBuffer();
  return picture;
}

interface Track {
  from: { lat: number; lon: number };
  to: { lat: number; lon: number };
  t0: number;
  t1: number;
}

/** The first owl of the list flies (as far as the live view is concerned) along `track`. */
async function flyFirstOwl(page: Page, track: Track): Promise<void> {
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

interface Seen {
  urls: string[];
  headers: Record<string, string>[];
}

/** Answers for the picture service: a picture, an error, or nothing at all. */
async function servePictures(page: Page, mode: 'ok' | 'fail' = 'ok'): Promise<Seen> {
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

async function setup(page: Page, track: Partial<Track> = {}): Promise<void> {
  await page.clock.install({ time: MORNING });
  const { name } = await registerViaUi(page);
  addOwls(name, 'waldkauz', 1);
  await flyFirstOwl(page, {
    from: HAMBURG,
    to: BERLIN,
    t0: MORNING - 30 * MINUTE,
    t1: MORNING + 10 * HOUR,
    ...track,
  });
}

test.describe('Version 3.0.0: Liveansicht', () => {
  // page.route only sees requests that do not pass a service worker (WebKit).
  test.use({ serviceWorkers: 'block' });

  test('Erst fragen, vorher keine Verbindung; Ablehnen lässt alles wie gewohnt', async ({
    page,
    guard,
  }) => {
    await setup(page);
    const seen = await servePictures(page);
    await page.goto('/app/eulen');
    const button = page.getByTestId('live-button');
    await expect(button).toHaveText('Liveansicht');
    await button.click();
    const consent = page.getByTestId('live-consent');
    await expect(consent.getByRole('heading', { name: 'Bevor du mitfliegst …' })).toBeVisible();
    await expect(consent).toContainText('Bundesamt für Kartographie und Geodäsie (BKG)');
    await expect(consent).toContainText('IP-Adresse');
    await expect(consent).toContainText('genau 28 Tage');
    await expect(consent.getByRole('button', { name: 'Liveansicht erlauben' })).toBeVisible();
    await expectAccessible(page, 'v300-live-consent');
    await consent.getByRole('button', { name: 'Lieber nicht' }).click();
    await expect(page.getByTestId('live-view')).toHaveCount(0);
    await expect(button).toBeFocused();
    expect(seen.urls).toEqual([]);
    expect(guard.liveRequests).toEqual([]);
    // Settings: nothing allowed.
    await page.goto('/app/einstellungen');
    await expect(page.getByTestId('live-settings')).toContainText('nicht erlaubt');
  });

  test('Erlaubt: Satellitenbild, Eule in der Mitte, Quellenvermerk; Widerruf', async ({
    page,
    guard,
  }) => {
    guard.allowLive = true;
    await setup(page);
    const seen = await servePictures(page);
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    await page.getByRole('button', { name: 'Liveansicht erlauben' }).click();
    const view = page.getByTestId('live-view');
    await expect(view).toHaveAttribute('data-state', 'running');
    await expect(view.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: /^Liveansicht: / })).toBeVisible();
    await expect(page.getByTestId('live-motion')).toContainText(
      /Helfer 1 fliegt mit 24 km\/h nach Südosten\./,
    );
    const credit = page.getByTestId('live-credit');
    await expect(credit).toContainText(
      'Europäische Union, enthält veränderte Copernicus Sentinel-Daten 2026',
    );
    await expect(credit.getByRole('link', { name: 'BKG' })).toHaveAttribute(
      'href',
      'https://www.bkg.bund.de',
    );
    // The owl sits exactly in the middle of the view.
    const stage = (await view.locator('.stage').boundingBox())!;
    const owl = (await view.locator('.owl').boundingBox())!;
    expect(Math.abs(owl.x + owl.width / 2 - (stage.x + stage.width / 2))).toBeLessThan(1.5);
    expect(Math.abs(owl.y + owl.height / 2 - (stage.y + stage.height / 2))).toBeLessThan(1.5);
    // One request: WMS 1.3.0 in EPSG:3035, no cookie, no referrer.
    expect(seen.urls).toHaveLength(1);
    const url = new URL(seen.urls[0]!);
    expect(url.origin + url.pathname).toBe(`https://${LIVE_HOST}/wms_sen2europe`);
    expect(url.searchParams.get('CRS')).toBe('EPSG:3035');
    expect(url.searchParams.get('LAYERS')).toBe('rgb');
    expect(seen.headers[0]!['cookie']).toBeUndefined();
    expect(seen.headers[0]!['referer']).toBeUndefined();
    await expectAccessible(page, 'v300-live-view');
    // Escape closes; next time no question.
    await page.keyboard.press('Escape');
    await expect(view).toHaveCount(0);
    await page.getByTestId('live-button').click();
    await expect(page.getByTestId('live-view')).toHaveAttribute('data-state', 'running');
    await page.getByRole('button', { name: 'Liveansicht schließen' }).click();
    // Withdrawn in the settings: asked again.
    await page.goto('/app/einstellungen');
    const settings = page.getByTestId('live-settings');
    await expect(settings).toContainText('bis');
    await settings.getByRole('button', { name: 'Zustimmung widerrufen' }).click();
    await expect(settings).toContainText('Zustimmung widerrufen.');
    await page.goto('/app/eulen');
    const before = seen.urls.length;
    await page.getByTestId('live-button').click();
    await expect(page.getByTestId('live-consent')).toBeVisible();
    expect(seen.urls).toHaveLength(before);
  });

  test('Nach 28 Tagen wird wieder gefragt', async ({ page, guard }) => {
    guard.allowLive = true;
    await setup(page);
    await servePictures(page);
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    await page.getByRole('button', { name: 'Liveansicht erlauben' }).click();
    await expect(page.getByTestId('live-view')).toHaveAttribute('data-state', 'running');
    const stored = await page.evaluate(() =>
      Object.entries(localStorage).filter(([key]) => key.startsWith('posteulen.live-consent.')),
    );
    expect(stored).toHaveLength(1);
    const after = Number(stored[0]![1]) - MORNING;
    expect(after).toBeGreaterThanOrEqual(28 * 24 * HOUR);
    expect(after).toBeLessThan(28 * 24 * HOUR + 10 * MINUTE);
    await page.keyboard.press('Escape');
    // The stored moment has passed.
    await page.evaluate(([key]) => localStorage.setItem(key!, String(Date.now() - 1)), stored[0]!);
    await page.getByTestId('live-button').click();
    await expect(page.getByTestId('live-consent')).toBeVisible();
  });

  test('Kein Knopf bei Nacht, über offenem Meer oder für Eulen zu Hause', async ({ page }) => {
    // Night: the same flight half a day later.
    await page.clock.install({ time: MORNING + 14 * HOUR });
    const { name } = await registerViaUi(page);
    addOwls(name, 'waldkauz', 1);
    await flyFirstOwl(page, {
      from: HAMBURG,
      to: BERLIN,
      t0: MORNING + 13 * HOUR,
      t1: MORNING + 23 * HOUR,
    });
    await page.goto('/app/eulen');
    await expect(page.locator('.owl-actions').first()).toBeVisible();
    await expect(page.getByTestId('live-button')).toHaveCount(0);
    await page.unroute('**/api/owls');
    // By day over the open North Sea: no pictures there, no button.
    await page.clock.setSystemTime(MORNING);
    await flyFirstOwl(page, {
      from: NORTH_SEA,
      to: NORTH_SEA_2,
      t0: MORNING - 10 * MINUTE,
      t1: MORNING + 10 * HOUR,
    });
    await page.goto('/app/eulen');
    await expect(page.locator('.owl-actions').first()).toBeVisible();
    await expect(page.getByTestId('live-button')).toHaveCount(0);
    await page.unroute('**/api/owls');
    // At home (no flight plan): none either.
    await page.goto('/app/eulen');
    await expect(page.locator('.owl-actions').first()).toBeVisible();
    await expect(page.getByTestId('live-button')).toHaveCount(0);
  });

  test('Bilder bleiben aus: freundlicher Hinweis, langsamer werdende Versuche', async ({
    page,
    guard,
  }) => {
    guard.allowLive = true;
    await setup(page);
    const seen = await servePictures(page, 'fail');
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    await page.getByRole('button', { name: 'Liveansicht erlauben' }).click();
    await expect(page.getByTestId('live-loading')).toContainText(
      'Die Satellitenbilder lassen auf sich warten',
    );
    expect(seen.urls).toHaveLength(1);
    // 10 seconds later the second try, then 20 seconds – never faster.
    await page.clock.runFor(9_000);
    expect(seen.urls).toHaveLength(1);
    await page.clock.runFor(2_500);
    await expect.poll(() => seen.urls.length).toBe(2);
    await page.clock.runFor(15_000);
    expect(seen.urls).toHaveLength(2);
    await page.clock.runFor(6_000);
    await expect.poll(() => seen.urls.length).toBe(3);
    // The failed answers count as console errors of the browser (status 503): expected here.
    guard.consoleErrors.length = 0;
  });

  test('Die Eule landet: die Liveansicht endet mit einem Hinweis', async ({ page, guard }) => {
    guard.allowLive = true;
    await setup(page, { t1: MORNING + 20_000 });
    await servePictures(page);
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    await page.getByRole('button', { name: 'Liveansicht erlauben' }).click();
    await expect(page.getByTestId('live-view')).toHaveAttribute('data-state', 'running');
    await page.clock.runFor(25_000);
    const ended = page.getByTestId('live-ended');
    await expect(ended).toHaveAttribute('data-reason', 'not_flying');
    await expect(ended).toContainText('Deine Eule ist gelandet');
    await ended.getByRole('button', { name: 'Zurück' }).click();
    await expect(page.getByTestId('live-view')).toHaveCount(0);
  });

  test('Auch in der Liste unter der Karte', async ({ page, guard }) => {
    guard.allowLive = true;
    await page.clock.install({ time: MORNING });
    await registerViaUi(page);
    await servePictures(page);
    await page.route('**/api/map', async (route) => {
      const response = await route.fetch();
      const json = (await response.json()) as Record<string, unknown>;
      json['flights'] = [
        {
          id: 'flight-test',
          owl: { name: 'Testeule', species: 'waldkauz' },
          purpose: 'letter',
          stops: [
            {
              name: 'Ben',
              type: 'deliver',
              status: 'pending',
              arrivesAt: MORNING + 10 * HOUR,
              lat: BERLIN.lat,
              lon: BERLIN.lon,
            },
          ],
          segments: [
            {
              kind: 'fly',
              t0: MORNING - 30 * MINUTE,
              t1: MORNING + 10 * HOUR,
              from: HAMBURG,
              to: BERLIN,
              e0: 400,
              e1: 100,
            },
          ],
        },
      ];
      await route.fulfill({ response, json });
    });
    await page.goto('/app/karte');
    const button = page.getByRole('button', { name: 'Liveansicht von Testeule' });
    await expect(button).toBeVisible();
    await button.click();
    await expect(page.getByTestId('live-consent')).toBeVisible();
  });
});
