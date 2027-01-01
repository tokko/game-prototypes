// Commands of ARCHITECTURE.md 6. Every creator takes one object with the fields of its row:
//   cmd.move({ x, z }), cmd.cast({ slot: 1, x, z, target }), cmd.stance(), cmd.dev({ op, args })
// `actor` is optional everywhere; without it the controlled character is meant. An enemy given
// as `actor` (dev scenes, AI off) casts the n-th spell of its `spells` list for slot n; the
// Magister, like the wolf, takes the slot within his current element.

const SLOTS = [1, 2, 3, 4, 'sig'];
const ELEMENTS = ['frost', 'fire', 'storm', 'stone', 'void'];
const SIGILS = ['strike', 'bind', 'dwell', 'echo'];
const PHASES = ['start', 'add', 'end', 'cancel'];
const ORDERS = ['move', 'attack', 'cast', 'shift', 'ward', 'hold'];
export const DEV_OPS = Object.freeze([
  'spawn', 'remove', 'set', 'prime', 'teleport', 'shift', 'cooldowns', 'ritual', 'anchor', 'mode', 'ai', 'immortal',
]);

const num = (v) => Number.isFinite(v);
const id = (v) => Number.isInteger(v) && v >= 0;
const opt = (v, test) => v === undefined || test(v);
const bool = (v) => typeof v === 'boolean';
const oneOf = (list) => (v) => list.includes(v);

const point = { x: num, z: num };
const RULES = {
  move: { ...point },
  aim: { x: num, y: num, z: num, target: id },
  cast: { slot: oneOf(SLOTS), ...point, yaw: [num], target: [id] },
  castEnd: { slot: oneOf(SLOTS), cancel: [bool] },
  basic: { on: bool },
  callBulwark: { ...point, yaw: num },
  shift: { element: oneOf(ELEMENTS) },
  ward: { on: bool },
  stance: {},
  inscribe: { sigil: oneOf(SIGILS) },
  stroke: {
    phase: oneOf(PHASES),
    points: (p) => (Array.isArray(p) || ArrayBuffer.isView(p)) && p.length % 2 === 0 && Array.from(p).every(num),
  },
  select: { actor: id },
  pause: { on: [bool] },
  order: {
    actor: id,
    order: (o) => !!o && ORDERS.includes(o.kind) && opt(o.slot, oneOf(SLOTS)) && opt(o.x, num) && opt(o.z, num),
    replace: [bool],
  },
  orderClear: { actor: id, index: [id] },
  interact: {},
  restart: {},
  // `play` and `view` are dev commands too, but dev/dev.js handles them; the simulation never sees them.
  dev: { op: oneOf([...DEV_OPS, 'play', 'view']), args: [(a) => !!a && typeof a === 'object'] },
};

function make(type, values) {
  const command = { type };
  for (const [key, value] of Object.entries(values ?? {})) {
    if (value !== undefined) command[key] = value;
  }
  return command;
}

export const cmd = Object.freeze(Object.fromEntries(
  Object.keys(RULES).map((type) => [type, (values) => make(type, values)]),
));

/** Returns null for a valid command, otherwise what is wrong with it. */
export function validateCommand(c) {
  const rule = c && RULES[c.type];
  if (!rule) return `unknown command ${c?.type}`;
  if (!opt(c.actor, id)) return `${c.type}: bad actor`;
  for (const [key, test] of Object.entries(rule)) {
    const optional = Array.isArray(test);
    if (c[key] === undefined) {
      if (!optional) return `${c.type}: ${key} missing`;
    } else if (!(optional ? test[0] : test)(c[key])) {
      return `${c.type}: bad ${key}`;
    }
  }
  if (c.type === 'move' && Math.hypot(c.x, c.z) > 1.001) return 'move: longer than 1';
  return null;
}
