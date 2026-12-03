/**
 * v1.5.3: the drawn background of the map (SPEC 12.1) on a canvas instead of SVG – sea, coast with
 * ripples, land, lakes, rivers, borders, graticule, the symbols of the atlas layer and the night.
 * It is drawn once per view (after a gesture, a resize or new data), slightly beyond the visible
 * frame; during a gesture only the finished picture is moved and scaled. Zoomed out, coarser
 * detail levels are drawn (shared/src/map/simplify.ts, computed lazily in idle time). A second,
 * small picture of the whole map – drawn once – lies under it as a backdrop, so zooming out never
 * shows empty space before the map is drawn anew. Names, cities and markers stay SVG above it.
 */
import { CENTRAL_MERIDIAN, projectRelative, unproject } from '@posteulen/shared/map/projection.ts';
import { glyphPaths, type AtlasData, type GlyphCache } from '@posteulen/shared/map/atlas.ts';
import { coarsePath, DETAIL_LEVELS, detailLevel } from '@posteulen/shared/map/simplify.ts';
import type { MapData } from './map-data.ts';

export interface View {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Share of the frame drawn beyond each edge (panning shows no empty edge). */
export const DRAW_MARGIN = 0.25;
/** Device pixels per CSS pixel at most (memory of old phones). */
const MAX_DPR = 2;
/** Size of the backdrop (device pixels) and how far it reaches around the view. */
const BACKDROP_PIXELS = 1024;
export const BACKDROP_REACH = 9;
const OVERVIEW_PIXELS = 1280;

/** The colours of the atlas, read once from the custom properties of the frame. */
interface Palette {
  water: string;
  ripple: string;
  land: string;
  beyond: string;
  coast: string;
  border: string;
  river: string;
  forest: string;
  forestDark: string;
  hatch: string;
}

function paletteOf(element: Element): Palette {
  const style = getComputedStyle(element);
  const get = (name: string, fallback: string): string =>
    style.getPropertyValue(name).trim() || fallback;
  return {
    water: get('--atlas-water', '#b9ccce'),
    ripple: get('--atlas-ripple', '#8eaab0'),
    land: get('--atlas-land', '#f1e3c2'),
    beyond: get('--atlas-beyond', '#e2d1aa'),
    coast: get('--atlas-coast', '#6b4c2b'),
    border: get('--atlas-border', '#8a6a3f'),
    river: get('--atlas-river', '#6d94a3'),
    forest: get('--atlas-forest', '#8b9758'),
    forestDark: get('--atlas-forest-dark', '#56612f'),
    hatch: get('--atlas-hatch', '#6e5232'),
  };
}

interface Geometry {
  readonly land: Path2D;
  readonly lakes: Path2D;
  readonly borders: Path2D | null;
  readonly rivers: readonly { readonly s: number; readonly w: number; readonly path: Path2D }[];
}

/**
 * Graticule (v1.2): every 30° on the whole world, finer when zoomed in; parallels are straight
 * in Equal Earth, meridians curved. `box` is the drawn area (SVG units, y downwards).
 */
export function graticulePath(box: View, visibleWidth: number): string {
  const w = visibleWidth;
  const step = w > 20000 ? 30 : w > 6000 ? 15 : w > 2500 ? 10 : w > 1000 ? 5 : 2;
  const corners = [
    unproject(box.x, -box.y),
    unproject(box.x + box.w, -box.y),
    unproject(box.x, -(box.y + box.h)),
    unproject(box.x + box.w, -(box.y + box.h)),
    unproject(box.x + box.w / 2, -box.y),
    unproject(box.x + box.w / 2, -(box.y + box.h)),
  ];
  const latTop = Math.min(85, Math.max(...corners.map((c) => c.lat)) + step);
  const latBottom = Math.max(-85, Math.min(...corners.map((c) => c.lat)) - step);
  const relative = corners.map((c) => {
    let delta = c.lon - CENTRAL_MERIDIAN;
    if (delta > 180) delta -= 360;
    if (delta <= -180) delta += 360;
    return delta;
  });
  const wholeWorld = w > 6000;
  const lonLeft = wholeWorld ? -180 : Math.max(-180, Math.min(...relative) - step);
  const lonRight = wholeWorld ? 180 : Math.min(180, Math.max(...relative) + step);
  const parts: string[] = [];
  const point = (lat: number, delta: number): string => {
    const p = projectRelative(lat, delta);
    return `${p.x.toFixed(1)} ${(-p.y).toFixed(1)}`;
  };
  for (let lat = Math.ceil(latBottom / step) * step; lat <= latTop; lat += step) {
    parts.push(`M${point(lat, lonLeft)}L${point(lat, lonRight)}`);
  }
  const startLon = Math.ceil((lonLeft + CENTRAL_MERIDIAN) / step) * step - CENTRAL_MERIDIAN;
  for (let delta = startLon; delta <= lonRight; delta += step) {
    const points: string[] = [];
    for (let lat = latBottom; lat <= latTop + 0.01; lat += Math.min(2, step / 2)) {
      points.push(point(Math.min(lat, latTop), delta));
    }
    parts.push(`M${points.join('L')}`);
  }
  return parts.join('');
}

const idle = (work: () => void): void => {
  const request = (
    globalThis as { requestIdleCallback?: (callback: () => void, options?: object) => number }
  ).requestIdleCallback;
  if (request) request(work, { timeout: 2000 });
  else setTimeout(work, 50);
};

export interface DrawOptions {
  /** The visible view (SVG units) and the frame size in CSS pixels. */
  readonly view: View;
  readonly width: number;
  readonly height: number;
  readonly region: 'world' | 'europe';
  /** The night areas as an SVG path ('' = no day/night layer). */
  readonly night: string;
}

/** What was drawn, for the tests (data attributes of the canvas). */
export interface DrawnInfo {
  readonly countries: number;
  readonly rivers: number;
  readonly borders: boolean;
  readonly symbols: number;
  readonly night: boolean;
  readonly detail: number;
}

export class BaseLayer {
  private readonly data: MapData;
  private atlas: AtlasData | null = null;
  private readonly glyphs: GlyphCache;
  private readonly onReady: () => void;
  private readonly levels = new Map<number, Geometry>();
  private readonly pending = new Set<number>();
  private readonly outline: Path2D;
  private readonly frameRect: View;
  private palette: Palette | null = null;
  private nightSource = '';
  private nightPath: Path2D | null = null;
  private overview: HTMLCanvasElement | null = null;
  private overviewView: View | null = null;

  /**
   * `frame`: the whole drawable area (world, or the European section when choosing a home);
   * `onReady` is called when a coarser detail level has been worked out (draw again).
   */
  constructor(data: MapData, frame: View, glyphs: GlyphCache, onReady: () => void) {
    this.data = data;
    this.frameRect = frame;
    this.glyphs = glyphs;
    this.onReady = onReady;
    this.outline = new Path2D(data.outline);
  }

  setAtlas(atlas: AtlasData): void {
    this.atlas = atlas;
    // Rivers, lakes and borders of the atlas belong into every level.
    this.levels.clear();
    this.overview = null;
  }

  /** Full detail: the paths as delivered. */
  private full(): Geometry {
    let geometry = this.levels.get(-1);
    if (!geometry) {
      const land = new Path2D();
      for (const country of this.data.countries) land.addPath(new Path2D(country.d));
      geometry = {
        land,
        lakes: new Path2D(this.data.lakes + (this.atlas?.lakes ?? '')),
        borders: this.atlas ? new Path2D(this.atlas.borders) : null,
        rivers: (this.atlas?.rivers ?? []).map((river) => ({
          s: river.s,
          w: river.w,
          path: new Path2D(river.d),
        })),
      };
      this.levels.set(-1, geometry);
    }
    return geometry;
  }

  /** The finest level that is ready, at most as coarse as wanted; plans the wanted one. */
  private geometry(level: number): { geometry: Geometry; level: number } {
    for (let candidate = level; candidate >= 0; candidate--) {
      const ready = this.levels.get(candidate);
      if (ready) return { geometry: ready, level: candidate };
      if (candidate === level) this.plan(candidate);
    }
    return { geometry: this.full(), level: -1 };
  }

  private plan(level: number): void {
    if (this.pending.has(level)) return;
    this.pending.add(level);
    const atlas = this.atlas;
    idle(() => {
      this.pending.delete(level);
      if (atlas !== this.atlas) return;
      const entry = DETAIL_LEVELS[level];
      if (!entry) return;
      const tolerance = entry.tolerance;
      this.levels.set(level, {
        land: new Path2D(
          coarsePath(this.data.countries.map((country) => country.d).join(''), tolerance),
        ),
        lakes: new Path2D(coarsePath(this.data.lakes + (atlas?.lakes ?? ''), tolerance)),
        borders: atlas ? new Path2D(coarsePath(atlas.borders, tolerance)) : null,
        rivers: (atlas?.rivers ?? [])
          .filter((river) => river.s >= entry.fromScale)
          .map((river) => ({
            s: river.s,
            w: river.w,
            path: new Path2D(coarsePath(river.d, tolerance)),
          })),
      });
      this.onReady();
    });
  }

  private night(source: string): Path2D | null {
    if (source !== this.nightSource) {
      this.nightSource = source;
      this.nightPath = source === '' ? null : new Path2D(source);
    }
    return this.nightPath;
  }

  /**
   * Draws `box` (SVG units) into a 2D context of `pixels` device pixels square; `scale` = SVG
   * units per CSS pixel (stroke widths and symbol sizes are in screen pixels).
   */
  private paint(
    context: CanvasRenderingContext2D,
    palette: Palette,
    box: View,
    visibleWidth: number,
    pixels: { w: number; h: number },
    scale: number,
    region: 'world' | 'europe',
    night: string,
  ): DrawnInfo {
    const k = pixels.w / box.w;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = region === 'world' ? palette.beyond : palette.water;
    context.fillRect(0, 0, pixels.w, pixels.h);
    context.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
    context.lineJoin = 'round';
    context.lineCap = 'butt';
    const level = detailLevel(scale);
    const { geometry, level: drawn } = this.geometry(level);
    const stroke = (path: Path2D, colour: string, width: number, alpha = 1): void => {
      context.globalAlpha = alpha;
      context.strokeStyle = colour;
      context.lineWidth = width * scale;
      context.stroke(path);
      context.globalAlpha = 1;
    };
    // Sea within the edge of the world, the edge itself.
    if (region === 'world') {
      context.fillStyle = palette.water;
      context.fill(this.outline);
      stroke(this.outline, palette.coast, 1.6);
    }
    // Ripples and coast line under the land (only the seaward half of each stroke stays).
    context.save();
    if (region === 'world') context.clip(this.outline);
    stroke(geometry.land, palette.ripple, 15);
    stroke(geometry.land, palette.water, 12.6);
    stroke(geometry.land, palette.ripple, 7.4);
    stroke(geometry.land, palette.water, 5.2);
    stroke(geometry.land, palette.coast, 2.6);
    context.restore();
    // Land; the land-coloured stroke closes hairline gaps between neighbouring countries.
    context.fillStyle = palette.land;
    context.fill(geometry.land);
    stroke(geometry.land, palette.land, 1.6);
    context.fillStyle = palette.water;
    context.fill(geometry.lakes);
    stroke(geometry.lakes, palette.coast, 0.8, 0.7);
    context.lineCap = 'round';
    let rivers = 0;
    for (const river of geometry.rivers) {
      if (scale > river.s) continue;
      stroke(river.path, palette.river, river.w);
      rivers++;
    }
    context.lineCap = 'butt';
    if (geometry.borders) {
      context.setLineDash([5 * scale, 2.5 * scale, 1.2 * scale, 2.5 * scale]);
      stroke(geometry.borders, palette.border, 1.1, 0.85);
      context.setLineDash([]);
    }
    stroke(new Path2D(graticulePath(box, visibleWidth)), palette.coast, 0.7, 0.18);
    let symbols = 0;
    if (this.atlas) {
      const g = glyphPaths(
        this.atlas,
        this.glyphs,
        { left: box.x, top: box.y, right: box.x + box.w, bottom: box.y + box.h },
        scale,
      );
      context.lineCap = 'round';
      const line = (d: string, colour: string, width: number, alpha = 1): void => {
        if (d === '') return;
        symbols++;
        stroke(new Path2D(d), colour, width, alpha);
      };
      const shape = (d: string, fillColour: string, colour: string, width: number): void => {
        if (d === '') return;
        symbols++;
        const path = new Path2D(d);
        context.fillStyle = fillColour;
        context.fill(path);
        stroke(path, colour, width);
      };
      line(g.dot, '#b28a4f', 1.8, 0.75);
      line(g.marshLine, '#5d7f86', 0.9);
      line(g.heathLine, '#86704a', 1);
      line(g.hillLine, palette.hatch, 1);
      shape(g.peakFill, '#f6ead0', palette.hatch, 1);
      line(g.peakLine, palette.hatch, 0.8);
      line(g.treeLine + g.firLine, palette.forestDark, 1);
      shape(g.treeFill, palette.forest, palette.forestDark, 0.8);
      shape(g.firFill, '#74844a', palette.forestDark, 0.8);
      context.lineCap = 'butt';
    }
    const nightPath = this.night(night);
    if (nightPath) {
      context.fillStyle = 'rgb(25 30 70 / 28%)';
      context.fill(nightPath);
    }
    return {
      countries: this.data.countries.length,
      rivers,
      borders: geometry.borders !== null,
      symbols,
      night: nightPath !== null,
      detail: drawn,
    };
  }

  /** Draws the view (plus margin) into the canvas; sizes it in CSS and device pixels. */
  draw(canvas: HTMLCanvasElement, options: DrawOptions): DrawnInfo | null {
    const { view, width, height } = options;
    if (width <= 0 || height <= 0) return null;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return null;
    this.palette ??= paletteOf(canvas.parentElement ?? canvas);
    const dpr = Math.min(globalThis.devicePixelRatio || 1, MAX_DPR);
    const cssW = width * (1 + 2 * DRAW_MARGIN);
    const cssH = height * (1 + 2 * DRAW_MARGIN);
    const deviceW = Math.round(cssW * dpr);
    const deviceH = Math.round(cssH * dpr);
    if (canvas.width !== deviceW) canvas.width = deviceW;
    if (canvas.height !== deviceH) canvas.height = deviceH;
    // Through the CSSOM, which the CSP allows (no inline style attribute).
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.style.left = `${-width * DRAW_MARGIN}px`;
    canvas.style.top = `${-height * DRAW_MARGIN}px`;
    const scale = Math.max(view.w / width, view.h / height);
    const box = {
      x: view.x + view.w / 2 - (cssW * scale) / 2,
      y: view.y + view.h / 2 - (cssH * scale) / 2,
      w: cssW * scale,
      h: cssH * scale,
    };
    return this.paint(
      context,
      this.palette,
      box,
      view.w,
      { w: deviceW, h: deviceH },
      scale,
      options.region,
      options.night,
    );
  }

  /**
   * The backdrop for a gesture: a blurry picture of the surroundings, BACKDROP_REACH times the
   * frame, cut from the overview (drawn once) – drawn at the start of every gesture.
   */
  backdrop(canvas: HTMLCanvasElement, options: DrawOptions): void {
    const { view, width, height, region } = options;
    if (width <= 0 || height <= 0) return;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;
    this.palette ??= paletteOf(canvas.parentElement ?? canvas);
    const overview = this.ensureOverview(region);
    const reach = BACKDROP_REACH;
    canvas.width = BACKDROP_PIXELS;
    canvas.height = BACKDROP_PIXELS;
    canvas.style.width = `${width * reach}px`;
    canvas.style.height = `${height * reach}px`;
    canvas.style.left = `${(-width * (reach - 1)) / 2}px`;
    canvas.style.top = `${(-height * (reach - 1)) / 2}px`;
    const box = {
      x: view.x + view.w / 2 - (view.w * reach) / 2,
      y: view.y + view.h / 2 - (view.h * reach) / 2,
      w: view.w * reach,
      h: view.h * reach,
    };
    const k = BACKDROP_PIXELS / box.w;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = region === 'world' ? this.palette.beyond : this.palette.water;
    context.fillRect(0, 0, BACKDROP_PIXELS, BACKDROP_PIXELS);
    if (overview && this.overviewView) {
      const o = this.overviewView;
      context.imageSmoothingEnabled = true;
      context.drawImage(overview, (o.x - box.x) * k, (o.y - box.y) * k, o.w * k, o.h * k);
    }
    const nightPath = this.night(options.night);
    if (nightPath) {
      context.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
      context.fillStyle = 'rgb(25 30 70 / 28%)';
      context.fill(nightPath);
    }
  }

  private ensureOverview(region: 'world' | 'europe'): HTMLCanvasElement | null {
    if (this.overview || !this.palette) return this.overview;
    const frame = this.frameRect;
    const size = region === 'world' ? Math.max(frame.w, frame.h) : Math.min(frame.w, frame.h);
    const view = {
      x: frame.x + (frame.w - size) / 2,
      y: frame.y + (frame.h - size) / 2,
      w: size,
      h: size,
    };
    const canvas = document.createElement('canvas');
    canvas.width = OVERVIEW_PIXELS;
    canvas.height = OVERVIEW_PIXELS;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return null;
    // As if shown 800 CSS pixels wide: symbols and strokes like on a normal map.
    this.paint(
      context,
      this.palette,
      view,
      view.w,
      { w: OVERVIEW_PIXELS, h: OVERVIEW_PIXELS },
      view.w / 800,
      region,
      '',
    );
    this.overview = canvas;
    this.overviewView = view;
    return canvas;
  }
}
