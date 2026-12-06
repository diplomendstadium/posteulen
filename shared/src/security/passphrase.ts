/**
 * v1.5.3: a passphrase suggested at registration (SPEC 7.2, 8.2): `ACCOUNT.PASSPHRASE_WORDS`
 * words drawn evenly from a list of 7 776 (German or English), each with a capital first letter
 * and the rest in lower case, joined by one separator drawn from `ACCOUNT.PASSPHRASE_SEPARATORS`
 * (or none). Drawn in the browser only – the suggestion never leaves the device. Shorter than the
 * minimum length (possible only without a separator) means a new draw.
 */
import { ACCOUNT } from '../constants.ts';

/** Fills the array with random 32-bit numbers (crypto.getRandomValues in the browser). */
export type RandomFill = (array: Uint32Array<ArrayBuffer>) => Uint32Array<ArrayBuffer>;

/** An even draw from 0 … count − 1 (rejection sampling, no modulo bias). */
export function randomIndex(count: number, fill: RandomFill): number {
  if (!Number.isInteger(count) || count < 1 || count > 2 ** 32) throw new RangeError('count');
  const limit = Math.floor(2 ** 32 / count) * count;
  const one = new Uint32Array(1);
  for (;;) {
    const value = fill(one)[0] ?? 0;
    if (value < limit) return value % count;
  }
}

/** First letter in upper case, the rest in lower case ("t-shirt" → "T-shirt"). */
export function capitalise(word: string): string {
  const lower = word.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function suggestPassphrase(words: readonly string[], fill: RandomFill): string {
  if (words.length < 2) throw new RangeError('words');
  for (;;) {
    const separators = ACCOUNT.PASSPHRASE_SEPARATORS;
    const separator = separators[randomIndex(separators.length, fill)] ?? '';
    const chosen: string[] = [];
    for (let i = 0; i < ACCOUNT.PASSPHRASE_WORDS; i++)
      chosen.push(capitalise(words[randomIndex(words.length, fill)] ?? ''));
    const phrase = chosen.join(separator);
    if ([...phrase].length >= ACCOUNT.PASSWORD_MIN_CHARS) return phrase;
  }
}

/** The word list of a language, loaded only when needed (each about 60 KiB). */
export async function passphraseWords(language: 'de' | 'en'): Promise<readonly string[]> {
  const { WORDS } =
    language === 'en'
      ? await import('./wordlist-en-data.ts')
      : await import('./wordlist-de-data.ts');
  return WORDS.split(' ');
}

/**
 * v2.0.1: one suggestion in the language of the page, drawn with `crypto.getRandomValues` –
 * for every field where a new password is chosen (registration, password change of players,
 * admin panel and bots control centre, SPEC 7.2). `null` when the word list cannot be loaded
 * (offline): then there is simply no suggestion.
 */
export async function drawPassphrase(
  language: 'de' | 'en',
  fill: RandomFill = (array) => crypto.getRandomValues(array),
  words: (language: 'de' | 'en') => Promise<readonly string[]> = passphraseWords,
): Promise<string | null> {
  try {
    return suggestPassphrase(await words(language), fill);
  } catch {
    return null;
  }
}
