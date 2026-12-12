/**
 * Live view (SPEC 8.14): where the BKG Sentinel-2 mosaic has pictures – checked locally, before
 * and without any request to the BKG. The grid (0.02°, west 32° W to 64° E, 26° N to 73° N) is
 * filled by tools/live/coverage.ts; a cell counts only if the mosaic covers everything within
 * `LIVE.COVERAGE_MARGIN_KM` around it, so that the whole picture around the owl has content.
 */
import type { Point } from '../game/geo.ts';

export const COVERAGE_GRID = {
  west: -32,
  north: 73,
  step: 0.02,
  cols: 4800,
  rows: 2350,
} as const;

export interface CoverageMask {
  readonly cols: number;
  readonly rows: number;
  /** Where each row's toggles begin in `edges` (rows + 1 entries). */
  readonly rowStart: Uint32Array;
  /** Columns where a row switches between gap and cover (the first switch is to cover). */
  readonly edges: Uint16Array;
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function emptyMask(cols: number, rows: number): CoverageMask {
  return { cols, rows, rowStart: new Uint32Array(rows + 1), edges: new Uint16Array(0) };
}

/**
 * Decodes the run lengths (alternating gap and cover per row, starting with a gap, LEB128) into
 * the switching columns of every row – a few kilobytes instead of a byte per cell. A damaged
 * mask counts as covering nothing: the live view is then simply not offered.
 */
export function decodeCoverage(
  runs: string,
  cols: number = COVERAGE_GRID.cols,
  rows: number = COVERAGE_GRID.rows,
): CoverageMask {
  let bytes: Uint8Array;
  try {
    bytes = fromBase64(runs);
  } catch {
    return emptyMask(cols, rows);
  }
  let at = 0;
  const next = (): number | null => {
    let value = 0;
    let shift = 0;
    for (;;) {
      if (at >= bytes.length || shift > 28) return null;
      const byte = bytes[at++] ?? 0;
      value |= (byte & 0x7f) << shift;
      if (byte < 0x80) return value;
      shift += 7;
    }
  };
  const rowStart = new Uint32Array(rows + 1);
  const edges: number[] = [];
  for (let r = 0; r < rows; r += 1) {
    rowStart[r] = edges.length;
    let c = 0;
    let first = true;
    while (c < cols) {
      const run = next();
      if (run === null || c + run > cols || (run === 0 && !first)) return emptyMask(cols, rows);
      c += run;
      first = false;
      if (c < cols) edges.push(c);
    }
  }
  rowStart[rows] = edges.length;
  if (at !== bytes.length) return emptyMask(cols, rows);
  return { cols, rows, rowStart, edges: Uint16Array.from(edges) };
}

/** Are there satellite pictures all around this point? Outside the grid: no. */
export function isCovered(mask: CoverageMask, point: Point): boolean {
  const { west, north, step } = COVERAGE_GRID;
  const c = Math.floor((point.lon - west) / step);
  const r = Math.floor((north - point.lat) / step);
  if (!(c >= 0 && c < mask.cols && r >= 0 && r < mask.rows)) return false;
  // Number of switches at or before column c: odd means cover.
  let lo = mask.rowStart[r] ?? 0;
  let hi = mask.rowStart[r + 1] ?? lo;
  const first = lo;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((mask.edges[mid] ?? 0) <= c) lo = mid + 1;
    else hi = mid;
  }
  return (lo - first) % 2 === 1;
}
