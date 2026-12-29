/**
 * The owl bazaar on the server (SPEC 9.13): offers, the swap itself and what each side sees.
 * Nobody ever learns who is behind an offer or with whom they swapped – no name, no ID of a
 * player and no place leaves the server. The flight of a swapped owl to its new holder lives in
 * the flight engine (`startTradeFlight`, `flights/service.ts`).
 */
import { BAZAAR, TIME } from '@posteulen/shared/constants.ts';
import {
  fitsWish,
  offerOrder,
  tradeable,
  type Age,
  type Sex,
  type TradeFacts,
  type Wish,
} from '@posteulen/shared/game/bazaar.ts';
import type { Context } from '../context.ts';
import { HttpError } from '../http/errors.ts';
import { randomId } from '../security/ids.ts';
import { addSystemMessage } from '../messages/system.ts';
import { giftAgainAt, giftBlockOf, recordGift } from '../accounts/stats.ts';
import { activeFlightOf, chickFacts, currentEnergy, facts, type OwlRow } from '../owls/model.ts';
import { freeCarrier } from '../flights/free-carrier.ts';
import { leftHome } from '../owls/care.ts';
import { assignLook } from '../owls/look.ts';
import { owlLabel } from '../owls/globe.ts';
import { sortByOwlOrder } from '../owls/order.ts';
import { isTradeFlight, routeOf, startTradeFlight, type FlightRow } from '../flights/service.ts';
import { giftHolidayAt } from '@posteulen/shared/game/holidays.ts';

type After = (work: () => void) => void;

/** For callers without a list of work after the commit: SSE notices go out at once. */
export const atOnce: After = (work) => work();

export interface OfferRow {
  readonly id: string;
  readonly user_id: string;
  readonly owl_id: string;
  readonly want_species: string | null;
  readonly want_sex: Sex | null;
  /** v3.3.4: grown up or a chick (NULL: either). */
  readonly want_age: Age | null;
  readonly created_at: number;
  readonly expires_at: number;
}

export function wishOf(offer: Pick<OfferRow, 'want_species' | 'want_sex' | 'want_age'>): Wish {
  return { species: offer.want_species, sex: offer.want_sex, age: offer.want_age };
}

/**
 * A flight of an own owl that no longer belongs to its holder: it was swapped while on its way
 * and finishes the flight before it flies on to its new holder (SPEC 9.13).
 */
export function swappedAway(ctx: Context, flight: FlightRow): boolean {
  if (flight.owl_kind !== 'own' || !flight.owl_id || isTradeFlight(flight)) return false;
  const owner = ctx.db.get<{ owner_id: string }>(
    'SELECT owner_id FROM owls WHERE id = ?',
    flight.owl_id,
  )?.owner_id;
  return owner !== undefined && owner !== flight.holder_id;
}

/** When the owl is expected back home from a flight of its owner (null if it is not). */
function returnOf(ctx: Context, owl: OwlRow): number | null {
  if (owl.state !== 'flying') return null;
  const flight = activeFlightOf(ctx, owl.id);
  if (!flight || flight.holder_id !== owl.owner_id || isTradeFlight(flight)) return null;
  return routeOf(flight).find((stop) => stop.type === 'home')?.arrivesAt ?? null;
}

/** What decides whether this owl can be offered or given right now (SPEC 9.13). */
export function tradeFacts(ctx: Context, owl: OwlRow): TradeFacts {
  return {
    kind: owl.kind,
    state: owl.state,
    isChick: owl.is_chick === 1,
    clutchOpen: owl.is_chick === 1 && chickFacts(ctx, owl, facts(owl)).clutchOpen,
    species: owl.species,
    named: owl.name !== null,
    returnsAt: returnOf(ctx, owl),
  };
}

/** What a wish looks at. */
function wishFacts(owl: OwlRow): { species: string; sex: Sex; isChick: boolean } {
  return { species: owl.species, sex: owl.sex, isChick: owl.is_chick === 1 };
}

export function owlTradeable(ctx: Context, owl: OwlRow, now: number): boolean {
  return tradeable(tradeFacts(ctx, owl), now);
}

/**
 * The bazaar is open to whoever may give an owl away right now (9.1.5) – privileged players
 * always (9.1.7) – and to accounts that still exist: v3.3.4 also in the days after asking for
 * the deletion, when everything keeps working as usual (7.5); only the final deletion ends it.
 */
export function bazaarOpen(ctx: Context, userId: string, now: number): boolean {
  const user = ctx.db.get<{ state: string }>('SELECT state FROM users WHERE id = ?', userId);
  return user !== undefined && user.state !== 'deleting' && giftBlockOf(ctx, userId, now) === null;
}

/** The same answers as for a gift (SPEC 9.1.5): only a recent gift is said outright. */
function requireOpen(ctx: Context, userId: string, now: number): void {
  if (bazaarOpen(ctx, userId, now)) return;
  throw new HttpError(
    403,
    giftBlockOf(ctx, userId, now) === 'recent_gift' ? 'gift_recent' : 'gift_not_allowed',
  );
}

export function offersOf(ctx: Context, userId: string): OfferRow[] {
  return ctx.db.all<OfferRow>(
    'SELECT * FROM bazaar_offers WHERE user_id = ? ORDER BY created_at, id',
    userId,
  );
}

function loadOwl(ctx: Context, owlId: string): OwlRow | undefined {
  return ctx.db.get<OwlRow>('SELECT * FROM owls WHERE id = ?', owlId);
}

function deleteOffer(ctx: Context, offer: OfferRow): void {
  ctx.db.run('DELETE FROM bazaar_offers WHERE id = ?', offer.id);
  ctx.queue.cancel('bazaar_expire', offer.id);
}

/**
 * Removes offers that no longer hold (SPEC 9.13): all of a player who may not swap right now
 * (one system message), and each offer whose owl can no longer be given (one message each).
 * `quiet` – the player knows already (they just swapped).
 */
export function pruneOffers(
  ctx: Context,
  userId: string,
  now: number,
  after: After,
  quiet = false,
): number {
  const offers = offersOf(ctx, userId);
  if (offers.length === 0) return 0;
  if (!bazaarOpen(ctx, userId, now)) {
    for (const offer of offers) deleteOffer(ctx, offer);
    if (!quiet) {
      addSystemMessage(ctx, userId, 'bazaar_offers_closed', { count: offers.length }, now, after);
    }
    after(() => ctx.hub.notify(userId, 'owls'));
    return offers.length;
  }
  let removed = 0;
  for (const offer of offers) {
    const owl = loadOwl(ctx, offer.owl_id);
    if (owl && owl.owner_id === userId && owlTradeable(ctx, owl, now)) continue;
    deleteOffer(ctx, offer);
    removed++;
    if (owl && owl.owner_id === userId && !quiet) {
      addSystemMessage(ctx, userId, 'bazaar_offer_removed', { owl: owlLabel(owl) }, now, after);
    }
  }
  if (removed > 0) after(() => ctx.hub.notify(userId, 'owls'));
  return removed;
}

/**
 * After anything that may have made an owl unfit for the bazaar (a flight, a loan, a holiday,
 * a sickness, eggs): the offers of its owner are checked.
 */
export function pruneOffersOfOwl(ctx: Context, owlId: string, now: number, after: After): void {
  const offer = ctx.db.get<{ user_id: string }>(
    'SELECT user_id FROM bazaar_offers WHERE owl_id = ? LIMIT 1',
    owlId,
  );
  if (offer) pruneOffers(ctx, offer.user_id, now, after);
}

/** Daily: offers of players who lost the right to swap meanwhile (activity, SPEC 9.1.5). */
export function pruneAllOffers(ctx: Context, now: number, after: After): void {
  const users = ctx.db.all<{ user_id: string }>('SELECT DISTINCT user_id FROM bazaar_offers');
  for (const { user_id: userId } of users) pruneOffers(ctx, userId, now, after);
}

/** The offer ran out after two weeks: gone, with a system message. */
function expire(ctx: Context, offerId: string, now: number, after: After): void {
  const offer = ctx.db.get<OfferRow>('SELECT * FROM bazaar_offers WHERE id = ?', offerId);
  if (!offer || offer.expires_at > now) return;
  const owl = loadOwl(ctx, offer.owl_id);
  deleteOffer(ctx, offer);
  addSystemMessage(
    ctx,
    offer.user_id,
    'bazaar_offer_expired',
    { owl: owl ? owlLabel(owl) : '' },
    now,
    after,
  );
  after(() => ctx.hub.notify(offer.user_id, 'owls'));
}

export function registerBazaarHandlers(ctx: Context): void {
  ctx.queue.on('bazaar_expire', (event, tools) =>
    expire(ctx, event.ref, event.logicalAt, tools.after),
  );
  // After the day log of 04:00: whoever lost the right to swap meanwhile loses their offers.
  ctx.queue.registerDaily({
    name: 'bazaar',
    hourUtc: BAZAAR.PRUNE_HOUR_UTC,
    catchUpEveryDay: false,
    run: (_day, logicalAt, tools) => pruneAllOffers(ctx, logicalAt, tools.after),
  });
}

/** A new offer or a changed one: an own owl that can be given, a valid wish, at most three. */
export function saveOffer(
  ctx: Context,
  userId: string,
  input: { readonly owlId: string; readonly wish: Wish; readonly offerId?: string },
  now: number,
): OfferRow {
  requireOpen(ctx, userId, now);
  const existing =
    input.offerId === undefined
      ? undefined
      : ctx.db.get<OfferRow>(
          'SELECT * FROM bazaar_offers WHERE id = ? AND user_id = ?',
          input.offerId,
          userId,
        );
  if (input.offerId !== undefined && !existing) throw new HttpError(404, 'bazaar_offer_gone');
  const owl = ctx.db.get<OwlRow>(
    'SELECT * FROM owls WHERE id = ? AND owner_id = ?',
    input.owlId,
    userId,
  );
  if (!owl) throw new HttpError(404, 'not_found');
  if (!owlTradeable(ctx, owl, now)) throw new HttpError(400, 'bazaar_owl_not_ready');
  // One owl, one offer.
  const twice = ctx.db.get(
    'SELECT 1 FROM bazaar_offers WHERE owl_id = ? AND id != ?',
    owl.id,
    existing?.id ?? '',
  );
  if (twice) throw new HttpError(409, 'bazaar_owl_offered');
  if (existing) {
    // Changing an offer keeps its two weeks.
    ctx.db.run(
      'UPDATE bazaar_offers SET owl_id = ?, want_species = ?, want_sex = ?, want_age = ? WHERE id = ?',
      owl.id,
      input.wish.species,
      input.wish.sex,
      input.wish.age,
      existing.id,
    );
    return {
      ...existing,
      owl_id: owl.id,
      want_species: input.wish.species,
      want_sex: input.wish.sex,
      want_age: input.wish.age,
    };
  }
  if (offersOf(ctx, userId).length >= BAZAAR.MAX_OFFERS)
    throw new HttpError(409, 'bazaar_offer_limit');
  const offer: OfferRow = {
    id: randomId(),
    user_id: userId,
    owl_id: owl.id,
    want_species: input.wish.species,
    want_sex: input.wish.sex,
    want_age: input.wish.age,
    created_at: now,
    expires_at: now + BAZAAR.OFFER_DAYS * TIME.DAY,
  };
  ctx.db.run(
    `INSERT INTO bazaar_offers (id, user_id, owl_id, want_species, want_sex, want_age, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    offer.id,
    offer.user_id,
    offer.owl_id,
    offer.want_species,
    offer.want_sex,
    offer.want_age,
    offer.created_at,
    offer.expires_at,
  );
  ctx.queue.schedule('bazaar_expire', offer.id, offer.expires_at);
  return offer;
}

export function removeOwnOffer(ctx: Context, userId: string, offerId: string): void {
  const offer = ctx.db.get<OfferRow>(
    'SELECT * FROM bazaar_offers WHERE id = ? AND user_id = ?',
    offerId,
    userId,
  );
  if (!offer) throw new HttpError(404, 'bazaar_offer_gone');
  deleteOffer(ctx, offer);
}

/**
 * Hands an owl over to its new holder: it is theirs at once and waits for its new name; at home
 * it sets off now, on its way it first finishes the flight of its former holder (the flight
 * engine sends it on when it is home there). v3.3.4: a chick does not fly itself yet – a free owl
 * of the post office brings it, just for this way; it grows up some days after its arrival.
 */
function handOver(ctx: Context, owl: OwlRow, to: string, now: number, after: After): void {
  const from = owl.owner_id;
  ctx.db.run('UPDATE owls SET owner_id = ?, name = NULL WHERE id = ?', to, owl.id);
  assignLook(ctx, owl.id);
  if (owl.state === 'home') {
    const energy = currentEnergy(ctx, owl, now);
    leftHome(ctx, owl.id, now);
    const chick = owl.is_chick === 1;
    if (chick) {
      ctx.queue.cancel('chick_adult', owl.id);
      ctx.db.run('UPDATE owls SET clutch_id = NULL, adult_at = NULL WHERE id = ?', owl.id);
    }
    const carrier = chick ? freeCarrier(ctx, to, owl.id, now) : undefined;
    startTradeFlight(ctx, { ...owl, owner_id: to }, from, energy, now, carrier);
  }
  after(() => {
    ctx.hub.notify(from, 'owls', 'map');
    ctx.hub.notify(to, 'owls', 'map');
  });
}

/**
 * An offer that cannot be taken any more (409). It carries whose offers need tidying up, which
 * must happen outside the failed transaction – never in the answer to the visitor.
 */
export class OfferGone extends HttpError {
  readonly partner: string;

  constructor(partner: string) {
    super(409, 'bazaar_offer_gone');
    this.partner = partner;
  }
}

/** What the system message says about the owl that comes (v3.3.4: a chick). */
function comes(owl: OwlRow): Record<string, string | number> {
  return {
    species: owl.species,
    sex: owl.sex,
    ...(owl.is_chick === 1 ? { chick: 1 } : {}),
  };
}

/**
 * The swap (SPEC 9.13): the visitor gives one of their owls that fulfils the wish and gets the
 * offered owl. Both count as a gift (9.1.5); both get a system message, the one who offered also
 * a push. Returns the ID of the owl the visitor gets (it waits for its name).
 */
export function swap(
  ctx: Context,
  userId: string,
  offerId: string,
  owlId: string,
  now: number,
  after: After,
): string {
  const offer = ctx.db.get<OfferRow>('SELECT * FROM bazaar_offers WHERE id = ?', offerId);
  if (!offer || offer.user_id === userId || offer.expires_at <= now)
    throw new HttpError(409, 'bazaar_offer_gone');
  requireOpen(ctx, userId, now);
  const partner = offer.user_id;
  const theirs = loadOwl(ctx, offer.owl_id);
  if (
    !bazaarOpen(ctx, partner, now) ||
    !theirs ||
    theirs.owner_id !== partner ||
    !owlTradeable(ctx, theirs, now)
  ) {
    // Something changed meanwhile: the offer goes (the visitor learns only that it is gone).
    // The clean-up runs after this transaction is rolled back (`OfferGone`).
    throw new OfferGone(partner);
  }
  const mine = ctx.db.get<OwlRow>(
    'SELECT * FROM owls WHERE id = ? AND owner_id = ?',
    owlId,
    userId,
  );
  if (!mine) throw new HttpError(404, 'not_found');
  if (!owlTradeable(ctx, mine, now)) throw new HttpError(400, 'bazaar_owl_not_ready');
  if (!fitsWish(wishOf(offer), wishFacts(mine))) throw new HttpError(400, 'bazaar_owl_unfit');
  // Offers with one of the two owls go at once; then both count as having given an owl away.
  for (const other of ctx.db.all<OfferRow>(
    'SELECT * FROM bazaar_offers WHERE owl_id IN (?, ?)',
    theirs.id,
    mine.id,
  ))
    deleteOffer(ctx, other);
  recordGift(ctx, userId, now);
  recordGift(ctx, partner, now);
  handOver(ctx, theirs, userId, now, after);
  handOver(ctx, mine, partner, now, after);
  // Without the right to swap now (everyone but privileged players), their other offers go too.
  pruneOffers(ctx, userId, now, after, true);
  pruneOffers(ctx, partner, now, after, true);
  addSystemMessage(
    ctx,
    userId,
    'bazaar_trade',
    { owl: owlLabel(mine), ...comes(theirs) },
    now,
    after,
  );
  addSystemMessage(
    ctx,
    partner,
    'bazaar_trade',
    { owl: owlLabel(theirs), ...comes(mine) },
    now,
    after,
  );
  ctx.push.notify(partner, 'bazaar_trade', null, now, after);
  return theirs.id;
}

export interface BazaarWish {
  readonly species: string | null;
  readonly sex: Sex | null;
  readonly age: Age | null;
}

/** An offer of someone else – no name, no player, only what is offered and wished. */
export interface BazaarOfferView {
  readonly id: string;
  readonly species: string;
  readonly sex: Sex;
  readonly isChick: boolean;
  readonly want: BazaarWish;
  /** Rounded up to the hour – the exact moment would tell when it was made. */
  readonly expiresAt: number;
  /** The visitor's owls that fulfil the wish and can be given now. */
  readonly matches: readonly string[];
}

export interface BazaarOwnOfferView {
  readonly id: string;
  readonly owlId: string;
  readonly owlName: string;
  readonly species: string;
  readonly sex: Sex;
  readonly isChick: boolean;
  readonly want: BazaarWish;
  readonly expiresAt: number;
}

export interface BazaarOwlView {
  readonly id: string;
  readonly name: string;
  readonly species: string;
  readonly sex: Sex;
  readonly isChick: boolean;
}

export interface BazaarView {
  readonly open: boolean;
  /** When a player who gave something lately may swap again (null otherwise). */
  readonly giftAgainAt: number | null;
  /** v2.0.2: the end of the gift holidays running now, or null (SPEC 9.1.5). */
  readonly holidayUntil: number | null;
  readonly maxOffers: number;
  readonly offers: readonly BazaarOfferView[];
  readonly mine: readonly BazaarOwnOfferView[];
  /** The visitor's owls that can be offered or given now. */
  readonly owls: readonly BazaarOwlView[];
}

const fullHour = (at: number): number => Math.ceil(at / TIME.HOUR) * TIME.HOUR;

/**
 * What a visitor sees (SPEC 9.13): up to four offers of others, newly chosen at every visit –
 * first those they could fulfil, then others –, their own offers and their owls that can be
 * swapped. Players who may not swap now see only that.
 */
export function bazaarView(ctx: Context, userId: string, now: number, after: After): BazaarView {
  pruneOffers(ctx, userId, now, after);
  if (!bazaarOpen(ctx, userId, now)) {
    return {
      open: false,
      giftAgainAt: giftAgainAt(ctx, userId, now),
      holidayUntil: giftHolidayAt(now)?.endsAt ?? null,
      maxOffers: BAZAAR.MAX_OFFERS,
      offers: [],
      mine: [],
      owls: [],
    };
  }
  // v3.3.1: one's own owls in the order chosen in the settings (SPEC 8.10).
  const owls = sortByOwlOrder(
    ctx,
    userId,
    ctx.db
      .all<OwlRow>(
        "SELECT * FROM owls WHERE owner_id = ? AND kind = 'own' ORDER BY created_at, id",
        userId,
      )
      .filter((owl) => owlTradeable(ctx, owl, now)),
  );
  const others = ctx.db.all<OfferRow & { species: string; sex: Sex; is_chick: number }>(
    `SELECT bazaar_offers.*, owls.species AS species, owls.sex AS sex, owls.is_chick AS is_chick
       FROM bazaar_offers JOIN owls ON owls.id = bazaar_offers.owl_id
      WHERE bazaar_offers.user_id != ? AND bazaar_offers.expires_at > ?`,
    userId,
    now,
  );
  const matchesOf = (offer: OfferRow): string[] =>
    owls.filter((owl) => fitsWish(wishOf(offer), wishFacts(owl))).map((owl) => owl.id);
  const shown: BazaarOfferView[] = [];
  const checked = new Set<string>();
  const order = offerOrder(
    others,
    (offer) => matchesOf(offer).length > 0,
    () => ctx.random(),
  );
  for (const offer of order) {
    if (shown.length >= BAZAAR.SHOWN) break;
    // Offers of others that no longer hold go as soon as someone would see them.
    if (!checked.has(offer.user_id)) {
      checked.add(offer.user_id);
      pruneOffers(ctx, offer.user_id, now, after);
    }
    if (!ctx.db.get('SELECT 1 FROM bazaar_offers WHERE id = ?', offer.id)) continue;
    shown.push({
      id: offer.id,
      species: offer.species,
      sex: offer.sex,
      isChick: offer.is_chick === 1,
      want: wishOf(offer),
      expiresAt: fullHour(offer.expires_at),
      matches: matchesOf(offer),
    });
  }
  const mine = offersOf(ctx, userId).flatMap((offer): BazaarOwnOfferView[] => {
    const owl = loadOwl(ctx, offer.owl_id);
    if (!owl) return [];
    return [
      {
        id: offer.id,
        owlId: owl.id,
        owlName: owlLabel(owl),
        species: owl.species,
        sex: owl.sex,
        isChick: owl.is_chick === 1,
        want: wishOf(offer),
        expiresAt: offer.expires_at,
      },
    ];
  });
  return {
    open: true,
    giftAgainAt: null,
    holidayUntil: giftHolidayAt(now)?.endsAt ?? null,
    maxOffers: BAZAAR.MAX_OFFERS,
    offers: shown,
    mine,
    owls: owls.map((owl) => ({
      id: owl.id,
      name: owlLabel(owl),
      species: owl.species,
      sex: owl.sex,
      isChick: owl.is_chick === 1,
    })),
  };
}
