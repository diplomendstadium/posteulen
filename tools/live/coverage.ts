/**
 * Live view (SPEC 8.14): builds the local coverage mask of the BKG Sentinel-2 mosaic
 * (WMS sen2europe, layer `rgb`, always the newest mosaic). The browser checks with it – without
 * any request to the BKG – whether there are satellite pictures where an owl is flying.
 *
 * The tool asks the WMS on the development machine for the layer as transparent PNG in 8
 * pieces (0.02° per pixel), counts every opaque pixel as covered and then removes everything
 * closer than `LIVE.COVERAGE_MARGIN_KM` to a gap, so that the whole visible picture around the
 * owl lies within the mosaic (the WMS fills gaps with white). The result is written as run
 * lengths per row (LEB128, base64) to shared/src/live/coverage-data.ts.
 *
 * Run: node tools/live/coverage.ts  (downloads are kept in tools/live/.cache/; delete them to
 * ask the BKG again, e.g. after a new mosaic). Afterwards:
 *   npx prettier --write shared/src/live/coverage-data.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { LIVE } from '../../shared/src/constants.ts';
import { COVERAGE_GRID } from '../../shared/src/live/coverage.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const CACHE = path.join(import.meta.dirname, '.cache');
const OUT = path.join(ROOT, 'shared/src/live/coverage-data.ts');
const { west, north, step, cols, rows } = COVERAGE_GRID;
const PIECES_X = 4;
const PIECES_Y = 2;

/** Minimal PNG decoder (8-bit RGBA or RGB, also palette with tRNS; no interlacing). */
function decodePng(data: Buffer): { width: number; height: number; alpha: Uint8Array } {
  if (data.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let palette: Buffer | null = null;
  let transparency: Buffer | null = null;
  const idat: Buffer[] = [];
  while (offset < data.length) {
    const length = data.readUInt32BE(offset);
    const type = data.toString('latin1', offset + 4, offset + 8);
    const body = data.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[12] !== 0) throw new Error('unsupported PNG');
      colorType = body[9] ?? 0;
    } else if (type === 'PLTE') palette = body;
    else if (type === 'tRNS') transparency = body;
    else if (type === 'IDAT') idat.push(body);
    offset += 12 + length;
  }
  void palette;
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 3 ? 1 : 0;
  if (channels === 0) throw new Error(`unsupported colour type ${colorType}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const current = new Uint8Array(stride);
  const previous = new Uint8Array(stride);
  const alpha = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i += 1) {
      const a = i >= channels ? (current[i - channels] ?? 0) : 0;
      const b = previous[i] ?? 0;
      const c = i >= channels ? (previous[i - channels] ?? 0) : 0;
      const x = line[i] ?? 0;
      let value = x;
      if (filter === 1) value = x + a;
      else if (filter === 2) value = x + b;
      else if (filter === 3) value = x + ((a + b) >> 1);
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      current[i] = value & 0xff;
    }
    for (let px = 0; px < width; px += 1) {
      let opacity = 255;
      if (colorType === 6) opacity = current[px * 4 + 3] ?? 0;
      else if (colorType === 3 && transparency) opacity = transparency[current[px] ?? 0] ?? 255;
      alpha[y * width + px] = opacity;
    }
    previous.set(current);
  }
  return { width, height, alpha };
}

async function piece(ix: number, iy: number): Promise<{ alpha: Uint8Array; width: number }> {
  const width = cols / PIECES_X;
  const height = rows / PIECES_Y;
  const minLon = west + ix * width * step;
  const maxLat = north - iy * height * step;
  const bbox = [minLon, maxLat - height * step, minLon + width * step, maxLat]
    .map((v) => v.toFixed(4))
    .join(',');
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, `piece-${ix}-${iy}.png`);
  if (!fs.existsSync(file)) {
    const url =
      `${LIVE.WMS_URL}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${LIVE.WMS_LAYER}` +
      `&STYLES=&CRS=CRS:84&BBOX=${bbox}&WIDTH=${width}&HEIGHT=${height}` +
      '&FORMAT=image/png&TRANSPARENT=TRUE';
    const response = await fetch(url);
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !type.startsWith('image/png')) {
      throw new Error(`WMS answered ${response.status} ${type} for ${bbox}`);
    }
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    // Be gentle with a free public service.
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  const png = decodePng(fs.readFileSync(file));
  if (png.width !== width || png.height !== height) throw new Error('unexpected size');
  return png;
}

function leb128(value: number, out: number[]): void {
  let v = value;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
}

const covered = new Uint8Array(cols * rows);
for (let iy = 0; iy < PIECES_Y; iy += 1) {
  for (let ix = 0; ix < PIECES_X; ix += 1) {
    const { alpha, width } = await piece(ix, iy);
    const height = rows / PIECES_Y;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if ((alpha[y * width + x] ?? 0) >= 128) {
          covered[(iy * height + y) * cols + ix * width + x] = 1;
        }
      }
    }
  }
}

// Erosion: a cell stays covered only if no gap (or the edge of the grid) lies within the margin.
const KM_PER_DEG = (Math.PI / 180) * 6371;
const eroded = covered.slice();
const reachY = Math.ceil(LIVE.COVERAGE_MARGIN_KM / (step * KM_PER_DEG));
for (let r = 0; r < rows; r += 1) {
  const lat = north - (r + 0.5) * step;
  const kmX = step * KM_PER_DEG * Math.cos((lat * Math.PI) / 180);
  const reachX = Math.ceil(LIVE.COVERAGE_MARGIN_KM / Math.max(kmX, 1e-3));
  for (let c = 0; c < cols; c += 1) {
    if (covered[r * cols + c]) continue;
    // A gap: clear every covered cell within the margin around it (only gaps next to cover).
    const border =
      (c > 0 && covered[r * cols + c - 1]) ||
      (c < cols - 1 && covered[r * cols + c + 1]) ||
      (r > 0 && covered[(r - 1) * cols + c]) ||
      (r < rows - 1 && covered[(r + 1) * cols + c]);
    if (!border) continue;
    for (let dr = -reachY; dr <= reachY; dr += 1) {
      const rr = r + dr;
      if (rr < 0 || rr >= rows) continue;
      for (let dc = -reachX; dc <= reachX; dc += 1) {
        const cc = c + dc;
        if (cc < 0 || cc >= cols) continue;
        const dy = dr * step * KM_PER_DEG;
        const dx = dc * kmX;
        if (dx * dx + dy * dy <= LIVE.COVERAGE_MARGIN_KM ** 2) eroded[rr * cols + cc] = 0;
      }
    }
  }
}
// The edge of the grid counts as a gap as well.
for (let r = 0; r < rows; r += 1) {
  for (let c = 0; c < cols; c += 1) {
    if (r < reachY || r >= rows - reachY || c < reachY * 2 || c >= cols - reachY * 2) {
      eroded[r * cols + c] = 0;
    }
  }
}

const bytes: number[] = [];
let kept = 0;
for (let r = 0; r < rows; r += 1) {
  let value = 0;
  let run = 0;
  for (let c = 0; c < cols; c += 1) {
    const cell = eroded[r * cols + c] ?? 0;
    kept += cell;
    if (cell === value) run += 1;
    else {
      leb128(run, bytes);
      value = cell;
      run = 1;
    }
  }
  leb128(run, bytes);
}
const runs = Buffer.from(bytes).toString('base64');
const day = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  OUT,
  `/**
 * Generated by tools/live/coverage.ts – do not edit. Coverage of the BKG Sentinel-2 mosaic
 * (WMS sen2europe, layer rgb, queried on ${day}), less ${LIVE.COVERAGE_MARGIN_KM} km at every edge, as run lengths per
 * row (alternating gap and cover, starting with a gap; LEB128, base64). Grid: COVERAGE_GRID.
 */
export const COVERAGE_RUNS =
  '${runs}';
`,
);
console.warn(
  `coverage: ${kept} of ${cols * rows} cells, ${bytes.length} bytes of runs → ${path.relative(ROOT, OUT)}`,
);
