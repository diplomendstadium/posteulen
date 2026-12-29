/**
 * Giving gold or owls away (SPEC 9.1.4, 9.2.7, 9.10): makes it harder to move gold and owls from
 * extra accounts to a main account. Pure rules over a day log of the last 14 days.
 */
import { GIFTS } from '../constants.ts';
import { giftHolidayOfDay } from './holidays.ts';

/** One UTC day of an account in the log: active, letters to / from people (v3.3.4: how many). */
export interface ActivityDay {
  readonly day: string;
  readonly active: boolean;
  readonly sentHuman: number;
  readonly receivedHuman: number;
}

/** The 14 UTC days ending with `today` (oldest first). */
export function giftWindow(today: string): string[] {
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: GIFTS.WINDOW_DAYS }, (_, index) =>
    new Date(end - (GIFTS.WINDOW_DAYS - 1 - index) * 86_400_000).toISOString().slice(0, 10),
  );
}

export type GiftBlock = 'recent_gift' | 'inactive' | 'few_received' | 'few_sent';

/**
 * Why this player may not give gold or an owl right now, or null. Gold transfers and owl gifts
 * count together; the chick a player must give away is exempt and does not count.
 * v2.0.2: on the gift holidays (Christmas, Easter) a recent gift does not hold anyone back; the
 * other conditions stay, and the last gift of the holidays counts afterwards.
 */
export function giftBlock(input: {
  readonly today: string;
  /** UTC day of the last gift of gold or an owl (null: none). */
  readonly lastGiftDay: string | null;
  readonly days: readonly ActivityDay[];
}): GiftBlock | null {
  const window = new Set(giftWindow(input.today));
  if (
    input.lastGiftDay !== null &&
    window.has(input.lastGiftDay) &&
    giftHolidayOfDay(input.today) === null
  )
    return 'recent_gift';
  const inWindow = input.days.filter((entry) => window.has(entry.day));
  const active = new Set(inWindow.filter((entry) => entry.active).map((entry) => entry.day)).size;
  const letters = (pick: (entry: ActivityDay) => number): number =>
    inWindow.reduce((sum, entry) => sum + pick(entry), 0);
  if (active < GIFTS.MIN_ACTIVE_DAYS) return 'inactive';
  if (letters((entry) => entry.receivedHuman) < GIFTS.MIN_RECEIVED_LETTERS) return 'few_received';
  if (letters((entry) => entry.sentHuman) < GIFTS.MIN_SENT_LETTERS) return 'few_sent';
  return null;
}
