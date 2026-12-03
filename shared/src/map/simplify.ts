/**
 * v1.5.3: detail levels of the map (SPEC 12.1, 12.2). Zoomed out, the browser draws coarser
 * versions of land, lakes, borders and rivers – simplified with Douglas–Peucker once per level
 * (lazily, when first needed) – so that the map stays as sharp but draws only a fraction of the
 * points. Rings and lines smaller than the tolerance disappear. Paths are SVG paths in km with
 * absolute M, L and Z only (as written by tools/map).
 */

/** Tolerance in km per level, and from which scale (km per screen pixel) it is used. */
export const DETAIL_LEVELS = [
  { tolerance: 3, fromScale: 4 },
  { tolerance: 10, fromScale: 13 },
  { tolerance: 30, fromScale: 40 },
] as const;

/** The level for a scale: -1 = full detail, otherwise an index into DETAIL_LEVELS. */
export function detailLevel(scale: number): number {
  let level = -1;
  DETAIL_LEVELS.forEach((entry, index) => {
    if (scale >= entry.fromScale) level = index;
  });
  return level;
}

export type Point = [number, number];

export interface PathPart {
  readonly points: Point[];
  closed: boolean;
}

export function parsePath(d: string): PathPart[] {
  const parts: PathPart[] = [];
  let current: PathPart | null = null;
  for (const match of d.matchAll(/([MLZ])([^MLZ]*)/g)) {
    const [, command, rest = ''] = match;
    if (command === 'Z') {
      if (current) current.closed = true;
      current = null;
      continue;
    }
    const numbers = rest
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const point: Point = [numbers[0] ?? 0, numbers[1] ?? 0];
    if (command === 'M' || !current) {
      current = { points: [point], closed: false };
      parts.push(current);
    } else current.points.push(point);
  }
  return parts;
}

function distance(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  if (length === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Douglas–Peucker, without recursion (long coasts would overflow the stack). */
export function simplify(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2) return [...points];
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  for (let range = stack.pop(); range; range = stack.pop()) {
    const [first, last] = range;
    const a = points[first] ?? [0, 0];
    const b = points[last] ?? [0, 0];
    let worst = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const d = distance(points[i] ?? a, a, b);
      if (d > worst) {
        worst = d;
        index = i;
      }
    }
    if (index >= 0 && worst > tolerance) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

function extent(points: readonly Point[]): number {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return Math.max(maxX - minX, maxY - minY);
}

/** A coarser version of a path: rings need twice the tolerance, lines the tolerance. */
export function coarsePath(d: string, tolerance: number): string {
  const out: string[] = [];
  for (const part of parsePath(d)) {
    if (extent(part.points) < (part.closed ? 2 * tolerance : tolerance)) continue;
    const points = simplify(part.points, tolerance);
    if (points.length < (part.closed ? 3 : 2)) continue;
    out.push(
      `M${points.map((p) => `${Math.round(p[0])} ${Math.round(p[1])}`).join('L')}${part.closed ? 'Z' : ''}`,
    );
  }
  return out.join('');
}
