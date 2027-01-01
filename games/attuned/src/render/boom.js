// The places the follow camera may take (VISUAL.md 3.3 and 8.6): behind whoever it follows, clear of
// walls and ground, and the witness view of a ritual. No Three.js, so that the tests can ask it.
// A pose is { x, y, z, yaw, pitch, fov }: radians, fov in degrees, pitch negative looking down.
import { angleDelta, clamp, damp, lerp, smoothstep, wrapAngle } from '../core/math.js';

const DEG = Math.PI / 180;
const RADIUS = 0.25;               // room the lens needs
const TRUNK = 0.9;                 // round things thinner than this break up in the paint shader instead
const LEAST = 0.55;                // share of its distance the camera keeps by rising when it cannot go back
const SIDE = 0.9;                  // share of the free room that the shoulder offset uses
const FEET = 0.92;                 // how far down the frame the feet may slide, in halves of its height
const RETURN = 1.5;                // seconds from the witness view back to the fight

export const createPose = () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 50 });

export function createBoom({ world, tuning }) {
  const T = tuning.camera;
  const { breath } = tuning.ritual;
  const statics = world.colliders?.() ?? [];
  const hit = { t: 0, colliderId: 0 };
  const lens = { x: 0, y: 0, z: 0 };
  let arm = 1;
  let side = 1;

  /** Share of the straight way from `a` to a point that is free of ground, walls and big rocks. */
  function free(a, x, y, z) {
    const flat = Math.max(0.01, Math.hypot(x - a.x, z - a.z));
    let room = RADIUS;
    let from = 0;
    while (from < 1) {
      if (!world.segmentHit(lerp(a.x, x, from), lerp(a.y, y, from), lerp(a.z, z, from), x, y, z, room, hit)) return 1;
      const t = lerp(from, 1, hit.t);
      const solid = statics[hit.colliderId - 1];
      if (solid?.type === 'circle' && solid.r < TRUNK) from = t + ((solid.r + room) * 2 + 0.01) / flat;
      else if (t > 0) return Math.max(0, t - (RADIUS - room) / flat);
      else if (room > 0) room = 0;       // squeezed against a wall: measure from its surface
      else return 1;                     // the view was slid into a building; nowhere is better
    }
    return 1;
  }

  /** In within the spring's time, but never slower than somebody walks backwards; out at leisure. */
  const settle = (now, to, dt, snap) => (snap ? to : now > to ? Math.max(to, now - dt / T.spring) : damp(now, to, 4, dt));

  /** Moves `out` along the free part of the way to `lens`, and up where that ends too close. */
  function stand(from, share, least, out) {
    out.x = lerp(from.x, lens.x, share);
    out.z = lerp(from.z, lens.z, share);
    const flat = Math.hypot(out.x - from.x, out.z - from.z);
    out.y = Math.max(lerp(from.y, lens.y, share), from.y + Math.sqrt(Math.max(0, least * least - flat * flat)));
  }

  /**
   * Behind and above the chest `from`, looking along `yaw` over `goal`, which follows it softly.
   * `pivot` receives the point in the middle of the picture.
   */
  function follow({ from, feet, goal, yaw, pitch, fov, distance, lift, ahead, shoulder }, dt, snap, out, pivot) {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const room = shoulder > 0.01 ? free(from, from.x - cos * shoulder, from.y, from.z + sin * shoulder) : 1;
    side = settle(side, room < 1 ? room * SIDE : 1, dt, snap);
    pivot.x = goal.x + sin * ahead - cos * shoulder * side;
    pivot.y = goal.y + lift;
    pivot.z = goal.z + cos * ahead + sin * shoulder * side;

    const back = Math.cos(pitch) * distance;
    lens.x = pivot.x - sin * back;
    lens.z = pivot.z - cos * back;
    const height = pivot.y - Math.sin(pitch) * distance;
    lens.y = Math.max(height, world.groundY(lens.x, lens.z) + T.ground);
    arm = settle(arm, free(from, lens.x, lens.y, lens.z), dt, snap);
    stand(from, arm, distance * LEAST, out);

    // Where the camera is close and high it looks down far enough to keep the feet in the picture.
    const below = (y, x, z) => Math.atan2(y - feet, Math.max(0.01, (from.x - x) * sin + (from.z - z) * cos));
    const reach = Math.max(FEET * fov * 0.5 * DEG, below(height, lens.x, lens.z) + pitch);
    out.pitch = Math.min(pitch, reach - below(out.y, out.x, out.z));
    out.yaw = yaw;
    out.fov = fov;
  }

  /** Low and wide behind the caster, on the line from the footprint through him; `yaw` decides at his feet. */
  function witness(from, feet, centre, yaw, out) {
    let dx = from.x - centre.x;
    let dz = from.z - centre.z;
    const d = Math.hypot(dx, dz);
    dx = d < 1 ? -Math.sin(yaw) : dx / d;
    dz = d < 1 ? -Math.cos(yaw) : dz / d;
    lens.x = from.x + dx * T.witness.back;
    lens.z = from.z + dz * T.witness.back;
    lens.y = Math.max(feet + T.witness.up, world.groundY(lens.x, lens.z) + T.ground);
    stand(from, free(from, lens.x, lens.y, lens.z), T.witness.back * LEAST, out);
    const top = world.groundY(centre.x, centre.z) + d * T.witness.raise;
    out.yaw = Math.atan2(-dx, -dz);
    out.pitch = Math.atan2(top - out.y, Math.hypot(centre.x - out.x, centre.z - out.z));
    out.fov = T.witness.fovDeg;
  }

  /**
   * Share of the witness view, 0 to 1: it arrives while the ritual gathers, stands still for the held
   * breath and the strike, and leaves slowly. `at` is the share a frame ago, before easing.
   */
  function release(ritual, now, dt, at) {
    if (ritual?.phase === 'striking') return 1;
    if (ritual?.phase === 'gathering') return clamp((now - ritual.t0) / (ritual.until - ritual.t0 - breath), 0, 1);
    return Math.max(0, at - dt / RETURN);
  }

  return { follow, witness, release };
}

/**
 * How far the lens of `pose` has to turn so that a point appears at (`left`, `top`), both as shares of the
 * frame from its upper left corner. Without `top` the point keeps its height in the frame.
 */
export function turnTo(pose, aspect, point, left, top, out) {
  const dx = point.x - pose.x;
  const dy = point.y - pose.y;
  const dz = point.z - pose.z;
  const half = Math.tan(pose.fov * DEG * 0.5);
  const right = (left * 2 - 1) * half * aspect;       // in the picture, for a depth of 1
  let up = (1 - (top ?? 0) * 2) * half;
  if (top === undefined) {
    const flat = dx * Math.sin(pose.yaw) + dz * Math.cos(pose.yaw);
    const [sin, cos] = [Math.sin(pose.pitch), Math.cos(pose.pitch)];
    up = (dy * cos - flat * sin) / (flat * cos + dy * sin);
  }
  const climb = dy / Math.hypot(dx, dy, dz);
  const pitch = Math.asin(clamp((climb * Math.hypot(right, up, 1)) / Math.hypot(up, 1), -1, 1)) - Math.atan(up);
  const ahead = Math.cos(pitch) - up * Math.sin(pitch);
  out.yaw = angleDelta(pose.yaw, Math.atan2(dx, dz) + Math.atan2(right, ahead));
  out.pitch = pitch - pose.pitch;
  return out;
}

/** From pose `a` to `b` on an arc round `centre`, so that the way never leads through who stands there. */
export function blend(a, b, share, centre, out) {
  const k = smoothstep(0, 1, share);
  const turnA = Math.atan2(a.x - centre.x, a.z - centre.z);
  const turnB = Math.atan2(b.x - centre.x, b.z - centre.z);
  const turn = turnA + angleDelta(turnA, turnB) * k;
  const far = lerp(Math.hypot(a.x - centre.x, a.z - centre.z), Math.hypot(b.x - centre.x, b.z - centre.z), k);
  out.x = centre.x + Math.sin(turn) * far;
  out.z = centre.z + Math.cos(turn) * far;
  out.y = lerp(a.y, b.y, k);
  out.yaw = wrapAngle(a.yaw + angleDelta(a.yaw, b.yaw) * k);
  out.pitch = lerp(a.pitch, b.pitch, k);
  out.fov = lerp(a.fov, b.fov, k);
}
