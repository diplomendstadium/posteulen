import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { servePictures, setup } from './live-helpers.ts';

/**
 * Version 3.0.1: watching time of the live view (SPEC 8.14) – a calm line with today's time,
 * the end after 5 minutes, at most 60 minutes per UTC day in this browser (afterwards the button
 * is gone until the next day) – and the owl in the colours of its species, without a shadow.
 */

/** Opens the live view (the first time with consent) and waits for the picture. */
async function open(page: Page, first = false): Promise<void> {
  await page.getByTestId('live-button').click();
  if (first) await page.getByRole('button', { name: 'Liveansicht erlauben' }).click();
  await expect(page.getByTestId('live-view')).toHaveAttribute('data-state', 'running');
}

test.describe('Version 3.0.1: Zeit der Liveansicht', () => {
  test.use({ serviceWorkers: 'block' });

  test('Ruhiger Hinweis, nach 5 Minuten Pause, Eule in den Farben ihrer Art', async ({
    page,
    guard,
  }) => {
    guard.allowLive = true;
    await setup(page, {}, 'schneeeule');
    await servePictures(page);
    await page.goto('/app/eulen');
    await open(page, true);
    await expect(page.getByTestId('live-allowance')).toHaveText(
      'Heute noch 1 Stunde Liveansicht, jeweils bis zu 5 Minuten am Stück.',
    );
    // The snowy owl is white; no shadow beneath it any more.
    const owl = page.getByTestId('live-owl');
    await expect(owl).toHaveAttribute('data-species', 'schneeeule');
    await expect(owl.locator('.body')).toHaveCSS('fill', 'rgb(247, 245, 239)');
    await expect(owl.locator('.shadow')).toHaveCount(0);
    // Five minutes of watching: the view ends by itself. Jumps of a second each (every one
    // counts in full) – running every frame of five minutes would take too long.
    for (let second = 0; second < 5 * 60 + 2; second++) await page.clock.fastForward(1000);
    const ended = page.getByTestId('live-ended');
    await expect(ended).toHaveAttribute('data-reason', 'session');
    await expect(ended).toContainText('5 Minuten Liveansicht sind um');
    await expect(page.getByTestId('live-allowance')).toHaveCount(0);
    await ended.getByRole('button', { name: 'Zurück' }).click();
    // Open again at once: five minutes less for today.
    await open(page);
    await expect(page.getByTestId('live-allowance')).toHaveText(
      'Heute noch 55 Minuten Liveansicht, jeweils bis zu 5 Minuten am Stück.',
    );
  });

  test('Nach 60 Minuten am Tag ist Schluss, der Knopf kommt am nächsten Tag wieder', async ({
    page,
    guard,
  }) => {
    guard.allowLive = true;
    await setup(page);
    await servePictures(page);
    await page.goto('/app/eulen');
    await open(page, true);
    await page.keyboard.press('Escape');
    // France in summer: the next UTC day begins at 02:00. Only ten seconds left today.
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('posteulen.live-consent.'));
      const id = key!.slice('posteulen.live-consent.'.length);
      const day = Math.floor(Date.now() / 86_400_000);
      localStorage.setItem(`posteulen.live-time.${id}`, `${day}:${60 * 60 * 1000 - 10_000}`);
    });
    await open(page);
    await expect(page.getByTestId('live-allowance')).toHaveText(
      'Heute noch 1 Minute Liveansicht, jeweils bis zu 5 Minuten am Stück.',
    );
    await page.clock.runFor(12_000);
    const ended = page.getByTestId('live-ended');
    await expect(ended).toHaveAttribute('data-reason', 'today');
    await expect(ended).toContainText('bis zu 60 Minuten am Tag');
    await expect(ended).toContainText('Ab 02:00 Uhr');
    await ended.getByRole('button', { name: 'Zurück' }).click();
    await expect(page.getByTestId('live-button')).toHaveCount(0);
    // What was stored belongs to yesterday: the button is back with the next look (30 s).
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('posteulen.live-time.'));
      const day = Math.floor(Date.now() / 86_400_000);
      localStorage.setItem(key!, `${day - 1}:${60 * 60 * 1000}`);
    });
    await page.clock.runFor(31_000);
    await expect(page.getByTestId('live-button')).toBeVisible();
  });
});
