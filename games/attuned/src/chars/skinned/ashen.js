// The Ashen: one rig, six types. What a type has in its hands comes from weapons.glb; the coarsest level
// has it in its mesh. Casters wear and hold the light of their element.
import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../../core/math.js';
import { skinnedKind } from '../avatar.js';
import { bodyPatch } from '../coat.js';
import { createOrbs } from '../orbs.js';

const HANDS = {
  reaver: [['Weapon', 'Axe'], ['Shield', 'Shield']],
  bowman: [['Weapon', 'Bow'], ['Focus', 'Arrow']],
  brute: [['Weapon', 'Maul']],
  hexer: [['Weapon', 'HexStaff']],
  ritualist: [['Weapon', 'CarvingStaff']],
  magister: [['Weapon', 'SornStaff']],
};
const STRINGS = ['Bow_String_Upper', 'Bow_String_Lower'];
const BRACE = -0.165;            // where the string rests behind the bow
const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);
const PALE = 0.5;                // the brightest cloth: white in the sun must stay below the bloom
const SUNK = 0.35;               // the height left of a robe on the ground
const ROBED = ['pelvis', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r', 'Cloak_1', 'Cloak_2', 'Cloak_3'];
const FEET = ['foot_l', 'ball_l', 'foot_r', 'ball_r'];
const LEVEL = 'E1';              // the orbs are the same in every level, and E1 is loaded on every tier
const nock = new THREE.Vector3();
const way = new THREE.Vector3();
const turn = new THREE.Quaternion();

function clothOf(hex) {
  const colour = new THREE.Color(hex);
  return colour.multiplyScalar(Math.min(PALE / Math.max(colour.r, colour.g, colour.b), 1));
}

/** Meshes of the weapons under the sockets, all with one material. */
function arm(kit, avatar, weapons) {
  const { kind, sockets, uniforms, extra } = avatar;
  const nodes = (HANDS[kind] ?? []).map(([socket, name]) => [sockets[socket], weapons.nodes.get(name)]).filter(([s, node]) => s && node);
  extra.held = [];
  if (!nodes.length) return;
  const { map, aoMap } = nodes[0][1].material;
  const paint = (own) => kit.render.makePaint({ map, orm: aoMap, rigid: true, patch: bodyPatch('weapon', own) });
  extra.material = paint(uniforms);
  // Only what strikes announces the blow.
  extra.calm = paint({ ...uniforms, uTell: { value: 0 } });
  const hang = (node, parent) => {
    const mesh = new THREE.Mesh(node.geometry, node.name === 'Shield' ? extra.calm : extra.material);
    mesh.name = node.name;
    mesh.position.copy(node.position);
    mesh.quaternion.copy(node.quaternion);
    mesh.receiveShadow = true;
    parent.add(mesh);
    extra.held.push(mesh);
    return mesh;
  };
  for (const [socket, node] of nodes) {
    const mesh = hang(node, socket);
    if (node.name === 'Bow') extra.strings = STRINGS.map((name) => hang(weapons.nodes.get(name), mesh));
    if (node.name === 'Arrow') extra.arrow = mesh;
  }
}

/** The string follows the hand that draws it; the arrow lies on it and points at the bow. */
function stringBow({ sockets, extra }) {
  if (!extra.strings) return;
  const bow = sockets.Weapon;
  turn.copy(bow.quaternion).invert();
  nock.copy(sockets.Focus.position).sub(bow.position).applyQuaternion(turn);
  const pulled = nock.z < BRACE && Math.abs(nock.x) < 0.35 && Math.abs(nock.y) < 0.3;
  if (!pulled) nock.set(0, 0, BRACE);
  for (const string of extra.strings) {
    way.copy(nock).sub(string.position);
    string.scale.set(1, way.length(), 1);
    string.quaternion.setFromUnitVectors(UP, way.normalize());
  }
  // The arrow hangs on the drawing hand, so its place is taken back into that hand.
  const { arrow } = extra;
  arrow.visible = pulled && extra.near;
  turn.copy(sockets.Focus.quaternion).invert().multiply(bow.quaternion);
  way.copy(nock).negate().normalize();
  arrow.position.set(0, 0, 0);
  arrow.quaternion.setFromUnitVectors(AHEAD, way).premultiply(turn);
}

/** A robe keeps the bell it hangs in. Over one who lies on the ground it sinks down, and the legs with it. */
function sinkRobe({ rig, pose }, matrices) {
  const low = rig.hips * 3;
  const high = rig.role('upperChest') * 3;
  const upright = (pose.p[high + 1] - pose.p[low + 1]) / Math.hypot(pose.p[high] - pose.p[low], pose.p[high + 1] - pose.p[low + 1], pose.p[high + 2] - pose.p[low + 2]);
  const height = lerp(SUNK, 1, smoothstep(0.35, 0.75, upright));
  if (height === 1) return;
  for (const name of ROBED) {
    const i = rig.index(name) * 16;
    for (let c = 1; c < 16; c += 4) matrices[i + c] *= height;
  }
  // Feet stay as thick as they are.
  for (const name of FEET) matrices[rig.index(name) * 16 + 13] -= pose.p[rig.index(name) * 3 + 1] * (1 - height);
}

export async function skinnedAshen(kit, kind) {
  const { data } = kit;
  const { palette } = data;
  const caster = data.actors[kind].elements.length > 0;
  const weapons = await kit.assets.gltf('enemies/weapons.glb');
  const robe = kind === 'magister';
  // The first set that has a clip wins. The Magister fights with the clips of both casters.
  const sets = [];
  for (const name of robe ? [kind, 'hexer', 'ritualist'] : [kind]) {
    const path = `enemies/${name}.clips.json`;
    if ((await kit.assets.clips(path)).kind) sets.push(path);
  }
  const orrery = robe ? await kit.assets.gltf(`enemies/${kind}.${LEVEL}.glb`) : null;
  const light = new Map(Object.entries(palette.coat).filter(([, c]) => c.edge).map(([id, c]) => [id, [new THREE.Color(c.edge), clothOf(c.body)]]));

  return skinnedKind(kit, kind, {
    path: `enemies/${kind}`, letter: 'E', coat: robe, coated: robe, swimDepth: 0.9,
    clips: [...sets, 'enemies/ashen.clips.json'],
    paint: () => ({ variant: robe ? 'robe' : 'ashen' }),
    uniforms: () => ({
      uCast: { value: new THREE.Color(palette.ashen.tell).multiplyScalar(0.7) }, uCloth: { value: new THREE.Color(palette.ashen.crimson) },
      uTell: { value: 0 }, ...(robe && { uAllCoats: { value: 0 } }),
    }),
    sockets: {
      Cast_L: 'hand_l', Cast_R: 'hand_r', Cast_Chest: 'spine_03', Head: 'Head', Hips: 'pelvis', Foot_L: 'ball_l', Foot_R: 'ball_r',
      Weapon: 'Weapon', Shield: 'Shield', Focus: 'Focus',
    },
    points: [
      'Head', 'neck_01', 'spine_03', 'spine_02', 'spine_01', 'pelvis', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r',
      'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r',
    ],
    springs: [{ thighs: true, stiffness: 60, damping: 11, gravity: 6, air: 0.8, swing: 0.8, bones: [['Cloak_1', 'Cloak_2', 'Cloak_3']] }],
    thighs: { thighs: [['thigh_l', 'calf_l'], ['thigh_r', 'calf_r']], radius: 0.13 },
    build(avatar) {
      avatar.extra = {};
      arm(kit, avatar, weapons);
      if (robe) avatar.extra.orbs = createOrbs(kit, avatar, orrery.nodes);
    },
    shown({ extra }, level) {
      extra.near = level < 2;
      for (const mesh of extra.held) mesh.visible = extra.near;
    },
    solve: stringBow,
    settle: caster ? sinkRobe : null,
    update({ uniforms, extra }, view, dt) {
      const { act } = view;
      const told = act?.phase === 'tell' ? smoothstep(act.t0, act.releaseAt, kit.frame.now) : 0;
      uniforms.uTell.value = told;
      if (!caster || !light.has(view.element)) return;
      const [glow, cloth] = light.get(view.element);
      uniforms.uCast.value.copy(glow);
      uniforms.uCloth.value.copy(cloth);
      if (!robe) return;
      uniforms.uAllCoats.value = damp(uniforms.uAllCoats.value, view.phase === 3 ? 1 : 0, 2, dt);
      extra.orbs.update(view.shift?.to ?? view.element, kit.frame.now, dt);
    },
    dispose({ extra }) {
      extra.material?.dispose();
      extra.calm?.dispose();
      extra.orbs?.dispose();
    },
  });
}
