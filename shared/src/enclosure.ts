/**
 * v1.5.2: what came with a letter (SPEC 8.4) – one plate in the chat for every kind: gold, a
 * gifted owl or chick, an owl from a bot (by species; v3.3.0 also as a chick and with its name, if it got one) and what a bot puts
 * into the pouch. Future gifts get a variant here.
 */
export type Enclosure =
  | { readonly gold: number }
  | { readonly owl: string }
  | { readonly chick: string }
  /** v3.3.0: an owl from a bot may come as a chick and with its name. */
  | { readonly species: string; readonly chick?: true; readonly name?: string }
  | { readonly bag: 'biscuits' | 'treats' | 'mealworms'; readonly count: number };

/** The columns a letter row brings for this (letter kind, flight, event of a bot). */
export interface EnclosureFacts {
  readonly kind: string;
  /** Gold of the flight, or of the bot's event. */
  readonly gold_amount: number | null;
  readonly gift_species: string | null;
  /** v3.3.0: 1 = the owl of the bot's event is a chick; its name, if it came with one. */
  readonly gift_chick?: number | null;
  readonly gift_name?: string | null;
  readonly gift_biscuits: number | null;
  readonly gift_treats: number | null;
  readonly gift_mealworms: number | null;
}

export function enclosureOf(row: EnclosureFacts, owlName: string): Enclosure | null {
  if (row.kind === 'cover_gold') return { gold: row.gold_amount ?? 0 };
  // An owl from a bot has no name yet – the carrier is the bot's owl, not the gift.
  if (row.kind === 'cover_owl' && row.gift_species)
    return {
      species: row.gift_species,
      ...(row.gift_chick === 1 ? { chick: true as const } : {}),
      ...(row.gift_name ? { name: row.gift_name } : {}),
    };
  if (row.kind === 'cover_owl') return { owl: owlName };
  if (row.kind === 'cover_chick') return { chick: owlName };
  if (row.gift_biscuits) return { bag: 'biscuits', count: row.gift_biscuits };
  if (row.gift_treats) return { bag: 'treats', count: row.gift_treats };
  if (row.gift_mealworms) return { bag: 'mealworms', count: row.gift_mealworms };
  return null;
}
