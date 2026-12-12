/**
 * Live view (SPEC 8.14): the native grid of the BKG Sentinel-2 mosaic – ETRS89-extended / LAEA
 * Europe (EPSG:3035, Lambert azimuthal equal-area on the GRS80 ellipsoid, centre 52° N 10° E,
 * false easting 4 321 000 m, false northing 3 210 000 m). Formulas after EPSG Guidance Note 7-2
 * (method 9820). Positions of the game (on a sphere) are taken as ETRS89 coordinates.
 */
import type { Point } from '../game/geo.ts';

export interface GridPoint {
  /** Easting in metres. */
  readonly e: number;
  /** Northing in metres. */
  readonly n: number;
}

const A = 6378137;
const F = 1 / 298.257222101;
const E2 = 2 * F - F * F;
const E = Math.sqrt(E2);
const LAT0 = (52 * Math.PI) / 180;
const LON0 = (10 * Math.PI) / 180;
const FE = 4321000;
const FN = 3210000;

function q(phi: number): number {
  const s = Math.sin(phi);
  return (1 - E2) * (s / (1 - E2 * s * s) - (1 / (2 * E)) * Math.log((1 - E * s) / (1 + E * s)));
}

const QP = q(Math.PI / 2);
const BETA0 = Math.asin(q(LAT0) / QP);
const RQ = A * Math.sqrt(QP / 2);
const D = (A * Math.cos(LAT0)) / (Math.sqrt(1 - E2 * Math.sin(LAT0) ** 2) * RQ * Math.cos(BETA0));

/** Geographic position (degrees) → EPSG:3035 (metres). */
export function toGrid(point: Point): GridPoint {
  const phi = (point.lat * Math.PI) / 180;
  const dLon = (point.lon * Math.PI) / 180 - LON0;
  const beta = Math.asin(Math.max(-1, Math.min(1, q(phi) / QP)));
  const b =
    RQ *
    Math.sqrt(
      2 /
        (1 + Math.sin(BETA0) * Math.sin(beta) + Math.cos(BETA0) * Math.cos(beta) * Math.cos(dLon)),
    );
  return {
    e: FE + b * D * Math.cos(beta) * Math.sin(dLon),
    n:
      FN +
      (b / D) *
        (Math.cos(BETA0) * Math.sin(beta) - Math.sin(BETA0) * Math.cos(beta) * Math.cos(dLon)),
  };
}
