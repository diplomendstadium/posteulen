/** Request schemas for the owl bazaar (SPEC 9.13). */
import * as v from 'valibot';
import { SPECIES } from '../species.ts';
import { Id } from './common.ts';

/** A wished species (never the phoenix – checked with `validWish`) or any. */
const WantSpecies = v.nullable(v.picklist(SPECIES.map((species) => species.id)));
const WantSex = v.nullable(v.picklist(['f', 'm'] as const));
/** v3.3.4: grown up, a chick or either (null); older apps mean grown-up owls. */
const WantAge = v.optional(v.nullable(v.picklist(['adult', 'chick'] as const)), 'adult');

/** A new or changed offer: one own owl against a wish (species, sex or both, v3.3.4 and its age). */
export const BazaarOffer = v.strictObject({
  owlId: Id,
  wantSpecies: WantSpecies,
  wantSex: WantSex,
  wantAge: WantAge,
});

/** Taking up an offer with one of the visitor's owls. */
export const BazaarAccept = v.strictObject({ owlId: Id });
