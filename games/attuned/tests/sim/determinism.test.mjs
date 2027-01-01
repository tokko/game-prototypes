// The same seed gives the same fight, and a crowded tick stays cheap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cmd } from '../../src/core/commands.js';
import { makeRng } from '../../src/core/rng.js';
import { data, game } from './helpers.mjs';

const ENEMIES = ['reaver', 'reaver', 'bowman', 'hexer', 'brute'];
const SHIFTS = data.actors.wolf.elements;

/** A fight driven by random input for the wolf and his party; waves keep arriving. */
function play(seed, ticks) {
  const g = game({ seed, ai: true, free: false });
  const rng = makeRng(seed ^ 0x51ee);
  const { s } = g;
  let casts = 0;
  for (let tick = 0; tick < ticks; tick++) {
    const commands = [];
    const me = s.actors.find((a) => a.id === s.controlled) ?? s.actors[0];
    if (s.mode === 'defeat') commands.push(cmd.restart());
    if (tick % 900 === 0) {
      for (let i = 0; i < 5; i++) {
        const args = { kind: rng.pick(ENEMIES), x: me.x + (rng.next() - 0.5) * 24, z: me.z + (rng.next() - 0.5) * 24 };
        commands.push(cmd.dev({ op: 'spawn', args }));
      }
    }
    if (rng.next() < 0.15) {
      const foes = s.actors.filter((a) => a.side === 'ashen' && a.alive);
      const aim = foes.length ? rng.pick(foes) : me;
      const at = { x: aim.x, z: aim.z, target: aim.id };
      const slot = rng.pick([1, 2, 3, 4, 'sig']);
      commands.push(rng.pick([
        () => cmd.cast({ slot, ...at }), () => cmd.cast({ slot, ...at }), () => cmd.castEnd({ slot }),
        () => cmd.move({ x: rng.next() - 0.5, z: rng.next() - 0.5 }), () => cmd.shift({ element: rng.pick(SHIFTS) }),
        () => cmd.ward({ on: rng.next() < 0.3 }), () => cmd.basic({ on: rng.next() < 0.5 }),
        () => cmd.select({ actor: s.actors[rng.int(4)].id }),
      ])());
    }
    g.sim.step(commands);
    casts += g.sim.drainEvents().filter((e) => e.type === 'cast.start').length;
  }
  return { hash: g.sim.hash(), casts, actors: s.actors.length };
}

test('two runs of 36,000 ticks with the same seed have the same hash', () => {
  const first = play(7, 36000);
  const second = play(7, 36000);
  assert.ok(first.casts > 500, `${first.casts} casts`);
  assert.equal(second.hash, first.hash);
  assert.notEqual(play(8, 3000).hash, play(7, 3000).hash);
});

test('a tick with 14 enemies takes under 1.5 ms', (t) => {
  const g = game({ ai: true, free: false });
  for (const a of [...g.s.actors]) g.dev('immortal', { actor: a.id });
  for (let i = 0; i < 14; i++) {
    const yaw = (i / 14) * Math.PI * 2;
    const foe = g.foe(ENEMIES[i % ENEMIES.length], Math.sin(yaw) * 11, Math.cos(yaw) * 11);
    g.dev('immortal', { actor: foe.id });
  }
  const times = [];
  let casts = 0;
  for (let tick = 0; tick < 3600; tick++) {
    const began = process.hrtime.bigint();
    g.sim.step([]);
    times.push(Number(process.hrtime.bigint() - began) / 1e6);
    casts += g.sim.drainEvents().filter((e) => e.type === 'cast.start').length;
  }
  assert.equal(g.s.actors.filter((a) => a.side === 'ashen' && a.alive).length, 14);
  assert.ok(casts > 100, `the fight is on: ${casts}`);
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  const at = (share) => times[Math.floor(times.length * share)];
  t.diagnostic(`14 enemies: mean ${mean.toFixed(3)} ms, median ${at(0.5).toFixed(3)} ms, p99 ${at(0.99).toFixed(3)} ms, worst ${times.at(-1).toFixed(2)} ms`);
  // Wall time: test files run side by side and the machine may be busy, so the tail is not asserted.
  assert.ok(at(0.5) < 1.5 && at(0.9) < 1.5, `median ${at(0.5)}, p90 ${at(0.9)}`);
});
