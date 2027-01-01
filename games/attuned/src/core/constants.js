// Conventions of ARCHITECTURE.md 1: metres, seconds, radians, +Y up, +X east, +Z south.
import { wrapAngle } from './math.js';

export const TICK = 60;
export const DT = 1 / TICK;
export const WORLD = Object.freeze({ half: 250, lakeY: 0 });
export const SUN_DIR = Object.freeze({ x: -0.959, y: 0.122, z: -0.257 });      // towards the sun
export const SHADOW_DIR = Object.freeze({ x: -0.896, y: 0.375, z: -0.240 });   // same bearing, 22 degrees up

/** Map position (east, north) in metres from the south-west corner to world x, z. */
export const fromMap = (E, N) => ({ x: E - WORLD.half, z: WORLD.half - N });

/** Compass bearing in degrees (clockwise from north) to a yaw. */
export const yawFromBearing = (deg) => wrapAngle(Math.PI - (deg * Math.PI) / 180);

/** Unit vector a character with this yaw faces. */
export function forward(yaw, out = { x: 0, y: 0, z: 0 }) {
  out.x = Math.sin(yaw);
  out.y = 0;
  out.z = Math.cos(yaw);
  return out;
}
