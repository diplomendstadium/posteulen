import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { addOwls, looksActive } from './db-helpers.ts';
import { expectAccessible } from './a11y-helpers.ts';
import { giftHolidayOfDay } from '@posteulen/shared/game/holidays.ts';

/**
 * Version 2.0.0: the owl bazaar (SPEC 8.5, 9.13) – the door at the end of "Meine Eulen", the
 * notice for players who may not swap, making an offer, the anonymous offer at someone else's
 * and the swap with the naming afterwards; and the empty perch of a bored owl in the rescue
 * centre (9.2.9).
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

test.describe('Version 2.0.0', () => {
  test('Eulenbasar: Tür unter „Meine Eulen“; wer nicht tauschen darf, liest nur den Hinweis', async ({
    page,
  }) => {
    await registerViaUi(page);
    await page.goto('/app/eulen');
    await page.getByRole('link', { name: 'Eulenbasar betreten' }).click();
    await expect(page).toHaveURL(/\/app\/eulen\/basar$/);
    await expect(page.getByRole('heading', { name: 'Eulenbasar', level: 1 })).toBeVisible();
    await expect(page.getByTestId('bazaar-closed')).toContainText(
      'Nur aktive Spieler können alle zwei Wochen Gold oder eine Eule verschenken oder im Eulenbasar tauschen.',
    );
    await expect(page.getByRole('heading', { name: 'Angebote' })).toHaveCount(0);
  });

  test('Eulenbasar: Angebot machen, anonym beim anderen sehen, tauschen und neu benennen', async ({
    browser,
    page,
  }, testInfo) => {
    // Both browsers share one bazaar: each run swaps species of its own, so the one offer that
    // fits comes first and nobody takes the owl of the other run.
    const [given, givenName, wanted, wantedName] =
      testInfo.project.name === 'chromium-desktop'
        ? (['waldkauz', 'Waldkauz', 'bartkauz', 'Bartkauz'] as const)
        : (['schleiereule', 'Schleiereule', 'riesenkauz', 'Riesenkauz'] as const);
    const anna = await registerViaUi(page);
    const otherContext = await browser.newContext({ locale: 'de-DE', timezoneId: 'Europe/Berlin' });
    const other = await otherContext.newPage();
    const ben = await registerViaUi(other);
    for (const who of [anna, ben]) looksActive(who.name);
    addOwls(anna.name, given, 1);
    addOwls(ben.name, wanted, 1);

    await page.goto('/app/eulen/basar');
    await expect(page.getByText('Du hast gerade kein Angebot im Basar.')).toBeVisible();
    await page.getByRole('button', { name: 'Neues Angebot' }).click();
    await page.getByLabel('Gesuchte Art').selectOption({ label: wantedName });
    await page.getByRole('button', { name: 'Angebot speichern' }).click();
    const mine = page.getByTestId('bazaar-mine');
    await expect(mine).toContainText(`Helfer 1 (${givenName}, männlich)`);
    await expect(mine).toContainText(`Gesucht: ${wantedName}, beliebiges Geschlecht`);
    await expect(mine).toContainText('noch 14 Tage');
    await expectAccessible(page, 'Eulenbasar mit eigenem Angebot');

    // Ben sees the owl – picture, species and sex only, nothing about Anna.
    await other.goto('/app/eulen/basar');
    const offer = other.getByTestId('bazaar-offer').filter({ hasText: `${givenName}, männlich` });
    await expect(offer).toHaveCount(1);
    await expect(offer).toContainText(`Gesucht: ${wantedName}, beliebiges Geschlecht`);
    await expect(offer).not.toContainText(anna.name);
    await expect(offer).not.toContainText('Helfer');
    await offer.getByRole('button', { name: 'Tauschen' }).click();
    const dialog = other.getByRole('dialog', { name: 'Eule tauschen' });
    await expect(
      dialog.getByRole('radio', { name: `Helfer 1 (${wantedName}, männlich)` }),
    ).toBeChecked();
    await expect(dialog).toContainText('zwei Wochen lang');
    await dialog.getByRole('button', { name: 'Ja, tauschen' }).click();
    await expect(other).toHaveURL(/\/app\/eulen$/);
    await expect(
      other.getByRole('heading', { name: `Wie soll dein Neuzugang heißen? (${givenName})` }),
    ).toBeVisible();

    // Both may not swap now (on the gift holidays they may, 9.1.5); Anna's offer is gone, and
    // both got a system message.
    await page.reload();
    if (giftHolidayOfDay(new Date().toISOString().slice(0, 10)) === null)
      await expect(page.getByText(/Ab dem .* kannst du wieder tauschen\./)).toBeVisible();
    await page.goto('/app/briefe/system');
    await expect(
      page.getByText(/Tausch im Eulenbasar: Helfer 1 zieht zu einem neuen Zuhause/),
    ).toBeVisible();
    await otherContext.close();
  });

  test('Eine gelangweilte Eule in der Rettungsstation zeigt ihre leere Stange', async ({
    page,
  }) => {
    const me = await registerViaUi(page);
    addOwls(me.name, 'waldkauz', 1);
    run(
      `UPDATE owls SET state = 'sick', bored_at = ? WHERE owner_id = (SELECT id FROM users WHERE name_display = ?)`,
      Date.now(),
      me.name,
    );
    await page.goto('/app/eulen');
    const card = page.getByTestId('owl-card').filter({ hasText: 'Helfer 1' });
    await expect(card.getByRole('img', { name: 'Leere Stange' })).toBeVisible();
  });
});
