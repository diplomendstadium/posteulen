import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Browser, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { hatchChicks, looksActive, setGold } from './db-helpers.ts';
import { expectAccessible } from './a11y-helpers.ts';
import { shoot } from './screenshot-helpers.ts';

/**
 * Version 2.0.1: the naming dialog asks for the owl just bought (SPEC 8.5, 9.2.3), the expected
 * arrival when giving an owl away (9.2.7), a gift button on every chick that hatched here (9.9),
 * the picture of the owl bazaar (9.13) and no world map before the kind of the instance is
 * known (16.6). Admin panel (password suggestion, signs of an intrusion): admin.spec.ts.
 */

function run(sql: string, ...params: (string | number | null)[]): void {
  const dir = process.env['POSTEULEN_E2E_DIR'];
  if (!dir) throw new Error('POSTEULEN_E2E_DIR is not set');
  const db = new DatabaseSync(path.join(dir, 'main', 'posteulen.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    db.prepare(sql).run(...params);
  } finally {
    db.close();
  }
}

/** Screenshots only from Chromium (as screenshots.spec.ts); the accessibility check everywhere. */
async function snap(page: Page, name: string): Promise<void> {
  if (test.info().project.name.startsWith('chromium')) await shoot(page, test.info(), name);
  else await expectAccessible(page, name);
}

async function addContact(page: Page, name: string): Promise<void> {
  await page.goto('/app/adressbuch');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByText(/^Anfrage gespeichert\./)).toBeVisible();
}

async function pair(browser: Browser, page: Page) {
  const anna = await registerViaUi(page);
  const otherContext = await browser.newContext({ locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const other = await otherContext.newPage();
  const ben = await registerViaUi(other);
  await addContact(page, ben.name);
  await addContact(other, anna.name);
  return { anna, ben, other, otherContext };
}

test.describe('Version 2.0.1', () => {
  test('Kauf: der Namensdialog fragt nach der gekauften Eule, nicht nach einer anderen', async ({
    page,
  }) => {
    const me = await registerViaUi(page);
    setGold(me.name, 300);
    // An owl from the bazaar still waits for its name.
    run(
      `INSERT INTO owls (id, owner_id, kind, species, sex, name, energy, energy_at, owned_since, created_at)
       SELECT ?, id, 'own', 'waldohreule', 'f', NULL, 100, 0, '2026-12-01', 0 FROM users WHERE name_display = ?`,
      crypto.randomUUID().replace(/-/g, '').slice(0, 22),
      me.name,
    );
    await page.goto('/app/menagerie/innen');
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Waldkauz kaufen' }).click();
    await expect(page).toHaveURL(/\/app\/eulen$/);
    await expect(
      page.getByRole('heading', { name: /Neuzugang heißen\? \(Waldkauz\)/ }),
    ).toBeVisible();
    await page.getByLabel('Name (2–20 Zeichen)').fill('Uhu');
    await page.getByRole('button', { name: 'Speichern' }).click();
    // Then the one from the bazaar.
    await expect(
      page.getByRole('heading', { name: /Neuzugang heißen\? \(Waldohreule\)/ }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Uhu', exact: true })).toBeVisible();
  });

  test('Eule verschenken: voraussichtliche Ankunft vorher und danach', async ({
    browser,
    page,
  }) => {
    const { anna, ben, otherContext } = await pair(browser, page);
    looksActive(anna.name);
    run(
      `INSERT INTO owls (id, owner_id, kind, species, sex, name, energy, energy_at, owned_since, created_at)
       SELECT ?, id, 'own', 'waldkauz', 'm', 'Geschenk', 100, 0, '2026-12-01', 0 FROM users WHERE name_display = ?`,
      crypto.randomUUID().replace(/-/g, '').slice(0, 22),
      anna.name,
    );
    await page.goto('/app/eulen');
    await page.getByRole('button', { name: 'Verschenken' }).click();
    await page.getByLabel('An').selectOption({ label: ben.name });
    const arrival = page.getByTestId('gift-arrival');
    await expect(arrival).toContainText(new RegExp(`^Ankunft bei ${ben.name}: ca\\. `));
    await snap(page, 'v201-verschenken-ankunft');
    await page.getByRole('button', { name: 'Verschenken' }).last().click();
    const notice = page.getByTestId('gift-notice');
    await expect(notice).toContainText(`Geschenk fliegt jetzt zu ${ben.name}.`);
    await expect(notice).toContainText(`Ankunft bei ${ben.name}: ca.`);
    // On the map until it has arrived (SPEC 9.2.7): backend/test/v201.test.ts.
    await otherContext.close();
  });

  test('Küken: Verschenken-Knopf an jedem eigenen Küken, ohne Geschenkregel', async ({
    browser,
    page,
  }) => {
    const { anna, ben, otherContext } = await pair(browser, page);
    // Not an active player: adult owls cannot be given away, chicks can.
    hatchChicks(anna.name, 'schleiereule', 1);
    await page.goto('/app/eulen');
    await page.getByLabel('Name (2–20 Zeichen)').fill('Flaum');
    await page.getByRole('button', { name: 'Speichern' }).click();
    const card = page.getByTestId('owl-card').filter({ hasText: 'Flaum' });
    await card.getByRole('button', { name: 'Verschenken' }).click();
    await page.getByLabel('An').selectOption({ label: ben.name });
    // v3.3.0: an owl that carries gold brings it (SPEC 9.9) – its arrival shows.
    await expect(page.getByTestId('carrier-choice').getByRole('radio').first()).toBeChecked();
    await expect(page.getByTestId('gift-arrival')).toContainText(`Ankunft bei ${ben.name}`);
    await page.getByRole('button', { name: 'Verschenken' }).last().click();
    await expect(page.getByTestId('owl-overlay')).toHaveAttribute('data-kind', 'departure');
    await expect(page.getByTestId('gift-notice')).toContainText(
      `bringt Flaum jetzt zu ${ben.name}.`,
    );
    await expect(page.getByTestId('owl-card').filter({ hasText: 'Flaum' })).toHaveCount(0);
    await page.getByTestId('owl-overlay').click();
    await snap(page, 'v201-kueken-verschenkt');
    await otherContext.close();
  });

  test('Eulenbasar: Bild der Jahreszeit oben unter der Überschrift', async ({ page }) => {
    await registerViaUi(page);
    await page.goto('/app/eulen/basar');
    const picture = page.getByTestId('place-image');
    await expect(picture).toHaveAttribute(
      'data-scene',
      /^bazaar(Christmas|Winter|EarlySpring|Spring|Summer|Autumn)(Day|Night)$/,
    );
    await expect(picture.locator('img')).toHaveAttribute('alt', /^Eulenbasar (bei Tag|bei Nacht)$/);
    const heading = await page.getByRole('heading', { name: 'Eulenbasar', level: 1 }).boundingBox();
    const box = await picture.boundingBox();
    const notice = await page.getByTestId('bazaar-closed').boundingBox();
    expect(box!.y).toBeGreaterThan(heading!.y);
    expect(box!.y).toBeLessThan(notice!.y);
    await snap(page, 'v201-basar');
    // English: the same picture with its English description.
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(picture.locator('img')).toHaveAttribute('alt', /^Owl bazaar (by day|at night)$/);
    await snap(page, 'v201-basar-en');
  });

  test('Tor-only: nie zuerst die Weltkarte als Hintergrund', async ({ page }) => {
    const maps: string[] = [];
    page.on('request', (request) => {
      if (/world-map[^/]*\.webp/.test(request.url())) maps.push(request.url());
    });
    await page.route('**/api/edition', (route) =>
      route.fulfill({ json: { torOnly: true }, headers: { 'cache-control': 'no-store' } }),
    );
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/tor-only/);
    await expect(page.locator('html')).not.toHaveClass(/edition-pending/);
    expect(
      await page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage),
    ).toMatch(/onion-pattern/);
    expect(maps).toEqual([]);
  });
});
