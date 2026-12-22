/**
 * Version 3.3.1: the order of one's own owls (SPEC 8.10) – six orders, the standard keeps every
 * list as it is, a descending order is the exact reverse of its ascending one.
 */
import { describe, expect, it } from 'vitest';
import {
  currentSpeed,
  DEFAULT_OWL_ORDER,
  OWL_ORDERS,
  owlComparator,
  owlOrderOf,
  sortOwls,
  type SortableOwl,
} from '../src/game/owl-order.ts';
import { overviewOrder } from '../src/game/owls.ts';
import { speciesName } from '../src/species.ts';

const tools = {
  compareNames: (a: string, b: string) => a.localeCompare(b, 'de'),
  speciesName: (id: string) => speciesName(id, 'de'),
};

interface TestOwl extends SortableOwl {
  readonly id: string;
}

const owl = (
  id: string,
  species: string,
  sex: 'f' | 'm',
  name: string,
  motivation = 10,
  isChick = false,
): TestOwl => ({ id, name, species, sex, motivation, isChick });

// Waldkauz 6 gold (1.0), Sperbereule 22 (2.0), Riesenkauz and Moosohreule 44 (1.8, 1.76),
// Phönix 150 (4.0).
const owls: readonly TestOwl[] = [
  owl('p', 'phoenix', 'm', 'Fawkes'),
  owl('w1', 'waldkauz', 'm', 'Bruno'),
  owl('s', 'sperbereule', 'f', 'Hedda', 12),
  owl('w2', 'waldkauz', 'f', 'Wanda', 8),
  owl('r', 'riesenkauz', 'f', 'Rita'),
  owl('m', 'moosohreule', 'm', 'Moos'),
  owl('w3', 'waldkauz', 'f', 'Anni'),
  owl('k', 'waldkauz', 'm', 'Küki', 12, true),
];
const ids = (list: readonly TestOwl[]) => list.map((item) => item.id);

describe('order of one’s own owls (v3.3.1, SPEC 8.10)', () => {
  it('has six orders, the standard first; unknown stored values fall back to it', () => {
    expect(OWL_ORDERS).toEqual(['seniority', 'lore', 'lore-desc', 'ladies', 'gentlemen', 'swift']);
    expect(DEFAULT_OWL_ORDER).toBe('seniority');
    expect(owlOrderOf('swift')).toBe('swift');
    expect(owlOrderOf('kaputt')).toBe('seniority');
    expect(owlOrderOf(null)).toBe('seniority');
  });

  it('the standard keeps the given order (each list sorts as before)', () => {
    expect(owlComparator('seniority', tools)).toBeNull();
    expect(ids(sortOwls(owls, 'seniority', tools))).toEqual(ids(owls));
  });

  it('owl lore: species by price (equal prices by name), then females first, then name', () => {
    expect(ids(sortOwls(owls, 'lore', tools))).toEqual([
      'w3', // Waldkauz ♀ Anni
      'w2', // Waldkauz ♀ Wanda
      'w1', // Waldkauz ♂ Bruno
      'k', // Waldkauz ♂ Küki
      's', // Sperbereule
      'm', // Moosohreule (44, before Riesenkauz by name)
      'r', // Riesenkauz (44)
      'p', // Phönix
    ]);
  });

  it('ladies first: females first, then species by price, then name', () => {
    expect(ids(sortOwls(owls, 'ladies', tools))).toEqual([
      'w3',
      'w2',
      's',
      'r',
      'w1',
      'k',
      'm',
      'p',
    ]);
  });

  it('descending orders are the exact reverse (also sex and names)', () => {
    expect(ids(sortOwls(owls, 'lore-desc', tools))).toEqual(
      ids(sortOwls(owls, 'lore', tools)).reverse(),
    );
    expect(ids(sortOwls(owls, 'gentlemen', tools))).toEqual(
      ids(sortOwls(owls, 'ladies', tools)).reverse(),
    );
  });

  it('swiftest wings: speed of the species times today’s motivation, chicks last', () => {
    expect(currentSpeed(owl('x', 'waldkauz', 'f', 'X', 12))).toBeCloseTo(12);
    expect(currentSpeed(owl('x', 'waldkauz', 'f', 'X'))).toBeCloseTo(10);
    expect(currentSpeed({ name: null, species: 'waldkauz', sex: 'f' })).toBeCloseTo(10);
    expect(currentSpeed(owl('x', 'waldkauz', 'f', 'X', 12, true))).toBe(0);
    // Phönix 40, Sperbereule 2.0 × 12 = 24, Riesenkauz 18, Moosohreule 17.6, Waldkäuze 10 (Anni,
    // Bruno by name) and 8, the chick last.
    expect(ids(sortOwls(owls, 'swift', tools))).toEqual([
      'p',
      's',
      'r',
      'm',
      'w3',
      'w1',
      'w2',
      'k',
    ]);
  });

  it('unknown species and names without a name still sort', () => {
    const odd = [
      { id: 'a', name: null, species: 'gibt-es-nicht', sex: 'f' as const },
      { id: 'b', name: 'B', species: 'waldkauz', sex: 'f' as const },
    ];
    expect(sortOwls(odd, 'lore', tools).map((item) => item.id)).toEqual(['a', 'b']);
    expect(sortOwls(odd, 'swift', tools).map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('“My owls” keeps both groups and sorts within each by the chosen order', () => {
    const overview = owls.map((item, index) => ({
      ...item,
      ready: index % 2 === 0,
      ownedSince: '2026-01-01',
      createdAt: index,
      awaySince: index % 2 === 0 ? null : 100 - index,
    }));
    const compare = owlComparator<(typeof overview)[number]>('lore', tools);
    const { ready, busy } = overviewOrder(overview, tools.compareNames, compare);
    expect(ready.map((item) => item.id)).toEqual(['w3', 's', 'r', 'p']);
    expect(busy.map((item) => item.id)).toEqual(['w2', 'w1', 'k', 'm']);
    // The standard: ready by ownership, busy by absence (unchanged).
    const standard = overviewOrder(overview, tools.compareNames);
    expect(standard.ready.map((item) => item.id)).toEqual(['p', 's', 'r', 'w3']);
    expect(standard.busy.map((item) => item.id)).toEqual(['k', 'm', 'w2', 'w1']);
  });
});
