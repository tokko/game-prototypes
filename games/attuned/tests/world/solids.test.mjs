// Walls, trees and conjured solids as the simulation meets them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WORLD } from '../../src/core/constants.js';
import { makeRng } from '../../src/core/rng.js';
import { BIRCHES } from '../../src/world/layout/birches.js';
import { LAYOUTS } from '../../src/world/layout/index.js';
import { fromGate, GATE } from '../../src/world/layout/lingmoor.js';
import { createWorldQuery } from '../../src/world/query.js';

const world = createWorldQuery(LAYOUTS);
const pier = GATE.half + GATE.pier / 2;

test('the gate stands: its piers stop a shot, its passage does not', () => {
  const across = (right) => {
    const a = fromGate(right, -6);
    const b = fromGate(right, 6);
    return world.segmentHit(a.x, world.groundY(a.x, a.z) + 1.5, a.z, b.x, world.groundY(b.x, b.z) + 1.5, b.z);
  };
  assert.equal(across(0), null);
  assert.ok(across(pier)?.colliderId > 0);
  assert.ok(across(-pier)?.colliderId > 0);
});

test('a circle is pushed out of every solid and stays inside the valley', () => {
  const rng = makeRng(12);
  for (let i = 0; i < 2000; i++) {
    const tree = BIRCHES[i % BIRCHES.length];
    const x = tree.x + rng.range(-1, 1);
    const z = tree.z + rng.range(-1, 1);
    const out = world.resolveCircle(x, z, 0.5, world.groundY(x, z));
    assert.ok(Math.hypot(out.x - tree.x, out.z - tree.z) >= 0.5 + tree.r - 1e-3, `inside the tree at ${tree.x.toFixed(1)}, ${tree.z.toFixed(1)}`);
  }
  for (const [x, z] of [[400, 0], [-400, 30], [10, 900], [0, -260]]) {
    const out = world.resolveCircle(x, z, 0.5);
    assert.ok(Math.abs(out.x) < WORLD.half && Math.abs(out.z) < WORLD.half);
  }
});

test('conjured solids come and go', () => {
  const { x, z } = fromGate(0, -14);
  const y = world.groundY(x, z);
  const shot = () => world.segmentHit(x - 4, y + 1, z, x + 4, y + 1, z);
  assert.equal(shot(), null);
  const id = world.addDynamic({ type: 'box', x, z, hx: 0.4, hz: 2, yaw: 0, h: 2.4 });
  assert.equal(shot().colliderId, id);
  assert.ok(Math.abs(shot().t - 3.6 / 8) < 0.01);
  world.removeDynamic(id);
  assert.equal(shot(), null);
});

test('a ray from above lands on the ground', () => {
  const hit = world.rayGround(-140, 60, 150, 0.3, -0.9, 0.3162);
  assert.ok(Math.abs(hit.y - world.groundY(hit.x, hit.z)) < 1e-6);
  assert.equal(world.rayGround(-140, 60, 150, 0, 1, 0), null);
});

test('birches keep off the paths and the water', () => {
  assert.ok(BIRCHES.length >= 400);
  for (const t of BIRCHES) {
    assert.equal(world.waterDepth(t.x, t.z), 0);
    assert.ok(world.regionBlend(t.x, t.z).silverholt > 0);
  }
});
