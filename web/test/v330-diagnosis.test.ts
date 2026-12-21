/** v3.3.0: device details of the error report – family and main version only (SPEC 8.4.2). */
import { describe, expect, it } from 'vitest';
import { deviceOf } from '../src/lib/diagnosis-device.ts';

const CANARY = 'KANARIENVOGEL';

describe('device details without fingerprinting', () => {
  it.each([
    [
      'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
      { browser: 'firefox', browserVersion: 146, system: 'linux', deviceClass: 'desktop' },
    ],
    [
      'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
      {
        browser: 'chrome',
        browserVersion: 142,
        system: 'android',
        systemVersion: 15,
        deviceClass: 'phone',
      },
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
      {
        browser: 'safari',
        browserVersion: 26,
        system: 'ios',
        systemVersion: 26,
        deviceClass: 'phone',
      },
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0',
      {
        browser: 'edge',
        browserVersion: 142,
        system: 'windows',
        systemVersion: null,
        deviceClass: 'desktop',
      },
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Safari/537.36',
      { browser: 'samsung', browserVersion: 28, system: 'android', deviceClass: 'tablet' },
    ],
  ])('%s', (userAgent, expected) => {
    expect(deviceOf({ userAgent, onLine: true, maxTouchPoints: 0 }, false)).toMatchObject({
      ...expected,
      mode: 'browser',
      network: 'online',
    });
  });

  it('an iPad in desktop mode, a missing string, offline and installed', () => {
    const ipad =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
    expect(deviceOf({ userAgent: ipad, maxTouchPoints: 5, onLine: false }, true)).toMatchObject({
      system: 'ipados',
      deviceClass: 'tablet',
      mode: 'app',
      network: 'offline',
    });
    expect(deviceOf({ userAgent: ipad, maxTouchPoints: 0 }, null)).toMatchObject({
      system: 'macos',
      systemVersion: null,
      mode: 'unknown',
      network: 'unknown',
    });
    expect(deviceOf({}, null)).toEqual({
      browser: 'unknown',
      browserVersion: null,
      system: 'unknown',
      systemVersion: null,
      deviceClass: 'unknown',
      mode: 'unknown',
      network: 'unknown',
    });
  });

  it('never passes on anything of the browser string itself', () => {
    const odd = `${CANARY}/9.9 (${CANARY}OS; Build ${CANARY}) Unbekannt/1.0`;
    const device = deviceOf({ userAgent: odd, onLine: true }, false);
    expect(JSON.stringify(device)).not.toContain(CANARY);
    expect(device).toMatchObject({ browser: 'other', system: 'other', browserVersion: null });
  });
});
