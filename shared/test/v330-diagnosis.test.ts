/** v3.3.0: the closed field list of the error report (SPEC 8.4.2). */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  CAUSES,
  DiagnosisData,
  FAILURE_CODES,
  SECTIONS,
  causeOf,
  diagnosisHints,
  diagnosisLines,
  failureCode,
  stepOf,
  toMinute,
} from '../src/diagnosis.ts';
import { sampleReport } from './diagnosis-fixture.ts';

const ok = (data: unknown) => v.safeParse(DiagnosisData, data).success;

describe('the closed list of fields', () => {
  it('takes a complete report and refuses any field more, at every level', () => {
    const report = sampleReport();
    expect(ok(report)).toBe(true);
    expect(ok({ ...report, extra: 1 })).toBe(false);
    for (const section of SECTIONS) {
      const group = report[section] as Record<string, unknown>;
      expect(ok({ ...report, [section]: { ...group, extra: 'x' } }), section).toBe(false);
      // Every field is required: a missing one is refused, too.
      const rest = Object.fromEntries(Object.entries(group).slice(1));
      expect(ok({ ...report, [section]: rest }), section).toBe(false);
    }
  });

  it('only fixed words, versions, small numbers and minutes', () => {
    const report = sampleReport();
    const bad = [
      { ...report, error: { ...report.error, code: 'Error: at openLetter (letter.ts:12)' } },
      { ...report, device: { ...report.device, browser: 'Mozilla/5.0' } },
      { ...report, device: { ...report.device, systemVersion: 10.15 } },
      { ...report, device: { ...report.device, browserVersion: 4096 } },
      { ...report, versions: { ...report.versions, app: '3.3.0-beta+abc' } },
      { ...report, error: { ...report.error, at: report.error.at + 1 } },
      { ...report, letter: { ...report.letter, read: 'yes' } },
      { ...report, protocol: { ...report.protocol, letterFormat: 0 } },
    ];
    for (const data of bad) expect(ok(data)).toBe(false);
  });

  it('error reasons map to codes, steps and causes; anything else is unknown', () => {
    expect(failureCode('signature')).toBe('signature');
    expect(failureCode('TypeError: secret')).toBe('unknown');
    expect(failureCode(undefined)).toBe('unknown');
    for (const code of FAILURE_CODES) {
      expect(CAUSES).toContain(causeOf(code, true));
      expect(stepOf(code)).toBeTypeOf('string');
    }
    expect(causeOf('decrypt', false)).toBe('missing_local_data');
    expect(causeOf('no_keys', true)).toBe('missing_keys');
    expect(causeOf('keys_pending', true)).toBe('incomplete_sync');
    expect(causeOf('not_for_me', true)).toBe('mapping');
    expect(causeOf('too_long', true)).toBe('length');
    expect(causeOf('unsealed', true)).toBe('unexpected_plaintext');
    expect(toMinute(125_999)).toBe(120_000);
  });

  it('lists every field once, section by section, times as UTC minutes', () => {
    const report = sampleReport();
    const lines = diagnosisLines(report);
    const fields = SECTIONS.reduce(
      (n, section) => n + Object.keys(report[section] as object).length,
      0,
    );
    expect(lines).toHaveLength(fields);
    expect(lines.find((l) => l.section === 'error' && l.field === 'at')?.value).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/,
    );
    expect(lines.find((l) => l.field === 'systemVersion')?.value).toBe('unknown');
    expect(lines.find((l) => l.field === 'vaultSynced')?.value).toBe('yes');
  });
});

describe('hints for the admin', () => {
  it('compare the two sides and never claim more than they know', () => {
    const backend = sampleReport().versions.app;
    const recipient = sampleReport('recipient');
    expect(diagnosisHints([{ data: recipient, backend }])).toEqual(
      expect.arrayContaining(['cause_signature', 'only_recipient']),
    );
    const decrypt = (role: 'sender' | 'recipient') => {
      const data = sampleReport(role);
      return {
        data: {
          ...data,
          error: { ...data.error, code: 'decrypt' as const, cause: 'decryption' as const },
          retry: { ...data.retry, result: 'decrypt' as const, cause: 'decryption' as const },
          versions: { ...data.versions, app: role === 'sender' ? '3.0.0' : data.versions.app },
        },
        backend,
      };
    };
    const pair = diagnosisHints([decrypt('sender'), decrypt('recipient')]);
    expect(pair).toEqual(
      expect.arrayContaining(['both_decrypt', 'versions_differ', 'outdated_app']),
    );
    const again = sampleReport();
    expect(
      diagnosisHints([
        {
          data: { ...again, retry: { ...again.retry, result: 'readable', cause: 'none' } },
          backend,
        },
      ]),
    ).toContain('readable_again');
  });
});
