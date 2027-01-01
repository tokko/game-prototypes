// Ground zones and what changes them. `walk` affects whoever stands on it; slip is for enemies,
// haste (a speed bonus) for allies. dur 0 is permanent or set by the source.
const surface = (id, element, values) => Object.freeze({
  id, element, water: false, dur: 0, walk: { slow: 0, slip: false, haste: 0 }, edge: '#E8DCC0',
  damagePerS: 0, prime: null, ...values,
});
const water = (id, dur) => surface(id, 'tide', { water: true, dur, edge: '#E4F2E6', prime: 'soaked' });

const kinds = {
  ice_ribbon: surface('ice_ribbon', 'frost', { dur: 5, walk: { slow: 0, slip: true, haste: 0.35 }, edge: '#F2FAFF', prime: 'chill' }),
  ice_sheet: surface('ice_sheet', 'frost', { dur: 8, walk: { slow: 0, slip: true, haste: 0 }, edge: '#F2FAFF' }),
  puddle: water('puddle', 6),
  water_sheet: water('water_sheet', 6),
  mirrorpool: water('mirrorpool', 6),
  lake: water('lake', 0),
  tide_lake: water('tide_lake', 60),
  burning: surface('burning', 'fire', { dur: 3, edge: '#FF9A2E', damagePerS: 6, prime: 'burn' }),
  reedbed: surface('reedbed', 'lifedeath', { dur: 6, walk: { slow: 0.35, slip: false, haste: 0 }, edge: '#B8A070', prime: 'wither' }),
  mire: surface('mire', 'stone', { dur: 4, walk: { slow: 0.6, slip: false, haste: 0 }, edge: '#5A4A3C' }),
  steam: surface('steam', null, { dur: 4, edge: '#E8DCC0' }),
  rime: surface('rime', 'frost', { dur: 4, edge: '#F2FAFF' }),
  slag: surface('slag', 'fire', { dur: 3, edge: '#E2451B', damagePerS: 6 }),
  dim: surface('dim', 'void', { dur: 6, edge: '#3B1E5C', silences: true }),
  dwell: surface('dwell', null, { edge: '#E8DCC0' }),
};

// `on` is a surface kind, a solid kind, or 'water' for every surface with water: true.
const rules = [
  { on: 'ice_ribbon', element: 'fire', to: 'puddle', effect: 'steam' },
  { on: 'ice_sheet', element: 'fire', to: 'puddle', effect: 'steam' },
  { on: 'water', element: 'storm', to: null, effect: 'electrify', warn: 0.3, damage: 14 },
  { on: 'water', element: 'frost', to: 'ice_sheet', effect: 'freeze' },
  { on: 'mirrorpool', element: 'storm', to: null, effect: 'charged', dur: 2 },
  { on: 'mirrorpool', element: 'frost', to: null, effect: 'ice_dust', dur: 2 },
  { on: 'mirrorpool', element: 'fire', to: 'steam', effect: 'scald' },
  { on: 'reedbed', element: 'fire', to: 'burning', effect: null, dur: 3 },
  { on: 'obelisk', element: 'storm', to: null, effect: 'burst', damage: 20, r: 3, tags: ['impact'] },
  { on: 'obelisk', element: 'fire', to: null, effect: 'burst', damage: 20, r: 3, tags: ['impact'] },
  { on: 'burning', element: 'tide', to: 'steam', effect: null },
];

export const surfaces = Object.freeze({ kinds: Object.freeze(kinds), rules: Object.freeze(rules) });
