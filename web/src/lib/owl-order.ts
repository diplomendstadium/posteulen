/**
 * v3.3.1: the order of one's own owls chosen in the settings (SPEC 8.10), for the lists the
 * browser sorts itself ("My owls", post office). `null` = the standard: each list keeps its own.
 */
import {
  DEFAULT_OWL_ORDER,
  owlComparator,
  type SortableOwl,
} from '@posteulen/shared/game/owl-order.ts';
import { account } from './auth.svelte.ts';
import { i18n, speciesName } from './i18n.svelte.ts';

export function chosenOwlOrder<T extends SortableOwl>(): ((a: T, b: T) => number) | null {
  const lang = i18n.lang;
  return owlComparator<T>(account.profile?.owlOrder ?? DEFAULT_OWL_ORDER, {
    compareNames: (a, b) => a.localeCompare(b, lang),
    speciesName,
  });
}
