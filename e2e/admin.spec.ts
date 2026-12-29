import fs from 'node:fs';
import path from 'node:path';
import {
  expect,
  ISOLATED_ADMIN_URL,
  ISOLATED_TOR_WEB_URL,
  ISOLATED_WEB_URL,
  test,
} from './fixtures.ts';
import { registerViaUi } from './account-helpers.ts';
import { shoot } from './screenshot-helpers.ts';
import { expectRoomBetweenBoxes } from './spacing-helpers.ts';
import { sampleReport } from '../shared/test/diagnosis-fixture.ts';

test.describe.configure({ mode: 'serial' });

test.describe('Adminpanel (Stufe 1, SPEC 13)', () => {
  // Own server instance, one run is enough (state changes would collide across browsers).
  test.beforeEach(({ browserName }, testInfo) => {
    test.skip(
      browserName !== 'chromium' || testInfo.project.name !== 'chromium-desktop',
      'ein Durchlauf',
    );
  });

  test('Erstpasswort → Pflichtwechsel → Modus → Einladung → Registrierung mit Code', async ({
    page,
    context,
    browser,
  }) => {
    const initial = fs
      .readFileSync(
        path.join(process.env['POSTEULEN_E2E_DIR'] ?? '', 'admin', 'admin-erstpasswort.txt'),
        'utf8',
      )
      .trim();

    await page.goto(`${ISOLATED_WEB_URL}/konto-erstellen`);
    await expect(page.getByText('Neue Konten können gerade nicht erstellt werden.')).toBeVisible();

    await page.goto(ISOLATED_ADMIN_URL);
    await page.getByLabel('Passwort').fill('falsches Passwort fuer den Test');
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByRole('alert')).toContainText('Das Passwort stimmt nicht.', {
      timeout: 30_000,
    });

    await page.getByLabel('Passwort').fill(initial);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByRole('heading', { name: 'Erstpasswort ändern' })).toBeVisible({
      timeout: 30_000,
    });
    // v2.0.1: a suggestion as at the registration, and room above the button (SPEC 7.2, 13).
    await expect(page.getByTestId('password-suggestion')).toHaveText(/^\S{15,}$/);
    const repeatBox = (await page.getByLabel('Neues Passwort wiederholen').boundingBox())!;
    const saveBox = (await page.getByRole('button', { name: 'Speichern' }).boundingBox())!;
    expect(saveBox.y - (repeatBox.y + repeatBox.height)).toBeGreaterThanOrEqual(16);
    await shoot(page, test.info(), 'verwaltung-erstpasswort');
    const response = await page.request.get(`${ISOLATED_ADMIN_URL}/api/settings/registration`);
    expect(response.status()).toBe(403);

    const adminPassword = 'ein eigenes langes Adminpasswort';
    await page.getByLabel('Neues Passwort', { exact: true }).fill(adminPassword);
    await page.getByLabel('Neues Passwort wiederholen').fill(adminPassword);
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Registrierung' })).toBeVisible({
      timeout: 30_000,
    });

    // v1.2.1: the server dashboard at the very top – without measurements only the disk.
    const dashboard = page.getByTestId('server-load');
    // v1.4.3: renamed to „Server der Instanz“.
    await expect(dashboard.getByRole('heading', { name: 'Server der Instanz' })).toBeVisible();
    // v1.2.2: the same distance to the next card (statistics) as between all other cards.
    expect(await dashboard.evaluate((element) => getComputedStyle(element).marginBottom)).toBe(
      await page
        .getByTestId('server-load')
        .locator('xpath=following-sibling::section[1]')
        .evaluate((element) => getComputedStyle(element).marginBottom),
    );
    expect(
      await dashboard.evaluate((element) => parseFloat(getComputedStyle(element).marginBottom)),
    ).toBeGreaterThan(10);
    // v3.3.1: room between all cards of the panel, also those added later (spacing-helpers.ts).
    await expect(page.getByTestId('admin-tor')).toBeVisible();
    await expect(page.getByTestId('ai-settings')).toBeVisible();
    await expectRoomBetweenBoxes(page, 'Adminpanel');
    const cpu = page.getByRole('meter', { name: 'Prozessor (Ø 7 Tage)' });
    const ram = page.getByRole('meter', { name: 'Arbeitsspeicher (Ø 7 Tage)' });
    await expect(cpu).toHaveAttribute('aria-valuetext', 'noch keine Messwerte');
    await expect(page.getByRole('meter', { name: 'Festplatte (jetzt)' })).toHaveAttribute(
      'aria-valuenow',
      /^\d{1,3}$/,
    );
    const seconds = Math.floor(Date.now() / 1000);
    fs.writeFileSync(
      path.join(process.env['POSTEULEN_E2E_DIR'] ?? '', 'admin', 'server-load'),
      `${seconds - 1200} 1000 750 2000 1000\n${seconds - 600} 2000 1500 2000 1000\n`,
    );
    await page.reload();
    await expect(cpu).toHaveAttribute('aria-valuenow', '25');
    await expect(ram).toHaveAttribute('aria-valuenow', '50');
    await expect(cpu).toContainText('25 %');
    // v1.4.3: below the rings uptime, waiting updates, automatic updates and blocklists.
    const adminDir = path.join(process.env['POSTEULEN_E2E_DIR'] ?? '', 'admin');
    await expect(page.getByTestId('server-info')).toContainText('noch nicht geprüft');
    fs.writeFileSync(
      path.join(adminDir, 'server-info'),
      `checked_at=${seconds}\nboot_at=${seconds - 3 * 86_400 - 4 * 3600 - 60}\napt_ok=1\napt_updates=3\nreboot_required=0\nposteulen_latest=v99.0.0\n`,
    );
    fs.writeFileSync(
      path.join(adminDir, 'blocklists'),
      `checked_at=${seconds}\nresult zen.spamhaus.org 203.0.113.5 clean\nresult stevenblack posteulen.test listed\n`,
    );
    await page.reload();
    const info = page.getByTestId('server-info');
    await expect(info).toContainText('3 Tage, 4 Stunden');
    await expect(info).toContainText('3 Pakete warten');
    await expect(info).toContainText('Version 99.0.0 ist verfügbar');
    await expect(page.getByTestId('blocklists-spam_ip')).toContainText('nicht gelistet');
    await expect(page.getByTestId('blocklists-ads')).toContainText('GELISTET');
    const autoUpdate = page.getByLabel('Automatische Updates jede Nacht');
    await expect(autoUpdate).toBeChecked();
    await autoUpdate.uncheck();
    await expect(page.getByText('Automatische Updates sind ausgeschaltet.')).toBeVisible();
    expect(fs.readFileSync(path.join(adminDir, 'panel', 'auto-update-switch'), 'utf8')).toBe(
      'off\n',
    );
    await autoUpdate.check();
    await expect(page.getByText('Automatische Updates sind eingeschaltet.')).toBeVisible();
    // v1.5.3: the daily check at osv.dev – not yet run, a finding, switched off.
    const osv = page.getByTestId('osv');
    await expect(osv).toContainText('Noch nicht geprüft.');
    fs.writeFileSync(
      path.join(adminDir, 'osv'),
      `checked_at=${seconds}\nstate=ok\npackages=135\nfinding GHSA-aaaa-bbbb-cccc fastify 4.0.0\n`,
    );
    await page.reload();
    await expect(osv).toContainText('1 bekannte Sicherheitslücken in den 135 geprüften Paketen');
    await expect(osv.getByRole('link', { name: 'osv.dev' })).toHaveAttribute(
      'href',
      'https://osv.dev/vulnerability/GHSA-aaaa-bbbb-cccc',
    );
    const osvSwitch = page.getByLabel('Täglicher Abgleich mit osv.dev');
    await osvSwitch.uncheck();
    await expect(page.getByText('Der Abgleich mit osv.dev ist abgeschaltet.')).toBeVisible();
    await expect(osv).toContainText('Nicht geprüft – der Abgleich ist abgeschaltet.');
    expect(fs.readFileSync(path.join(adminDir, 'panel', 'osv-switch'), 'utf8')).toBe('off\n');
    await osvSwitch.check();
    // v2.0.1: signs of an intrusion – not yet checked, two findings, „Ist in Ordnung“.
    const ioc = page.getByTestId('ioc');
    await expect(ioc).toContainText('Noch nicht geprüft.');
    fs.writeFileSync(
      path.join(adminDir, 'ioc'),
      `checked_at=${seconds}\nstate=ok\nbaseline_at=${seconds - 86_400}\nfindings=2\n` +
        'finding 0123456789ab port tcp 0.0.0.0:4444 nc\nfinding abcdef012345 tmp /tmp/pe-ioc-test\n',
    );
    await page.reload();
    await expect(ioc).toContainText('2 Auffälligkeiten seit dem Grundzustand');
    await expect(ioc).toContainText('Neuer offener Port');
    await expect(ioc).toContainText('tcp 0.0.0.0:4444 nc');
    await expect(ioc).toContainText('/tmp/pe-ioc-test');
    page.once('dialog', (dialog) => void dialog.accept());
    await ioc.getByRole('button', { name: 'Ist in Ordnung' }).click();
    await expect(ioc).toContainText('Übernommen');
    expect(
      fs
        .readFileSync(path.join(adminDir, 'panel', 'ioc-accept'), 'utf8')
        .split('\n')
        .sort(),
    ).toEqual(['', '0123456789ab', 'abcdef012345']);
    const statistics = page.getByRole('heading', { name: 'Statistik' });
    expect((await dashboard.boundingBox())!.y).toBeLessThan((await statistics.boundingBox())!.y);
    await shoot(page, test.info(), 'verwaltung-server', true);

    await page.getByRole('combobox', { name: 'Registrierung' }).selectOption('invite');
    await expect(page.getByText('Gespeichert.')).toBeVisible();
    await page.getByRole('button', { name: 'Neuen Code erzeugen' }).click();
    const text = await page.getByText(/^Neuer Code:/).textContent();
    const code = /([A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4})/.exec(text ?? '')?.[1];
    expect(code).toBeDefined();

    const user = await context.newPage();
    const member = await registerViaUi(user, { base: ISOLATED_WEB_URL, inviteCode: code ?? '' });

    await page.reload();
    await expect(page.getByText('Keine offenen Codes.')).toBeVisible();
    await shoot(page, test.info(), 'verwaltung-uebersicht', true);

    // Statistics, deletion period and a broadcast (Stufe 4, SPEC 13 items 1, 4, 6).
    await expect(page.getByTestId('admin-stats')).toContainText('Konten insgesamt erstellt: 1');
    // Less than 60 days is not accepted (the server checks it as well).
    await page.getByLabel('Tage', { exact: true }).fill('59');
    expect(
      await page
        .getByLabel('Tage', { exact: true })
        .evaluate((input) => (input as HTMLInputElement).checkValidity()),
    ).toBe(false);
    await page.getByLabel('Tage', { exact: true }).fill('90');
    await page.getByRole('button', { name: 'Speichern' }).first().click();
    await expect(page.getByText('Gespeichert.').first()).toBeVisible();
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByLabel('Text', { exact: true }).fill('Heute Abend fliegen die Eulen später.');
    await page.getByRole('button', { name: 'An alle senden' }).click();
    await expect(page.getByText('Gesendet an 1 Konten.')).toBeVisible();
    // v3.3.0 KI-Einstellungen: OpenAI active, Zero Data Retention on, fallback off; each key
    // write-only and on its own.
    const aiSettings = page.getByTestId('ai-settings');
    await expect(aiSettings.getByRole('heading', { name: 'KI-Einstellungen' })).toBeVisible();
    await expect(aiSettings.getByRole('radio', { name: 'OpenAI' })).toBeChecked();
    await expect(aiSettings.getByTestId('ai-zdr')).toBeChecked();
    await expect(aiSettings.getByTestId('ai-fallback')).not.toBeChecked();
    await page.getByLabel('Neuer API-Key für OpenAI').fill('sk-test-0123456789abcdefghij');
    await page.getByTestId('ai-openai').getByRole('button', { name: 'Key speichern' }).click();
    await expect(page.getByTestId('ai-openai').getByText(/Key hinterlegt seit/)).toBeVisible();
    await expect(page.getByLabel('Neuer API-Key für OpenAI')).toHaveValue('');
    // The model list loads by itself; with a made-up key (or without network) it says why not.
    await expect(page.getByTestId('ai-openai').getByRole('alert')).toHaveText(
      /lehnt den Key ab|nicht erreichbar/,
    );
    await expect(page.getByTestId('ai-openrouter').getByText('Kein Key hinterlegt.')).toBeVisible();
    // v3.3.0: an entry with both sides' error reports – side by side, differences marked, hints.
    const sender = sampleReport('sender');
    const recipient = sampleReport('recipient');
    const pair = [
      {
        role: 'recipient',
        receivedAt: Date.now(),
        backend: recipient.versions.app,
        data: recipient,
        text: 'Bericht Empfänger',
      },
      {
        role: 'sender',
        receivedAt: Date.now(),
        backend: recipient.versions.app,
        data: { ...sender, device: { ...sender.device, browser: 'safari', browserVersion: 26 } },
        text: 'Bericht Absender',
      },
    ];
    await page.route('**/api/errors', (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({
            json: {
              entries: [
                {
                  id: 999_999,
                  at: Date.now(),
                  lastAt: Date.now(),
                  count: 1,
                  read: false,
                  component: 'Briefe (Kryptografie)',
                  severity: 'error',
                  what: 'Freiwilliger Fehlerbericht: Ein Gerät konnte einen Brief nicht anzeigen.',
                  cause: 'Die Signatur passte zu keinem bekannten Schlüssel des Absenders.',
                  action: 'Bericht aufklappen.',
                  diagnosis: { caseId: 'ABCDE-FGH23', reports: pair },
                },
              ],
            },
          })
        : route.continue(),
    );
    await page.reload();
    await expect(page.getByText('mit Fehlerbericht')).toBeVisible({ timeout: 30_000 });
    const diagnosis = page.getByTestId('diagnosis-reports');
    await diagnosis.getByText(/Fall ABCDE-FGH23/).click();
    await expect(diagnosis.getByTestId('diagnosis-hints')).toContainText('Signatur');
    // A section with differences is open by itself; the sides' own fields are no difference.
    await expect(diagnosis.locator('tr[data-differs="yes"]')).toHaveCount(2);
    const browserRow = diagnosis.locator('tr[data-differs="yes"]', { hasText: 'browser' }).first();
    await expect(browserRow).toContainText('safari');
    await expect(browserRow).toContainText('firefox');
    await expect(diagnosis.getByRole('button', { name: 'Beide Berichte kopieren' })).toBeVisible();
    await shoot(page, test.info(), 'verwaltung-fehlerbericht');
    await page.unroute('**/api/errors');
    // "Alle Fehlermeldungen kopieren": every entry as plain text, whatever is shown.
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
      origin: ISOLATED_ADMIN_URL,
    });
    await page.getByRole('button', { name: 'Alle Fehlermeldungen kopieren' }).click();
    await expect(page.getByTestId('copy-all-result')).toContainText(
      /Einträge mit allen Fehlerberichten kopiert/,
    );
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/^PostEulen .* – Fehlerprotokoll, exportiert/);
    await user.goto(`${ISOLATED_WEB_URL}/app/briefe/system`);
    await expect(user.getByText('Heute Abend fliegen die Eulen später.')).toBeVisible();
    // v0.8.2: a timed banner reaches every account in the app and can be hidden there.
    await page
      .getByLabel('Text (Deutsch, bis 500 Zeichen)')
      .fill('Morgen früh kurze Wartung im Eulenturm.');
    await page.getByRole('button', { name: 'Banner einstellen' }).click();
    await expect(page.getByText('Das Banner ist eingestellt.')).toBeVisible();
    await user.goto(`${ISOLATED_WEB_URL}/app`);
    const banner = user.getByTestId('admin-banner');
    await expect(banner).toContainText('Morgen früh kurze Wartung im Eulenturm.');
    await banner.getByRole('button').click();
    await expect(banner).toHaveCount(0);
    await user.reload();
    await expect(user.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(user.getByTestId('admin-banner')).toHaveCount(0);
    // v0.7: a voucher for gold, redeemed once in the settings of the app.
    await page.getByLabel('Betrag in Gold (0,1 bis 100)').fill('2,5');
    await page.getByRole('button', { name: 'Gutschein erzeugen' }).click();
    const voucherText = await page.getByText(/^Neuer Gutschein:/).textContent();
    const voucher = /([A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4})/.exec(voucherText ?? '')?.[1] ?? '';
    expect(voucher).not.toBe('');
    await user.goto(`${ISOLATED_WEB_URL}/app/einstellungen`);
    await user.getByLabel('Gutscheincode').fill(voucher);
    await user.getByRole('button', { name: 'Einlösen' }).click();
    await expect(
      user.getByText('Eingelöst: 2,5 Gold sind deinem Konto gutgeschrieben.'),
    ).toBeVisible();
    await user.getByLabel('Gutscheincode').fill(voucher);
    await user.getByRole('button', { name: 'Einlösen' }).click();
    await expect(
      user.getByText('Dieser Gutschein ist ungültig, abgelaufen oder schon eingelöst.'),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Gutschein …\w{4}: 2,5 Gold – eingelöst/)).toBeVisible();
    // v1.5.3: admin info for a player – welcome, then farewell (the welcome goes with it).
    const adminInfo = page.getByRole('region', { name: 'Admin-Info per Systemnachricht' });
    await adminInfo.getByLabel('Nutzername').fill(member.name);
    await adminInfo.getByRole('button', { name: 'Admin-Info einrichten' }).click();
    await expect(page.getByText(`${member.name} bekommt jetzt die Admin-Info.`)).toBeVisible();
    await user.goto(`${ISOLATED_WEB_URL}/app/briefe/system`);
    await expect(user.getByRole('heading', { name: 'Post aus dem Eulenturm' })).toBeVisible();
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByTestId('admin-info-list').getByRole('button', { name: 'Widerrufen' }).click();
    await expect(page.getByText('Niemand bekommt gerade die Admin-Info.')).toBeVisible();
    await user.reload();
    await expect(user.getByRole('heading', { name: 'Abschied aus dem Eulenturm' })).toBeVisible();
    await expect(user.getByRole('heading', { name: 'Post aus dem Eulenturm' })).toHaveCount(0);
    // v0.9: owls of the players per species – the new account has none yet.
    const owlStats = page.getByTestId('admin-owl-stats');
    await expect(owlStats.getByRole('row', { name: /Waldkauz/ })).toContainText('0');
    await expect(owlStats.getByRole('row', { name: /Zusammen/ })).toBeVisible();
    // v0.9: the onion service – footer link only while Tor runs; the switch stops it.
    const visitor = await browser.newPage();
    await visitor.goto(`${ISOLATED_WEB_URL}/`);
    await expect(visitor.getByTestId('tor-link')).toHaveAttribute(
      'href',
      `${ISOLATED_TOR_WEB_URL}/`,
    );
    await expect(visitor.getByTestId('tor-link')).toContainText('Tor-Netz');
    const tor = page.getByTestId('admin-tor');
    await expect(tor).toContainText('läuft');
    page.once('dialog', (dialog) => void dialog.accept());
    await tor.getByLabel('Zugang über das Tor-Netz eingeschaltet').uncheck();
    await expect(tor.getByText('Tor wird abgeschaltet.')).toBeVisible();
    await expect(tor).toContainText('abgeschaltet');
    await visitor.reload();
    await expect(visitor.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(visitor.getByTestId('tor-link')).toHaveCount(0);
    const refused = await visitor.request.get(`${ISOLATED_TOR_WEB_URL}/api/health`);
    expect(refused.status()).toBe(503);
    await tor.getByLabel('Zugang über das Tor-Netz eingeschaltet').check();
    await expect(tor.getByText(/Tor wird eingeschaltet/)).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByTestId('tor-link')).toBeVisible();
    await visitor.close();
    await page.getByRole('button', { name: 'Abmelden' }).click();
    await expect(page.getByRole('heading', { name: 'Anmeldung für die Verwaltung' })).toBeVisible();
  });
});
