// What a companion does on his own, and what he leaves to the player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../sim/helpers.mjs';

/** The party together in a field, thinking. */
function field() {
  const g = game({ ai: true, free: false });
  const [wolf, borran, ysra, hernshaw] = ['wolf', 'minotaur', 'naga', 'heron'].map((k) => g.actor(k));
  g.at(wolf, 0, 0);
  g.at(borran, -3, 0);
  g.at(ysra, 3, 0);
  g.at(hernshaw, -4, 3);
  return { g, wolf, borran, ysra, hernshaw };
}

test('Borran answers an overhead blow with the Bulwark', () => {
  const { g, wolf, ysra, hernshaw } = field();
  // Without Ysra, who would coil him before the blow comes down.
  g.set(ysra, { hp: 0, down: true });
  g.set(hernshaw, { hp: 0, down: true });
  g.dev('immortal', { actor: wolf.id });
  g.dev('immortal', { actor: g.foe('brute', 0, -2.6).id });
  g.run(6);
  assert.ok(g.of('bulwark.absorb').length, 'nothing was caught');
});

test('Hernshaw heals below half and raises the fallen', () => {
  const { g, wolf, borran } = field();
  g.set(borran, { hp: 40 });
  g.run(3);
  assert.ok(borran.hp > 40);
  g.dev('immortal', { actor: g.foe('bowman', 0, -20).id });
  g.set(wolf, { hp: 0, down: true });
  g.run(5);
  assert.ok(g.of('revive').length || g.of('rise').length, 'the wolf still lies');
});

test('a queued order to walk is obeyed in the middle of a fight', () => {
  const { g, ysra } = field();
  g.dev('immortal', { actor: g.foe('reaver', 0, -12).id });
  g.run(1);
  g.send({ type: 'order', actor: ysra.id, order: { kind: 'move', x: 10, z: 4 }, replace: true });
  g.run(4);
  assert.ok(Math.hypot(ysra.x - 10, ysra.z - 4) < 2.5, `she is at ${ysra.x.toFixed(1)}, ${ysra.z.toFixed(1)}`);
});

test('a companion does not spend a prime the wolf has just laid', () => {
  const { g, wolf } = field();
  const foe = g.foe('reaver', 0, -6);
  g.dev('immortal', { actor: foe.id });
  g.prime(foe, 'chill', 1, 20, wolf.id);
  g.run(5);
  assert.deepEqual(g.reactions(foe), []);
});

test('they walk behind and beside the wolf and keep their room', () => {
  const { g, wolf } = field();
  for (let i = 0; i < 360; i++) g.send({ type: 'move', x: 0, z: -1 });
  const party = g.s.actors.filter((a) => a.side === 'party');
  for (const a of party) {
    if (a === wolf) continue;
    const behind = a.z - wolf.z;
    assert.ok(Math.hypot(a.x - wolf.x, behind) < 9, `${a.kind} is lost`);
    assert.ok(behind < 0.5 || Math.abs(a.x - wolf.x) > 1.5, `${a.kind} stands before the camera`);
    for (const b of party) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r - 0.15);
  }
});
