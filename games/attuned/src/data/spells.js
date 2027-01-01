// All spells: the party's 32, the 3 signatures, the 4 basic attacks and the Ashen attacks.
// Fields: ARCHITECTURE.md 8.5. Metres and seconds; keys ending in Deg are degrees.
// `damage`/`heal` per hit (per feather, zap, rock or second as the kind says). `range` is the reach.
// Ashen spells also have `tell` (equal to `cast`) and `shape`, relative to the attacker: a sector or
// capsule starts there; a disc lies `offset` metres ahead of it, or on the aimed point without one.
// element null and prime id null: the caster's element and its prime.

const BASE = {
  input: 'press', echo: 'full', tags: [], cast: 0.12, cd: 0, mana: 0, manaPerS: 0, range: 0,
  damage: 0, heal: 0, poise: 0, prime: null, args: {}, preview: null, icon: null, rootsCaster: false,
};
const spell = (id, name, owner, element, slot, kind, values) => Object.freeze({
  ...BASE, id, name, owner, element, slot, kind, ...values,
});
const prime = (id, stacks = 1) => ({ id, stacks });
const impact = ['impact'];
const MOVE = 'landing';

const wolf = [
  spell('ice_lance', 'Ice Lance', 'wolf', 'frost', 1, 'projectile', {
    cast: 0.12, cd: 1.5, mana: 10, range: 30, damage: 18, poise: 10, prime: prime('chill'),
    args: { speed: 55, r: 0.2, count: 1, pierce: 3 }, preview: { type: 'lane', w: 0.4 }, icon: 'frost-0',
  }),
  spell('rime_fan', 'Rime Fan', 'wolf', 'frost', 2, 'cone', {
    cast: 0.18, cd: 6, mana: 20, range: 8, damage: 12, poise: 10, prime: prime('chill', 2),
    args: { arcDeg: 80, dur: 0.2 }, preview: { type: 'sector', arcDeg: 80 }, icon: 'frost-1',
  }),
  spell('hail_crown', 'Hail Crown', 'wolf', 'frost', 3, 'orbit', {
    cast: 0.2, cd: 10, mana: 22, range: 9, damage: 8, poise: 4, prime: prime('chill'),
    args: { count: 6, dur: 8, radius: 0.9, height: 2.6, speed: 45, r: 0.15, gap: 0.5 },
    preview: { type: 'self', r: 9 }, icon: 'frost-2',
  }),
  spell('glissade', 'Glissade', 'wolf', 'frost', 4, 'dash.slide', {
    cast: 0.12, cd: 4, mana: 14, range: 10, damage: 8, poise: 10, prime: prime('chill'), echo: MOVE,
    args: { dur: 0.35, w: 1.2, zone: 'ice_ribbon' }, preview: { type: 'lane', w: 1.2 }, icon: 'frost-3',
  }),
  spell('cinder_trio', 'Cinder Trio', 'wolf', 'fire', 1, 'projectile', {
    cast: 0.12, cd: 2, mana: 12, range: 22, damage: 8, poise: 4, prime: prime('burn'),
    args: { speed: 26, r: 0.2, count: 3, spreadDeg: 25, gap: 0.06, homing: 6, pierce: 1 },
    preview: { type: 'curves', w: 1.5 }, icon: 'fire-0',
  }),
  spell('flame_lash', 'Flame Lash', 'wolf', 'fire', 2, 'cone', {
    cast: 0.15, cd: 5, mana: 16, range: 6, damage: 22, poise: 15, prime: prime('burn'),
    args: { arcDeg: 140, dur: 0.18 }, preview: { type: 'sector', arcDeg: 140 }, icon: 'fire-1',
  }),
  spell('comet', 'Comet', 'wolf', 'fire', 3, 'meteor', {
    cast: 0.35, cd: 9, mana: 30, range: 24, damage: 40, poise: 35, prime: prime('burn'),
    args: { r: 3.5, fall: 0.6, height: 30, zone: 'burning', zoneR: 2 },
    preview: { type: 'target', r: 3.5 }, icon: 'fire-2',
  }),
  spell('phoenix_rush', 'Phoenix Rush', 'wolf', 'fire', 4, 'dash.flight', {
    cast: 0.12, cd: 5, mana: 18, range: 11, damage: 14, poise: 10, prime: prime('burn'), echo: MOVE,
    args: { dur: 0.4, w: 1.5, height: 1.2, zone: 'burning' }, preview: { type: 'lane', w: 1.5 }, icon: 'fire-3',
  }),
  spell('arc', 'Arc', 'wolf', 'storm', 1, 'chain', {
    cast: 0.12, cd: 2.5, mana: 14, range: 18, damage: 16, poise: 8, prime: prime('charge'),
    args: { targets: 5, jumpR: 6, falloff: 0.85, gap: 0.05 }, preview: { type: 'chain' }, icon: 'storm-0',
  }),
  spell('thunderclap', 'Thunderclap', 'wolf', 'storm', 2, 'ring', {
    cast: 0.2, cd: 7, mana: 20, range: 6, damage: 16, poise: 45, prime: prime('charge'), tags: impact,
    args: { r: 6, push: 4, dur: 0.15 }, preview: { type: 'self', r: 6 }, icon: 'storm-1',
  }),
  spell('ball_lightning', 'Ball Lightning', 'wolf', 'storm', 3, 'orb', {
    cast: 0.25, cd: 10, mana: 26, range: 18, damage: 6, poise: 4, prime: prime('charge'),
    args: { speed: 3.5, r: 0.4, height: 1.2, zapR: 4, every: 0.4, endR: 3, endDamage: 14 },
    preview: { type: 'corridor', w: 8 }, icon: 'storm-2',
  }),
  spell('boltstep', 'Boltstep', 'wolf', 'storm', 4, 'dash.strike', {
    cast: 0.12, cd: 6, mana: 16, range: 14, damage: 18, poise: 20, prime: prime('charge'), echo: MOVE,
    args: { dur: 0.06, r: 2.5, againMana: 6, steps: 3, againWindow: 0.6 },
    preview: { type: 'zigzag', r: 2.5 }, icon: 'storm-3',
  }),
  spell('boulder', 'Boulder', 'wolf', 'stone', 1, 'lob', {
    cast: 0.3, cd: 4, mana: 16, range: 18, damage: 30, poise: 60, prime: prime('cracked'), tags: impact,
    args: { r: 2.5, speed: 20, apex: 2, size: 0.55 }, preview: { type: 'lob', r: 2.5 }, icon: 'stone-0',
  }),
  spell('spine_ridge', 'Spine Ridge', 'wolf', 'stone', 2, 'line', {
    cast: 0.25, cd: 6, mana: 18, range: 12, damage: 24, poise: 40, prime: prime('cracked'), tags: impact,
    args: { w: 1.2, steps: 9, stepTime: 0.04, toss: 1 }, preview: { type: 'lane', w: 1.2 }, icon: 'stone-1',
  }),
  spell('obelisk', 'Obelisk', 'wolf', 'stone', 3, 'obelisk', {
    cast: 0.3, cd: 8, mana: 20, range: 16, damage: 34, poise: 70, prime: prime('cracked'), tags: impact, echo: 'none',
    args: { dur: 10, size: 0.9, h: 3.2, rise: 0.25, launchRange: 14, launchSpeed: 24, launchR: 3 },
    preview: { type: 'target', r: 0.64 }, icon: 'stone-2',
  }),
  spell('quakestep', 'Quakestep', 'wolf', 'stone', 4, 'dash.leap', {
    cast: 0.15, cd: 6, mana: 18, range: 9, damage: 26, poise: 60, prime: prime('cracked'), tags: impact, echo: MOVE,
    args: { dur: 0.75, r: 3, apex: 4.5 }, preview: { type: 'leap', r: 3 }, icon: 'stone-3',
  }),
  spell('null_dart', 'Null Dart', 'wolf', 'void', 1, 'projectile', {
    cast: 0.12, cd: 1.5, mana: 8, range: 30, damage: 10, poise: 6, prime: prime('hollow'),
    args: { speed: 40, r: 0.1, count: 1, pierce: 1, drainMana: 14, drainWard: 20 },
    preview: { type: 'lane', w: 0.2 }, icon: 'void-0',
  }),
  spell('gravity_well', 'Gravity Well', 'wolf', 'void', 2, 'field', {
    cast: 0.25, cd: 9, mana: 24, range: 18, damage: 4, poise: 6, prime: prime('hollow'),
    args: { r: 4, dur: 3, every: 0.5, pull: 5, height: 1.2 }, preview: { type: 'target', r: 4 }, icon: 'void-1',
  }),
  spell('eclipse', 'Eclipse', 'wolf', 'void', 3, 'beam', {
    cast: 0.2, cd: 8, mana: 8, manaPerS: 12, range: 16, damage: 10, poise: 4, prime: prime('hollow'),
    input: 'hold', echo: 'none',
    args: { dur: 3, minDur: 0.6, every: 0.1, damageMax: 34, w: 0.15, wMax: 0.6 },
    preview: { type: 'lane', w: 0.6 }, icon: 'void-2',
  }),
  spell('riftwalk', 'Riftwalk', 'wolf', 'void', 4, 'dash.blink', {
    cast: 0.12, cd: 5, mana: 16, range: 9, damage: 14, poise: 20, prime: prime('hollow'), echo: MOVE,
    args: { dur: 0.1, r: 2.5, startR: 2, returnWindow: 3 }, preview: { type: 'blink', r: 2.5 }, icon: 'void-3',
  }),
];

const minotaur = [
  spell('magma_maul', 'Magma Maul', 'minotaur', 'fire', 1, 'cone', {
    cast: 0.3, cd: 3, mana: 12, range: 3.2, damage: 32, poise: 50, prime: prime('burn'), tags: impact,
    args: { arcDeg: 160, dur: 0.18 }, preview: { type: 'sector', arcDeg: 160 }, icon: 'borran-0',
  }),
  spell('kiln_roar', 'Kiln Roar', 'minotaur', 'fire', 2, 'taunt', {
    cast: 0.25, cd: 12, mana: 22, range: 9, damage: 6, poise: 10, prime: prime('burn'), echo: 'none',
    args: { r: 9, dur: 0.3, tauntDur: 4, auraR: 2, auraDur: 6, every: 0.5 },
    preview: { type: 'self', r: 9 }, icon: 'borran-1',
  }),
  spell('slag_barrage', 'Slag Barrage', 'minotaur', 'fire', 3, 'lobs', {
    cast: 0.3, cd: 7, mana: 22, range: 16, damage: 10, poise: 15, prime: prime('burn'),
    args: { count: 5, spread: 2, r: 1.5, gap: 0.12, fall: 0.8, apex: 7, zone: 'slag', zoneR: 0.5 },
    preview: { type: 'scatter', r: 2 }, icon: 'borran-2',
  }),
  spell('horn_charge', 'Horn Charge', 'minotaur', 'fire', 4, 'dash.charge', {
    cast: 0.25, cd: 6, mana: 16, range: 12, damage: 28, poise: 70, prime: prime('burn'), tags: impact, echo: MOVE,
    args: { dur: 0.6, w: 1.6, toss: 3 }, preview: { type: 'lane', w: 1.6 }, icon: 'borran-3',
  }),
  spell('bulwark', 'Bulwark', 'minotaur', 'fire', 'sig', 'bulwark', {
    cast: 0.08, cd: 2.2, range: 14, input: 'aimRelease', echo: 'none',
    args: { r: 2.6, arcDeg: 100, h: 3, dur: 1.2, perfect: 0.18, manaPerPoint: 0.25 },
    preview: { type: 'bulwark', r: 2.6, arcDeg: 100 }, icon: 'borran-4',
  }),
];

const naga = [
  spell('tidehook', 'Tidehook', 'naga', 'tide', 1, 'projectile', {
    cast: 0.2, cd: 5, mana: 12, range: 14, damage: 8, poise: 15, prime: prime('soaked'),
    args: { speed: 40, r: 0.3, count: 1, pierce: 1, drag: 6, dragTime: 0.35 },
    preview: { type: 'hook', w: 0.6 }, icon: 'ysra-0',
  }),
  spell('riptide', 'Riptide', 'naga', 'tide', 2, 'dash.ride', {
    cast: 0.25, cd: 8, mana: 20, range: 12, damage: 10, poise: 25, prime: prime('soaked'), input: 'hold', echo: 'none',
    args: { w: 4, dur: 1, height: 0.8, zone: 'water_sheet' }, preview: { type: 'lane', w: 4 }, icon: 'ysra-1',
  }),
  spell('constrict', 'Constrict', 'naga', 'tide', 3, 'constrict', {
    cast: 0.12, cd: 9, mana: 10, manaPerS: 6, range: 5, damage: 5, poise: 10, prime: prime('soaked'),
    tags: impact, echo: 'none', rootsCaster: true,
    args: {
      r: 0.6, strikeTime: 0.13, windTime: 0.4, releaseTime: 0.4, every: 0.5, damageStep: 1, maxHold: 4,
      maxHoldBy: { brute: 2.5, magister: 1.5 }, missExposed: 0.5, manaShare: 0.5,
    },
    preview: { type: 'hold', r: 0.6 }, icon: 'ysra-2',
  }),
  spell('mirrorpool', 'Mirrorpool', 'naga', 'tide', 4, 'pool', {
    cast: 0.3, cd: 12, mana: 24, range: 10, echo: 'none',
    args: { r: 2, dur: 6, zone: 'mirrorpool', echoPower: 0.5, allyStatus: 'flow', manaRegen: 3 }, preview: { type: 'target', r: 2 }, icon: 'ysra-3',
  }),
  spell('pour', 'Pour', 'naga', 'tide', 'sig', 'tether', {
    cast: 0.15, manaPerS: 40, range: 16, input: 'hold', echo: 'none',
    args: { rate: 40 }, preview: { type: 'tether' }, icon: 'ysra-4',
  }),
];

const heron = [
  spell('pinions', 'Pinions', 'heron', 'lifedeath', 1, 'fan', {
    cast: 0.2, cd: 2.5, mana: 12, range: 12, damage: 4, heal: 4, poise: 4, prime: prime('wither', 2),
    args: { count: 9, arcDeg: 50, speed: 30, r: 0.15, perTarget: 3, allyStatus: 'mend' },
    preview: { type: 'sector', arcDeg: 50 }, icon: 'hernshaw-0',
  }),
  spell('reedbed', 'Reedbed', 'heron', 'lifedeath', 2, 'field', {
    cast: 0.3, cd: 9, mana: 22, range: 14, damage: 3, heal: 5, prime: prime('wither'),
    args: { r: 2.5, dur: 6, every: 1, slow: 0.35, zone: 'reedbed', allyStatus: 'mend' },
    preview: { type: 'target', r: 2.5 }, icon: 'hernshaw-1',
  }),
  spell('stillpoint', 'Stillpoint', 'heron', 'lifedeath', 3, 'strike', {
    cast: 0, cd: 8, mana: 18, range: 12, damage: 15, heal: 12, poise: 30, prime: prime('wither'),
    input: 'hold', echo: 'none',
    args: { maxWait: 1.5, damageMax: 70, healMax: 62 }, preview: { type: 'lane', w: 0.1 }, icon: 'hernshaw-2',
  }),
  spell('moult', 'Moult', 'heron', 'lifedeath', 4, 'heal', {
    cast: 0.25, cd: 10, mana: 26, range: 14, damage: 12, heal: 35, poise: 5, prime: prime('wither'),
    args: { cleanse: true, seek: 10 }, preview: { type: 'ally' }, icon: 'hernshaw-3',
  }),
  spell('crossing', 'Crossing', 'heron', 'lifedeath', 'sig', 'dash.glide', {
    cast: 0.1, cd: 5, mana: 14, range: 9, damage: 6, heal: 6, prime: prime('wither', 2), echo: 'none',
    args: { dur: 0.6, w: 3.6, height: 1, reviveFrac: 0.3, reviveCd: 40, reviveR: 1.5, allyStatus: 'mend' },
    preview: { type: 'lane', w: 3.6 }, icon: 'hernshaw-4',
  }),
];

const basic = (kind, name, element, range, args) => spell(`basic_${kind}`, name, kind, element, null, 'basic', {
  cast: 0.1, cd: 0.35, range, damage: 6, poise: 5, echo: 'none', args: { gain: 3, ...args },
});
// The wolf's basic takes his current attunement, hence element null.
const basics = [
  basic('wolf', 'Claw', null, 16, { speed: 40, r: 0.15 }),
  basic('minotaur', 'Backhand', 'fire', 3, { arcDeg: 90 }),
  basic('naga', 'Bite', 'tide', 2.5, { arcDeg: 90 }),
  basic('heron', 'Neck Strike', 'lifedeath', 8, {}),
];

const ashenSpell = (id, name, owner, element, kind, values) => spell(id, name, owner, element, null, kind, {
  echo: 'none', side: 'ashen', tell: values.cast, ...values,
});
const own = (stacks) => ({ id: null, stacks });
const ashen = [
  ashenSpell('reaver_lunge', 'Lunge', 'reaver', null, 'melee', {
    cast: 0.45, cd: 3, range: 3, damage: 16, poise: 15, args: { arcDeg: 70, lunge: 1.2 },
    shape: { type: 'sector', r: 3, arcDeg: 70 },
  }),
  ashenSpell('bowman_shot', 'Shot', 'bowman', null, 'projectile', {
    cast: 0.8, cd: 3, range: 30, damage: 14, poise: 6, args: { speed: 35, r: 0.15, count: 1, pierce: 1 },
    shape: { type: 'capsule', r: 0.15, length: 30 },
  }),
  ashenSpell('brute_overhead', 'Overhead', 'brute', null, 'melee', {
    cast: 0.9, cd: 4, range: 3, damage: 38, poise: 40, heavy: true, tags: impact, args: { offset: 2 },
    shape: { type: 'disc', r: 3, offset: 2 },
  }),
  ashenSpell('brute_sweep', 'Sweep', 'brute', null, 'melee', {
    cast: 0.7, cd: 3.5, range: 4, damage: 26, poise: 25, heavy: true, tags: impact, args: { arcDeg: 180 },
    shape: { type: 'sector', r: 4, arcDeg: 180 },
  }),
  ashenSpell('hexer_bolt', 'Hex Bolt', 'hexer', null, 'projectile', {
    cast: 0.6, cd: 2.5, mana: 12, range: 24, damage: 14, poise: 8, prime: own(1),
    args: { speed: 30, r: 0.2, count: 1, pierce: 1 }, shape: { type: 'capsule', r: 0.2, length: 24 },
  }),
  ashenSpell('hexer_hex', 'Hex', 'hexer', null, 'meteor', {
    cast: 0.9, cd: 6, mana: 20, range: 18, damage: 8, poise: 6, prime: own(2),
    args: { r: 1.5, fall: 0, slow: 0.3, slowDur: 2 }, shape: { type: 'disc', r: 1.5 },
  }),
  ashenSpell('hexer_dash', 'Ash Step', 'hexer', null, 'dash.slide', {
    cast: 0.2, cd: 5, mana: 10, range: 6, args: { dur: 0.4, w: 0.8 }, shape: { type: 'capsule', r: 0.4, length: 6 },
  }),
];

/** A wolf spell's aim preview, read as the ground an enemy's tell marks. */
function tellShape({ preview: p, range, args }) {
  switch (p.type) {
    case 'sector': return { type: 'sector', r: range, arcDeg: p.arcDeg };
    case 'curves': return { type: 'sector', r: range, arcDeg: 2 * args.spreadDeg };
    case 'lane':
    case 'corridor': return { type: 'capsule', r: p.w / 2, length: range };
    case 'chain': return { type: 'capsule', r: 0.2, length: range };
    case 'self': return { type: 'disc', r: p.r, offset: 0 };
    default: return { type: 'disc', r: p.r };
  }
}

// The Magister's versions of the wolf's spells: 0.7 damage, tells of at least half a second.
const weaker = (damage) => Math.round(damage * 7) / 10;
const sorn = wolf.map((s) => Object.freeze({
  ...s, id: `sorn_${s.id}`, owner: 'magister', slot: null, side: 'ashen', echo: 'none',
  damage: weaker(s.damage), cast: Math.max(s.cast, 0.5), tell: Math.max(s.cast, 0.5),
  args: Object.fromEntries(Object.entries(s.args).map(([key, v]) => [key, /damage/i.test(key) ? weaker(v) : v])),
  shape: tellShape(s), input: 'press', base: s.id,
}));

export const spells = Object.freeze(Object.fromEntries(
  [...wolf, ...minotaur, ...naga, ...heron, ...basics, ...ashen, ...sorn].map((s) => [s.id, s]),
));
