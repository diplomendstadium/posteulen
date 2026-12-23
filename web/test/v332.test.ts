/**
 * Version 3.3.2: the kind a cover letter is sealed with is the kind the server stores (SPEC 5.8)
 * – it is bound to the ciphertext, so a difference makes the letter unreadable for both sides.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sealed: string[] = [];
vi.mock('../src/lib/api.ts', () => ({
  api: async () => ({ token: 't', letters: [], keys: [], arrivesAt: 1 }),
}));
vi.mock('../src/lib/letters.ts', () => ({
  sealFor: async (_prepared: unknown, kind: string) => {
    sealed.push(kind);
    return [{ letterId: 'l' }];
  },
}));

const { giftChick, giftOwl, sendGold } = await import('../src/lib/owls.ts');

beforeEach(() => {
  sealed.length = 0;
});

describe('kinds of cover letters', () => {
  it('a chick is sealed as a chick on both ways to give it away, an owl as an owl', async () => {
    await giftOwl('owl', 'ben', 'Hallo');
    await giftOwl('chick', 'ben', 'Hallo', null, 'carrier');
    await giftChick('clutch', 'chick', 'ben', 'Hallo', null, 'carrier');
    await sendGold('ben', 10, 'owl', 'Hallo');
    expect(sealed).toEqual(['cover_owl', 'cover_chick', 'cover_chick', 'cover_gold']);
  });
});
