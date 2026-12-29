/**
 * The owl bazaar (SPEC 9.13): players swap owls one for one, anonymously. Pure rules – which
 * owls may be offered or given, which wishes are valid and fit an owl, which offers a visitor
 * sees, and how much of the way of a swapped owl stays hidden from its new holder.
 */
import { BAZAAR, TIME } from '../constants.ts';
import { flownKm, positionAt, segmentKm, segmentPoint, type Segment } from './flight.ts';
import { isMythical, speciesById, type OwlKind, type OwlState } from './owls.ts';

export type Sex = 'f' | 'm';

/** v3.3.4: chicks are swapped, too – a wish may name the age. */
export type Age = 'adult' | 'chick';

/** What an offer asks for: a species, a sex or both, perhaps an age – or simply any chick (9.13). */
export interface Wish {
  readonly species: string | null;
  readonly sex: Sex | null;
  /** v3.3.4: grown up or a chick; null: either. */
  readonly age: Age | null;
}

/**
 * At least one of species and sex, or any chick (v3.3.5); the species exists and is not the
 * phoenix. "Any grown-up owl" or "anything" is no wish.
 */
export function validWish(wish: Wish): boolean {
  if (wish.species === null && wish.sex === null) return wish.age === 'chick';
  if (wish.species === null) return true;
  return speciesById(wish.species) !== undefined && !isMythical(wish.species);
}

/** Whether an owl fulfils a wish (an open species, sex or age fits every owl). */
export function fitsWish(
  wish: Wish,
  owl: { readonly species: string; readonly sex: Sex; readonly isChick: boolean },
): boolean {
  return (
    (wish.species === null || wish.species === owl.species) &&
    (wish.sex === null || wish.sex === owl.sex) &&
    (wish.age === null || (wish.age === 'chick') === owl.isChick)
  );
}

/** What decides whether an own owl can be offered or given in a swap right now. */
export interface TradeFacts {
  readonly kind: OwlKind;
  readonly state: OwlState;
  readonly isChick: boolean;
  /** v3.3.4: a chick of a clutch that still has one to give away (SPEC 9.9). */
  readonly clutchOpen: boolean;
  readonly species: string;
  readonly named: boolean;
  /**
   * For an owl on its way (`flying`): when it is expected back home – null if it does not come
   * home to its owner (it already belongs to someone else after a swap).
   */
  readonly returnsAt: number | null;
}

/**
 * A named own owl – never the phoenix – at home, or on its way and back within 48 hours
 * (SPEC 9.13). Sick, brooding, lent, on holiday, on a gift flight or already swapped: no.
 * v3.3.4: a chick at home, too – unless its clutch still has a chick to give away (the player
 * could otherwise swap the last ones away and leave nothing to give, 9.9).
 */
export function tradeable(owl: TradeFacts, now: number): boolean {
  if (owl.kind !== 'own' || !owl.named || isMythical(owl.species)) return false;
  if (owl.isChick) return owl.state === 'home' && !owl.clutchOpen;
  if (owl.state === 'home') return true;
  if (owl.state !== 'flying' || owl.returnsAt === null) return false;
  return owl.returnsAt - now < BAZAAR.AWAY_MAX_HOURS * TIME.HOUR;
}

/** Fisher–Yates with the injected random source (0 ≤ r < 1). */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const list = [...items];
  for (let index = list.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    const swap = list[index] as T;
    list[index] = list[other] as T;
    list[other] = swap;
  }
  return list;
}

/**
 * The order in which a visitor's offers are considered (SPEC 9.13): first those the visitor
 * could fulfil with one of their owls, in random order, then all others in random order. The
 * caller takes the first `BAZAAR.SHOWN` that are still valid.
 */
export function offerOrder<T>(
  offers: readonly T[],
  fits: (offer: T) => boolean,
  random: () => number,
): T[] {
  return [
    ...shuffled(
      offers.filter((offer) => fits(offer)),
      random,
    ),
    ...shuffled(
      offers.filter((offer) => !fits(offer)),
      random,
    ),
  ];
}

/** Share of the way that stays hidden from the new holder: 5–25 % at random. */
export function revealShare(random: () => number): number {
  return BAZAAR.REVEAL_MIN_SHARE + random() * (BAZAAR.REVEAL_MAX_SHARE - BAZAAR.REVEAL_MIN_SHARE);
}

/**
 * The moment the owl has flown `share` of its whole way (sleeps do not count as way). The first
 * moment of the plan for share 0, its end if the plan has no way at all.
 */
export function revealTime(segments: readonly Segment[], share: number): number {
  const first = segments[0];
  const last = segments[segments.length - 1];
  if (!first || !last) return 0;
  const total = flownKm(segments);
  if (!(total > 0)) return last.t1;
  let left = Math.max(0, Math.min(1, share)) * total;
  for (const segment of segments) {
    if (segment.kind !== 'fly') continue;
    const km = segmentKm(segment);
    if (left <= km) {
      const fraction = km > 0 ? left / km : 0;
      return segment.t0 + (segment.t1 - segment.t0) * fraction;
    }
    left -= km;
  }
  return last.t1;
}

/**
 * The plan from `at` on (SPEC 9.13): what the new holder may see – a segment running at that
 * moment starts where the owl is then, everything before is left out.
 */
export function segmentsFrom(segments: readonly Segment[], at: number): Segment[] {
  const result: Segment[] = [];
  for (const segment of segments) {
    if (segment.t1 <= at) continue;
    if (segment.t0 >= at) {
      result.push(segment);
      continue;
    }
    const info = positionAt([segment], at);
    if (!info) continue;
    if (segment.kind === 'fly') {
      const fraction = segment.t1 > segment.t0 ? (at - segment.t0) / (segment.t1 - segment.t0) : 1;
      result.push({
        ...segment,
        t0: at,
        from: segmentPoint(segment, fraction),
        e0: info.energy,
        // v3.3.0: a curved part starts where on its curve the owl is then (SPEC 9.4.7).
        ...(segment.curve && segment.k0 !== undefined && segment.k1 !== undefined
          ? { k0: segment.k0 + (segment.k1 - segment.k0) * fraction }
          : {}),
      });
    } else {
      result.push({ ...segment, t0: at, e0: info.energy });
    }
  }
  return result;
}

/** A time to the nearest full hour – "ungefähr" for the new holder (SPEC 9.13). */
export function aboutHour(at: number): number {
  return Math.round(at / TIME.HOUR) * TIME.HOUR;
}

/** How much of the validity of an offer is left (1 = new, 0 = expired). */
export function offerLeft(expiresAt: number, now: number): number {
  const span = BAZAAR.OFFER_DAYS * TIME.DAY;
  return Math.max(0, Math.min(1, (expiresAt - now) / span));
}

/** Whole days left (rounded up; at least 1 while the offer is valid). */
export function offerDaysLeft(expiresAt: number, now: number): number {
  if (expiresAt <= now) return 0;
  return Math.max(1, Math.ceil((expiresAt - now) / TIME.DAY));
}
