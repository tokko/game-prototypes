// Drives the simulation the way the game does: commands in, events out.
import assert from 'node:assert/strict';
import { createSim } from '../../src/sim/index.js';
import { data } from '../../src/data/index.js';
import { validateEvent } from '../../src/core/events.js';
import { testWorld } from './world.mjs';

export { data, testWorld };
export const NORTH = Math.PI;
export const PARTY = ['wolf', 'minotaur', 'naga', 'heron'];
const APART = { wolf: [0, 0], minotaur: [-30, 20], naga: [30, 20], heron: [0, 30] };

/**
 * A field with the party far from each other, no enemies, the AI off and cooldowns off, unless
 * asked otherwise.
 */
export function game({ world = testWorld(), seed = 1, ai = false, free = true, camp = false } = {}) {
  const sim = createSim({ seed, world, data, dev: true });
  const s = sim.snapshot;
  const events = [];
  const g = {
    sim, s, events, world,
    step(n = 1, commands = []) {
      for (let i = 0; i < n; i++) {
        sim.step(i ? [] : commands);
        for (const e of sim.drainEvents()) {
          assert.equal(validateEvent(e), null);
          events.push(e);
        }
      }
    },
    run(seconds) {
      g.step(Math.round(seconds * 60));
    },
    send(...commands) {
      g.step(1, commands);
    },
    dev(op, args) {
      g.send({ type: 'dev', op, args });
    },
    actor: (kind, n = 0) => s.actors.filter((a) => a.kind === kind)[n],
    of: (type) => events.filter((e) => e.type === type),
    clear() {
      events.length = 0;
    },
    at(who, x, z, yaw = NORTH) {
      g.dev('teleport', { actor: who.id, x, z, yaw });
      return who;
    },
    foe(kind, x, z, options = {}) {
      const before = new Set(s.actors.map((a) => a.id));
      g.dev('spawn', { kind, x, z, yaw: 0, ...options });
      return s.actors.find((a) => !before.has(a.id));
    },
    set(who, values) {
      g.dev('set', { actor: who.id, ...values });
    },
    prime(who, status, stacks = 1, dur = 10, owner = s.controlled) {
      g.dev('prime', { actor: who.id, status, stacks, dur, owner });
    },
    element(element, who = g.actor('wolf')) {
      g.dev('shift', { actor: who.id, element });
    },
    status: (who, id) => who.statuses.find((x) => x.id === id),
    /** Casts `who`'s slot at a body or a point. */
    cast(who, slot, at) {
      g.send({ type: 'cast', actor: who.id, slot, x: at.x, z: at.z, target: at.id ?? 0 });
    },
    castEnd(who, slot) {
      g.send({ type: 'castEnd', actor: who.id, slot });
    },
    spell(who, id, at) {
      const spell = data.spells[id];
      if (who.kind === 'wolf' && spell.kind !== 'basic') g.element(spell.element, who);
      const slot = spell.slot ?? 'sig';
      g.cast(who, slot, at);
      return slot;
    },
    hits: (spell, victim) => events.filter((e) => e.type === 'hit' && e.spell === spell && (!victim || e.victim === victim.id)),
    reactions: (victim) => events.filter((e) => e.type === 'reaction' && (!victim || e.victim === victim.id)).map((e) => e.id),
  };
  if (!camp) g.dev('remove', { side: 'ashen' });
  if (!ai) g.dev('ai', { on: false });
  if (free) g.dev('cooldowns', { off: true });
  for (const kind of PARTY) g.at(g.actor(kind), ...APART[kind]);
  g.clear();
  return g;
}

export const near = (a, b, within, message) => assert.ok(Math.abs(a - b) <= within, `${message ?? ''} ${a} is not within ${within} of ${b}`);
