/**
 * Version 3.3.2 in the browser: after an update an open page of the admin panel and of the bots
 * control centre asks to be reloaded (SPEC 16.3) – when it comes back into view, and when somebody
 * tries to sign in, instead of a message about the password.
 */
import { ADMIN_URL, BOTS_URL, expect, test } from './fixtures.ts';

const NEWER = { 'x-posteulen-version': '99.0.0', 'content-type': 'application/json' };
const NOTICE = 'Es gab ein Update. Bitte lade diese Seite neu';

for (const [name, url] of [
  ['Adminpanel', ADMIN_URL],
  ['Bots-Kontrollzentrum', BOTS_URL],
] as const) {
  test.describe(`${name}: Hinweis nach einem Update (SPEC 16.3)`, () => {
    test('erscheint bei der Rückkehr auf die Seite, Neuladen räumt ihn weg', async ({ page }) => {
      await page.goto(url);
      await expect(page.getByLabel('Passwort')).toBeVisible();
      await expect(page.getByTestId('update-banner')).toHaveCount(0);

      await page.route('**/api/version', (route) =>
        route.fulfill({ status: 200, headers: NEWER, body: '{"version":"99.0.0"}' }),
      );
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      const banner = page.getByTestId('update-banner');
      await expect(banner).toContainText(NOTICE);
      for (const width of [320, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
      }
      await page.getByRole('button', { name: 'English' }).click();
      await expect(banner).toContainText('There has been an update.');

      await page.unroute('**/api/version');
      await banner.getByRole('button', { name: 'Reload' }).click();
      await expect(page.getByLabel('Password')).toBeVisible();
      await expect(banner).toHaveCount(0);
    });

    test('erscheint beim Anmelden, ohne vom Passwort zu reden', async ({ page, guard }) => {
      await page.goto(url);
      await page.route('**/api/login/start', (route) =>
        route.fulfill({ status: 409, headers: NEWER, body: '{"code":"client_outdated"}' }),
      );
      await page.getByLabel('Passwort').fill('ein beliebiges Passwort zum Testen');
      await page.getByRole('button', { name: 'Anmelden' }).click();
      await expect(page.getByTestId('update-banner')).toContainText(NOTICE);
      await expect(page.getByRole('alert')).toContainText('Die App ist veraltet. Bitte neu laden.');
      await expect(page.getByText('Das Passwort stimmt nicht.')).toHaveCount(0);
      // The browser logs the refused request as a failed resource.
      const rest = guard.consoleErrors.filter((text) => !/status of 409/.test(text));
      guard.consoleErrors.splice(0, guard.consoleErrors.length, ...rest);
    });

    test('auch wenn der nachgeladene Teil der Anmeldung nach dem Update fehlt', async ({
      page,
      guard,
    }) => {
      await page.goto(url);
      await expect(page.getByLabel('Passwort')).toBeVisible();
      await page.route('**/api/version', (route) =>
        route.fulfill({ status: 200, headers: NEWER, body: '{"version":"99.0.0"}' }),
      );
      // The web server answers a missing file with the start page.
      await page.route('**/assets/*.js', (route) =>
        route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>' }),
      );
      await page.getByLabel('Passwort').fill('ein beliebiges Passwort zum Testen');
      await page.getByRole('button', { name: 'Anmelden' }).click();
      await expect(page.getByTestId('update-banner')).toContainText(NOTICE);
      await expect(page.getByRole('alert')).toContainText('Die App ist veraltet. Bitte neu laden.');
      const rest = guard.consoleErrors.filter((text) => !/module script|MIME type/i.test(text));
      guard.consoleErrors.splice(0, guard.consoleErrors.length, ...rest);
    });
  });
}
