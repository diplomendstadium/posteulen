/**
 * Common steps of every transport (letter, gold, gift): choosing the owl, preparing letter
 * IDs and keys, checking the encrypted letters, and the departure itself.
 */
import { requireStorage } from '../ops/storage.ts';
import { christmasAt } from '../letters/season.ts';
import { LETTER, TIME } from '@posteulen/shared/constants.ts';
import { isBotId, lastLetterDay, playerBot } from '../bots/registry.ts';
import { fromBase64Url, toBase64Url } from '@posteulen/shared/crypto/encoding.ts';
import { wrapFormat } from '@posteulen/shared/crypto/hpke.ts';
import type { KemRecord } from '@posteulen/shared/crypto/kem.ts';
import { ciphertextBytes } from '@posteulen/shared/crypto/letter.ts';
import { canCarry, maxRecipients, type Load } from '@posteulen/shared/game/owls.ts';
import {
  FREE_CARRIER_REF,
  GUEST_REF_PREFIX,
  LOAN_REF_PREFIX,
} from '@posteulen/shared/schemas/owls.ts';
import type { Context, TransportToken } from '../context.ts';
import { hasKemKey, kemKeyOf } from '../accounts/kem.ts';
import { HttpError } from '../http/errors.ts';
import { randomId, utcDay } from '../security/ids.ts';
import { recipientProblem } from '../contacts/model.ts';
import { activeFlightOf, currentEnergy, isReady, type OwlRow } from '../owls/model.ts';
import { leftHome } from '../owls/care.ts';
import { atOnce, pruneOffersOfOwl } from '../bazaar/service.ts';
import { resetIdle, toPeople } from '../owls/boredom.ts';
import {
  endRest,
  flightPosition,
  previewReturn,
  routeOf,
  startFlight,
  type FlightOwl,
  type FlightRow,
  type Purpose,
  type RouteStop,
} from './service.ts';
import { CHICK_LOAD, chooseCarrier, hireFreeCarrier } from './chick-carry.ts';
import {
  borrow,
  loanIdentitiesFor,
  loanProblem,
  loanStartEnergy,
  setChickGiftStarter,
} from '../owls/lifecycle.ts';

export const TOKEN_MS = 5 * TIME.MINUTE;

export interface ChosenOwl extends FlightOwl {
  readonly maxRecipients: number;
  readonly returnsHome: boolean;
  /** v0.7: a visiting owl resting at the writer – it takes the reply to its holder. */
  readonly guest?: { readonly flight: FlightRow; readonly index: number };
}

/** v0.7: the owl ID of a `guest:<owl id>` reference, or null. */
export function guestRefOwl(owlRef: string): string | null {
  return owlRef.startsWith(GUEST_REF_PREFIX) ? owlRef.slice(GUEST_REF_PREFIX.length) : null;
}

/**
 * v0.7: the flight of an owl that rests at `userId` right now (letters only) and the index of
 * that stop – the owl can take a reply back to its holder.
 */
export function guestFlight(
  ctx: Context,
  userId: string,
  owlId: string,
): { flight: FlightRow; index: number } | undefined {
  // v0.8: the owl of a control-centre bot has no owl row – its reference is the flight ID.
  const flight =
    activeFlightOf(ctx, owlId) ??
    ctx.db.get<FlightRow>(
      "SELECT * FROM flights WHERE id = ? AND holder_kind = 'bot' AND bot_peer_id = ? AND state = 'active'",
      owlId,
      userId,
    );
  if (!flight || flight.purpose !== 'letter') return undefined;
  const index = routeOf(flight).findIndex(
    (stop) => stop.type === 'deliver' && stop.status === 'resting' && stop.userId === userId,
  );
  return index >= 0 ? { flight, index } : undefined;
}

/** v0.7: all owls resting at `userId` right now (their flights and stops). */
export function guestsOf(ctx: Context, userId: string): { flight: FlightRow; index: number }[] {
  return ctx.db
    .all<FlightRow>(
      "SELECT * FROM flights WHERE state = 'active' AND purpose = 'letter' AND (owl_id IS NOT NULL OR holder_kind = 'bot') AND instr(route, ?) > 0",
      `"userId":"${userId}"`,
    )
    .flatMap((flight) => {
      const index = routeOf(flight).findIndex(
        (stop) => stop.type === 'deliver' && stop.status === 'resting' && stop.userId === userId,
      );
      return index >= 0 ? [{ flight, index }] : [];
    });
}

/** The species of a `loan:<species>` reference, or null for an owl ID. */
export function loanRefSpecies(owlRef: string): string | null {
  return owlRef.startsWith(LOAN_REF_PREFIX) ? owlRef.slice(LOAN_REF_PREFIX.length) : null;
}

/**
 * The owl for a transport: an own or loan owl that is ready (9.2.5). A `loan:<species>`
 * reference plans with the loan owl of the day that would be borrowed on sending (9.6).
 * v0.10: with a `load`, the owl must be able to carry it (SPEC 9.2.1) – owls of players only;
 * the owls of bots carry everything.
 */
export function chooseOwl(
  ctx: Context,
  userId: string,
  owlRef: string,
  now: number,
  load?: Load,
): ChosenOwl {
  const owl = findOwl(ctx, userId, owlRef, now);
  const botOwl = owl.guest?.flight.holder_kind === 'bot';
  if (load && !botOwl && !canCarry(owl.species, load)) throw new HttpError(400, 'owl_cannot_carry');
  return owl;
}

function findOwl(ctx: Context, userId: string, owlRef: string, now: number): ChosenOwl {
  const guestOwl = guestRefOwl(owlRef);
  if (guestOwl !== null) {
    const guest = guestFlight(ctx, userId, guestOwl);
    if (guest?.flight.holder_kind === 'bot') {
      // v0.8: the visiting owl of a control-centre bot (no owl row, energy from its flight).
      const info = flightPosition(guest.flight, now);
      return {
        id: null,
        kind: guest.flight.owl_kind,
        name: guest.flight.owl_name,
        species: guest.flight.owl_species,
        energy: info?.energy ?? 0,
        motivation: Math.round(
          ((JSON.parse(guest.flight.profile) as { motivation?: number }).motivation ?? 1) * 10,
        ),
        maxRecipients: 1,
        returnsHome: true,
        guest,
      };
    }
    const owl = ctx.db.get<OwlRow>('SELECT * FROM owls WHERE id = ?', guestOwl);
    if (!guest || !owl) throw new HttpError(400, 'owl_not_ready');
    return {
      id: owl.id,
      kind: owl.kind,
      name: owl.name ?? '',
      species: owl.species,
      energy: currentEnergy(ctx, owl, now),
      motivation: owl.motivation,
      // Only back to the holder (8.4).
      maxRecipients: 1,
      returnsHome: true,
      guest,
    };
  }
  const species = loanRefSpecies(owlRef);
  if (species !== null) {
    const problem = loanProblem(ctx, userId, species, now);
    if (problem) throw new HttpError(400, problem);
    const identity = loanIdentitiesFor(ctx, userId, utcDay(now)).get(species);
    if (!identity) throw new HttpError(400, 'loan_not_offered');
    return {
      id: '',
      kind: 'loan',
      name: identity.name,
      species,
      energy: loanStartEnergy(identity, species),
      motivation: identity.motivation,
      maxRecipients: LETTER.MAX_RECIPIENTS,
      returnsHome: false,
    };
  }
  const owl = ctx.db.get<OwlRow>(
    'SELECT * FROM owls WHERE id = ? AND owner_id = ?',
    owlRef,
    userId,
  );
  if (!owl || owl.state === 'gift_flight') throw new HttpError(404, 'not_found');
  if (!isReady(owl)) throw new HttpError(400, 'owl_not_ready');
  return {
    id: owl.id,
    kind: owl.kind,
    name: owl.name ?? '',
    species: owl.species,
    energy: currentEnergy(ctx, owl, now),
    motivation: owl.motivation,
    maxRecipients: maxRecipients({ state: owl.state, kind: owl.kind, isChick: false }),
    returnsHome: owl.kind === 'own',
  };
}

/** v0.8: the reference of a visiting owl for the owl choice (bots: the flight). */
export function guestRef(flight: FlightRow): string {
  return `${GUEST_REF_PREFIX}${flight.owl_id ?? flight.id}`;
}

/**
 * People: confirmed, active contacts with intact keys. Bots only where allowed (letters), only
 * as the single recipient and at most once per calendar day (UTC, v0.8; before: 24 hours).
 */
export function checkRecipients(
  ctx: Context,
  senderId: string,
  recipients: readonly string[],
  now: number,
  options: { allowBots?: boolean } = {},
): void {
  for (const recipientId of recipients) {
    const bot = playerBot(ctx, senderId, recipientId);
    if (bot) {
      if (!options.allowBots || recipients.length > 1)
        throw new HttpError(400, 'recipient_invalid', { recipientId });
      if (lastLetterDay(ctx, senderId, bot) === utcDay(now)) {
        throw new HttpError(400, 'bot_write_lock', { recipientId });
      }
      continue;
    }
    const problem = recipientProblem(ctx, senderId, recipientId, now);
    if (problem) throw new HttpError(400, problem, { recipientId });
  }
}

/**
 * v1.5.1: a planned arrival (planned delivery, SPEC 8.4, 9.4.2) only with the setting switched
 * on and only to people – not to bots and not with a visiting owl (it belongs to someone else).
 */
export function checkSchedule(
  ctx: Context,
  senderId: string,
  recipients: readonly string[],
  arriveAt: number | undefined,
  guest = false,
): void {
  if (arriveAt === undefined) return;
  const on = ctx.db.get<{ scheduled_delivery: number }>(
    'SELECT scheduled_delivery FROM users WHERE id = ?',
    senderId,
  );
  if (on?.scheduled_delivery !== 1) throw new HttpError(400, 'schedule_off');
  if (guest || recipients.some((id) => isBotId(ctx, id)))
    throw new HttpError(400, 'schedule_not_here');
}

export function publicKeys(
  ctx: Context,
  userIds: readonly string[],
): { userId: string; ed25519: string; x25519: string; kem: KemRecord | null }[] {
  return userIds.map((userId) => {
    const row = ctx.db.get<{ x25519_pub: Uint8Array; ed25519_pub: Uint8Array }>(
      'SELECT x25519_pub, ed25519_pub FROM users WHERE id = ?',
      userId,
    );
    return {
      userId,
      ed25519: toBase64Url(row?.ed25519_pub ?? new Uint8Array()),
      x25519: toBase64Url(row?.x25519_pub ?? new Uint8Array()),
      // v3.3.5: the signed X-Wing key, null while the account has none (SPEC 5.12).
      kem: kemKeyOf(ctx, userId),
    };
  });
}

export function newLetters(
  ctx: Context,
  recipients: readonly string[],
  now: number,
): TransportToken['letters'] {
  return recipients.map((recipientId) => ({
    recipientId,
    letterId: randomId(),
    sentAt: now,
    // v3.3.5: what the sender is told now decides which wrapping is accepted later (SPEC 5.12).
    hybrid: hasKemKey(ctx, recipientId),
  }));
}

export interface EncryptedItem {
  readonly letterId: string;
  readonly ciphertext: string;
  readonly wrapRecipient: string;
  readonly wrapSender: string;
}

export interface CheckedLetter {
  readonly letterId: string;
  readonly recipientId: string;
  readonly sentAt: number;
  readonly ciphertext: Uint8Array;
  readonly wrapRecipient: Uint8Array;
  readonly wrapSender: Uint8Array;
}

/** Exactly the prepared letters, with exact lengths per parchment (SPEC 5.9). */
export function checkLetters(
  ctx: Context,
  token: TransportToken,
  items: readonly EncryptedItem[],
): CheckedLetter[] {
  const expected = new Map(token.letters.map((letter) => [letter.letterId, letter]));
  // Each prepared letter exactly once: a repeated ID must be a 400, never a failed INSERT.
  const ids = new Set(items.map((item) => item.letterId));
  if (
    items.length !== expected.size ||
    ids.size !== items.length ||
    items.some((item) => !expected.has(item.letterId))
  ) {
    throw new HttpError(400, 'bad_request');
  }
  const checked = items.map((item) => {
    const meta = expected.get(item.letterId);
    if (!meta) throw new HttpError(400, 'bad_request');
    const ciphertext = fromBase64Url(item.ciphertext);
    const wrapRecipient = fromBase64Url(item.wrapRecipient);
    const wrapSender = fromBase64Url(item.wrapSender);
    if (ciphertext.length !== ciphertextBytes(token.parchment))
      throw new HttpError(400, 'bad_request');
    // v3.3.5 (SPEC 5.12): X-Wing for everyone who has such a key, X25519 alone only without one.
    const forRecipient = wrapFormat(wrapRecipient);
    const forSender = wrapFormat(wrapSender);
    if (forRecipient !== (meta.hybrid ? 'hybrid' : 'classic') || forSender === null)
      throw new HttpError(400, 'bad_request');
    if (forSender === 'classic' && hasKemKey(ctx, token.senderId))
      throw new HttpError(400, 'bad_request');
    return { ...meta, ciphertext, wrapRecipient, wrapSender };
  });
  const order = token.letters.map((letter) => letter.letterId);
  return checked.sort((a, b) => order.indexOf(a.letterId) - order.indexOf(b.letterId));
}

/**
 * Departure (inside a transaction): the owl leaves home, the letters are stored in flight,
 * the plan is simulated and the stops are scheduled.
 */
export function depart(
  ctx: Context,
  token: TransportToken,
  letters: readonly CheckedLetter[],
  now: number,
  after: (work: () => void) => void = (work) => work(),
): { flightId: string; route: RouteStop[]; owl: ChosenOwl } {
  // v1.4.2: no letters of players while the free space for the database is used up (13).
  if (letters.length > 0) requireStorage(ctx, now);
  checkSchedule(
    ctx,
    token.senderId,
    token.recipients,
    token.arriveAt,
    guestRefOwl(token.owlId) !== null,
  );
  if (guestRefOwl(token.owlId) !== null) {
    // v0.7: a visiting owl carries only a letter back to its holder – no gold, no gift.
    if (token.purpose !== 'letter' || token.kind !== 'letter')
      throw new HttpError(400, 'owl_not_ready');
    return departWithReply(ctx, token, letters, now, after);
  }
  // v3.3.0: a chick is carried by an adult owl that carries gold (SPEC 9.9).
  const carried = token.chickId;
  if (carried !== undefined && token.lot !== true) {
    // Checked before anything is borrowed or paid: the free owl only where it is allowed (the
    // lot always sends it).
    chooseCarrier(ctx, token.senderId, token.owlId, carried, token.clutchId !== undefined, now);
  }
  // A loan owl of the day is borrowed only now, together with the departure (9.6).
  const loanSpecies = loanRefSpecies(token.owlId);
  const owlId =
    carried !== undefined && token.owlId === FREE_CARRIER_REF
      ? hireFreeCarrier(ctx, token.senderId, carried, now)
      : loanSpecies === null
        ? token.owlId
        : borrow(ctx, token.senderId, loanSpecies, now).id;
  // v0.10: letters and gold need an owl that can carry them; a gift owl only carries itself
  // (and a short cover letter); v3.3.0 a chick needs an owl that carries gold.
  const load: Load | undefined =
    carried !== undefined
      ? CHICK_LOAD
      : token.purpose === 'gift'
        ? undefined
        : { parchment: token.parchment, gold: token.purpose === 'gold' };
  const owl = chooseOwl(ctx, token.senderId, owlId, now, load);
  if (token.recipients.length > owl.maxRecipients) throw new HttpError(400, 'owl_recipients');
  if (carried !== undefined) {
    // The chick leaves with its owl; it keeps the energy it has now (SPEC 9.9).
    const chick = ctx.db.get<OwlRow>(
      "SELECT * FROM owls WHERE id = ? AND owner_id = ? AND is_chick = 1 AND state = 'home'",
      carried,
      token.senderId,
    );
    if (!chick) throw new HttpError(400, 'owl_not_ready');
    ctx.db.run(
      "UPDATE owls SET state = 'gift_flight', energy = ?, energy_at = ? WHERE id = ?",
      currentEnergy(ctx, chick, now),
      now,
      carried,
    );
    leftHome(ctx, carried, now);
  }
  if (owl.id) {
    const state = token.purpose === 'gift' && carried === undefined ? 'gift_flight' : 'flying';
    const left = ctx.db.run(
      "UPDATE owls SET state = ?, energy = ?, energy_at = ? WHERE id = ? AND state = 'home'",
      state,
      owl.energy,
      now,
      owl.id,
    );
    if (left.changes !== 1) throw new HttpError(400, 'owl_not_ready');
    leftHome(ctx, owl.id, now);
    // v1.4: off to people with a letter or gold – no longer bored (9.2.9).
    if ((token.purpose !== 'gift' || carried !== undefined) && toPeople(ctx, token.recipients))
      resetIdle(ctx, owl.id, now);
  }
  const { id, route } = startFlight(ctx, {
    holderId: token.senderId,
    owl,
    recipients: token.recipients,
    // v3.3.0: an own owl that carried a chick flies home after the handover.
    returnsHome: owl.returnsHome && (token.purpose !== 'gift' || carried !== undefined),
    now,
    purpose: token.purpose as Purpose,
    gold: token.gold,
    ...(carried !== undefined ? { chickId: carried } : {}),
    // v1.5.1: planned delivery (checked above).
    ...(token.arriveAt !== undefined ? { arriveAt: token.arriveAt } : {}),
    // v0.7: rest at each recipient – letters to people only (not to bots).
    restMs:
      token.purpose === 'letter' && !isBotId(ctx, token.recipients[0] ?? '')
        ? (token.restHours ?? 0) * TIME.HOUR
        : 0,
  });
  // v2.0.0: away for more than 48 hours (or given away) – its offer in the bazaar goes (9.13).
  if (owl.id && owl.kind === 'own') pruneOffersOfOwl(ctx, owl.id, now, atOnce);
  if (carried !== undefined) pruneOffersOfOwl(ctx, carried, now, atOnce);
  for (const letter of letters) {
    const stop = route.find(
      (candidate) => candidate.userId === letter.recipientId && candidate.type === 'deliver',
    );
    ctx.db.run(
      `INSERT INTO letters (id, sender_id, recipient_id, kind, parchment, sent_at, arrives_at, ciphertext,
                            wrap_recipient, wrap_sender, status, owl_name, owl_species, flight_id, christmas)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_flight', ?, ?, ?, ?)`,
      letter.letterId,
      token.senderId,
      letter.recipientId,
      token.kind,
      token.parchment,
      letter.sentAt,
      stop?.arrivesAt ?? now,
      letter.ciphertext,
      letter.wrapRecipient,
      letter.wrapSender,
      owl.name,
      owl.species,
      id,
      christmasAt(ctx, token.senderId, now),
    );
    ctx.db.run(
      `INSERT INTO chats (owner_id, peer_id, peer_kind, last_activity_at)
       VALUES (?, ?, CASE WHEN EXISTS (SELECT 1 FROM bots WHERE id = ?2 UNION SELECT 1 FROM central_bots WHERE id = ?2) THEN 'bot' ELSE 'user' END, ?)
       ON CONFLICT (owner_id, peer_id) DO UPDATE SET last_activity_at = excluded.last_activity_at`,
      token.senderId,
      letter.recipientId,
      now,
    );
  }
  return { flightId: id, route, owl };
}

/**
 * v0.7: a reply handed to a visiting owl (8.4): the letter travels with it to its holder, and
 * the owl takes off at once (its rest ends).
 */
function departWithReply(
  ctx: Context,
  token: TransportToken,
  letters: readonly CheckedLetter[],
  now: number,
  after: (work: () => void) => void,
): { flightId: string; route: RouteStop[]; owl: ChosenOwl } {
  const owl = chooseOwl(ctx, token.senderId, token.owlId, now, { parchment: token.parchment });
  const guest = owl.guest;
  const letter = letters[0];
  if (!guest || !letter || letters.length !== 1) throw new HttpError(400, 'owl_not_ready');
  if (token.recipients.length !== 1 || token.recipients[0] !== guest.flight.holder_id)
    throw new HttpError(400, 'owl_recipients');
  const returnsAt = previewReturn(ctx, guest.flight, guest.index, now);
  ctx.db.run(
    `INSERT INTO letters (id, sender_id, recipient_id, kind, parchment, sent_at, arrives_at, ciphertext,
                          wrap_recipient, wrap_sender, status, owl_name, owl_species, flight_id, christmas)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_flight', ?, ?, ?, ?)`,
    letter.letterId,
    token.senderId,
    letter.recipientId,
    token.kind,
    token.parchment,
    letter.sentAt,
    returnsAt,
    letter.ciphertext,
    letter.wrapRecipient,
    letter.wrapSender,
    guest.flight.owl_name,
    guest.flight.owl_species,
    guest.flight.id,
    christmasAt(ctx, token.senderId, now),
  );
  ctx.db.run(
    `INSERT INTO chats (owner_id, peer_id, peer_kind, last_activity_at) VALUES (?, ?, 'user', ?)
     ON CONFLICT (owner_id, peer_id) DO UPDATE SET last_activity_at = excluded.last_activity_at`,
    token.senderId,
    letter.recipientId,
    now,
  );
  endRest(ctx, guest.flight, guest.index, now, after);
  const fresh = ctx.db.get<FlightRow>('SELECT * FROM flights WHERE id = ?', guest.flight.id);
  return { flightId: guest.flight.id, route: fresh ? routeOf(fresh) : [], owl };
}

/**
 * v0.8: a reply to a control-centre bot handed to its owl resting at the player – plain text like
 * every letter to a bot; the owl takes off at once (SPEC 10.7).
 */
export function departWithBotReply(
  ctx: Context,
  senderId: string,
  botId: string,
  owlRef: string,
  parchment: 'small' | 'large',
  text: string,
  now: number,
  after: (work: () => void) => void,
): { flightId: string; letterId: string; arrivesAt: number; owl: ChosenOwl } {
  requireStorage(ctx, now);
  const owl = chooseOwl(ctx, senderId, owlRef, now, { parchment });
  const guest = owl.guest;
  if (!guest || guest.flight.holder_id !== botId) throw new HttpError(400, 'owl_recipients');
  const arrivesAt = previewReturn(ctx, guest.flight, guest.index, now);
  const letterId = randomId();
  ctx.db.run(
    `INSERT INTO letters (id, sender_id, recipient_id, kind, parchment, sent_at, arrives_at, plaintext,
                          status, owl_name, owl_species, flight_id, christmas)
     VALUES (?, ?, ?, 'letter', ?, ?, ?, ?, 'in_flight', ?, ?, ?, ?)`,
    letterId,
    senderId,
    botId,
    parchment,
    now,
    arrivesAt,
    text,
    guest.flight.owl_name,
    guest.flight.owl_species,
    guest.flight.id,
    christmasAt(ctx, senderId, now),
  );
  endRest(ctx, guest.flight, guest.index, now, after);
  return { flightId: guest.flight.id, letterId, arrivesAt, owl };
}

// The lot of the chick gift (9.9) starts a gift flight without a cover letter – v3.3.0 always
// with a free owl of the post office carrying the chick.
setChickGiftStarter((ctx, input) => {
  depart(
    ctx,
    {
      senderId: input.holderId,
      purpose: 'gift',
      owlId: FREE_CARRIER_REF,
      kind: 'cover_chick',
      parchment: 'small',
      recipients: [input.recipient],
      letters: [],
      gold: 0,
      chick: true,
      chickId: input.chickId,
      lot: true,
    },
    [],
    input.now,
  );
});
