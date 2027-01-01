// Varn: the coat of five attunements on body and mane, a kilt of cloth strips, three charms on the belt.
import * as THREE from 'three';
import { skinnedKind } from '../avatar.js';

const numbers = (n, name) => Array.from({ length: n }, (_, i) => name(i));

const PAINT = {
  wolf_body: { variant: 'skin', fur: true, mask: 'chars/wolf_coat.webp' },
  wolf_hair: { variant: 'hair', fur: true },
  wolf_outfit: { variant: 'gear' },
  wolf_all: { variant: 'all', fur: true, mask: 'chars/wolf_coat_all.webp' },
};

export async function skinnedWolf(kit, kind) {
  const masks = new Map(await Promise.all(Object.entries(PAINT).filter(([, row]) => row.mask).map(async ([name, { mask }]) => (
    [name, await kit.assets.texture(mask, { srgb: false })]))));
  return skinnedKind(kit, kind, {
    path: 'chars/wolf', letter: 'L', clips: ['chars/wolf.clips.json'], coat: true, gem: 'CharmCrystal', swimDepth: 1.22,
    occlusion: 0.5,                // painted under a mane that moves: the deep black would lie bare on the nape
    paint(name) {
      const { variant, fur } = PAINT[name];
      return { variant, fur, own: masks.has(name) ? { uCoatMask: { value: masks.get(name) } } : null };
    },
    // The snowflake on the front tab of the kilt, which the glyph of the attunement replaces.
    uniforms: (_, { rest }) => ({
      uGlyphAt: { value: new THREE.Vector4(0.031, 0.927, 0.238, 0.08) }, uTuck: { value: new THREE.Vector3(0.8, 1.12, 0.06) },
      uCoatEye: { value: new THREE.Vector3(...rest('Eye_L')) },
    }),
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
        mane: true, stiffness: 90, damping: 12, gravity: 2, air: 1.6, swing: 0.8,
        bones: [['ManeBack1', 'ManeBack2', 'ManeBack3'], ['ManeSide_L_1', 'ManeSide_L_2'], ['ManeSide_R_1', 'ManeSide_R_2']],
      },
      { thighs: true, stiffness: 60, damping: 13, gravity: 6, air: 0.45, swing: 0.7, bones: numbers(8, (i) => numbers(3, (k) => `Skirt_${i}_${k + 1}`)) },
      {
        thighs: true, over: 0.07, stiffness: 45, damping: 7, gravity: 9, air: 0.4, swing: 0.9,
        bones: [['CharmCrystal1', 'CharmCrystal2'], ['CharmFang1', 'CharmFang2'], ['CharmMedal1', 'CharmMedal2', 'CharmMedal3']],
      },
    ],
    thighs: { thighs: [['UpperLeg_L', 'LowerLeg_L'], ['UpperLeg_R', 'LowerLeg_R']], radius: 0.18 },
  });
}
