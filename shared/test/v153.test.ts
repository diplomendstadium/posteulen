/**
 * v1.5.3: the passphrase suggested at registration (SPEC 7.2, 8.2) and the detail levels of the
 * map (SPEC 12.1).
 */
import { describe, expect, it } from 'vitest';
import { ACCOUNT } from '../src/constants.ts';
import {
  capitalise,
  passphraseWords,
  randomIndex,
  suggestPassphrase,
} from '../src/security/passphrase.ts';
import {
  coarsePath,
  DETAIL_LEVELS,
  detailLevel,
  parsePath,
  simplify,
} from '../src/map/simplify.ts';

/** A fixed sequence of 32-bit numbers, repeated. */
function sequence(values: readonly number[]) {
  let next = 0;
  return (array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> => {
    for (let i = 0; i < array.length; i++) array[i] = values[next++ % values.length] ?? 0;
    return array;
  };
}

describe('passphrase suggestion (SPEC 8.2)', () => {
  it('draws evenly without modulo bias', () => {
    // 2^32 is not a multiple of 7: the values above the last full block are drawn again.
    const limit = Math.floor(2 ** 32 / 7) * 7;
    expect(randomIndex(7, sequence([limit, limit + 3, 10]))).toBe(3);
    expect(() => randomIndex(0, sequence([1]))).toThrow(RangeError);
    expect(() => randomIndex(1.5, sequence([1]))).toThrow(RangeError);
  });

  it('capitalises only the first letter', () => {
    expect(capitalise('dachBODEN')).toBe('Dachboden');
    expect(capitalise('t-shirt')).toBe('T-shirt');
  });

  it('joins four words with one drawn separator', () => {
    const words = ['apfel', 'birne', 'kirsche', 'pflaume', 'quitte'];
    // separator index 0 ('-'), then words 1, 2, 3, 4.
    expect(suggestPassphrase(words, sequence([0, 1, 2, 3, 4]))).toBe(
      'Birne-Kirsche-Pflaume-Quitte',
    );
    // the last separator is "none".
    const none = ACCOUNT.PASSPHRASE_SEPARATORS.length - 1;
    expect(suggestPassphrase(words, sequence([none, 2, 2, 3, 4]))).toBe(
      'KirscheKirschePflaumeQuitte',
    );
  });

  it('draws again while the phrase is shorter than the minimum', () => {
    const words = ['ab', 'cd', 'langeswort'];
    const none = ACCOUNT.PASSPHRASE_SEPARATORS.length - 1;
    // "AbCdAbCd" (8) is too short; the second draw "Langeswort.Ab.Cd.Ab" is long enough.
    const phrase = suggestPassphrase(words, sequence([none, 0, 1, 0, 1, 5, 2, 0, 1, 0]));
    expect(phrase).toBe('Langeswort.Ab.Cd.Ab');
    expect(() => suggestPassphrase(['x'], sequence([0]))).toThrow(RangeError);
  });

  it('has 7 776 distinct lower-case words in each language', async () => {
    for (const language of ['de', 'en'] as const) {
      const words = await passphraseWords(language);
      expect(words).toHaveLength(7776);
      expect(new Set(words).size).toBe(7776);
      expect(words.every((word) => /^[a-z]+(-[a-z]+)?$/.test(word))).toBe(true);
    }
    const real = suggestPassphrase(await passphraseWords('de'), (array) =>
      crypto.getRandomValues(array),
    );
    expect(real.length).toBeGreaterThanOrEqual(ACCOUNT.PASSWORD_MIN_CHARS);
    expect(real).toMatch(/^([A-Z][a-z-]*[-/!?&.]?){4}$/);
  });
});

describe('detail levels of the map (SPEC 12.1)', () => {
  it('picks the coarsest level whose scale is reached', () => {
    expect(detailLevel(1)).toBe(-1);
    expect(detailLevel(DETAIL_LEVELS[0].fromScale)).toBe(0);
    expect(detailLevel(20)).toBe(1);
    expect(detailLevel(500)).toBe(2);
  });

  it('reads M/L/Z paths and simplifies with Douglas–Peucker', () => {
    expect(parsePath('M0 0L10 0L10 10ZM5 5L6 6')).toEqual([
      {
        points: [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
        closed: true,
      },
      {
        points: [
          [5, 5],
          [6, 6],
        ],
        closed: false,
      },
    ]);
    // A nearly straight line keeps its ends only; a real corner stays.
    expect(
      simplify(
        [
          [0, 0],
          [5, 0.1],
          [10, 0],
        ],
        1,
      ),
    ).toEqual([
      [0, 0],
      [10, 0],
    ]);
    expect(
      simplify(
        [
          [0, 0],
          [5, 5],
          [10, 0],
        ],
        1,
      ),
    ).toHaveLength(3);
    expect(simplify([[1, 1]], 1)).toEqual([[1, 1]]);
    // Same start and end: distance to the point itself.
    expect(
      simplify(
        [
          [0, 0],
          [3, 4],
          [0, 0],
        ],
        1,
      ),
    ).toHaveLength(3);
  });

  it('drops rings and lines smaller than the tolerance', () => {
    const ring = 'M0 0L100 0L100 100L0 100Z';
    const islet = 'M500 500L503 500L503 503Z';
    const line = 'M0 200L1 201';
    expect(coarsePath(ring + islet + line, 5)).toBe('M0 0L100 0L100 100L0 100Z');
    expect(coarsePath('M0 0L50 0L50 1Z', 5)).toBe('');
    expect(coarsePath('M0 0L40 0', 5)).toBe('M0 0L40 0');
  });
});
