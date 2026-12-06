/**
 * Version 2.0.1: chicks given away at any time (SPEC 9.9), the pictures of the owl bazaar
 * (SPEC 9.11, 9.13) and the password suggestion for every new password (SPEC 7.2).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCOUNT } from '../src/constants.ts';
import { canGift, canGiftChick } from '../src/game/owls.ts';
import { bazaarSeason, rescueSeasonOfDate } from '../src/game/season.ts';
import { drawPassphrase } from '../src/security/passphrase.ts';
import { SCENE_IMAGES } from '../src/species.ts';

const IMAGES = path.resolve(import.meta.dirname, '../../images');

describe('chicks given away (SPEC 9.9)', () => {
  const chick = {
    state: 'home',
    kind: 'own',
    isChick: true,
    hatchedHere: true,
    clutchOpen: false,
  } as const;

  it('a chick that hatched here, at home, once the clutch is done', () => {
    expect(canGiftChick(chick)).toBe(true);
    // Adult owls follow the normal rule – a chick never does.
    expect(canGift(chick)).toBe(false);
  });

  it('not received as a gift, not while the clutch still has to give one, not on its way', () => {
    expect(canGiftChick({ ...chick, hatchedHere: false })).toBe(false);
    expect(canGiftChick({ ...chick, clutchOpen: true })).toBe(false);
    expect(canGiftChick({ ...chick, state: 'gift_flight' })).toBe(false);
    expect(canGiftChick({ ...chick, state: 'flying' })).toBe(false);
    expect(canGiftChick({ ...chick, kind: 'loan' })).toBe(false);
    expect(canGiftChick({ ...chick, isChick: false })).toBe(false);
  });
});

describe('the pictures of the owl bazaar (SPEC 9.11, 9.13)', () => {
  it('the seasons of the rescue centre, November shows winter', () => {
    expect(bazaarSeason('november')).toBe('winter');
    for (const season of [
      'christmas',
      'winter',
      'earlySpring',
      'spring',
      'summer',
      'autumn',
    ] as const)
      expect(bazaarSeason(season)).toBe(season);
    expect(bazaarSeason(rescueSeasonOfDate({ year: 2026, month: 11, day: 20 }))).toBe('winter');
    expect(bazaarSeason(rescueSeasonOfDate({ year: 2026, month: 3, day: 1 }))).toBe('earlySpring');
  });

  it('every season has a picture by day and by night, and the files exist', () => {
    const bazaar = SCENE_IMAGES.filter((image) => image.id.startsWith('bazaar'));
    expect(bazaar).toHaveLength(12);
    for (const image of bazaar) expect(fs.existsSync(path.join(IMAGES, image.file))).toBe(true);
  });
});

describe('the password suggestion (SPEC 7.2)', () => {
  it('four words long enough, in the language of the page', async () => {
    let counter = 0;
    const fill = (array: Uint32Array<ArrayBuffer>) => array.map(() => counter++ * 7919);
    const words = async (language: 'de' | 'en') =>
      language === 'de' ? ['Eule', 'Feder', 'Brief'] : ['owl', 'quill', 'letter'];
    const de = await drawPassphrase('de', fill, words);
    expect(de).not.toBeNull();
    expect([...de!].length).toBeGreaterThanOrEqual(ACCOUNT.PASSWORD_MIN_CHARS);
    expect(de!.match(/Eule|Feder|Brief/g)).toHaveLength(ACCOUNT.PASSPHRASE_WORDS);
    expect(await drawPassphrase('en', fill, words)).toMatch(/^(Owl|Quill|Letter)/);
  });

  it('none when the word list cannot be loaded (offline)', async () => {
    expect(
      await drawPassphrase('de', undefined, () => Promise.reject(new Error('offline'))),
    ).toBeNull();
    expect(await drawPassphrase('en')).toEqual(expect.any(String));
  });
});
