/**
 * System chat (SPEC 8.4, 11.1, Anhang C): messages appear immediately, no replies, no read
 * status. Parameters are plain values (names at the time of the event, amounts).
 */
import type { Context } from '../context.ts';
import type { Database } from '../db/database.ts';
import { randomId } from '../security/ids.ts';

export type SystemMessageType =
  | 'contact_confirmed'
  | 'contact_removed'
  | 'contact_renamed'
  /** v3.3.0: a contact moved – how far away it lives now (SPEC 7.3). */
  | 'contact_moved'
  | 'contact_deleted'
  | 'key_warning'
  | 'letter_returned'
  | 'password_changed'
  | 'two_factor_on'
  | 'two_factor_off'
  | 'owl_home'
  | 'gold_arrived'
  | 'owl_gift_received'
  | 'chick_gift_received'
  | 'owl_sick'
  | 'owl_healthy'
  | 'rescue_joined'
  | 'owl_globe'
  /** v1.3.2: the moon and the crown (SPEC 9.2.1). */
  | 'owl_moon'
  | 'owl_crown'
  | 'eggs_laid'
  | 'chicks_hatched'
  | 'chicks_hatched_gift'
  | 'clutch_reminder'
  | 'clutch_lot'
  | 'clutch_kept'
  | 'chick_adult'
  | 'loan_expired'
  | 'menagerie_done'
  | 'deletion_warning'
  | 'deletion_cancelled'
  | 'broadcast'
  | 'donation'
  | 'update_notes'
  | 'letters_purged'
  | 'loan_back'
  /** v0.8: a bot of the control centre gave an owl (event) / was deleted by the operator. */
  | 'bot_owl_gift'
  | 'bot_deleted'
  /** v0.8.2: a visiting owl rests with the user until a time. */
  | 'owl_resting'
  /** v1.3.1: owl biscuits or treats of a bot in the pouch; the privilege set by the admin. */
  | 'bag_gift'
  | 'privilege_granted'
  | 'privilege_ended'
  /** v1.4: bored and escaped owls, the most own owls, all chicks to give away, holidays. */
  | 'owl_bored'
  | 'owl_escaped'
  | 'owl_limit'
  | 'chicks_hatched_gift_all'
  | 'bot_owl_gift_full'
  | 'vacation_started'
  | 'vacation_ended'
  | 'vacation_ended_early'
  /** v1.5.0: 1,000, 5,000 … letters between people on the instance (SPEC 11.1). */
  | 'letters_milestone'
  /**
   * v1.5.3: news from the admin panel for up to three players chosen by the admin (SPEC 13
   * item 16): granted and ended, a new entry of the error log, a message to the admin, an event
   * of the control centre an hour ahead, the weekly report.
   */
  | 'admin_info_granted'
  | 'admin_info_ended'
  | 'admin_info_error'
  | 'admin_info_feedback'
  | 'admin_info_event'
  | 'admin_info_weekly'
  /**
   * v2.0.0: the owl bazaar (SPEC 9.13) – a swap, an offer that ran out, an offer whose owl can no
   * longer be given, all offers of a player who may not swap right now.
   */
  | 'bazaar_trade'
  | 'bazaar_offer_expired'
  | 'bazaar_offer_removed'
  | 'bazaar_offers_closed'
  /** v2.0.2: the gift holidays begin (SPEC 9.1.5). */
  | 'gift_holiday_christmas'
  | 'gift_holiday_easter';

/**
 * Stores a system message without telling open apps (v1.5.3: also usable where only the database
 * is at hand, e.g. the error log written by `posteulen-cli report`). Keeps the latest 500.
 */
export function storeSystemMessage(
  db: Database,
  userId: string,
  type: SystemMessageType,
  params: Record<string, string | number>,
  now: number,
  arrivalImage: string | null = null,
): void {
  db.run(
    'INSERT INTO system_messages (id, user_id, type, params, created_at, arrival_image) VALUES (?, ?, ?, ?, ?, ?)',
    randomId(),
    userId,
    type,
    JSON.stringify(params),
    now,
    arrivalImage,
  );
  db.run(
    'DELETE FROM system_messages WHERE user_id = ? AND id NOT IN (SELECT id FROM system_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 500)',
    userId,
    userId,
  );
}

export function addSystemMessage(
  ctx: Context,
  userId: string,
  type: SystemMessageType,
  params: Record<string, string | number>,
  now: number,
  after?: (work: () => void) => void,
  /** Species whose arrival image belongs to this message (delivery without a letter, 9.2.6). */
  arrivalImage: string | null = null,
): void {
  storeSystemMessage(ctx.db, userId, type, params, now, arrivalImage);
  const notify = (): void => ctx.hub.notify(userId, 'system');
  if (after) after(notify);
  else notify();
}
