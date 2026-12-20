/** v3.3.0: the owl gift of an event in one line (lists of planned and past events, form). */
import { fill, speciesName, t } from '../../../admin/src/lib/i18n.svelte.ts';
import type { OwlGift } from './types.ts';

export function owlGiftSummary(gift: Pick<OwlGift, 'species' | 'chick'>): string {
  return fill(gift.chick ? t.centre.summaryChick : t.centre.summaryOwl, {
    species: gift.species.map((id) => speciesName(id)).join(' / '),
  });
}
