/**
 * The free owl of the post office that brings a chick (SPEC 9.9, v3.3.4 also after a swap in the
 * owl bazaar, 9.13). A module of its own, so that the bazaar does not depend on the departure of
 * gifts, which itself depends on the bazaar.
 */
import { createHash } from 'node:crypto';
import { MOTIVATION } from '@posteulen/shared/constants.ts';
import { randomSex, speciesById } from '@posteulen/shared/game/owls.ts';
import { anyOwlNames } from '@posteulen/shared/names-data.ts';
import { SPECIES } from '@posteulen/shared/species.ts';
import type { Context } from '../context.ts';
import { languageOf } from '../accounts/language.ts';
import { utcDay } from '../security/ids.ts';
import type { ChosenOwl } from './transport.ts';

/** Species the post office sends as free carriers: every species of the game that carries gold. */
function freeSpecies(): string[] {
  return SPECIES.filter(
    (species) => !species.mythical && !species.notForSale && species.cargo === 'gold',
  ).map((species) => species.id);
}

/** A number in [0, 1) from a text – the free owl stays the same between preview and sending. */
function share(text: string): number {
  return createHash('sha256').update(text).digest().readUInt32BE(0) / 2 ** 32;
}

/**
 * The free owl of the post office for this chick today: species, name and sex fixed by the chick
 * and the day (UTC), so the preview shows the owl that flies.
 */
export function freeCarrier(ctx: Context, userId: string, chickId: string, now: number): ChosenOwl {
  const seed = `${chickId}:${utcDay(now)}`;
  const pool = freeSpecies();
  const species = pool[Math.floor(share(`${seed}:species`) * pool.length)] ?? 'schneeeule';
  const names = anyOwlNames(languageOf(ctx, userId));
  return {
    id: '',
    kind: 'loan',
    name: names[Math.floor(share(`${seed}:name`) * names.length)] ?? '',
    species,
    sex: randomSex(share(`${seed}:sex`)),
    energy: speciesById(species)?.maxEnergy ?? 0,
    motivation: MOTIVATION.START,
    maxRecipients: 1,
    returnsHome: false,
  };
}
