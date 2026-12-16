import { expect, test } from './fixtures.ts';
import { expectAccessible } from './a11y-helpers.ts';
import { PASSWORD, registerViaUi, uniqueName } from './account-helpers.ts';
import { allowHomeChange, homeOf } from './db-helpers.ts';

/**
 * Version 3.1.1: a home chosen by the name of a town or village (SPEC 12.4) – at registration
 * and when moving, in German and English; the list of places loads only when someone types, and
 * never from another host (the guard in fixtures.ts counts every foreign request).
 */

test.describe('Wohnort per Ortsname (v3.1.1)', () => {
  test('bei der Registrierung: Bamberg suchen, wählen, Konto erstellen', async ({ page }) => {
    const places: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('places-data')) places.push(request.url());
    });
    const name = uniqueName();
    await page.goto('/konto-erstellen');
    await page.getByLabel('Nutzername').fill(name);
    await page.getByLabel('Passwort', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Passwort wiederholen').fill(PASSWORD);
    await expect(page.locator('[data-testid="map-base"]:not([data-countries="0"])')).toBeAttached();
    // Nothing loaded until someone types.
    expect(places).toEqual([]);

    const search = page.getByRole('searchbox', { name: 'Ort suchen' });
    await search.fill('Muenchen');
    const hits = page.getByRole('list', { name: 'Gefundene Orte' });
    await expect(hits.getByRole('button').first()).toHaveText(/^München\s*Bayern, Deutschland$/);
    expect(places).toHaveLength(1);

    await search.fill('Bamberg');
    await expect(page.getByRole('status').filter({ hasText: 'Treffer' })).toHaveText('1 Treffer');
    await expectAccessible(page, 'Ortssuche');
    // Enter takes the first place and does not send the form.
    await search.press('Enter');
    await expect(page.getByText('Gewählt: Bamberg (49,90° N, 10,90° O)')).toBeVisible();
    await expect(page).toHaveURL(/\/konto-erstellen$/);
    await expect(hits).toHaveCount(0);
    await expect(page.locator('circle.pin')).toBeAttached();

    await search.fill('Atlantis');
    await expect(
      page.getByText('Kein Ort mit diesem Namen gefunden.', { exact: false }),
    ).toBeVisible();

    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Konto erstellen' }).click();
    await expect(page).toHaveURL(/\/willkommen$/, { timeout: 30_000 });
    expect(homeOf(name)).toEqual({ lat: 49.9, lon: 10.9 });
  });

  test('beim Umzug, auf Englisch: Milano findet Milan', async ({ page }) => {
    const me = await registerViaUi(page);
    allowHomeChange(me.name);
    await page.goto('/app/einstellungen');
    await page.getByRole('button', { name: 'Switch to English' }).click();
    const search = page.getByRole('searchbox', { name: 'Search for a place' });
    await search.fill('Milano');
    const first = page.getByRole('list', { name: 'Places found' }).getByRole('button').first();
    await expect(first).toHaveText(/^Milan \(Milano\)\s*Lombardy, Italy$/);
    await first.click();
    await expect(page.getByText('Chosen: Milan (45.46° N, 9.19° E)')).toBeVisible();
    await page.getByRole('button', { name: 'Use this home' }).click();
    await expect(page.getByText('Your new home has been saved.')).toBeVisible();
    expect(homeOf(me.name)).toEqual({ lat: 45.46, lon: 9.19 });
  });
});
