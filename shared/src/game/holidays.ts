/**
 * v2.0.2: the gift holidays (SPEC 9.1.5) – Christmas from 21 to 24 December and Easter from Good
 * Friday to Easter Sunday, as UTC days. On these days giving gold or owls and swapping in the
 * bazaar is not limited to once in 14 days, so players can make others happy. Pure functions.
 */
import { GIFT_HOLIDAYS } from '../constants.ts';

export type GiftHolidayKind = 'christmas' | 'easter';

export interface GiftHoliday {
  readonly kind: GiftHolidayKind;
  /** First and last UTC day (YYYY-MM-DD, both included). */
  readonly from: string;
  readonly to: string;
  /** Start (00:00 UTC of `from`) and end (00:00 UTC after `to`), ms. */
  readonly startsAt: number;
  readonly endsAt: number;
}

const DAY_MS = 86_400_000;

function dayOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function dayStart(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}

/** Easter Sunday of a Gregorian year (anonymous Gregorian computus), YYYY-MM-DD. */
export function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function holiday(kind: GiftHolidayKind, from: string, to: string): GiftHoliday {
  return { kind, from, to, startsAt: dayStart(from), endsAt: dayStart(to) + DAY_MS };
}

/** The two gift holidays of a year, in calendar order (Easter, then Christmas). */
export function giftHolidays(year: number): readonly [GiftHoliday, GiftHoliday] {
  const easter = dayStart(easterSunday(year));
  const month = String(GIFT_HOLIDAYS.CHRISTMAS_MONTH).padStart(2, '0');
  const pad = (day: number): string => String(day).padStart(2, '0');
  return [
    holiday(
      'easter',
      dayOf(easter + GIFT_HOLIDAYS.EASTER_FROM_OFFSET_DAYS * DAY_MS),
      dayOf(easter + GIFT_HOLIDAYS.EASTER_TO_OFFSET_DAYS * DAY_MS),
    ),
    holiday(
      'christmas',
      `${year}-${month}-${pad(GIFT_HOLIDAYS.CHRISTMAS_FROM_DAY)}`,
      `${year}-${month}-${pad(GIFT_HOLIDAYS.CHRISTMAS_TO_DAY)}`,
    ),
  ];
}

/** The gift holiday a UTC day (YYYY-MM-DD) belongs to, or null. */
export function giftHolidayOfDay(day: string): GiftHoliday | null {
  const year = Number(day.slice(0, 4));
  if (!Number.isInteger(year)) return null;
  return giftHolidays(year).find((entry) => entry.from <= day && day <= entry.to) ?? null;
}

/** The gift holiday running at `at` (ms), or null. */
export function giftHolidayAt(at: number): GiftHoliday | null {
  return giftHolidayOfDay(dayOf(at));
}

/** The next gift holiday that starts after `at` (ms). */
export function nextGiftHoliday(at: number): GiftHoliday {
  const year = new Date(at).getUTCFullYear();
  for (const entry of giftHolidays(year)) {
    if (entry.startsAt > at) return entry;
  }
  // After this year's Christmas started: next year's Easter.
  return giftHolidays(year + 1)[0];
}
