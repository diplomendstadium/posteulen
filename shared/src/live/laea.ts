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

const E4 = E2 * E2;
const E6 = E4 * E2;

/**
 * v3.1.0: EPSG:3035 (metres) → geographic position (degrees) – the inverse of `toGrid` after
 * EPSG Guidance Note 7-2 (authalic latitude, series to third order in e², refined by Newton's
 * method; error far below a millimetre). The 3D view needs it to find the height of every point of a picture.
 */
export function fromGrid(grid: GridPoint): Point {
  const x = grid.e - FE;
  const y = grid.n - FN;
  const rho = Math.hypot(x / D, D * y);
  if (rho < 1e-9) return { lat: (LAT0 * 180) / Math.PI, lon: (LON0 * 180) / Math.PI };
  const c = 2 * Math.asin(Math.min(1, rho / (2 * RQ)));
  const betaP = Math.asin(
    Math.max(
      -1,
      Math.min(1, Math.cos(c) * Math.sin(BETA0) + (D * y * Math.sin(c) * Math.cos(BETA0)) / rho),
    ),
  );
  const lon =
    LON0 +
    Math.atan2(
      x * Math.sin(c),
      D * rho * Math.cos(BETA0) * Math.cos(c) - D * D * y * Math.sin(BETA0) * Math.sin(c),
    );
  let lat =
    betaP +
    (E2 / 3 + (31 * E4) / 180 + (517 * E6) / 5040) * Math.sin(2 * betaP) +
    ((23 * E4) / 360 + (251 * E6) / 3780) * Math.sin(4 * betaP) +
    ((761 * E6) / 45360) * Math.sin(6 * betaP);
  // Two Newton steps on q(φ) = qp · sin β′ (Snyder 3-16): the series alone is good to a millimetre.
  const target = QP * Math.sin(betaP);
  for (let i = 0; i < 2 && Math.abs(Math.cos(lat)) > 1e-12; i++) {
    const s = Math.sin(lat);
    const w = 1 - E2 * s * s;
    lat +=
      ((w * w) / (2 * Math.cos(lat))) *
      (target / (1 - E2) - s / w + (1 / (2 * E)) * Math.log((1 - E * s) / (1 + E * s)));
  }
  return { lat: (lat * 180) / Math.PI, lon: (lon * 180) / Math.PI };
}
