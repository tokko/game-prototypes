// A skeleton as flat arrays: rest pose, parents, bind pose. Bones come parents first. All scales are 1.
import { mulQ, rotateV } from './flat.js';

/**
 * `joints` = [{ name, parent (index or -1), p: [x, y, z], q: [x, y, z, w], bindP, bindQ }], where bindP and
 * bindQ are the inverse of the bone's place in the bind pose. `roles` names hips, spine, chest and so on.
 */
export function makeRig(joints, roles) {
  const count = joints.length;
  const flat = (key, size) => Float32Array.from(joints.flatMap((j) => j[key].slice(0, size)));
  const names = joints.map((j) => j.name);
  const at = new Map(names.map((name, i) => [name, i]));
  const rig = {
    count, names, parents: Int16Array.from(joints, (j) => j.parent),
    restP: flat('p', 3), restQ: flat('q', 4), bindP: flat('bindP', 3), bindQ: flat('bindQ', 4),
    index: (name) => at.get(name) ?? -1,
    role: (name) => at.get(roles[name]) ?? -1,
  };
  rig.hips = rig.role('hips');
  return rig;
}

/** Is `bone` the bone `top` or below it? */
export function isBelow(rig, bone, top) {
  for (let b = bone; b >= 0; b = rig.parents[b]) if (b === top) return true;
  return false;
}

/**
 * A pose in the space of the character: `q` and `p` per bone. `turn` holds an extra turn per bone in that
 * space, used where `turned` is 1; the hips also swing around the root.
 */
export function makePose(rig) {
  return {
    q: new Float32Array(rig.count * 4), p: new Float32Array(rig.count * 3),
    turn: new Float32Array(rig.count * 4), turned: new Uint8Array(rig.count),
  };
}

export function placeBone(rig, i, local, hips, pose) {
  const up = rig.parents[i];
  const src = i === rig.hips && hips ? hips : rig.restP;
  const s = src === hips ? 0 : i * 3;
  if (up < 0) {
    pose.p[i * 3] = src[s];
    pose.p[i * 3 + 1] = src[s + 1];
    pose.p[i * 3 + 2] = src[s + 2];
    for (let c = 0; c < 4; c++) pose.q[i * 4 + c] = local[i * 4 + c];
  } else {
    rotateV(pose.q, up * 4, src[s], src[s + 1], src[s + 2], pose.p, i * 3);
    pose.p[i * 3] += pose.p[up * 3];
    pose.p[i * 3 + 1] += pose.p[up * 3 + 1];
    pose.p[i * 3 + 2] += pose.p[up * 3 + 2];
    mulQ(pose.q, up * 4, local, i * 4, pose.q, i * 4);
  }
  if (!pose.turned[i]) return;
  mulQ(pose.turn, i * 4, pose.q, i * 4, pose.q, i * 4);
  if (i === rig.hips) {
    const p = pose.p;
    rotateV(pose.turn, i * 4, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], p, i * 3);
  }
}

/** Local turns and the place of the hips to a pose in the space of the character. */
export function poseBones(rig, local, hips, pose) {
  for (let i = 0; i < rig.count; i++) placeBone(rig, i, local, hips, pose);
}

/** The matrices the vertex shader wants: pose times inverse bind pose. `out` has 16 floats per bone. */
export function boneMatrices(rig, pose, out) {
  const { bindP, bindQ } = rig;
  const { p, q } = pose;
  for (let i = 0; i < rig.count; i++) {
    const k = i * 4;
    const ax = q[k], ay = q[k + 1], az = q[k + 2], aw = q[k + 3];
    const bx = bindQ[k], by = bindQ[k + 1], bz = bindQ[k + 2], bw = bindQ[k + 3];
    const x = aw * bx + ax * bw + ay * bz - az * by;
    const y = aw * by - ax * bz + ay * bw + az * bx;
    const z = aw * bz + ax * by - ay * bx + az * bw;
    const w = aw * bw - ax * bx - ay * by - az * bz;
    const vx = bindP[i * 3], vy = bindP[i * 3 + 1], vz = bindP[i * 3 + 2];
    const tx = 2 * (ay * vz - az * vy), ty = 2 * (az * vx - ax * vz), tz = 2 * (ax * vy - ay * vx);
    const o = i * 16;
    out[o] = 1 - 2 * (y * y + z * z);
    out[o + 1] = 2 * (x * y + z * w);
    out[o + 2] = 2 * (x * z - y * w);
    out[o + 3] = 0;
    out[o + 4] = 2 * (x * y - z * w);
    out[o + 5] = 1 - 2 * (x * x + z * z);
    out[o + 6] = 2 * (y * z + x * w);
    out[o + 7] = 0;
    out[o + 8] = 2 * (x * z + y * w);
    out[o + 9] = 2 * (y * z - x * w);
    out[o + 10] = 1 - 2 * (x * x + y * y);
    out[o + 11] = 0;
    out[o + 12] = vx + aw * tx + ay * tz - az * ty + p[i * 3];
    out[o + 13] = vy + aw * ty + az * tx - ax * tz + p[i * 3 + 1];
    out[o + 14] = vz + aw * tz + ax * ty - ay * tx + p[i * 3 + 2];
    out[o + 15] = 1;
  }
}
