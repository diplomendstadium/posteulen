/**
 * Version 2.0.0: the rules of the owl bazaar (SPEC 9.13) and the overlay pictures without a
 * small variant (SPEC 9.2.6).
 */
import { describe, expect, it } from 'vitest';
import { BAZAAR, TIME } from '../src/constants.ts';
import {
  aboutHour,
  fitsWish,
  offerDaysLeft,
  offerLeft,
  offerOrder,
  revealShare,
  revealTime,
  segmentsFrom,
  tradeable,
  validWish,
  type TradeFacts,
} from '../src/game/bazaar.ts';
import type { Segment } from '../src/game/flight.ts';
import { OVERLAY_ONLY_KINDS, OWL_IMAGE_KINDS } from '../src/species.ts';
import { de } from '../src/texts/de.ts';
import { en } from '../src/texts/en.ts';

const NOW = Date.UTC(2026, 11, 7, 9);

describe('wishes', () => {
  it('need a species or a sex, never the phoenix or an unknown species', () => {
    expect(validWish({ species: null, sex: null, age: null })).toBe(false);
    expect(validWish({ species: null, sex: 'f', age: null })).toBe(true);
    expect(validWish({ species: 'waldkauz', sex: null, age: null })).toBe(true);
    expect(validWish({ species: 'phoenix', sex: 'm', age: null })).toBe(false);
    expect(validWish({ species: 'drache', sex: null, age: null })).toBe(false);
    // v3.3.5: any chick is a wish, any grown-up owl is not.
    expect(validWish({ species: null, sex: null, age: 'chick' })).toBe(true);
    expect(validWish({ species: null, sex: null, age: 'adult' })).toBe(false);
  });

  it('an open species or sex fits every owl', () => {
    const owl = { species: 'waldkauz', sex: 'f', isChick: false } as const;
    expect(fitsWish({ species: null, sex: 'f', age: null }, owl)).toBe(true);
    expect(fitsWish({ species: 'waldkauz', sex: null, age: null }, owl)).toBe(true);
    expect(fitsWish({ species: 'waldkauz', sex: 'm', age: null }, owl)).toBe(false);
    expect(fitsWish({ species: 'bartkauz', sex: 'f', age: null }, owl)).toBe(false);
  });

  it('v3.3.4: may name the age – grown up, a chick or either', () => {
    const chick = { species: 'waldkauz', sex: 'f', isChick: true } as const;
    const adult = { ...chick, isChick: false };
    const wish = (age: 'adult' | 'chick' | null) => ({ species: null, sex: 'f', age }) as const;
    expect([wish('chick'), wish('adult'), wish(null)].map((w) => fitsWish(w, chick))).toEqual([
      true,
      false,
      true,
    ]);
    expect([wish('chick'), wish('adult'), wish(null)].map((w) => fitsWish(w, adult))).toEqual([
      false,
      true,
      true,
    ]);
  });
});

describe('which owls can be swapped', () => {
  const home: TradeFacts = {
    kind: 'own',
    state: 'home',
    isChick: false,
    clutchOpen: false,
    species: 'waldkauz',
    named: true,
    returnsAt: null,
  };

  it('named own owls at home – or back within 48 hours', () => {
    expect(tradeable(home, NOW)).toBe(true);
    expect(tradeable({ ...home, named: false }, NOW)).toBe(false);
    expect(tradeable({ ...home, species: 'phoenix' }, NOW)).toBe(false);
    expect(tradeable({ ...home, kind: 'loan' }, NOW)).toBe(false);
    for (const state of ['sick', 'brooding', 'menagerie', 'vacation', 'gift_flight'] as const)
      expect(tradeable({ ...home, state }, NOW)).toBe(false);
    const away = { ...home, state: 'flying' as const };
    expect(tradeable({ ...away, returnsAt: NOW + 47 * TIME.HOUR }, NOW)).toBe(true);
    expect(tradeable({ ...away, returnsAt: NOW + BAZAAR.AWAY_MAX_HOURS * TIME.HOUR }, NOW)).toBe(
      false,
    );
    // Already swapped away (it does not come home to its owner).
    expect(tradeable({ ...away, returnsAt: null }, NOW)).toBe(false);
  });

  it('v3.3.4: a named chick at home, once its clutch has none left to give away', () => {
    const chick = { ...home, isChick: true };
    expect(tradeable(chick, NOW)).toBe(true);
    expect(tradeable({ ...chick, clutchOpen: true }, NOW)).toBe(false);
    expect(tradeable({ ...chick, named: false }, NOW)).toBe(false);
    expect(tradeable({ ...chick, state: 'flying', returnsAt: NOW + 1 }, NOW)).toBe(false);
  });
});

describe('the choice of offers', () => {
  it('those the visitor can take up first, each group in random order', () => {
    const offers = [1, 2, 3, 4, 5, 6];
    let seed = 0.37;
    const random = () => (seed = (seed * 9301 + 0.49297) % 1);
    const order = offerOrder(offers, (n) => n % 2 === 0, random);
    expect(order.slice(0, 3).sort()).toEqual([2, 4, 6]);
    expect(order.slice(3).sort()).toEqual([1, 3, 5]);
    expect(order).toHaveLength(6);
  });
});

describe('the hidden start of the flight to the new holder', () => {
  const a = { lat: 52.5, lon: 13.4 };
  const b = { lat: 52.5, lon: 14.4 };
  const c = { lat: 52.5, lon: 15.4 };
  const segments: Segment[] = [
    { kind: 'fly', t0: 0, t1: 1000, from: a, to: b, e0: 100, e1: 90 },
    { kind: 'sleep', t0: 1000, t1: 5000, at: b, e0: 90, e1: 100 },
    { kind: 'fly', t0: 5000, t1: 6000, from: b, to: c, e0: 100, e1: 90 },
  ];

  it('5–25 % of the way, sleeps do not count', () => {
    expect(revealShare(() => 0)).toBeCloseTo(BAZAAR.REVEAL_MIN_SHARE);
    expect(revealShare(() => 0.999_999)).toBeCloseTo(BAZAAR.REVEAL_MAX_SHARE);
    expect(revealTime(segments, 0.25)).toBeCloseTo(500, 0);
    expect(revealTime(segments, 0.75)).toBeCloseTo(5500, 0);
    expect(revealTime([], 0.1)).toBe(0);
  });

  it('the plan from that moment on starts where the owl is then', () => {
    const cut = segmentsFrom(segments, 500);
    expect(cut).toHaveLength(3);
    expect(cut[0]).toMatchObject({ kind: 'fly', t0: 500, to: b });
    const from = (cut[0] as Extract<Segment, { kind: 'fly' }>).from;
    expect(from.lon).toBeCloseTo(13.9, 1);
    expect(segmentsFrom(segments, 3000)[0]).toMatchObject({ kind: 'sleep', t0: 3000 });
    expect(segmentsFrom(segments, 7000)).toEqual([]);
  });

  it('times for the new holder only to the full hour', () => {
    expect(aboutHour(Date.UTC(2026, 0, 1, 10, 29))).toBe(Date.UTC(2026, 0, 1, 10));
    expect(aboutHour(Date.UTC(2026, 0, 1, 10, 31))).toBe(Date.UTC(2026, 0, 1, 11));
  });
});

describe('the validity of an offer', () => {
  it('a bar running backwards over two weeks and the days left', () => {
    const end = NOW + BAZAAR.OFFER_DAYS * TIME.DAY;
    expect(offerLeft(end, NOW)).toBe(1);
    expect(offerLeft(end, NOW + 7 * TIME.DAY)).toBeCloseTo(0.5);
    expect(offerLeft(end, end + 1)).toBe(0);
    expect(offerDaysLeft(end, NOW)).toBe(14);
    expect(offerDaysLeft(end, end - TIME.HOUR)).toBe(1);
    expect(offerDaysLeft(end, end)).toBe(0);
  });
});

describe('overlay pictures (v2.0.0)', () => {
  it('are real kinds, and never a standard picture of an owl card', () => {
    const kinds = OWL_IMAGE_KINDS.map((entry) => entry.kind);
    for (const kind of OVERLAY_ONLY_KINDS) expect(kinds).toContain(kind);
    for (const card of ['normal', 'night', 'flyingDay', 'sleepDay', 'chick', 'bored', 'sick'])
      expect(OVERLAY_ONLY_KINDS).not.toContain(card);
  });
});

describe('texts of the bazaar', () => {
  it('exist in German and English with the same placeholders', () => {
    const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [key, text] of Object.entries(de.bazaar))
      expect(placeholders(en.bazaar[key as keyof typeof en.bazaar]), key).toEqual(
        placeholders(text),
      );
    for (const key of [
      'bazaar_trade',
      'bazaar_offer_expired',
      'bazaar_offer_removed',
      'bazaar_offers_closed',
      'bazaar_offers_closed_one',
    ]) {
      expect((de.system as Record<string, string>)[key], key).toBeTruthy();
      expect((en.system as Record<string, string>)[key], key).toBeTruthy();
    }
  });
});
