// Plays one fight of Lingmoor in the real world: the party brains play the companions, and a plain
// script plays the wolf as a player of middling skill would.
import { createSim } from '../../src/sim/index.js';
import { data } from '../../src/data/index.js';
import { createWorldQuery } from '../../src/world/query.js';
import { LAYOUTS } from '../../src/world/layout/index.js';
import { contains } from '../../src/core/shapes.js';
import { makeRng } from '../../src/core/rng.js';

export const world = createWorldQuery(LAYOUTS);
export const FIGHTS = {
  slice_gate: { from: [-94, 118], goal: [-82, 101] },
  moor_road: { from: [-92, 82], goal: [-113, 66] },
};
const ROTATION = ['frost', 'storm', 'fire', 'stone', 'void'];

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const up = (a) => a.alive && !a.down;

/** Moves, aims, casts and steps aside, ten times a second. */
function wolfCommands(sim, s, fight, me) {
  const foes = s.actors.filter((a) => a.side === 'ashen' && up(a) && fight.ids.includes(a.id));
  const engaged = foes.filter((a) => a.engaged);
  const foe = [...engaged].sort((p, q) => (q.kind === 'ritualist') - (p.kind === 'ritualist') || dist(me, p) - dist(me, q))[0];
  const out = [];
  const go = (x, z) => {
    const d = Math.hypot(x - me.x, z - me.z);
    out.push({ type: 'move', x: d > 0.5 ? (x - me.x) / d : 0, z: d > 0.5 ? (z - me.z) / d : 0 });
  };
  // He needs a moment to see a blow coming.
  const danger = s.threats.find((t) => (t.heavy || t.kind === 'footprint') && s.time - t.t0 > fight.react &&
    contains(t.shape, me.x, me.z, me.r));
  const near = engaged.find((a) => dist(me, a) < 4);
  if (danger) {
    const c = danger.shape.x !== undefined ? danger.shape : engaged[0] ?? me;
    go(me.x + (me.x - c.x || 1) * 5, me.z + (me.z - c.z || 1) * 5);
  } else if (!foe) go(...fight.goal);
  else if (near) go(me.x * 2 - near.x, me.z * 2 - near.z);
  else if (dist(me, foe) > 11) go(foe.x, foe.z);
  else out.push({ type: 'move', x: 0, z: 0 });
  if (!foe) return [...out, { type: 'basic', on: false }];
  out.push({ type: 'aim', x: foe.x, y: foe.y + 1, z: foe.z, target: foe.id }, { type: 'basic', on: dist(me, foe) < 15 });
  if (s.time >= fight.next) {
    fight.next = s.time + 1.5 + fight.rng.next() * 1.5;
    const element = ROTATION[(fight.first + Math.floor(s.time / 6)) % ROTATION.length];
    if (me.element !== element) out.push({ type: 'shift', element });
    else out.push({ type: 'cast', slot: 1 + (fight.casts++ % 3), x: foe.x, z: foe.z, target: foe.id });
  }
  return out;
}

export function play(id, { seed = 1, seconds = 150, wolf = true } = {}) {
  const sim = createSim({ seed, world, data, dev: true });
  const s = sim.snapshot;
  const party = s.actors.filter((a) => a.side === 'party');
  const row = FIGHTS[id];
  const rng = makeRng(seed * 7919);
  const fx = row.from[0] + rng.next() * 6 - 3;
  const fz = row.from[1] + rng.next() * 6 - 3;
  const yaw = Math.atan2(row.goal[0] - fx, row.goal[1] - fz);
  sim.step(party.map((a, i) => ({
    type: 'dev', op: 'teleport', args: { actor: a.id, x: fx + (i % 2) * 2 - 1, z: fz + (i > 1 ? 2 : 0), yaw },
  })));
  const centre = data.encounters[id];
  const fight = {
    goal: row.goal, next: 0, casts: 0, rng, react: 0.4 + rng.next() * 0.3, first: Math.floor(rng.next() * 5),
    ids: s.actors.filter((a) => a.side === 'ashen' && Math.hypot(a.x - centre.x, a.z - centre.z) < 24).map((a) => a.id),
  };
  const out = {
    won: false, time: 0, downs: 0, least: 1, casts: {}, events: [], crowded: 0, blocking: 0, samples: 0, seen: 0,
  };
  // The party may be in sight the moment it is set down.
  out.events.push(...sim.drainEvents());
  for (let tick = 0; tick < seconds * 60; tick++) {
    const me = s.actors.find((a) => a.id === s.controlled);
    sim.step(wolf && tick % 6 === 0 && me.kind === 'wolf' && up(me) ? wolfCommands(sim, s, fight, me) : []);
    for (const e of sim.drainEvents()) {
      out.events.push(e);
      if (e.type === 'cast.start') {
        const a = s.actors.find((x) => x.id === e.actor);
        if (a) (out.casts[a.kind] ??= {})[e.spell] = ((out.casts[a.kind] ?? {})[e.spell] ?? 0) + 1;
      }
    }
    if (tick % 30 === 0) sample(s, party, out);
    for (const a of party) out.least = Math.min(out.least, a.hp / a.hpMax);
    if (out.events.some((e) => e.type === 'encounter.clear' && e.id === id)) {
      out.won = true;
      break;
    }
    if (!party.some(up)) break;
  }
  out.time = s.time;
  out.downs = out.events.filter((e) => e.type === 'down' && party.some((p) => p.id === e.actor)).length;
  out.party = party.map((a) => ({ kind: a.kind, hp: Math.round(a.hp), down: a.down }));
  out.foes = s.actors.filter((a) => fight.ids.includes(a.id)).map((a) => ({ kind: a.kind, hp: Math.round(a.hp) }));
  return out;
}

/** How often two stand inside each other, and how often one stands behind the marching wolf. */
function sample(s, party, out) {
  const me = s.actors.find((a) => a.id === s.controlled);
  for (let i = 0; i < party.length; i++) {
    for (let j = i + 1; j < party.length; j++) {
      const a = party[i];
      const b = party[j];
      if (!up(a) || !up(b)) continue;
      out.samples++;
      if (dist(a, b) < (a.r + b.r) * 0.8) out.crowded++;
    }
  }
  for (const a of party) {
    if (a === me || !up(a) || !up(me)) continue;
    const along = (a.x - me.x) * Math.sin(me.yaw) + (a.z - me.z) * Math.cos(me.yaw);
    const across = (a.x - me.x) * Math.cos(me.yaw) - (a.z - me.z) * Math.sin(me.yaw);
    out.seen++;
    if (along < -0.5 && along > -10 && Math.abs(across) < 1.2) out.blocking++;
  }
}
