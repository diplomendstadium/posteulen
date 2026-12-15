/**
 * v3.1.0: the grid of the terrain in the 3D live view (SPEC 8.14) – plain TypeScript, no WebGL.
 * A picture piece is split into 8 × 8 chunks; every chunk exists in three levels of detail (32,
 * 16 or 8 squares per side). Positions are given in the piece's own unit square (x east, z south,
 * 0…1), so the same geometries serve every piece and are built only once. Heights come from a
 * texture in the vertex shader. Where a fine chunk meets a coarse one, a skirt (a strip of
 * vertices hanging down, marked with y = 1) closes the gap.
 */

export interface ChunkData {
  /** x, y (0 = surface, 1 = skirt), z per vertex. */
  readonly positions: Float32Array;
  readonly indices: Uint16Array;
  /** Middle of the chunk in the unit square. */
  readonly centre: { readonly x: number; readonly z: number };
}

/** Vertices and triangles of chunk (`col`, `row`) of `chunks` × `chunks` with `segments` squares. */
export function chunkData(col: number, row: number, chunks: number, segments: number): ChunkData {
  const side = 1 / chunks;
  const x0 = col * side;
  const z0 = row * side;
  const n = segments + 1;
  const positions: number[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++)
      positions.push(x0 + (i / segments) * side, 0, z0 + (j / segments) * side);
  }
  const indices: number[] = [];
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  // Skirts: the border vertices once more, hanging down, joined to the border as a strip.
  const border: number[] = [];
  for (let i = 0; i < n; i++) border.push(i);
  for (let j = 1; j < n; j++) border.push(j * n + segments);
  for (let i = segments - 1; i >= 0; i--) border.push(segments * n + i);
  for (let j = segments - 1; j > 0; j--) border.push(j * n);
  border.push(0);
  const first = positions.length / 3;
  for (const index of border) {
    positions.push(positions[index * 3] ?? 0, 1, positions[index * 3 + 2] ?? 0);
  }
  for (let k = 0; k < border.length - 1; k++) {
    const top = border[k] ?? 0;
    const nextTop = border[k + 1] ?? 0;
    const bottom = first + k;
    const nextBottom = first + k + 1;
    indices.push(top, bottom, nextTop, nextTop, bottom, nextBottom);
  }
  return {
    positions: new Float32Array(positions),
    indices: new Uint16Array(indices),
    centre: { x: x0 + side / 2, z: z0 + side / 2 },
  };
}
