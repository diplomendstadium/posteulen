/**
 * v2.0.2: the gift holidays (SPEC 9.1.5, Anhang C). At the start of Christmas (21 December) and
 * Easter (Good Friday), 00:00 UTC, every account gets a friendly system message (no push): until
 * the end of the holidays active players may give gold and owls and swap in the bazaar as often
 * as they like. Each holiday is announced once (`meta` `gift_holiday`, its first day) – also if
 * the server was down at midnight or the update came during the holidays.
 */
import { giftHolidayAt } from '@posteulen/shared/game/holidays.ts';
import type { Context } from '../context.ts';
import { addSystemMessage } from './system.ts';

type After = (work: () => void) => void;

const KEY = 'gift_holiday';

/** Announces the holiday running at `at` once to every account. Returns the accounts told. */
export function announceGiftHoliday(ctx: Context, at: number, after?: After): number {
  const holiday = giftHolidayAt(at);
  if (!holiday) return 0;
  const done = ctx.db.get<{ value: string }>('SELECT value FROM meta WHERE key = ?', KEY);
  if (done?.value === holiday.from) return 0;
  ctx.db.run(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    KEY,
    holiday.from,
  );
  const users = ctx.db.all<{ id: string }>("SELECT id FROM users WHERE state != 'deleting'");
  const type = holiday.kind === 'christmas' ? 'gift_holiday_christmas' : 'gift_holiday_easter';
  for (const user of users)
    addSystemMessage(ctx, user.id, type, { until: holiday.endsAt }, at, after);
  return users.length;
}

export function registerGiftHolidayJob(ctx: Context): void {
  ctx.queue.registerDaily({
    name: 'gift_holiday',
    hourUtc: 0,
    catchUpEveryDay: false,
    run: (_day, logicalAt, tools) => {
      announceGiftHoliday(ctx, logicalAt, tools.after);
    },
  });
}

/** Start-up: an update or restart during the holidays still announces them (once). */
export function initGiftHoliday(ctx: Context): number {
  const now = ctx.now();
  return ctx.db.transaction(() => announceGiftHoliday(ctx, now));
}
