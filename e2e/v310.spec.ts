import type { Page } from '@playwright/test';
import { expect, LIVE_HOST, TERRAIN_HOST, test } from './fixtures.ts';
import { expectAccessible } from './a11y-helpers.ts';
import { borrowViaUi, registerViaUi } from './account-helpers.ts';
import { addOwls, fallIll } from './db-helpers.ts';
import {
  BERLIN,
  HOUR,
  MORNING,
  serveTerrain,
  servePictures,
  setup,
  ZUGSPITZE,
} from './live-helpers.ts';

/**
 * Version 3.1.0: the live view in 3D (SPEC 8.14) – a second consent for the heights, nothing
 * asked for before it, 2D at any time and by itself without WebGL or heights, everything given
 * back on closing and in the background; a flight past the Zugspitze, over flat land and over
 * the sea. And: letter drafts (8.4), the picture of an owl that fell ill (8.13, 9.8).
 */

/** Counts the WebGL contexts given back (three.js `forceContextLoss`, the probe of WebGL). */
async function countContextLoss(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __lost: number };
    w.__lost = 0;
    const prototype = WebGL2RenderingContext.prototype as unknown as {
      getExtension(this: WebGL2RenderingContext, name: string): unknown;
    };
    const original = prototype.getExtension;
    prototype.getExtension = function (this: WebGL2RenderingContext, name: string) {
      const extension = original.call(this, name) as WEBGL_lose_context | null;
      if (name === 'WEBGL_lose_context' && extension) {
        const lose = extension.loseContext.bind(extension);
        extension.loseContext = () => {
          w.__lost += 1;
          lose();
        };
      }
      return extension;
    };
  });
}

/**
 * WebKit: Playwright's screenshot adds a style element of its own, which the CSP of the app
 * rightly refuses – a message of the test tool, not of the app.
 */
function screenshotNoise(guard: { consoleErrors: string[] }): void {
  const noise = [
    "Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src directive of the Content Security Policy.",
    'CSP violation: style-src-elem inline',
  ];
  const kept = guard.consoleErrors.filter((message) => !noise.includes(message));
  guard.consoleErrors.length = 0;
  guard.consoleErrors.push(...kept);
}

const lost = (page: Page) => page.evaluate(() => (window as unknown as { __lost: number }).__lost);

/** Flight east past the made-up Zugspitze: the owl a few kilometres before the summit. */
const ALPS = {
  from: { lat: ZUGSPITZE.lat, lon: 10.7 },
  to: { lat: ZUGSPITZE.lat, lon: 11.27 },
  t0: MORNING - Math.round(0.4 * 1.5 * HOUR),
  t1: MORNING + Math.round(0.6 * 1.5 * HOUR),
};

// The live view is drawn without a graphics card here: some tests take 30 to 45 s even alone and
// ran into the default limit of 60 s in the full parallel run.
test.describe.configure({ timeout: 120_000 });

test.describe('Version 3.1.0: Liveansicht in 3D', () => {
  // page.route only sees requests that do not pass a service worker (WebKit).
  test.use({ serviceWorkers: 'block' });

  test('Vor der Zustimmung keine Anfrage; „Nur 2D“ fragt nie nach Höhen', async ({
    page,
    guard,
  }) => {
    await setup(page);
    await servePictures(page);
    const heights = await serveTerrain(page);
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    const consent = page.getByTestId('live-consent');
    await expect(consent).toContainText('Bundesamt für Kartographie und Geodäsie (BKG)');
    await expect(consent).toContainText('Amazon Web Services (AWS)');
    await expect(consent).toContainText('Server von Amazon in den USA');
    await expect(consent.getByRole('button', { name: 'In 3D erlauben' })).toBeFocused();
    await expect(consent.getByRole('button', { name: 'Nur 2D erlauben' })).toBeVisible();
    await expect(consent.getByRole('button', { name: 'Lieber nicht' })).toBeVisible();
    await expectAccessible(page, 'v310-live-consent');
    expect(guard.liveRequests).toEqual([]);
    expect(guard.terrainRequests).toEqual([]);

    guard.allowLive = true;
    await consent.getByRole('button', { name: 'Nur 2D erlauben' }).click();
    const view = page.getByTestId('live-view');
    await expect(view).toHaveAttribute('data-state', 'running');
    await expect(view).toHaveAttribute('data-mode', '2d');
    await expect(page.getByTestId('live-credit')).not.toContainText('Terrain Tiles');
    // Switching to 3D asks first – still no request for heights.
    await page.getByRole('button', { name: '3D: Ansicht mit Bergen und Tälern' }).click();
    const ask = page.getByTestId('live-terrain-consent');
    await expect(ask).toBeVisible();
    await expect(ask).toContainText('Amazon Web Services (AWS)');
    await expect(ask.getByRole('button', { name: '3D erlauben' })).toBeFocused();
    await ask.getByRole('button', { name: 'Lieber nicht' }).click();
    await expect(ask).toHaveCount(0);
    await expect(view).toHaveAttribute('data-mode', '2d');
    await page.clock.runFor(3_000);
    expect(heights.urls).toEqual([]);
    expect(guard.terrainRequests).toEqual([]);
    // Settings: pictures allowed, heights not.
    await page.keyboard.press('Escape');
    await page.goto('/app/einstellungen');
    const settings = page.getByTestId('live-settings');
    await expect(settings).toContainText('bis');
    await expect(page.getByTestId('live-settings-terrain')).toHaveCount(0);
    expect(guard.terrainRequests).toEqual([]);
  });

  test('In 3D: Höhen und Bild direkt vom Anbieter, Eule etwas unter der Mitte, alles wird freigegeben', async ({
    page,
    guard,
  }, testInfo) => {
    guard.allowLive = true;
    await countContextLoss(page);
    await setup(page, ALPS);
    const pictures = await servePictures(page);
    const heights = await serveTerrain(page);
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    await page.getByRole('button', { name: 'In 3D erlauben' }).click();
    const view = page.getByTestId('live-view');
    await expect(view).toHaveAttribute('data-state', 'running', { timeout: 30_000 });
    await expect(view).toHaveAttribute('data-drawn', '3d', { timeout: 30_000 });
    await expect(view).toHaveAttribute('data-mode', '3d');
    await expect(page.getByTestId('live-owl')).toHaveAttribute('aria-label', /^Helfer 1 im Flug$/);
    // Height tiles of zoom 12 from the bucket, without cookies or referrer.
    expect(heights.urls.length).toBeGreaterThan(4);
    for (const url of heights.urls)
      expect(url).toMatch(
        new RegExp(`^https://${TERRAIN_HOST.replaceAll('.', '\\.')}/terrarium/12/\\d+/\\d+\\.png$`),
      );
    for (const headers of [...heights.headers, ...pictures.headers]) {
      expect(headers['cookie']).toBeUndefined();
      expect(headers['referer']).toBeUndefined();
    }
    expect(new Set(heights.urls).size).toBe(heights.urls.length);
    expect(pictures.urls.every((url) => url.startsWith(`https://${LIVE_HOST}/`))).toBe(true);
    // The owl a little below the middle (58 % of the height).
    const stage = (await view.locator('.stage').boundingBox())!;
    const owl = (await view.locator('.owl').boundingBox())!;
    expect(Math.abs(owl.x + owl.width / 2 - (stage.x + stage.width / 2))).toBeLessThan(1.5);
    expect(Math.abs(owl.y + owl.height / 2 - (stage.y + stage.height * 0.58))).toBeLessThan(2);
    const credit = page.getByTestId('live-credit');
    await expect(credit).toContainText('Höhen: Terrain Tiles (Mapzen, AWS)');
    await expect(credit.getByRole('link', { name: 'alle Quellen' })).toHaveAttribute(
      'href',
      'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
    );
    // The terrain is drawn: the WebGL canvas shows more than one colour.
    await page.clock.runFor(2_000);
    await page.screenshot({ path: testInfo.outputPath('zugspitze.png'), caret: 'initial' });
    await expectAccessible(page, 'v310-live-3d');

    // In the background: no frames, no requests, the graphics card is given back.
    const lostBefore = await lost(page);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await lost(page)).toBeGreaterThan(lostBefore);
    await expect(view).toHaveAttribute('data-drawn', '2d');
    const counts = [pictures.urls.length, heights.urls.length];
    await page.clock.runFor(20_000);
    expect([pictures.urls.length, heights.urls.length]).toEqual(counts);
    // Back: 3D again from what is there – no new request needed.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(view).toHaveAttribute('data-drawn', '3d', { timeout: 30_000 });

    // 2D at any time, and back.
    await page.getByRole('button', { name: '2D: flache Ansicht von oben' }).click();
    await expect(view).toHaveAttribute('data-drawn', '2d');
    await expect(credit).not.toContainText('Terrain Tiles');
    await page.getByRole('button', { name: '3D: Ansicht mit Bergen und Tälern' }).click();
    await expect(view).toHaveAttribute('data-drawn', '3d', { timeout: 30_000 });

    // Closing: everything stops, the context is given back.
    const lostOpen = await lost(page);
    await page.getByRole('button', { name: 'Liveansicht schließen' }).click();
    await expect(view).toHaveCount(0);
    expect(await lost(page)).toBeGreaterThan(lostOpen);
    expect(await page.locator('canvas').count()).toBe(0);
    const closed = [pictures.urls.length, heights.urls.length];
    await page.clock.runFor(30_000);
    expect([pictures.urls.length, heights.urls.length]).toEqual(closed);

    // Next time 3D at once; revoking only the heights keeps the pictures (in 2D).
    await page.goto('/app/einstellungen');
    const terrain = page.getByTestId('live-settings-terrain');
    await expect(terrain).toContainText('Amazon Web Services (AWS)');
    await page.getByRole('button', { name: 'Nur die Höhendaten widerrufen' }).click();
    await expect(page.getByTestId('live-settings')).toContainText('Höhendaten widerrufen.');
    await page.goto('/app/eulen');
    const before = heights.urls.length;
    await page.getByTestId('live-button').click();
    await expect(page.getByTestId('live-view')).toHaveAttribute('data-mode', '2d');
    await expect(page.getByTestId('live-view')).toHaveAttribute('data-state', 'running');
    await page.clock.runFor(5_000);
    expect(heights.urls).toHaveLength(before);
    screenshotNoise(guard);
  });

  test('Ohne Höhen geht es flach weiter', async ({ page, guard }) => {
    guard.allowLive = true;
    await setup(page, ALPS);
    await servePictures(page);
    const heights = await serveTerrain(page, 'fail');
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    await page.getByRole('button', { name: 'In 3D erlauben' }).click();
    const view = page.getByTestId('live-view');
    await expect(page.getByTestId('live-fallback')).toHaveText(
      'Für diese Gegend kommen gerade keine Höhendaten. Deine Eule fliegt in der flachen Ansicht weiter.',
      { timeout: 30_000 },
    );
    await expect(view).toHaveAttribute('data-state', 'running');
    await expect(view).toHaveAttribute('data-mode', '2d');
    await expect(view).toHaveAttribute('data-drawn', '2d');
    expect(heights.urls.length).toBeGreaterThan(0);
    // No new tries in 2D.
    const tried = heights.urls.length;
    await page.clock.runFor(30_000);
    expect(heights.urls).toHaveLength(tried);
    // The refused tiles count as console errors of the browser (status 403): expected here.
    guard.consoleErrors.length = 0;
  });

  test('Ohne WebGL bleibt die Ansicht flach, ohne Anfrage nach Höhen', async ({ page, guard }) => {
    guard.allowLive = true;
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        kind: string,
        ...rest: unknown[]
      ) {
        if (kind === 'webgl2' || kind === 'webgl') return null;
        return (original as (...args: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof original;
    });
    await setup(page, ALPS);
    await servePictures(page);
    const heights = await serveTerrain(page);
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    await page.getByRole('button', { name: 'In 3D erlauben' }).click();
    await expect(page.getByTestId('live-fallback')).toContainText(
      'Dieses Gerät kann die Ansicht in 3D leider nicht zeichnen.',
    );
    const view = page.getByTestId('live-view');
    await expect(view).toHaveAttribute('data-state', 'running');
    await expect(view).toHaveAttribute('data-mode', '2d');
    await page.clock.runFor(5_000);
    expect(heights.urls).toEqual([]);
  });

  for (const [label, track] of [
    [
      'Flachland',
      { from: { lat: 52.3, lon: 12.6 }, to: BERLIN, t0: MORNING - HOUR, t1: MORNING + 2 * HOUR },
    ],
    [
      'Meer',
      {
        from: { lat: 54.5, lon: 10.3 },
        to: { lat: 54.65, lon: 10.9 },
        t0: MORNING - HOUR,
        t1: MORNING + 4 * HOUR,
      },
    ],
  ] as const) {
    test(`In 3D über ${label}`, async ({ page, guard }, testInfo) => {
      guard.allowLive = true;
      await setup(page, track);
      await servePictures(page);
      await serveTerrain(page);
      await page.goto('/app/eulen');
      await page.getByTestId('live-button').click();
      await page.getByRole('button', { name: 'In 3D erlauben' }).click();
      const view = page.getByTestId('live-view');
      await expect(view).toHaveAttribute('data-drawn', '3d', { timeout: 30_000 });
      await page.clock.runFor(10_000);
      await expect(view).toHaveAttribute('data-drawn', '3d');
      await page.screenshot({ path: testInfo.outputPath(`${label}.png`), caret: 'initial' });
      await page.getByRole('button', { name: 'Liveansicht schließen' }).click();
      await expect(view).toHaveCount(0);
      screenshotNoise(guard);
    });
  }
});

test.describe('Version 3.1.0: Entwürfe und kranke Eulen', () => {
  async function addContact(page: Page, name: string): Promise<void> {
    await page.goto('/app/adressbuch');
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Hinzufügen' }).click();
    await expect(page.getByText(/^Anfrage gespeichert\./)).toBeVisible();
  }

  test('Als Entwurf speichern, beim nächsten Mal wieder da, Absenden löscht ihn', async ({
    browser,
    page,
  }) => {
    const bodies: string[] = [];
    page.on('request', (request) => {
      const body = request.postData();
      if (body) bodies.push(body);
    });
    const anna = await registerViaUi(page);
    const otherContext = await browser.newContext({ locale: 'de-DE' });
    const other = await otherContext.newPage();
    const ben = await registerViaUi(other);
    await addContact(page, ben.name);
    await addContact(other, anna.name);
    await otherContext.close();
    await borrowViaUi(page);
    const write = async () => {
      await page.goto('/app/adressbuch');
      await page
        .getByTestId('person-contact')
        .getByRole('link', { name: 'Brief schreiben' })
        .click();
    };

    await write();
    const field = page.getByLabel('Text');
    const secret = 'Halb fertiger Brief über den Eulenturm';
    await field.fill(secret);
    await page.getByTestId('draft-save').click();
    await expect(page.getByTestId('draft-note')).toContainText('gespeichert');
    // Only ciphertext reached the server.
    expect(bodies.some((body) => body.includes('Eulenturm'))).toBe(false);

    // Away and back: the draft is on the desk again.
    await page.goto('/app');
    await write();
    await expect(field).toHaveValue(secret);
    await expect(page.getByTestId('draft-note')).toContainText('liegt wieder auf dem Schreibtisch');
    // A new draft replaces it; throwing it away empties the field.
    await field.fill(`${secret} – zweite Fassung`);
    await page.getByTestId('draft-save').click();
    await page.reload();
    await expect(field).toHaveValue(`${secret} – zweite Fassung`);
    await page.getByTestId('draft-discard').click();
    await expect(field).toHaveValue('');
    await page.reload();
    await expect(page.getByText(/Ankunft bei/).first()).toBeVisible();
    await expect(field).toHaveValue('');
    await expect(page.getByTestId('draft-note')).toHaveCount(0);

    // Saved once more, then sent: gone.
    await field.fill('Jetzt aber wirklich.');
    await page.getByTestId('draft-save').click();
    await expect(page.getByTestId('draft-note')).toBeVisible();
    await page.getByRole('button', { name: 'Absenden' }).click();
    await expect(page.getByText('Die Eule ist losgeflogen.')).toBeVisible({ timeout: 30_000 });
    await page.goto('/app');
    await write();
    await expect(page.getByLabel('Text')).toHaveValue('');
    await expect(page.getByTestId('draft-note')).toHaveCount(0);
  });

  test('Eine kranke Eule zeigt sich beim nächsten Besuch mit ihrem Bild', async ({ page }) => {
    const me = await registerViaUi(page);
    addOwls(me.name, 'waldkauz', 1);
    const name = fallIll(me.name);
    await page.goto('/app');
    const overlay = page.getByTestId('owl-overlay');
    // The Explainer Bear's welcome letter may land first: its owl is closed, the ill one follows.
    await expect(async () => {
      if ((await overlay.getAttribute('data-kind')) === 'arrival')
        await page.keyboard.press('Escape');
      await expect(overlay).toHaveAttribute('data-kind', /^sick/, { timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await expect(overlay).toContainText(
      `${name} ist krank geworden und wird jetzt in der Rettungsstation gepflegt`,
    );
    await expect(overlay.getByRole('img')).toHaveAttribute('alt', /Waldkauz/);
    const sick = page.locator('[data-testid="owl-overlay"][data-kind^="sick"]');
    await page.keyboard.press('Escape');
    await expect(sick).toHaveCount(0);
    // Shown once.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(sick).toHaveCount(0);
  });
});
