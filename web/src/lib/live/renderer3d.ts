/**
 * v3.1.0: drawing the 3D live view with WebGL (three.js, SPEC 8.14). Loaded only when the 3D
 * view is shown (its own chunk, delivered by the instance – no CDN). The terrain of a picture
 * piece is a set of chunk meshes whose heights come from a texture; the satellite picture of the
 * piece lies on it pixel for pixel (both in the grid of the mosaic, EPSG:3035), shaded gently by
 * the slopes, hazy in the distance. Geometries are built once and serve every piece; a new piece
 * replaces only its three textures. `dispose()` gives back everything on the graphics card and
 * ends the WebGL context.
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
  WebGLRenderer,
} from 'three';
import { LIVE_3D } from '@posteulen/shared/constants.ts';
import {
  cameraPose,
  levelOfDetail,
  owlAltitude,
  viewCentre,
  type Altitude,
  type ViewGeometry,
} from '@posteulen/shared/live/camera.ts';
import { heightAt, packedNormals, type HeightGrid } from '@posteulen/shared/live/terrain.ts';
import type { Tile } from '@posteulen/shared/live/live.ts';
import type { GridPoint } from '@posteulen/shared/live/laea.ts';
import { chunkData } from './chunks.ts';

/** What one frame of the 3D view needs. */
export interface Scene3d {
  readonly tile: Tile;
  readonly picture: ImageBitmap;
  readonly heights: HeightGrid;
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

const VERTEX = /* glsl */ `
uniform highp sampler2D uHeights;
uniform float uGridSize;
uniform float uSize;
uniform float uExaggeration;
uniform float uSkirt;
varying vec2 vUv;
varying vec3 vWorld;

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
  float h = heightAt(vUv) * uExaggeration - position.y * uSkirt;
  vWorld = vec3(vUv.x * uSize, h, vUv.y * uSize);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uPicture;
uniform sampler2D uNormals;
uniform vec3 uLight;
uniform float uShading;
uniform vec3 uHaze;
uniform float uHazeStrength;
uniform vec3 uEye;
uniform float uSight;
uniform vec2 uCentre;
uniform float uRadius;
varying vec2 vUv;
varying vec3 vWorld;

void main() {
  vec3 colour = texture2D(uPicture, vUv).rgb;
  vec3 normal = normalize(texture2D(uNormals, vUv).rgb * 2.0 - 1.0);
  // Gentle: flat ground keeps the brightness of the picture, slopes a little lighter or darker.
  float flatLight = max(uLight.y, 0.2);
  float shade = 1.0 + uShading * (max(dot(normal, uLight), 0.0) - flatLight) / flatLight;
  colour *= clamp(shade, 0.65, 1.25);
  float far = smoothstep(uSight * 0.45, uSight * 1.7, distance(vWorld, uEye)) * uHazeStrength;
  float edge = smoothstep(uRadius * 0.9, uRadius, distance(vWorld.xz, uCentre));
  gl_FragColor = vec4(mix(colour, uHaze, max(far, edge)), 1.0);
}
`;

/** Is WebGL 2 there and not only in software? Tested on a canvas of its own, freed at once. */
export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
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
  const uniforms = {
    uHeights: { value: null as DataTexture | null },
    uNormals: { value: null as DataTexture | null },
    uPicture: { value: null as Texture | null },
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
    uCentre: { value: new Vector2() },
    uRadius: { value: 8000 },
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

  let current: { tile: Tile; picture: ImageBitmap; heights: HeightGrid } | null = null;
  let altitude: Altitude | null = null;
  let disposed = false;

  function setTile(tile: Tile, picture: ImageBitmap, heights: HeightGrid): void {
    if (current?.tile === tile && current.picture === picture && current.heights === heights)
      return;
    const max = Math.min(LIVE_3D.MAX_TEXTURE_PX, renderer.capabilities.maxTextureSize);
    if (picture.width > max || picture.height > max) throw new Error('texture_too_large');
    uniforms.uPicture.value?.dispose();
    uniforms.uHeights.value?.dispose();
    uniforms.uNormals.value?.dispose();
    const texture = new Texture(picture);
    texture.flipY = false;
    texture.wrapS = ClampToEdgeWrapping;
    texture.wrapT = ClampToEdgeWrapping;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    const size = heights.size;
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
    uniforms.uPicture.value = texture;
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
    current = { tile, picture, heights };
  }

  return {
    draw(frame: Scene3d): void {
      if (disposed) return;
      setTile(frame.tile, frame.picture, frame.heights);
      const { tile, heights, view, position, heading } = frame;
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
      camera.near = Math.max(20, view.distance * 0.1);
      camera.far = view.distance + view.radius * 2 + 4000;
      camera.updateProjectionMatrix();
      const centre = viewCentre(position, heading, view);
      uniforms.uEye.value.copy(eye);
      uniforms.uSight.value = view.sight;
      uniforms.uCentre.value.set(centre.e - tile.minE, tile.minN + tile.size - centre.n);
      uniforms.uRadius.value = view.radius;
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
      uniforms.uPicture.value?.dispose();
      uniforms.uHeights.value?.dispose();
      uniforms.uNormals.value?.dispose();
      uniforms.uPicture.value = null;
      uniforms.uHeights.value = null;
      uniforms.uNormals.value = null;
      material.dispose();
      scene.clear();
      renderer.renderLists.dispose();
      renderer.dispose();
      // Give the context back at once instead of waiting for the garbage collector.
      renderer.forceContextLoss();
      current = null;
      altitude = null;
    },
  };
}
