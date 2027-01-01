// Hair, cloth and charms: every bone's tip is a point on a damped spring that wants to be where the clip
// puts it. The points travel with the character and feel his turns, the wind, and a capped share of his
// change of speed: a dash of 90 m/s must not throw the cloth over his head. Then the bone is turned towards
// the point. Cloth over the hips hardly swings inwards, and two capsules keep it outside the thighs.
// No Three.js.
import { betweenQ, mulConjQ, mulQ, rotateV } from './flat.js';
import { makePose, placeBone } from './rig.js';

const STEP = 1 / 60;
const INWARDS = 0.08;            // how far, as a share of its length, cloth over the hips may swing towards them
const FELT = { speed: 6, pull: 9 };       // m/s and m/s²: the most that cloth notices of the character's own way
const tip = new Float32Array(3);
const delta = new Float32Array(4);
const rest = new Float32Array(3);
const way = new Float32Array(4);
const clip = new Float32Array(3);
const along = new Float32Array(3);
const away = new Float32Array(2);

/** Leaves in `way` the vector from the line between two bones to a point, and its length. */
function towards(pose, [a, b], x, y, z) {
  const ax = pose.p[a * 3], ay = pose.p[a * 3 + 1], az = pose.p[a * 3 + 2];
  const dx = pose.p[b * 3] - ax, dy = pose.p[b * 3 + 1] - ay, dz = pose.p[b * 3 + 2] - az;
  const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0), 1);
  way[0] = x - ax - dx * t;
  way[1] = y - ay - dy * t;
  way[2] = z - az - dz * t;
  way[3] = Math.hypot(way[0], way[1], way[2]);
}

/** Puts a vector into `along` at length 1. */
function aim(x, y, z) {
  const k = 1 / (Math.hypot(x, y, z) || 1);
  along[0] = x * k;
  along[1] = y * k;
  along[2] = z * k;
}

/** Turns the direction `along` back to at most `limit` radians from the direction `clip`. */
function keepNear(limit) {
  const dot = along[0] * clip[0] + along[1] * clip[1] + along[2] * clip[2];
  const near = Math.cos(limit);
  if (dot >= near) return;
  for (let c = 0; c < 3; c++) along[c] -= clip[c] * dot;
  const k = Math.sin(limit) / (Math.hypot(along[0], along[1], along[2]) || 1);
  for (let c = 0; c < 3; c++) along[c] = along[c] * k + clip[c] * near;
}

/** Takes back what turns the direction `along` from `clip` against `away`, towards the body. */
function keepOut() {
  const inwards = -((along[0] - clip[0]) * away[0] + (along[2] - clip[2]) * away[1]) - INWARDS;
  if (inwards > 0) aim(along[0] + away[0] * inwards, along[1], along[2] + away[1] * inwards);
}

/**
 * `groups` = [{ bones: [[name, name, ...], ...], stiffness, damping, gravity, air, swing, thighs?, over? }].
 * `air` is how much of the wind (and of the wind of his own speed) a tip takes up per second, `swing` how
 * far in radians a bone may turn away from where the clip has it.
 * `thighs` = [[from, to], ...] bone names of the capsules, radius in metres. Cloth that hangs closer than
 * that at rest keeps its own distance; `over` is how much further out a group lies, on top of the cloth.
 */
export function createSprings(rig, groups, { thighs = [], radius = 0.14 } = {}) {
  const links = [];
  for (const group of groups) {
    for (const chain of group.bones) {
      const bones = chain.map(rig.index).filter((i) => i >= 0);
      bones.forEach((bone, n) => {
        const next = bones[n + 1] ?? bone;
        const length = Math.hypot(rig.restP[next * 3], rig.restP[next * 3 + 1], rig.restP[next * 3 + 2]) || 0.12;
        links.push({ bone, root: bones[0], length, group });
      });
    }
  }
  const at = new Float32Array(links.length * 3);
  const speed = new Float32Array(links.length * 3);
  const goal = new Float32Array(links.length * 3);
  const local = new Float32Array(links.length * 4);
  const capsules = thighs.map(([a, b]) => [rig.index(a), rig.index(b)]).filter(([a, b]) => a >= 0 && b >= 0);
  const still = makePose(rig);
  for (let i = 0; i < rig.count; i++) placeBone(rig, i, rig.restQ, null, still);
  // Where gravity points in each bone's parent when the character stands at rest: that pull is in the clip.
  const restDown = new Float32Array(links.length * 3);
  const reach = new Float32Array(links.length);
  links.forEach((link, n) => {
    const up = Math.max(rig.parents[link.bone], 0) * 4;
    const inverse = [-still.q[up], -still.q[up + 1], -still.q[up + 2], still.q[up + 3]];
    rotateV(inverse, 0, 0, -1, 0, restDown, n * 3);
    const i = link.bone * 3;
    rotateV(still.q, link.bone * 4, 0, link.length, 0, rest, 0);
    const [x, y, z] = [still.p[i] + rest[0], still.p[i + 1] + rest[1], still.p[i + 2] + rest[2]];
    reach[n] = Math.min(radius + (link.group.over ?? 0), ...capsules.map((ends) => { towards(still, ends, x, y, z); return way[3]; }));
  });
  let asleep = true;
  let waited = 0;                          // seconds since the last solve
  const here = new Float32Array(3);
  const moved = new Float32Array(3);       // how far the character came since then
  const felt = new Float32Array(3);        // his speed as the cloth knows it
  const pull = new Float32Array(3);        // how fast that changes

  function follow(span) {
    const pace = Math.hypot(moved[0], moved[1], moved[2]) / span;
    const k = Math.min(FELT.speed / (pace || 1), 1) / span;
    for (let c = 0; c < 3; c++) pull[c] = (moved[c] * k - felt[c]) / span;
    const share = Math.min(FELT.pull / (Math.hypot(pull[0], pull[1], pull[2]) || 1), 1);
    for (let c = 0; c < 3; c++) {
      pull[c] *= share;
      felt[c] += pull[c] * span;
    }
  }

  /** Leaves in `away` the level direction from the hips to a bone, turned to ahead or behind, where legs swing. */
  function outwards(pose, bone) {
    const x = (pose.p[bone * 3] - pose.p[rig.hips * 3]) ** 3;
    const z = (pose.p[bone * 3 + 2] - pose.p[rig.hips * 3 + 2]) ** 3;
    const far = Math.hypot(x, z) || 1;
    away[0] = x / far;
    away[1] = z / far;
  }

  /**
   * Pushes the point `tip` out of the thighs on the side that lies towards `away`: in front of a hanging
   * thigh, on top of a raised one. What hangs up to twice as far beside the thigh comes along, or the knee
   * would show between two bones. A point that came too near to the bone (x, y, z) it hangs on slides down
   * the thigh to its old distance.
   */
  function outside(pose, x, y, z, length, limit) {
    const [ox, oz] = away;
    for (const ends of capsules) {
      towards(pose, ends, tip[0], tip[1], tip[2]);
      const [a, b] = ends;
      const vx = pose.p[b * 3] - pose.p[a * 3], vy = pose.p[b * 3 + 1] - pose.p[a * 3 + 1], vz = pose.p[b * 3 + 2] - pose.p[a * 3 + 2];
      const nx = -vy * ox, ny = vx * ox + vz * oz, nz = -vy * oz;
      const size = Math.hypot(nx, ny, nz);
      if (size < 1e-3) continue;
      const above = (way[0] * nx + way[1] * ny + way[2] * nz) / size;
      const beside = Math.sqrt(Math.max(way[3] * way[3] - above * above, 0));
      const share = Math.min(2 - beside / limit, 1);
      const out = (Math.sqrt(Math.max(limit * limit - beside * beside, 0)) - above) * share;
      if (share <= 0 || out <= 0) continue;
      tip[0] += (nx / size) * out;
      tip[1] += (ny / size) * out;
      tip[2] += (nz / size) * out;
      const dx = tip[0] - x, dy = tip[1] - y, dz = tip[2] - z;
      const missing = length * length - dx * dx - dy * dy - dz * dz;
      if (missing <= 0) continue;
      const k = 1 / Math.hypot(vx, vy, vz);
      const down = (dx * vx + dy * vy + dz * vz) * k;
      const slide = (Math.sqrt(down * down + missing) - down) * k;
      tip[0] += vx * slide;
      tip[1] += vy * slide;
      tip[2] += vz * slide;
    }
  }

  return {
    count: links.length,
    /** After a teleport, or when the character comes into view: the tips start where the clip has them. */
    reset() { asleep = true; },
    /**
     * `q` are the local turns of the frame, `pose` the pose to change. `place` = { x, y, z, yaw } of the
     * character. `stiff(group)` returns a factor on the stiffness, `weight` is less than 1 in water. With
     * `solve` false the last turns are used again.
     */
    update({ q, pose, place, dt, wind, stiff, weight = 1, solve = true }) {
      const sin = Math.sin(place.yaw);
      const cos = Math.cos(place.yaw);
      waited += dt;
      const span = waited;
      const steps = asleep || !solve || span <= 0 ? 0 : Math.min(Math.max(Math.round(span / STEP), 1), 4);
      const h = steps ? span / steps : 0;
      if (asleep || steps) {
        moved[0] = place.x - here[0];
        moved[1] = place.y - here[1];
        moved[2] = place.z - here[2];
        here[0] = place.x;
        here[1] = place.y;
        here[2] = place.z;
        waited = 0;
        if (asleep) felt.fill(0);
        else follow(span);
      }
      links.forEach((link, n) => {
        const { bone, length, group } = link;
        const b = bone * 4;
        if (!solve && !asleep) {
          for (let c = 0; c < 4; c++) q[b + c] = local[n * 4 + c];
          placeBone(rig, bone, q, null, pose);
          return;
        }
        rotateV(pose.q, b, 0, 1, 0, clip, 0);
        placeBone(rig, bone, q, null, pose);
        const up = rig.parents[bone] * 4;
        const px = pose.p[bone * 3], py = pose.p[bone * 3 + 1], pz = pose.p[bone * 3 + 2];
        rotateV(pose.q, b, 0, length, 0, rest, 0);
        const rx = rest[0], ry = rest[1], rz = rest[2];
        const mx = px + rx, my = py + ry, mz = pz + rz;
        const gx = place.x + mx * cos + mz * sin, gy = place.y + my, gz = place.z - mx * sin + mz * cos;
        const k = n * 3;
        if (asleep) {
          at[k] = goal[k] = gx;
          at[k + 1] = goal[k + 1] = gy;
          at[k + 2] = goal[k + 2] = gz;
          speed[k] = speed[k + 1] = speed[k + 2] = 0;
        }
        if (steps) {
          const s = group.stiffness * stiff(group);
          const c = group.damping * Math.sqrt(stiff(group));
          for (let i = 0; i < 3; i++) {
            at[k + i] += moved[i];
            goal[k + i] += moved[i];
          }
          const vx = (gx - goal[k]) / span, vy = (gy - goal[k + 1]) / span, vz = (gz - goal[k + 2]) / span;
          const weigh = group.gravity * weight;
          rotateV(pose.q, up, restDown[k], restDown[k + 1], restDown[k + 2], rest, 0);
          const fx = -(rest[0] * cos + rest[2] * sin) * weigh + (wind.x - felt[0] - vx) * group.air - pull[0];
          const fy = (-1 - rest[1]) * weigh - (felt[1] + vy) * group.air - pull[1];
          const fz = -(-rest[0] * sin + rest[2] * cos) * weigh + (wind.z - felt[2] - vz) * group.air - pull[2];
          for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const wx = goal[k] + (gx - goal[k]) * t, wy = goal[k + 1] + (gy - goal[k + 1]) * t, wz = goal[k + 2] + (gz - goal[k + 2]) * t;
            speed[k] += (s * (wx - at[k]) - c * (speed[k] - vx) + fx) * h;
            speed[k + 1] += (s * (wy - at[k + 1]) - c * (speed[k + 1] - vy) + fy) * h;
            speed[k + 2] += (s * (wz - at[k + 2]) - c * (speed[k + 2] - vz) + fz) * h;
            at[k] += speed[k] * h;
            at[k + 1] += speed[k + 1] * h;
            at[k + 2] += speed[k + 2] * h;
          }
          goal[k] = gx;
          goal[k + 1] = gy;
          goal[k + 2] = gz;
        }
        // Back into the space of the character, near the clip, out of the thighs, at the bone's length.
        const lx = at[k] - place.x, lz = at[k + 2] - place.z;
        aim(lx * cos - lz * sin - px, at[k + 1] - place.y - py, lx * sin + lz * cos - pz);
        keepNear(group.swing);
        if (group.thighs) {
          outwards(pose, link.root);
          keepOut();
          // Twice, since the length of the bone draws the tip back in.
          for (let i = 0; i < 2; i++) {
            tip[0] = px + along[0] * length;
            tip[1] = py + along[1] * length;
            tip[2] = pz + along[2] * length;
            outside(pose, px, py, pz, length, reach[n]);
            aim(tip[0] - px, tip[1] - py, tip[2] - pz);
          }
        }
        const dx = along[0], dy = along[1], dz = along[2];
        at[k] = place.x + (px + dx * length) * cos + (pz + dz * length) * sin;
        at[k + 1] = place.y + py + dy * length;
        at[k + 2] = place.z - (px + dx * length) * sin + (pz + dz * length) * cos;
        betweenQ(rx / length, ry / length, rz / length, dx, dy, dz, delta, 0);
        mulQ(delta, 0, pose.q, b, pose.q, b);
        mulConjQ(pose.q, up, pose.q, b, local, n * 4);
      });
      asleep = false;
    },
  };
}
