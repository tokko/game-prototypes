// The pools of the moor: small, level and in hollows, wherever the ground has them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WORLD } from '../../src/core/constants.js';
import { data } from '../../src/data/index.js';
import { fillPools, placePools } from '../../src/render/puddles.js';
import { LAYOUTS } from '../../src/world/layout/index.js';
import { createWorldQuery } from '../../src/world/query.js';

const WIDTH = 512;
const TEXEL = (WORLD.half * 2) / WIDTH;
const world = createWorldQuery(LAYOUTS);
const pools = placePools(world);
const map = fillPools(world, pools, WIDTH);
const place = (i) => [((i % WIDTH) + 0.5) * TEXEL - WORLD.half, (Math.floor(i / WIDTH) + 0.5) * TEXEL - WORLD.half];
// The shader shows water from about 0.42 upwards.
const wet = [...map.keys()].filter((i) => map[i] > 0.42);

test('water stands on level ground only', () => {
  const normal = { x: 0, y: 1, z: 0 };
  for (const i of wet) {
    const slope = (Math.acos(world.normal(...place(i), normal).y) * 180) / Math.PI;
    assert.ok(slope < 3, `${slope.toFixed(1)} degrees at ${place(i).map((v) => v.toFixed(0))}`);
  }
});

test('the pools are small, many and below their surroundings', () => {
  const seen = new Set();
  let count = 0;
  for (const start of wet) {
    if (seen.has(start)) continue;
    const pool = [start];
    seen.add(start);
    for (const i of pool) {
      for (const next of [i - 1, i + 1, i - WIDTH, i + WIDTH]) {
        if (map[next] > 0.42 && !seen.has(next)) {
          seen.add(next);
          pool.push(next);
        }
      }
    }
    count++;
    const [xs, zs] = [0, 1].map((axis) => pool.map((i) => place(i)[axis]));
    const wide = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) + TEXEL;
    assert.ok(wide < 6, `${wide.toFixed(1)} m wide at ${place(start).map((v) => v.toFixed(0))}`);
  }
  assert.ok(count > 25, `only ${count} pools`);
  for (const { x, z } of pools) {
    const around = Array.from({ length: 16 }, (_, i) => world.groundY(x + Math.cos(i * 0.3927) * 5, z + Math.sin(i * 0.3927) * 5));
    assert.ok(around.reduce((a, b) => a + b) / 16 > world.groundY(x, z) + 0.04, `no hollow at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
});

test('the start stays dry', () => {
  const { start } = data.world;
  for (const i of wet) {
    const [x, z] = place(i);
    assert.ok(Math.hypot(x - start.x, z - start.z) > 7, `water at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
});
