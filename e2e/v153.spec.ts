import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';

/**
 * Version 1.5.3: a passphrase suggested at registration (SPEC 8.2), the freedom picture of a
 * healed wild owl of the rescue centre (8.13). The admin info, the check at osv.dev and the
 * password for events that ran are covered in admin.spec.ts and v080.spec.ts.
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

test.describe('Version 1.5.3', () => {
  test('Konto erstellen schlägt eine Passphrase vor – bei jedem Laden neu, auf Englisch englisch', async ({
    page,
  }) => {
    await page.goto('/konto-erstellen');
    const hint = page.locator('#reg-password-hint');
    await expect(hint).toContainText(
      'Mindestens 15 Zeichen. Am besten ein Satz, den nur du kennst – nicht dein Nutzername und keine bekannte Zeichenfolge. Wie wäre es z. B. mit:',
    );
    const suggestion = page.getByTestId('password-suggestion');
    // Four words with a capital first letter, one separator (or none) between all of them.
    const pattern = /^[A-Z][a-z-]+([-/!?&.]?)[A-Z][a-z-]+\1[A-Z][a-z-]+\1[A-Z][a-z-]+$/;
    await expect(suggestion).toHaveText(pattern);
    const first = await suggestion.textContent();
    expect(first?.length).toBeGreaterThanOrEqual(15);
    await page.reload();
    await expect(suggestion).toHaveText(pattern);
    expect(await suggestion.textContent()).not.toBe(first);
    // English view: English words.
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page.locator('#reg-password-hint')).toContainText('How about, for example:');
    await expect(page.getByTestId('password-suggestion')).toHaveText(pattern);
  });

  test('Rettungsstation: eine geheilte wilde Eule fliegt mit dem Bild „Frei“ davon', async ({
    page,
  }) => {
    const me = await registerViaUi(page);
    await page.goto('/app/rettungsstation/innen');
    await expect(page.getByTestId('rescue-wild')).toHaveCount(2);
    run(
      `UPDATE rescue_wild SET done = needed, healed_at = ?, stays = 0
        WHERE user_id = (SELECT id FROM users WHERE name_display = ?)`,
      Date.now(),
      me.name,
    );
    await page.reload();
    await page
      .getByTestId('rescue-wild')
      .first()
      .getByRole('button', { name: /^Herausfinden, wohin / })
      .click();
    await expect(page.getByTestId('owl-overlay')).toHaveAttribute('data-kind', /^free(Night)?$/);
    await expect(page.getByTestId('owl-overlay')).toContainText(
      'macht sich dankbar auf den Weg zurück in die Freiheit',
    );
  });
});
