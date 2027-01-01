// Borran: black-brown hide and mane, a kilt of torn strips, three bronze charms on the belt. What he casts
// glows through him first: embers in scars, hide and horns, the chest in Kiln Roar, the horn tips in Horn Charge.
import * as THREE from 'three';
import { damp, smoothstep } from '../../core/math.js';
import { skinnedKind } from '../avatar.js';

const numbers = (n, name) => Array.from({ length: n }, (_, i) => name(i));
const KILT = numbers(8, (i) => numbers(3, (k) => `Skirt_${i}_${k + 1}`));
const END = 0.27;                // the last bone of a strip
const LOW = 0.05;                // how far above the ground cloth lies

export const MINOTAUR = {
  path: 'chars/minotaur', letter: 'L', clips: ['chars/minotaur.clips.json'], swimDepth: 1.5,
  sockets: {
    Cast_L: 'Cast_L', Cast_R: 'Cast_R', Cast_Chest: 'Cast_Chest', Head: 'Head', Hips: 'Hips', Foot_L: 'Toes_L', Foot_R: 'Toes_R',
    Eye_L: 'Eye_L', Eye_R: 'Eye_R',
  },
  points: [
    'Head', 'Neck', 'UpperChest', 'Chest', 'Spine', 'Hips', 'UpperArm_L', 'LowerArm_L', 'Hand_L', 'UpperArm_R', 'LowerArm_R', 'Hand_R',
    'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'Toes_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R', 'Toes_R', 'ManeBack2', 'ManeSide_L_1', 'ManeSide_R_1', 'Cast_Chest',
  ],
  springs: [
    {
      mane: true, stiffness: 110, damping: 15, gravity: 3, air: 1, swing: 0.6,
      bones: [['ManeBack1', 'ManeBack2', 'ManeBack3'], ['ManeSide_L_1', 'ManeSide_L_2'], ['ManeSide_R_1', 'ManeSide_R_2']],
    },
    { thighs: true, stiffness: 60, damping: 14, gravity: 8, air: 0.35, swing: 0.6, bones: KILT },
    {
      stiffness: 45, damping: 7, gravity: 9, air: 0.3, swing: 0.9,
      bones: [['CharmLantern1', 'CharmLantern2'], ['CharmRune1', 'CharmRune2'], ['CharmSun1', 'CharmSun2']],
    },
  ],
  thighs: { thighs: [['UpperLeg_L', 'LowerLeg_L'], ['UpperLeg_R', 'LowerLeg_R']], radius: 0.2 },
};

const PAINT = { minotaur_body: 'molten', minotaur_hair: 'moltenHair', minotaur_outfit: 'moltenGear', minotaur_all: 'moltenAll' };
const REST = 0.1;                // embers that never go out
const STRUCK = 0.35;             // a blow of hand or hoof
const GUARD = 0.8;               // while the Bulwark stands

/** Where the three fires of his body tend: { ember, furnace, horns }, 0 to 1. `guards`: his Bulwark stands. */
export function heatOf(view, now, guards = false) {
  const { act, ward } = view;
  const heat = { ember: REST, furnace: 0, horns: 0 };
  if (!view.alive || view.down) return { ...heat, ember: 0 };
  if (ward?.committing) heat.ember = 0.4;
  if (guards) heat.ember = GUARD;
  if (!act || !['basic', 'cast', 'mobility'].includes(act.kind)) return heat;
  const told = act.phase === 'tell' ? smoothstep(act.t0, act.releaseAt, now) : 1;
  heat.ember = Math.max(heat.ember, told * (act.kind === 'basic' ? STRUCK : 1));
  if (act.spell === 'kiln_roar') heat.furnace = told;
  if (act.spell === 'horn_charge') heat.horns = told;
  return heat;
}

const from = new THREE.Vector3();
const to = new THREE.Vector3();
const aim = new THREE.Vector3();
const turn = new THREE.Quaternion();
const own = new THREE.Quaternion();

/** The strips hang through the ground when he lies on it: what would sink in lies flat instead. */
export function layKilt(chains, { p, q }) {
  for (const chain of chains) {
    for (let k = 0; k < chain.length; k++) {
      const i = chain[k];
      const next = chain[k + 1];
      own.fromArray(q, i * 4);
      if (next === undefined) from.set(0, END, 0).applyQuaternion(own);
      else from.fromArray(p, next * 3).sub(to.fromArray(p, i * 3));
      const length = from.length();
      const drop = LOW - p[i * 3 + 1];
      if (from.y >= drop) continue;
      const flat = Math.hypot(from.x, from.z) || 1e-4;
      const y = Math.min(Math.max(drop, -length), length);
      const reach = Math.sqrt(length * length - y * y) / flat;
      to.set(from.x * reach, y, from.z * reach);
      turn.setFromUnitVectors(from.normalize(), aim.copy(to).normalize());
      own.premultiply(turn).toArray(q, i * 4);
      if (next === undefined) continue;
      // What hangs on this bone moves along.
      to.set(to.x + p[i * 3] - p[next * 3], to.y + p[i * 3 + 1] - p[next * 3 + 1], to.z + p[i * 3 + 2] - p[next * 3 + 2]);
      for (const below of chain.slice(k + 1)) for (let c = 0; c < 3; c++) p[below * 3 + c] += to.getComponent(c);
    }
  }
}

export function skinnedMinotaur(kit, kind) {
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  dark.needsUpdate = true;
  const lit = new Map();         // what the painter lit, by material
  const guards = new Map();      // owner -> until when his Bulwark stands
  kit.bus.on('bulwark.raise', ({ owner, time }) => guards.set(owner, time + kit.data.tuning.bulwark.dur));
  kit.bus.on('bulwark.end', ({ owner }) => guards.delete(owner));

  /** The cast is over long before the Bulwark falls: until then the arm stays up, unless it has other work. */
  function guard({ id, layers, play, stop }, view) {
    const stands = guards.get(id) > kit.frame.now && view.alive && !view.down;
    const upper = layers.playing('upper');
    const free = !view.act || (view.act.spell === 'bulwark' && view.act.phase !== 'tell');
    const holds = stands && free && !layers.playing('full');
    if (holds && !upper) play('bulwark_hold', { layer: 'upper', fade: 0.1 });
    else if (!holds && upper === 'bulwark_hold') stop('upper');
    return stands;
  }

  return skinnedKind(kit, kind, {
    ...MINOTAUR,
    uniforms(_, { levels }) {
      for (const { name, glow } of [...levels.values()].flat()) if (glow) lit.set(name, glow);
      return { uEmber: { value: 0 }, uFurnace: { value: 0 }, uHornHeat: { value: 0 } };
    },
    paint: (name) => ({ variant: PAINT[name], own: { uEmberMap: { value: lit.get(name) ?? dark } } }),
    build({ rig, extra }) { extra.kilt = KILT.map((chain) => chain.map(rig.index)); },
    solve: ({ extra, pose }) => layKilt(extra.kilt, pose),
    update(avatar, view, dt) {
      const { uniforms } = avatar;
      const { ember, furnace, horns } = heatOf(view, kit.frame.now, guard(avatar, view));
      // Quick to kindle, slow to cool.
      const to = (uniform, target, cool) => { uniform.value = damp(uniform.value, target, target > uniform.value ? 22 : cool, dt); };
      to(uniforms.uEmber, ember, 2.2);
      to(uniforms.uFurnace, furnace, 1.2);
      to(uniforms.uHornHeat, horns, 1.8);
    },
  });
}
