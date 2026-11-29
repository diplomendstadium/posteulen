import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { borrowViaUi, registerViaUi } from './account-helpers.ts';
import { addOwls, plannedArrivals, setBag, setGold } from './db-helpers.ts';

/**
 * Version 1.5.1: the settings „Kostenpflichtige Fütterungen ausblenden“ and „Geplante Zustellung“
 * (SPEC 8.10), mealworms in the pouch (9.1.6) and choosing a later arrival when writing (8.4,
 * 9.4.2).
 */

async function addContact(page: Page, name: string): Promise<void> {
  await page.goto('/app/adressbuch');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByText(/^Anfrage gespeichert\./)).toBeVisible();
}

test.describe('Version 1.5.1', () => {
  test('Kostenpflichtige Fütterungen ausblenden – mit Vorrat im Beutel bleiben sie', async ({
    page,
  }) => {
    const me = await registerViaUi(page);
    setGold(me.name, 300);
    addOwls(me.name, 'waldkauz', 1);
    await page.goto('/app/eulen');
    const card = page.getByTestId('owl-card').filter({ hasText: 'Helfer 1' });
    await expect(card.getByRole('button', { name: 'Eulenkeks (0,1 Gold)' })).toBeVisible();

    await page.goto('/app/einstellungen');
    const hide = page.getByRole('switch', { name: 'Kostenpflichtige Fütterungen ausblenden' });
    await expect(hide).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Geplante Zustellung' })).not.toBeChecked();
    await hide.check();
    await expect(hide).toBeChecked();

    await page.goto('/app/eulen');
    await expect(card.getByRole('button', { name: 'Streicheln' })).toBeVisible();
    await expect(card.getByRole('button', { name: /Eulenkeks/ })).toHaveCount(0);
    await expect(card.getByRole('button', { name: /Haselnüsse|Leckerli/ })).toHaveCount(0);

    setBag(me.name, { biscuits: 2, mealworms: 1 });
    await page.reload();
    await expect(page.getByTestId('bag-notice')).toHaveText(
      '👝In deinem Beutel befinden sich noch 2 Eulenkekse und 1 Mehlwurm.',
    );
    await expect(card.getByRole('button', { name: 'Eulenkeks (aus dem Beutel)' })).toBeVisible();
    await expect(card.getByRole('button', { name: /Haselnüsse|Leckerli/ })).toHaveCount(0);
  });

  test('Geplante Zustellung: später ankommen lassen', async ({ browser, page }) => {
    const anna = await registerViaUi(page);
    const otherContext = await browser.newContext({ locale: 'de-DE' });
    const other = await otherContext.newPage();
    const ben = await registerViaUi(other);
    await addContact(page, ben.name);
    await addContact(other, anna.name);
    await otherContext.close();
    await borrowViaUi(page);

    // Off by default: no choice of the arrival.
    await page.goto('/app/adressbuch');
    await page.getByTestId('person-contact').getByRole('link', { name: 'Brief schreiben' }).click();
    await expect(page.getByText(/Ankunft bei/).first()).toBeVisible();
    await expect(page.getByTestId('arrival-choice')).toHaveCount(0);

    await page.goto('/app/einstellungen');
    await page.getByRole('switch', { name: 'Geplante Zustellung' }).check();
    await expect(page.getByRole('switch', { name: 'Geplante Zustellung' })).toBeChecked();

    await page.goto('/app/adressbuch');
    await page.getByTestId('person-contact').getByRole('link', { name: 'Brief schreiben' }).click();
    const choice = page.getByTestId('arrival-choice');
    await expect(choice.getByRole('radio', { name: /So früh wie möglich/ })).toBeChecked();
    await choice.getByRole('radio', { name: 'Später ankommen lassen' }).check();
    const field = choice.getByLabel('Ankunft ungefähr um');
    await expect(field).toHaveValue(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    // Too late: a clear message.
    await field.fill('2099-01-01T12:00');
    await expect(choice.getByRole('alert')).toContainText('Bitte eine Zeit zwischen');
    // Tomorrow at this time is fine.
    const tomorrow = new Date(Date.now() + 26 * 3_600_000);
    const local = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
    await field.fill(local);
    await expect(choice.getByRole('alert')).toHaveCount(0);
    await page.getByLabel('Text').fill('Pünktlich zum Geburtstag!');
    await page.getByRole('button', { name: 'Absenden' }).click();
    await expect(page.getByText('Die Eule ist losgeflogen.')).toBeVisible({ timeout: 30_000 });
    const [stop] = plannedArrivals(anna.name);
    expect(Math.abs((stop?.arriveAt ?? 0) - new Date(local).getTime())).toBeLessThan(60_000);
    // The next letter starts with "as early as possible" again (the owl has flown, though).
  });
});
