import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Browser, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { addOwls } from './db-helpers.ts';

/**
 * Version 3.3.0: "Fehlerbericht senden" below a letter this device cannot show (SPEC 8.4.3) –
 * only for a failure on this device, a new attempt first, a consent dialog with every value,
 * "Abbrechen" sends nothing, one report per side, never the letter or a name in it.
 */

const CANARY = 'Kanarienvogel-Geheimtext-4711';
const LETTER = `Liebe Grüße aus dem Eulenturm. ${CANARY} Bis bald!`;

function query<T>(sql: string, ...params: (string | number | Uint8Array)[]): T[] {
  const dir = process.env['POSTEULEN_E2E_DIR'];
  if (!dir) throw new Error('POSTEULEN_E2E_DIR is not set');
  const db = new DatabaseSync(path.join(dir, 'main', 'posteulen.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    return db.prepare(sql).all(...params) as T[];
  } finally {
    db.close();
  }
}

const idOf = (name: string): string =>
  query<{ id: string }>('SELECT id FROM users WHERE name_display = ?', name)[0]!.id;

async function addContact(page: Page, name: string): Promise<void> {
  await page.goto('/app/adressbuch');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByText(/^Anfrage gespeichert\./)).toBeVisible();
}

/** Carla writes Ben a letter; it is delivered. */
async function setUp(browser: Browser, page: Page) {
  const context = await browser.newContext({ locale: 'de-DE' });
  const carlaPage = await context.newPage();
  const ben = await registerViaUi(page);
  const carla = await registerViaUi(carlaPage);
  await addContact(page, carla.name);
  await addContact(carlaPage, ben.name);
  addOwls(carla.name, 'waldkauz', 1);
  await carlaPage.goto(`/app/briefe/${idOf(ben.name)}`);
  await carlaPage.getByLabel('Text').fill(LETTER);
  const group = carlaPage.getByRole('group', { name: 'Welche Eule soll fliegen?' });
  await group.getByRole('radio', { name: /Helfer 1/ }).check();
  await carlaPage.getByRole('button', { name: 'Absenden' }).click();
  await expect(carlaPage.getByText('Die Eule ist losgeflogen.')).toBeVisible({ timeout: 30_000 });
  const letterOf = () =>
    query<{ id: string; status: string; ciphertext: Uint8Array }>(
      'SELECT id, status, ciphertext FROM letters WHERE sender_id = ? AND recipient_id = ?',
      idOf(carla.name),
      idOf(ben.name),
    )[0];
  await expect.poll(() => letterOf()?.status, { timeout: 60_000 }).toBe('delivered');
  return { ben, carla, context, carlaPage, letter: letterOf()! };
}

/** One byte of the sealed letter changed on the server: nobody can open it any more. */
function damage(id: string, original: Uint8Array): void {
  const broken = Uint8Array.from(original);
  broken[40] = broken[40]! ^ 0xff;
  query('UPDATE letters SET ciphertext = ? WHERE id = ?', broken, id);
}

const reports = () => query<{ n: number }>('SELECT COUNT(*) AS n FROM diagnosis_reports')[0]!.n;

test.describe('Fehlerbericht zu einem unlesbaren Brief (SPEC 8.4.3)', () => {
  test.beforeEach(({ browserName }, testInfo) => {
    test.skip(
      browserName !== 'chromium' || testInfo.project.name !== 'chromium-desktop',
      'ein Durchlauf',
    );
  });

  test('erneuter Versuch, Einwilligung mit allen Werten, Abbrechen, Senden, einmal pro Seite', async ({
    browser,
    page,
  }) => {
    test.slow();
    const { ben, carla, context, carlaPage, letter } = await setUp(browser, page);
    const carlaId = idOf(carla.name);
    // While the letter is fine there is no button.
    await page.goto(`/app/briefe/${carlaId}`);
    await expect(page.getByText(CANARY)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Fehlerbericht senden' })).toHaveCount(0);

    damage(letter.id, letter.ciphertext);
    await page.reload();
    await expect(page.getByText(/so nass geworden/)).toBeVisible({ timeout: 30_000 });
    const before = reports();
    await page.getByRole('button', { name: 'Fehlerbericht senden' }).click();
    const dialog = page.getByRole('dialog', { name: 'Fehlerbericht senden' });
    await expect(dialog).toBeVisible({ timeout: 40_000 });
    await expect(dialog).toContainText('Deine Nachrichteninhalte und Anhänge werden dabei niemals');
    await expect(dialog).toContainText('nach 30 Tagen automatisch gelöscht');
    // Every value of exactly this report, by topic.
    await dialog.getByText('Alle Angaben dieses Berichts ansehen').click();
    await dialog.getByText('Fehler', { exact: true }).click();
    await expect(dialog.getByText('Fehlercode', { exact: true })).toBeVisible();
    await expect(dialog.getByText('decrypt', { exact: true }).first()).toBeVisible();
    await dialog.getByText('Erneuter Versuch', { exact: true }).click();
    await expect(dialog.getByText('Abgleich des Kontakt-Tresors', { exact: true })).toBeVisible();
    const shown = (await dialog.textContent()) ?? '';
    for (const secret of [CANARY, letter.id, ben.name, carla.name, carlaId])
      expect(shown).not.toContain(secret);
    // No free text field.
    await expect(dialog.locator('textarea, input[type="text"]')).toHaveCount(0);

    // "Abbrechen" sends nothing.
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(dialog).toBeHidden();
    expect(reports()).toBe(before);

    // Again – now sent: consent only for this one.
    await page.getByRole('button', { name: 'Fehlerbericht senden' }).click();
    await expect(dialog).toBeVisible({ timeout: 40_000 });
    await dialog.getByRole('button', { name: 'Fehlerbericht senden' }).click();
    await expect(page.getByTestId('diagnosis-sent')).toContainText('Danke!');
    expect(reports()).toBe(before + 1);
    const stored = JSON.stringify(query('SELECT * FROM diagnosis_reports'));
    for (const secret of [CANARY, letter.id, idOf(ben.name), carlaId, ben.name, carla.name])
      expect(stored).not.toContain(secret);
    // After a reload: a hint instead of the button.
    await page.reload();
    await expect(page.getByTestId('diagnosis-already')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Fehlerbericht senden' })).toHaveCount(0);

    // The sender's own copy cannot be opened either – her own report, same case.
    await carlaPage.goto(`/app/briefe/${idOf(ben.name)}`);
    await expect(carlaPage.getByText('Die Eule hat den Brief unterwegs verloren.')).toBeVisible({
      timeout: 30_000,
    });
    await carlaPage.getByRole('button', { name: 'Fehlerbericht senden' }).click();
    const hers = carlaPage.getByRole('dialog', { name: 'Fehlerbericht senden' });
    await expect(hers).toBeVisible({ timeout: 40_000 });
    await hers.getByRole('button', { name: 'Fehlerbericht senden' }).click();
    await expect(carlaPage.getByTestId('diagnosis-sent')).toBeVisible();
    const cases = query<{ case_id: string; n: number }>(
      'SELECT case_id, COUNT(*) AS n FROM diagnosis_reports GROUP BY case_id ORDER BY MAX(id) DESC LIMIT 1',
    );
    expect(cases[0]!.n).toBe(2);
    await context.close();
  });

  test('wieder lesbar nach dem erneuten Versuch: der Brief erscheint, ein Bericht bleibt möglich', async ({
    browser,
    page,
  }) => {
    test.slow();
    const { carla, context, letter } = await setUp(browser, page);
    damage(letter.id, letter.ciphertext);
    await page.goto(`/app/briefe/${idOf(carla.name)}`);
    await expect(page.getByText(/so nass geworden/)).toBeVisible({ timeout: 30_000 });
    // Meanwhile the server has the letter right again.
    query('UPDATE letters SET ciphertext = ? WHERE id = ?', letter.ciphertext, letter.id);
    await page.getByRole('button', { name: 'Fehlerbericht senden' }).click();
    await expect(page.getByTestId('diagnosis-recovered')).toContainText('wieder lesbar', {
      timeout: 40_000,
    });
    await expect(page.getByText(CANARY)).toBeVisible();
    await expect(page.getByText(/so nass geworden/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Trotzdem Fehlerbericht senden' }).click();
    const dialog = page.getByRole('dialog', { name: 'Fehlerbericht senden' });
    await dialog.getByText('Alle Angaben dieses Berichts ansehen').click();
    await dialog.getByText('Erneuter Versuch', { exact: true }).click();
    await expect(dialog.getByText('wieder lesbar', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await context.close();
  });
});
