// Every mobility kind against water, a wall and a slope (TECH 17).
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, game, testWorld } from './helpers.mjs';

const WHO = {
  glissade: 'wolf', phoenix_rush: 'wolf', boltstep: 'wolf', quakestep: 'wolf', riftwalk: 'wolf',
  horn_charge: 'minotaur', riptide: 'naga', crossing: 'heron', hexer_dash: 'hexer',
};

/** A lake from x = 4 to 12, deep in the middle; a wide one from 4 to 24. */
const WATER = { pools: [{ x: 8, z: 0, r: 4, depth: 2 }] };
const WIDE = { pools: [{ x: 14, z: 0, r: 10, depth: 2 }] };
const wall = (h, x = 4) => ({ walls: [{ type: 'segment', ax: x, az: -8, bx: x, bz: 8, r: 0.2, h }] });
const slope = (rise) => ({ cliff: { x: 4, rise, run: rise / 3 } });

/** Sends the mover of `spell` from the origin towards +x and lets the move end. */
function go(spell, terrain, x, { wait = 1.6, setup } = {}) {
  const g = game({ world: testWorld(terrain) });
  g.at(g.actor('wolf'), -20, 0);
  const who = WHO[spell] === 'hexer' ? g.foe('hexer', 0, 0) : g.at(g.actor(WHO[spell]), 0, 0);
  setup?.(g, who);
  g.clear();
  const slot = WHO[spell] === 'hexer' ? data.actors.hexer.spells.indexOf(spell) + 1 : null;
  if (slot) g.cast(who, slot, { x, z: 0 });
  else g.spell(who, spell, { x, z: 0 });
  g.run(wait);
  return { g, who, refused: g.of('cast.refused').map((e) => e.reason), depth: g.world.waterDepth(who.x, who.z) };
}

const moved = ({ who, refused }) => assert.ok(who.x > 1, `did not move: ${who.x} ${refused}`);

for (const spell of ['glissade', 'hexer_dash']) {
  test(`${spell} slides over water on its ice, stops before a wall and a steep slope`, () => {
    if (spell === 'glissade') {
      const over = go(spell, WATER, 10);
      assert.ok(over.who.x > 9, `${over.who.x}`);
      assert.ok(!over.who.swimming, 'it stands on its own ice');
      assert.ok(over.g.s.zones.some((z) => z.kind === 'ice_ribbon'));
      assert.equal(go(spell, slope(8), 9).who.x < 4.2, true);
    } else {
      assert.ok(go(spell, slope(8), 6).who.x < 4.2);
    }
    const blocked = go(spell, wall(1), 6);
    moved(blocked);
    assert.ok(blocked.who.x < 4, `${blocked.who.x}`);
  });
}

test('Phoenix Rush passes over what is low, never lands deep, stops at a slope', () => {
  assert.ok(go('phoenix_rush', wall(1), 9).who.x > 8, 'over a 1 m wall');
  assert.ok(go('phoenix_rush', wall(2), 9).who.x < 4, 'not over 2 m');
  const wet = go('phoenix_rush', WIDE, 11);
  assert.ok(wet.depth <= data.tuning.move.maxWade, `landed in ${wet.depth}`);
  const over = go('phoenix_rush', { pools: [{ x: 6, z: 0, r: 2.5, depth: 2 }] }, 11);
  assert.ok(over.who.x > 9, 'over a narrow water');
  assert.ok(go('phoenix_rush', slope(8), 9).who.x < 4.2);
});

test('Boltstep goes anywhere free: past walls, never into deep water, a solid or a slope', () => {
  assert.ok(go('boltstep', wall(8), 9).who.x > 8, 'through a wall');
  const inside = go('boltstep', wall(8, 9), 9);
  moved(inside);
  assert.ok(Math.abs(inside.who.x - 9) >= 0.6, 'beside the wall, not in it');
  const wet = go('boltstep', WIDE, 14);
  assert.deepEqual(wet.refused, ['blocked']);
  assert.equal(wet.who.x, 0);
  const shore = go('boltstep', WIDE, 4.6);
  assert.ok(shore.depth <= data.tuning.move.maxWade);
  const steep = go('boltstep', slope(8), 5.2);
  assert.ok(steep.who.x <= 4.3 || steep.who.x >= 6.6, `on the slope: ${steep.who.x}`);
});

test('a Boltstep that lands on a soaked or charged enemy may go again, twice', () => {
  const g = game();
  const wolf = g.at(g.actor('wolf'), 0, 0);
  const foe = g.foe('brute', 0, -9);
  g.dev('immortal', { actor: foe.id });
  g.prime(foe, 'soaked', 1, 30, wolf.id);
  g.spell(wolf, 'boltstep', foe);
  g.run(0.2);
  assert.equal(wolf.again?.left, 2);
  g.prime(foe, 'soaked', 1, 30, wolf.id);
  g.cast(wolf, 4, foe);
  g.run(0.2);
  assert.equal(wolf.again?.left, 1);
  g.prime(foe, 'soaked', 1, 30, wolf.id);
  g.cast(wolf, 4, foe);
  g.run(0.2);
  assert.equal(wolf.again, null);
});

test('Quakestep leaps over walls and water and lands dry, up onto a ledge but not through a cliff', () => {
  assert.ok(go('quakestep', wall(3), 9).who.x > 8);
  assert.ok(go('quakestep', wall(8), 9).who.x < 4);
  const wet = go('quakestep', WIDE, 9);
  assert.ok(wet.depth <= data.tuning.move.maxWade, `${wet.depth}`);
  assert.ok(go('quakestep', { pools: [{ x: 4.5, z: 0, r: 2.5, depth: 2 }] }, 9).who.x > 8);
  const ledge = go('quakestep', slope(2), 8);
  assert.ok(ledge.who.x > 7 && ledge.who.y > 1.9, `${ledge.who.x} ${ledge.who.y}`);
  assert.ok(go('quakestep', slope(20), 9).who.x < 4.3);
});

test('Riftwalk passes through anything and a second press within three seconds returns', () => {
  const through = go('riftwalk', wall(8), 9, { wait: 0.6 });
  assert.ok(through.who.x > 8);
  through.g.cast(through.who, 4, { x: 20, z: 0 });
  through.g.run(0.4);
  assert.ok(Math.abs(through.who.x) < 0.5, `returned to ${through.who.x}`);
  assert.deepEqual(go('riftwalk', WIDE, 9).refused, ['blocked']);
  const steep = go('riftwalk', slope(8), 5.2);
  assert.ok(steep.who.x <= 4.3 || steep.who.x >= 6.6, `${steep.who.x}`);
});

test('Horn Charge carries whom it meets, staggers them against a solid and stops at deep water', () => {
  let foe;
  const hit = go('horn_charge', wall(4, 7), 11, {
    wait: 0.95,
    setup: (g) => {
      foe = g.foe('reaver', 3, 0);
      g.dev('immortal', { actor: foe.id });
    },
  });
  assert.ok(hit.who.x < 7 && foe.x > hit.who.x && foe.x < 7, `${hit.who.x} ${foe.x}`);
  assert.ok(hit.g.of('stagger').some((e) => e.victim === foe.id));
  const wet = go('horn_charge', WATER, 11);
  moved(wet);
  assert.ok(wet.depth <= data.tuning.move.maxWade, `${wet.depth}`);
  assert.ok(go('horn_charge', slope(8), 9).who.x < 4.2);
});

test('Riptide may end in deep water, where she swims; a wall or a slope ends it', () => {
  const wet = go('riptide', WIDE, 10);
  // She is a swimmer: she stays afloat there and keeps all her spells.
  assert.ok(wet.depth > 1 && !wet.who.swimming && wet.who.y < 0 && wet.who.y > -1, `${wet.who.y}`);
  assert.ok(go('riptide', wall(0.5), 9).who.x > 8, 'over what the wave covers');
  assert.ok(go('riptide', wall(2), 9).who.x < 4);
  assert.ok(go('riptide', slope(8), 9).who.x < 4.2);
});

test('Crossing glides over water to dry ground, not over a tall wall or up a slope', () => {
  const over = go('crossing', { pools: [{ x: 4.5, z: 0, r: 2.5, depth: 2 }] }, 9);
  assert.ok(over.who.x > 8 && !over.who.swimming);
  const wet = go('crossing', WIDE, 9);
  assert.ok(wet.depth <= data.tuning.move.maxWade, `${wet.depth}`);
  assert.ok(go('crossing', wall(2), 9).who.x < 4);
  assert.ok(go('crossing', slope(8), 9).who.x < 4.2);
});

test('Crossing raises the fallen it passes and mends the standing', () => {
  const g = game();
  const heron = g.at(g.actor('heron'), 0, 0);
  const borran = g.at(g.actor('minotaur'), 0, -4);
  const naga = g.at(g.actor('naga'), 0.5, -9);
  g.at(g.actor('wolf'), 30, 0);
  g.set(borran, { hp: 20 });
  g.set(naga, { hp: 0, down: true });
  assert.ok(naga.down);
  g.spell(heron, 'crossing', { x: 0, z: -9 });
  g.run(1);
  assert.ok(borran.hp > 20);
  assert.ok(!naga.down && naga.hp >= naga.hpMax * data.spells.crossing.args.reviveFrac - 1e-6);
});

test('a leap broken off over a wall never leaves the leaper inside it', () => {
  const terrain = { walls: [{ type: 'box', x: 4.5, z: 0, hx: 1, hz: 6, yaw: 0, h: 2 }] };
  for (let at = 0.2; at < 0.9; at += 0.05) {
    const g = game({ world: testWorld(terrain) });
    const wolf = g.at(g.actor('wolf'), 0, 0);
    g.spell(wolf, 'quakestep', { x: 9, z: 0 });
    g.run(at);
    g.prime(wolf, 'frozen', 1, 0.5);
    g.run(1);
    const out = g.world.resolveCircle(wolf.x, wolf.z, wolf.r, g.world.groundY(wolf.x, wolf.z));
    assert.ok(Math.hypot(out.x - wolf.x, out.z - wolf.z) < 0.01, `frozen after ${at.toFixed(2)} s he rests at ${wolf.x}`);
  }
});

test('a knock or a drag is stopped by a wall thinner than its first step', () => {
  const walls = {
    segment: { type: 'segment', ax: 10, az: -8, bx: 10, bz: 8, r: 0.15, h: 3 },
    box: { type: 'box', x: 10, z: 0, hx: 0.15, hz: 8, yaw: 0, h: 3 },
  };
  for (const [name, wall] of Object.entries(walls)) {
    for (let gap = 0.55; gap < 2.35; gap += 0.05) {
      const g = game({ world: testWorld({ walls: [wall] }) });
      const wolf = g.at(g.actor('wolf'), 8.35 - gap, 0);
      const foe = g.foe('reaver', 9.85 - gap, 0);
      g.dev('immortal', { actor: foe.id });
      g.spell(wolf, 'thunderclap', foe);
      g.run(1.5);
      assert.ok(foe.x > 9.85 - gap && foe.x < 10, `${name}, ${gap.toFixed(2)} m before it: ${foe.x}`);
    }
  }
  // Tidehook drags fastest, about a metre in its first tick; its line flies over the low wall.
  const g = game({ world: testWorld({ walls: [{ ...walls.segment, h: 0.9 }] }) });
  const naga = g.at(g.actor('naga'), 6, 0);
  const foe = g.foe('reaver', 11, 0);
  g.dev('immortal', { actor: foe.id });
  g.spell(naga, 'tidehook', foe);
  g.run(1.5);
  assert.ok(g.hits('tidehook', foe).length);
  assert.ok(foe.x > 10, `dragged over the wall to ${foe.x}`);
});

test('a preview that is refused still shows where the spell was meant to go', () => {
  const blocked = { wall: { walls: [{ type: 'segment', ax: 1, az: -8, bx: 1, bz: 8, r: 0.2, h: 8 }] }, water: WIDE };
  for (const [id, kind] of Object.entries(WHO)) {
    const spell = data.spells[id];
    const jumps = ['dash.blink', 'dash.strike'].includes(spell.kind);
    const g = game({ world: testWorld(jumps ? blocked.water : blocked.wall) });
    const who = kind === 'hexer' ? g.foe('hexer', 0, 0) : g.at(g.actor(kind), 0, 0);
    if (kind === 'wolf') g.element(spell.element, who);
    const slot = kind === 'hexer' ? data.actors.hexer.spells.indexOf(id) + 1 : spell.slot ?? 'sig';
    const aim = { x: jumps ? Math.min(14, spell.range) : 6, z: 0 };
    const p = g.sim.preview(who.id, slot, aim);
    assert.equal(p.reason, 'blocked', id);
    const at = p.shape.type === 'disc' ? [p.shape.x, p.shape.z] : [p.shape.bx, p.shape.bz];
    assert.ok(Math.hypot(at[0] - aim.x, at[1] - aim.z) < 0.01, `${id} shows ${at}`);
  }
  const g = game();
  const heron = g.at(g.actor('heron'), 0, 30);
  const wolf = g.actor('wolf');
  const moult = g.sim.preview(heron.id, data.spells.moult.slot, { x: wolf.x, z: wolf.z, target: wolf.id });
  assert.deepEqual([moult.reason, moult.shape?.type], ['range', 'disc']);
  const naga = g.at(g.actor('naga'), 40, 40);
  const pour = g.sim.preview(naga.id, 'sig', { x: 40, z: 45 });
  assert.deepEqual([pour.reason, pour.shape?.type], ['no-target', 'capsule']);
});
