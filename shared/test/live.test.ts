/**
 * Version 3.0.0: the live view (SPEC 8.14) – grid of the mosaic, local coverage, when the view
 * may run, smooth motion, the pieces of the mosaic, waiting after failures and the consent.
 */
import { describe, expect, it } from 'vitest';
import { LIVE, TIME } from '../src/constants.ts';
import type { Segment } from '../src/game/flight.ts';
import { distanceKm } from '../src/game/geo.ts';
import { isDay } from '../src/game/sun.ts';
import { planTrip } from '../src/game/vacation.ts';
import { COVERAGE_GRID, decodeCoverage, isCovered } from '../src/live/coverage.ts';
import { COVERAGE_RUNS } from '../src/live/coverage-data.ts';
import { toGrid } from '../src/live/laea.ts';
import {
  backoffMs,
  compassPoint,
  consentExpiry,
  consentValid,
  liveStatus,
  motionAt,
  needsNext,
  nextFetchAt,
  northInGrid,
  planTile,
  roomAhead,
  smoothAngle,
  tilePixel,
  tileUrl,
  trackAt,
  viewRadius,
  type LiveTrack,
} from '../src/live/live.ts';

const HAMBURG = { lat: 53.55, lon: 10.0 };
const BERLIN = { lat: 52.52, lon: 13.4 };
/** Midsummer noon (UTC) – daylight all over Europe. */
const NOON = Date.UTC(2026, 5, 21, 12, 0);

function encode(rows: number[][]): string {
  const bytes: number[] = [];
  for (const runs of rows) {
    for (const run of runs) {
      let v = run;
      while (v >= 0x80) {
        bytes.push((v & 0x7f) | 0x80);
        v >>>= 7;
      }
      bytes.push(v);
    }
  }
  return btoa(String.fromCharCode(...bytes));
}

/** A flight Hamburg → Berlin at 25 km/h from `t0`, then a sleep of an hour in Berlin. */
function flight(t0: number): LiveTrack {
  const hours = distanceKm(HAMBURG, BERLIN) / 25;
  const t1 = t0 + hours * TIME.HOUR;
  const segments: Segment[] = [
    { kind: 'fly', t0, t1, from: HAMBURG, to: BERLIN, e0: 400, e1: 100 },
    { kind: 'sleep', t0: t1, t1: t1 + TIME.HOUR, at: BERLIN, e0: 100, e1: 140 },
  ];
  return { segments };
}

const everywhere = (): boolean => true;

describe('grid of the mosaic: EPSG:3035 (LAEA Europe)', () => {
  it('matches the example of EPSG Guidance Note 7-2 to the millimetre', () => {
    const p = toGrid({ lat: 50, lon: 5 });
    expect(p.e).toBeCloseTo(3962799.45, 2);
    expect(p.n).toBeCloseTo(2999718.85, 2);
    expect(toGrid({ lat: 52, lon: 10 })).toEqual({ e: 4321000, n: 3210000 });
  });

  it('true north is grid north on the central meridian and tilts away from it', () => {
    expect(northInGrid({ lat: 52, lon: 10 })).toBeCloseTo(0, 6);
    expect(northInGrid({ lat: 40, lon: -8 })).toBeGreaterThan(0.1);
    expect(northInGrid({ lat: 60, lon: 25 })).toBeLessThan(-0.1);
  });
});

describe('local coverage of the mosaic (no request to the BKG)', () => {
  it('decodes run lengths per row, starting with a gap', () => {
    const mask = decodeCoverage(encode([[1, 2, 1], [0, 4], [4]]), 4, 3);
    const at = (r: number, c: number) => ({
      lat: COVERAGE_GRID.north - (r + 0.5) * COVERAGE_GRID.step,
      lon: COVERAGE_GRID.west + (c + 0.5) * COVERAGE_GRID.step,
    });
    expect([0, 1, 2, 3].map((c) => isCovered(mask, at(0, c)))).toEqual([false, true, true, false]);
    expect([0, 1, 2, 3].map((c) => isCovered(mask, at(1, c)))).toEqual([true, true, true, true]);
    expect([0, 1, 2, 3].map((c) => isCovered(mask, at(2, c)))).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(isCovered(mask, at(5, 1))).toBe(false);
    expect(isCovered(mask, { lat: 0, lon: 0 })).toBe(false);
  });

  it('a damaged mask covers nothing', () => {
    for (const bad of ['%%%', encode([[1, 2]]), encode([[1, 2, 1], [5]]), encode([[1, 2, 1, 0]])]) {
      const mask = decodeCoverage(bad, 4, 2);
      expect(mask.edges).toHaveLength(0);
    }
    expect(decodeCoverage(encode([[1, 3], [4], [4]]) + 'AA', 4, 3).edges).toHaveLength(0);
  });

  it('the generated mask: land and coastal waters of Europe, not the open sea', () => {
    const mask = decodeCoverage(COVERAGE_RUNS);
    expect(mask.edges.length).toBeGreaterThan(1000);
    for (const city of [HAMBURG, BERLIN, { lat: 48.86, lon: 2.35 }, { lat: 51.5, lon: -0.12 }]) {
      expect(isCovered(mask, city)).toBe(true);
    }
    // The island of the owl care station (SPEC 9.12) lies in the mosaic as well.
    expect(isCovered(mask, { lat: 56.0962, lon: -4.6115 })).toBe(true);
    expect(isCovered(mask, { lat: 55, lon: 3 })).toBe(false); // North Sea
    expect(isCovered(mask, { lat: 45, lon: -20 })).toBe(false); // Atlantic
    expect(isCovered(mask, { lat: 30, lon: 10 })).toBe(false); // Sahara, outside the mosaic
  });
});

describe('when the live view may run', () => {
  it('only while the owl flies, in daylight, over covered ground', () => {
    const track = flight(NOON);
    expect(liveStatus(track, NOON - TIME.MINUTE, everywhere)).toBe('not_flying');
    expect(liveStatus(track, NOON + TIME.HOUR, everywhere)).toBe('ok');
    expect(liveStatus(track, NOON + TIME.HOUR, () => false)).toBe('no_imagery');
    const landed = NOON + (distanceKm(HAMBURG, BERLIN) / 25) * TIME.HOUR + TIME.MINUTE;
    expect(liveStatus(track, landed, everywhere)).toBe('not_flying');
    expect(liveStatus({ segments: [] }, NOON, everywhere)).toBe('not_flying');
  });

  it('ends exactly when dusk turns to night at the owl – and starts again at dawn', () => {
    // A long flight through a summer evening: find the first minute without daylight.
    const start = Date.UTC(2026, 5, 21, 18, 0);
    const track = flight(start);
    let t = start;
    while (liveStatus(track, t, everywhere) === 'ok') t += TIME.MINUTE;
    expect(liveStatus(track, t, everywhere)).toBe('dark');
    const where = trackAt(track, t)?.position;
    expect(where && isDay(t, where.lat, where.lon)).toBe(false);
    const before = trackAt(track, t - TIME.MINUTE)?.position;
    expect(before && isDay(t - TIME.MINUTE, before.lat, before.lon)).toBe(true);
    // Twilight counts as day, as everywhere in the game: the sun is already below the horizon.
    expect(t).toBeGreaterThan(Date.UTC(2026, 5, 21, 20, 0));
    // A flight in the early morning: dark first, then light.
    const dawn = flight(Date.UTC(2026, 5, 21, 0, 30));
    expect(liveStatus(dawn, Date.UTC(2026, 5, 21, 0, 40), everywhere)).toBe('dark');
    expect(liveStatus(dawn, Date.UTC(2026, 5, 21, 3, 30), everywhere)).toBe('ok');
  });

  it('holiday trips: on the way out and back, not on the island', () => {
    const trip = planTrip({
      at: HAMBURG,
      now: NOON,
      endsAt: NOON + 20 * TIME.DAY,
      home: HAMBURG,
      speedKmh: 25,
    });
    const track: LiveTrack = { trip };
    expect(trackAt(track, NOON - TIME.HOUR)?.flying).toBe(false);
    expect(trackAt(track, NOON + TIME.HOUR)?.flying).toBe(true);
    expect(trackAt(track, NOON + 5 * TIME.DAY)?.flying).toBe(false);
    expect(trackAt(track, trip.backAt + TIME.HOUR)?.flying).toBe(true);
    expect(trackAt(track, trip.homeAt + TIME.HOUR)?.flying).toBe(false);
  });
});

describe('motion: the real speed and direction, never faster', () => {
  it('direction in the grid and speed of the flight plan', () => {
    const track = flight(NOON);
    const motion = motionAt(track, NOON + TIME.HOUR);
    expect(motion).not.toBeNull();
    // Hamburg → Berlin: towards east-south-east.
    expect(motion!.heading).toBeGreaterThan(Math.PI / 4);
    expect(motion!.heading).toBeLessThan((3 * Math.PI) / 4);
    expect([2, 3]).toContain(compassPoint(motion!.heading));
    // 25 km/h = 6.94 m/s (the grid is equal-area; the scale differs by well under 1 %).
    expect(motion!.speed).toBeCloseTo(25 / 3.6, 1);
    // Still asleep: no motion; just before landing the last seconds count.
    expect(motionAt(track, NOON - TIME.HOUR)).toBeNull();
  });

  it('the position moves continuously: one second later, 6.9 m further along', () => {
    const track = flight(NOON);
    const t = NOON + 2 * TIME.HOUR;
    const a = toGrid(trackAt(track, t)!.position);
    const b = toGrid(trackAt(track, t + 1000)!.position);
    expect(Math.hypot(b.e - a.e, b.n - a.n)).toBeCloseTo(6.94, 1);
    // 60 frames per second or 24: the same place at the same moment.
    const at = (frames: number, fps: number) =>
      toGrid(trackAt(track, t + (frames / fps) * 1000)!.position);
    expect(at(60, 60)).toEqual(at(24, 24));
  });

  it('compass points and the smoothed turn the short way round', () => {
    expect([0, Math.PI / 2, Math.PI, -Math.PI / 2, (7 * Math.PI) / 4].map(compassPoint)).toEqual([
      0, 2, 4, 6, 7,
    ]);
    const almost = smoothAngle(3.1, -3.1, 10_000);
    expect(Math.abs(Math.atan2(Math.sin(almost + 3.1), Math.cos(almost + 3.1)))).toBeLessThan(0.01);
    expect(smoothAngle(0, 1, 0)).toBe(0);
    expect(smoothAngle(0, 1, LIVE.HEADING_SMOOTH_MS)).toBeCloseTo(1 - Math.exp(-1), 6);
    // Two half steps make one whole step: independent of the frame rate.
    const half = smoothAngle(smoothAngle(0, 1, 500), 1, 500);
    expect(half).toBeCloseTo(smoothAngle(0, 1, 1000), 9);
  });
});

describe('pieces of the mosaic', () => {
  const center = toGrid(HAMBURG);

  it('aligned to the 10 m grid, 1 024–2 048 pixels, ahead of the owl', () => {
    const phone = viewRadius(390, 844);
    expect(phone).toBeCloseTo(1859.5, 0);
    const tile = planTile(center, Math.PI / 2, phone);
    expect(tile.px).toBe(1024);
    expect(tile.size).toBe(10240);
    expect(tile.minE % 10).toBe(0);
    expect(tile.minN % 10).toBe(0);
    // The owl sits near the back (west) edge, the piece reaches far to the east.
    const pixel = tilePixel(tile, center);
    expect(pixel.x).toBeGreaterThan((phone + 250) / 10);
    expect(pixel.x).toBeLessThan((phone + 350) / 10);
    expect(Math.abs(pixel.y - 512)).toBeLessThanOrEqual(1);
    expect(roomAhead(tile, center, Math.PI / 2, phone)).toBeGreaterThan(6000);
    const desktop = planTile(center, 0, viewRadius(1600, 1600));
    expect(desktop.px).toBe(1856);
    expect(planTile(center, 0, 50_000).px).toBe(LIVE.TILE_MAX_PX);
  });

  it('the request: WMS 1.3.0, EPSG:3035 with northing first, newest mosaic', () => {
    const url = tileUrl({ minE: 4300000, minN: 3200000, size: 10240, px: 1024 });
    expect(url).toBe(
      'https://sgx.geodatenzentrum.de/wms_sen2europe?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap' +
        '&LAYERS=rgb&STYLES=&CRS=EPSG:3035&BBOX=3200000,4300000,3210240,4310240' +
        '&WIDTH=1024&HEIGHT=1024&FORMAT=image/jpeg',
    );
    expect(url).not.toContain('TIME');
  });

  it('the next piece comes two minutes before the visible circle would leave this one', () => {
    const radius = viewRadius(390, 844);
    const tile = planTile(center, 0, radius);
    expect(roomAhead(tile, { e: center.e, n: tile.minN + tile.size }, 0, radius)).toBe(0);
    expect(roomAhead(tile, center, Math.PI, radius)).toBeLessThan(400);
    expect(roomAhead(tile, center, Math.PI / 4, radius)).toBeGreaterThan(0);
    const speed = 25 / 3.6;
    expect(needsNext(speed * 121, speed)).toBe(false);
    expect(needsNext(speed * 119, speed)).toBe(true);
    // A new piece seen from the same place: plenty of room, overlapping the old one.
    const next = planTile({ e: center.e, n: center.n + 5000 }, 0, radius);
    expect(next.minN).toBeLessThan(tile.minN + tile.size);
    expect(needsNext(roomAhead(next, { e: center.e, n: center.n + 5000 }, 0, radius), speed)).toBe(
      false,
    );
  });

  it('waits after failures: 10 s, 20 s, 40 s … at most 5 minutes; 5 s between pieces', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 30].map(backoffMs)).toEqual([
      0, 10_000, 20_000, 40_000, 80_000, 160_000, 300_000, 300_000,
    ]);
    expect(nextFetchAt(null, 0, null)).toBe(0);
    expect(nextFetchAt(1_000, 0, null)).toBe(6_000);
    expect(nextFetchAt(1_000, 2, 3_000)).toBe(23_000);
  });
});

describe('consent: exactly 28 days', () => {
  it('valid until 28 days after it was given, then asked again', () => {
    const given = Date.UTC(2026, 11, 12, 9, 30);
    const expires = consentExpiry(given);
    expect(expires - given).toBe(28 * TIME.DAY);
    expect(consentValid(expires, given)).toBe(true);
    expect(consentValid(expires, expires - 1)).toBe(true);
    expect(consentValid(expires, expires)).toBe(false);
    expect(consentValid(null, given)).toBe(false);
    expect(consentValid(Number.NaN, given)).toBe(false);
    // A date further away than 28 days was not written by the app.
    expect(consentValid(given + 29 * TIME.DAY, given)).toBe(false);
  });
});
