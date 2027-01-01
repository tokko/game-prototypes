// Every party spell does what it is for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, NORTH } from './helpers.mjs';

const FAR = {
  projectile: 8, cone: 2, orbit: 6, meteor: 8, chain: 8, ring: 3, orb: 7, lob: 8, line: 6, obelisk: 6, field: 8,
  beam: 8, lobs: 8, strike: 6, fan: 5, heal: 8, constrict: 4, taunt: 4, basic: 2,
  'dash.slide': 5, 'dash.flight': 6, 'dash.strike': 8, 'dash.leap': 6, 'dash.blink': 6, 'dash.charge': 5,
  'dash.ride': 5, 'dash.glide': 5,
};

const damaging = Object.values(data.spells).filter((spell) => data.actors[spell.owner].side === 'party' && spell.damage > 0);

for (const spell of damaging) {
  test(`${spell.id} hurts its target`, () => {
    const g = game();
    const caster = g.at(g.actor(spell.owner), 0, 0);
    const foe = g.foe('brute', 0, -FAR[spell.kind]);
    g.clear();
    const slot = spell.kind === 'basic' ? null : g.spell(caster, spell.id, foe);
    if (spell.kind === 'basic') g.send({ type: 'aim', actor: caster.id, x: foe.x, y: 1, z: foe.z, target: foe.id }, { type: 'basic', actor: caster.id, on: true });
    if (spell.kind === 'obelisk') {
      g.run(1);
      g.cast(caster, slot, foe);
    }
    if (spell.id === 'eclipse') g.run(1.5);
    if (spell.input === 'hold') g.castEnd(caster, slot);
    g.run(spell.id === 'hail_crown' ? 3 : 2);
    assert.equal(g.of('cast.refused').length, 0, JSON.stringify(g.of('cast.refused')));
    assert.ok(g.of('cast.release').some((e) => e.spell === spell.id), 'was released');
    const hits = g.hits(spell.id, foe);
    assert.ok(hits.length > 0, 'hit the foe');
    assert.ok(foe.hp < foe.hpMax, 'took health');
    assert.ok(hits.every((e) => Number.isFinite(e.damage)));
  });
}

test('Mirrorpool lays its pool, Pour moves mana, Bulwark raises its arc', () => {
  const g = game();
  const naga = g.at(g.actor('naga'), 0, 0);
  const wolf = g.at(g.actor('wolf'), 4, 0);
  g.spell(naga, 'mirrorpool', { x: 0, z: -3 });
  g.run(1);
  assert.equal(g.s.zones.filter((z) => z.kind === 'mirrorpool').length, 1);
  g.set(wolf, { mana: 10 });
  const slot = g.spell(naga, 'pour', wolf);
  g.run(1);
  g.castEnd(naga, slot);
  assert.ok(wolf.mana > 40, `wolf has ${wolf.mana}`);
  assert.ok(naga.mana < naga.manaMax - 25, `naga has ${naga.mana}`);
  const borran = g.at(g.actor('minotaur'), -6, 0);
  g.spell(borran, 'bulwark', { x: -6, z: -4 });
  g.run(0.2);
  assert.equal(g.s.bulwarks.length, 1);
  assert.equal(g.of('bulwark.raise').length, 1);
});

test('every dash carries its caster', () => {
  for (const spell of Object.values(data.spells).filter((x) => x.kind.startsWith('dash') && data.actors[x.owner].side === 'party')) {
    const g = game();
    const caster = g.at(g.actor(spell.owner), 0, 0, NORTH);
    const slot = g.spell(caster, spell.id, { x: 0, z: -7 });
    g.run(1.2);
    if (spell.input === 'hold') g.castEnd(caster, slot);
    g.run(0.8);
    assert.ok(g.of('mobility.start').some((e) => e.spell === spell.id), `${spell.id} started`);
    assert.ok(caster.z < -5, `${spell.id} left him at ${caster.z}`);
    assert.ok(g.of('mobility.land').some((e) => e.spell === spell.id), `${spell.id} landed`);
  }
});

test('a standing Obelisk can still be launched after Riftwalk and after a Boltstep that may go again', () => {
  for (const other of ['riftwalk', 'boltstep']) {
    const g = game({ free: false });
    const wolf = g.at(g.actor('wolf'), 0, 0);
    const wet = g.foe('brute', 6, 0);
    g.dev('immortal', { actor: wet.id });
    g.prime(wet, 'soaked');
    g.spell(wolf, 'obelisk', { x: 0, z: -8 });
    g.run(1);
    g.clear();
    g.spell(wolf, other, wet);
    g.run(0.3);
    assert.equal(g.of('spell.again')[0]?.spell, other);
    assert.equal(wolf.again.spell, other);
    g.run(1);
    g.element('stone', wolf);
    g.step();
    assert.equal(wolf.again?.spell, 'obelisk');
    g.clear();
    g.cast(wolf, data.spells.obelisk.slot, { x: 0, z: -8 });
    g.run(1);
    assert.equal(g.of('cast.refused').length, 0, `${other}: ${g.of('cast.refused')[0]?.reason}`);
    assert.ok(g.of('spell.arrive').some((e) => e.spell === 'obelisk' && e.part === 'launch'), other);
  }
});

/** Distance of a point from the middle line of a tell. */
function offLine(p, { ax, az, bx, bz }) {
  const dx = bx - ax;
  const dz = bz - az;
  return Math.abs((p.x - ax) * dz - (p.z - az) * dx) / Math.hypot(dx, dz);
}

test('an Ashen shot stays inside the line its tell marked, and its caster stands to draw it', () => {
  for (const [kind, id] of [['bowman', 'bowman_shot'], ['hexer', 'hexer_bolt']]) {
    for (const steps of [true, false]) {
      const g = game();
      const wolf = g.at(g.actor('wolf'), 0, 0);
      const foe = g.foe(kind, 0, -12);
      g.clear();
      g.cast(foe, data.actors[kind].spells.indexOf(id) + 1, wolf);
      const [tell] = g.of('tell.start');
      g.send({ type: 'move', actor: foe.id, x: 1, z: 0 }, { type: 'move', actor: wolf.id, x: steps ? 1 : 0, z: 0 });
      // A shove moves the caster all the same.
      foe.sim.push = { x: 4, z: 0 };
      g.run(0.5);
      g.send({ type: 'move', actor: wolf.id, x: 0, z: 0 });
      let widest = 0;
      for (let i = 0; i < 90; i++) {
        g.step();
        for (const p of g.s.projectiles) widest = Math.max(widest, offLine(p, tell.shape));
      }
      assert.ok(g.of('projectile.spawn').length, `${kind} did not shoot`);
      assert.ok(widest <= 0.01, `${kind} shot ${widest} m off its line`);
      assert.equal(g.hits(id, wolf).length, steps ? 0 : 1, `${kind}, wolf ${steps ? 'off' : 'on'} the line`);
    }
  }
});

test('a held spell cancelled before it does anything costs nothing and does nothing', () => {
  for (const [who, id, wait] of [['heron', 'stillpoint', 0], ['heron', 'stillpoint', 0.6], ['wolf', 'eclipse', 0], ['naga', 'riptide', 0]]) {
    const g = game({ free: false });
    // Clear of the wolf, who stands at the origin.
    const caster = g.at(g.actor(who), 10, 0);
    const foe = g.foe('brute', 10, -6);
    g.dev('immortal', { actor: foe.id });
    g.clear();
    const slot = g.spell(caster, id, foe);
    g.run(wait);
    g.send({ type: 'castEnd', actor: caster.id, slot, cancel: true });
    g.run(2);
    assert.equal(g.hits(id).length, 0, id);
    assert.equal(caster.mana, caster.manaMax, id);
    assert.equal(caster.cd[id], undefined, id);
    assert.equal(caster.act, null, id);
    assert.equal(g.of('cast.end')[0].why, 'released', id);
    assert.ok(Math.hypot(caster.x - 10, caster.z) < 0.01, `${id} moved its caster to ${caster.x}, ${caster.z}`);
  }
});
