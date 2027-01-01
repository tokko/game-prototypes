// Ysra: an upright body from clips on a tail that is solved in the world (../tail.js). In Constrict her
// whole body goes around the victim while her place in the simulation stays where it was.
import { mulQ, rotateV } from '../flat.js';
import { bulgeAt, createTailMotion, makeTail, squeezeAt } from '../tail.js';
import { skinnedKind } from '../avatar.js';

const numbers = (n, name) => Array.from({ length: n }, (_, i) => name(i));
const BULGE = 0.28;              // the eight per cent of the plan cannot be seen from the height of the camera
const HIP_TO_TAIL = 0.04;        // the tail begins this far below the hips
const JUMP = 2.5;                // metres in one frame: a teleport
const COILED = ['wind', 'hold'];
const LOCKS = [
  ['A', 4], ['B', 4], ['C', 4], ['D', 4], ['E', 4], ['F', 4], ['G', 4], ['I', 4], ['K', 3], ['P', 4],
].flatMap(([row, n]) => ['L', 'R'].map((side) => numbers(n, (i) => `Crest_${row}_${side}_${i + 1}`)))
  .concat([['T', 4], ['U', 3], ['V', 4]].map(([row, n]) => numbers(n, (i) => `Crest_${row}_C_${i + 1}`)));

const turn = new Float32Array(4);
const at = new Float32Array(3);

/** Moves everything but the tail with the body: around the victim, outwards, up. */
function carry(extra, rig, pose, root) {
  const { body, hips } = extra.motion;
  if (!body.turn && !body.out && !body.rise) return;
  const half = body.turn / 2;
  turn.set([0, Math.sin(half), 0, Math.cos(half)]);
  const h = rig.hips * 3;
  const sin = Math.sin(root.rotation.y), cos = Math.cos(root.rotation.y);
  const dx = hips.x - root.position.x, dz = hips.z - root.position.z;
  const to = [dx * cos - dz * sin, hips.y + HIP_TO_TAIL - root.position.y, dx * sin + dz * cos];
  const from = [pose.p[h], pose.p[h + 1], pose.p[h + 2]];
  for (const i of extra.upper) {
    rotateV(turn, 0, pose.p[i * 3] - from[0], pose.p[i * 3 + 1] - from[1], pose.p[i * 3 + 2] - from[2], at, 0);
    for (let c = 0; c < 3; c++) pose.p[i * 3 + c] = to[c] + at[c];
    mulQ(turn, 0, pose.q, i * 4, pose.q, i * 4);
  }
}

/** The joints of the tail in the space of the character. */
function place(extra, pose, root) {
  const { joints, turns } = extra.motion;
  const { x, y, z } = root.position;
  const yaw = root.rotation.y;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  turn.set([0, -Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]);
  extra.bones.forEach((bone, i) => {
    const dx = joints[i * 3] - x, dz = joints[i * 3 + 2] - z;
    pose.p[bone * 3] = dx * cos - dz * sin;
    pose.p[bone * 3 + 1] = joints[i * 3 + 1] - y;
    pose.p[bone * 3 + 2] = dx * sin + dz * cos;
    const q = Math.min(i, turns.length / 4 - 1) * 4;
    mulQ(turn, 0, turns, q, pose.q, bone * 4);
  });
}

/** Makes one bone thicker across its length. `m` are the matrices the shader gets. */
function thicken(m, bone, pose, k) {
  const o = bone * 16;
  rotateV(pose.q, bone * 4, 0, 1, 0, at, 0);
  for (let c = 0; c < 4; c++) {
    const v = o + c * 4;
    const x = m[v] - (c === 3 ? pose.p[bone * 3] : 0), y = m[v + 1] - (c === 3 ? pose.p[bone * 3 + 1] : 0), z = m[v + 2] - (c === 3 ? pose.p[bone * 3 + 2] : 0);
    const along = (x * at[0] + y * at[1] + z * at[2]) * (1 - k);
    m[v] += x * (k - 1) + at[0] * along;
    m[v + 1] += y * (k - 1) + at[1] * along;
    m[v + 2] += z * (k - 1) + at[2] * along;
  }
}

export async function skinnedNaga(kit, kind) {
  const { data, world } = kit;
  const measured = await (await fetch(new URL('../../../assets/chars/naga.tail.json', import.meta.url))).json();
  let tail = null;

  /** What the tail needs to know about the one in her coil, or null. */
  function grip(view, extra) {
    const { hold } = view;
    extra.squeeze = hold?.role === 'holder' ? hold : null;
    if (hold?.role !== 'holder' || !COILED.includes(hold.phase)) return null;
    const victim = kit.frame.actor(hold.otherId);
    const coil = victim && data.actors[victim.kind].coil;
    if (!coil) return null;
    return Object.assign(extra.grip, coil, {
      x: victim.x, z: victim.z, shrink: squeezeAt(kit.frame.now - hold.lastSqueeze, hold.squeezes),
    });
  }

  return skinnedKind(kit, kind, {
    path: 'chars/naga', letter: 'L', clips: ['chars/naga.clips.json'], swimDepth: 1.05,
    paint: () => ({ variant: 'scales' }),
    sockets: {
      Cast_L: 'Cast_L', Cast_R: 'Cast_R', Cast_Chest: 'Cast_Chest', Head: 'Head', Hips: 'Hips', Eye_L: 'Eye_L', Eye_R: 'Eye_R',
      // She has no feet: the hem of her skirt, left and right, stands in for them.
      Foot_L: 'Skirt_2_4', Foot_R: 'Skirt_6_4', Censer: 'Censer', Tail_Tip: 'Tail_Tip',
      ...Object.fromEntries(measured.bones.map(({ name }) => [name, name])),
    },
    points: [
      'Head', 'Neck', 'UpperChest', 'Spine', 'Hips', 'UpperArm_L', 'LowerArm_L', 'Hand_L', 'UpperArm_R', 'LowerArm_R', 'Hand_R', 'Cast_Chest',
      ...numbers(12, (i) => `Tail_${i * 2 + 2}`),
    ],
    springs: [
      { stiffness: 80, damping: 11, gravity: 3, air: 1.1, swing: 0.6, bones: LOCKS },
      // Heavy, so that it hangs down when she leans far over in Constrict.
      { stiffness: 50, damping: 13, gravity: 45, air: 0.4, swing: 1.1, bones: numbers(8, (i) => numbers(4, (k) => `Skirt_${i}_${k + 1}`)) },
      { stiffness: 45, damping: 7, gravity: 9, air: 0.4, swing: 0.9, bones: [['CharmCenser1', 'CharmCenser2'], ['Earring_L_1', 'Earring_L_2'], ['Earring_R_1', 'Earring_R_2']] },
    ],
    build({ rig, root, extra }) {
      extra.bones = [...measured.bones.map(({ name }) => rig.index(name)), rig.index('Tail_Tip')];
      tail ??= makeTail(measured.bones, Float32Array.from(extra.bones.slice(0, -1).flatMap((i) => [...rig.restQ.slice(i * 4, i * 4 + 4)])));
      const mine = new Set(extra.bones);
      extra.upper = numbers(rig.count, (i) => i).filter((i) => i >= rig.hips && !mine.has(i));
      extra.motion = createTailMotion(tail, world.groundY);
      extra.grip = {};
      extra.last = null;
      // The tail reaches far beyond her body, and so does her body in Constrict.
      root.traverse((mesh) => { if (mesh.isMesh) mesh.boundingSphere.radius = tail.total + 1; });
    },
    solve({ rig, pose, root, extra, gait }, view, dt) {
      const { motion, last } = extra;
      const { x, z } = root.position;
      const yaw = root.rotation.y;
      if (last && Math.hypot(x - last.x, z - last.z) > JUMP) motion.shift(x - last.x, z - last.z);
      extra.last = { x, z };
      const h = rig.hips * 3;
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      motion.update({
        dt, x, z, yaw, hold: grip(view, extra), swim: gait.swimming, surface: view.y + (view.water ?? 0),
        strike: view.hold?.role === 'holder' ? view.hold.phase === 'strike' : view.act?.spell === 'constrict' && view.act.phase === 'tell',
        hips: { x: x + pose.p[h] * cos + pose.p[h + 2] * sin, y: root.position.y + pose.p[h + 1] - HIP_TO_TAIL, z: z - pose.p[h] * sin + pose.p[h + 2] * cos },
      });
      carry(extra, rig, pose, root);
      place(extra, pose, root);
    },
    settle({ extra, pose }, matrices) {
      const hold = extra.squeeze;
      const since = hold?.squeezes ? kit.frame.now - hold.lastSqueeze : 9;
      for (let i = 1; i < tail.count; i++) {
        const k = extra.motion.girth(i) * (since > 1 ? 1 : bulgeAt(tail.start[i], tail.total, since, BULGE));
        if (k > 1.002) thicken(matrices, extra.bones[i], pose, k);
      }
    },
  });
}
