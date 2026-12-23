/**
 * The documentation describes the current state only (PROMPT „Quelle der Wahrheit“, SPEC 0, D-627):
 * no version history in SPEC, help, Explainer Bear or its rule knowledge, one version number
 * everywhere, and every external audit listed in both READMEs. A coarse net – it does not replace
 * reading, but it catches what the external audit of December 2026 found (D-01 to D-25).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { VERSION } from '../src/version.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8');

/** Lines of a text that match a pattern, minus those an allowance explains. */
function offending(text: string, pattern: RegExp, allowed: readonly RegExp[] = []): string[] {
  return text
    .split('\n')
    .filter((line) => pattern.test(line) && !allowed.some((allow) => allow.test(line)))
    .map((line) => line.slice(0, 160));
}

describe('SPEC describes the current state only', () => {
  const spec = read('SPEC.md');

  it('has no version notes, no change appendix and no build plan', () => {
    expect(offending(spec, /\(seit \d|seit \d+\.\d|vorher \d|\(vorher|vor v\d|bis v\d/)).toEqual(
      [],
    );
    expect(spec).not.toMatch(/^## Anhang F/m);
    expect(spec).not.toMatch(/^#+ .*Stufenplan|^- \*\*[P0-9]+ – /m);
    expect(spec).not.toMatch(/vorbereitet, noch nicht freigeschaltet/);
  });

  it('lists tests by theme, not by version', () => {
    expect(offending(spec, /^- (Version \d|Sicherheitsprüfung \d)/)).toEqual([]);
    expect(offending(spec, /, angepasst `|, ergänzt `/)).toEqual([]);
  });

  it('names versions only where old installations need it', () => {
    const allowed = [
      /^> \*\*Stand: Version /, // the head
      /gezählt seit Version 1\.1\.0/, // a text of the admin panel
      /Version \*\*vor 0\.9\*\*|Version vor 0\.9/, // rollback to an installation without Tor
      /Altbestand \(bis 1\.4\.0\)|Version bis 1\.4\.0/, // rollback to an installation with a repository
      /`v1\.0\.0-stufe\.6`/, // SemVer example
    ];
    expect(offending(spec, /[Vv]ersion \d+\.\d/, allowed)).toEqual([]);
  });

  it('carries the version of the code', () => {
    expect(spec).toMatch(
      new RegExp(`^# PostEulen\\.de – Spezifikation v${VERSION.replaceAll('.', '\\.')}$`, 'm'),
    );
    expect(spec).toContain(`**Stand: Version ${VERSION}.**`);
    expect(read('PROMPT.md')).toMatch(
      new RegExp(`^# .*\\(Stand v${VERSION.replaceAll('.', '\\.')}\\)$`, 'm'),
    );
  });

  it('gives no fixed range for the decision log, which keeps growing', () => {
    expect(offending(spec, /D-\d+ bis D-\d+, nur noch gültige/)).toEqual([]);
  });

  it('describes no change history in the PROMPT either', () => {
    expect(offending(read('PROMPT.md'), /\(seit \d|seit \d+\.\d|Anhang F|SPEC 18\b/)).toEqual([]);
  });
});

describe('texts for players carry no version history (D-364)', () => {
  const files = [
    'shared/src/texts/help.ts',
    'shared/src/texts/help-en.ts',
    'shared/src/texts/bots.ts',
    'shared/src/texts/bots-en.ts',
    'shared/src/texts/about.ts',
    'backend/src/bots/prompts.ts',
  ];
  for (const file of files) {
    it(file, () => {
      // Code comments may name versions; the texts themselves may not.
      const texts = read(file)
        .split('\n')
        .filter((line) => !/^\s*(\/\/|\*|\/\*\*)/.test(line))
        .join('\n');
      expect(
        offending(texts, /[Vv]ersion \d+\.\d|seit Version|since version|before version/),
      ).toEqual([]);
    });
  }
});

describe('READMEs and audits', () => {
  const de = read('README.md');
  const en = read('README.en.md');
  const audits = fs.readdirSync(path.join(ROOT, 'audits')).filter((file) => file.endsWith('.pdf'));

  it('name the same version as the code', () => {
    expect(de).toContain(`**Version ${VERSION}**`);
    expect(en).toContain(`**${VERSION}**`);
  });

  it('start with the numbers of this version (npm run readme:stats)', () => {
    for (const text of [de, en]) {
      const head = text.slice(0, text.indexOf('<!-- statistik:end -->'));
      expect(head).toMatch(/^# PostEulen\.de 🦉\n\n<!-- statistik:start /);
      expect(head.match(/<img src="https:\/\/img\.shields\.io\//g)).toHaveLength(6);
      expect(head).toContain(` v${VERSION}: `);
    }
  });

  it('list every external audit in both languages', () => {
    expect(audits.length).toBeGreaterThan(0);
    for (const file of audits) {
      expect(file).toMatch(/^\d{4}-\d{2}-\d{2}_v\d+\.\d+\.\d+_.+\.pdf$/);
      expect(de).toContain(`audits/${file}`);
      expect(en).toContain(`audits/${file}`);
    }
  });
});
