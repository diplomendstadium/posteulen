/**
 * Long conversations (SPEC 8.4): a chat with more than 10 letters (or a system chat with more
 * than 10 messages) first shows only the latest 10; every tap on "Ältere Briefe im Keller
 * suchen" adds the next 30 older ones. Letters the user has not seen yet are always included,
 * so opening a chat can still start at the oldest unread one. Pure function over counts.
 */
import { CHAT } from './constants.ts';

/**
 * Index (0-based, oldest first) of the first item to send; 0 means everything. `firstPending` is
 * the index of the oldest item that must be shown (unread, arrival image pending), or null;
 * `more` counts the taps on the cellar button (each one reaches `CHAT.CELLAR_STEP` further back).
 */
export function windowStart(total: number, firstPending: number | null, more = 0): number {
  if (total < CHAT.WINDOW_FROM) return 0;
  const latest = total - CHAT.RECENT;
  const start = firstPending === null ? latest : Math.max(0, Math.min(latest, firstPending));
  return Math.max(0, start - Math.max(0, more) * CHAT.CELLAR_STEP);
}
