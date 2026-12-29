import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { simulate } from '@posteulen/shared/game/flight.ts';
import { expect, LIVE_HOST, test } from './fixtures.ts';
import {
  BERLIN,
  HOUR,
  MINUTE,
  MORNING,
  servePictures,
  serveTerrain,
  setup,
  type Track,
} from './live-helpers.ts';

/**
 * Version 3.3.0: the 3D live view on every screen (SPEC 8.14) – no edge of the loaded ground in
 * the corners of wide windows (16:9, 21:9, 32:9, full screen, a phone held across), the land in
 * the style of the map while the satellite pictures do not come and the pictures fading in once
 * they do, and the round of a short leg (SPEC 9.4.7) seen from the owl.
 */

const FLAT: Track = {
  from: { lat: 52.3, lon: 12.6 },
  to: BERLIN,
  t0: MORNING - HOUR,
  t1: MORNING + 2 * HOUR,
};

/** The colour of the stage at a point (CSS pixels from its top left corner). */
async function stageColours(page: Page, points: readonly { x: number; y: number }[]) {
  const stage = (await page.getByTestId('live-view').locator('.stage').boundingBox())!;
  const shot = await page.screenshot({ caret: 'initial' });
  const { data, info } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
  const scale = info.width / (page.viewportSize()?.width ?? info.width);
  return points.map(({ x, y }) => {
    const px = Math.round((stage.x + x) * scale);
    const py = Math.round((stage.y + y) * scale);
    const i = (py * info.width + px) * info.channels;
    return { r: data[i]!, g: data[i + 1]!, b: data[i + 2]! };
  });
}

/** Points near the four corners of the stage (inside, clear of the compass and the buttons). */
async function corners(page: Page) {
  const stage = (await page.getByTestId('live-view').locator('.stage').boundingBox())!;
  const inset = 6;
  return [
    { x: inset, y: stage.height * 0.35 },
    { x: stage.width - inset, y: stage.height * 0.35 },
    { x: inset, y: stage.height - inset - 60 },
    { x: stage.width - inset, y: stage.height - inset - 60 },
  ];
}

async function open3d(page: Page): Promise<void> {
  await page.goto('/app/eulen');
  await page.getByTestId('live-button').click();
  await page.getByRole('button', { name: 'In 3D erlauben' }).click();
  const view = page.getByTestId('live-view');
  await expect(view).toHaveAttribute('data-drawn', '3d', { timeout: 30_000 });
}

/**
 * WebKit: Playwright's screenshot adds a style element of its own, which the CSP of the app
 * rightly refuses – a message of the test tool, not of the app.
 */
function screenshotNoise(guard: { consoleErrors: string[] }): void {
  const kept = guard.consoleErrors.filter(
    (message) => !/style-src|stylesheet because its hash/.test(message),
  );
  guard.consoleErrors.length = 0;
  guard.consoleErrors.push(...kept);
}

// The live view is drawn without a graphics card here: some tests take 30 to 45 s even alone and
// ran into the default limit of 60 s in the full parallel run.
test.describe.configure({ timeout: 120_000 });

test.describe('Version 3.3.0: Liveansicht in 3D', () => {
  test.use({ serviceWorkers: 'block' });

  for (const [label, width, height] of [
    ['16:9', 1600, 900],
    ['21:9', 1680, 720],
    ['32:9', 1600, 450],
    ['Vollbild 2560 × 1440', 2560, 1440],
    ['Handy quer', 844, 390],
  ] as const) {
    test(`Keine Kante in den Ecken: ${label}`, async ({ page, guard, browserName }, testInfo) => {
      test.skip(browserName !== 'chromium', 'Pixel des WebGL-Bildes einmal genügen');
      guard.allowLive = true;
      await page.setViewportSize({ width, height });
      await setup(page, FLAT);
      await servePictures(page);
      await serveTerrain(page);
      await open3d(page);
      await page.clock.runFor(3_000);
      await page.screenshot({ path: testInfo.outputPath(`${label}.png`), caret: 'initial' });
      // The test picture is plain green: every corner shows it (hazy in the distance), none the
      // blue-grey of the haze where the loaded ground would end.
      for (const colour of await stageColours(page, await corners(page))) {
        expect(colour.g).toBeGreaterThan(colour.b + 8);
        expect(colour.g).toBeGreaterThan(colour.r + 8);
        // Not the dark ground of the stage either (nothing drawn there).
        expect(colour.g).toBeGreaterThan(90);
      }
      screenshotNoise(guard);
    });
  }

  test('Ohne Satellitenbilder: das Gelände wie auf der Karte, die Bilder blenden sich ein', async ({
    page,
    guard,
    browserName,
  }, testInfo) => {
    test.skip(browserName !== 'chromium', 'Pixel des WebGL-Bildes einmal genügen');
    guard.allowLive = true;
    await page.setViewportSize({ width: 1440, height: 900 });
    await setup(page, FLAT);
    const pictures = await servePictures(page, 'fail');
    await serveTerrain(page);
    await open3d(page);
    const view = page.getByTestId('live-view');
    await expect(view).toHaveAttribute('data-state', 'running');
    await expect(page.getByTestId('live-loading')).toHaveCount(0);
    await page.clock.runFor(2_000);
    await expect(page.getByTestId('live-slow')).toHaveText(
      'Die Satellitenbilder lassen auf sich warten – bis dahin siehst du das Gelände wie auf der Karte. Sobald sie da sind, blenden sie sich von selbst ein.',
    );
    await page.screenshot({ path: testInfo.outputPath('karte.png'), caret: 'initial' });
    const stage = (await view.locator('.stage').boundingBox())!;
    const middle = [{ x: stage.width / 2, y: stage.height * 0.8 }];
    // Parchment of the map: warm, light.
    const [paper] = await stageColours(page, middle);
    expect(paper!.r).toBeGreaterThan(paper!.b + 15);
    expect(paper!.r).toBeGreaterThan(170);
    // The pictures come back: the next try brings them, they fade in.
    await page.unroute(`https://${LIVE_HOST}/**`);
    await servePictures(page);
    const tries = pictures.urls.length;
    await page.clock.runFor(30_000);
    await expect(page.getByTestId('live-slow')).toHaveCount(0);
    await page.clock.runFor(2_000);
    await page.screenshot({ path: testInfo.outputPath('bild.png'), caret: 'initial' });
    const [green] = await stageColours(page, middle);
    expect(green!.g).toBeGreaterThan(green!.r + 15);
    expect(tries).toBeGreaterThan(0);
    // The refused pictures count as console errors of the browser (status 503): expected here.
    guard.consoleErrors.length = 0;
  });

  test('Die Runde einer kurzen Strecke: die Landschaft dreht sich mit, die Ecken bleiben', async ({
    page,
    guard,
    browserName,
  }, testInfo) => {
    test.skip(browserName !== 'chromium', 'Pixel des WebGL-Bildes einmal genügen');
    guard.allowLive = true;
    await page.setViewportSize({ width: 1600, height: 900 });
    await setup(page, FLAT);
    // Instead of the straight flight: a letter to the neighbour on the same spot – five minutes
    // in the air on a round about home (SPEC 9.4.7), started a minute ago.
    const round = simulate(
      { speedKmh: 25, maxEnergy: 400, mode: 'adult', recoveryPerHour: 10, minLegMinutes: 5 },
      { at: MORNING - MINUTE, position: BERLIN, energy: 400 },
      [{ index: 0, point: BERLIN }],
      { isLand: () => true, isDay: () => true },
    );
    await page.unroute('**/api/owls');
    await page.route('**/api/owls', async (route) => {
      const response = await route.fetch();
      const json = (await response.json()) as { owls: { live?: unknown }[] };
      if (json.owls[0]) json.owls[0].live = { segments: round.segments };
      await route.fulfill({ response, json });
    });
    await servePictures(page);
    await serveTerrain(page);
    await open3d(page);
    const motion = page.getByTestId('live-motion');
    await expect(motion).toContainText('mit 25 km/h');
    // v3.3.1: the first pictures fade in (0.9 s, SPEC 8.14) – under full load of the parallel run
    // they can take a few frames longer; the corners are judged once they are there.
    const green = (colour: { g: number; b: number }) => colour.g > colour.b + 8 && colour.g > 90;
    for (let frame = 0; frame < 20; frame++) {
      if ((await stageColours(page, await corners(page))).every(green)) break;
      await page.clock.runFor(500);
    }
    const directions = new Set<string>();
    for (let step = 0; step < 6; step++) {
      directions.add((await motion.textContent()) ?? '');
      for (const colour of await stageColours(page, await corners(page))) {
        expect(colour.g).toBeGreaterThan(colour.b + 8);
        expect(colour.g).toBeGreaterThan(90);
      }
      await page.screenshot({ path: testInfo.outputPath(`runde-${step}.png`), caret: 'initial' });
      // Half a minute on (timers at once), then a few frames for the picture.
      await page.clock.fastForward(30_000);
      await page.clock.runFor(1_000);
    }
    // Over three minutes the owl turns through several directions – always at its 25 km/h.
    expect(directions.size).toBeGreaterThanOrEqual(3);
    for (const text of directions) expect(text).toContain('mit 25 km/h');
    screenshotNoise(guard);
  });
});
