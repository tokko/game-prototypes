// The 21 reactions plus `quench`. `pair` is {prime element, hit element or 'impact'} in either order;
// `alt` lists further pairs for the same reaction. Effect ops run in sim/reactions.js.
// Effect args: r radius (m), dur (s), dist (m), mult factor, status/stacks what is applied.
const reaction = (id, name, a, b, mult, effects, more) => Object.freeze({
  id, name, pair: [a, b], ordered: false, priority: 50, keep: false, leaves: null, wolfPair: false,
  mult, effects, vfx: `react:${id}`, sound: `react:${id}`, ...more,
});
const wolf = { wolfPair: true };

export const reactions = Object.freeze({
  shatter: reaction('shatter', 'Shatter', 'frost', 'impact', 3, [
    { op: 'burst', r: 4, damage: 8, status: 'chill', stacks: 1 },
    { op: 'unprime', status: ['chill', 'frozen', 'cracked'] },
  ], { ...wolf, priority: 90, alt: [['frost', 'stone']], multChilled: 1.5, multCracked: 1.5 }),
  thaw: reaction('thaw', 'Thaw', 'frost', 'fire', 1.2, [
    { op: 'zone', surface: 'steam', r: 3, dur: 4 },
    { op: 'blind', r: 3, dur: 2 },
  ], { ...wolf, leaves: 'soaked' }),
  superconduct: reaction('superconduct', 'Superconduct', 'frost', 'storm', 1.25, [
    { op: 'bypassWard', alsoDrain: true },
  ], wolf),
  stasis: reaction('stasis', 'Stasis', 'frost', 'void', 1, [
    { op: 'store', dur: 1.5, mult: 1.3 },
  ], wolf),
  flashover: reaction('flashover', 'Flashover', 'fire', 'storm', 1, [
    { op: 'spread', status: 'burn', stacks: 1, reach: 'chain' },
    { op: 'burst', r: 2, damage: 12 },
  ], wolf),
  slag: reaction('slag', 'Slag', 'fire', 'stone', 1.2, [
    { op: 'prime', status: 'slagged', dur: 4 },
  ], wolf),
  backdraft: reaction('backdraft', 'Backdraft', 'fire', 'void', 1, [
    { op: 'burst', r: 0, damage: 'remainingBurn' },
    { op: 'pull', r: 5, dist: 3 },
  ], wolf),
  magnetise: reaction('magnetise', 'Magnetise', 'storm', 'stone', 1, [
    { op: 'prime', status: 'magnetised', dur: 4 },
    { op: 'pull', r: 6, dist: 6, damage: 10 },
  ], wolf),
  blackout: reaction('blackout', 'Blackout', 'storm', 'void', 1, [
    { op: 'drainWard', amount: 'all', toOwner: true },
    { op: 'silence', dur: 2 },
  ], wolf),
  deadfall: reaction('deadfall', 'Deadfall', 'stone', 'void', 1, [
    { op: 'lift', dur: 0.6, damage: 35 },
    { op: 'knockdown', r: 4, dur: 0.8 },
  ], wolf),
  fork: reaction('fork', 'Fork', 'tide', 'storm', 1.5, [
    { op: 'forkChain', r: 6, mult: 0.7 },
  ]),
  flash_freeze: reaction('flash_freeze', 'Flash Freeze', 'tide', 'frost', 1, [
    { op: 'prime', status: 'frozen', dur: 1.6 },
  ]),
  mire: reaction('mire', 'Mire', 'tide', 'stone', 1, [
    { op: 'zone', surface: 'mire', r: 2.5, dur: 4 },
  ]),
  undertow: reaction('undertow', 'Undertow', 'tide', 'void', 1, [
    { op: 'pull', r: 8, dist: 8, damage: 8, only: 'soaked' },
  ]),
  scald: reaction('scald', 'Scald', 'tide', 'fire', 1, [
    { op: 'burst', r: 3, damage: 10 },
    { op: 'blind', r: 3, dur: 1.5 },
    { op: 'unprime', status: ['soaked'] },
  ]),
  floodplain: reaction('floodplain', 'Floodplain', 'tide', 'lifedeath', 1, [
    { op: 'area', r: 5, water: 'body', status: 'wither', stacks: 2, ally: 'mend' },
    { op: 'zone', surface: 'reedbed', r: 2.5, dur: 3 },
  ]),
  pyre: reaction('pyre', 'Pyre', 'lifedeath', 'fire', 1, [
    { op: 'burst', r: 0, damagePerStack: 6, status: 'wither' },
    { op: 'healParty', amount: 12, when: 'death' },
  ]),
  galvanise: reaction('galvanise', 'Galvanise', 'lifedeath', 'storm', 1, [
    { op: 'spread', status: 'wither', stacks: 'own', reach: 'chain' },
  ]),
  winterkill: reaction('winterkill', 'Winterkill', 'lifedeath', 'frost', 1, [
    { op: 'spread', status: 'wither', stacks: 'own', reach: 'shatter', r: 4 },
  ], { keep: true, leaves: 'own' }),
  open_wound: reaction('open_wound', 'Open Wound', 'lifedeath', 'impact', 1, [
    { op: 'prime', status: 'wither', stacks: 'double' },
  ], { keep: true, priority: 80, alt: [['lifedeath', 'stone']], every: 3 }),
  reap: reaction('reap', 'Reap', 'lifedeath', 'void', 1, [
    { op: 'unprime', status: ['wither'] },
    { op: 'healParty', perStack: 3 },
  ]),
  quench: reaction('quench', 'Quench', 'slagged', 'frost', 1.2, [
    { op: 'prime', status: 'frozen', dur: 1.75 },
    { op: 'unprime', status: ['slagged'] },
  ], { ordered: true }),
});
