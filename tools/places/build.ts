/**
 * Erzeugt shared/src/map/places-data.ts (v3.1.1, SPEC 12.4): die Ortsliste für die Suche nach
 * dem Wohnort – alle Orte ab 1.000 Einwohnern im Westeuropa-Ausschnitt aus GeoNames (CC BY 4.0,
 * https://www.geonames.org), mit deutschen und englischen Namen. Läuft nur auf dem
 * Entwicklungsrechner:
 *   node tools/places/build.ts            baut aus dem Zwischenspeicher (lädt Fehlendes nach)
 *   node tools/places/build.ts --update   lädt alle Quellen neu und schreibt ihre Prüfsummen
 * danach: npx prettier --write shared/src/map/places-data.ts
 *
 * Quellen (Zwischenspeicher tools/places/.cache/, nicht im Repository): cities1000.zip,
 * admin1CodesASCII.txt, countryInfo.txt und je Land alternatenames/<Land>.zip. GeoNames ändert
 * sich täglich; tools/places/sources.json hält Datum und SHA-256 des verwendeten Stands fest.
 *
 * Je Ort: Lage auf 0,01° gerundet (wie der Pin, SPEC 7.3) und auf Land (liegt der Punkt im
 * Wasser, rückt er zur nächsten Landzelle bis etwa 5 km, sonst entfällt der Ort), Land, Region
 * und die Namen: der Name in GeoNames, der deutsche und der englische (bevorzugte Namen; bei
 * Städten ab 100.000 Einwohnern auch andere, etwa „Mailand“), dazu für die Suche die Namen in
 * den Sprachen des Landes. Historische und umgangssprachliche Namen entfallen. Sortiert nach
 * Lage (Koordinaten als Schritte zum vorigen Ort), mit einer Größenklasse für die Reihenfolge der
 * Treffer.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readZip } from '../../backend/src/central/zip.ts';
import { MAP } from '../../shared/src/constants.ts';
import { isLand } from '../../shared/src/map/landmask.ts';
import { normalizePlaceName } from '../../shared/src/map/places.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const CACHE = path.join(import.meta.dirname, '.cache');
const SOURCES = path.join(import.meta.dirname, 'sources.json');
const OUT = path.join(ROOT, 'shared/src/map/places-data.ts');
const BASE = 'https://download.geonames.org/export/dump';
const update = process.argv.includes('--update');

/** Not a place to live in: historical, abandoned, destroyed, former capital. */
const SKIP_CODES = new Set(['PPLH', 'PPLQ', 'PPLW', 'PPLCH']);
/** From this population, a name that is not marked as preferred may still be shown. */
const ANY_NAME_FROM = 100_000;
const MAX_SHIFT_CELLS = 5;
/** Words in front of German region names that only say what kind of region it is. */
const REGION_WORDS =
  /^(Freie und Hansestadt|Freie Hansestadt|Freistaat|Autonome Gemeinschaft|Autonome Region|Bundesland|Landes|Land|Region|Provinz|Stadt|Kanton|Departement|Woiwodschaft|Grafschaft|Bezirk|Kreis|Gespanschaft|Gouvernement|Oblast)\s+/;

interface Sources {
  date: string;
  files: Record<string, string>;
}
const recorded: Sources | null = fs.existsSync(SOURCES)
  ? (JSON.parse(fs.readFileSync(SOURCES, 'utf8')) as Sources)
  : null;
const used: Sources = { date: new Date().toISOString().slice(0, 10), files: {} };

async function source(name: string): Promise<Buffer> {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, name.replace('alternatenames/', 'alt-'));
  if (update || !fs.existsSync(file)) {
    const response = await fetch(`${BASE}/${name}`);
    if (!response.ok) throw new Error(`Download fehlgeschlagen: ${name}`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  const data = fs.readFileSync(file);
  const digest = crypto.createHash('sha256').update(data).digest('hex');
  const expected = recorded?.files[name];
  if (!update && expected !== undefined && expected !== digest)
    throw new Error(`${name}: anderer Stand als in sources.json – mit --update neu laden`);
  used.files[name] = digest;
  return data;
}

function unzipped(data: Buffer, name: string): string {
  const file = readZip(data, { maxEntries: 4, maxTotalBytes: 2 ** 31 - 1 }).get(name);
  if (!file) throw new Error(`${name} fehlt im Archiv`);
  return file.toString('utf8');
}

const rows = (text: string): string[][] =>
  text
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => line.split('\t'));

/** Latin script only (names for the search and the list). */
const latin = (text: string): boolean => /^[\p{Script=Latin}\p{M}\d .,'’()/-]+$/u.test(text);

interface Feature {
  id: string;
  name: string;
  country: string;
  population: number;
}

interface Names {
  preferred: Map<string, string>;
  other: Map<string, string>;
  search: Set<string>;
}

// --- Places -----------------------------------------------------------------------------------

const mask = new Uint8Array(fs.readFileSync(path.join(ROOT, 'shared/data/landmask.bin')));

/** The rounded place, moved onto land if it lies in the water (nearest land cell). */
function onLand(lat: number, lon: number): { lat: number; lon: number } | null {
  const la = Math.round(lat * 100);
  const lo = Math.round(lon * 100);
  let best: { lat: number; lon: number; d: number } | null = null;
  for (let dy = -MAX_SHIFT_CELLS; dy <= MAX_SHIFT_CELLS; dy++) {
    for (let dx = -MAX_SHIFT_CELLS; dx <= MAX_SHIFT_CELLS; dx++) {
      const d = dy * dy + dx * dx;
      if (d > MAX_SHIFT_CELLS ** 2 || (best && d >= best.d)) continue;
      const p = { lat: (la + dy) / 100, lon: (lo + dx) / 100 };
      if (isLand(mask, p.lat, p.lon)) best = { ...p, d };
    }
  }
  return best && { lat: best.lat, lon: best.lon };
}

const cities = rows(unzipped(await source('cities1000.zip'), 'cities1000.txt'));
const places: (Feature & { lat: number; lon: number; region: string; ascii: string })[] = [];
let moved = 0;
let dropped = 0;
for (const f of cities) {
  const lat = Number(f[4]);
  const lon = Number(f[5]);
  if (lat < MAP.SOUTH_LAT || lat > MAP.NORTH_LAT || lon < MAP.WEST_LON || lon > MAP.EAST_LON)
    continue;
  if (SKIP_CODES.has(f[7] ?? '')) continue;
  const at = onLand(lat, lon);
  if (!at) {
    dropped++;
    continue;
  }
  if (at.lat !== Math.round(lat * 100) / 100 || at.lon !== Math.round(lon * 100) / 100) moved++;
  places.push({
    id: f[0]!,
    name: f[1]!,
    ascii: f[2]!,
    country: f[8]!,
    region: f[10] ? `${f[8]}.${f[10]}` : '',
    population: Number(f[14] || 0),
    ...at,
  });
}
// Spatially (by 1° cells, then latitude and longitude), so the coordinates shrink to small steps.
const cell = (p: { lat: number; lon: number }): number =>
  Math.floor(p.lat) * 1000 + Math.floor(p.lon);
places.sort(
  (a, b) => cell(a) - cell(b) || a.lat - b.lat || a.lon - b.lon || a.name.localeCompare(b.name),
);

// --- Regions and languages --------------------------------------------------------------------

const countries = [...new Set(places.map((p) => p.country))].sort();
const regionRows = new Map(
  rows((await source('admin1CodesASCII.txt')).toString('utf8')).map((r) => [r[0]!, r]),
);
const usedRegions = [...new Set(places.map((p) => p.region).filter((r) => regionRows.has(r)))];
const regions: Feature[] = usedRegions.map((code) => {
  const r = regionRows.get(code)!;
  return { id: r[3]!, name: r[1]!, country: code.slice(0, 2), population: 0 };
});
const languages = new Map(
  rows((await source('countryInfo.txt')).toString('utf8')).map((r) => [
    r[0]!,
    new Set((r[15] ?? '').split(',').map((code) => code.split('-')[0]!)),
  ]),
);

// --- Alternate names (only for the features above) --------------------------------------------

const names = new Map<string, Names>();
for (const feature of [...places, ...regions]) {
  names.set(feature.id, { preferred: new Map(), other: new Map(), search: new Set() });
}
for (const country of countries) {
  const text = unzipped(await source(`alternatenames/${country}.zip`), `${country}.txt`);
  const local = languages.get(country) ?? new Set<string>();
  for (const line of text.split('\n')) {
    const r = line.split('\t');
    const entry = names.get(r[1] ?? '');
    if (!entry) continue;
    const [, , language = '', name = '', preferred, , colloquial, historic] = r;
    if (colloquial === '1' || historic === '1' || !latin(name) || name.length > 60) continue;
    if (language === 'de' || language === 'en') {
      if (preferred === '1' && !entry.preferred.has(language)) entry.preferred.set(language, name);
      if (!entry.other.has(language)) entry.other.set(language, name);
      entry.search.add(name);
    } else if (local.has(language)) entry.search.add(name);
  }
}

/** The name shown in a language: preferred, for big places also another, else the GeoNames name. */
function shown(feature: Feature, language: 'de' | 'en', big = false): string {
  const entry = names.get(feature.id)!;
  const name =
    entry.preferred.get(language) ??
    (big || feature.population >= ANY_NAME_FROM ? entry.other.get(language) : undefined);
  // Same letters as the GeoNames name (e.g. "Wroclaw" for "Wrocław"): keep the accents.
  return !name || normalizePlaceName(name) === normalizePlaceName(feature.name)
    ? feature.name
    : name;
}

// --- Output -----------------------------------------------------------------------------------

const clean = (text: string): string => text.replace(/[\t\n|]/g, ' ').trim();
const regionIndex = new Map(usedRegions.map((code, i) => [code, i]));
/** Size class of a place: 0 from 1,000 inhabitants, one more for every factor of √10. */
const tier = (population: number): number =>
  Math.max(0, Math.min(9, Math.floor(2 * Math.log10(Math.max(1, population))) - 6));
const lines: string[] = [];
for (const region of regions) {
  // German without the kind of region ("Woiwodschaft Niederschlesien" → "Niederschlesien");
  // English: the GeoNames name of the region is English already.
  const de = shown(region, 'de', true).replace(REGION_WORDS, '');
  const en = region.name;
  lines.push(
    [
      region.country,
      clean(region.name),
      de === region.name ? '' : clean(de),
      en === region.name ? '' : clean(en),
    ].join('\t'),
  );
}
lines.push('');
let lastLat = 0;
let lastLon = 0;
for (const place of places) {
  const de = shown(place, 'de');
  const en = shown(place, 'en');
  const keys = new Set([
    normalizePlaceName(place.name),
    normalizePlaceName(de),
    normalizePlaceName(en),
  ]);
  const extra: string[] = [];
  for (const name of [place.ascii, ...names.get(place.id)!.search]) {
    const key = normalizePlaceName(name);
    if (key === '' || keys.has(key)) continue;
    keys.add(key);
    extra.push(clean(name));
  }
  const lat = Math.round(place.lat * 100);
  const lon = Math.round(place.lon * 100);
  lines.push(
    [
      (lat - lastLat).toString(36),
      (lon - lastLon).toString(36),
      tier(place.population),
      place.country,
      regionIndex.get(place.region) ?? '',
      clean(place.name),
      de === place.name ? '' : clean(de),
      en === place.name ? '' : clean(en),
      extra.join('|'),
    ].join('\t'),
  );
  lastLat = lat;
  lastLon = lon;
}

const data = lines.join('\n');
fs.writeFileSync(
  OUT,
  `/**
 * Generated by tools/places/build.ts – do not edit. Places with at least 1,000 inhabitants in the
 * European section from GeoNames (CC BY 4.0, https://www.geonames.org; data of ${used.date}),
 * for the search of a home (SPEC 12.4). Format: see decodePlaces in places.ts.
 */
export const PLACES_DATA = ${JSON.stringify(data)};
`,
);
if (update || !recorded) fs.writeFileSync(SOURCES, `${JSON.stringify(used, null, 2)}\n`);
console.log(
  `${places.length} Orte (${moved} ans Ufer gerückt, ${dropped} ohne Land in der Nähe entfallen), ` +
    `${regions.length} Regionen, ${countries.length} Länder; ${(data.length / 1024).toFixed(0)} KiB`,
);
