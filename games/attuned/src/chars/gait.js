// How the legs follow the ground: phase locked to the distance on screen, hips towards the course, legs in
// reverse when the character backs away. No Three.js.
import { angleDelta, clamp, damp, smoothstep } from '../core/math.js';

const DEG = Math.PI / 180;
const HIP_MAX = 100 * DEG;
const BACKWARDS = { on: 112 * DEG, off: 104 * DEG, maxSpeed: 3 };
const TELEPORT = 2.5;            // metres in one frame

export function createGait({ walk, run, swim = null }) {
  const stride = (clip) => clip.speed * clip.dur;
  const feet = ['footL', 'footR'].map((name) => (walk.at[name] ?? 0) / walk.dur);
  const gait = {
    phase: 0, moving: 0, running: 0, swimming: 0, speed: 0, hip: 0, backwards: false, jumped: false,
    /** Feet that touched the ground in the last update: bit 1 left, bit 2 right. */
    steps: 0,
  };
  let lastX = null;
  let lastZ = 0;

  /** `free` is false while a full-body clip owns the legs. */
  gait.update = ({ x, z, yaw, moveYaw, speed, swimming, free, dt }) => {
    const dx = lastX === null ? 0 : x - lastX;
    const dz = lastX === null ? 0 : z - lastZ;
    const moved = Math.hypot(dx, dz);
    gait.jumped = lastX === null || moved > TELEPORT;
    lastX = x;
    lastZ = z;
    gait.steps = 0;
    if (dt <= 0) return;
    // Whoever is pushed has no speed of his own: he slides and does not walk.
    const own = gait.jumped ? 0 : Math.min(moved / dt, speed * 1.25);
    gait.speed = damp(gait.speed, own, 18, dt);
    const v = gait.speed;
    gait.moving = smoothstep(0.08, 0.7, v);
    gait.running = clamp((v - walk.speed) / (run.speed - walk.speed), 0, 1);
    gait.swimming = damp(gait.swimming, swimming ? 1 : 0, 8, dt);
    if (Math.abs(gait.swimming - (swimming ? 1 : 0)) < 0.01) gait.swimming = swimming ? 1 : 0;

    const off = angleDelta(yaw, moveYaw);
    if (gait.moving > 0.05 && free) {
      gait.backwards = Math.abs(off) > (gait.backwards ? BACKWARDS.off : BACKWARDS.on);
      const course = gait.backwards ? angleDelta(Math.PI, off) : off;
      gait.hip = damp(gait.hip, clamp(course, -HIP_MAX, HIP_MAX), 14, dt);
    } else {
      gait.hip = damp(gait.hip, 0, 10, dt);
    }
    if (gait.jumped) return;

    if (gait.swimming > 0 && swim) {
      // Treading water: the stroke never stops, it only slows down.
      gait.phase += (0.45 + Math.min(moved / dt, 4) / stride(swim) * 0.55) * dt;
    } else {
      const along = Math.max(dx * Math.sin(moveYaw) + dz * Math.cos(moveYaw), 0);
      const step = stride(walk) + (stride(run) - stride(walk)) * gait.running;
      const way = gait.backwards ? -Math.min(along, BACKWARDS.maxSpeed * dt) : along;
      const before = gait.phase;
      gait.phase += Math.min(way, own * dt * 1.5) / step;
      if (gait.moving > 0.3 && free) {
        feet.forEach((at, i) => { if (Math.floor(gait.phase - at) !== Math.floor(before - at)) gait.steps |= 1 << i; });
      }
    }
    gait.phase -= Math.floor(gait.phase);
  };
  return gait;
}
