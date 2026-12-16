/**
 * Language of the web app (v0.4). German is the default; the flag in the top right corner
 * switches. Before login the choice is remembered on this device (localStorage); after login
 * the language of the account wins and the flag changes it there too.
 *
 * `t` always returns the texts of the current language. The app is re-rendered as a whole
 * when the language changes (App.svelte, `{#key}`), so texts computed once in a component
 * follow as well.
 */
import { de, fill as fillTemplate, type Texts } from '@posteulen/shared/texts/de.ts';
import { en } from '@posteulen/shared/texts/en.ts';
import { formatGold as formatTenths, groupThousands } from '@posteulen/shared/game/gold.ts';
import { DEFAULT_LANGUAGE, isLanguage, localeOf, type Language } from '@posteulen/shared/i18n.ts';
import { speciesName as nameOfSpecies } from '@posteulen/shared/species.ts';

const KEY = 'posteulen.language';

function stored(): Language {
  try {
    const value = localStorage.getItem(KEY);
    return isLanguage(value) ? value : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export const i18n = $state<{ lang: Language }>({ lang: stored() });

/** Switches the view and remembers the choice on this device (no server request here). */
export function setLanguage(language: Language): void {
  i18n.lang = language;
  document.documentElement.lang = language;
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Without storage the choice lasts for this visit only.
  }
}

/** Sets the page language once at start (main.ts; v0.8.3 not on import – the bots control centre
 * uses the map of the app with its own language). */
export function applyLanguage(): void {
  document.documentElement.lang = i18n.lang;
}

/** The texts of the current language (a view on `de` or `en`). */
export const t: Texts = new Proxy({} as Texts, {
  get: (_target, key) => (i18n.lang === 'en' ? en : de)[key as keyof Texts],
});

/**
 * A whole number in the notation of the language, thousands grouped: "12.234.323" or
 * "12,234,323" (SPEC 8.12). Years and codes are not passed through here.
 */
export function formatNumber(value: number): string {
  if (Number.isInteger(value)) return groupThousands(value, i18n.lang === 'en' ? ',' : '.');
  return value.toLocaleString(locale(), { maximumFractionDigits: 2 });
}

/**
 * Fills a text template; numbers are shown in the notation of the language with grouped
 * thousands (v1.3, SPEC 8.12) – except a `year`.
 */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  const shown: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(values)) {
    shown[key] = typeof value === 'number' && key !== 'year' ? formatNumber(value) : value;
  }
  return fillTemplate(template, shown);
}

/** "12,3" or "12.3", depending on the language. */
export function formatGold(tenths: number): string {
  return formatTenths(tenths, i18n.lang === 'en' ? '.' : ',');
}

export function speciesName(id: string): string {
  return nameOfSpecies(id, i18n.lang);
}

/** Locale for dates and numbers. */
export function locale(): string {
  return localeOf(i18n.lang);
}

/** "3,0 Gold" or "3.0 gold". */
export function goldText(tenths: number): string {
  return fill(t.header.goldAmount, { amount: formatGold(tenths) });
}

/**
 * "Gewählt: 52,52° N, 8,61° W" – compass letters instead of a minus sign (v0.6); v3.1.1 with the
 * name of the place when it was chosen through the search (SPEC 12.4).
 */
export function chosenHome(lat: number, lon: number, place: string | null = null): string {
  const r = t.register;
  return fill(place === null ? r.homeChosen : r.homeChosenPlace, {
    place: place ?? '',
    lat: decimal(Math.abs(lat), 2),
    ns: lat < 0 ? r.south : r.north,
    lon: decimal(Math.abs(lon), 2),
    ew: lon < 0 ? r.west : r.east,
  });
}

/** A decimal number with fixed digits in the notation of the language ("52,38" / "52.38"). */
export function decimal(value: number, digits: number): string {
  // Round half up in decimal (28.75 → 28.8), not in binary floating point.
  const scale = 10 ** digits;
  const text = (Math.round(value * scale + 1e-9) / scale).toFixed(digits);
  // v1.3: the whole part with grouped thousands (SPEC 8.12).
  const negative = text.startsWith('-');
  const [whole = '0', part] = (negative ? text.slice(1) : text).split('.');
  const grouped = groupThousands(Number(whole), i18n.lang === 'en' ? ',' : '.');
  const mark = i18n.lang === 'en' ? '.' : ',';
  return `${negative ? '-' : ''}${grouped}${part === undefined ? '' : mark + part}`;
}
