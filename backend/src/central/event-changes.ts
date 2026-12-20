/**
 * v1.5.2: events of the control centre after they ran (SPEC 10.8, 10.10, 10.12).
 *
 * - Editing: the four texts, the pictures and the context. Only letters nobody has read yet
 *   change: plain letters get the new text at once; letters the AI had personalised keep their
 *   text until the runner has personalised the new one (`rewrite`, `runner.ts`).
 * - Deleting (after a fresh login): the event goes with all its letters, the bot owls of the
 *   event still out vanish, and the conversation it started goes as well – the players' replies
 *   up to the next event letter and the bot's spontaneous answers to them. Gifts that already
 *   arrived stay with the players (gold, owl, pouch), together with their booking and system
 *   message; gifts still on their way vanish with the owl. A move of the bot stays. The daily
 *   counters of the bot (`central_bot_stats`) stay, like after the 36-month clean-up.
 */
import type { EventContentType } from '@posteulen/shared/schemas/bots.ts';
import type { Context } from '../context.ts';
import { HttpError } from '../http/errors.ts';
import { languageOf } from '../accounts/language.ts';
import { finishFlight, loadFlight, routeOf, turnBack } from '../flights/service.ts';
import { checkLetter, deleteEvent, normalizedSets } from './admin.ts';
import { ownOwlFree } from './flights.ts';
import { pruneMedia } from './media.ts';
import {
  eventById,
  eventText,
  giftOwlsOf,
  mediaOf,
  parchmentFor,
  type CentralBotRow,
  type EventRow,
} from './model.ts';
import { reconsiderReplies } from './service.ts';

type After = (work: () => void) => void;

/** The language of a letter that started before v1.5.2: the one whose text it still shows. */
function languageOfLetter(
  ctx: Context,
  event: EventRow,
  variant: 'first' | 'follow',
  text: string,
  userId: string,
): 'de' | 'en' {
  const de = eventText(event, variant, 'de');
  const en = eventText(event, variant, 'en');
  if (text === de && text !== en) return 'de';
  if (text === en && text !== de) return 'en';
  return languageOf(ctx, userId);
}

/** Changing an event that ran: texts, pictures and context (SPEC 10.8). */
export function editStartedEvent(
  ctx: Context,
  bot: CentralBotRow,
  eventId: string,
  input: Omit<EventContentType, 'token'>,
  now: number,
  after: After,
): { changed: number; rewriting: number } {
  const event = eventById(ctx, eventId);
  if (event?.bot_id !== bot.id) throw new HttpError(404, 'not_found');
  if (event.state === 'planned') throw new HttpError(409, 'event_planned');
  if ((input.letter !== null) !== (event.has_letter === 1)) throw new HttpError(400, 'bad_request');
  // v3.3.0: texts per species stay texts per species, for the same species (SPEC 10.8).
  if ((input.letter?.speciesTexts !== undefined) !== (event.species_texts !== null) && input.letter)
    throw new HttpError(400, 'bad_request');
  if (input.letter) checkLetter(ctx, bot.id, input.letter, event.parchment, giftOwlsOf(event));
  const texts = input.letter?.texts;
  const sets = input.letter?.speciesTexts;
  ctx.db.run(
    `UPDATE central_bot_events SET text_first_de = ?, text_first_en = ?, text_follow_de = ?, text_follow_en = ?,
            species_texts = ?, media = ?, context = ?, updated_at = ? WHERE id = ?`,
    texts?.de.first.normalize('NFC') ?? event.text_first_de,
    texts?.en.first.normalize('NFC') ?? event.text_first_en,
    texts?.de.follow.normalize('NFC') ?? event.text_follow_de,
    texts?.en.follow.normalize('NFC') ?? event.text_follow_en,
    sets ? JSON.stringify(normalizedSets(sets)) : event.species_texts,
    input.letter ? JSON.stringify(input.letter.media) : event.media,
    input.context,
    now,
    event.id,
  );
  const fresh = eventById(ctx, event.id);
  let changed = 0;
  let rewriting = 0;
  if (fresh && fresh.has_letter === 1) {
    // Letters of the event nobody has read yet: in flight or delivered and unread.
    const open = ctx.db.all<{
      delivery: string;
      user_id: string;
      variant: 'first' | 'follow' | null;
      language: 'de' | 'en' | null;
      personalized: number;
      letter: string;
      plaintext: string | null;
      gift_species: string | null;
    }>(
      `SELECT d.id AS delivery, d.user_id, d.variant, d.language, d.personalized, l.id AS letter, l.plaintext,
              d.gift_species
         FROM central_bot_deliveries d JOIN letters l ON l.id = d.letter_id
        WHERE d.event_id = ? AND l.read = 0 AND l.status IN ('in_flight', 'delivered')`,
      event.id,
    );
    const media = mediaOf(fresh);
    const users = new Set<string>();
    for (const row of open) {
      const variant = row.variant ?? 'follow';
      const language =
        row.language ?? languageOfLetter(ctx, event, variant, row.plaintext ?? '', row.user_id);
      if (row.personalized === 1) {
        // The AI writes the reaction again with the new text (runner); the old text stays until then.
        ctx.db.run(
          'UPDATE central_bot_deliveries SET rewrite = 1, language = ? WHERE id = ?',
          language,
          row.delivery,
        );
        rewriting++;
        continue;
      }
      const text = eventText(fresh, variant, language, row.gift_species);
      ctx.db.run(
        'UPDATE letters SET plaintext = ?, parchment = ?, media = ? WHERE id = ? AND read = 0',
        text,
        parchmentFor(text, fresh.parchment),
        media.length > 0 ? JSON.stringify(media) : null,
        row.letter,
      );
      ctx.db.run(
        'UPDATE central_bot_deliveries SET language = ? WHERE id = ?',
        language,
        row.delivery,
      );
      users.add(row.user_id);
      changed++;
    }
    if (rewriting > 0) ctx.queue.schedule('cbot_kick', `${bot.id}:`, now);
    for (const user of users) after(() => ctx.hub.notify(user, 'chats'));
  }
  pruneMedia(ctx, now, bot.id);
  return { changed, rewriting };
}

/** A bot flight vanishes without a trace: its letters go with it (SPEC 10.10). */
function dropBotFlight(ctx: Context, flightId: string | null, now: number): void {
  if (!flightId) return;
  const flight = loadFlight(ctx, flightId);
  if (flight?.state !== 'active') return;
  ctx.db.run('DELETE FROM letters WHERE flight_id = ?', flight.id);
  finishFlight(ctx, flight.id);
  if (flight.owl_kind === 'bot' && flight.bot_peer_id)
    ownOwlFree(ctx, flight.holder_id, flight.bot_peer_id, now);
}

/** Deleting an event completely – also after it ran (SPEC 10.10). */
export function purgeEvent(
  ctx: Context,
  bot: CentralBotRow,
  eventId: string,
  now: number,
  after: After,
): { letters: number; replies: number } {
  const event = eventById(ctx, eventId);
  if (event?.bot_id !== bot.id) throw new HttpError(404, 'not_found');
  if (event.state === 'planned' && event.due_at > now) {
    deleteEvent(ctx, bot, eventId, now);
    return { letters: 0, replies: 0 };
  }
  const deliveries = ctx.db.all<{ user_id: string; flight_id: string | null }>(
    'SELECT user_id, flight_id FROM central_bot_deliveries WHERE event_id = ?',
    event.id,
  );
  const players = new Set(deliveries.map((delivery) => delivery.user_id));
  // The event's own letters (with the moment the player got them, if delivered).
  const eventLetters = ctx.db.all<{
    id: string;
    recipient_id: string;
    status: string;
    arrives_at: number;
  }>('SELECT id, recipient_id, status, arrives_at FROM letters WHERE bot_event_id = ?', event.id);
  for (const letter of eventLetters) players.add(letter.recipient_id);
  const gone = new Set(eventLetters.map((letter) => letter.id));
  let replies = 0;
  // The conversation this letter started: the player's letters from its arrival until the next
  // event letter of the bot reached them, and the bot's spontaneous answers in between.
  for (const letter of eventLetters) {
    if (letter.status !== 'delivered') continue;
    const user = letter.recipient_id;
    const next =
      ctx.db.get<{ at: number | null }>(
        `SELECT MIN(arrives_at) AS at FROM letters
          WHERE sender_id = ? AND recipient_id = ? AND bot_event_id IS NOT NULL AND bot_event_id != ?
            AND status = 'delivered' AND arrives_at > ?`,
        bot.id,
        user,
        event.id,
        letter.arrives_at,
      )?.at ?? Number.MAX_SAFE_INTEGER;
    const spontaneous = ctx.db.all<{ id: string; flight_id: string | null }>(
      `SELECT id, flight_id FROM letters
        WHERE sender_id = ? AND recipient_id = ? AND bot_event_id IS NULL AND sent_at >= ? AND sent_at < ?`,
      bot.id,
      user,
      letter.arrives_at,
      next,
    );
    for (const answer of spontaneous) {
      gone.add(answer.id);
      dropBotFlight(ctx, answer.flight_id, now);
      ctx.db.run('DELETE FROM central_bot_deliveries WHERE letter_id = ?', answer.id);
    }
    const written = ctx.db.all<{ id: string; status: string; flight_id: string | null }>(
      `SELECT id, status, flight_id FROM letters
        WHERE sender_id = ? AND recipient_id = ? AND sent_at >= ? AND sent_at < ?`,
      user,
      bot.id,
      letter.arrives_at,
      next,
    );
    for (const reply of written) {
      replies++;
      gone.add(reply.id);
      ctx.db.run('DELETE FROM central_bot_inbox WHERE letter_id = ?', reply.id);
      ctx.db.run('DELETE FROM letters WHERE id = ?', reply.id);
      if (reply.status !== 'in_flight' || !reply.flight_id) continue;
      // Still on its way with the player's own or loan owl: without other letters for the bot
      // on board, the owl turns back (9.5).
      const flight = loadFlight(ctx, reply.flight_id);
      if (flight?.state !== 'active' || flight.holder_id !== user) continue;
      const left = ctx.db.get(
        "SELECT 1 FROM letters WHERE flight_id = ? AND recipient_id = ? AND status = 'in_flight'",
        flight.id,
        bot.id,
      );
      if (
        !left &&
        routeOf(flight).some((stop) => stop.userId === bot.id && stop.status === 'pending')
      )
        turnBack(ctx, flight, bot.id, now, after);
    }
  }
  // The event's owls still out vanish with everything on board.
  for (const delivery of deliveries) dropBotFlight(ctx, delivery.flight_id, now);
  // Letters of the players that were answered by a deleted letter wait for an answer again.
  const answeredBy = [...gone];
  for (const id of answeredBy) {
    for (const open of ctx.db.all<{ letter_id: string }>(
      'SELECT letter_id FROM central_bot_inbox WHERE answered_by = ?',
      id,
    )) {
      ctx.db.run(
        "UPDATE central_bot_inbox SET state = 'arrived', answered_by = NULL WHERE letter_id = ?",
        open.letter_id,
      );
      ctx.db.run('UPDATE letters SET read = 0 WHERE id = ?', open.letter_id);
    }
  }
  ctx.db.run('DELETE FROM letters WHERE bot_event_id = ?', event.id);
  ctx.queue.cancel('cbot_event', event.id);
  ctx.queue.cancel('cbot_archive', event.id);
  // Deliveries hang on the event (CASCADE).
  ctx.db.run('DELETE FROM central_bot_events WHERE id = ?', event.id);
  for (const user of players) tidyPlayer(ctx, bot.id, user);
  reconsiderReplies(ctx, bot.id, now);
  pruneMedia(ctx, now, bot.id);
  for (const user of players) after(() => ctx.hub.notify(user, 'chats', 'contacts', 'map', 'owls'));
  return { letters: eventLetters.length, replies };
}

/**
 * After letters of a bot went: the unread counter, the bot's memory of the player (it may hold
 * deleted letters) and – without any letter left – the chat and the first contact.
 */
function tidyPlayer(ctx: Context, botId: string, userId: string): void {
  const fromBot = ctx.db.get(
    'SELECT 1 FROM letters WHERE sender_id = ? AND recipient_id = ?',
    botId,
    userId,
  );
  const toBot = ctx.db.get(
    'SELECT 1 FROM letters WHERE sender_id = ? AND recipient_id = ?',
    userId,
    botId,
  );
  if (!fromBot && !toBot) {
    ctx.db.run('DELETE FROM chats WHERE owner_id = ? AND peer_id = ?', userId, botId);
    ctx.db.run(
      'UPDATE central_bot_players SET known = 0, first_started = 0 WHERE bot_id = ? AND user_id = ?',
      botId,
      userId,
    );
    return;
  }
  if (!fromBot)
    ctx.db.run(
      'UPDATE central_bot_players SET first_started = 0 WHERE bot_id = ? AND user_id = ?',
      botId,
      userId,
    );
  ctx.db.run(
    `UPDATE chats SET bot_summary = NULL, bot_summarized_until = NULL,
            unread = (SELECT COUNT(*) FROM letters WHERE recipient_id = ? AND sender_id = ?
                         AND status = 'delivered' AND read = 0 AND recipient_has = 1)
      WHERE owner_id = ? AND peer_id = ?`,
    userId,
    botId,
    userId,
    botId,
  );
}
