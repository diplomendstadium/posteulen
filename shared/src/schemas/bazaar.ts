/** Request schemas for the owl bazaar (SPEC 9.13). */
import * as v from 'valibot';
import { SPECIES } from '../species.ts';
import { Id } from './common.ts';

/** A wished species (never the phoenix – checked with `validWish`) or any. */
const WantSpecies = v.nullable(v.picklist(SPECIES.map((species) => species.id)));
const WantSex = v.nullable(v.picklist(['f', 'm'] as const));

/** A new or changed offer: one own owl against a wish (species, sex or both). */
export const BazaarOffer = v.strictObject({
  owlId: Id,
  wantSpecies: WantSpecies,
  wantSex: WantSex,
});

/** Taking up an offer with one of the visitor's owls. */
export const BazaarAccept = v.strictObject({ owlId: Id });
