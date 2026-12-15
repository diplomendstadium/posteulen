/**
 * v3.1.0: the camera of the 3D live view (SPEC 8.14) – pure functions with the time passed in.
 * The player looks over the owl's shoulder: tilted 35° from the vertical, the direction of flight
 * up, the owl a little below the middle of the screen. Only the picture changes – route, speed
 * and times of the flight stay exactly as the game computes them (`trackAt`, `motionAt`).
 *
 * The owl's height above the ground is drawn only: it looks ahead along its way, climbs in good
 * time before a mountain (at most `CLIMB_SLOPE` metres per metre ahead), glides down into the
 * valley afterwards, never sinks below `OWL_MIN_CLEARANCE_M` above the ground, and its changes are
 * damped (critically damped spring, independent of the frame rate). The camera follows the owl at
 * a fixed distance and keeps clear of the ground below it.
 *
 * Grid coordinates: easting `e` and northing `n` in metres (EPSG:3035); headings in radians
 * clockwise from grid north; heights in metres as drawn (terrain already exaggerated).
 */
import { LIVE_3D } from '../constants.ts';
import type { GridPoint } from './laea.ts';

const RAD = Math.PI / 180;

/** The fixed geometry of the view for a stage of this size. */
export interface ViewGeometry {
  /** Sight distance ahead of the owl (metres, at the top edge of the screen). */
  readonly sight: number;
  /** Ground behind the owl down to the bottom edge of the screen (metres). */
  readonly behind: number;
  /** Distance camera → owl (metres). */
  readonly distance: number;
  /** Angle of the ray camera → owl from the vertical (radians). */
  readonly rayTilt: number;
  /** Tilt of the camera's axis from the vertical, vertical field of view (radians). */
  readonly tilt: number;
  readonly fov: number;
  /**
   * The circle around which the terrain and the picture must be there: its centre lies `ahead`
   * metres in front of the owl, `radius` metres wide. Beyond it, the haze is complete.
   */
  readonly ahead: number;
  readonly radius: number;
}

/**
 * Sight distance for a stage (CSS pixels): 10 km on tall phone screens, 6 km on wide ones (a wide
 * screen sees much more to the sides) – `quality` 0 (best) to 2 takes off up to a fifth.
 */
function aspectOf(width: number, height: number): number {
  return height > 0 && width > 0 ? width / height : 1;
}

export function sightDistance(width: number, height: number, quality = 0): number {
  const aspect = aspectOf(width, height);
  const share = Math.max(0, Math.min(1, (aspect - 0.6) / 1.0));
  const sight = LIVE_3D.SIGHT_MAX_M - share * (LIVE_3D.SIGHT_MAX_M - LIVE_3D.SIGHT_MIN_M);
  const reduced = sight * (1 - 0.1 * Math.max(0, Math.min(2, quality)));
  return Math.max(LIVE_3D.SIGHT_MIN_M, Math.min(LIVE_3D.SIGHT_MAX_M, reduced));
}

/** The geometry of camera and haze for a stage of this size (CSS pixels). */
export function viewGeometry(width: number, height: number, quality = 0): ViewGeometry {
  const sight = sightDistance(width, height, quality);
  const tilt = LIVE_3D.CAMERA_TILT_DEG * RAD;
  const fov = LIVE_3D.CAMERA_FOV_DEG * RAD;
  // The owl a little below the middle: its ray is this much steeper than the axis.
  const below = Math.atan((LIVE_3D.OWL_SCREEN_Y - 0.5) * 2 * Math.tan(fov / 2));
  const rayTilt = tilt - below;
  const top = Math.tan(tilt + fov / 2);
  const ground = LIVE_3D.OWL_CLEARANCE_M;
  // Far edge: (distance · cos(ray) + ground) · tan(top) − distance · sin(ray) = sight.
  const distance = (sight - ground * top) / (Math.cos(rayTilt) * top - Math.sin(rayTilt));
  const eyeHeight = distance * Math.cos(rayTilt) + ground;
  const back = distance * Math.sin(rayTilt);
  const behind = Math.max(0, back - eyeHeight * Math.tan(tilt - fov / 2));
  // What the screen shows of the ground: a trapezoid from `behind` to `sight`, as wide as the
  // horizontal field of view at the depth of its near and far edge (wide screens see far to the
  // sides). The circle is the smallest around it – so its edge stays off the screen.
  // Half the width at depth d (along the axis) is d · aspect · tan(fov/2).
  const side = aspectOf(width, height) * Math.tan(fov / 2) * Math.cos(fov / 2);
  const wideFar = (eyeHeight / Math.cos(tilt + fov / 2)) * side;
  const wideNear = (eyeHeight / Math.cos(tilt - fov / 2)) * side;
  const ahead = Math.max(
    0,
    Math.min(
      sight,
      (wideFar ** 2 - wideNear ** 2 + sight ** 2 - behind ** 2) / (2 * (sight + behind)),
    ),
  );
  const margin = 400;
  const radius = Math.min(
    LIVE_3D.VIEW_RADIUS_MAX_M,
    Math.max(Math.hypot(wideFar, sight - ahead), Math.hypot(wideNear, behind + ahead)) + margin,
  );
  return { sight, behind, distance, rayTilt, tilt, fov, ahead, radius };
}

/** Where the circle of the view lies for an owl at `owl` flying towards `heading`. */
export function viewCentre(owl: GridPoint, heading: number, view: ViewGeometry): GridPoint {
  return { e: owl.e + Math.sin(heading) * view.ahead, n: owl.n + Math.cos(heading) * view.ahead };
}

/** Height of the ground (drawn, metres) at a grid point. */
export type GroundAt = (e: number, n: number) => number;

/**
 * The height the owl is heading for: ahead of it the ground plus clearance, minus what it can
 * still climb on the way there; behind it nothing between camera and owl.
 */
export function targetAltitude(
  ground: GroundAt,
  owl: GridPoint,
  heading: number,
  speed: number,
  view: ViewGeometry,
): number {
  const de = Math.sin(heading);
  const dn = Math.cos(heading);
  const lookahead = Math.max(
    LIVE_3D.LOOKAHEAD_MIN_M,
    Math.max(0, speed) * LIVE_3D.LOOKAHEAD_SECONDS,
  );
  let target = ground(owl.e, owl.n) + LIVE_3D.OWL_CLEARANCE_M;
  for (let d = 100; d <= lookahead; d += 100) {
    for (const side of [-150, 0, 150]) {
      const e = owl.e + de * d + dn * side;
      const n = owl.n + dn * d - de * side;
      target = Math.max(target, ground(e, n) + LIVE_3D.OWL_CLEARANCE_M - LIVE_3D.CLIMB_SLOPE * d);
    }
  }
  // Behind the owl, the ray to the camera rises 1/tan(ray) metres per metre: no ridge across it.
  const rise = 1 / Math.tan(view.rayTilt);
  const back = view.distance * Math.sin(view.rayTilt);
  for (let x = 200; x <= back; x += 300) {
    target = Math.max(target, ground(owl.e - de * x, owl.n - dn * x) + 50 - x * rise);
  }
  return target;
}

/** The damped height of the owl: where it is and how fast it climbs (metres per second). */
export interface Altitude {
  readonly height: number;
  readonly climb: number;
}

/**
 * One step of the damped height towards `target` over `elapsedMs` (exact solution of a critically
 * damped spring, so any frame rate gives the same path), never below `floor`.
 */
export function stepAltitude(
  state: Altitude,
  target: number,
  floor: number,
  elapsedMs: number,
): Altitude {
  const t = Math.max(0, elapsedMs) / 1000;
  const omega = 2000 / LIVE_3D.ALTITUDE_SMOOTH_MS;
  const x0 = state.height - target;
  const k = state.climb + omega * x0;
  const decay = Math.exp(-omega * t);
  let height = target + (x0 + k * t) * decay;
  let climb = (state.climb - omega * k * t) * decay;
  if (height < floor) {
    height = floor;
    climb = Math.max(0, climb);
  }
  return { height, climb };
}

/**
 * The owl's drawn height for this frame: towards `targetAltitude`, damped, never closer to the
 * ground below it than `OWL_MIN_CLEARANCE_M` (`previous` null: the first frame, at once there).
 */
export function owlAltitude(
  previous: Altitude | null,
  ground: GroundAt,
  owl: GridPoint,
  heading: number,
  speed: number,
  view: ViewGeometry,
  elapsedMs: number,
): Altitude {
  const floor = ground(owl.e, owl.n) + LIVE_3D.OWL_MIN_CLEARANCE_M;
  const target = targetAltitude(ground, owl, heading, speed, view);
  return previous === null
    ? { height: Math.max(target, floor), climb: 0 }
    : stepAltitude(previous, target, floor, elapsedMs);
}

/** Position of camera and the point it looks at (grid metres, drawn height). */
export interface Pose {
  readonly eye: { readonly e: number; readonly n: number; readonly h: number };
  readonly look: { readonly e: number; readonly n: number; readonly h: number };
}

/**
 * Camera behind and above the owl on the ray through the owl's place on the screen, the axis
 * tilted by 35°. If the ground below the camera comes too close, the camera moves back along the
 * same ray – the owl stays where it is on the screen.
 */
export function cameraPose(
  owl: GridPoint,
  height: number,
  heading: number,
  view: ViewGeometry,
  ground: GroundAt,
): Pose {
  const de = Math.sin(heading);
  const dn = Math.cos(heading);
  const sinRay = Math.sin(view.rayTilt);
  const cosRay = Math.cos(view.rayTilt);
  let distance = view.distance;
  let eye = { e: 0, n: 0, h: 0 };
  for (let i = 0; i < 6; i++) {
    eye = {
      e: owl.e - de * distance * sinRay,
      n: owl.n - dn * distance * sinRay,
      h: height + distance * cosRay,
    };
    const lack = ground(eye.e, eye.n) + LIVE_3D.CAMERA_CLEARANCE_M - eye.h;
    if (lack <= 0) break;
    distance += lack / cosRay + 50;
  }
  const reach = 1000;
  return {
    eye,
    look: {
      e: eye.e + de * Math.sin(view.tilt) * reach,
      n: eye.n + dn * Math.sin(view.tilt) * reach,
      h: eye.h - Math.cos(view.tilt) * reach,
    },
  };
}

/**
 * Level of detail of a chunk (0 = finest) from its distance to the owl relative to the sight
 * distance; `bias` (0–2) coarsens everything when the device is slow.
 */
export function levelOfDetail(distance: number, sight: number, bias = 0): number {
  const [near, middle] = LIVE_3D.LOD_DISTANCES;
  const level = distance < sight * near ? 0 : distance < sight * middle ? 1 : 2;
  return Math.min(LIVE_3D.LOD_SEGMENTS.length - 1, level + Math.max(0, Math.round(bias)));
}
