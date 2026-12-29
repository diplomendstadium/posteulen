/**
 * v1.5.3: admin info (SPEC 13 item 16) – the admin names up to three players (for good or until a
 * point in time) who get news from the admin panel as system messages, without push:
 * - every new entry of the error log (all severities, as written) and every message to the admin
 *   with its full text (admin-info-store.ts, from the error log and the feedback),
 * - an event of the bots control centre an hour before it runs (what it holds),
 * - every Monday the figures of the panel (weekly report).
 * They are told when the access starts and ends; when it ends, their admin news are removed.
 * Admin news go after 90 days in any case (daily at 08:00 UTC).
 */
import { ADMIN_INFO, TIME } from '@posteulen/shared/constants.ts';
import { normalizeName } from '@posteulen/shared/names.ts';
import type { Context } from '../context.ts';
import { HttpError } from '../http/errors.ts';
import { addSystemMessage } from '../messages/system.ts';
import { centralBot, eventById, giftOwlsOf } from '../central/model.ts';
import { adminInfoRecipients, pruneAdminInfo, sendAdminInfo } from './admin-info-store.ts';

export { scheduleEventNotice } from './admin-info-store.ts';
import { adminStats } from './operations.ts';
import { serverFacts } from './server-info.ts';
import { serverLoad } from './server-load.ts';

type After = (work: () => void) => void;

export interface AdminInfoEntry {
  readonly name: string;
  readonly since: number;
  readonly until: number | null;
}

/** The players who get the admin info now, the longest first (ended ones are removed). */
export function listAdminInfo(ctx: Context, now: number): AdminInfoEntry[] {
  return ctx.db
    .all<{ name_display: string; since_at: number; until_at: number | null }>(
      `SELECT u.name_display, r.since_at, r.until_at
         FROM admin_info_recipients r JOIN users u ON u.id = r.user_id
        WHERE (r.until_at IS NULL OR r.until_at > ?) AND u.state != 'deleting'
        ORDER BY r.since_at, u.name_display`,
      now,
    )
    .map((row) => ({ name: row.name_display, since: row.since_at, until: row.until_at }));
}

function userByName(ctx: Context, name: string): { id: string; name: string } {
  const row = ctx.db.get<{ id: string; name_display: string }>(
    "SELECT id, name_display FROM users WHERE name_key = ? AND state != 'deleting'",
    normalizeName(name.trim()),
  );
  if (!row) throw new HttpError(404, 'user_not_found');
  return { id: row.id, name: row.name_display };
}

/**
 * Adds a player (or changes the end of one already there). At most three; a player who is new
 * to it gets a system message, so does one whose end changed.
 */
export function grantAdminInfo(
  ctx: Context,
  name: string,
  until: number | null,
  now: number,
  after: After,
): AdminInfoEntry {
  if (until !== null && until <= now) throw new HttpError(400, 'admin_info_until');
  const user = userByName(ctx, name);
  const current = adminInfoRecipients(ctx.db, now);
  if (!current.includes(user.id) && current.length >= ADMIN_INFO.MAX_RECIPIENTS)
    throw new HttpError(409, 'admin_info_full');
  // An ended access that was not cleaned up yet is replaced.
  ctx.db.run(
    `INSERT INTO admin_info_recipients (user_id, since_at, until_at) VALUES (?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET until_at = excluded.until_at,
         since_at = CASE WHEN admin_info_recipients.until_at IS NOT NULL
                          AND admin_info_recipients.until_at <= excluded.since_at
                         THEN excluded.since_at ELSE admin_info_recipients.since_at END`,
    user.id,
    now,
    until,
  );
  ctx.queue.cancel('admin_info_end', user.id);
  if (until !== null) ctx.queue.schedule('admin_info_end', user.id, until);
  addSystemMessage(ctx, user.id, 'admin_info_granted', until === null ? {} : { until }, now, after);
  const since =
    ctx.db.get<{ since_at: number }>(
      'SELECT since_at FROM admin_info_recipients WHERE user_id = ?',
      user.id,
    )?.since_at ?? now;
  return { name: user.name, since, until };
}

/** Ends the access of a player: the admin news go, the player gets a system message. */
function endAccess(ctx: Context, userId: string, now: number, after: After): void {
  ctx.db.run('DELETE FROM admin_info_recipients WHERE user_id = ?', userId);
  ctx.queue.cancel('admin_info_end', userId);
  pruneAdminInfo(ctx.db, now, userId);
  addSystemMessage(ctx, userId, 'admin_info_ended', {}, now, after);
}

/** Takes the access back at once (admin). */
export function revokeAdminInfo(ctx: Context, name: string, now: number, after: After): void {
  const user = userByName(ctx, name);
  const exists = ctx.db.get<{ n: number }>(
    'SELECT COUNT(*) AS n FROM admin_info_recipients WHERE user_id = ?',
    user.id,
  );
  if (!exists?.n) throw new HttpError(404, 'admin_info_not_found');
  endAccess(ctx, user.id, now, after);
}

/** What an event holds, for the notice (names and numbers only, no texts). */
export function eventNotice(ctx: Context, eventId: string): Record<string, string | number> | null {
  const event = eventById(ctx, eventId);
  if (event?.state !== 'planned') return null;
  const bot = centralBot(ctx, event.bot_id);
  // A bot that is not active at its time does not run the event (SPEC 10.8).
  if (bot?.state !== 'active') return null;
  const params: Record<string, string | number> = {
    bot: bot.name,
    at: event.due_at,
    letter: event.has_letter ? 1 : 0,
    move: event.move_lat !== null ? 1 : 0,
  };
  if (event.gift_gold !== null) params['gold'] = event.gift_gold;
  const owls = giftOwlsOf(event);
  if (owls) {
    params['species'] = owls.species.join(',');
    if (owls.chick) params['chick'] = 1;
  }
  if (event.gift_biscuits !== null) params['biscuits'] = event.gift_biscuits;
  if (event.gift_treats !== null) params['treats'] = event.gift_treats;
  if (event.gift_mealworms !== null) params['mealworms'] = event.gift_mealworms;
  return params;
}

/** The figures of the panel for the weekly report (-1: unknown). */
export function weeklyReport(ctx: Context, now: number): Record<string, string | number> {
  const stats = adminStats(ctx, now);
  const since = now - 7 * TIME.DAY;
  const count = (sql: string, ...params: (string | number)[]): number =>
    ctx.db.get<{ n: number | null }>(sql, ...params)?.n ?? 0;
  const severity = (level: string): number =>
    count('SELECT COUNT(*) AS n FROM error_log WHERE at >= ? AND severity = ?', since, level);
  const load = serverLoad(ctx.config.serverLoadFile, ctx.config.dataDir, now);
  const info = serverFacts(ctx.config);
  const known = (value: number | null): number => (value === null ? -1 : Math.round(value));
  return {
    accounts: stats.accounts.current,
    active: stats.accounts.active30,
    lettersWeek: stats.letters.last7,
    lettersTotal: stats.letters.total,
    owls: stats.owls.reduce((sum, row) => sum + row.count, 0),
    errors: severity('error'),
    warnings: severity('warning'),
    infos: severity('info'),
    unread: count('SELECT COUNT(*) AS n FROM error_log WHERE read = 0'),
    feedback: count('SELECT COUNT(*) AS n FROM feedback WHERE created_at >= ?', since),
    cpu: known(load.cpu),
    ram: known(load.ram),
    disk: known(load.disk),
    apt: info.aptUpdates ?? -1,
    version: info.version,
    latest: info.updateAvailable && info.latest ? info.latest : '',
    osv: info.osv.state ?? 'none',
    osvFound: info.osv.findings.length,
  };
}

export function registerAdminInfoHandlers(ctx: Context): void {
  ctx.queue.on('admin_info_end', (event, tools) => {
    const row = ctx.db.get<{ until_at: number | null }>(
      'SELECT until_at FROM admin_info_recipients WHERE user_id = ?',
      event.ref,
    );
    // Granted again for good or for longer meanwhile: nothing to do.
    if (!row || row.until_at === null || row.until_at > event.logicalAt) return;
    endAccess(ctx, event.ref, event.logicalAt, tools.after);
  });
  ctx.queue.on('admin_info_event', (event) => {
    const params = eventNotice(ctx, event.ref);
    if (params) sendAdminInfo(ctx.db, 'admin_info_event', params, event.logicalAt);
  });
  // Every day: news older than 90 days go; on Mondays the weekly report.
  ctx.queue.registerDaily({
    name: 'admin_info',
    hourUtc: ADMIN_INFO.WEEKLY_HOUR_UTC,
    catchUpEveryDay: false,
    run: (day, logicalAt) => {
      pruneAdminInfo(ctx.db, logicalAt);
      if (new Date(`${day}T00:00:00Z`).getUTCDay() !== ADMIN_INFO.WEEKLY_DAY) return;
      if (adminInfoRecipients(ctx.db, logicalAt).length === 0) return;
      sendAdminInfo(ctx.db, 'admin_info_weekly', weeklyReport(ctx, logicalAt), logicalAt);
    },
  });
}
