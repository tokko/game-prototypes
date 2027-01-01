// Mirrorpool, Pour and swimming.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, near, testWorld } from './helpers.mjs';

const DT = 1 / 60;

/** The wolf stands in Ysra's pool, a brute ahead of him. */
function inPool() {
  const g = game({ free: false });
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const naga = g.at(g.actor('naga'), 8, 0);
  const foe = g.foe('brute', 0, -7);
  g.dev('immortal', { actor: foe.id });
  g.spell(naga, 'mirrorpool', wolf);
  g.run(0.5);
  g.set(wolf, { mana: 100 });
  g.clear();
  return { g, wolf, naga, foe };
}

test('a full echo repeats the spell from the same place at half strength, for nothing', () => {
  const { g, wolf, foe } = inPool();
  g.spell(wolf, 'ice_lance', foe);
  const spent = 100 - wolf.mana;
  g.run(2);
  const hits = g.hits('ice_lance', foe);
  assert.equal(hits.length, 2);
  near(hits[1].damage, hits[0].damage * data.spells.mirrorpool.args.echoPower, 1e-6);
  assert.ok(hits[1].echo);
  assert.ok((hits[1].tick - hits[0].tick) * DT >= data.tuning.reaction.lock - 1e-6, 'past the lock');
  assert.ok(spent > 8, 'one cast was paid');
  assert.equal(g.of('spell.arrive').filter((e) => e.part === 'echo').length, 1);
});

test('a mobility spell echoes only its landing and moves nobody twice', () => {
  const { g, wolf, foe } = inPool();
  g.spell(wolf, 'quakestep', foe);
  g.run(1.4);
  const landed = { x: wolf.x, z: wolf.z };
  g.run(1);
  assert.equal(g.hits('quakestep', foe).length, 2);
  assert.ok(Math.hypot(wolf.x - landed.x, wolf.z - landed.z) < 0.1);
  assert.equal(g.of('mobility.start').length, 1);
});

test('what does not echo leaves the charge for the next spell, and each ally has one', () => {
  const { g, wolf, foe } = inPool();
  g.spell(wolf, 'obelisk', { x: 5, z: -5 });
  g.run(1.5);
  assert.equal(g.of('spell.arrive').filter((e) => e.part === 'echo').length, 0);
  g.spell(wolf, 'ice_lance', foe);
  g.run(1.5);
  g.spell(wolf, 'cinder_trio', foe);
  g.run(1.5);
  const echoes = g.of('spell.arrive').filter((e) => e.part === 'echo');
  assert.deepEqual(echoes.map((e) => e.spell), ['ice_lance']);
});

test('allies in the mist are hidden and nothing homes on them; they get mana back faster', () => {
  const { g, wolf } = inPool();
  assert.ok(wolf.hidden);
  g.set(wolf, { mana: 10 });
  g.run(1);
  const rate = data.actors.wolf.manaPerS * data.spells.mirrorpool.args.manaRegen;
  near(wolf.mana - 10, rate, 0.5);
  const sorn = g.foe('magister', 6, -6, { element: 'fire' });
  g.cast(sorn, 1, wolf);
  g.run(data.spells.sorn_cinder_trio.cast + 0.05);
  assert.ok(g.s.projectiles.filter((p) => p.owner === sorn.id).every((p) => p.targetId === 0));
  g.at(wolf, -10, 10);
  g.step();
  assert.ok(!wolf.hidden);
});

test('Pour moves 40 mana a second, one for one, and nothing into a full ally', () => {
  const g = game({ free: false });
  const naga = g.at(g.actor('naga'), 0, 0);
  const borran = g.at(g.actor('minotaur'), 0, -6);
  g.set(naga, { mana: naga.manaMax });
  g.set(borran, { mana: 0 });
  const start = naga.mana;
  g.cast(naga, 'sig', borran);
  g.run(data.spells.pour.cast + 0.02);
  const from = { naga: naga.mana, borran: borran.mana };
  g.run(1);
  const own = data.actors.minotaur.manaPerS;
  near(from.naga - naga.mana, data.spells.pour.args.rate, 1e-6, 'she loses what arrives, and gets nothing back');
  near(borran.mana - from.borran, data.spells.pour.args.rate + own, 1e-6);
  g.castEnd(naga, 'sig');
  assert.ok(start > naga.mana);

  g.set(borran, { mana: borran.manaMax });
  const held = naga.mana;
  g.cast(naga, 'sig', borran);
  g.run(1);
  g.castEnd(naga, 'sig');
  assert.ok(naga.mana >= held, `a full ally costs nothing: ${held} ${naga.mana}`);
});

test('a charging ally takes the first 40 a second from her and keeps his own rate', () => {
  const g = game({ free: false });
  const wolf = g.at(g.actor('wolf'), 0, -6);
  const naga = g.at(g.actor('naga'), 0, 0);
  g.set(wolf, { mana: 100 });
  g.set(naga, { mana: naga.manaMax });
  g.cast(naga, 'sig', wolf);
  g.run(0.2);
  g.send({ type: 'ward', actor: wolf.id, on: true });
  const from = { wolf: wolf.mana, naga: naga.mana, ward: wolf.ward.v };
  g.run(0.5);
  const points = wolf.ward.v - from.ward;
  near(points, (data.actors.wolf.commit / data.tuning.ward.manaPerPoint) * 0.5, 1e-6, 'his rate');
  const hers = from.naga - naga.mana;
  near(hers, data.spells.pour.args.rate * 0.5, 1e-6);
  near(from.wolf - wolf.mana, points * data.tuning.ward.manaPerPoint - hers - data.actors.wolf.manaPerS * 0.5, 1e-6);
});

test('a Glissade to the middle of the lake: after the ice is gone the wolf swims ashore', () => {
  const world = testWorld({ pools: [{ x: 0, z: -18, r: 12, depth: 3 }] });
  const g = game({ world });
  const wolf = g.at(g.actor('wolf'), 0, -6);
  g.spell(wolf, 'glissade', { x: 0, z: -16 });
  g.run(0.5);
  assert.ok(!wolf.swimming && Math.abs(wolf.z + 16) < 0.5 && world.waterDepth(wolf.x, wolf.z) > 2, `on the ice: ${wolf.z}`);
  g.run(6);
  assert.ok(wolf.swimming, 'the ribbon is gone');
  const z = wolf.z;
  g.run(1);
  near(wolf.z - z, data.tuning.move.swim, 0.05, 'towards the near shore');
  g.send({ type: 'ward', actor: wolf.id, on: true });
  g.cast(wolf, 1, { x: 0, z: 20 });
  assert.ok(!wolf.ward.committing, 'no ward and no spell but a dash while swimming');
  assert.ok(g.of('cast.refused').some((e) => e.actor === wolf.id));
  g.run(5);
  assert.ok(!wolf.swimming && world.waterDepth(wolf.x, wolf.z) <= data.tuning.move.maxWade, `${wolf.z}`);
});

test('the lake is one water: a floodplain there reaches every enemy standing in it', () => {
  const g = game({ world: testWorld({ pools: [{ x: 0, z: -20, r: 12, depth: 0.4 }] }) });
  const near_ = g.foe('brute', -6.5, -20);
  const across = g.foe('brute', 6.5, -20);
  const ashore = g.foe('brute', 14, -6);
  for (const foe of [near_, across, ashore]) g.dev('immortal', { actor: foe.id });
  g.run(1);
  const heron = g.at(g.actor('heron'), -6.5, -10);
  g.clear();
  g.spell(heron, 'pinions', near_);
  g.run(1.5);
  assert.deepEqual(g.reactions(near_), ['floodplain']);
  assert.ok(g.status(across, 'wither'), 'across the water');
  assert.equal(g.status(ashore, 'wither'), undefined);
});
