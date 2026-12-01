/** Version 1.5.2: what came with a letter – one plate for every kind (SPEC 8.4). */
import { describe, expect, it } from 'vitest';
import { enclosureOf, type EnclosureFacts } from '../src/enclosure.ts';

const plain: EnclosureFacts = {
  kind: 'letter',
  gold_amount: null,
  gift_species: null,
  gift_biscuits: null,
  gift_treats: null,
  gift_mealworms: null,
};

describe('enclosureOf', () => {
  it('names gold, gifted owls and chicks, owls of bots by species and pouch gifts', () => {
    expect(enclosureOf(plain, 'Hedwig')).toBeNull();
    expect(enclosureOf({ ...plain, kind: 'cover_gold', gold_amount: 25 }, 'Hedwig')).toEqual({
      gold: 25,
    });
    expect(enclosureOf({ ...plain, kind: 'cover_gold' }, 'Hedwig')).toEqual({ gold: 0 });
    expect(enclosureOf({ ...plain, kind: 'cover_owl' }, 'Hedwig')).toEqual({ owl: 'Hedwig' });
    expect(enclosureOf({ ...plain, kind: 'cover_chick' }, 'Pip')).toEqual({ chick: 'Pip' });
    // The carrier of a bot's owl gift is the bot's owl – the gift is named by its species.
    expect(
      enclosureOf({ ...plain, kind: 'cover_owl', gift_species: 'schneeeule' }, 'Möwe'),
    ).toEqual({ species: 'schneeeule' });
    expect(enclosureOf({ ...plain, gift_biscuits: 3 }, 'Möwe')).toEqual({
      bag: 'biscuits',
      count: 3,
    });
    expect(enclosureOf({ ...plain, gift_treats: 1 }, 'Möwe')).toEqual({ bag: 'treats', count: 1 });
    expect(enclosureOf({ ...plain, gift_mealworms: 2 }, 'Möwe')).toEqual({
      bag: 'mealworms',
      count: 2,
    });
  });
});
