import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { addOwls, looksActive } from './db-helpers.ts';
import { expectAccessible } from './a11y-helpers.ts';

/** Version 3.3.4: chicks in the owl bazaar (SPEC 9.13). */

/** Turns the only owl of an account into a named chick at home that nobody has to give away. */
function makeChick(account: string): void {
  const dir = process.env['POSTEULEN_E2E_DIR'];
  if (!dir) throw new Error('POSTEULEN_E2E_DIR is not set');
  const db = new DatabaseSync(path.join(dir, 'main', 'posteulen.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    const adultAt = Date.now() + 12 * 86_400_000;
    db.prepare(
      `UPDATE owls SET is_chick = 1, adult_at = ?, name = 'Flöckchen'
        WHERE owner_id = (SELECT id FROM users WHERE name_display = ?)`,
    ).run(adultAt, account);
  } finally {
    db.close();
  }
}

test('Eulenbasar: ein Küken anbieten, gegen eine erwachsene Eule tauschen und benennen', async ({
  browser,
  page,
}, testInfo) => {
  // Species of its own for each run: all of them share one bazaar.
  const [given, givenName, wanted, wantedName] =
    testInfo.project.name === 'chromium-desktop'
      ? (['sperbereule', 'Sperbereule', 'milchuhu', 'Milchuhu'] as const)
      : (['haubenkauz', 'Haubenkauz', 'schneeeule', 'Schneeeule'] as const);
  const anna = await registerViaUi(page);
  const otherContext = await browser.newContext({ locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  const other = await otherContext.newPage();
  const ben = await registerViaUi(other);
  for (const who of [anna, ben]) looksActive(who.name);
  addOwls(anna.name, given, 1);
  makeChick(anna.name);
  addOwls(ben.name, wanted, 1);

  await page.goto('/app/eulen/basar');
  await page.getByRole('button', { name: 'Neues Angebot' }).click();
  await page.getByLabel('Gesuchte Art').selectOption({ label: wantedName });
  // Grown-up owls are preselected: a chick only comes to those who ask for one.
  await expect(page.getByLabel('Gesuchtes Alter')).toHaveValue('adult');
  await expectAccessible(page, 'Eulenbasar mit Formular');
  await page.getByRole('button', { name: 'Angebot speichern' }).click();
  const mine = page.getByTestId('bazaar-mine');
  await expect(mine).toContainText(`Flöckchen (Küken, ${givenName}, männlich)`);
  await expect(mine).toContainText('erwachsen');

  await other.goto('/app/eulen/basar');
  const offer = other
    .getByTestId('bazaar-offer')
    .filter({ hasText: `${givenName} (Küken), männlich` });
  await expect(offer).toHaveCount(1);
  await expect(offer).not.toContainText('Flöckchen');
  await offer.getByRole('button', { name: 'Tauschen' }).click();
  await other
    .getByRole('dialog', { name: 'Eule tauschen' })
    .getByRole('button', { name: 'Ja, tauschen' })
    .click();
  await expect(other).toHaveURL(/\/app\/eulen$/);
  const naming = other.getByRole('region', { name: 'Wie soll dein Küken heißen?' });
  await expect(naming.getByRole('img', { name: givenName })).toBeVisible();
  // The clock of the test server runs fast: the owl of the post office is there within moments.
  await expect(
    other.getByRole('figure', { name: 'Dein neues Küken ist bei dir angekommen' }),
  ).toBeVisible();

  await page.goto('/app/briefe/system');
  await expect(
    page.getByText(/Tausch im Eulenbasar: Flöckchen zieht zu einem neuen Zuhause/),
  ).toBeVisible();
  await other.goto('/app/briefe/system');
  await expect(
    other.getByText(`Dafür kommt ein Küken zu dir (${givenName}, männlich)`),
  ).toBeVisible();
  await otherContext.close();
});
