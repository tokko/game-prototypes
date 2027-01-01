// Pause and orders, preview and prediction, Cadence, control passing and restart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, near, testWorld } from './helpers.mjs';

test('while paused nothing moves; queued orders run in turn when the game resumes', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const foe = g.foe('brute', 0, -12);
  g.dev('immortal', { actor: foe.id });
  g.send({ type: 'pause', on: true });
  const at = g.s.time;
  g.send({ type: 'order', actor: wolf.id, order: { kind: 'move', x: 3, z: 0 } });
  g.send({ type: 'order', actor: wolf.id, order: { kind: 'cast', spell: 'comet', slot: 3, x: 0, z: -12, targetId: foe.id } });
  g.send({ type: 'order', actor: wolf.id, order: { kind: 'hold' } });
  g.send({ type: 'order', actor: wolf.id, order: { kind: 'move', x: 9, z: 9 } });
  g.run(1);
  assert.equal(g.s.time, at);
  assert.equal(wolf.x, 0);
  assert.equal(wolf.orders.length, data.tuning.pause.maxOrders);
  g.send({ type: 'pause', on: false });
  g.run(4);
  near(wolf.x, 3, 0.4, 'moved first');
  assert.ok(g.hits('comet', foe).length, 'then shifted to fire and cast');
  assert.deepEqual(g.of('order.done').map((e) => e.order.kind), ['move', 'cast']);
  assert.equal(wolf.orders[0].kind, 'hold');
  g.send({ type: 'move', actor: wolf.id, x: 1, z: 0 });
  assert.equal(wolf.orders.length, 0, 'a direct command takes over');
});

test('an order that cannot run is dropped after a second', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.send({ type: 'order', actor: wolf.id, order: { kind: 'cast', spell: 'ice_lance', slot: 1, x: 0, z: -5, targetId: 999999 } });
  g.run(data.tuning.pause.orderWait + 0.1);
  assert.equal(g.of('order.drop')[0].why, 'target');
});

test('preview names whom the cast would touch and changes nothing', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const foe = g.foe('reaver', 0, -5);
  g.clear();
  const before = g.sim.hash();
  const lance = g.sim.preview(wolf.id, 1, { x: foe.x, z: foe.z, target: foe.id });
  assert.ok(lance.ok);
  assert.deepEqual(lance.targets.map((t) => t.id), [foe.id]);
  const step = g.sim.preview(wolf.id, 4, { x: 0, z: -9 });
  assert.ok(step.landing && step.path.length >= 6);
  assert.equal(g.sim.hash(), before);
  assert.equal(g.events.length, 0);
});

test('predictReaction names what the next hit would do, the Afterglow included', () => {
  const g = game();
  const foe = g.foe('reaver', 0, -5);
  g.prime(foe, 'chill', 1, 6);
  assert.equal(g.sim.predictReaction(foe.id, 'fire', []), 'thaw');
  assert.equal(g.sim.predictReaction(foe.id, 'frost', []), null);
  const dry = g.foe('reaver', 4, -5);
  g.send({ type: 'shift', actor: g.actor('wolf').id, element: 'fire' });
  assert.equal(g.sim.predictReaction(dry.id, 'fire', []), 'thaw', 'frost still clings to him');
  g.run(data.tuning.afterglow.dur + 0.5);
  assert.equal(g.sim.predictReaction(dry.id, 'fire', []), null);
});

test('Cadence counts different reactions the wolf sets off with his own primes', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const foe = g.foe('brute', 0, -8);
  g.dev('immortal', { actor: foe.id });
  g.spell(wolf, 'ice_lance', foe);
  g.run(0.8);
  g.spell(wolf, 'cinder_trio', foe);
  g.run(0.8);
  assert.equal(wolf.cadence.steps, 1);
  g.run(data.tuning.cadence.fade);
  assert.equal(wolf.cadence.steps, 0);
  assert.equal(g.of('cadence.fade').length, 1);
});

test('when the controlled character falls, control passes to one still standing', () => {
  const g = game();
  const wolf = g.actor('wolf');
  const foe = g.foe('brute', wolf.x + 2, wolf.z);
  g.set(wolf, { hp: 1 });
  g.cast(foe, 1, wolf);
  g.run(1.8);
  assert.ok(wolf.down);
  assert.notEqual(g.s.controlled, wolf.id);
  assert.equal(g.of('control')[0].why, 'down');
  g.run(4);
  assert.ok(!wolf.down && wolf.hp > 0, 'he rises when it is calm');
});

test('with the whole party down the game shows defeat, and restart puts everyone back', () => {
  const g = game();
  for (const a of [...g.s.actors]) g.set(a, { hp: 1 });
  for (const [i, a] of [...g.s.actors].entries()) {
    const foe = g.foe('brute', a.x + 2, a.z);
    g.cast(foe, 1, a);
    if (i === 3) break;
  }
  g.run(3);
  assert.equal(g.s.mode, 'defeat');
  const time = g.s.time;
  g.send({ type: 'restart' });
  assert.notEqual(g.s.mode, 'defeat');
  assert.ok(g.s.time >= time, 'the clock runs on, ids are not reused');
  const party = g.s.actors.filter((a) => a.side === 'party');
  assert.ok(party.length === 4 && party.every((a) => !a.down && a.hp === a.hpMax));
});

test('no more than two melee attackers and two ranged tells go at the controlled character', () => {
  const g = game({ ai: true });
  const wolf = g.actor('wolf');
  for (const a of [...g.s.actors]) g.dev('immortal', { actor: a.id });
  for (let i = 0; i < 6; i++) g.foe('reaver', Math.sin(i) * 7, Math.cos(i) * 7);
  for (let i = 0; i < 6; i++) g.foe('bowman', Math.sin(i + 0.5) * 14, Math.cos(i + 0.5) * 14);
  let melee = 0;
  let ranged = 0;
  for (let tick = 0; tick < 1800; tick++) {
    g.step();
    const at = g.s.actors.filter((a) => a.side === 'ashen' && a.act?.phase === 'tell' && a.act.targetId === g.s.controlled);
    melee = Math.max(melee, at.filter((a) => a.kind === 'reaver').length);
    ranged = Math.max(ranged, at.filter((a) => a.kind === 'bowman').length);
  }
  assert.ok(melee >= 1 && melee <= 2, `melee ${melee}`);
  assert.ok(ranged >= 1 && ranged <= 2, `ranged ${ranged}`);
  assert.ok(wolf.hp > 0);
});

test('cooldowns run on while another attunement is up', () => {
  const g = game({ free: false });
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.element('frost', wolf);
  g.cast(wolf, 2, { x: 0, z: -5 });
  const { cd } = data.spells.rime_fan;
  g.send({ type: 'shift', actor: wolf.id, element: 'fire' });
  g.run(cd / 2);
  near(wolf.cd.rime_fan.readyAt - g.s.time, cd / 2, 0.05);
  g.run(cd / 2);
  g.send({ type: 'shift', actor: wolf.id, element: 'frost' });
  g.run(0.4);
  g.clear();
  g.cast(wolf, 2, { x: 0, z: -5 });
  assert.equal(g.of('cast.refused').length, 0);
});

test('a shift never slows the wolf', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.send({ type: 'move', actor: wolf.id, x: 0, z: -1 });
  g.run(1);
  for (const element of data.actors.wolf.elements) {
    g.send({ type: 'shift', actor: wolf.id, element });
    for (let i = 0; i < 30; i++) {
      g.step();
      near(wolf.speed, data.actors.wolf.run, 1e-6, element);
    }
  }
});

test('a walk into a wall and a ward that cannot charge are dropped after a second', () => {
  const g = game({ world: testWorld({ walls: [{ type: 'circle', x: 6, z: 0, r: 2, h: 4 }] }) });
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.send({ type: 'order', actor: wolf.id, order: { kind: 'move', x: 6, z: 0 } });
  g.send({ type: 'order', actor: wolf.id, order: { kind: 'ward' } });
  g.run(3);
  assert.deepEqual(g.of('order.drop').map((e) => [e.order.kind, e.why]), [['move', 'blocked']]);
  assert.ok(g.of('ward.commit').length, 'the next order ran');

  const mute = g.at(g.actor('naga'), 30, 20);
  g.prime(mute, 'silenced');
  g.clear();
  g.send({ type: 'order', actor: mute.id, order: { kind: 'ward' } });
  g.run(data.tuning.pause.orderWait - 0.1);
  assert.equal(mute.orders.length, 1);
  g.run(0.2);
  assert.equal(mute.orders.length, 0);
  assert.equal(g.of('order.drop')[0].why, 'busy');
  assert.equal(g.of('cast.refused').length, 0);
});

test('a long walk that gets on is not dropped', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  g.send({ type: 'order', actor: wolf.id, order: { kind: 'move', x: 25, z: 0 } });
  g.run(8);
  assert.deepEqual(g.of('order.drop'), []);
  near(wolf.x, 25, 0.4);
});

test('resting again at a lit waystone restores the party', () => {
  const g = game();
  const [stone] = data.world.waystones;
  const wolf = g.at(g.actor('wolf'), stone.x + 1, stone.z);
  g.run(0.5);
  g.set(wolf, { hp: 20 });
  g.run(0.1);
  assert.equal(g.s.interact?.id, stone.id);
  assert.equal(wolf.hp, 20);
  g.clear();
  g.send({ type: 'interact' });
  assert.equal(wolf.hp, wolf.hpMax);
  assert.equal(g.of('waystone').length, 1);
  g.at(wolf, stone.x + 30, stone.z);
  g.set(wolf, { hp: 20 });
  g.send({ type: 'interact' });
  assert.equal(wolf.hp, 20);
});

test('an attack order on a target out of reach behind a wall is dropped, and the next order runs', () => {
  const g = game({ world: testWorld({ walls: [{ type: 'segment', ax: -12, az: -4, bx: 12, bz: -4, r: 0.35, h: 4 }] }) });
  const borran = g.at(g.actor('minotaur'), 0, 0);
  const foe = g.foe('brute', 0, -8);
  g.send({ type: 'order', actor: borran.id, order: { kind: 'attack', targetId: foe.id } });
  g.send({ type: 'order', actor: borran.id, order: { kind: 'move', x: 5, z: 3 } });
  g.run(1);
  assert.equal(borran.orders.length, 2, 'it walks up to the wall first');
  g.run(5);
  assert.deepEqual(g.of('order.drop').map((e) => [e.order.kind, e.why]), [['attack', 'blocked']]);
  assert.deepEqual(g.of('order.done').map((e) => e.order.kind), ['move']);
});

test('an attack order stays with a target that gets away from him for a while', () => {
  const g = game();
  const borran = g.at(g.actor('minotaur'), 0, 0);
  const foe = g.foe('brute', 0, -8);
  g.dev('immortal', { actor: foe.id });
  g.send({ type: 'order', actor: borran.id, order: { kind: 'attack', targetId: foe.id } });
  g.run(0.5);
  g.at(foe, 0, -22);
  g.run(6);
  assert.deepEqual(g.of('order.drop'), []);
  assert.ok(g.hits('basic_minotaur', foe).length);
});

test('an attack order outlasts a freeze that keeps him from walking to his target', () => {
  const g = game();
  const borran = g.at(g.actor('minotaur'), 0, 0);
  const foe = g.foe('brute', 0, -12);
  g.dev('immortal', { actor: foe.id });
  g.send({ type: 'order', actor: borran.id, order: { kind: 'attack', targetId: foe.id } });
  g.run(0.3);
  g.prime(borran, 'frozen', 1, 2.5);
  g.run(5);
  assert.deepEqual(g.of('order.drop'), []);
  assert.ok(g.hits('basic_minotaur', foe).length);
});

/** Every cast that was started has been ended, once. */
function allEnded(g) {
  const ends = g.of('cast.end').map((e) => e.cast);
  for (const start of g.of('cast.start')) assert.equal(ends.filter((c) => c === start.cast).length, 1, start.spell);
}

test('a restart or a removal ends every cast it cuts off, a bite among them', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const naga = g.at(g.actor('naga'), 20, 0);
  const borran = g.at(g.actor('minotaur'), -20, 0);
  const held = g.foe('reaver', 20, -3);
  const hexer = g.foe('hexer', 0, -10);
  g.dev('immortal', { actor: held.id });
  g.spell(naga, 'constrict', held);
  g.run(0.75);
  g.spell(wolf, 'eclipse', hexer);
  g.spell(borran, 'horn_charge', { x: -20, z: -10 });
  g.cast(hexer, 1, wolf);
  g.run(0.3);
  g.send({ type: 'aim', actor: naga.id, x: held.x, y: 1, z: held.z, target: held.id }, { type: 'basic', actor: naga.id, on: true });
  assert.ok(g.of('cast.start').some((e) => e.spell === 'basic_naga'), 'she is winding up a bite');
  g.send({ type: 'restart' });
  g.run(1);
  assert.equal(g.of('cast.start').length, 5);
  allEnded(g);

  g.clear();
  const bowman = g.foe('bowman', 0, -10);
  g.cast(bowman, 1, g.actor('wolf'));
  g.dev('remove', { actor: bowman.id });
  allEnded(g);
});
