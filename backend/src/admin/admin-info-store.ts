/**
 * v1.5.3: news from the admin panel as system messages for up to three players chosen by the
 * admin (SPEC 13 item 16) – the part that needs only the database, so that also an entry of the
 * error log written by `posteulen-cli report` (another process) reaches them. Open apps are told
 * after the current transaction (`setAdminInfoNotifier`, set by the server; not in the CLI).
 */
import { ADMIN_INFO, TIME } from '@posteulen/shared/constants.ts';
import type { Context } from '../context.ts';
import type { Database } from '../db/database.ts';
import { storeSystemMessage, type SystemMessageType } from '../messages/system.ts';

export type AdminInfoType =
  'admin_info_error' | 'admin_info_feedback' | 'admin_info_event' | 'admin_info_weekly';

/** The content messages – removed after 90 days and when the access ends (not granted/ended). */
export const ADMIN_INFO_CONTENT: readonly SystemMessageType[] = [
  'admin_info_error',
  'admin_info_feedback',
  'admin_info_event',
  'admin_info_weekly',
];

let notifier: ((userId: string) => void) | null = null;

/** The server tells open apps about new system messages (SSE); the CLI has no apps to tell. */
export function setAdminInfoNotifier(notify: ((userId: string) => void) | null): void {
  notifier = notify;
}

/** The players who get the admin info now (an ended access counts as gone). */
export function adminInfoRecipients(db: Database, now: number): string[] {
  return db
    .all<{ user_id: string }>(
      `SELECT r.user_id FROM admin_info_recipients r JOIN users u ON u.id = r.user_id
        WHERE (r.until_at IS NULL OR r.until_at > ?) AND u.state != 'deleting'
        ORDER BY r.since_at, r.user_id`,
      now,
    )
    .map((row) => row.user_id);
}

/**
 * Sends a piece of news to every recipient (inside the caller's transaction). Never throws:
 * the news must not break what caused it (an error log entry, a message to the admin).
 */
export function sendAdminInfo(
  db: Database,
  type: AdminInfoType,
  params: Record<string, string | number>,
  now: number,
): number {
  try {
    const users = adminInfoRecipients(db, now);
    for (const user of users) storeSystemMessage(db, user, type, params, now);
    if (users.length > 0 && notifier) {
      const notify = notifier;
      // After the transaction that is running now (transactions are synchronous).
      setImmediate(() => {
        for (const user of users) notify(user);
      });
    }
    return users.length;
  } catch {
    return 0;
  }
}

/**
 * Removes the admin news of one player whose access ended (also the welcome), or all content
 * messages older than 90 days.
 */
export function pruneAdminInfo(db: Database, now: number, userId?: string): void {
  const types = ADMIN_INFO_CONTENT.map(() => '?').join(', ');
  // When the access ends, the welcome goes, too: only the farewell stays.
  if (userId !== undefined)
    db.run(
      `DELETE FROM system_messages WHERE user_id = ? AND type IN (${types}, 'admin_info_granted')`,
      userId,
      ...ADMIN_INFO_CONTENT,
    );
  else
    db.run(
      `DELETE FROM system_messages WHERE type IN (${types}) AND created_at < ?`,
      ...ADMIN_INFO_CONTENT,
      now - ADMIN_INFO.RETENTION_DAYS * TIME.DAY,
    );
}

/**
 * Plans the notice about an event of the control centre an hour before it runs – at once if
 * that is already past (called whenever the event is planned or moved, service.ts).
 */
export function scheduleEventNotice(ctx: Context, eventId: string, dueAt: number): void {
  ctx.queue.cancel('admin_info_event', eventId);
  const at = Math.max(ctx.now(), dueAt - ADMIN_INFO.EVENT_LEAD_MINUTES * TIME.MINUTE);
  if (at < dueAt) ctx.queue.schedule('admin_info_event', eventId, at);
}
