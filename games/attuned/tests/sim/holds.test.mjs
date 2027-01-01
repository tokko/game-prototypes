// Constrict: who holds and who is held stays where he is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, near } from './helpers.mjs';

/** Ysra takes a Reaver three metres ahead; returns when the squeezing starts. */
function hold() {
  const g = game();
  const naga = g.at(g.actor('naga'), 0, 0);
  const foe = g.foe('reaver', 0, -3);
  g.dev('immortal', { actor: foe.id });
  g.spell(naga, 'constrict', foe);
  g.run(0.75);
  assert.equal(naga.hold?.phase, 'hold');
  assert.equal(foe.hold?.role, 'held');
  return { g, naga, foe };
}

const PUSHES = [
  ['wolf', 'thunderclap', [0, -6]], ['wolf', 'gravity_well', [6, -3]], ['wolf', 'spine_ridge', [0, -10]],
  ['wolf', 'boulder', [6, -4]], ['minotaur', 'horn_charge', [0, -10]], ['wolf', 'quakestep', [5, -3]],
  ['magister', 'sorn_thunderclap', [4.5, 1]], ['magister', 'sorn_gravity_well', [-7, 0]],
  ['magister', 'sorn_spine_ridge', [0, 6]], ['magister', 'sorn_boulder', [-6, 2]],
];

test('four seconds of Constrict with move every tick and every push spell move neither', () => {
  const { g, naga, foe } = hold();
  // Poise would tear the hold, which is another rule.
  naga.poiseMax = 1e9;
  foe.poiseMax = 1e9;
  const casters = PUSHES.map(([kind, id, [x, z]]) => {
    const who = kind === 'magister' ? g.foe('magister', x, z) : g.actor(kind);
    if (kind === 'magister') g.element(data.spells[id].element, who);
    who.poiseMax = 1e9;
    return { who, id, x, z };
  });
  const start = [{ x: naga.x, z: naga.z }, { x: foe.x, z: foe.z }];
  let pushes = 0;
  let worst = 0;
  near(naga.hold.until - naga.hold.t0, data.spells.constrict.args.maxHold, 1e-6);
  // All the way to the end of the hold.
  for (let tick = 0; g.s.time < naga.hold.until - 0.05; tick++) {
    const commands = [naga, foe].map((a) => ({ type: 'move', actor: a.id, x: Math.sin(tick / 9), z: Math.cos(tick / 9) }));
    if (tick % 18 === 0 && pushes < casters.length) {
      const { who, id, x, z } = casters[pushes++];
      g.at(who, x, z);
      const spell = data.spells[id];
      if (who.kind === 'wolf') g.element(spell.element, who);
      const slot = who.kind === 'wolf' || who.kind === 'magister'
        ? data.actors.wolf.spells.indexOf(id.replace('sorn_', '')) % 4 + 1 : spell.slot;
      const aim = who.kind === 'magister' ? naga : foe;
      commands.push({ type: 'cast', actor: who.id, slot, x: aim.x, z: aim.z, target: aim.id });
    }
    g.step(1, commands);
    for (const [i, a] of [naga, foe].entries()) worst = Math.max(worst, Math.hypot(a.x - start[i].x, a.z - start[i].z));
  }
  assert.equal(pushes, casters.length);
  for (const { id } of casters) assert.ok(g.of('cast.release').some((e) => e.spell === id), `${id} was cast`);
  assert.equal(naga.hold?.phase, 'hold', 'still held after nearly 4 s');
  assert.ok(worst <= 0.05, `moved ${worst}`);
  g.run(1);
  assert.equal(g.of('hold.release').length, 1);
  assert.ok(g.of('hold.squeeze').length >= 7);
});

test('a second press lets go; a stagger tears the hold and throws her', () => {
  const a = hold();
  a.g.cast(a.naga, 3, a.foe);
  a.g.run(1.2);
  assert.ok(!a.naga.hold && !a.foe.hold && !a.g.status(a.foe, 'bound'));

  const b = hold();
  const at = { x: b.naga.x, z: b.naga.z };
  b.naga.poiseMax = 5;
  const brute = b.g.foe('brute', at.x + 2.2, at.z);
  b.g.cast(brute, 1, b.naga);
  b.g.run(1.6);
  assert.ok(b.g.of('hold.torn').length === 1, 'torn');
  assert.ok(Math.hypot(b.naga.x - at.x, b.naga.z - at.z) > 1);
  assert.ok(!b.foe.hold);
});

test('a strike at nothing misses and leaves her exposed', () => {
  const g = game();
  const naga = g.at(g.actor('naga'), 0, 0);
  const foe = g.foe('reaver', 0, -4.5);
  g.spell(naga, 'constrict', foe);
  g.at(foe, 8, 0);
  g.run(0.4);
  assert.equal(g.of('hold.miss').length, 1);
  assert.ok(g.status(naga, 'exposed'));
});

test('half of what she crushes arrives as mana at whoever is driest', () => {
  const { g } = hold();
  const borran = g.actor('minotaur');
  g.set(borran, { mana: 0 });
  g.run(2);
  const gained = g.of('mana.gain').filter((e) => e.why === 'squeeze' && e.actor === borran.id);
  assert.ok(gained.length >= 3);
});

test('while she holds him Ysra goes on biting him, wherever the cursor is', () => {
  const { g, naga, foe } = hold();
  g.send({ type: 'select', actor: naga.id });
  g.clear();
  g.send({ type: 'aim', actor: naga.id, x: 9, y: 1, z: 9, target: 0 }, { type: 'basic', actor: naga.id, on: true });
  g.run(2);
  const bites = g.hits('basic_naga', foe);
  assert.ok(bites.length >= 5, `${bites.length} bites`);
  assert.ok(g.of('hold.squeeze').length >= 3);
  assert.equal(naga.hold?.phase, 'hold');
  assert.equal(naga.act.spell, 'constrict');
});
