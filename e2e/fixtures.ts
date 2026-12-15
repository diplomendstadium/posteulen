import { test as base, expect, type Page } from '@playwright/test';

export const ADMIN_URL = 'http://localhost:18081';
/** v0.8: the bots control centre. */
export const BOTS_URL = 'http://localhost:18082';
/** Second instance for admin tests (SPEC Anhang L.8). */
export const ISOLATED_WEB_URL = 'http://localhost:18090';
export const ISOLATED_ADMIN_URL = 'http://localhost:18091';
/** v0.9: stand-ins for the onion sites of both instances. */
export const TOR_WEB_URL = 'http://127.0.0.1:18083';
export const ISOLATED_TOR_WEB_URL = 'http://127.0.0.1:18093';
const ALLOWED_HOSTS = new Set([
  'localhost:18080',
  'localhost:18081',
  'localhost:18082',
  'localhost:18090',
  'localhost:18091',
  'localhost:18092',
  // v0.9: stand-ins for the onion site (another host than „localhost“, SPEC 16.5).
  '127.0.0.1:18083',
  '127.0.0.1:18093',
]);

/** v3.0: the picture service of the live view (SPEC 8.14) – the one permitted exception. */
export const LIVE_HOST = 'sgx.geodatenzentrum.de';
/** v3.1: the height tiles of the 3D live view (SPEC 8.14) – allowed together with LIVE_HOST. */
export const TERRAIN_HOST = 'elevation-tiles-prod.s3.amazonaws.com';

interface Guard {
  /** Requests to any other host (SPEC 2.2, 17.4). */
  readonly foreignRequests: string[];
  readonly consoleErrors: string[];
  /**
   * v3.0: requests to the picture service. They count as foreign unless a test of the live view
   * allows them (and answers them itself with page.route – nothing leaves the test machine).
   */
  readonly liveRequests: string[];
  /** v3.1: requests for height tiles; like liveRequests they count as foreign unless allowed. */
  readonly terrainRequests: string[];
  allowLive: boolean;
}

/**
 * Every test page records foreign requests, console errors and CSP violations; the fixture
 * fails the test if any occurred.
 */
export const test = base.extend<{ guard: Guard }>({
  guard: [
    async ({ page, browserName }, use) => {
      const guard: Guard = {
        foreignRequests: [],
        consoleErrors: [],
        liveRequests: [],
        terrainRequests: [],
        allowLive: false,
      };
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.protocol === 'data:' || url.protocol === 'blob:') return;
        if (url.host === LIVE_HOST) {
          guard.liveRequests.push(request.url());
          if (guard.allowLive) return;
        }
        if (url.host === TERRAIN_HOST) {
          guard.terrainRequests.push(request.url());
          if (guard.allowLive) return;
        }
        if (!ALLOWED_HOSTS.has(url.host)) guard.foreignRequests.push(request.url());
      });
      // WebKit reports same-origin fetches that are aborted by a navigation (e.g. logout) as
      // "access control" failures, as console error or page error. Same-origin requests cannot
      // fail CORS, so this is noise (D-62; v0.6 also for /assets/, SPEC Anhang N D-168).
      const abortedInWebkit = (text: string): boolean =>
        browserName === 'webkit' &&
        /localhost:180\d\d\/(api|assets)\/\S* due to access control checks/.test(text);
      // Firefox reports a same-origin asset request that a navigation aborts while the service
      // worker answers it as "intercepted … unexpected error" (D-75). Only for /assets/.
      const abortedInFirefox = (text: string): boolean =>
        browserName === 'firefox' &&
        (/localhost:180\d\d\/assets\/\S+’\. A ServiceWorker intercepted the request and encountered an unexpected error/.test(
          text,
        ) ||
          // A web font whose download a navigation aborted (NS_BINDING_ABORTED), v0.3.
          /downloadable font: download failed .* status=2152398850 source: http:\/\/localhost:180\d\d\/assets\//.test(
            text,
          ));
      page.on('console', (message) => {
        if (
          message.type() !== 'error' ||
          abortedInWebkit(message.text()) ||
          abortedInFirefox(message.text())
        )
          return;
        guard.consoleErrors.push(message.text());
      });
      page.on('pageerror', (error) => {
        if (!abortedInWebkit(error.message)) guard.consoleErrors.push(error.message);
      });
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          console.error(`CSP violation: ${event.violatedDirective} ${event.blockedURI}`);
        });
      });
      await use(guard);
      expect(guard.foreignRequests, 'Anfragen an fremde Hosts').toEqual([]);
      expect(guard.consoleErrors, 'Konsolenfehler oder CSP-Verstöße').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // A smooth scroll (e.g. to a letter just sent) must have come to rest: five frames unchanged.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = -1;
        let stable = 0;
        const tick = (): void => {
          if (window.scrollY === last) stable++;
          else {
            stable = 0;
            last = window.scrollY;
          }
          if (stable >= 5) resolve();
          else requestAnimationFrame(tick);
        };
        tick();
      }),
  );
}
