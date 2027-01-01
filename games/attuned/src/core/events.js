// Event names and fields of ARCHITECTURE.md 5.5. A trailing ? marks a field that may be missing.
const fields = (list) => Object.freeze(list.split(' ').filter(Boolean));

const cast = fields('actor spell cast element sheath? releaseAt x y z tx tz target? side? strong?');
const projectile = fields('id spell cast owner element x y z why?');
const beam = fields('id spell cast owner');
const zone = fields('id kind from? spell owner shape y until');
const solid = fields('id kind shape h why?');
const status = fields('victim status stacks until owner why?');
const cadence = fields('actor steps');
const shift = fields('actor from to dur');
const wardState = fields('actor v max');
const wardBreak = fields('actor element x y z');
const bulwark = fields('id owner x y z yaw why?');
const mobility = fields('actor spell cast path dur x y z linkFrom?');
const hold = fields('holder victim? n? damage? why?');
const tell = fields('id actor spell shape until heavy why?');
const stagger = fields('victim src');
const fallen = fields('actor by?');
const circle = fields('id actor side x y z yaw');
const enemy = fields('actor phase?');
const encounter = fields('id');
const order = fields('actor index order why?');
const none = fields('');

export const EVENT_FIELDS = Object.freeze({
  'cast.start': cast, 'cast.release': cast,
  'cast.end': fields('actor spell cast why'),
  'cast.refused': fields('actor slot spell? reason'),
  'spell.arrive': fields('actor spell cast part shape? x y z element sheath? side? strong?'),
  'spell.again': fields('actor spell until left'),
  'projectile.spawn': projectile, 'projectile.end': projectile,
  'projectile.returned': fields('id by x y z'),
  'beam.start': beam, 'beam.end': beam,
  'zone.start': zone, 'zone.change': zone, 'zone.end': zone,
  'zone.electrify': fields('body zones strikeAt'),
  'solid.start': solid, 'solid.end': solid,
  hit: fields('src victim spell cast cls element sheath? tags damage absorbed x y z dirX dirZ heavy echo'),
  heal: fields('src victim spell amount x y z strong?'),
  'mana.gain': fields('actor amount why from?'),
  'status.add': status, 'status.stack': status, 'status.end': status,
  reaction: fields('id victim src cast prime trigger x y z power first targets echo'),
  'reaction.jump': fields('id from to index'),
  'cadence.step': cadence, 'cadence.fade': cadence,
  'shift.start': shift, 'shift.ready': shift, 'shift.front': shift, 'shift.end': shift,
  'afterglow.used': fields('actor element cast?'), 'afterglow.end': fields('actor element cast?'),
  'coin.turn': fields('actor side cast?'),
  'ward.commit': wardState, 'ward.stop': wardState, 'ward.full': wardState,
  'ward.hit': fields('actor src amount v element stripped x y z'),
  'ward.break': wardBreak, 'ward.unlock': wardBreak,
  'bulwark.raise': bulwark, 'bulwark.end': bulwark,
  'bulwark.absorb': fields('id owner amount perfect plate x y z'),
  'mobility.start': mobility, 'mobility.land': mobility,
  'hold.strike': hold, 'hold.miss': hold, 'hold.wind': hold, 'hold.squeeze': hold, 'hold.release': hold, 'hold.torn': hold,
  mote: fields('from to kind amount'),
  'tell.start': tell, 'tell.end': tell,
  stagger, knockdown: stagger,
  down: fallen, rise: fallen, revive: fallen,
  death: fields('victim src spell way x y z'),
  'ritual.plant': circle, 'ritual.ready': circle, 'ritual.leave': circle,
  'ritual.sigil': fields('id actor index sigil element side? name free?'),
  'ritual.crack': fields('id actor index'),
  'ritual.form': fields('id form'),
  'ritual.gather': fields('id actor cataclysm dominant undertone counts footprint strikeAt'),
  'ritual.breath': fields('id strikeAt'),
  'ritual.strike': fields('id actor cataclysm index shape x y z scale victims'),
  'ritual.done': fields('id actor why?'), 'ritual.broken': fields('id actor why?'),
  'enemy.alert': enemy, 'enemy.phase': enemy,
  'anchor.break': fields('id x y z'),
  'encounter.start': encounter, 'encounter.clear': encounter,
  waystone: fields('id x y z'),
  'region.enter': fields('region from'),
  'quest.step': fields('step text'),
  bark: fields('actor line to?'),
  callout: fields('actor victim reaction'),
  'order.add': order, 'order.done': order, 'order.drop': order,
  pause: none, resume: none,
  control: fields('actor from why'),
  footstep: fields('actor foot x y z element ground'),
});

const required = new Map(Object.entries(EVENT_FIELDS)
  .map(([type, list]) => [type, list.filter((name) => !name.endsWith('?'))]));

/** Returns null for a valid event, otherwise what is wrong with it. */
export function validateEvent(e) {
  if (!e || typeof e.type !== 'string') return 'not an event';
  const names = required.get(e.type);
  if (!names) return `unknown event type ${e.type}`;
  if (!Number.isInteger(e.tick)) return `${e.type}: tick missing`;
  if (!Number.isFinite(e.time)) return `${e.type}: time missing`;
  for (const name of names) {
    if (e[name] === undefined) return `${e.type}: ${name} missing`;
    if (typeof e[name] === 'number' && Number.isNaN(e[name])) return `${e.type}: ${name} is NaN`;
  }
  return null;
}

export function createBus() {
  const handlers = new Map();
  return {
    /** `type` may be '*'. Returns a function that removes the handler. */
    on(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
      return () => {
        const list = handlers.get(type);
        const i = list.indexOf(fn);
        if (i >= 0) list.splice(i, 1);
      };
    },
    emit(event) {
      for (const fn of handlers.get(event.type) ?? []) fn(event);
      for (const fn of handlers.get('*') ?? []) fn(event);
    },
  };
}
