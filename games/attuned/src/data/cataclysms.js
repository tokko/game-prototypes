// The twenty cataclysms: what the rules and the HUD need, plus the module list of VISUAL.md 8.7.
// `ground` and `sky` are how long the mark stays and how long the sky takes to return (s).
// `timeline` is filled by src/vfx/ritual/cataclysms/<id>.js.
const COMMON = ['Footprint', 'CamRig', 'Hush'];
const cataclysm = (id, name, pair, primes, effects, modules, ground, sky, more) => Object.freeze({
  id, name, pair, caster: 'any', harms: true, primes, effects, modules: [...COMMON, ...modules],
  timeline: [], ground, sky, vfx: `cata:${id}`, ...more,
});
const p = (id, stacks = 1) => ({ id, stacks });
const zone = (surface, dur, more) => ({ op: 'zone', surface, dur, ...more });
const prime = (status, dur, more) => ({ op: 'prime', status, dur, ...more });
const pull = (dist, more) => ({ op: 'pull', dist, to: 'centre', ...more });
const push = (dist, dir, more) => ({ op: 'push', dist, dir, ...more });
const knockdown = (dur) => ({ op: 'knockdown', dur });
const solid = (kind, dur, more) => ({ op: 'solid', kind, dur, ...more });

export const cataclysms = Object.freeze(Object.fromEntries([
  cataclysm('long_winter', 'Long Winter', ['frost'], [p('chill')],
    [prime('frozen', 1.6), { op: 'surface', from: 'water', to: 'ice_sheet', dur: 30 }],
    ['SkyDarken', 'Precip', 'Front', 'Growth', 'Decal', 'FogBank', 'Flash'], 30, 3),
  cataclysm('steamburst', 'Steamburst', ['frost', 'fire'], [p('soaked')],
    [{ op: 'blind', dur: 3 }, push(3, 'out'), zone('steam', 12, { grow: 4 }), zone('puddle', 12, { r: 3, count: 4 })],
    ['Decal', 'Pillar', 'Shockwave', 'Debris', 'FogBank', 'Flood', 'Precip', 'LightRig'], 12, 3),
  cataclysm('whiteout', 'Whiteout', ['frost', 'storm'], [p('chill', 2), p('charge')],
    [{ op: 'blind', dur: 3 }, push(6, 'stroke'), zone('rime', 12)],
    ['SkyDarken', 'Precip', 'FogBank', 'Front', 'Bolts', 'Flash', 'Decal'], 12, 3),
  cataclysm('glaciers_teeth', "Glacier's Teeth", ['frost', 'stone'], [p('chill', 2), p('cracked')],
    [{ op: 'root', dur: 1.5 }, solid('ice_jaw', 30)],
    ['Fissure', 'FogBank', 'Growth', 'Debris', 'Shockwave', 'Decal'], 30, 4),
  cataclysm('dead_star', 'Dead Star', ['frost', 'void'], [p('chill'), p('hollow')],
    [{ op: 'store', dur: 1.5, mult: 1.3 }, prime('frozen', 1.6, { after: 1.5 }), zone('rime', 25)],
    ['SkyDarken', 'NightWindow', 'SkyBody', 'Bolts', 'Lens', 'Flash', 'Growth', 'Decal', 'Precip'], 25, 8),
  cataclysm('sunfall', 'Sunfall', ['fire'], [p('burn')],
    [{ op: 'area', r: 6, damage: 15, status: 'burn' }, zone('burning', 10, { minotaur: 'slag' })],
    ['SkyBody', 'LightRig', 'Pillar', 'Flash', 'Shockwave', 'Debris', 'Decal', 'Precip'], 30, 8),
  cataclysm('firestorm', 'Firestorm', ['fire', 'storm'], [p('burn'), p('charge')],
    [pull(4), { op: 'burst', damage: 15, count: 3, gap: 0.5, on: 'random' }, zone('burning', 8, { lanes: 3, w: 1.5 })],
    ['SkyDarken', 'CloudVortex', 'Pillar', 'Bolts', 'Debris', 'Decal', 'Precip'], 15, 6),
  cataclysm('caldera', 'Caldera', ['fire', 'stone'], [p('burn')],
    [prime('slagged', 4), knockdown(0.8), zone('slag', 20)],
    ['LightRig', 'Fissure', 'Growth', 'Pillar', 'Debris', 'Decal', 'Precip', 'SkyDarken'], 40, 8),
  cataclysm('black_sun', 'Black Sun', ['fire', 'void'], [p('hollow'), p('burn')],
    [{ op: 'burst', damage: 'remainingBurn' }, pull(4), { op: 'surface', from: 'burning', to: null, damage: 10 }],
    ['SkyBody', 'SkyDarken', 'LightRig', 'Pillar', 'Lens', 'Shockwave', 'Decal', 'Flash'], 30, 4),
  cataclysm('heavens_verdict', "Heaven's Verdict", ['storm'], [p('charge')],
    [{ op: 'stun', dur: 0.8 }],
    ['SkyDarken', 'CloudVortex', 'Bolts', 'Flash', 'Decal', 'LightRig'], 15, 10),
  cataclysm('lodestone', 'Lodestone', ['storm', 'stone'], [p('charge'), p('cracked')],
    [pull(10, { reach: 10 }), prime('magnetised', 6), { op: 'root', dur: 1.5 }, solid('monolith', 20)],
    ['Debris', 'Bolts', 'Growth', 'Shockwave', 'Decal'], 20, 4),
  cataclysm('null_tempest', 'Null Tempest', ['storm', 'void'], [p('charge'), p('hollow')],
    [{ op: 'drainWard', amount: 'all', toOwner: true }, { op: 'silence', dur: 3 }, zone('dim', 6)],
    ['SkyDarken', 'CloudVortex', 'Bolts', 'Flash', 'FogBank', 'Precip'], 8, 4),
  cataclysm('mountains_wake', "Mountain's Wake", ['stone'], [p('cracked')],
    [push(4, 'out'), knockdown(1.2), solid('ridge', 45)],
    ['Fissure', 'Growth', 'Debris', 'Shockwave', 'FogBank', 'Decal'], 45, 5),
  cataclysm('gravemaw', 'Gravemaw', ['stone', 'void'], [p('cracked'), p('hollow')],
    [{ op: 'lift', dur: 0.8 }, pull(4), knockdown(1.2)],
    ['Debris', 'Fissure', 'Growth', 'Lens', 'Shockwave', 'Decal'], 30, 4),
  cataclysm('event_horizon', 'Event Horizon', ['void'], [p('hollow')],
    [pull(8), { op: 'drainMana', amount: 40 }, { op: 'drainWard', amount: 'all' }],
    ['SkyDarken', 'NightWindow', 'Lens', 'Flash', 'Decal', 'Precip'], 30, 8),
  cataclysm('spring_tide', 'Spring Tide', ['tide'], [p('soaked')],
    [{ op: 'lift', dur: 0.8 }, push(6, 'fromCaster'), zone('tide_lake', 60)],
    ['SkyBody', 'SkyDarken', 'Flood', 'FogBank', 'Front', 'Decal', 'LightRig'], 60, 30, { caster: 'naga' }),
  cataclysm('last_autumn', 'Last Autumn', ['lifedeath'], [p('wither', 2)],
    [{ op: 'prime', status: 'wither', stacksPerBind: 1 }, { op: 'healParty', amount: 3, per: 'death' }],
    ['SkyDarken', 'Precip', 'Front', 'Decal', 'LightRig'], 30, 10, { caster: 'heron' }),
  cataclysm('second_spring', 'Second Spring', ['lifedeath'], [],
    [
      { op: 'revive', frac: 0.3 }, { op: 'heal', base: 25, perStrike: 15 },
      { op: 'commitWard', free: true }, { op: 'prime', status: 'mend', ally: true },
    ],
    ['LightRig', 'Pillar', 'Growth', 'Precip', 'Decal'], 30, 6, { caster: 'heron', harms: false }),
  cataclysm('the_turning', 'The Turning', ['lifedeath'], [p('wither')],
    [{ op: 'transferLife', frac: 0.5 }],
    ['SkyBody', 'LightRig', 'Precip', 'Decal'], 20, 4, { caster: 'heron' }),
  cataclysm('confluence', 'Confluence', ['frost', 'fire', 'storm', 'stone', 'void'], [p('hollow')],
    [
      { op: 'burst', damage: 'fifth', gap: 0.18, elements: ['stone', 'frost', 'fire', 'storm', 'void'] },
      { op: 'knockdown', dur: 1.2, after: 0.9 },
    ],
    ['Pillar', 'CloudVortex', 'SkyDarken', 'Fissure', 'Growth', 'Bolts', 'Lens', 'Flash', 'Decal'], 30, 10),
].map((c) => [c.id, c])));
