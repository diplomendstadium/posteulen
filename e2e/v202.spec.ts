import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { expectAccessible } from './a11y-helpers.ts';

/**
 * Version 2.0.2: the announced maintenance (banner that cannot be closed), the notice page while
 * it runs – help and legal texts stay readable – (SPEC 13 item 17, 8.3) and the gift holidays in
 * the owl bazaar (9.1.5, 9.13). The server side (503, queue, backup, holidays) is covered by
 * backend/test/v202.test.ts; here the status comes from a route so other tests keep running.
 */

const HOUR = 60 * 60 * 1000;

async function fakeMaintenance(page: Page, phase: 'announced' | 'active'): Promise<void> {
  const startsAt = phase === 'announced' ? Date.now() + 48 * HOUR : Date.now() - HOUR;
  const endsAt = startsAt + 6 * HOUR;
  await page.route('**/api/maintenance', (route) =>
    route.fulfill({ json: { phase, startsAt, endsAt } }),
  );
}

test.describe('Version 2.0.2', () => {
  // page.route only sees requests that do not pass a service worker (WebKit).
  test.use({ serviceWorkers: 'block' });

  test('Wartung angekündigt: Banner ohne Wegklicken, auch in der App', async ({ page }) => {
    await registerViaUi(page);
    await fakeMaintenance(page, 'announced');
    await page.goto('/app');
    const banner = page.getByTestId('maintenance-banner');
    await expect(banner).toContainText('Bald wird im Eulenpostamt aufgeräumt');
    await expect(banner).toContainText('bis voraussichtlich');
    await expect(banner.getByRole('button')).toHaveCount(0);
    await page.goto('/app/eulen');
    await expect(page.getByTestId('maintenance-banner')).toBeVisible();
    await expectAccessible(page, 'v202-maintenance-banner');
  });

  test('Wartung läuft: Hinweisseite statt App, Hilfe bleibt lesbar', async ({ page }) => {
    await fakeMaintenance(page, 'active');
    await page.goto('/app');
    const notice = page.getByTestId('maintenance');
    await expect(
      notice.getByRole('heading', { name: 'Das Eulenpostamt ist gerade geschlossen' }),
    ).toBeVisible();
    await expect(notice).toContainText('Deine Briefe, deine Eulen und dein Gold sind sicher');
    await expect(notice.getByRole('button', { name: 'Nochmal nachsehen' })).toBeVisible();
    await expectAccessible(page, 'v202-maintenance-page');
    await notice.getByRole('link', { name: 'Hilfe' }).click();
    await expect(page).toHaveURL(/\/hilfe$/);
    await expect(page.getByTestId('maintenance')).toHaveCount(0);
  });

  test('Eulenbasar an Feiertagen: die Regeln nennen das Ende', async ({ page }) => {
    await registerViaUi(page);
    const until = Date.now() + 30 * HOUR;
    await page.route('**/api/bazaar', async (route) => {
      const response = await route.fetch();
      const json = (await response.json()) as Record<string, unknown>;
      await route.fulfill({ response, json: { ...json, holidayUntil: until } });
    });
    await page.goto('/app/eulen/basar');
    await expect(
      page.getByText(/^Feiertage im Eulenpostamt: Bis .+ kannst du so oft tauschen/),
    ).toBeVisible();
  });
});
