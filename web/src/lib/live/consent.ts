/**
 * v3.0: consent to the live view (SPEC 8.14) – kept only in this browser, separately for every
 * account, for exactly 28 days; revocable in the settings. Only the moment it runs out is stored
 * (localStorage, nothing goes to the server). Without a valid consent the app never contacts
 * the picture service.
 */
import { consentExpiry, consentValid } from '@posteulen/shared/live/live.ts';

const PREFIX = 'posteulen.live-consent.';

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
): number | null {
  if (!store) return null;
  let value: string | null;
  try {
    value = store.getItem(PREFIX + accountId);
  } catch {
    return null;
  }
  if (value === null || !/^\d{1,15}$/.test(value)) {
    if (value !== null) revokeConsent(accountId, store);
    return null;
  }
  const until = Number(value);
  if (!consentValid(until, now)) {
    // Run out (or never written by the app): gone, so that the next view asks again.
    revokeConsent(accountId, store);
    return null;
  }
  return until;
}

/** The player agreed: valid for 28 days from now. Returns false if the browser refuses. */
export function grantConsent(
  accountId: string,
  now: number = Date.now(),
  store: ConsentStore | null = browserStore(),
): boolean {
  if (!store) return false;
  try {
    store.setItem(PREFIX + accountId, String(consentExpiry(now)));
    return true;
  } catch {
    return false;
  }
}

/** Revoked in the settings, or the account was deleted. */
export function revokeConsent(
  accountId: string,
  store: ConsentStore | null = browserStore(),
): void {
  try {
    store?.removeItem(PREFIX + accountId);
  } catch {
    // Nothing stored that could be used.
  }
}
