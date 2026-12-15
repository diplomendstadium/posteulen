/**
 * v3.0: consent to the live view (SPEC 8.14) – kept only in this browser, separately for every
 * account, for exactly 28 days; revocable in the settings. Only the moment it runs out is stored
 * (localStorage, nothing goes to the server). Without a valid consent the app never contacts
 * the picture service – and (v3.1.0) without the second consent never the service of heights.
 */
import { consentExpiry, consentValid } from '@posteulen/shared/live/live.ts';

/**
 * v3.1.0: two consents, both kept the same way – the satellite pictures of the BKG (`imagery`)
 * and, for the 3D view, the heights from the AWS open data bucket (`terrain`).
 */
export type ConsentKind = 'imagery' | 'terrain';

const PREFIX: Record<ConsentKind, string> = {
  imagery: 'posteulen.live-consent.',
  terrain: 'posteulen.live-terrain-consent.',
};
const MODE_PREFIX = 'posteulen.live-mode.';

/** The storage of the browser; replaceable in tests. */
export interface ConsentStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The browser's localStorage, or null if it is not available (also for the watching time). */
export function browserStore(): ConsentStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Until when the consent of this account holds, or null (none, run out or unreadable). */
export function consentUntil(
  accountId: string,
  now: number = Date.now(),
  store: ConsentStore | null = browserStore(),
  kind: ConsentKind = 'imagery',
): number | null {
  if (!store) return null;
  let value: string | null;
  try {
    value = store.getItem(PREFIX[kind] + accountId);
  } catch {
    return null;
  }
  if (value === null || !/^\d{1,15}$/.test(value)) {
    if (value !== null) revokeOne(accountId, store, kind);
    return null;
  }
  const until = Number(value);
  if (!consentValid(until, now)) {
    // Run out (or never written by the app): gone, so that the next view asks again.
    revokeOne(accountId, store, kind);
    return null;
  }
  return until;
}

/** The player agreed: valid for 28 days from now. Returns false if the browser refuses. */
export function grantConsent(
  accountId: string,
  now: number = Date.now(),
  store: ConsentStore | null = browserStore(),
  kind: ConsentKind = 'imagery',
): boolean {
  if (!store) return false;
  try {
    store.setItem(PREFIX[kind] + accountId, String(consentExpiry(now)));
    return true;
  } catch {
    return false;
  }
}

function revokeOne(accountId: string, store: ConsentStore | null, kind: ConsentKind): void {
  try {
    store?.removeItem(PREFIX[kind] + accountId);
  } catch {
    // Nothing stored that could be used.
  }
}

/**
 * Revoked in the settings, or the account was deleted. Without the pictures there is no 3D view
 * either: revoking them takes back the heights as well (v3.1.0); `terrain` only the heights.
 */
export function revokeConsent(
  accountId: string,
  store: ConsentStore | null = browserStore(),
  kind: ConsentKind = 'imagery',
): void {
  revokeOne(accountId, store, 'terrain');
  if (kind === 'imagery') {
    revokeOne(accountId, store, 'imagery');
    try {
      store?.removeItem(MODE_PREFIX + accountId);
    } catch {
      // Nothing stored that could be used.
    }
  }
}

/** v3.1.0: 2D or 3D – what the player chose last in this browser (3D needs both consents). */
export type LiveMode = '2d' | '3d';

export function preferredMode(
  accountId: string,
  store: ConsentStore | null = browserStore(),
): LiveMode | null {
  try {
    const value = store?.getItem(MODE_PREFIX + accountId) ?? null;
    return value === '2d' || value === '3d' ? value : null;
  } catch {
    return null;
  }
}

export function rememberMode(
  accountId: string,
  mode: LiveMode,
  store: ConsentStore | null = browserStore(),
): void {
  try {
    store?.setItem(MODE_PREFIX + accountId, mode);
  } catch {
    // Then the view starts as it would anyway.
  }
}
