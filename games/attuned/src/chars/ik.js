// Feet on uneven ground: each ankle follows the height of the ground below it, the knee bends in the plane
// it already has. Works on a pose in the space of the character. No Three.js.
import { betweenQ, mulQ } from './flat.js';
import { placeBone, isBelow } from './rig.js';

const delta = new Float32Array(4);

/** The bones of one leg: hip joint, knee, ankle and everything below the ankle. */
export function legOf(rig, side) {
  const hip = rig.role(`upperLeg${side}`);
  const ankle = rig.role(`foot${side}`);
  if (hip < 0 || ankle < 0) return null;
  return {
    hip, knee: rig.role(`lowerLeg${side}`), ankle,
    below: rig.names.map((_, i) => i).filter((i) => i !== ankle && isBelow(rig, i, ankle)),
  };
}

function aim(pose, bone, ax, ay, az, bx, by, bz) {
  const a = 1 / (Math.hypot(ax, ay, az) || 1);
  const b = 1 / (Math.hypot(bx, by, bz) || 1);
  betweenQ(ax * a, ay * a, az * a, bx * b, by * b, bz * b, delta, 0);
  mulQ(delta, 0, pose.q, bone * 4, pose.q, bone * 4);
}

/** Moves the ankle up by `lift` metres and tilts the foot by the slope (rise per metre along x and z). */
export function liftFoot(rig, leg, pose, local, lift, slopeX, slopeZ) {
  const { p } = pose;
  const h = leg.hip * 3;
  const k = leg.knee * 3;
  const a = leg.ankle * 3;
  const kx = p[k] - p[h], ky = p[k + 1] - p[h + 1], kz = p[k + 2] - p[h + 2];
  const ax = p[a] - p[h], ay = p[a + 1] - p[h + 1], az = p[a + 2] - p[h + 2];
  const thigh = Math.hypot(kx, ky, kz);
  const shin = Math.hypot(ax - kx, ay - ky, az - kz);
  let tx = ax, ty = ay + lift, tz = az;
  const want = Math.hypot(tx, ty, tz);
  const reach = Math.min(Math.max(want, Math.abs(thigh - shin) * 1.05), (thigh + shin) * 0.998);
  tx *= reach / want;
  ty *= reach / want;
  tz *= reach / want;

  // The side the knee points to, square to the new line from hip to ankle.
  const ux = tx / reach, uy = ty / reach, uz = tz / reach;
  const old = (kx * ax + ky * ay + kz * az) / (ax * ax + ay * ay + az * az);
  let sx = kx - ax * old, sy = ky - ay * old, sz = kz - az * old;
  const along = sx * ux + sy * uy + sz * uz;
  sx -= ux * along;
  sy -= uy * along;
  sz -= uz * along;
  const side = Math.hypot(sx, sy, sz) || 1;
  const d = (thigh * thigh - shin * shin + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(thigh * thigh - d * d, 0)) / side;
  const nx = ux * d + sx * out, ny = uy * d + sy * out, nz = uz * d + sz * out;

  aim(pose, leg.hip, kx, ky, kz, nx, ny, nz);
  aim(pose, leg.knee, ax - kx, ay - ky, az - kz, tx - nx, ty - ny, tz - nz);
  aim(pose, leg.ankle, 0, 1, 0, -slopeX, 1, -slopeZ);
  p[k] = p[h] + nx;
  p[k + 1] = p[h + 1] + ny;
  p[k + 2] = p[h + 2] + nz;
  p[a] = p[h] + tx;
  p[a + 1] = p[h + 1] + ty;
  p[a + 2] = p[h + 2] + tz;
  for (const bone of leg.below) placeBone(rig, bone, local, null, pose);
}
