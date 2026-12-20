/**
 * v3.1.0: drawing the 3D live view with WebGL (three.js, SPEC 8.14). Loaded only when the 3D
 * view is shown (its own chunk, delivered by the instance – no CDN). The terrain of a picture
 * piece is a set of chunk meshes whose heights come from a texture; the satellite picture of the
 * piece lies on it pixel for pixel (both in the grid of the mosaic, EPSG:3035), shaded gently by
 * the slopes, hazy in the distance. Geometries are built once and serve every piece; a new piece
 * replaces only its three textures. `dispose()` gives back everything on the graphics card and
 * ends the WebGL context.
 *
 * v3.3.0: picture and heights may belong to different pieces – the picture lies where both are.
 * Where there is no picture (none yet, or none comes), the terrain is drawn in the style of the
 * map of the game: parchment land shaded by its slopes with brown contour lines, the sea in the
 * blue-grey of the map with its brown coast. A new picture fades in over it (the old one fades
 * out underneath); where the loaded ground ends, it fades into the haze – never a hard edge.
 */
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  DoubleSide,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  RedFormat,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Sphere,
  Texture,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { LIVE_3D } from '@posteulen/shared/constants.ts';
import {
  cameraPose,
  levelOfDetail,
  owlAltitude,
  type Altitude,
  type ViewGeometry,
} from '@posteulen/shared/live/camera.ts';
import { heightAt, packedNormals, type HeightGrid } from '@posteulen/shared/live/terrain.ts';
import type { Tile } from '@posteulen/shared/live/live.ts';
import type { GridPoint } from '@posteulen/shared/live/laea.ts';
import { chunkData } from './chunks.ts';

/** What one frame of the 3D view needs. */
export interface Scene3d {
  /** v3.3.0: the picture and its piece, if there is one (else the terrain like the map). */
  readonly tile: Tile | null;
  readonly picture: ImageBitmap | null;
  readonly heights: HeightGrid;
  /** v3.3.0: the moment of this frame (fading in). */
  readonly at: number;
  readonly position: GridPoint;
  readonly heading: number;
  readonly speed: number;
  readonly elapsed: number;
  readonly view: ViewGeometry;
  /** 0 (finest) to 2: coarser terrain on slow devices. */
  readonly lodBias: number;
}

export interface Renderer3d {
  draw(scene: Scene3d): void;
  resize(width: number, height: number, pixelRatio: number): void;
  /** Resources in use (tests and the check that everything was given back). */
  readonly stats: () => { geometries: number; textures: number };
  dispose(): void;
}

/** Light from south-south-east, rather high – roughly the sun in the satellite pictures. */
const LIGHT = new Vector3(0.242, 0.707, 0.664).normalize();
const HAZE = new Color(0xc9d3dc);
/** v3.3.0: the colours of the map of the game (`--atlas-*`, web/src/lib/map/base-layer.ts). */
const ATLAS = {
  land: new Color(0xf1e3c2),
  high: new Color(0xe2d1aa),
  water: new Color(0xb9ccce),
  coast: new Color(0x6b4c2b),
  contour: new Color(0x8a6a3f),
};

const VERTEX = /* glsl */ `
uniform highp sampler2D uHeights;
uniform float uGridSize;
uniform float uSize;
uniform float uExaggeration;
uniform float uSkirt;
varying vec2 vUv;
varying vec3 vWorld;
varying float vHeight;

float sampleAt(ivec2 p) {
  ivec2 last = ivec2(int(uGridSize) - 1);
  return texelFetch(uHeights, clamp(p, ivec2(0), last), 0).r;
}

float heightAt(vec2 uv) {
  vec2 f = clamp(uv, 0.0, 1.0) * (uGridSize - 1.0);
  vec2 i = floor(f);
  vec2 t = f - i;
  ivec2 p = ivec2(i);
  float a = sampleAt(p);
  float b = sampleAt(p + ivec2(1, 0));
  float c = sampleAt(p + ivec2(0, 1));
  float d = sampleAt(p + ivec2(1, 1));
  return mix(mix(a, b, t.x), mix(c, d, t.x), t.y);
}

void main() {
  vUv = position.xz;
  vHeight = heightAt(vUv);
  float h = vHeight * uExaggeration - position.y * uSkirt;
  vWorld = vec3(vUv.x * uSize, h, vUv.y * uSize);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uPicture;
uniform sampler2D uPrevious;
uniform sampler2D uNormals;
uniform vec4 uPictureRect;
uniform vec4 uPreviousRect;
uniform float uPictureOn;
uniform float uPreviousOn;
uniform float uFade;
uniform float uPictureEdge;
uniform float uSize;
uniform float uEdgeFade;
uniform vec3 uLight;
uniform float uShading;
uniform vec3 uHaze;
uniform float uHazeStrength;
uniform vec3 uEye;
uniform float uSight;
uniform vec3 uLand;
uniform vec3 uHigh;
uniform vec3 uWater;
uniform vec3 uCoast;
uniform vec3 uContour;
varying vec2 vUv;
varying vec3 vWorld;
varying float vHeight;

// How far inside a rectangle (x, z, width, depth in metres) a point lies, 0 outside.
float inside(vec4 rect, vec2 p) {
  vec2 a = p - rect.xy;
  vec2 b = rect.xy + rect.zw - p;
  return min(min(a.x, a.y), min(b.x, b.y));
}

// v3.3.0: the terrain in the style of the map – parchment, slopes, contour lines, sea and coast.
vec3 atlas(vec3 normal) {
  float h = vHeight;
  float fw = max(fwidth(h), 0.001);
  vec3 land = mix(uLand, uHigh, smoothstep(300.0, 1800.0, h));
  float slope = 1.0 + 0.55 * (max(dot(normal, uLight), 0.0) - max(uLight.y, 0.2)) / max(uLight.y, 0.2);
  land *= clamp(slope, 0.72, 1.12);
  // A brown line every 100 m, stronger every 500 m – thin and steady at any distance.
  float minor = abs(fract(h / 100.0 + 0.5) - 0.5) * 100.0 / fw;
  float major = abs(fract(h / 500.0 + 0.5) - 0.5) * 500.0 / fw;
  land = mix(land, uContour, (1.0 - smoothstep(0.4, 1.2, minor)) * 0.28 * step(1.0, h));
  land = mix(land, uContour, (1.0 - smoothstep(0.5, 1.5, major)) * 0.45 * step(1.0, h));
  float sea = 1.0 - smoothstep(0.2, 0.2 + fw, h);
  vec3 colour = mix(land, uWater, sea);
  float coast = 1.0 - smoothstep(0.6, 1.6, abs(h - 0.5) / fw);
  return mix(colour, uCoast, coast * 0.8);
}

vec3 draped(sampler2D picture, vec4 rect, float on, vec3 drawn, float shade) {
  vec2 uv = (vWorld.xz - rect.xy) / rect.zw;
  float cover = on * smoothstep(0.0, uPictureEdge, inside(rect, vWorld.xz));
  vec3 colour = texture2D(picture, clamp(uv, 0.0, 1.0)).rgb * shade;
  return mix(drawn, colour, cover);
}

void main() {
  vec3 normal = normalize(texture2D(uNormals, vUv).rgb * 2.0 - 1.0);
  // Gentle: flat ground keeps the brightness of the picture, slopes a little lighter or darker.
  float flatLight = max(uLight.y, 0.2);
  float shade = clamp(1.0 + uShading * (max(dot(normal, uLight), 0.0) - flatLight) / flatLight, 0.65, 1.25);
  vec3 drawn = atlas(normal);
  vec3 before = draped(uPrevious, uPreviousRect, uPreviousOn, drawn, shade);
  vec3 now = draped(uPicture, uPictureRect, uPictureOn, drawn, shade);
  vec3 colour = mix(before, now, uFade);
  float far = smoothstep(uSight * 0.45, uSight * 1.7, distance(vWorld, uEye)) * uHazeStrength;
  // Where the loaded ground ends, it fades into the haze (the background has its colour).
  float edge = 1.0 - smoothstep(0.0, uEdgeFade, inside(vec4(0.0, 0.0, uSize, uSize), vWorld.xz));
  gl_FragColor = vec4(mix(colour, uHaze, max(far, edge)), 1.0);
}
`;

/** v3.3.0: the largest texture the probe found (0 before it, or without WebGL 2). */
let textureLimit = 0;

/** Is WebGL 2 there and not only in software? Tested on a canvas of its own, freed at once. */
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const limit: unknown = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    textureLimit = typeof limit === 'number' ? limit : 0;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** v3.3.0: the largest texture of this device (pixels each way; 0 if unknown). */
export function webglTextureLimit(): number {
  return textureLimit;
}

export function createRenderer3d(canvas: HTMLCanvasElement, onLost: () => void): Renderer3d {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    depth: true,
    stencil: false,
    powerPreference: 'default',
    failIfMajorPerformanceCaveat: true,
    preserveDrawingBuffer: false,
  });
  renderer.setClearColor(HAZE, 1);
  const lost = (event: Event): void => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);

  const scene = new Scene();
  const camera = new PerspectiveCamera(LIVE_3D.CAMERA_FOV_DEG, 1, 50, 60_000);
  // An empty picture for the slots without one (the shader never shows it: `on` is 0).
  const blank = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, RGBAFormat);
  blank.needsUpdate = true;
  const uniforms = {
    uHeights: { value: null as DataTexture | null },
    uNormals: { value: null as DataTexture | null },
    uPicture: { value: blank as Texture },
    uPrevious: { value: blank as Texture },
    uPictureRect: { value: new Vector4(0, 0, 1, 1) },
    uPreviousRect: { value: new Vector4(0, 0, 1, 1) },
    uPictureOn: { value: 0 },
    uPreviousOn: { value: 0 },
    uFade: { value: 1 },
    uPictureEdge: { value: LIVE_3D.PICTURE_EDGE_M },
    uEdgeFade: { value: LIVE_3D.EDGE_FADE_M },
    uLand: { value: ATLAS.land },
    uHigh: { value: ATLAS.high },
    uWater: { value: ATLAS.water },
    uCoast: { value: ATLAS.coast },
    uContour: { value: ATLAS.contour },
    uGridSize: { value: 2 },
    uSize: { value: 1 },
    uExaggeration: { value: LIVE_3D.EXAGGERATION },
    uSkirt: { value: 100 },
    uLight: { value: LIGHT },
    uShading: { value: LIVE_3D.SHADING },
    uHaze: { value: HAZE },
    uHazeStrength: { value: LIVE_3D.HAZE },
    uEye: { value: new Vector3() },
    uSight: { value: 8000 },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: DoubleSide,
  });

  // Every chunk in every level of detail – built once, used for every piece.
  const chunks = LIVE_3D.CHUNKS;
  interface Chunk {
    readonly mesh: Mesh;
    readonly levels: readonly { geometry: BufferGeometry; sphere: Sphere }[];
    readonly centre: { readonly x: number; readonly z: number };
  }
  const parts: Chunk[] = [];
  for (let row = 0; row < chunks; row++) {
    for (let col = 0; col < chunks; col++) {
      const levels = LIVE_3D.LOD_SEGMENTS.map((segments) => {
        const data = chunkData(col, row, chunks, segments);
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
        geometry.setIndex(new BufferAttribute(data.indices, 1));
        const sphere = new Sphere();
        geometry.boundingSphere = sphere;
        return { geometry, sphere };
      });
      const mesh = new Mesh(levels[0]?.geometry, material);
      mesh.matrixAutoUpdate = false;
      parts.push({ mesh, levels, centre: chunkData(col, row, chunks, 1).centre });
      scene.add(mesh);
    }
  }

  let heightsInUse: HeightGrid | null = null;
  /** v3.3.0: the picture in use and the one fading out under it (with their pieces). */
  let picture: { bitmap: ImageBitmap; tile: Tile; texture: Texture } | null = null;
  let previous: { tile: Tile; texture: Texture } | null = null;
  let fadeFrom = -Infinity;
  let altitude: Altitude | null = null;
  let disposed = false;

  function setHeights(heights: HeightGrid): void {
    if (heightsInUse === heights) return;
    uniforms.uHeights.value?.dispose();
    uniforms.uNormals.value?.dispose();
    const { tile, size } = heights;
    const heightTexture = new DataTexture(heights.heights, size, size, RedFormat, FloatType);
    heightTexture.minFilter = NearestFilter;
    heightTexture.magFilter = NearestFilter;
    heightTexture.generateMipmaps = false;
    heightTexture.needsUpdate = true;
    const normals = new DataTexture(
      packedNormals(heights),
      size,
      size,
      RGBAFormat,
      UnsignedByteType,
    );
    normals.minFilter = LinearMipmapLinearFilter;
    normals.magFilter = LinearFilter;
    normals.generateMipmaps = true;
    normals.needsUpdate = true;
    uniforms.uHeights.value = heightTexture;
    uniforms.uNormals.value = normals;
    uniforms.uGridSize.value = size;
    uniforms.uSize.value = tile.size;
    // Skirts deep enough to close any gap between levels of detail, at least 50 m.
    uniforms.uSkirt.value = Math.max(50, (heights.max - heights.min) * 0.1);
    // Bounds of every chunk with its heights, for leaving out what the camera cannot see.
    const middle = ((heights.min + heights.max) / 2) * LIVE_3D.EXAGGERATION;
    const spread = ((heights.max - heights.min) / 2) * LIVE_3D.EXAGGERATION + uniforms.uSkirt.value;
    const half = Math.SQRT2 * (tile.size / chunks / 2);
    for (const { levels, centre } of parts) {
      for (const { sphere } of levels) {
        sphere.set(
          new Vector3(centre.x * tile.size, middle, centre.z * tile.size),
          Math.hypot(half, spread),
        );
      }
    }
    heightsInUse = heights;
  }

  function pictureTexture(bitmap: ImageBitmap): Texture {
    const max = Math.min(LIVE_3D.MAX_TEXTURE_PX, renderer.capabilities.maxTextureSize);
    if (bitmap.width > max || bitmap.height > max) throw new Error('texture_too_large');
    const texture = new Texture(bitmap);
    texture.flipY = false;
    texture.wrapS = ClampToEdgeWrapping;
    texture.wrapT = ClampToEdgeWrapping;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    return texture;
  }

  function dropPrevious(): void {
    previous?.texture.dispose();
    previous = null;
  }

  /** v3.3.0: a new picture (or none) – the one in use fades out underneath it. */
  function setPicture(bitmap: ImageBitmap | null, tile: Tile | null, at: number): void {
    if ((picture?.bitmap ?? null) === bitmap && (bitmap === null || picture?.tile === tile)) return;
    dropPrevious();
    if (picture) previous = { tile: picture.tile, texture: picture.texture };
    picture = bitmap && tile ? { bitmap, tile, texture: pictureTexture(bitmap) } : null;
    fadeFrom = at;
  }

  /** Where a piece lies in the scene of the heights (metres: x east, z south). */
  function rectOf(tile: Tile, ground: Tile, into: Vector4): void {
    into.set(
      tile.minE - ground.minE,
      ground.minN + ground.size - (tile.minN + tile.size),
      tile.size,
      tile.size,
    );
  }

  return {
    draw(frame: Scene3d): void {
      if (disposed) return;
      // The first picture of a new drawing is there at once; every later one fades in.
      const first = heightsInUse === null;
      setHeights(frame.heights);
      setPicture(frame.picture, frame.tile, first ? -Infinity : frame.at);
      const { heights, view, position, heading } = frame;
      const tile = heights.tile;
      const fade = Math.min(1, Math.max(0, (frame.at - fadeFrom) / LIVE_3D.PICTURE_FADE_MS));
      if (fade >= 1) dropPrevious();
      uniforms.uFade.value = fade;
      uniforms.uPictureOn.value = picture ? 1 : 0;
      uniforms.uPicture.value = picture?.texture ?? blank;
      if (picture) rectOf(picture.tile, tile, uniforms.uPictureRect.value);
      uniforms.uPreviousOn.value = previous ? 1 : 0;
      uniforms.uPrevious.value = previous?.texture ?? blank;
      if (previous) rectOf(previous.tile, tile, uniforms.uPreviousRect.value);
      const ground = (e: number, n: number): number =>
        heightAt(heights, e, n) * LIVE_3D.EXAGGERATION;
      altitude = owlAltitude(altitude, ground, position, heading, frame.speed, view, frame.elapsed);
      const pose = cameraPose(position, altitude.height, heading, view, ground);
      // Scene: x east from the western edge, z south from the northern edge, y up.
      const toScene = (p: { e: number; n: number; h: number }): Vector3 =>
        new Vector3(p.e - tile.minE, p.h, tile.minN + tile.size - p.n);
      const eye = toScene(pose.eye);
      camera.position.copy(eye);
      camera.up.set(0, 1, 0);
      camera.lookAt(toScene(pose.look));
      // v3.3.0: the field of view of the stage (narrower on very wide ones), everything loaded
      // within reach.
      camera.fov = (view.fov * 180) / Math.PI;
      camera.near = Math.max(20, view.distance * 0.1);
      camera.far = view.distance + tile.size * Math.SQRT2 + 4000;
      camera.updateProjectionMatrix();
      uniforms.uEye.value.copy(eye);
      uniforms.uSight.value = view.sight;
      const owl = { x: position.e - tile.minE, z: tile.minN + tile.size - position.n };
      for (const { mesh, levels, centre: c } of parts) {
        const distance = Math.hypot(c.x * tile.size - owl.x, c.z * tile.size - owl.z);
        const geometry = levels[levelOfDetail(distance, view.sight, frame.lodBias)]?.geometry;
        if (geometry && mesh.geometry !== geometry) mesh.geometry = geometry;
      }
      renderer.render(scene, camera);
    },
    resize(width: number, height: number, pixelRatio: number): void {
      if (disposed) return;
      // v3.3.0: the same size again changes nothing (setting it would empty the picture).
      const size = renderer.getSize(new Vector2());
      if (size.x === width && size.y === height && renderer.getPixelRatio() === pixelRatio) return;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.aspect = height > 0 ? width / height : 1;
      camera.updateProjectionMatrix();
    },
    stats: () => ({
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }),
    dispose(): void {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('webglcontextlost', lost);
      for (const { levels } of parts) for (const { geometry } of levels) geometry.dispose();
      picture?.texture.dispose();
      picture = null;
      dropPrevious();
      blank.dispose();
      uniforms.uHeights.value?.dispose();
      uniforms.uNormals.value?.dispose();
      uniforms.uHeights.value = null;
      uniforms.uNormals.value = null;
      material.dispose();
      scene.clear();
      renderer.renderLists.dispose();
      renderer.dispose();
      // Give the context back at once instead of waiting for the garbage collector.
      renderer.forceContextLoss();
      heightsInUse = null;
      altitude = null;
    },
  };
}
