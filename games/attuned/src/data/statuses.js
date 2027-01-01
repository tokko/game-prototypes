// Statuses of ARCHITECTURE.md 8.2. dur 0 means "as long as the source says".
// `slow` is per stack, `armour` is a factor on damage taken, `tick` damage is per stack.
const ALL = ['move', 'mobility', 'cast', 'basic', 'ward', 'aim', 'stance'];
const status = (id, name, values) => Object.freeze({
  id, name, prime: null, side: 'foe', dur: 0, maxStacks: 1, slow: 0, tick: null,
  armour: 1, throughWard: false, blocks: [], pip: id, colour: '#E8DCC0', ...values,
});

export const statuses = Object.freeze({
  chill: status('chill', 'Chilled', { prime: 'frost', dur: 5, maxStacks: 3, slow: 0.15, colour: '#9AD4FF', becomes: 'frozen' }),
  frozen: status('frozen', 'Frozen', { prime: 'frost', dur: 1.6, blocks: ALL, colour: '#CFEAFF' }),
  burn: status('burn', 'Burning', { prime: 'fire', dur: 5, tick: { every: 0.5, damage: 2, heal: 0 }, colour: '#FF9A2E' }),
  charge: status('charge', 'Charged', { prime: 'storm', dur: 5, stutter: { every: 0.6, dur: 0.08 }, colour: '#FFE94A' }),
  cracked: status('cracked', 'Cracked', { prime: 'stone', dur: 6, armour: 1.1, poiseMult: 1.5, colour: '#E9C57C' }),
  hollow: status('hollow', 'Hollow', { prime: 'void', dur: 5, manaPerS: -6, wardPerS: -4, throughWard: true, colour: '#D14BE6' }),
  soaked: status('soaked', 'Soaked', { prime: 'tide', dur: 6, throughWard: true, colour: '#3FA98A' }),
  wither: status('wither', 'Withered', {
    prime: 'lifedeath', dur: 6, maxStacks: 8, tick: { every: 0.5, damage: 0.6, heal: 0 },
    healCut: 0.08, poiseCut: 0.05, colour: '#7A746C',
  }),
  mend: status('mend', 'Mending', { side: 'ally', dur: 5, tick: { every: 0.5, damage: 0, heal: 2 }, colour: '#F2C76A' }),
  flow: status('flow', 'Flowing', { side: 'ally', dur: 5, manaRegen: 2, colour: '#8FA2FF' }),
  slagged: status('slagged', 'Slagged', { dur: 4, slow: 0.4, armour: 1.25, colour: '#E2451B' }),
  magnetised: status('magnetised', 'Magnetised', { dur: 4, colour: '#FFE94A' }),
  stasis: status('stasis', 'Stasis', { dur: 1.5, blocks: ALL, stores: true, colour: '#E9B4F2' }),
  mired: status('mired', 'Mired', { dur: 0.3, slow: 0.6, rootFirst: 0.6, colour: '#5A4A3C' }),
  silenced: status('silenced', 'Silenced', { dur: 2, blocks: ['cast', 'ward', 'stance'], colour: '#3B1E5C' }),
  blinded: status('blinded', 'Blinded', { dur: 2, blocks: ['aim'] }),
  rooted: status('rooted', 'Rooted', { blocks: ['move', 'mobility'], colour: '#B8A070' }),
  knockdown: status('knockdown', 'Knocked down', { blocks: ALL }),
  bound: status('bound', 'Bound', { blocks: ALL, colour: '#3FA98A' }),
  holding: status('holding', 'Holding', { side: 'ally', blocks: ['move', 'mobility', 'cast', 'stance'], colour: '#3FA98A' }),
  exposed: status('exposed', 'Exposed', { dur: 0.5, armour: 1.25 }),
  taunted: status('taunted', 'Taunted', { dur: 4, colour: '#E0703A' }),
  hasted: status('hasted', 'Hastened', { side: 'ally', dur: 0.3, haste: 0.35, colour: '#CFEAFF' }),
});
