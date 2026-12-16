/**
 * Version 3.1.1: the search for a home by the name of a place (SPEC 12.4) – normalising names,
 * decoding the list, the order of the hits, German and English names; the generated list itself
 * (every place inside the European section and on land); and the 3D camera at 40° with heights
 * drawn 1.5 times (SPEC 8.14).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LIVE_3D, MAP, PLACES } from '../src/constants.ts';
import { viewGeometry } from '../src/live/camera.ts';
import { insideSection, isLand } from '../src/map/landmask.ts';
import { PLACES_DATA } from '../src/map/places-data.ts';
import { decodePlaces, normalizePlaceName, searchPlaces } from '../src/map/places.ts';

const mask = new Uint8Array(
  fs.readFileSync(path.resolve(import.meta.dirname, '../data/landmask.bin')),
);

/** A small list in the format of tools/places/build.ts. */
const SAMPLE = [
  'DE\tBavaria\tBayern\t',
  'IT\tLombardy\tLombardei\t',
  'DE\tLower Saxony\tNiedersachsen\t',
  '',
  // München (size 6), Milan (6, shown as Mailand in German), Neustadt am Rübenberge (2),
  // a small Neustadt (0), and Baia Mare with an old German name "Neustadt" (4).
  [
    (4814).toString(36),
    (1158).toString(36),
    '6',
    'DE',
    '0',
    'Munich',
    'München',
    '',
    'Muenchen',
  ].join('\t'),
  [
    (4546 - 4814).toString(36),
    (919 - 1158).toString(36),
    '6',
    'IT',
    '1',
    'Milan',
    'Mailand',
    '',
    'Milano',
  ].join('\t'),
  [
    (5250 - 4546).toString(36),
    (946 - 919).toString(36),
    '2',
    'DE',
    '2',
    'Neustadt am Rübenberge',
    '',
    '',
    '',
  ].join('\t'),
  [(-10).toString(36), (5).toString(36), '0', 'DE', '', 'Neustadt', '', '', ''].join('\t'),
  [
    (4766 - 5240).toString(36),
    (2357 - 951).toString(36),
    '4',
    'RO',
    '',
    'Baia Mare',
    '',
    '',
    'Neustadt',
  ].join('\t'),
].join('\n');

describe('names of places (v3.1.1)', () => {
  it('compares without case, accents and signs; ae/oe/ue like ä/ö/ü', () => {
    expect(normalizePlaceName('München')).toBe('munchen');
    expect(normalizePlaceName('Muenchen')).toBe('munchen');
    expect(normalizePlaceName('  Neustadt a. d. Weinstraße ')).toBe('neustadt a d weinstrasse');
    expect(normalizePlaceName('Łódź')).toBe('lodz');
    expect(normalizePlaceName('Ærøskøbing')).toBe('aroskobing');
    expect(normalizePlaceName("L'Aquila")).toBe('l aquila');
    expect(normalizePlaceName('Saint-Étienne')).toBe('saint etienne');
  });
});

describe('the search (v3.1.1)', () => {
  const index = decodePlaces(SAMPLE);

  it('decodes steps of coordinates, size classes and regions', () => {
    expect(index.places).toHaveLength(5);
    const [munich, milan, rubenberge] = index.places;
    expect(munich).toMatchObject({ lat: 48.14, lon: 11.58, size: 6, de: 'München', en: 'Munich' });
    expect(munich!.region?.de).toBe('Bayern');
    expect(milan).toMatchObject({ lat: 45.46, lon: 9.19, de: 'Mailand', en: 'Milan' });
    expect(rubenberge).toMatchObject({ lat: 52.5, lon: 9.46 });
    expect(index.places[3]!.region).toBeNull();
  });

  it('shows a place in the language of the page and names the spelling it was found by', () => {
    expect(searchPlaces(index, 'Milano', 'de')[0]).toEqual({
      lat: 45.46,
      lon: 9.19,
      name: 'Mailand',
      alias: 'Milano',
      region: 'Lombardei',
      country: 'IT',
    });
    expect(searchPlaces(index, 'mailand', 'en')[0]).toMatchObject({
      name: 'Milan',
      alias: 'Mailand',
      region: 'Lombardy',
    });
    expect(searchPlaces(index, 'Muenchen', 'de')[0]).toMatchObject({
      name: 'München',
      alias: null,
    });
    expect(searchPlaces(index, 'munchen', 'en')[0]).toMatchObject({
      name: 'Munich',
      alias: 'München',
    });
  });

  it('orders: the same name, then the beginning, then a word – shown names before old ones', () => {
    expect(searchPlaces(index, 'Neustadt', 'de').map((hit) => hit.name)).toEqual([
      'Neustadt',
      'Baia Mare',
      'Neustadt am Rübenberge',
    ]);
    expect(searchPlaces(index, 'Neus', 'de').map((hit) => hit.name)).toEqual([
      'Neustadt am Rübenberge',
      'Neustadt',
      'Baia Mare',
    ]);
    expect(searchPlaces(index, 'Rübenb', 'de').map((hit) => hit.name)).toEqual([
      'Neustadt am Rübenberge',
    ]);
  });

  it('needs two letters and shows at most a handful of places', () => {
    expect(searchPlaces(index, 'M', 'de')).toEqual([]);
    expect(searchPlaces(index, ' – ', 'de')).toEqual([]);
    expect(searchPlaces(index, 'xy', 'de')).toEqual([]);
    expect(searchPlaces(index, 'ne', 'de', 2)).toHaveLength(2);
    expect(PLACES.RESULTS).toBe(8);
  });
});

describe('the list of places from GeoNames (v3.1.1)', () => {
  const index = decodePlaces(PLACES_DATA);

  it('has every place inside the European section and on land, on the 0.01° grid', () => {
    expect(index.places.length).toBeGreaterThan(50_000);
    for (const place of index.places) {
      expect(insideSection(place.lat, place.lon)).toBe(true);
      expect(isLand(mask, place.lat, place.lon)).toBe(true);
      expect(Math.round(place.lat * 100)).toBeCloseTo(place.lat * 100, 6);
      expect(place.size).toBeGreaterThanOrEqual(0);
      expect(place.size).toBeLessThanOrEqual(9);
    }
    expect(MAP.WEST_LON).toBeLessThan(MAP.EAST_LON);
  });

  it('finds big towns and villages in German and English', () => {
    expect(searchPlaces(index, 'München', 'de')[0]).toMatchObject({
      name: 'München',
      region: 'Bayern',
      country: 'DE',
    });
    expect(searchPlaces(index, 'Milano', 'de')[0]).toMatchObject({
      name: 'Mailand',
      country: 'IT',
    });
    expect(searchPlaces(index, 'Köln', 'en')[0]).toMatchObject({ name: 'Cologne', alias: 'Köln' });
    expect(searchPlaces(index, 'Garmisch', 'de')[0]?.name).toBe('Garmisch-Partenkirchen');
    expect(searchPlaces(index, 'Bamberg', 'de')[0]).toMatchObject({ lat: 49.9, lon: 10.9 });
  });
});

describe('the 3D camera (v3.1.1)', () => {
  it('looks 40° from the vertical from about 7 km on a phone; heights drawn 1.5 times', () => {
    expect(LIVE_3D.CAMERA_TILT_DEG).toBe(40);
    expect(LIVE_3D.EXAGGERATION).toBe(1.5);
    const view = viewGeometry(390, 844);
    const eye = view.distance * Math.cos(view.rayTilt) + LIVE_3D.OWL_CLEARANCE_M;
    expect(eye).toBeGreaterThan(6500);
    expect(eye).toBeLessThan(7200);
    expect(view.radius).toBeLessThanOrEqual(LIVE_3D.VIEW_RADIUS_MAX_M);
  });
});
