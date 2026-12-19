/**
 * v3.2.0 (audit S-03): a letter without encryption is shown only in a chat with a bot – never
 * from someone whose keys are bound in the contact vault. Such a letter counts as unreadable and
 * is reported to the admin.
 */
import { describe, expect, it } from 'vitest';
import { plaintextAccepted, reportableFailures } from '../src/lib/letter-reports.ts';
import { UNREADABLE_REASONS } from '@posteulen/shared/schemas/letters.ts';

describe('plain letters (SPEC 5.7, 5.8)', () => {
  it('only from a side without binding in the vault (a bot)', () => {
    expect(plaintextAccepted(false)).toBe(true);
    expect(plaintextAccepted(true)).toBe(false);
  });

  it('a refused plain letter is reported like other unreadable letters', () => {
    expect(UNREADABLE_REASONS).toContain('unsealed');
    const reasons = reportableFailures({
      keysPending: false,
      letters: [
        {
          id: 'a',
          role: 'recipient',
          status: 'delivered',
          read: false,
          text: null,
          failure: 'unsealed',
        },
      ],
    });
    expect([...reasons]).toEqual([['unsealed', ['a']]]);
  });
});
