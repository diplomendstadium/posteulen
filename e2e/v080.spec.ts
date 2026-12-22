/**
 * Version 0.8 in the browser: the bots control centre (bots.<domain>) – own login with forced
 * password change, a bot from draft to active, an event with a picture, the letter at the player
 * (only after it arrived), deletion with the typed name and the system message for the player.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { BOTS_URL, expect, test } from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { expectRoomBetweenBoxes } from './spacing-helpers.ts';

test.describe.configure({ mode: 'serial' });

test.describe('Bots-Kontrollzentrum (v0.8)', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'ein Durchlauf genügt (eine gemeinsame Instanz)');
  });

  test('Bot anlegen, aktivieren, Brief mit Bild an alle, löschen', async ({ page, browser }) => {
    test.setTimeout(240_000);
    // The player exists before the event runs (new players do not get past letters).
    const playerContext = await browser.newContext({ locale: 'de-DE' });
    const player = await playerContext.newPage();
    await registerViaUi(player);

    const initial = fs
      .readFileSync(
        path.join(process.env['POSTEULEN_E2E_DIR'] ?? '', 'main', 'bots-erstpasswort.txt'),
        'utf8',
      )
      .trim();
    await page.goto(BOTS_URL);
    await expect(
      page.getByRole('heading', { name: 'Anmeldung im Bots-Kontrollzentrum' }),
    ).toBeVisible();
    await page.getByLabel('Passwort').fill(initial);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByRole('heading', { name: 'Erstpasswort ändern' })).toBeVisible({
      timeout: 30_000,
    });
    expect((await page.request.get(`${BOTS_URL}/api/bots`)).status()).toBe(403);
    const password = 'ein eigenes langes Bots-Passwort';
    await page.getByLabel('Neues Passwort', { exact: true }).fill(password);
    await page.getByLabel('Neues Passwort wiederholen').fill(password);
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Bots', exact: true })).toBeVisible({
      timeout: 30_000,
    });
    // v3.3.1: room between all cards of the control centre (spacing-helpers.ts).
    await expect(page.getByTestId('two-factor')).toBeVisible();
    await expectRoomBetweenBoxes(page, 'Kontrollzentrum');

    // v0.8.3: the map of the game with its controls; every time in the device's time zone.
    const map = page.getByRole('application', { name: 'Weltkarte mit Bot-Eulen' });
    await expect(map).toBeVisible();
    const before = await map.getAttribute('viewBox');
    await page.getByRole('button', { name: 'Vergrößern' }).first().click();
    const box = (await map.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 40, { steps: 5 });
    await page.mouse.up();
    expect(await map.getAttribute('viewBox')).not.toBe(before);
    await expect(page.getByText(/wird alle 5 Minuten neu berechnet/)).toBeVisible();
    await expect(page.getByText(/Alle Uhrzeiten in der Zeitzone dieses Geräts/)).toBeVisible();

    // English and back.
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('button', { name: 'Create bot' })).toBeVisible();
    await page.getByRole('button', { name: 'Deutsch' }).click();

    // Creating is confirmed; the new bot is an empty draft.
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByLabel('Name des neuen Bots').fill('Kapitän Ahoi');
    await page.getByRole('button', { name: 'Bot anlegen' }).click();
    await expect(page.getByRole('heading', { name: /Kapitän Ahoi/ })).toBeVisible();
    await expect(page.getByText(/Für die Aktivierung fehlt noch/)).toBeVisible();
    for (const tab of await page.getByRole('tab').all()) {
      await tab.click();
      await expectRoomBetweenBoxes(page, `Kontrollzentrum, Reiter ${await tab.textContent()}`);
    }

    await page.getByRole('tab', { name: 'Einstellungen' }).click();
    await page
      .getByLabel('Charakter und Hintergrund (geht an die KI)')
      .fill('Ein freundlicher Seefahrer.');
    await page.getByLabel('Breite in Grad').fill('48.86');
    await page.getByLabel('Länge in Grad').fill('2.35');
    await page.getByLabel('zufällige Leiheulen').check();
    await page.getByLabel(/Motivation der Bot-Eulen/).fill('20');
    await page.getByLabel(/Rast beim Spieler/).fill('0');
    await page.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(page.getByText('Gespeichert.')).toBeVisible();
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Aktivieren' }).click();
    await expect(page.getByRole('button', { name: 'Pausieren' })).toBeVisible();

    // An event two minutes ahead with a picture; preview first.
    await page.getByRole('tab', { name: 'Geplante Events' }).click();
    await page.getByRole('button', { name: 'Neues Event planen' }).click();
    const due = new Date(Date.now() + 2 * 60_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    await page
      .getByLabel('Zeitpunkt (Ortszeit dieses Geräts)')
      .fill(
        `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}T${pad(due.getHours())}:${pad(due.getMinutes())}`,
      );
    await page.getByLabel(/Deutsch – Erstkontakt/).fill('Ahoi! Ich bin neu in eurer Gegend.');
    await page.getByLabel('Deutsch – Folgebrief').fill('Ahoi, da bin ich wieder.');
    await page.getByLabel('Englisch – Erstkontakt').fill('Ahoy! I am new around here.');
    await page.getByLabel('Englisch – Folgebrief').fill('Ahoy, here I am again.');
    const png = await sharp({
      create: { width: 64, height: 48, channels: 3, background: '#3366aa' },
    })
      .png()
      .toBuffer();
    await page
      .getByLabel('Bild hinzufügen')
      .setInputFiles({ name: 'meer.png', mimeType: 'image/png', buffer: png });
    await expect(page.getByRole('button', { name: 'Bild entfernen' })).toBeVisible();
    await page.getByRole('button', { name: 'Vorschau', exact: true }).click();
    await expect(page.getByTestId('letter-preview')).toContainText(
      'Ahoi! Ich bin neu in eurer Gegend.',
    );
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.getByTestId('planned-event')).toHaveCount(1);
    // v0.8.3: when the first and the last player get the owl (estimated before the start).
    await expect(page.getByTestId('event-reach')).toContainText(
      /Erste Ankunft bei einem Spieler: ca\./,
    );

    // v3.1.0: only one of the four texts – after a question it fills all four (without an
    // AI access copied as it is, otherwise translated). An event far ahead, deleted again.
    await page.getByRole('button', { name: 'Neues Event planen' }).click();
    const later = new Date(Date.now() + 30 * 24 * 3_600_000);
    await page
      .getByLabel('Zeitpunkt (Ortszeit dieses Geräts)')
      .fill(
        `${later.getFullYear()}-${pad(later.getMonth() + 1)}-${pad(later.getDate())}T${pad(later.getHours())}:${pad(later.getMinutes())}`,
      );
    await page.getByLabel(/Deutsch – Erstkontakt/).fill('Nur ein Text für alle.');
    const asked: string[] = [];
    page.once('dialog', (dialog) => {
      asked.push(dialog.message());
      void dialog.accept();
    });
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.getByTestId('planned-event')).toHaveCount(2);
    expect(asked[0]).toContain('nur eine der vier Fassungen');
    const single = page.getByTestId('planned-event').nth(1);
    await expect(single).toContainText('Nur ein Text für alle.');
    await single.getByRole('button', { name: 'Bearbeiten' }).click();
    await expect(page.getByLabel('Deutsch – Folgebrief')).toHaveValue('Nur ein Text für alle.');
    await expect(page.getByLabel('Englisch – Erstkontakt')).toHaveValue('Nur ein Text für alle.');
    await expect(page.getByLabel('Englisch – Folgebrief')).toHaveValue('Nur ein Text für alle.');
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    page.once('dialog', (dialog) => void dialog.accept());
    await single.getByRole('button', { name: 'Löschen' }).click();
    await expect(page.getByTestId('planned-event')).toHaveCount(1);

    // The letter arrives at the player; only then the bot appears in the letters.
    await player.goto('/app/briefe');
    await expect(player.getByRole('link', { name: /Kapitän Ahoi/ })).toBeVisible({
      timeout: 180_000,
    });
    await player.getByRole('link', { name: /Kapitän Ahoi/ }).click();
    await expect(player.getByText('Ahoi! Ich bin neu in eurer Gegend.')).toBeVisible();
    await expect(player.getByRole('img', { name: /Bild 1 von Kapitän Ahoi/ })).toBeVisible();
    await expect(player.getByTestId('bot-notice')).toBeVisible();
    await page.getByRole('tab', { name: 'Vergangene Events' }).click();
    await page.reload();
    await page.getByRole('button', { name: /Öffnen.*Kapitän Ahoi/ }).click();
    await page.getByRole('tab', { name: 'Vergangene Events' }).click();
    await expect(page.getByTestId('past-event')).toHaveCount(1);

    // v1.5.2: an event that ran – only texts, pictures and context; deleting asks for the password.
    await page.getByRole('button', { name: 'Texte bearbeiten' }).click();
    const form = page.getByTestId('event-form');
    await expect(form).toContainText('Dieses Event ist schon gelaufen.');
    await expect(form.getByLabel('Zeitpunkt (Ortszeit dieses Geräts)')).toHaveCount(0);
    await form.getByLabel(/Deutsch – Erstkontakt/).fill('Ahoi! Neu überarbeitet.');
    // v1.5.3: saving needs the password of the control centre (it may cost many AI calls).
    const save = form.getByRole('button', { name: 'Event speichern' });
    await expect(save).toBeDisabled();
    const reauth = form.getByTestId('event-edit-reauth');
    await reauth.getByLabel('Passwort').fill('falsch falsch');
    await save.click();
    await expect(form.getByRole('alert')).toContainText('Passwort');
    await reauth.getByLabel('Passwort').fill(password);
    await save.click();
    // Other accounts of the shared test instance have not read theirs yet; our player has.
    await expect(page.getByRole('status')).toHaveText(
      /^Gespeichert\. Ungelesene Briefe mit neuem Text: [\d.]+\. Persönlich angepasste Briefe, die die KI neu anpasst: 0\.$/,
    );
    await player.reload();
    await expect(player.getByText('Ahoi! Ich bin neu in eurer Gegend.')).toBeVisible();
    await expect(player.getByText('Ahoi! Neu überarbeitet.')).toHaveCount(0);
    await page.getByTestId('past-event').getByRole('button', { name: 'Endgültig löschen' }).click();
    const purge = page.getByTestId('event-purge');
    await expect(purge).toContainText('Achtung, das lässt sich nicht rückgängig machen!');
    await purge.getByLabel('Zur Bestätigung: Passwort des Kontrollzentrums').fill('falsch falsch');
    await purge.getByRole('button', { name: 'Event endgültig löschen' }).click();
    await expect(purge.getByRole('alert')).toContainText('Passwort');
    await purge.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByTestId('event-purge')).toHaveCount(0);

    // Deleting needs the exact name; the player gets a system message.
    await page.getByRole('tab', { name: 'Einstellungen' }).click();
    await page.getByLabel('Zum Bestätigen den Namen des Bots eintippen').fill('Kapitän Ahoi');
    await page.getByRole('button', { name: 'Endgültig löschen' }).click();
    await expect(page.getByRole('heading', { name: 'Bots', exact: true })).toBeVisible();
    await player.goto('/app/briefe/system');
    await expect(
      player.getByText(/Kapitän Ahoi hat seine Feder für immer niedergelegt/),
    ).toBeVisible({
      timeout: 30_000,
    });
    await playerContext.close();
  });
});
