/**
 * v0.8: what the control centre changes (SPEC 10.6, 10.8, 10.12): bots (draft → active ⇄ paused),
 * their settings and their planned events. Planned events can be edited and deleted freely; once
 * they ran, only their texts, pictures and context (v1.5.2, `event-changes.ts`). There are no
 * repeating events.
 */
import { CENTRAL_BOTS } from '@posteulen/shared/constants.ts';
import { cargoOf } from '@posteulen/shared/game/owls.ts';
import { checkBotName, checkOwlName } from '@posteulen/shared/names.ts';
import type {
  BotSettingsType,
  EventInputType,
  OwlGiftType,
} from '@posteulen/shared/schemas/bots.ts';
import { letterTextError } from '@posteulen/shared/text-rules.ts';
import type { Context } from '../context.ts';
import { HttpError } from '../http/errors.ts';
import { randomId } from '../security/ids.ts';
import {
  activationProblems,
  botSpeciesAllowed,
  centralBot,
  eventById,
  giftOwlsOf,
  mediaOf,
  speciesTextsField,
  validBotHome,
  type CentralBotRow,
  type EventRow,
  type GiftOwls,
  type LetterSet,
} from './model.ts';
import { pruneMedia } from './media.ts';
import { rerouteForMove } from '../flights/service.ts';
import { reconsiderReplies, scheduleEvent, setBotState } from './service.ts';

/** A bot name: rules of user names, unique among bots and players (SPEC 10.6). */
export function checkNewBotName(
  ctx: Context,
  input: string,
  ownId?: string,
): { display: string; key: string } {
  const name = checkBotName(input.trim());
  // v0.8.3: own message for the longer limit of bot names.
  if (typeof name === 'string')
    throw new HttpError(400, name === 'too_long' ? 'bot_name_too_long' : `name_${name}`);
  const bot = ctx.db.get<{ id: string }>(
    'SELECT id FROM central_bots WHERE name_key = ?',
    name.key,
  );
  if ((bot && bot.id !== ownId) || ctx.db.get('SELECT 1 FROM users WHERE name_key = ?', name.key))
    throw new HttpError(409, 'name_unavailable');
  return name;
}

/** A new bot starts as an empty draft: no home, nobody sees it, it does nothing (SPEC 10.6). */
export function createCentralBot(ctx: Context, nameInput: string, now: number): string {
  const name = checkNewBotName(ctx, nameInput);
  const id = randomId();
  ctx.db.run(
    `INSERT INTO central_bots (id, name, name_key, state, owl_sex, created_at, updated_at)
     VALUES (?, ?, ?, 'draft', ?, ?, ?)`,
    id,
    name.display,
    name.key,
    ctx.random() < 0.5 ? 'f' : 'm',
    now,
    now,
  );
  return id;
}

export function updateSettings(
  ctx: Context,
  bot: CentralBotRow,
  input: BotSettingsType,
  now: number,
): void {
  const name = checkNewBotName(ctx, input.name, bot.id);
  if (input.home && !validBotHome(ctx, input.home.lat, input.home.lon))
    throw new HttpError(400, 'home_not_land');
  if (input.owlSpecies !== null && !botSpeciesAllowed(input.owlSpecies))
    throw new HttpError(400, 'bad_request');
  const owlName = input.owlName?.trim() ?? null;
  if (owlName !== null && owlName !== '') {
    if (Array.from(owlName).length < 2 || Array.from(owlName).length > 20)
      throw new HttpError(400, 'name_too_long');
  }
  const homeLat = input.home ? Math.round(input.home.lat * 100) : null;
  const homeLon = input.home ? Math.round(input.home.lon * 100) : null;
  const moved = homeLat !== bot.home_lat || homeLon !== bot.home_lon;
  // Renaming keeps the conversations: everything hangs on the stable ID (SPEC 10.6).
  ctx.db.run(
    `UPDATE central_bots SET name = ?, name_key = ?, character = ?, home_lat = ?, home_lon = ?, owl_mode = ?,
            owl_species = ?, owl_name = ?, owl_sex = ?, motivation = ?, rest_hours = ?, player_owls = ?,
            updated_at = ?
      WHERE id = ?`,
    name.display,
    name.key,
    input.character,
    homeLat,
    homeLon,
    input.owlMode,
    input.owlSpecies,
    owlName === '' ? null : owlName,
    // v1.4.3: chosen in the control centre (SPEC 10.6); flights already on their way keep theirs.
    input.owlSex ?? bot.owl_sex,
    input.motivation,
    input.restHours,
    input.playerOwls ? 1 : 0,
    now,
    bot.id,
  );
  const fresh = centralBot(ctx, bot.id);
  if (fresh && fresh.state !== 'draft' && activationProblems(ctx, fresh).length > 0)
    throw new HttpError(400, 'bot_incomplete');
  // A new home: owls on their way to the bot (and its own owls flying home) adjust their course.
  if (moved && homeLat !== null) rerouteForMove(ctx, bot.id, now, () => undefined);
}

/** Activation needs a valid configuration and is confirmed separately in the UI. */
export function changeState(
  ctx: Context,
  bot: CentralBotRow,
  state: 'active' | 'paused',
  now: number,
): void {
  if (state === 'active') {
    const problems = activationProblems(ctx, bot);
    if (problems.length > 0) throw new HttpError(400, 'bot_incomplete', { problems });
  } else if (bot.state === 'draft') {
    throw new HttpError(400, 'bad_request');
  }
  setBotState(ctx, bot.id, state, now);
}

/** The four texts and the pictures of an event letter (SPEC 5.9, 10.8, 10.11). */
export function checkLetter(
  ctx: Context,
  botId: string,
  letter: Pick<NonNullable<EventInputType['letter']>, 'texts' | 'media' | 'speciesTexts'>,
  parchment: 'small' | 'large',
  gift: GiftOwls | null,
): void {
  const sets = letter.speciesTexts ? Object.values(letter.speciesTexts) : [];
  if (letter.speciesTexts) {
    // v3.3.0: texts of their own only for an owl gift of 2 or 3 species, one set for each.
    const keys = Object.keys(letter.speciesTexts).sort();
    const species = [...(gift?.species ?? [])].sort();
    if (
      species.length < CENTRAL_BOTS.SPECIES_TEXTS_MIN ||
      species.length > CENTRAL_BOTS.SPECIES_TEXTS_MAX ||
      keys.join() !== species.join()
    )
      throw new HttpError(400, 'bad_request');
  }
  const check = (set: LetterSet, optional: boolean): void => {
    for (const text of [set.de.first, set.de.follow, set.en.first, set.en.follow]) {
      const error = letterTextError(text, parchment);
      // The common texts are not used with texts per species: they may stay empty.
      if (!error || (optional && error === 'empty')) continue;
      throw new HttpError(400, error === 'too_long' ? 'letter_too_long' : 'event_texts');
    }
  };
  check(letter.texts, sets.length > 0);
  for (const set of sets) check(set, false);
  if (new Set(letter.media).size !== letter.media.length) throw new HttpError(400, 'bad_request');
  for (const media of letter.media) {
    if (!ctx.db.get('SELECT 1 FROM central_bot_media WHERE id = ? AND bot_id = ?', media, botId))
      throw new HttpError(400, 'media_unknown');
  }
}

/** v3.3.0: one list of names of an event – trimmed, checked, every name once (SPEC 10.8). */
function giftNameList(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of names) {
    const trimmed = raw.normalize('NFC').trim();
    if (trimmed === '') continue;
    const checked = checkOwlName(trimmed);
    if (typeof checked === 'string') throw new HttpError(400, 'gift_name_invalid');
    if (seen.has(checked.key)) continue;
    seen.add(checked.key);
    list.push(checked.display);
  }
  if (list.length === 0) throw new HttpError(400, 'gift_names_missing');
  if (list.length > CENTRAL_BOTS.GIFT_NAMES_MAX) throw new HttpError(400, 'bad_request');
  return list;
}

/** v3.3.0: the owl gift of the form, checked (species of bots, names of the event's list). */
function giftOwls(gift: OwlGiftType): GiftOwls {
  const species = typeof gift.species === 'string' ? [gift.species] : gift.species;
  if (new Set(species).size !== species.length || !species.every(botSpeciesAllowed))
    throw new HttpError(400, 'bad_request');
  const naming = gift.naming ?? 'recipient';
  const names =
    naming === 'event'
      ? {
          m: giftNameList(gift.names?.m ?? []),
          f: giftNameList(gift.names?.f ?? []),
        }
      : null;
  return { species, chick: gift.chick === true, naming, names };
}

/**
 * Columns of an event from the form (checked like every letter, SPEC 5.9, 10.8). `planned`:
 * an event still to run – v3.3.0: then an owl gift needs a letter, and a chick a carrier that
 * carries gold (events from before stay as they are in the archive).
 */
export function eventColumns(
  ctx: Context,
  botId: string,
  input: EventInputType,
  planned = true,
): Omit<
  EventRow,
  | 'id'
  | 'bot_id'
  | 'due_at'
  | 'state'
  | 'started_at'
  | 'archived_at'
  | 'recipients'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'replies'
  | 'created_at'
  | 'updated_at'
> {
  if (!input.move && !input.letter && !input.gift) throw new HttpError(400, 'event_empty');
  if (input.move && !validBotHome(ctx, input.move.lat, input.move.lon))
    throw new HttpError(400, 'home_not_land');
  const owls = input.gift && 'species' in input.gift ? giftOwls(input.gift) : null;
  if (input.letter) checkLetter(ctx, botId, input.letter, input.letter.parchment, owls);
  // v3.3.0: every owl gift comes with a letter (SPEC 10.8).
  if (owls && !input.letter && planned) throw new HttpError(400, 'gift_owl_needs_letter');
  if (owls?.chick && planned) {
    // v3.3.0: a chick does not fly itself – the bot's own owl must carry gold (SPEC 10.8).
    const bot = centralBot(ctx, botId);
    const mode = input.letter?.owlMode ?? 'default';
    const own = mode === 'own' || (mode === 'default' && bot?.owl_mode === 'own');
    if (own && (!bot?.owl_species || cargoOf(bot.owl_species) !== 'gold'))
      throw new HttpError(400, 'gift_chick_carrier');
  }
  // v1.3.1: owl biscuits and treats (v1.5.1 also mealworms) are put into a letter (SPEC 10.8).
  if (
    input.gift &&
    ('biscuits' in input.gift || 'treats' in input.gift || 'mealworms' in input.gift) &&
    !input.letter
  )
    throw new HttpError(400, 'gift_needs_letter');
  return {
    move_lat: input.move ? Math.round(input.move.lat * 100) : null,
    move_lon: input.move ? Math.round(input.move.lon * 100) : null,
    has_letter: input.letter ? 1 : 0,
    parchment: input.letter?.parchment ?? 'small',
    text_first_de: input.letter?.texts.de.first.normalize('NFC') ?? '',
    text_first_en: input.letter?.texts.en.first.normalize('NFC') ?? '',
    text_follow_de: input.letter?.texts.de.follow.normalize('NFC') ?? '',
    text_follow_en: input.letter?.texts.en.follow.normalize('NFC') ?? '',
    context: input.context,
    owl_mode: input.letter?.owlMode ?? 'default',
    gift_gold: input.gift && 'gold' in input.gift ? input.gift.gold : null,
    gift_species: owls?.species[0] ?? null,
    gift_owls: owls ? JSON.stringify(owls) : null,
    species_texts: input.letter?.speciesTexts
      ? JSON.stringify(normalizedSets(input.letter.speciesTexts))
      : null,
    gift_biscuits: input.gift && 'biscuits' in input.gift ? input.gift.biscuits : null,
    gift_treats: input.gift && 'treats' in input.gift ? input.gift.treats : null,
    gift_mealworms: input.gift && 'mealworms' in input.gift ? input.gift.mealworms : null,
    media: JSON.stringify(input.letter?.media ?? []),
  };
}

export function normalizedSets(
  sets: Readonly<Record<string, LetterSet>>,
): Record<string, LetterSet> {
  const result: Record<string, LetterSet> = {};
  for (const [species, set] of Object.entries(sets)) {
    result[species] = {
      de: { first: set.de.first.normalize('NFC'), follow: set.de.follow.normalize('NFC') },
      en: { first: set.en.first.normalize('NFC'), follow: set.en.follow.normalize('NFC') },
    };
  }
  return result;
}

export function insertEvent(
  ctx: Context,
  botId: string,
  input: EventInputType,
  now: number,
  options: { id?: string; state?: EventRow['state'] } = {},
): string {
  const state = options.state ?? 'planned';
  const columns = eventColumns(ctx, botId, input, state === 'planned');
  const id = options.id ?? randomId();
  ctx.db.run(
    `INSERT INTO central_bot_events (id, bot_id, due_at, state, move_lat, move_lon, has_letter, parchment,
                                     text_first_de, text_first_en, text_follow_de, text_follow_en, context,
                                     owl_mode, gift_gold, gift_species, gift_owls, species_texts, gift_biscuits,
                                     gift_treats, gift_mealworms, media, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    botId,
    input.dueAt,
    state,
    columns.move_lat,
    columns.move_lon,
    columns.has_letter,
    columns.parchment,
    columns.text_first_de,
    columns.text_first_en,
    columns.text_follow_de,
    columns.text_follow_en,
    columns.context,
    columns.owl_mode,
    columns.gift_gold,
    columns.gift_species,
    columns.gift_owls,
    columns.species_texts,
    columns.gift_biscuits,
    columns.gift_treats,
    columns.gift_mealworms,
    columns.media,
    now,
    now,
  );
  if (state === 'planned') scheduleEvent(ctx, id, input.dueAt);
  return id;
}

/** New event: always in the future. */
export function createEvent(
  ctx: Context,
  bot: CentralBotRow,
  input: EventInputType,
  now: number,
): string {
  if (input.dueAt <= now) throw new HttpError(400, 'event_in_past');
  return insertEvent(ctx, bot.id, input, now);
}

/** Editing only until it runs (SPEC 10.8). */
export function updateEvent(
  ctx: Context,
  bot: CentralBotRow,
  eventId: string,
  input: EventInputType,
  now: number,
): void {
  const event = eventById(ctx, eventId);
  if (event?.bot_id !== bot.id) throw new HttpError(404, 'not_found');
  if (event.state !== 'planned' || event.due_at <= now) throw new HttpError(409, 'event_started');
  if (input.dueAt <= now) throw new HttpError(400, 'event_in_past');
  const columns = eventColumns(ctx, bot.id, input);
  ctx.db.run(
    `UPDATE central_bot_events SET due_at = ?, move_lat = ?, move_lon = ?, has_letter = ?, parchment = ?,
            text_first_de = ?, text_first_en = ?, text_follow_de = ?, text_follow_en = ?, context = ?,
            owl_mode = ?, gift_gold = ?, gift_species = ?, gift_owls = ?, species_texts = ?,
            gift_biscuits = ?, gift_treats = ?, gift_mealworms = ?, media = ?,
            updated_at = ?
      WHERE id = ? AND state = 'planned'`,
    input.dueAt,
    columns.move_lat,
    columns.move_lon,
    columns.has_letter,
    columns.parchment,
    columns.text_first_de,
    columns.text_first_en,
    columns.text_follow_de,
    columns.text_follow_en,
    columns.context,
    columns.owl_mode,
    columns.gift_gold,
    columns.gift_species,
    columns.gift_owls,
    columns.species_texts,
    columns.gift_biscuits,
    columns.gift_treats,
    columns.gift_mealworms,
    columns.media,
    now,
    eventId,
  );
  scheduleEvent(ctx, eventId, input.dueAt);
  // A letter that answered may have moved out of the four weeks.
  reconsiderReplies(ctx, bot.id, now);
  pruneMedia(ctx, now, bot.id);
}

export function deleteEvent(ctx: Context, bot: CentralBotRow, eventId: string, now: number): void {
  const event = eventById(ctx, eventId);
  if (event?.bot_id !== bot.id) throw new HttpError(404, 'not_found');
  if (event.state !== 'planned' || event.due_at <= now) throw new HttpError(409, 'event_started');
  ctx.db.run('DELETE FROM central_bot_events WHERE id = ?', eventId);
  ctx.queue.cancel('cbot_event', eventId);
  ctx.queue.cancel('admin_info_event', eventId);
  // Letters that waited for this event may need a reply of their own now.
  reconsiderReplies(ctx, bot.id, now);
  pruneMedia(ctx, now, bot.id);
}

/** The gift of an event: gold, an owl, owl biscuits or treats (v1.3.1), mealworms (v1.5.1). */
export function eventGift(
  event: Pick<
    EventRow,
    'gift_gold' | 'gift_species' | 'gift_owls' | 'gift_biscuits' | 'gift_treats' | 'gift_mealworms'
  >,
):
  | { gold: number }
  | {
      species: string[];
      chick: boolean;
      naming: GiftOwls['naming'];
      names: { m: string[]; f: string[] } | null;
    }
  | { biscuits: number }
  | { treats: number }
  | { mealworms: number }
  | null {
  if (event.gift_gold !== null) return { gold: event.gift_gold };
  const owls = giftOwlsOf(event);
  if (owls)
    return {
      species: [...owls.species],
      chick: owls.chick,
      naming: owls.naming,
      names: owls.names ? { m: [...owls.names.m], f: [...owls.names.f] } : null,
    };
  if (event.gift_biscuits !== null) return { biscuits: event.gift_biscuits };
  if (event.gift_treats !== null) return { treats: event.gift_treats };
  if (event.gift_mealworms !== null) return { mealworms: event.gift_mealworms };
  return null;
}

/** The event as the control centre shows it. */
export function eventView(event: EventRow): Record<string, unknown> {
  return {
    id: event.id,
    dueAt: event.due_at,
    state: event.state,
    move:
      event.move_lat !== null && event.move_lon !== null
        ? { lat: event.move_lat / 100, lon: event.move_lon / 100 }
        : null,
    letter:
      event.has_letter === 1
        ? {
            parchment: event.parchment,
            owlMode: event.owl_mode,
            texts: {
              de: { first: event.text_first_de, follow: event.text_follow_de },
              en: { first: event.text_first_en, follow: event.text_follow_en },
            },
            media: mediaOf(event),
            ...speciesTextsField(event),
          }
        : null,
    gift: eventGift(event),
    context: event.context,
    startedAt: event.started_at,
    archivedAt: event.archived_at,
    stats: {
      recipients: event.recipients,
      sent: event.sent,
      delivered: event.delivered,
      read: event.read,
      replies: event.replies,
    },
  };
}
