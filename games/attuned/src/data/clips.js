// Clip names, lengths (s) and layers: the table of ARCHITECTURE.md 8.8.
// `release` is the time in the clip that falls on the simulation's releaseAt.
// `free` marks clips whose length is that of the source and is not checked.

const c = (name, dur, layer, extra) => ({ name, dur, loop: false, layer, ...extra });
const l = (name, dur, layer, extra) => ({ name, dur, loop: true, layer, ...extra });

const everyone = [
  l('idle', 4.0, 'base'), l('walk', 1.0, 'base', { free: true }), l('run', 0.6, 'base', { free: true }),
  c('hit', 0.25, 'add'), c('stagger', 0.8, 'full'), c('knockdown', 0.8, 'full'), c('fall', 1.0, 'full'),
  l('down', 2.0, 'full'), c('rise', 1.2, 'full'),
];

const party = [
  l('swim', 1.2, 'base', { free: true }),
  c('basic_1', 0.35, 'upper'), c('basic_2', 0.35, 'upper'), l('ward_hold', 1.0, 'upper'),
  c('revived', 0.8, 'full'), c('ritual_plant', 1.2, 'full'), l('ritual_idle', 2.0, 'full'),
  c('ritual_inscribe', 0.45, 'full'), l('ritual_gather', 2.0, 'full'), c('ritual_strike', 0.6, 'full'),
  c('ritual_leave', 0.6, 'full'),
];

const ashen = [l('bound', 1.0, 'full'), l('float', 1.5, 'full'), c('slip', 0.6, 'full')];

const wolf = [
  ...['frost', 'fire', 'storm', 'stone', 'void'].map((e) => c(`shift_${e}`, 0.7, 'add')),
  c('throw_overarm', 0.7, 'upper'), c('flick', 0.4, 'upper'), c('sweep_low', 0.5, 'upper'),
  c('whip', 0.5, 'upper'), c('clap_overhead', 0.6, 'upper'), c('push_both', 0.6, 'upper'),
  c('circle_overhead', 0.6, 'upper'), c('stomp_rake', 0.7, 'upper'), c('lift_palm', 0.7, 'upper'),
  c('shove', 0.4, 'upper'), c('fist_pull', 0.6, 'upper'), l('beam_hold', 1.0, 'upper'),
  c('mob_glissade', 0.67, 'full'), c('mob_phoenix', 0.67, 'full'), c('mob_bolt_out', 0.12, 'full'),
  c('mob_bolt_land', 0.25, 'full'), c('mob_quake', 1.2, 'full'), c('mob_rift_fold', 0.12, 'full'),
  c('mob_rift_unfold', 0.15, 'full'),
];

const minotaur = [
  c('maul_cleave', 0.7, 'upper'), c('kiln_roar', 0.9, 'upper'), c('slag_heave', 0.8, 'upper'),
  c('bulwark_raise', 0.08, 'upper'), l('bulwark_hold', 1.2, 'upper'),
  c('horn_charge_start', 0.25, 'full'), l('horn_charge_loop', 0.6, 'full'), c('horn_charge_toss', 0.4, 'full'),
];

const naga = [
  c('rear_up', 0.5, 'upper'), c('tidehook', 0.55, 'upper'), c('riptide', 0.6, 'upper'),
  c('mirrorpool', 0.7, 'upper'), l('pour', 1.0, 'upper'),
  l('riptide_ride', 1.0, 'full'), c('constrict_strike', 0.25, 'full'), c('constrict_miss', 0.5, 'full'),
  c('constrict_wind', 0.4, 'full'), l('constrict_hold', 1.0, 'full'), c('constrict_release', 0.4, 'full'),
  c('constrict_torn', 0.5, 'full'), c('constrict_squeeze', 0.5, 'add'), c('constrict_bite', 0.4, 'add'),
];

const heron = [
  l('still', 5.0, 'base'), c('look', 0.6, 'base'), c('one_leg', 0.8, 'base'),
  c('strike', 0.5, 'upper'), c('pinions', 0.6, 'upper'), c('reedbed', 0.7, 'upper'),
  l('stillpoint_hold', 1.0, 'upper'), c('stillpoint_strike', 0.3, 'upper'), c('moult', 0.7, 'upper'),
  c('revive', 0.8, 'upper'), c('crossing', 0.8, 'full'),
];

const reaver = [
  l('guard_circle', 1.0, 'upper'), c('block', 0.5, 'upper'), c('lunge', 1.15, 'full', { release: 0.45 }),
];
const bowman = [c('draw', 0.8, 'upper'), c('loose', 0.3, 'upper'), c('backstep', 0.5, 'full')];
const brute = [
  c('overhead', 1.4, 'full', { release: 0.9 }), c('sweep', 1.1, 'full', { release: 0.7 }),
  l('bound_struggle', 1.0, 'full'), c('tear_free', 0.5, 'full'),
];
const hexer = [
  c('bolt', 0.9, 'upper', { release: 0.6 }), c('hex', 1.2, 'upper', { release: 0.9 }),
  l('ward_hold', 1.0, 'upper'), c('fizzle', 0.5, 'upper'), c('dash', 0.4, 'full'),
];
const ritualist = [
  c('ritual_plant', 2.0, 'full'), c('ritual_inscribe', 0.9, 'full'), l('ritual_draw', 1.0, 'full'),
  c('ritual_strike', 0.6, 'full'), c('backlash', 1.0, 'full'),
];
const magister = [
  ...hexer, ...ritualist,
  ...['frost', 'fire', 'storm', 'stone', 'void'].map((e) => c(`shift_${e}`, 0.7, 'add')),
  c('phase_change', 2.0, 'full'),
];

const required = {
  wolf: [...everyone, ...party, ...wolf],
  minotaur: [...everyone, ...party, ...minotaur],
  naga: [...everyone, ...party, ...naga],
  heron: [...everyone, ...party, ...heron],
  reaver: [...everyone, ...ashen, ...reaver],
  bowman: [...everyone, ...ashen, ...bowman],
  brute: [...everyone, ...ashen, ...brute],
  hexer: [...everyone, ...ashen, ...hexer],
  ritualist: [...everyone, ...ashen, ...ritualist],
  magister: [...everyone, ...ashen, ...magister],
};

const s = (clip, layer, extra) => ({ clip, layer, ...extra });
const up = (clip, extra) => s(clip, 'upper', extra);
const full = (clip, extra) => s(clip, 'full', extra);

// `then` follows the first clip (second half of a two-part spell); `alt` alternates with it.
const spell = {
  ice_lance: up('flick'), rime_fan: up('sweep_low'), hail_crown: up('circle_overhead'), glissade: full('mob_glissade'),
  cinder_trio: up('flick'), flame_lash: up('whip'), comet: up('throw_overarm'), phoenix_rush: full('mob_phoenix'),
  arc: up('flick'), thunderclap: up('clap_overhead'), ball_lightning: up('push_both'),
  boltstep: full('mob_bolt_out', { then: 'mob_bolt_land' }),
  boulder: up('throw_overarm'), spine_ridge: up('stomp_rake'), obelisk: up('lift_palm', { then: 'shove' }),
  quakestep: full('mob_quake'),
  null_dart: up('flick'), gravity_well: up('fist_pull'), eclipse: up('beam_hold'),
  riftwalk: full('mob_rift_fold', { then: 'mob_rift_unfold' }),
  magma_maul: up('maul_cleave'), kiln_roar: up('kiln_roar'), slag_barrage: up('slag_heave'),
  horn_charge: full('horn_charge_start', { then: 'horn_charge_loop', end: 'horn_charge_toss' }),
  bulwark: up('bulwark_raise', { then: 'bulwark_hold' }),
  tidehook: up('tidehook'), riptide: up('riptide', { then: 'riptide_ride' }), constrict: full('constrict_strike'),
  mirrorpool: up('mirrorpool'), pour: up('pour'),
  pinions: up('pinions'), reedbed: up('reedbed'), stillpoint: up('stillpoint_hold', { then: 'stillpoint_strike' }),
  moult: up('moult'), crossing: full('crossing'),
  basic_wolf: up('basic_1', { alt: 'basic_2' }), basic_minotaur: up('basic_1', { alt: 'basic_2' }),
  basic_naga: up('basic_1', { alt: 'basic_2' }), basic_heron: up('strike', { alt: 'strike' }),
  reaver_lunge: full('lunge'), bowman_shot: up('draw', { then: 'loose' }),
  brute_overhead: full('overhead'), brute_sweep: full('sweep'),
  hexer_bolt: up('bolt'), hexer_hex: up('hex'), hexer_dash: full('dash'),
  sorn_ice_lance: up('bolt'), sorn_rime_fan: up('bolt'), sorn_hail_crown: up('hex'), sorn_glissade: full('dash'),
  sorn_cinder_trio: up('bolt'), sorn_flame_lash: up('bolt'), sorn_comet: up('hex'), sorn_phoenix_rush: full('dash'),
  sorn_arc: up('bolt'), sorn_thunderclap: up('hex'), sorn_ball_lightning: up('bolt'), sorn_boltstep: full('dash'),
  sorn_boulder: up('bolt'), sorn_spine_ridge: up('hex'), sorn_obelisk: up('hex'), sorn_quakestep: full('dash'),
  sorn_null_dart: up('bolt'), sorn_gravity_well: up('hex'), sorn_eclipse: up('bolt'), sorn_riftwalk: full('dash'),
};

const shift = {
  frost: 'shift_frost', fire: 'shift_fire', storm: 'shift_storm', stone: 'shift_stone', void: 'shift_void',
};

const act = {
  basic: ['basic_1', 'basic_2'],
  stagger: 'stagger', knockdown: 'knockdown', fall: 'fall', down: 'down', rise: 'rise', revived: 'revived',
  hit: 'hit', ward: 'ward_hold', swim: 'swim', float: 'float', slip: 'slip',
  ritual: {
    planting: 'ritual_plant', inscribing: 'ritual_idle', inscribe: 'ritual_inscribe', drawing: 'ritual_idle',
    gathering: 'ritual_gather', striking: 'ritual_strike', dwelling: 'ritual_idle', leaving: 'ritual_leave',
  },
  ashenRitual: {
    planting: 'ritual_plant', inscribing: 'ritual_inscribe', inscribe: 'ritual_inscribe', drawing: 'ritual_draw',
    gathering: 'ritual_draw', striking: 'ritual_strike', dwelling: 'ritual_draw', leaving: 'backlash',
  },
  hold: {
    strike: 'constrict_strike', miss: 'constrict_miss', wind: 'constrict_wind', hold: 'constrict_hold',
    squeeze: 'constrict_squeeze', bite: 'constrict_bite', release: 'constrict_release', torn: 'constrict_torn',
  },
  held: { default: 'bound', brute: 'bound_struggle', torn: 'tear_free' },
};

export const clips = Object.freeze({ required, spell, shift, act });
