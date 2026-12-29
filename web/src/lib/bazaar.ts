/** v2.0.0: the owl bazaar in the browser (SPEC 9.13) – what the server sends and the calls. */
import { api } from './api.ts';

export type Sex = 'f' | 'm';
/** v3.3.4: grown up or a chick (SPEC 9.13). */
export type Age = 'adult' | 'chick';

export interface BazaarWish {
  readonly species: string | null;
  readonly sex: Sex | null;
  readonly age: Age | null;
}

/** An offer of someone else: no name, no player – only the owl and the wish. */
export interface BazaarOffer {
  readonly id: string;
  readonly species: string;
  readonly sex: Sex;
  readonly isChick: boolean;
  readonly want: BazaarWish;
  readonly expiresAt: number;
  /** The visitor's owls that fulfil the wish and can be given now. */
  readonly matches: readonly string[];
}

export interface OwnOffer {
  readonly id: string;
  readonly owlId: string;
  readonly owlName: string;
  readonly species: string;
  readonly sex: Sex;
  readonly isChick: boolean;
  readonly want: BazaarWish;
  readonly expiresAt: number;
}

export interface BazaarOwl {
  readonly id: string;
  readonly name: string;
  readonly species: string;
  readonly sex: Sex;
  readonly isChick: boolean;
}

export interface Bazaar {
  readonly open: boolean;
  readonly giftAgainAt: number | null;
  /** v2.0.2: the end of the gift holidays running now, or null (SPEC 9.1.5). */
  readonly holidayUntil: number | null;
  readonly maxOffers: number;
  readonly offers: readonly BazaarOffer[];
  readonly mine: readonly OwnOffer[];
  readonly owls: readonly BazaarOwl[];
}

export function loadBazaar(): Promise<Bazaar> {
  return api('GET', '/api/bazaar');
}

export interface OfferInput {
  readonly owlId: string;
  readonly wantSpecies: string | null;
  readonly wantSex: Sex | null;
  readonly wantAge: Age | null;
}

export function makeOffer(input: OfferInput): Promise<{ ok: true }> {
  return api('POST', '/api/bazaar/offers', input);
}

export function changeOffer(id: string, input: OfferInput): Promise<{ ok: true }> {
  return api('PUT', `/api/bazaar/offers/${id}`, input);
}

export function withdrawOffer(id: string): Promise<{ ok: true }> {
  return api('DELETE', `/api/bazaar/offers/${id}`);
}

export function acceptOffer(id: string, owlId: string): Promise<{ owlId: string }> {
  return api('POST', `/api/bazaar/offers/${id}/accept`, { owlId });
}
