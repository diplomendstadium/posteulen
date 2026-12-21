/**
 * v3.3.0: the device part of an error report (SPEC 8.4.3) – browser and system family with their
 * main version, the kind of device, app or browser, online or offline. Nothing else of the
 * browser's own string, no screen size, fonts, languages or other details that tell devices
 * apart.
 */
import { BROWSERS, SYSTEMS, type DiagnosisData } from '@posteulen/shared/diagnosis.ts';

type Device = DiagnosisData['device'];

/** The parts of `navigator` the report looks at (tests pass their own). */
export interface NavigatorLike {
  readonly userAgent?: string;
  readonly onLine?: boolean;
  readonly maxTouchPoints?: number;
  readonly userAgentData?: { readonly mobile?: boolean };
}

const major = (text: string | undefined): number | null => {
  const value = Number.parseInt(text ?? '', 10);
  return Number.isFinite(value) && value >= 0 && value <= 999 ? value : null;
};

/** Browser and system family with their main version only, from the browser's own string. */
export function deviceOf(nav: NavigatorLike, standalone: boolean | null): Device {
  const ua = nav.userAgent ?? '';
  let browser: (typeof BROWSERS)[number] = 'unknown';
  let browserVersion: number | null = null;
  const match = (re: RegExp) => re.exec(ua)?.[1];
  if (ua !== '') {
    browser = 'other';
    const checks: [(typeof BROWSERS)[number], RegExp][] = [
      ['edge', /Edg(?:e|A|iOS)?\/(\d+)/],
      ['opera', /(?:OPR|Opera)\/(\d+)/],
      ['samsung', /SamsungBrowser\/(\d+)/],
      ['firefox', /(?:Firefox|FxiOS)\/(\d+)/],
      ['chromium', /Chromium\/(\d+)/],
      ['chrome', /(?:Chrome|CriOS)\/(\d+)/],
      ['safari', /Version\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari\//],
    ];
    for (const [name, re] of checks) {
      const found = match(re);
      if (found !== undefined) {
        browser = name;
        browserVersion = major(found);
        break;
      }
    }
  }
  let system: (typeof SYSTEMS)[number] = ua === '' ? 'unknown' : 'other';
  let systemVersion: number | null = null;
  const touch = (nav.maxTouchPoints ?? 0) > 1;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) {
    system = 'ipados';
    systemVersion = major(match(/OS (\d+)_/));
  } else if (/iPhone|iPod/.test(ua)) {
    system = 'ios';
    systemVersion = major(match(/OS (\d+)_/));
  } else if (/Android/.test(ua)) {
    system = 'android';
    systemVersion = major(match(/Android (\d+)/));
  } else if (/CrOS/.test(ua)) system = 'chromeos';
  else if (/Windows/.test(ua)) system = 'windows';
  else if (/Macintosh|Mac OS X/.test(ua)) system = 'macos';
  else if (/Linux/.test(ua)) system = 'linux';
  const deviceClass: Device['deviceClass'] =
    ua === ''
      ? 'unknown'
      : system === 'ipados' || (system === 'android' && !/Mobile/.test(ua))
        ? 'tablet'
        : nav.userAgentData?.mobile === true || /Mobi|iPhone|iPod/.test(ua)
          ? 'phone'
          : 'desktop';
  return {
    browser,
    browserVersion,
    system,
    systemVersion,
    deviceClass,
    mode: standalone === null ? 'unknown' : standalone ? 'app' : 'browser',
    network: nav.onLine === undefined ? 'unknown' : nav.onLine ? 'online' : 'offline',
  };
}
