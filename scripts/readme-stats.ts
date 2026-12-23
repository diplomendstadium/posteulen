/**
 * `npm run readme:stats`: the colourful numbers at the top of both READMEs (SPEC 16.4) – lines of
 * code, size of the repository, first release, number of releases, average time between two
 * releases and the age of the newest one. Run once for every version, right before its last
 * commit; the numbers come from Git (tracked files and release tags). The badges are drawn by
 * shields.io, which also counts the age on by itself; GitHub fetches them through its own proxy.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { VERSION } from '@posteulen/shared/version.ts';

const START = '<!-- statistik:start (npm run readme:stats) -->';
const END = '<!-- statistik:end -->';
const HOUR = 3_600_000;

const git = (...args: string[]): string =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 });

/** Code people wrote: program, tests, scripts, styles, database – no data, documents, lockfile. */
const CODE = /\.(ts|js|svelte|css|sql|sh|html|service|timer|path|conf)$/;
const GENERATED = /-data\.ts$/;

const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
  .split('\0')
  .filter((file) => file !== '' && fs.existsSync(file));
let lines = 0;
let bytes = 0;
for (const file of files) {
  bytes += fs.statSync(file).size;
  const script = file.startsWith('deploy/posteulen-');
  if ((CODE.test(file) || script) && !GENERATED.test(file))
    lines += fs.readFileSync(file, 'utf8').split('\n').length - 1;
}

/** Released versions only – not the stages of the first build. */
const releases = git('tag', '--format=%(refname:short) %(creatordate:unix)')
  .split('\n')
  .flatMap((line) => {
    const match = /^v(\d+\.\d+\.\d+) (\d+)$/.exec(line);
    return match ? [{ version: match[1] ?? '', at: Number(match[2]) * 1000 }] : [];
  });
// The version being prepared has no tag yet: it counts from now on.
if (!releases.some((release) => release.version === VERSION))
  releases.push({ version: VERSION, at: Date.now() });
releases.sort((a, b) => a.at - b.at);
const [first, newest] = ends(releases);
const between = (newest.at - first.at) / (releases.length - 1);

function ends<T>(list: readonly T[]): [T, T] {
  const [head, tail] = [list[0], list.at(-1)];
  if (head === undefined || tail === undefined || list.length < 2) throw new Error('no releases');
  return [head, tail];
}

interface Badge {
  readonly label: string;
  readonly value: string;
  readonly color: string;
  /** The value counts on by itself: a badge that shows how long ago this was. */
  readonly since?: number;
}

const escape = (text: string): string =>
  encodeURIComponent(text.replaceAll('-', '--').replaceAll('_', '__'));

function image({ label, value, color, since }: Badge): string {
  const style = 'style=for-the-badge';
  const url =
    since === undefined
      ? `https://img.shields.io/badge/${escape(label)}-${escape(value)}-${color}?${style}`
      : `https://img.shields.io/date/${Math.floor(since / 1000)}?${style}&label=${encodeURIComponent(label)}&color=${color}`;
  return `  <img src="${url.replaceAll('&', '&amp;')}" alt="${label}: ${value}">`;
}

function badges(lang: 'de' | 'en'): Badge[] {
  const de = lang === 'de';
  const locale = de ? 'de-DE' : 'en-GB';
  const number = (value: number, digits = 0): string =>
    value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const date = (at: number): string =>
    new Date(at).toLocaleDateString(locale, {
      day: de ? '2-digit' : 'numeric',
      month: de ? '2-digit' : 'short',
      year: 'numeric',
      timeZone: 'Europe/Berlin',
    });
  const size = bytes >= 1e9 ? `${number(bytes / 1e9, 1)} GB` : `${number(bytes / 1e6)} MB`;
  const pause =
    between < 48 * HOUR
      ? `${number(between / HOUR)} ${de ? 'Stunden' : 'hours'}`
      : `${number(between / (24 * HOUR), 1)} ${de ? 'Tage' : 'days'}`;
  return [
    { label: de ? 'Zeilen Code' : 'lines of code', value: number(lines), color: '2e7d32' },
    { label: de ? 'Größe des Repos' : 'repo size', value: size, color: '1565c0' },
    { label: de ? 'erster Release' : 'first release', value: date(first.at), color: '6a1b9a' },
    { label: de ? 'Releases' : 'releases', value: number(releases.length), color: 'c62828' },
    { label: de ? 'Ø zwischen Releases' : 'avg between releases', value: pause, color: 'ef6c00' },
    {
      label: de ? `neuester Release v${newest.version}` : `newest release v${newest.version}`,
      value: date(newest.at),
      color: '00838f',
      since: newest.at,
    },
  ];
}

for (const [file, lang] of [
  ['README.md', 'de'],
  ['README.en.md', 'en'],
] as const) {
  const text = fs.readFileSync(file, 'utf8');
  const from = text.indexOf(START);
  const to = text.indexOf(END);
  if (from < 0 || to < from) throw new Error(`${file}: markers missing`);
  const list = badges(lang);
  const block = `${START}\n<p align="center">\n${list.map(image).join('\n')}\n</p>\n`;
  fs.writeFileSync(file, text.slice(0, from) + block + text.slice(to));
  console.warn(`${file}: ${list.map((badge) => `${badge.label} ${badge.value}`).join(' · ')}`);
}
