// What a spell does besides its damage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, near } from './helpers.mjs';

/** The owner of `id` at the origin, an unkillable enemy of `kind` at `distance` ahead. */
function cast(id, distance, { kind = 'brute', before } = {}) {
  const g = game();
  const caster = g.at(g.actor(data.spells[id].owner), 0, 0);
  const foe = g.foe(kind, 0, -distance);
  g.dev('immortal', { actor: foe.id, steady: false });
  before?.(g, caster, foe);
  g.clear();
  const slot = g.spell(caster, id, foe);
  return { g, caster, foe, slot };
}

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('Tidehook drags, Thunderclap pushes away, Gravity Well pulls in, Spine Ridge tosses', () => {
  const push = (id, distance, wait) => {
    const g = game();
    const caster = g.at(g.actor(data.spells[id].owner), 0, 0);
    const foe = g.foe('reaver', 0, -distance);
    g.clear();
    g.spell(caster, id, id === 'gravity_well' ? { x: 0, z: -distance - 3 } : foe);
    const before = gap(caster, foe);
    let highest = 0;
    for (let i = 0; i < wait * 60; i++) {
      g.step();
      highest = Math.max(highest, foe.y);
    }
    return { g, caster, foe, before, after: gap(caster, foe), highest };
  };
  const hook = push('tidehook', 10, 1);
  near(hook.before - hook.after, data.spells.tidehook.args.drag, 0.6, 'drag');
  const clap = push('thunderclap', 3, 1);
  near(clap.after - clap.before, data.spells.thunderclap.args.push, 0.6, 'push');
  const well = push('gravity_well', 6, 2);
  assert.ok(well.after - well.before > 2, `pulled: ${well.after - well.before}`);
  assert.ok(push('spine_ridge', 6, 1).highest > 0.5, 'tossed');
});

test('Kiln Roar turns them on Borran and burns those who stay near', () => {
  const { g, caster, foe } = cast('kiln_roar', 1.6);
  g.run(1);
  assert.ok(g.status(foe, 'taunted'));
  assert.equal(foe.sim.tauntBy, caster.id);
  assert.ok(g.hits('kiln_roar', foe).filter((e) => e.cls === 'tick').length >= 1);
});

test('Null Dart drains a caster of ward and mana', () => {
  const { g, foe } = cast('null_dart', 8, { kind: 'hexer', before: (game_, a, f) => game_.set(f, { ward: 40, mana: 30 }) });
  g.run(1);
  assert.ok(foe.ward.v <= 40 - data.spells.null_dart.args.drainWard + 0.5, `${foe.ward.v}`);
  assert.ok(foe.mana < 30);
});

test('Hail Crown circles its shards and fires them on their own', () => {
  const { g, foe } = cast('hail_crown', 7);
  g.run(5);
  assert.ok(g.hits('hail_crown', foe).length >= 4);
});

test('Ball Lightning drifts, zaps and bursts', () => {
  const { g, foe } = cast('ball_lightning', 17);
  g.run(6.5);
  const hits = g.hits('ball_lightning', foe);
  assert.ok(hits.length >= 3, `${hits.length}`);
  assert.ok(hits.some((e) => e.damage === data.spells.ball_lightning.args.endDamage), 'the burst');
});

test('a held Eclipse stops at its end, a tapped one still does its least', () => {
  const full = cast('eclipse', 8);
  full.g.run(data.spells.eclipse.cast + data.spells.eclipse.args.dur + 0.5);
  assert.ok(!full.caster.act);
  const sum = full.g.hits('eclipse', full.foe).reduce((s, e) => s + e.damage, 0);
  // From 10 to 34 a second over the whole three.
  near(sum, ((data.spells.eclipse.damage + data.spells.eclipse.args.damageMax) / 2) * data.spells.eclipse.args.dur, 2, 'the whole beam');
  const tap = cast('eclipse', 8);
  tap.g.castEnd(tap.caster, tap.slot);
  tap.g.run(1.5);
  const short = tap.g.hits('eclipse', tap.foe).reduce((s, e) => s + e.damage, 0);
  assert.ok(short > 0 && short < sum / 2, `${short}`);
});

test('a held Stillpoint strikes harder the longer it waited', () => {
  const release = (wait) => {
    const { g, caster, foe, slot } = cast('stillpoint', 6);
    g.run(wait);
    g.castEnd(caster, slot);
    g.run(1);
    return g.hits('stillpoint', foe).reduce((s, e) => s + e.damage, 0);
  };
  assert.ok(release(data.spells.stillpoint.cast + data.spells.stillpoint.args.maxWait) > release(0.1) * 1.5);
});

test('Slag Barrage leaves slag and Magma Maul strikes the arc before Borran', () => {
  const slag = cast('slag_barrage', 8);
  slag.g.run(2);
  assert.ok(slag.g.s.zones.some((z) => z.kind === 'slag'));
  const maul = cast('magma_maul', 2);
  maul.g.run(1);
  assert.equal(maul.g.hits('magma_maul', maul.foe).length, 1);
});

test('Moult carries an ally\'s afflictions to an enemy', () => {
  const g = game();
  const heron = g.at(g.actor('heron'), 0, 0);
  const borran = g.at(g.actor('minotaur'), 0, -5);
  const foe = g.foe('brute', 1, -7);
  g.dev('immortal', { actor: foe.id });
  g.prime(borran, 'burn', 1, 10);
  g.spell(heron, 'moult', borran);
  g.run(1.5);
  assert.ok(!g.status(borran, 'burn'));
  assert.ok(g.status(foe, 'burn') || g.of('reaction').some((e) => e.victim === foe.id));
});

test('Phoenix Rush leaves its flames behind', () => {
  const { g } = cast('phoenix_rush', 6);
  g.run(1);
  assert.ok(g.s.zones.some((z) => z.kind === 'burning'));
});

test('a Magnetised body draws a shot that would have passed it', () => {
  const miss = (magnetised) => {
    const g = game();
    const wolf = g.at(g.actor('wolf'), 0, 0);
    const foe = g.foe('brute', 1.45, -9);
    g.dev('immortal', { actor: foe.id });
    if (magnetised) g.prime(foe, 'magnetised', 1, 10);
    g.clear();
    g.spell(wolf, 'ice_lance', { x: 0, z: -20 });
    g.run(1);
    return g.hits('ice_lance', foe).length;
  };
  assert.equal(miss(false), 0);
  assert.equal(miss(true), 1);
});
