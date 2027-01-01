// Dev scenes (TECH.md 23): each is a list of commands at given ticks. They only use commands
// and dev ops, so they keep working when the real simulation replaces the stub.
//
// Scene = { tick: default capture tick, hud?, phone?, loop?, steps: [[tick, (s) => Command[]]] }
// Tick 0 sets the stage. `dev` ops `view` and `play` are handled by dev.js itself.
import { cmd } from '../core/commands.js';
import { TICK, yawFromBearing } from '../core/constants.js';
import { data } from '../data/index.js';

const DEG = Math.PI / 180;
const NORTH = Math.PI;
const HOME = { x: -80, z: 124 };      // south of the Wether Gate, looking north
const FORMATION = { wolf: [0, 0], minotaur: [-3.5, 0.5], naga: [3.2, 0.8], heron: [2, 2.8] };
const ticks = (seconds) => Math.round(seconds * TICK);
const WOLF_ELEMENTS = data.actors.wolf.elements;
const FORMS = ['pillar', 'rift', 'wave', 'field', 'chain', 'vortex'];

const find = (s, kind, n = 0) => s.actors.filter((a) => a.kind === kind)[n];
const id = (s, kind, n = 0) => find(s, kind, n)?.id;
const dev = (op, args) => cmd.dev({ op, args });
const view = (args) => dev('view', args);
const foe = (kind, x, z, more) => ({ kind, x, z, yaw: 0, ...more });

/** A point `ahead` and `right` of someone at `at` looking along `yaw`. */
function offset(at, yaw, ahead, right = 0) {
  return {
    x: at.x + Math.sin(yaw) * ahead - Math.cos(yaw) * right,
    z: at.z + Math.cos(yaw) * ahead + Math.sin(yaw) * right,
  };
}

/** Clears the field, puts the party in formation and spawns the enemies, immortal and idle. */
function stage(s, { at = HOME, yaw = NORTH, foes = [] } = {}) {
  return [
    dev('remove', { side: 'ashen' }),
    dev('ai', { on: false }),
    dev('cooldowns', { off: true }),
    ...Object.entries(FORMATION).map(([kind, [right, back]]) => dev('teleport', {
      actor: id(s, kind), ...offset(at, yaw, -back, right), yaw,
    })),
    ...foes.map((f) => dev('spawn', f)),
    dev('immortal', { on: true }),
  ];
}

const AIM = (a) => ({ x: a.x, z: a.z, target: a.id });

/** Casts spell `spellId` with whoever owns it, shifting first where the slot needs it. */
function prepare(s, spell, actorId) {
  const actor = data.actors[spell.owner];
  const index = actor.spells.indexOf(spell.id);
  if (spell.owner === 'wolf' || spell.owner === 'magister') {
    return { slot: (index % 4) + 1, before: [dev('shift', { actor: actorId, element: actor.elements[index >> 2] })] };
  }
  if (actor.side === 'party') return { slot: index === 4 ? 'sig' : index + 1, before: [] };
  return { slot: index + 1, before: [] };
}

/** Ticks from the release to a picture that shows the spell. */
function shownAfter(spell) {
  const byKind = {
    projectile: 6, cone: 5, orbit: 40, ring: 4, orb: 45, line: 9, obelisk: 14, field: 30, beam: 70, taunt: 5,
    lobs: 40, bulwark: 6, constrict: 100, pool: 20, tether: 40, fan: 9, strike: ticks(1.5) + 4, heal: 4, melee: 3,
    basic: 4, meteor: ticks(spell.args.fall ?? 0) - 6, lob: 14, chain: 8,
  };
  return byKind[spell.kind] ?? ticks((spell.args.dur ?? 0.4) * 0.6);
}

function spellScene(spellId) {
  const spell = data.spells[spellId];
  if (!spell) return null;
  const party = data.actors[spell.owner].side === 'party';
  const basic = spell.kind === 'basic';
  const near = spell.range && spell.range < 7;
  const foes = party
    ? [foe('reaver', -80, near ? 121.5 : 116), foe('reaver', -77.5, near ? 122 : 113), foe('bowman', -83.5, 111)]
    : [foe(spell.owner, -80, near ? 121.5 : 114, spell.element ? { element: spell.element } : {})];
  const casterKind = spell.owner;
  const at = 30;
  return {
    tick: at + 1 + ticks(spell.cast) + shownAfter(spell),
    steps: [
      [0, (s) => [
        ...stage(s, { foes }),
        // A companion who casts changes places with the wolf, to stand where he can be seen.
        ...(party && casterKind !== 'wolf' ? [
          dev('teleport', { actor: id(s, casterKind), ...HOME, yaw: NORTH }),
          dev('teleport', { actor: id(s, 'wolf'), x: HOME.x - 4, z: HOME.z + 2, yaw: NORTH }),
        ] : []),
        dev('set', { actor: id(s, 'minotaur'), hp: 60, mana: 30 }),
        view({ preset: 'fight', yaw: NORTH, x: -80, z: 119, distance: 15, pitch: -30 * DEG }),
      ]],
      [at - 2, (s) => (party && spell.owner !== 'wolf' ? [] : prepare(s, spell, id(s, casterKind)).before)],
      [at, (s) => {
        const caster = find(s, casterKind);
        const enemy = party ? find(s, 'reaver') : find(s, 'wolf');
        const ally = ['tether', 'heal'].includes(spell.kind) ? find(s, 'minotaur') : null;
        const aim = AIM(ally ?? enemy);
        if (basic) return [cmd.aim({ ...aim, y: 1, actor: caster.id }), cmd.basic({ on: true, actor: caster.id })];
        return [cmd.cast({ ...aim, actor: caster.id, slot: prepare(s, spell, caster.id).slot })];
      }],
      // An arrow for the Bulwark to stop.
      ...(spell.kind === 'bulwark' ? [[1, (s) => [cmd.cast({ actor: id(s, 'bowman'), slot: 1, ...AIM(find(s, 'wolf')) })]]] : []),
    ],
  };
}

const TRIGGER = {
  frost: 'ice_lance', fire: 'cinder_trio', storm: 'arc', stone: 'boulder', void: 'null_dart', tide: 'tidehook',
  lifedeath: 'pinions', impact: 'boulder',
};

function reactionScene(reactionId) {
  const reaction = data.reactions[reactionId];
  if (!reaction) return null;
  const [a, b] = reaction.pair;
  const status = reactionId === 'shatter' ? 'frozen' : data.elements[a]?.prime ?? a;
  const spell = data.spells[TRIGGER[b]];
  const foes = [foe('reaver', -80, 117), foe('reaver', -78.4, 115.4), foe('reaver', -81.8, 115)];
  const at = 30;
  return {
    tick: at + 1 + ticks(spell.cast) + (spell.kind === 'lob' ? ticks(8 / spell.args.speed) + 4 : spell.kind === 'fan' ? 16 : 14),
    steps: [
      [0, (s) => [...stage(s, { foes }), view({ preset: 'fight', yaw: NORTH, x: -80, z: 119, distance: 11, pitch: -30 * DEG })]],
      [8, (s) => s.actors.filter((x) => x.side === 'ashen')
        .map((x) => dev('prime', { actor: x.id, status, stacks: status === 'wither' ? 3 : 1, dur: 10 }))],
      [at - 2, (s) => prepare(s, spell, id(s, spell.owner)).before],
      [at, (s) => [cmd.cast({ actor: id(s, spell.owner), slot: prepare(s, spell, id(s, spell.owner)).slot, ...AIM(find(s, 'reaver')) })]],
    ],
  };
}

const crowd = (x, z) => [
  foe('reaver', x - 3, z + 1), foe('reaver', x + 3, z), foe('reaver', x, z - 3), foe('brute', x + 1, z + 3),
  foe('bowman', x - 3.5, z - 2),
];
const gatherTicks = (n) => ticks(data.tuning.ritual.gatherBase + data.tuning.ritual.gatherPer * (n - 1));

function cataclysmScene(cataclysmId, form = 'field') {
  const cataclysm = data.cataclysms[cataclysmId];
  if (!cataclysm || !FORMS.includes(form)) return null;
  const caster = cataclysm.caster === 'any' ? 'wolf' : cataclysm.caster;
  const sigils = cataclysmId === 'confluence' ? 5 : 3;
  return {
    tick: 3 + gatherTicks(sigils) + 14,
    steps: [
      [0, (s) => [
        ...stage(s, { foes: crowd(-80, 108) }),
        view({ preset: 'fight', yaw: NORTH, x: -80, z: 111, distance: 24, pitch: -38 * DEG }),
      ]],
      [2, (s) => [dev('ritual', {
        actor: id(s, caster), cataclysm: cataclysmId, form, n: sigils, at: { x: -80, z: 108 }, from: 'gathering',
      })]],
    ],
  };
}

// The wolf alone, seen from the front at close range.
const closeUp = (s, kind = 'wolf', height = 0) => [
  ...stage(s, {}),
  ...Object.keys(FORMATION).filter((k) => k !== kind).map((k, i) => dev('teleport', { actor: id(s, k), x: -92 - i * 3, z: 130 })),
  dev('teleport', { actor: id(s, kind), ...HOME, yaw: NORTH }),
  view({ preset: 'fight', yaw: 0, x: HOME.x, z: HOME.z, distance: 4.5 + height, pitch: -10 * DEG }),
];

const coatScene = (element) => WOLF_ELEMENTS.includes(element) && {
  tick: 30,
  steps: [[0, (s) => [...closeUp(s), dev('shift', { actor: id(s, 'wolf'), element })]]],
};

const shiftScene = (from, to) => WOLF_ELEMENTS.includes(from) && WOLF_ELEMENTS.includes(to) && {
  tick: 30 + ticks(data.tuning.shift.ready) + 6,
  steps: [
    [0, (s) => [...closeUp(s), dev('shift', { actor: id(s, 'wolf'), element: from })]],
    [30, (s) => [cmd.shift({ actor: id(s, 'wolf'), element: to })]],
  ],
};

function avatarScene(kind, clip = 'idle') {
  if (!data.actors[kind] || kind === 'anchor') return null;
  const party = data.actors[kind].side === 'party';
  const row = data.clips.required[kind].find((c) => c.name === clip);
  if (!row) return null;
  return {
    tick: 30,
    steps: [
      [0, (s) => (party ? closeUp(s, kind) : [
        ...closeUp(s),
        dev('teleport', { actor: id(s, 'wolf'), x: -96, z: 130 }),
        dev('spawn', { kind, ...HOME, yaw: NORTH }),
      ])],
      [5, (s) => [dev('play', { actorId: id(s, kind), clip, layer: row.layer })]],
    ],
  };
}

function constrictScene(enemy) {
  if (data.actors[enemy]?.side !== 'ashen' || enemy === 'anchor') return null;
  return {
    tick: 150,
    steps: [
      [0, (s) => [
        ...stage(s, { foes: [foe(enemy, -77, 123.5)] }),
        view({ preset: 'fight', yaw: NORTH, x: -77, z: 125, distance: 8, pitch: -20 * DEG }),
      ]],
      [10, (s) => [cmd.cast({ actor: id(s, 'naga'), slot: 3, ...AIM(find(s, enemy)) })]],
    ],
  };
}

// The wolf wards in his five elements beside a Hexer's ward of the same one. Tide and Life and Death
// have no Ashen ward, so the companion who holds the element wards alone.
const HOLDERS = { tide: 'naga', lifedeath: 'heron' };

function wardScene(element) {
  if (!data.elements[element]) return null;
  const holder = HOLDERS[element];
  const kind = holder ?? 'wolf';
  return {
    tick: 90,
    steps: [
      [0, (s) => [
        ...stage(s, { foes: holder ? [] : [foe('hexer', -77, 120, { element })] }),
        ...(holder ? [
          dev('teleport', { actor: id(s, holder), ...HOME, yaw: NORTH }),
          dev('teleport', { actor: id(s, 'wolf'), x: HOME.x - 4, z: HOME.z + 2, yaw: NORTH }),
        ] : [dev('shift', { actor: id(s, 'wolf'), element })]),
        view({
          preset: 'fight', yaw: NORTH, x: holder ? HOME.x : -79, z: holder ? HOME.z : 123, distance: 8, pitch: -20 * DEG,
        }),
      ]],
      [2, (s) => (holder ? [kind] : [kind, 'hexer']).map((who) => cmd.ward({ actor: id(s, who), on: true }))],
    ],
  };
}

function regionScene(regionId) {
  const region = data.world.regions[regionId];
  if (!region) return null;
  const stone = data.world.waystones.find((w) => w.id === `way_${regionId}`);
  const at = stone ?? { x: (region.bounds.minX + region.bounds.maxX) / 2, z: (region.bounds.minZ + region.bounds.maxZ) / 2 };
  return {
    tick: 30,
    steps: [[0, (s) => [...stage(s, { at }), view({ preset: 'roam', yaw: NORTH })]]],
  };
}

// VISUAL.md 8.9 / ARCHITECTURE.md 8.9: the frame every budget is measured on.
const BENCH_WOLF = { x: -80, z: 114 };
const BENCH_FOES = {
  high: { reaver: 5, bowman: 3, brute: 2, hexer: 3, ritualist: 1 },
  medium: { reaver: 5, bowman: 3, brute: 1, hexer: 2, ritualist: 1 },
  low: { reaver: 4, bowman: 2, brute: 1, hexer: 2, ritualist: 1 },
};

function halfRing(counts) {
  const kinds = Object.entries(counts).flatMap(([kind, n]) => Array(n).fill(kind));
  return kinds.map((kind, i) => {
    const angle = (((i * 5) % kinds.length) / (kinds.length - 1) - 0.5) * 140 * DEG;
    const r = 8 + ((i * 7) % kinds.length) / (kinds.length - 1) * 18;
    const spot = offset(BENCH_WOLF, NORTH, Math.cos(angle) * r, Math.sin(angle) * r);
    return foe(kind, spot.x, spot.z, { yaw: Math.atan2(BENCH_WOLF.x - spot.x, BENCH_WOLF.z - spot.z) });
  });
}

function benchScene({ tier = 'high' } = {}) {
  const wolfCast = (slot, ahead, right = 0) => (s) => [cmd.cast({ actor: id(s, 'wolf'), slot, ...offset(BENCH_WOLF, NORTH, ahead, right) })];
  const cast = (kind, slot, ahead, right = 0) => (s) => [cmd.cast({ actor: id(s, kind), slot, ...offset(BENCH_WOLF, NORTH, ahead, right) })];
  const shift = (element) => (s) => [cmd.shift({ actor: id(s, 'wolf'), element })];
  // Every loop starts from the same party: in place, whole and without statuses.
  const home = (s) => [
    ...Object.entries(FORMATION).map(([kind, [right, back]]) => dev('teleport', {
      actor: id(s, kind), ...offset(BENCH_WOLF, NORTH, -back, right), yaw: NORTH,
    })),
    dev('shift', { actor: id(s, 'wolf'), element: 'fire' }),
    ...Object.keys(FORMATION).map((kind) => {
      const { hpMax, manaMax, ward } = find(s, kind);
      return dev('set', { actor: id(s, kind), hp: hpMax, mana: manaMax, ward: ward.max, down: false, clear: true });
    }),
  ];
  // Every enemy repeats its first attack every 3 s, a few of them in each tick of that window.
  const attacks = Array.from({ length: 6 }, (_, wave) => [2 + wave * 30, (s) => s.actors
    .filter((a) => a.side === 'ashen' && data.actors[a.kind].spells.length)
    .flatMap((a, i) => (i % 6 === wave ? [cmd.cast({ actor: a.id, slot: 1, ...AIM(find(s, ['wolf', 'minotaur'][i % 2])) })] : []))]);
  const repeats = [0, 180, 360, 540, 720, 900, 1080].flatMap((base) => attacks.map(([at, run]) => [base + at, run]));
  const at = (seconds) => Math.max(2, ticks(seconds));
  return {
    tick: ticks(14.7),
    loop: ticks(20),
    steps: [
      [0, (s) => [
        ...stage(s, { at: BENCH_WOLF, foes: halfRing(BENCH_FOES[tier]) }),
        // The party has to live through the enemies' attacks, or the ritual never strikes.
        ...Object.keys(FORMATION).map((kind) => dev('immortal', { actor: id(s, kind), on: true, steady: true })),
        view({ preset: 'fight', yaw: NORTH, x: BENCH_WOLF.x, z: BENCH_WOLF.z, distance: 9, pitch: -22 * DEG }),
      ]],
      [1, home],
      ...repeats.filter(([t]) => t < ticks(20)),
      [at(0), wolfCast(3, 14)],
      [at(1.5), shift('storm')],
      [at(2), wolfCast(1, 12)],
      [at(3), wolfCast(3, 16)],
      [at(4), shift('frost')],
      [at(4.5), wolfCast(4, 9)],
      [at(5), wolfCast(2, 16)],
      [at(6), cast('minotaur', 3, 13, -4)],
      [at(7), cast('minotaur', 'sig', 6, -3)],
      [at(8), cast('naga', 2, 12, 3)],
      [at(9), cast('naga', 4, 2, 5)],
      [at(10), cast('heron', 2, 10, -3)],
      [at(11), cast('heron', 1, 12, 1)],
      [at(12), (s) => [dev('ritual', {
        actor: id(s, 'wolf'), cataclysm: 'sunfall', form: 'field', n: 5, size: 20, at: offset(BENCH_WOLF, NORTH, 16),
        from: 'gathering',
      })]],
    ],
  };
}

// The states of the ten concept shots (VISUAL.md 16).
const shot = (spec, steps) => ({ ...spec, steps });
const element = (s, e, kind = 'wolf') => dev('shift', { actor: id(s, kind), element: e });
const walk = (yaw) => cmd.move({ x: Math.sin(yaw), z: Math.cos(yaw) });

const gateCamp = () => [
  foe('reaver', -83, 108), foe('reaver', -77, 107), foe('bowman', -82.5, 104), foe('hexer', -77.5, 103, { element: 'frost' }),
];
const EAST = yawFromBearing(90);

/** Target 07 and 08: the wolf planted 30 m before the Wether Gate, guarded. */
function planted(s, sigils, more) {
  const at = { x: -80, z: 130 };
  return [
    ...stage(s, { at, foes: gateCamp() }),
    element(s, 'fire'),
    dev('teleport', { actor: id(s, 'naga'), x: -76.5, z: 131, yaw: -100 * DEG }),
    dev('teleport', { actor: id(s, 'heron'), x: -83, z: 128, yaw: NORTH }),
    dev('teleport', { actor: id(s, 'minotaur'), x: -79, z: 125, yaw: NORTH }),
    // Low mana, or Pour would find him full and let go at once.
    dev('set', { actor: id(s, 'wolf'), mana: 10 }),
    dev('ritual', {
      actor: id(s, 'wolf'), form: 'field', sigils: sigils.map(([type, e]) => ({ type, element: e })), ...more,
    }),
  ];
}
const SIGILS = [['strike', 'fire'], ['bind', 'void'], ['dwell', 'fire']];
const RITUAL_WHEEL = { preset: 'ritual', yaw: NORTH, x: -80, z: 131.5, distance: 14, pitch: -32 * DEG };

const targets = {
  'target-01': shot({ tick: 100 }, [
    [0, (s) => [
      dev('remove', { side: 'ashen' }),
      ...Object.entries(FORMATION).map(([kind, [right, back]]) => dev('teleport', {
        actor: id(s, kind), ...offset({ x: -132, z: 148 }, yawFromBearing(45), -back, right), yaw: yawFromBearing(45),
      })),
      view({ preset: 'roam', yaw: yawFromBearing(45), distance: 11, pitch: -14 * DEG }),
    ]],
    [1, () => [walk(yawFromBearing(45))]],
  ]),
  'target-02': shot({ tick: 92 }, [
    [0, (s) => [
      ...stage(s, { at: { x: -120, z: -35 }, foes: [foe('reaver', -122, -44), foe('reaver', -117.5, -42), foe('reaver', -125, -47)] }),
      view({ preset: 'fight', yaw: NORTH }),
    ]],
    [20, (s) => [cmd.cast({ actor: id(s, 'wolf'), slot: 1, x: -112, z: -55 })]],
    [40, () => [walk(yawFromBearing(350))]],
    [60, (s) => [cmd.shift({ actor: id(s, 'wolf'), element: 'fire' })]],
    [79, (s) => [cmd.cast({ actor: id(s, 'reaver'), slot: 1, ...AIM(find(s, 'wolf')) })]],
  ]),
  // Fork: the bolt from the claws and three of its four jumps are alight.
  'target-03': shot({ tick: 55, phone: true, hud: true }, [
    [0, (s) => [
      ...stage(s, {
        at: { x: -58, z: -5 }, yaw: EAST,
        foes: [foe('reaver', -50, -8), foe('reaver', -48, -4), foe('reaver', -46, -7), foe('bowman', -45, -2), foe('reaver', -49, -1)],
      }),
      element(s, 'storm'),
      dev('set', { actor: id(s, 'wolf'), ward: 15, cadence: 2 }),
      view({ preset: 'fight', yaw: EAST }),
    ]],
    [10, (s) => s.actors.filter((a) => a.side === 'ashen').map((a) => dev('prime', { actor: a.id, status: 'soaked', dur: 8 }))],
    [20, (s) => [cmd.cast({ actor: id(s, 'naga'), slot: 2, x: -48, z: -4 })]],
    [40, (s) => [cmd.cast({ actor: id(s, 'wolf'), slot: 1, ...AIM(find(s, 'reaver')) })]],
  ]),
  'target-04': shot({ tick: 84 }, [
    [0, (s) => [
      ...stage(s, { at: { x: 4, z: -118 }, foes: [foe('reaver', 3, -135), foe('reaver', 6.5, -124), foe('bowman', -3, -138)] }),
      view({ preset: 'fight', yaw: NORTH }),
    ]],
    [6, (s) => [
      dev('prime', { actor: id(s, 'reaver', 0), status: 'frozen', dur: 8 }),
      dev('prime', { actor: id(s, 'reaver', 1), status: 'chill', dur: 8 }),
    ]],
    [10, (s) => [cmd.cast({ actor: id(s, 'wolf'), slot: 4, x: 4, z: -128 })]],
    [46, (s) => [cmd.shift({ actor: id(s, 'wolf'), element: 'fire' })]],
    [66, (s) => [
      cmd.cast({ actor: id(s, 'wolf'), slot: 4, x: 4, z: -119 }),
      cmd.cast({ actor: id(s, 'bowman'), slot: 1, ...AIM(find(s, 'wolf')) }),
    ]],
  ]),
  // Both arrows meet the wall inside its first 0.18 s; the picture is taken while they fly back.
  'target-05': shot({ tick: 90 }, [
    [0, (s) => [
      ...stage(s, {
        at: { x: 160, z: 0 }, yaw: EAST,
        foes: [foe('hexer', 176, -0.5, { element: 'frost' }), foe('bowman', 174, -3.5), foe('bowman', 175, 4), foe('brute', 170, 5)],
      }),
      // Borran behind the wall and Ysra out of the way of the feathers.
      dev('teleport', { actor: id(s, 'minotaur'), x: 160.5, z: -3, yaw: EAST }),
      dev('teleport', { actor: id(s, 'naga'), x: 157.5, z: 5, yaw: EAST }),
      element(s, 'stone'),
      view({ preset: 'fight', yaw: EAST }),
    ]],
    [2, (s) => [
      dev('set', { actor: id(s, 'wolf'), ward: 40 }),
      dev('set', { actor: id(s, 'heron'), ward: 15 }),
      dev('set', { actor: id(s, 'hexer'), ward: 40 }),
    ]],
    [20, (s) => [0, 1].map((n) => cmd.cast({ actor: id(s, 'bowman', n), slot: 1, ...AIM(find(s, 'wolf')) }))],
    [63, (s) => [cmd.cast({ actor: id(s, 'heron'), slot: 1, x: 172, z: 1.8 })]],
    [76, (s) => [cmd.callBulwark({ x: 162.2, z: 0, yaw: EAST })]],
    [78, (s) => [cmd.cast({ actor: id(s, 'wolf'), slot: 1, ...AIM(find(s, 'hexer')) })]],
  ]),
  'target-06': shot({ tick: 90, hud: true }, [
    [0, (s) => [
      ...stage(s, {
        at: { x: 121, z: 170 }, yaw: EAST,
        foes: [foe('ritualist', 133, 171, { element: 'fire' }), foe('brute', 128, 167), foe('hexer', 130, 176, { element: 'fire' }), foe('bowman', 131, 164)],
      }),
      element(s, 'frost'),
      view({ preset: 'ritual', yaw: EAST, x: 120, z: 170, distance: 20, pitch: -50 * DEG }),
    ]],
    [2, (s) => [dev('ritual', { actor: id(s, 'ritualist'), cataclysm: 'sunfall', form: 'field', n: 3, at: { x: 121, z: 170 }, from: 'gathering' })]],
    // Both shots have left the string and are still in the air when the pause falls.
    [30, (s) => [cmd.cast({ actor: id(s, 'bowman'), slot: 1, ...AIM(find(s, 'naga')) })]],
    [46, (s) => [cmd.cast({ actor: id(s, 'hexer'), slot: 1, ...AIM(find(s, 'wolf')) })]],
    [88, (s) => [
      cmd.pause({ on: true }),
      cmd.order({ actor: id(s, 'wolf'), order: { kind: 'move', x: 121, z: 162 } }),
      cmd.order({ actor: id(s, 'minotaur'), order: { kind: 'cast', slot: 'sig', spell: 'bulwark', x: 126, z: 165 } }),
      cmd.order({ actor: id(s, 'minotaur'), order: { kind: 'attack', targetId: id(s, 'brute') } }),
      cmd.order({ actor: id(s, 'naga'), order: { kind: 'cast', slot: 1, spell: 'tidehook', x: 133, z: 171, targetId: id(s, 'ritualist') } }),
      cmd.order({ actor: id(s, 'naga'), order: { kind: 'cast', slot: 3, spell: 'constrict', x: 133, z: 171, targetId: id(s, 'ritualist') } }),
      cmd.order({ actor: id(s, 'heron'), order: { kind: 'move', x: 119.5, z: 176.5 } }),
      cmd.order({ actor: id(s, 'heron'), order: { kind: 'cast', slot: 2, spell: 'reedbed', x: 129, z: 174 } }),
    ]],
  ]),
  'target-07': shot({ tick: 106 }, [
    [0, (s) => [...planted(s, SIGILS, { from: 'inscribing', draw: false }), view(RITUAL_WHEEL)]],
    [10, (s) => [cmd.cast({ actor: id(s, 'naga'), slot: 'sig', ...AIM(find(s, 'wolf')) })]],
    [60, (s) => [
      cmd.move({ actor: id(s, 'reaver', 0), x: 0.1, z: 0.99 }),
      cmd.move({ actor: id(s, 'reaver', 1), x: -0.2, z: 0.98 }),
      cmd.cast({ actor: id(s, 'bowman'), slot: 1, ...AIM(find(s, 'heron')) }),
    ]],
    [100, (s) => [view({ ...RITUAL_WHEEL, aiming: { actor: id(s, 'minotaur'), slot: 'sig', x: -80, z: 119 } })]],
  ]),
  // The last moment of the drawing, with the loop all but closed.
  'target-08': shot({ tick: 60, hud: true }, [
    [0, (s) => [
      ...planted(s, [...SIGILS, ['echo', 'fire']], { from: 'drawing', at: { x: -80, z: 106 } }),
      view({ preset: 'ritual', yaw: NORTH, x: -80, z: 127, distance: 24, pitch: -38 * DEG }),
    ]],
    [10, (s) => [cmd.cast({ actor: id(s, 'naga'), slot: 'sig', ...AIM(find(s, 'wolf')) })]],
  ]),
  'target-09': shot({ tick: 3 + gatherTicks(3) + 15 }, [
    [0, (s) => [
      ...stage(s, { at: { x: -80, z: 130 }, foes: crowd(-80, 106) }),
      element(s, 'fire'),
      view({ preset: 'witness', yaw: NORTH, x: -80, z: 120, distance: 18, pitch: -16 * DEG }),
    ]],
    [2, (s) => [dev('ritual', { actor: id(s, 'wolf'), cataclysm: 'black_sun', form: 'field', n: 3, at: { x: -80, z: 106 }, from: 'gathering' })]],
  ]),
  'target-10': shot({ tick: gatherTicks(3) }, [
    [0, (s) => {
      const at = { x: -132, z: -38 };
      const yaw = yawFromBearing(310);
      const right = offset(at, yaw, 0, 5);
      const middle = offset(at, yaw, 20);
      return [
        ...stage(s, { at, yaw, foes: crowd(middle.x, middle.z) }),
        cmd.select({ actor: id(s, 'naga') }),
        dev('teleport', { actor: id(s, 'naga'), ...at, yaw }),
        dev('teleport', { actor: id(s, 'wolf'), ...right, yaw }),
        view({ preset: 'witness', yaw, x: at.x, z: at.z, distance: 14, pitch: -20 * DEG }),
      ];
    }],
    [2, (s) => [dev('ritual', {
      actor: id(s, 'naga'), cataclysm: 'spring_tide', form: 'wave', n: 3, at: offset({ x: -132, z: -38 }, yawFromBearing(310), 16), from: 'gathering',
    })]],
  ]),
};

const families = {
  spell: (a) => spellScene(a),
  react: (a) => reactionScene(a),
  cata: (a, b) => cataclysmScene(a, b),
  coat: (a) => coatScene(a),
  shift: (a, b) => shiftScene(a, b),
  avatar: (a, b) => avatarScene(a, b),
  constrict: (a) => constrictScene(a),
  ward: (a) => wardScene(a),
  region: (a) => regionScene(a),
};

/** The scene of a name such as `bench`, `target-03` or `spell:comet`; throws if there is none. */
export function sceneFor(name, options) {
  const [family, ...parts] = name.split(':');
  const build = parts.length <= families[family]?.length ? families[family] : null;
  const scene = name === 'bench' ? benchScene(options) : targets[name] ?? build?.(...parts);
  if (!scene) throw new Error(`unknown scene ${name}`);
  return scene;
}

export const sceneNames = Object.freeze(['bench', ...Object.keys(targets), ...Object.keys(families).map((f) => `${f}:`)]);
