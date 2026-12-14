/**
 * v3.0.1: watching time of the live view (SPEC 8.14) – at most 60 minutes per account and (UTC)
 * day, counted only in this browser like the consent (localStorage, nothing goes to the server).
 * Only the day and the milliseconds watched on it are stored. If the browser refuses to store,
 * nothing is counted beyond the 5 minutes of one opening.
 */
import {
  encodeLiveTime,
  liveDay,
  liveTimeLeft,
  liveTimeUsed,
} from '@posteulen/shared/live/live.ts';
import { browserStore, type ConsentStore } from './consent.ts';

const PREFIX = 'posteulen.live-time.';

function read(accountId: string, store: ConsentStore | null): string | null {
  try {
    return store?.getItem(PREFIX + accountId) ?? null;
  } catch {
    return null;
  }
}

/** Milliseconds of watching left today for this account in this browser. */
export function watchTimeLeft(
  accountId: string,
  now: number = Date.now(),
  store: ConsentStore | null = browserStore(),
): number {
  return liveTimeLeft(liveTimeUsed(read(accountId, store), now));
}

/** Adds watched time (a new day starts at 0). */
export function spendWatchTime(
  accountId: string,
  ms: number,
  now: number = Date.now(),
  store: ConsentStore | null = browserStore(),
): void {
  if (!store || ms <= 0) return;
  const used = liveTimeUsed(read(accountId, store), now);
  try {
    store.setItem(PREFIX + accountId, encodeLiveTime(liveDay(now), used + ms));
  } catch {
    // The browser refuses: one opening still ends after 5 minutes.
  }
}

/** The account was deleted: its watching time goes with it. */
export function forgetWatchTime(
  accountId: string,
  store: ConsentStore | null = browserStore(),
): void {
  try {
    store?.removeItem(PREFIX + accountId);
  } catch {
    // Nothing stored that could be used.
  }
}
