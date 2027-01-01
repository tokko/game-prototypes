// The ground: every rule of data/surfaces.js and what standing on each kind does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, near, testWorld } from './helpers.mjs';

const zones = (g, kind) => g.s.zones.filter((z) => z.kind === kind);

/** The wolf casts `id` at a point from where he stands. */
function wolfCast(g, id, x, z, wait = 1.5) {
  g.spell(g.actor('wolf'), id, { x, z });
  g.run(wait);
}

/** A field with the wolf at the origin, optionally with a pool of deep water ahead of him. */
function field(pool) {
  const g = game({ world: testWorld(pool ? { pools: [{ x: 0, z: -12, r: 6, depth: 1 }] } : {}) });
  g.at(g.actor('wolf'), 0, 0);
  return g;
}

const stand = (g, kind, x, z) => {
  const foe = g.foe(kind, x, z);
  g.dev('immortal', { actor: foe.id });
  return foe;
};

/** A Glissade north, then the wolf stands back at the origin with a ribbon ahead. */
function ribbon(g) {
  wolfCast(g, 'glissade', 0, -9, 0.7);
  g.at(g.actor('wolf'), 0, 0);
  assert.ok(zones(g, 'ice_ribbon').length);
}

test('every rule of the data is one of the tests here', () => {
  assert.equal(data.surfaces.rules.length, 11);
});

test('fire melts an ice ribbon to a puddle and steam', () => {
  const g = field();
  ribbon(g);
  wolfCast(g, 'flame_lash', 0, -4, 0.4);
  assert.equal(zones(g, 'ice_ribbon').length, 0);
  assert.equal(zones(g, 'puddle').length, 1);
  assert.equal(zones(g, 'steam').length, 1);
});

test('frost freezes standing water into a sheet, fire melts the sheet', () => {
  const g = field();
  ribbon(g);
  wolfCast(g, 'flame_lash', 0, -4, 0.4);
  wolfCast(g, 'rime_fan', 0, -4, 0.4);
  assert.equal(zones(g, 'puddle').length, 0);
  assert.equal(zones(g, 'ice_sheet').length, 1);
  wolfCast(g, 'flame_lash', 0, -4, 0.4);
  assert.equal(zones(g, 'ice_sheet').length, 0);
  assert.equal(zones(g, 'puddle').length, 1);
});

test('frost lays ice on the lake and fire melts it back to lake', () => {
  // Only the far end of the fan is over the water.
  const far = field(true);
  wolfCast(far, 'rime_fan', 0, -8, 0.4);
  assert.equal(zones(far, 'ice_sheet').length, 1);

  const g = field(true);
  const wolf = g.at(g.actor('wolf'), 0, -4);
  assert.ok(!g.sim.canStand(0, -9, wolf.id));
  wolfCast(g, 'rime_fan', 0, -10, 0.4);
  assert.equal(zones(g, 'ice_sheet').length, 1);
  assert.ok(g.sim.canStand(0, -9, wolf.id), 'the ice carries');
  wolfCast(g, 'flame_lash', 0, -10, 0.4);
  assert.equal(zones(g, 'ice_sheet').length, 0);
  assert.equal(zones(g, 'puddle').length, 0);
  assert.ok(!g.sim.canStand(0, -9, wolf.id));
});

test('storm charges a water body: a warning, then one arc to every enemy in it', () => {
  const g = field(true);
  const a = stand(g, 'brute', 0, -11);
  const b = stand(g, 'brute', 3, -13);
  g.clear();
  wolfCast(g, 'arc', 0, -11, 1);
  const [warn] = g.of('zone.electrify');
  assert.equal(warn.body, 'lake');
  near(warn.strikeAt - warn.time, data.tuning.reaction.electrifyWarn, 1e-6);
  for (const foe of [a, b]) {
    const arcs = g.of('hit').filter((e) => e.victim === foe.id && e.cls === 'tick' && e.damage === 14);
    assert.equal(arcs.length, 1, `${foe.id}`);
  }
});

test('water that touches is one body', () => {
  const g = field();
  ribbon(g);
  g.at(g.actor('wolf'), 0, 0);
  wolfCast(g, 'flame_lash', 0, -4, 0.3);
  const naga = g.at(g.actor('naga'), 3, -3);
  g.castEnd(naga, g.spell(naga, 'riptide', { x: -6, z: -3 }));
  g.run(1.3);
  const water = g.s.zones.filter((z) => data.surfaces.kinds[z.kind].water);
  assert.ok(water.length >= 2);
  assert.equal(new Set(water.map((z) => z.body)).size, 1);
});

/** Ysra lays her pool six metres ahead of the wolf with a dummy in it. */
function pool() {
  const g = field();
  const naga = g.at(g.actor('naga'), 3, -6);
  g.spell(naga, 'mirrorpool', { x: 0, z: -6 });
  g.run(0.5);
  g.at(naga, 20, 20);
  const foe = stand(g, 'brute', 0, -6);
  g.clear();
  return { g, foe };
}

test('storm in the Mirrorpool arcs through it', () => {
  const { g, foe } = pool();
  wolfCast(g, 'arc', 0, -6, 1);
  assert.ok(g.of('zone.electrify').length);
  assert.ok(g.of('hit').some((e) => e.victim === foe.id && e.cls === 'tick' && e.damage === 14));
});

test('frost in the Mirrorpool fills it with ice dust that chills', () => {
  const { g, foe } = pool();
  g.at(foe, 30, 30);
  wolfCast(g, 'rime_fan', 0, -6, 0.3);
  // A dry enemy walks into the dust; a soaked one keeps his water, as ticks overwrite no prime.
  const late = stand(g, 'brute', -30, 30);
  assert.ok(!g.status(late, 'chill'));
  g.at(late, 0.5, -6);
  g.run(0.3);
  assert.ok(g.status(late, 'chill'), 'chilled by the dust');
});

test('fire boils the Mirrorpool off: it scalds and leaves steam', () => {
  const { g, foe } = pool();
  wolfCast(g, 'cinder_trio', 0, -6, 1);
  assert.equal(zones(g, 'mirrorpool').length, 0);
  assert.equal(zones(g, 'steam').length, 1);
  assert.ok(g.of('hit').some((e) => e.victim === foe.id && e.cls === 'tick' && e.damage === 10));
});

test('fire sets a reedbed burning', () => {
  const g = field();
  const heron = g.at(g.actor('heron'), 6, -6);
  g.spell(heron, 'reedbed', { x: 0, z: -6 });
  g.run(0.5);
  wolfCast(g, 'flame_lash', 0, -6, 0.6);
  assert.equal(zones(g, 'reedbed').length, 0);
  const [burning] = zones(g, 'burning');
  near(burning.until - burning.t0, 3, 1e-6);
});

test('water puts burning ground out in steam', () => {
  const g = field();
  wolfCast(g, 'comet', 0, -6, 1.2);
  assert.ok(zones(g, 'burning').length);
  const foe = stand(g, 'brute', 0, -6);
  const naga = g.at(g.actor('naga'), 4, -6);
  g.spell(naga, 'tidehook', foe);
  g.run(0.8);
  assert.equal(zones(g, 'burning').length, 0);
  assert.ok(zones(g, 'steam').length);
});

test('storm and fire burst an obelisk', () => {
  for (const id of ['thunderclap', 'flame_lash']) {
    const g = field();
    wolfCast(g, 'obelisk', 0, -5, 0.7);
    // Beyond the reach of the spell, within that of the shards.
    const foe = stand(g, 'brute', 0, -7.6);
    g.at(g.actor('wolf'), 0, id === 'thunderclap' ? 1.4 : 0);
    g.clear();
    wolfCast(g, id, 0, -5, 0.6);
    assert.equal(g.s.solids.length, 0, id);
    assert.equal(g.of('solid.end')[0].why, 'burst');
    assert.ok(g.of('hit').some((e) => e.victim === foe.id && e.damage === 20), id);
    assert.equal(g.actor('wolf').again, null, 'nothing left to launch');
  }
});

test('standing in water soaks the Ashen and leaves the party dry', () => {
  const g = field(true);
  const foe = stand(g, 'brute', 0, -12);
  const borran = g.at(g.actor('minotaur'), 0, -7.5);
  g.run(1);
  assert.ok(g.status(foe, 'soaked'));
  assert.ok(!g.status(borran, 'soaked'));
});

test('ice hastens allies and lets enemies slide', () => {
  const g = field();
  ribbon(g);
  const wolf = g.actor('wolf');
  g.at(wolf, 0, -2);
  const foe = stand(g, 'reaver', 0, -5);
  g.step(1, [{ type: 'move', actor: wolf.id, x: 0, z: -1 }, { type: 'move', actor: foe.id, x: 1, z: 0 }]);
  g.run(0.3);
  near(wolf.speed, data.actors.wolf.run * 1.35, 0.1, 'haste');
  assert.ok(foe.speed < data.actors.reaver.run * 0.8, `an enemy slides up to speed: ${foe.speed}`);
  assert.ok(g.status(foe, 'chill'));
});

test('reeds and mire slow, burning ground and slag burn, and water beats fire', () => {
  const g = field();
  const heron = g.at(g.actor('heron'), 6, -6);
  g.spell(heron, 'reedbed', { x: 0, z: -6 });
  g.run(0.5);
  const foe = stand(g, 'reaver', 0, -6);
  g.send({ type: 'move', actor: foe.id, x: 1, z: 0 });
  g.run(0.2);
  assert.ok(foe.speed < data.actors.reaver.run * 0.75, `${foe.speed}`);

  const wet = field(true);
  wolfCast(wet, 'comet', 0, -12, 1.2);
  const in_water = stand(wet, 'brute', 0, -12);
  wet.clear();
  wet.run(1);
  assert.equal(wet.of('hit').filter((e) => e.victim === in_water.id && e.element === 'fire').length, 0);

  const slag = field();
  const borran = slag.at(slag.actor('minotaur'), 0, 0);
  slag.at(slag.actor('wolf'), 20, 20);
  slag.spell(borran, 'slag_barrage', { x: 0, z: -8 });
  slag.run(2);
  const burnt = stand(slag, 'brute', 0, -8);
  const [first] = zones(slag, 'slag');
  slag.at(burnt, first.shape.x, first.shape.z);
  slag.clear();
  slag.run(0.6);
  assert.ok(slag.of('hit').some((e) => e.victim === burnt.id && e.cls === 'tick' && e.damage === 3));
});

test('a surface that turns into another says so', () => {
  const g = field();
  ribbon(g);
  const [ice] = zones(g, 'ice_ribbon');
  g.clear();
  wolfCast(g, 'flame_lash', 0, -4, 0.4);
  wolfCast(g, 'rime_fan', 0, -4, 0.4);
  const changes = g.of('zone.change');
  assert.deepEqual(changes.map((e) => [e.from, e.kind]), [['ice_ribbon', 'puddle'], ['puddle', 'ice_sheet']]);
  assert.equal(changes[0].id, ice.id);
  assert.ok(g.of('zone.end').some((e) => e.id === ice.id));
});
