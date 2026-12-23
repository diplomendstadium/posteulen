/**
 * Built files (/assets/, SPEC 6): kept for good while they exist. One that is gone – an open page
 * from before an update asks for it – is a 404 nobody keeps, never the start page in its place.
 * The preview server answers like Caddy; the VM test checks Caddy itself.
 */
import { ADMIN_URL, BOTS_URL, expect, test } from './fixtures.ts';

for (const [name, url] of [
  ['App', 'http://localhost:18080'],
  ['Adminpanel', ADMIN_URL],
  ['Bots-Kontrollzentrum', BOTS_URL],
] as const) {
  test(`${name}: fehlende Programmdatei ist 404, vorhandene bleibt im Speicher`, async ({
    request,
  }) => {
    const page = await request.get(url);
    expect(page.headers()['cache-control']).toBe('no-cache');
    const file = /\/assets\/[^"]+\.js/.exec(await page.text())?.[0] ?? '';
    const built = await request.get(new URL(file, url).href);
    expect(built.status()).toBe(200);
    expect(built.headers()['content-type']).toContain('javascript');
    expect(built.headers()['cache-control']).toContain('immutable');

    const gone = await request.get(new URL('/assets/opaque-client-Fehlt123.js', url).href);
    expect(gone.status()).toBe(404);
    expect(gone.headers()['cache-control']).toBe('no-store');
    expect(await gone.text()).toBe('');
    // Addresses inside the app still lead to its start page.
    expect((await request.get(new URL('/gibt-es-nicht', url).href)).status()).toBe(200);
  });
}
