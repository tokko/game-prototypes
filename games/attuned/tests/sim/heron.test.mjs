// Hernshaw: every move of hers heals, and her coin turns as TECH 16 says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, near } from './helpers.mjs';

/** A fight: a hurt ally beside an enemy, Hernshaw eight metres back. */
function fight({ coin } = {}) {
  const g = game();
  const heron = g.at(g.actor('heron'), 0, 0);
  // The wolf stands where no feather reaches him.
  g.at(g.actor('wolf'), -40, 0);
  const borran = g.at(g.actor('minotaur'), 0, -7);
  const foe = g.foe('brute', 1.5, -7);
  g.dev('immortal', { actor: foe.id });
  g.set(borran, { hp: 30 });
  if (coin) g.set(heron, { coin });
  g.clear();
  return { g, heron, borran, foe };
}

const USE = {
  pinions: (g, heron, borran) => g.spell(heron, 'pinions', borran),
  reedbed: (g, heron, borran) => g.spell(heron, 'reedbed', borran),
  stillpoint: (g, heron, borran) => g.castEnd(heron, g.spell(heron, 'stillpoint', borran)),
  moult: (g, heron, borran) => g.spell(heron, 'moult', borran),
  crossing: (g, heron) => g.spell(heron, 'crossing', { x: 0, z: -9 }),
};

for (const [id, use] of Object.entries(USE)) {
  test(`${id} raises an ally's health during a fight`, () => {
    const { g, heron, borran } = fight();
    use(g, heron, borran);
    g.run(3);
    const heals = g.of('heal').filter((e) => e.victim === borran.id && e.spell === id);
    assert.ok(heals.length, `${id}: ${g.of('cast.refused').map((e) => e.reason)}`);
    assert.ok(borran.hp > 30, `${borran.hp}`);
  });
}

test('the coin starts on Life and her first heal is strong', () => {
  const { g, heron, borran } = fight();
  assert.equal(heron.coin, 'life');
  g.spell(heron, 'moult', borran);
  g.run(1);
  const [heal] = g.of('heal').filter((e) => e.spell === 'moult');
  assert.ok(heal.strong);
  near(heal.amount, data.spells.moult.heal * data.tuning.coin.strong, 1e-6);
  assert.equal(heron.coin, 'death');
  g.clear();
  g.set(borran, { hp: 30 });
  g.spell(heron, 'moult', borran);
  g.run(1);
  near(g.of('heal').find((e) => e.spell === 'moult').amount, data.spells.moult.heal, 1e-6);
});

test('harm turns the coin to Life, and the Death side hits harder', () => {
  const { g, heron, foe } = fight({ coin: 'death' });
  g.castEnd(heron, g.spell(heron, 'stillpoint', foe));
  g.run(1);
  assert.ok(g.hits('stillpoint', foe)[0].damage > data.spells.stillpoint.damage * 1.3);
  assert.equal(heron.coin, 'life');
  assert.equal(g.of('coin.turn').length, 1);
});

test('a cast on both sides turns the coin once, against the larger total', () => {
  const { g, heron, borran, foe } = fight();
  g.at(borran, -0.6, -7);
  g.at(foe, 0.9, -7);
  g.set(borran, { hp: 20 });
  g.spell(heron, 'pinions', { x: 0, z: -7 });
  g.run(1.5);
  const healed = g.of('heal').filter((e) => e.spell === 'pinions').reduce((s, e) => s + e.amount, 0);
  const harmed = g.hits('pinions').reduce((s, e) => s + e.damage, 0);
  assert.ok(healed > 0 && harmed > 0);
  assert.ok(g.of('coin.turn').length <= 1);
  assert.equal(heron.coin, healed > harmed ? 'death' : 'life', `healed ${healed}, harmed ${harmed}`);
});

test('basic attacks and the echo leave the coin alone; the signature turns it only in her circle', () => {
  const { g, heron, foe } = fight();
  g.send({ type: 'aim', actor: heron.id, x: foe.x, y: 1, z: foe.z, target: foe.id }, { type: 'basic', actor: heron.id, on: true });
  g.run(1.5);
  assert.equal(g.of('coin.turn').length, 0);
  g.send({ type: 'basic', actor: heron.id, on: false });
  // Outside a circle, a near aim is a Crossing of the shortest length, as its preview shows.
  g.run(0.5);
  const from = { x: heron.x, z: heron.z };
  const shown = g.sim.preview(heron.id, 'sig', { x: heron.x + 0.2, z: heron.z });
  g.clear();
  g.cast(heron, 'sig', { x: heron.x + 0.2, z: heron.z });
  assert.equal(g.of('cast.start')[0].spell, 'crossing');
  assert.equal(g.of('coin.turn').length, 0);
  g.run(1.5);
  near(Math.hypot(heron.x - from.x, heron.z - from.z), 2, 0.1);
  near(heron.x, shown.landing.x, 0.05);
  near(heron.z, shown.landing.z, 0.05);
  heron.ritual = 1;
  const side = heron.coin;
  g.clear();
  g.cast(heron, 'sig', { x: heron.x + 0.2, z: heron.z });
  assert.notEqual(heron.coin, side);
  assert.equal(g.of('coin.turn').length, 1);
  assert.equal(g.of('cast.start').length, 0);
});

test('a withered death releases a mote that heals the nearest ally', () => {
  const { g, borran } = fight();
  const frail = g.foe('reaver', 0, -5, { hp: 3 });
  g.prime(frail, 'wither', 6, 10, g.actor('heron').id);
  g.run(1);
  assert.ok(!frail.alive);
  assert.ok(g.of('mote').some((e) => e.kind === 'wither' && e.to === borran.id));
  assert.ok(borran.hp >= 38 - 1e-6);
});
