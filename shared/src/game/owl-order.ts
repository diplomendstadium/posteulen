/**
 * v3.3.1: the order of one's own owls, chosen in the settings (SPEC 8.10). It applies wherever
 * one's own owls stand side by side: "My owls" (within "Ready for post" and "Out and about"),
 * the owl choice of the letter editor, gold and chick carriers, the post office and the owl
 * bazaar. `seniority` is the standard and keeps each place's own order; every other order is a
 * comparator of its own. A descending order is the exact reverse of its ascending one.
 */
import { speciesById } from './owls.ts';

export const OWL_ORDERS = [
  'seniority',
  'lore',
  'lore-desc',
  'ladies',
  'gentlemen',
  'swift',
] as const;
export type OwlOrder = (typeof OWL_ORDERS)[number];
export const DEFAULT_OWL_ORDER: OwlOrder = 'seniority';

/** A stored value of an older or newer version falls back to the standard. */
export function owlOrderOf(value: unknown): OwlOrder {
  return (OWL_ORDERS as readonly unknown[]).includes(value)
    ? (value as OwlOrder)
    : DEFAULT_OWL_ORDER;
}

/** What an owl needs to be sorted. */
export interface SortableOwl {
  readonly name: string | null;
  readonly species: string;
  readonly sex: 'f' | 'm';
  /** Motivation in tenths (8–12); missing counts as 100 %. */
  readonly motivation?: number;
  /** Chicks do not fly (SPEC 9.9): for `swift` they come last. */
  readonly isChick?: boolean;
}

export interface OwlOrderTools {
  /** Owl names in the language of the view (`localeCompare`). */
  readonly compareNames: (a: string, b: string) => number;
  /** Display name of a species in the language of the view – ties between equal prices. */
  readonly speciesName: (speciesId: string) => string;
}

const price = (speciesId: string): number => speciesById(speciesId)?.price ?? 0;

/**
 * The speed of an owl right now, as a relative number: speed factor of its species times its
 * current motivation in tenths (9.3a) – what it would fly if it left now. Chicks: 0.
 */
export function currentSpeed(owl: SortableOwl): number {
  if (owl.isChick) return 0;
  const factor = speciesById(owl.species)?.speedFactor ?? 1;
  return factor * (owl.motivation ?? 10);
}

/**
 * The comparator of an order, or `null` for the standard (`seniority`): then every place keeps
 * its own order (overview by ownership and absence, choice lists by acquisition).
 */
export function owlComparator<T extends SortableOwl>(
  order: OwlOrder,
  tools: OwlOrderTools,
): ((a: T, b: T) => number) | null {
  const byName = (a: T, b: T): number => tools.compareNames(a.name ?? '', b.name ?? '');
  const bySpecies = (a: T, b: T): number =>
    price(a.species) - price(b.species) ||
    tools.compareNames(tools.speciesName(a.species), tools.speciesName(b.species));
  // Females first ("ladies first").
  const bySex = (a: T, b: T): number => (a.sex === b.sex ? 0 : a.sex === 'f' ? -1 : 1);
  const lore = (a: T, b: T): number => bySpecies(a, b) || bySex(a, b) || byName(a, b);
  const ladies = (a: T, b: T): number => bySex(a, b) || bySpecies(a, b) || byName(a, b);
  switch (order) {
    case 'seniority':
      return null;
    case 'lore':
      return lore;
    case 'lore-desc':
      return (a, b) => lore(b, a);
    case 'ladies':
      return ladies;
    case 'gentlemen':
      return (a, b) => ladies(b, a);
    case 'swift':
      return (a, b) => currentSpeed(b) - currentSpeed(a) || byName(a, b);
  }
}

/** Sorts a copy by the order; the standard leaves the given order as it is. */
export function sortOwls<T extends SortableOwl>(
  owls: readonly T[],
  order: OwlOrder,
  tools: OwlOrderTools,
): T[] {
  const compare = owlComparator<T>(order, tools);
  return compare ? [...owls].sort(compare) : [...owls];
}
