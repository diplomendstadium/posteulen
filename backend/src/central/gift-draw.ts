/**
 * v3.3.0: what every player gets from an owl gift of an event (SPEC 10.8) – drawn once, when the
 * event runs, in the same transaction that creates the deliveries, and stored with them. Nothing
 * is drawn again: not on a restart, a retry, a later edit of the event or a new personalisation.
 *
 * - Species: one of the event's species, each equally likely, for every player on their own.
 * - Sex: like every new owl (`randomSex`).
 * - Name (only with automatic naming): from the standard list of names for the sex and the
 *   account language of the player, or from the event's own list for the sex. Every name comes
 *   once in the whole event first – across species, sexes and languages, compared by the key of
 *   the name rules – and only when every name of the list in question has been used, names come
 *   again, each once per round: always uniformly among the names of the list used least so far.
 */
import { owlNames } from '@posteulen/shared/names-data.ts';
import { randomSex } from '@posteulen/shared/game/owls.ts';
import { normalizeName } from '@posteulen/shared/names.ts';
import type { Context } from '../context.ts';
import { languageOf } from '../accounts/language.ts';
import type { GiftOwls } from './model.ts';

export interface GiftDraw {
  readonly species: string;
  readonly sex: 'f' | 'm';
  readonly name: string | null;
}

function pick<T>(ctx: Context, list: readonly T[]): T {
  const item = list[Math.min(list.length - 1, Math.floor(ctx.random() * list.length))];
  if (item === undefined) throw new Error('empty list');
  return item;
}

/** One drawing for a whole event: remembers which names the event has given away. */
export class GiftDrawer {
  private readonly uses = new Map<string, number>();
  private readonly ctx: Context;
  private readonly gift: GiftOwls;

  constructor(ctx: Context, gift: GiftOwls) {
    this.ctx = ctx;
    this.gift = gift;
  }

  /** The owl for one player. */
  draw(userId: string): GiftDraw {
    const species = pick(this.ctx, this.gift.species);
    const sex = randomSex(this.ctx.random());
    return { species, sex, name: this.name(userId, sex) };
  }

  /** Counts a drawing that was really stored (a delivery that already existed is not). */
  keep(draw: GiftDraw): void {
    if (draw.name === null) return;
    const key = normalizeName(draw.name);
    this.uses.set(key, (this.uses.get(key) ?? 0) + 1);
  }

  private name(userId: string, sex: 'f' | 'm'): string | null {
    const list =
      this.gift.naming === 'standard'
        ? owlNames(languageOf(this.ctx, userId), sex)
        : this.gift.naming === 'event'
          ? (this.gift.names?.[sex] ?? [])
          : [];
    if (list.length === 0) return null;
    // Every name once per list (the standard lists hold no doubles, an event list neither).
    const unique = new Map<string, string>();
    for (const name of list) {
      const key = normalizeName(name);
      if (!unique.has(key)) unique.set(key, name);
    }
    let least = Infinity;
    let candidates: string[] = [];
    for (const [key, name] of unique) {
      const used = this.uses.get(key) ?? 0;
      if (used < least) {
        least = used;
        candidates = [name];
      } else if (used === least) candidates.push(name);
    }
    return pick(this.ctx, candidates);
  }
}
