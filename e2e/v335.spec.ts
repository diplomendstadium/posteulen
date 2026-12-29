import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { addOwls, looksActive, setOwlEnergy } from './db-helpers.ts';
import { expectAccessible } from './a11y-helpers.ts';

/** Version 3.3.5: quantum-safe letter keys (SPEC 5.12) and "any chick" at the bazaar (9.13). */

function database<T>(work: (db: DatabaseSync) => T): T {
  const dir = process.env['POSTEULEN_E2E_DIR'];
  if (!dir) throw new Error('POSTEULEN_E2E_DIR is not set');
  const db = new DatabaseSync(path.join(dir, 'main', 'posteulen.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    return work(db);
  } finally {
    db.close();
  }
}

const ID = '(SELECT id FROM users WHERE name_display = ?)';

/** Bytes of the wrapped letter keys, oldest letter first: 80 with X25519, 1169 with X-Wing. */
const wraps = (from: string) =>
  database((db) =>
    db
      .prepare(
        `SELECT length(wrap_recipient) AS recipient, length(wrap_sender) AS sender
           FROM letters WHERE sender_id = ${ID} ORDER BY sent_at`,
      )
      .all(from)
      .map((row) => ({ ...row })),
  );

async function addContact(page: Page, name: string): Promise<void> {
  await page.goto('/app/adressbuch');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByText(/^Anfrage gespeichert\./)).toBeVisible();
}

async function openCompose(page: Page, text: string): Promise<void> {
  await page.goto('/app/adressbuch');
  await page.getByTestId('person-contact').getByRole('link', { name: 'Brief schreiben' }).click();
  await page.getByLabel('Text').fill(text);
  await expect(page.getByText(/Ankunft bei/).first()).toBeVisible();
}

test.describe('Quantensichere Briefschlüssel', () => {
  // page.route only sees requests that do not pass a service worker (WebKit).
  test.use({ serviceWorkers: 'block' });

  test('Hinweis bis zum neuen Schlüssel, danach X-Wing – und nie mehr zurück', async ({
    browser,
    page,
  }) => {
    const anna = await registerViaUi(page);
    const context = await browser.newContext({ locale: 'de-DE', serviceWorkers: 'block' });
    const other = await context.newPage();
    // Ben has not opened the app since the update: his key does not reach the server yet.
    await other.route('**/api/account/kem-key', (route) => route.abort());
    const ben = await registerViaUi(other);
    // One rested owl for each of the three letters.
    addOwls(anna.name, 'bartkauz', 3);
    setOwlEnergy(anna.name, 1, 10);
    await addContact(page, ben.name);
    await addContact(other, anna.name);

    await page.goto('/app/adressbuch');
    await page.getByRole('button', { name: 'Sicherheitsnummer anzeigen' }).click();
    const missing = `${ben.name} hat PostEulen seit dem Update auf quantensichere Briefe noch nicht geöffnet`;
    await expect(page.getByTestId('kem-state')).toContainText(missing);
    await expect(page.getByTestId('safety-number')).toHaveText(/^(\d{5} ){11}\d{5}$/);
    const number = (await page.getByTestId('safety-number').textContent()) ?? '';
    await page.getByRole('button', { name: /außerhalb der App verglichen/ }).click();
    await expect(page.getByText('Sicherheitsnummer verglichen')).toBeVisible();

    await openCompose(page, 'Der erste Brief');
    await expect(page.getByTestId('kem-hint')).toContainText(missing);
    await expectAccessible(page, 'Brief schreiben mit Hinweis');
    await page.getByRole('button', { name: 'Absenden' }).click();
    await expect(page.getByText('Die Eule ist losgeflogen.')).toBeVisible({ timeout: 30_000 });
    expect(wraps(anna.name)).toEqual([{ recipient: 80, sender: 1169 }]);

    // Now Ben opens the new app. Same safety number, still compared, no hint any more.
    await other.unroute('**/api/account/kem-key');
    const handedIn = other.waitForResponse('**/api/account/kem-key');
    await other.goto('/app/briefe');
    expect((await handedIn).status()).toBe(200);
    await page.goto('/app/adressbuch');
    await expect(page.getByText('Sicherheitsnummer verglichen')).toBeVisible();
    await page.getByRole('button', { name: 'Sicherheitsnummer anzeigen' }).click();
    await expect(page.getByTestId('kem-state')).toHaveText(
      new RegExp(`Neue Briefe an ${ben.name} sind auch gegen künftige Quantencomputer`),
    );
    await expect(page.getByTestId('safety-number')).toHaveText(number);
    await openCompose(page, 'Der zweite Brief');
    await expect(page.getByTestId('kem-hint')).toHaveCount(0);
    await page.getByRole('button', { name: 'Absenden' }).click();
    await expect(page.getByText('Die Eule ist losgeflogen.')).toBeVisible({ timeout: 30_000 });
    expect(wraps(anna.name)).toEqual([
      { recipient: 80, sender: 1169 },
      { recipient: 1169, sender: 1169 },
    ]);
    // Ben reads both, the old form and the new one.
    await other.getByRole('link', { name: new RegExp(anna.name) }).click();
    for (const text of ['Der erste Brief', 'Der zweite Brief'])
      await expect(other.getByText(text)).toBeVisible({ timeout: 30_000 });

    // A server that hides the key again does not get a letter without it.
    await context.close();
    database((db) => db.prepare(`DELETE FROM kem_keys WHERE user_id = ${ID}`).run(ben.name));
    // The warning comes while the letter is prepared, before anything could be sent.
    await page.goto('/app/adressbuch');
    await page.getByTestId('person-contact').getByRole('link', { name: 'Brief schreiben' }).click();
    await page.getByLabel('Text').fill('Das darf nicht ankommen');
    await expect(page.getByRole('alert').first()).toContainText('Schlüssel', { timeout: 30_000 });
    await page.goto('/app/adressbuch');
    await expect(page.locator('li.contact', { hasText: 'Schlüsselwarnung' })).toBeVisible();
    expect(wraps(anna.name)).toHaveLength(2);
  });
});

test('Eulenbasar: irgendein Küken als Wunsch, ohne Art und Geschlecht', async ({
  browser,
  page,
}, testInfo) => {
  // Species of its own for each run: all of them share one bazaar.
  const [given, givenName, chick] =
    testInfo.project.name === 'chromium-desktop'
      ? (['brillenkauz', 'Brillenkauz', 'moosohreule'] as const)
      : (['maskeneule', 'Maskeneule', 'zimtwangenkauz'] as const);
  const anna = await registerViaUi(page);
  const context = await browser.newContext({ locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const other = await context.newPage();
  const ben = await registerViaUi(other);
  for (const who of [anna, ben]) looksActive(who.name);
  addOwls(anna.name, given, 1);
  addOwls(ben.name, chick, 1);

  await page.goto('/app/eulen/basar');
  await page.getByRole('button', { name: 'Neues Angebot' }).click();
  await page.getByLabel('Gesuchtes Alter').selectOption({ label: 'Küken' });
  await page.getByRole('button', { name: 'Angebot speichern' }).click();
  await expect(page.getByTestId('bazaar-mine')).toContainText('Gesucht: irgendein Küken');

  // A grown-up owl does not fit, whatever it is …
  await other.goto('/app/eulen/basar');
  const offer = other
    .getByTestId('bazaar-offer')
    .filter({ hasText: `${givenName}, männlich` })
    .filter({ hasText: 'Gesucht: irgendein Küken' });
  await expect(offer).toHaveCount(1);
  await expect(offer.getByRole('button', { name: 'Tauschen' })).toBeDisabled();
  // … a chick does.
  database((db) =>
    db
      .prepare(
        `UPDATE owls SET is_chick = 1, adult_at = ?, name = 'Flausch' WHERE owner_id = ${ID} AND species = ?`,
      )
      .run(Date.now() + 12 * 86_400_000, ben.name, chick),
  );
  await other.reload();
  await offer.getByRole('button', { name: 'Tauschen' }).click();
  await other
    .getByRole('dialog', { name: 'Eule tauschen' })
    .getByRole('button', { name: 'Ja, tauschen' })
    .click();
  await expect(other).toHaveURL(/\/app\/eulen$/);
  await context.close();
});
