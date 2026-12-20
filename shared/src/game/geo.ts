/** Great-circle geometry on a sphere with radius 6 371 km (SPEC 9.4.1). Angles in degrees. */
import { FLIGHT } from '../constants.ts';

export interface Point {
  readonly lat: number;
  readonly lon: number;
}

const RAD = Math.PI / 180;

/** Haversine distance in km. */
export function distanceKm(a: Point, b: Point): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * FLIGHT.EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Point at `fraction` (0…1) of the great-circle arc from a to b (spherical interpolation). */
export function interpolate(a: Point, b: Point, fraction: number): Point {
  if (fraction <= 0) return a;
  if (fraction >= 1) return b;
  const delta = distanceKm(a, b) / FLIGHT.EARTH_RADIUS_KM;
  if (delta < 1e-12) return a;
  const sinDelta = Math.sin(delta);
  const wa = Math.sin((1 - fraction) * delta) / sinDelta;
  const wb = Math.sin(fraction * delta) / sinDelta;
  const [lat1, lon1, lat2, lon2] = [a.lat * RAD, a.lon * RAD, b.lat * RAD, b.lon * RAD];
  const x = wa * Math.cos(lat1) * Math.cos(lon1) + wb * Math.cos(lat2) * Math.cos(lon2);
  const y = wa * Math.cos(lat1) * Math.sin(lon1) + wb * Math.cos(lat2) * Math.sin(lon2);
  const z = wa * Math.sin(lat1) + wb * Math.sin(lat2);
  return {
    lat: Math.atan2(z, Math.sqrt(x * x + y * y)) / RAD,
    lon: Math.atan2(y, x) / RAD,
  };
}

/** v3.3.0: initial bearing from a to b in degrees clockwise from north (0 for a = b). */
export function bearingDeg(a: Point, b: Point): number {
  const [lat1, lat2] = [a.lat * RAD, b.lat * RAD];
  const dLon = (b.lon - a.lon) * RAD;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  if (Math.abs(x) < 1e-15 && Math.abs(y) < 1e-15) return 0;
  return Math.atan2(y, x) / RAD;
}

/** v3.3.0: the point `km` from `a` in the direction `bearing` (degrees) on the great circle. */
export function destination(a: Point, bearing: number, km: number): Point {
  if (km === 0) return a;
  const delta = km / FLIGHT.EARTH_RADIUS_KM;
  const theta = bearing * RAD;
  const lat1 = a.lat * RAD;
  const lon1 = a.lon * RAD;
  const sinLat =
    Math.sin(lat1) * Math.cos(delta) + Math.cos(lat1) * Math.sin(delta) * Math.cos(theta);
  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat)));
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(theta) * Math.sin(delta) * Math.cos(lat1),
      Math.cos(delta) - Math.sin(lat1) * sinLat,
    );
  // Longitudes stay in (−180°, 180°] across the date line.
  const lon = ((((lon2 / RAD + 180) % 360) + 360) % 360) - 180;
  return { lat: lat2 / RAD, lon: lon === -180 ? 180 : lon };
}

/** Rounds coordinates for storage (1e-4° ≈ 11 m). */
export function roundPoint(p: Point): Point {
  return { lat: Math.round(p.lat * 1e4) / 1e4, lon: Math.round(p.lon * 1e4) / 1e4 };
}

/**
 * v3.3.0: the distance between two homes for the message about a move (SPEC 7.3) – whole
 * kilometres, below 10 km one decimal (at least 0.1 km for different homes).
 */
export function movedDistanceKm(a: Point, b: Point): number {
  const km = distanceKm(a, b);
  if (km >= 9.95) return Math.round(km);
  return Math.max(0.1, Math.round(km * 10) / 10);
}
