/**
 * Version 3.1.1 (server scripts, SPEC 16.1): the line of the spinner stays narrower than the
 * terminal. A line that wraps cannot be overwritten with \r – every second left a new line.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const LIB = path.resolve(import.meta.dirname, '../../deploy/lib.sh');
const BUILD = 'Baue App, Adminpanel und Kontrollzentrum – auf schwachen Servern bis zu 30 Minuten';

function bash(script: string, env: Record<string, string> = {}, ...args: string[]): string {
  const result = spawnSync(
    'bash',
    ['-c', `source "$1" 2>/dev/null; shift; ${script}`, '_', LIB, ...args],
    {
      encoding: 'utf8',
      env: { PATH: process.env['PATH'] ?? '', ...env },
    },
  );
  expect(result.status).toBe(0);
  return result.stdout;
}

const line = (cols: number, locale = 'C.UTF-8'): string =>
  bash('spin_line "|" "$1" "$2" "$3"', { LC_ALL: locale }, BUILD, '754', String(cols));

describe('spinner line (v3.1.1)', () => {
  it('fits a wide terminal unchanged', () => {
    expect(line(120)).toBe(`  | ${BUILD} … 12:34`);
  });

  for (const cols of [80, 60, 40, 20]) {
    it(`stays narrower than ${cols} columns and keeps the time`, () => {
      for (const locale of ['C.UTF-8', 'C']) {
        const text = line(cols, locale);
        expect([...text].length).toBeLessThan(cols);
        expect(text.startsWith('  | Baue')).toBe(true);
        expect(text.endsWith(' … 12:34')).toBe(true);
        // Cut on whole characters: valid UTF-8, no space before the ellipsis.
        expect(text).not.toContain('�');
        expect(text).not.toMatch(/ {2}…/);
      }
    });
  }

  it('shows only the frame in a tiny terminal', () => {
    expect(line(10)).toBe('|');
  });

  it('reads the width from COLUMNS without a terminal, else 80', () => {
    expect(bash('term_cols </dev/null', { COLUMNS: '57' })).toBe('57');
    expect(bash('term_cols </dev/null')).toBe('80');
  });
});
