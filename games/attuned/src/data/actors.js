// Everyone who can stand in the valley. Speeds m/s, turn rad/s, `commit` mana per second into the ward.
// coil: body radius and coil height for Constrict, how far it lifts, the longest hold.
// ai: weights and distances for the brains.
const actor = (id, name, side, values) => Object.freeze({
  id, name, side, r: 0.4, h: 1.8, hp: 100, mana: 0, manaPerS: 0, ward: 0, commit: 0, run: 4, walk: 1.5, turn: 9,
  poise: 40, elements: [], spells: [], basic: null, coil: null, ai: {}, model: null, ...values,
});
const coil = (r, yTop, lift, maxHold = 4) => ({ r, yTop, lift, maxHold });
const FIVE = ['frost', 'fire', 'storm', 'stone', 'void'];

export const actors = Object.freeze({
  wolf: actor('wolf', 'Varn', 'party', {
    r: 0.45, h: 2.3, hp: 100, mana: 140, manaPerS: 8, ward: 40, commit: 70, run: 5.6, walk: 2, turn: 14, poise: 60,
    elements: FIVE,
    spells: [
      'ice_lance', 'rime_fan', 'hail_crown', 'glissade', 'cinder_trio', 'flame_lash', 'comet', 'phoenix_rush',
      'arc', 'thunderclap', 'ball_lightning', 'boltstep', 'boulder', 'spine_ridge', 'obelisk', 'quakestep',
      'null_dart', 'gravity_well', 'eclipse', 'riftwalk',
    ],
    basic: 'basic_wolf', ai: { keep: 9, wardAt: 0.5 }, model: 'chars/wolf',
  }),
  minotaur: actor('minotaur', 'Borran', 'party', {
    r: 0.65, h: 2.6, hp: 170, mana: 110, manaPerS: 6, ward: 60, commit: 60, run: 5.2, walk: 1.8, turn: 10, poise: 120,
    elements: ['fire'], spells: ['magma_maul', 'kiln_roar', 'slag_barrage', 'horn_charge', 'bulwark'],
    basic: 'basic_minotaur', ai: { keep: 2.5, bulwarkRange: 14, react: [0.25, 0.45], aimErrorDeg: 6, minMana: 15 },
    model: 'chars/minotaur',
  }),
  naga: actor('naga', 'Ysra', 'party', {
    r: 0.55, h: 2.2, hp: 95, mana: 190, manaPerS: 12, ward: 35, commit: 80, run: 5.4, walk: 1.8, turn: 11, poise: 55,
    elements: ['tide'], spells: ['tidehook', 'riptide', 'constrict', 'mirrorpool', 'pour'],
    basic: 'basic_naga', ai: { keep: 7, pourBelow: 0.3, poolAfterStill: 1.5, constrictMaxIncoming: 20 },
    model: 'chars/naga',
  }),
  heron: actor('heron', 'Hernshaw', 'party', {
    r: 0.35, h: 2.5, hp: 75, mana: 150, manaPerS: 9, ward: 30, commit: 70, run: 5.4, walk: 1, turn: 8, poise: 40,
    elements: ['lifedeath'], spells: ['pinions', 'reedbed', 'stillpoint', 'moult', 'crossing'],
    basic: 'basic_heron', ai: { keep: 9, healBelow: 0.5, stillpointBelow: 0.35 },
  }),
  reaver: actor('reaver', 'Reaver', 'ashen', {
    r: 0.4, h: 1.8, hp: 90, run: 4.4, walk: 1.6, turn: 8, poise: 40, spells: ['reaver_lunge'],
    coil: coil(0.25, 1.42, 0.18), ai: { role: 'melee', min: 1.5, prefer: 2.4, max: 3, sight: 28 },
    model: 'enemies/reaver',
  }),
  bowman: actor('bowman', 'Bowman', 'ashen', {
    r: 0.35, h: 1.75, hp: 60, run: 4, walk: 1.5, turn: 8, poise: 25, spells: ['bowman_shot'],
    coil: coil(0.2, 1.38, 0.18), ai: { role: 'ranged', min: 8, prefer: 14, max: 22, sight: 32 },
    model: 'enemies/bowman',
  }),
  brute: actor('brute', 'Brute', 'ashen', {
    r: 0.75, h: 2.5, hp: 260, run: 3, walk: 1.3, turn: 5, poise: 120, spells: ['brute_overhead', 'brute_sweep'],
    coil: coil(0.52, 1.85, 0.05, 2.5), ai: { role: 'melee', min: 2, prefer: 2.8, max: 3.6, sight: 26 },
    model: 'enemies/brute',
  }),
  hexer: actor('hexer', 'Hexer', 'ashen', {
    r: 0.35, h: 1.8, hp: 80, mana: 120, manaPerS: 8, ward: 40, commit: 40, run: 3.8, walk: 1.4, turn: 8, poise: 35,
    elements: FIVE, spells: ['hexer_bolt', 'hexer_hex', 'hexer_dash'],
    coil: coil(0.2, 1.38, 0.18), ai: { role: 'caster', min: 7, prefer: 12, max: 18, sight: 30, wardAt: 0.5, dashAt: 5 },
    model: 'enemies/hexer',
  }),
  ritualist: actor('ritualist', 'Ritualist', 'ashen', {
    r: 0.4, h: 1.9, hp: 100, mana: 160, manaPerS: 8, ward: 50, commit: 40, run: 3.2, walk: 1.2, turn: 6, poise: 50,
    elements: FIVE, spells: [],          // it only draws rituals
    coil: coil(0.2, 1.38, 0.18), ai: { role: 'ritualist', min: 12, prefer: 16, max: 20, sight: 36, drawSpeed: 8 },
    model: 'enemies/ritualist',
  }),
  magister: actor('magister', 'Magister Sorn', 'ashen', {
    r: 0.45, h: 2.3, hp: 900, mana: 400, manaPerS: 20, ward: 100, commit: 60, run: 4.6, walk: 1.6, turn: 10,
    poise: 160, elements: FIVE,
    spells: [
      'sorn_ice_lance', 'sorn_rime_fan', 'sorn_hail_crown', 'sorn_glissade', 'sorn_cinder_trio', 'sorn_flame_lash',
      'sorn_comet', 'sorn_phoenix_rush', 'sorn_arc', 'sorn_thunderclap', 'sorn_ball_lightning', 'sorn_boltstep',
      'sorn_boulder', 'sorn_spine_ridge', 'sorn_obelisk', 'sorn_quakestep', 'sorn_null_dart', 'sorn_gravity_well',
      'sorn_eclipse', 'sorn_riftwalk',
    ],
    coil: coil(0.27, 1.7, 0.12, 1.5), ai: { role: 'boss', min: 6, prefer: 11, max: 20, sight: 40, phases: [0.66, 0.33] },
    model: 'enemies/magister',
  }),
  anchor: actor('anchor', 'Anchor', 'ashen', { r: 0.8, h: 9, hp: 200, run: 0, walk: 0, turn: 0, poise: 0 }),
});
