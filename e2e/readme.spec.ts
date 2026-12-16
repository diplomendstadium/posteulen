/**
 * Screenshots for README.md and README.en.md (docs/readme/) and for the start page of the app
 * (web/assets/screens/, v3.1.1). Not part of the normal test run:
 *   POSTEULEN_README_SHOTS=1 npx playwright test e2e/readme.spec.ts --project=chromium-mobile
 *
 * Every picture is one phone screen (390 × 844, twice the pixels), in German and English: the
 * overview, letters, the map, the menagerie at its door and the live view in 3D. The live view
 * asks the real picture service of the BKG and the real Terrain Tiles – the only test that does,
 * and only here, on request (SPEC 8.14).
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { devices, type Page } from '@playwright/test';
import sharp from 'sharp';
import { expect, settle, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { addOwls, setGold } from './db-helpers.ts';
import { flyFirstOwl, MINUTE } from './live-helpers.ts';

const OUT = path.resolve('docs/readme');
const SCREENS = path.resolve('web/assets/screens');
/** A summer morning: no Christmas pictures, daylight over the Alps (08:00 UTC). */
const SUMMER = Date.UTC(2026, 5, 21, 8, 0);
/** v3.1.1: up the Lauterbrunnen valley towards the glaciers at its end, the owl above the valley. */
const VALLEY = {
  from: { lat: 46.64, lon: 7.903 },
  to: { lat: 46.53, lon: 7.906 },
  t0: SUMMER - 11 * MINUTE,
  t1: SUMMER + 29 * MINUTE,
};

test.skip(!process.env['POSTEULEN_README_SHOTS'], 'only on request');

function sql(query: string, ...params: (string | number)[]): void {
  const dir = process.env['POSTEULEN_E2E_DIR'] ?? '';
  const db = new DatabaseSync(path.join(dir, 'main', 'posteulen.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    db.prepare(query).run(...params);
  } finally {
    db.close();
  }
}

async function addContact(page: Page, name: string): Promise<void> {
  await page.goto('/app/adressbuch');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByText(/^Anfrage gespeichert\./)).toBeVisible();
}

async function write(page: Page, text: string, owl?: RegExp): Promise<void> {
  await page.goto('/app/adressbuch');
  await page.getByTestId('person-contact').getByRole('link', { name: 'Brief schreiben' }).click();
  await page.getByLabel('Text').fill(text);
  // v0.8.5: the owl choice appears by itself.
  const group = page.getByRole('group', { name: 'Welche Eule soll fliegen?' });
  await (owl ? group.getByRole('radio', { name: owl }) : group.getByRole('radio')).first().check();
  await page.getByRole('button', { name: 'Absenden' }).click();
  await expect(page.getByText('Die Eule ist losgeflogen.')).toBeVisible({ timeout: 30_000 });
}

type Language = 'de' | 'en';

/** One phone screen: PNG for the README (JPEG for photos), WebP for the start page. */
async function shot(page: Page, name: string, language: Language, photo = false): Promise<void> {
  await settle(page);
  const image = await page.screenshot();
  const file = `${name}${language === 'en' ? '-en' : ''}`;
  if (photo) {
    await sharp(image)
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(path.join(OUT, `${file}.jpg`));
  } else {
    await sharp(image)
      .png({ palette: true, quality: 85, compressionLevel: 9 })
      .toFile(path.join(OUT, `${file}.png`));
  }
  await sharp(image)
    .resize(480)
    .webp({ quality: 78 })
    .toFile(path.join(SCREENS, `${name}-${language}.webp`));
}

async function speak(page: Page, language: Language): Promise<void> {
  const flag = page.getByRole('button', {
    name: language === 'en' ? 'Switch to English' : 'Auf Deutsch umstellen',
  });
  if ((await flag.count()) > 0) await flag.first().click();
}

/** The same screen in German and English (German again afterwards). */
async function both(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  await ready();
  await shot(page, name, 'de');
  await speak(page, 'en');
  await ready();
  await shot(page, name, 'en');
  await speak(page, 'de');
}

test('README-Bilder', async ({ browser, page }) => {
  test.setTimeout(420_000);
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(SCREENS, { recursive: true });
  await sharp('images/Gruppenbild.png')
    .resize(960)
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(path.join(OUT, 'gruppenbild.jpg'));

  const anna = await registerViaUi(page, { name: 'Anna Federkiel' });
  const benContext = await browser.newContext({ locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const benPage = await benContext.newPage();
  const ben = await registerViaUi(benPage, {
    name: 'Ben Pergament',
    mapKeys: ['+', '+', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowRight'],
  });
  await addContact(page, ben.name);
  await addContact(benPage, anna.name);
  setGold(anna.name, 300);
  setGold(ben.name, 50);

  await write(
    benPage,
    'Liebe Anna,\ndie Äpfel im Garten sind endlich reif, und meine Leiheule hat heute früh schon zwei davon angepickt. Kommst du am Samstag vorbei? Ich backe Kuchen – mit Streuseln, versprochen!\nHerzlich, Ben',
  );

  // Anna: a loan owl waiting at home, and her own tawny owl, which will set off tired.
  await page.goto('/app/postamt/innen');
  await page.getByTestId('loan-offer').first().getByRole('button').click();
  await page.goto('/app/menagerie/innen');
  // v0.7.1: a purchase is confirmed first.
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Waldkauz kaufen' }).click();
  await page.getByLabel('Name (2–20 Zeichen)').fill('Fiete');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('heading', { name: 'Fiete', exact: true })).toBeVisible();
  sql("UPDATE owls SET energy = 90, energy_at = ? WHERE name = 'Fiete'", Date.now());

  // Ben's letter may need a while, even in the time-lapse.
  await expect(async () => {
    await page.goto('/app/briefe');
    await expect(page.getByRole('link', { name: /Ben Pergament/ })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 150_000 });
  await page.getByRole('link', { name: /Ben Pergament/ }).click();
  await expect(page.locator('li.letter')).toHaveCount(1, { timeout: 30_000 });
  await write(
    page,
    'Lieber Ben,\nSamstag passt wunderbar! Ich bringe Sahne mit und Fiete, meinen Waldkauz – er will sich bei deiner Eule für die angepickten Äpfel entschuldigen.\nBis bald, Anna',
    /Fiete/,
  );
  // The hint about notifications can be hidden until the next login (v0.3).
  await page.getByRole('button', { name: 'Ausblenden bis zur nächsten Anmeldung' }).click();
  await page.goto('/app/briefe');
  await page.getByRole('link', { name: /Ben Pergament/ }).click();
  await expect(page.locator('li.letter')).toHaveCount(2);
  // Plain parchment all year round (letters written in December would be Christmas ones).
  sql('UPDATE letters SET christmas = 0');
  await page.reload();
  await both(page, 'briefe', async () => {
    await expect(page.locator('li.letter')).toHaveCount(2);
    await page.locator('li.letter').first().scrollIntoViewIfNeeded();
  });

  // The map with Fiete on the way (v0.8.5: without flight paths).
  await page.goto('/app/karte');
  await expect(page.locator('[data-testid="map-owl"]').first()).toBeAttached({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Vergrößern' }).click();
  await both(page, 'karte', async () => {
    await expect(page.locator('[data-testid="map-owl"]').first()).toBeAttached();
  });

  // Overview and the door of the menagerie on a summer morning (pictures by season and light).
  const summer = await page.context().newPage();
  await summer.clock.install({ time: SUMMER });
  // The news vanish once shown: open the overview twice, so the tiles stand at the top.
  await summer.goto('/app');
  await expect(summer.locator('main a[href="/app/menagerie"]').first()).toBeVisible();
  await summer.reload();
  await both(summer, 'uebersicht', async () => {
    await expect(summer.locator('main a[href="/app/menagerie"]').first()).toBeVisible();
  });
  await summer.goto('/app/menagerie');
  await both(summer, 'menagerie', async () => {
    await expect(
      summer.locator('main .door, main [data-testid="place-door"]').first(),
    ).toBeVisible();
  });
  await summer.close();
  await benContext.close();
});

test('README-Bild der Liveansicht in 3D (echte Bilder und Höhen)', async ({ browser, guard }) => {
  test.setTimeout(240_000);
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(SCREENS, { recursive: true });
  guard.allowLive = true;
  const context = await browser.newContext({
    ...devices['Pixel 7'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'de-DE',
    timezoneId: 'Europe/Zurich',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.install({ time: SUMMER });
  const { name } = await registerViaUi(page, { name: 'Clara Schwinge' });
  addOwls(name, 'schneeeule', 1);
  sql(
    "UPDATE owls SET name = 'Smilla', sex = 'f' WHERE name = 'Helfer 1' AND owner_id = (SELECT id FROM users WHERE name_display = ?)",
    name,
  );
  await flyFirstOwl(page, VALLEY);
  for (const language of ['de', 'en'] as const) {
    await speak(page, language);
    await page.goto('/app/eulen');
    await page.getByTestId('live-button').click();
    const allow = page.getByRole('button', { name: /^(In 3D erlauben|Allow in 3D)$/ });
    if ((await allow.count()) > 0) await allow.click();
    const view = page.getByTestId('live-view');
    await expect(view).toHaveAttribute('data-drawn', '3d', { timeout: 90_000 });
    // Time for the picture and the heights of the first piece, and for the haze to settle.
    await page.waitForTimeout(8_000);
    await shot(page, 'liveansicht', language, true);
    await page.keyboard.press('Escape');
  }
  await context.close();
});
