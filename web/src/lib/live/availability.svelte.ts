/**
 * v3.0: whether the button "Liveansicht" shows (SPEC 8.14) – decided in the browser alone, from
 * the flight plan it already has, the day of the game and the local coverage mask; nothing is
 * asked of any server for it. The mask loads (as its own small chunk) only once an owl is on its
 * way. While a page with such an owl is visible, the decision is renewed every 30 seconds, so
 * the button disappears when the owl lands, falls asleep, flies into the night or out over the
 * open sea. Never through the onion address. v3.0.1: also not once today's watching time of the
 * account is used up in this browser (60 minutes per UTC day).
 */
import { LIVE } from '@posteulen/shared/constants.ts';
import type { CoverageMask } from '@posteulen/shared/live/coverage.ts';
import { liveStatus, type LiveTrack } from '@posteulen/shared/live/live.ts';
import { currentContext } from '../context.ts';
import { edition } from '../edition.svelte.ts';
import { watchTimeLeft } from './watch-time.ts';

export const liveClock = $state<{ now: number; mask: CoverageMask | null }>({
  now: Date.now(),
  mask: null,
});

let isCovered: ((mask: CoverageMask, point: { lat: number; lon: number }) => boolean) | null = null;
let loading: Promise<void> | null = null;
let watchers = 0;
let timer: ReturnType<typeof setInterval> | null = null;

/** The live view needs a normal web address and a browser that can decode pictures itself. */
export function liveSupported(): boolean {
  if (typeof location === 'undefined' || location.hostname.endsWith('.onion')) return false;
  if (edition.torOnly || !edition.web) return false;
  return (
    typeof fetch === 'function' &&
    typeof AbortController === 'function' &&
    typeof createImageBitmap === 'function'
  );
}

/** Loads the coverage mask once (local file of the app, no request to the picture service). */
export function loadCoverage(): Promise<void> {
  loading ??= Promise.all([
    import('@posteulen/shared/live/coverage.ts'),
    import('@posteulen/shared/live/coverage-data.ts'),
  ])
    .then(([coverage, data]) => {
      isCovered = coverage.isCovered;
      liveClock.mask = coverage.decodeCoverage(data.COVERAGE_RUNS);
    })
    .catch(() => {
      // Offline or outdated: try again with the next watcher.
      loading = null;
    });
  return loading;
}

export function coveredAt(point: { lat: number; lon: number }): boolean {
  const mask = liveClock.mask;
  return mask !== null && isCovered !== null && isCovered(mask, point);
}

function tick(): void {
  if (document.visibilityState === 'visible') liveClock.now = Date.now();
}

/**
 * A page with owls on their way watches the clock (returns the function that ends watching).
 * One timer for all watchers, paused effectively while the page is hidden.
 */
export function watchLive(): () => void {
  if (!liveSupported()) return () => undefined;
  void loadCoverage();
  watchers += 1;
  if (watchers === 1) {
    liveClock.now = Date.now();
    timer = setInterval(tick, LIVE.BUTTON_CHECK_MS);
    document.addEventListener('visibilitychange', tick);
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    watchers -= 1;
    if (watchers === 0) {
      if (timer !== null) clearInterval(timer);
      timer = null;
      document.removeEventListener('visibilitychange', tick);
    }
  };
}

/** v3.0.1: watching time was used – the buttons look again at once (not only in 30 s). */
export function liveTimeChanged(): void {
  liveClock.now = Date.now();
}

/** Is the live view on offer for this owl right now? */
export function liveOffered(track: LiveTrack | null | undefined, now = liveClock.now): boolean {
  if (!track || !liveSupported() || liveClock.mask === null) return false;
  const accountId = currentContext()?.accountId;
  if (accountId === undefined || watchTimeLeft(accountId, now) <= 0) return false;
  return liveStatus(track, now, coveredAt) === 'ok';
}
