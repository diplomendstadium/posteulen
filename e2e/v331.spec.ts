/**
 * Version 3.3.1 in the browser: the order of one's own owls as a setting (SPEC 8.10) – stored
 * with the account, applied at once on „Meine Eulen“, in German and English.
 */
import { expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { addNamedOwl } from './db-helpers.ts';

test.describe('Reihenfolge der eigenen Eulen (v3.3.1, SPEC 8.10)', () => {
  test('Einstellung wählen, gespeichert, wirkt auf „Meine Eulen“', async ({ page }) => {
    const me = await registerViaUi(page);
    addNamedOwl(me.name, { species: 'phoenix', sex: 'm', name: 'Fawkes', age: 40 });
    addNamedOwl(me.name, { species: 'waldkauz', sex: 'f', name: 'Wanda', age: 30 });
    addNamedOwl(me.name, { species: 'sperbereule', sex: 'f', name: 'Hedda', age: 20 });
    addNamedOwl(me.name, { species: 'waldkauz', sex: 'm', name: 'Berta', age: 10, motivation: 12 });
    const names = async () => {
      await page.goto('/app/eulen');
      const headings = page.locator('h3.name');
      await expect(headings).toHaveCount(4);
      return (await headings.allTextContents()).map((text) => text.trim());
    };
    expect(await names()).toEqual(['Fawkes', 'Wanda', 'Hedda', 'Berta']);

    await page.goto('/app/einstellungen');
    const card = page.getByTestId('owl-order');
    await expect(card.getByRole('heading', { name: 'Reihenfolge deiner Eulen' })).toBeVisible();
    await expect(card.getByRole('radio', { name: 'Nach Dienstalter (Standard)' })).toBeChecked();
    await expect(card.getByRole('radio')).toHaveCount(6);
    await card.getByRole('radio', { name: 'Damen zuerst: vom Waldkauz zum Phönix' }).check();
    await page.reload();
    await expect(
      card.getByRole('radio', { name: 'Damen zuerst: vom Waldkauz zum Phönix' }),
    ).toBeChecked();
    expect(await names()).toEqual(['Wanda', 'Hedda', 'Berta', 'Fawkes']);

    await page.goto('/app/einstellungen');
    await card.getByRole('radio', { name: 'Eulenkunde: vom Phönix zum Waldkauz' }).check();
    await expect(
      card.getByRole('radio', { name: 'Eulenkunde: vom Phönix zum Waldkauz' }),
    ).toBeChecked();
    expect(await names()).toEqual(['Fawkes', 'Hedda', 'Berta', 'Wanda']);

    await page.goto('/app/einstellungen');
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await card.getByRole('radio', { name: 'Swiftest wings first' }).check();
    await expect(card.getByRole('radio', { name: 'Swiftest wings first' })).toBeChecked();
    // Phoenix 4.0 × 1.0, hawk owl 2.0 × 1.0, tawny owls 1.0 × 1.2 and 1.0 × 1.0.
    expect(await names()).toEqual(['Fawkes', 'Hedda', 'Berta', 'Wanda']);
  });
});
