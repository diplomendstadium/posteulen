/**
 * v3.3.1: the order of one's own owls chosen in the settings (SPEC 8.10), applied by the server
 * where it lists owls itself: the owl choice of letters and gold (`/api/flights/preview`), the
 * chick carriers and the owl bazaar. The standard keeps each list's own order.
 */
import { owlComparator, owlOrderOf, type OwlOrder } from '@posteulen/shared/game/owl-order.ts';
import { speciesName } from '@posteulen/shared/species.ts';
import { languageOf } from '../accounts/language.ts';
import type { Context } from '../context.ts';
import type { OwlRow } from './model.ts';

export function owlOrderOfUser(ctx: Context, userId: string): OwlOrder {
  const row = ctx.db.get<{ owl_order: string }>('SELECT owl_order FROM users WHERE id = ?', userId);
  return owlOrderOf(row?.owl_order);
}

/**
 * Sorts owl rows of a player by the player's order – stable, and within each kind (own owls
 * before loan owls, as everywhere in choices). The standard returns the rows unchanged.
 */
export function sortByOwlOrder<
  T extends Pick<OwlRow, 'kind' | 'name' | 'species' | 'sex' | 'motivation' | 'is_chick'>,
>(ctx: Context, userId: string, rows: readonly T[]): T[] {
  const language = languageOf(ctx, userId);
  const compare = owlComparator(owlOrderOfUser(ctx, userId), {
    compareNames: (a, b) => a.localeCompare(b, language),
    speciesName: (id) => speciesName(id, language),
  });
  if (!compare) return [...rows];
  const view = (row: T) => ({
    name: row.name,
    species: row.species,
    sex: row.sex,
    motivation: row.motivation,
    isChick: row.is_chick === 1,
  });
  const rank = (row: T): number => (row.kind === 'own' ? 0 : 1);
  return [...rows].sort((a, b) => rank(a) - rank(b) || compare(view(a), view(b)));
}
