// The ground of the valley: always the same, walkable where the plan says so, and drawn with the
// triangles that the simulation asks about.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WORLD } from '../../src/core/constants.js';
import { makeRng } from '../../src/core/rng.js';
import { data } from '../../src/data/index.js';
import { buildPatch, CHUNK, CHUNK_CELLS, CHUNKS, PATCHES, patchAt } from '../../src/render/patch.js';
import { renderTier } from '../../src/render/tiers.js';
import { buildHeights, CELL, pathPoints, SIZE } from '../../src/world/height.js';
import { LAYOUTS } from '../../src/world/layout/index.js';
import { createWorldQuery } from '../../src/world/query.js';

const world = createWorldQuery(LAYOUTS);

test('the same layouts give the same ground', () => {
  assert.deepEqual(buildHeights(LAYOUTS), world.heights);
  assert.equal(world.heights.length, SIZE * SIZE);
  assert.ok(world.heights.every(Number.isFinite));
});

/** Height of the drawn mesh under a point: a search through the triangles of one patch. */
function drawnHeight(patch, x, z) {
  const gx = (x + WORLD.half) / CELL;
  const gz = (z + WORLD.half) / CELL;
  const cx = Math.min(CHUNKS - 1, Math.floor(gx / CHUNK_CELLS)) * CHUNK_CELLS;
  const cz = Math.min(CHUNKS - 1, Math.floor(gz / CHUNK_CELLS)) * CHUNK_CELLS;
  const corner = (i) => {
    const px = patch.vertices[i * 3] + cx;
    const pz = patch.vertices[i * 3 + 2] + cz;
    return [px, pz, world.heights[pz * SIZE + px]];
  };
  for (let i = 0; i < patch.surface; i += 3) {
    const [a, b, c] = [patch.index[i], patch.index[i + 1], patch.index[i + 2]].map(corner);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    const v = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gz - a[1])) / area;
    const w = ((b[0] - a[0]) * (gz - a[1]) - (gx - a[0]) * (b[1] - a[1])) / area;
    if (v >= -1e-9 && w >= -1e-9 && v + w <= 1 + 1e-9) return a[2] + (b[2] - a[2]) * v + (c[2] - a[2]) * w;
  }
  return NaN;
}

test('groundY is the drawn terrain', () => {
  const patch = buildPatch(1);
  const rng = makeRng(4);
  for (let i = 0; i < 1000; i++) {
    const x = rng.range(-249, 249);
    const z = rng.range(-249, 249);
    const off = Math.abs(drawnHeight(patch, x, z) - world.groundY(x, z));
    assert.ok(off < 0.001, `${off.toFixed(4)} m apart at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
});

/** From an eye to the box of the chunk that a point lies in, as render/terrain.js measures it. */
function chunkDistance(eye, x, z) {
  const cx = Math.floor((x + WORLD.half) / CHUNK);
  const cz = Math.floor((z + WORLD.half) / CHUNK);
  const at = (axis, c) => Math.max(c * CHUNK - WORLD.half - axis, axis - (c + 1) * CHUNK + WORLD.half, 0);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i <= CHUNK_CELLS; i++) {
    for (let k = 0; k <= CHUNK_CELLS; k++) {
      const h = world.heights[(cz * CHUNK_CELLS + i) * SIZE + cx * CHUNK_CELLS + k];
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
  }
  return Math.hypot(at(eye.x, cx), Math.max(lo - eye.y, eye.y - hi, 0), at(eye.z, cz));
}

test('every tier draws the ground exactly where the camera looks at somebody', () => {
  const { roam, fight, ritual } = data.tuning.camera;
  const patches = PATCHES.map(([step, hem]) => buildPatch(step, hem));
  const rng = makeRng(5);
  for (const tier of ['high', 'medium', 'low']) {
    const { terrain } = renderTier(tier);
    for (let i = 0; i < 1000; i++) {
      const x = rng.range(-240, 240);
      const z = rng.range(-240, 240);
      const y = world.groundY(x, z);
      const { distance, pitchDeg } = rng.pick([roam, fight, ritual]);
      const pitch = (pitchDeg * Math.PI) / 180;
      const yaw = rng.range(0, Math.PI * 2);
      const eye = { x: x - Math.sin(yaw) * Math.cos(pitch) * distance, z: z - Math.cos(yaw) * Math.cos(pitch) * distance };
      eye.y = Math.max(y + 1.5 - Math.sin(pitch) * distance, world.groundY(eye.x, eye.z) + 1.2);
      const patch = patches[patchAt(chunkDistance(eye, x, z), terrain)];
      const off = Math.abs(drawnHeight(patch, x, z) - y);
      assert.ok(off < 0.03, `${tier}: ${(off * 100).toFixed(1)} cm apart at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});

test('nothing blocks the start, the waystones or the paths', () => {
  const free = (x, z) => {
    const out = world.resolveCircle(x, z, 0.5, world.groundY(x, z));
    return Math.hypot(out.x - x, out.z - z);
  };
  assert.equal(free(data.world.start.x, data.world.start.z), 0);
  for (const path of data.world.paths) {
    for (const p of pathPoints(path)) {
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > WORLD.half - data.tuning.move.edgeSoft) continue;
      assert.ok(free(p.x, p.z) < 0.6, `the path is blocked at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
  }
});

test('the paths can be walked', () => {
  for (const [i, path] of data.world.paths.entries()) {
    const points = pathPoints(path, 1);
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1];
      const b = points[k];
      const rise = Math.abs(world.groundY(a.x, a.z) - world.groundY(b.x, b.z)) / Math.hypot(a.x - b.x, a.z - b.z);
      const slope = (Math.atan(rise) * 180) / Math.PI;
      assert.ok(slope < data.tuning.move.maxSlopeDeg - 5, `path ${i}: ${slope.toFixed(0)} degrees at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`);
      assert.ok(world.waterDepth(b.x, b.z) < 0.6, `path ${i} is under water at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`);
    }
  }
});

test('the regions lie where the plan has them', () => {
  for (const [id, region] of Object.entries(data.world.regions)) {
    const { minX, maxX, minZ, maxZ } = region.bounds;
    assert.equal(world.regionAt((minX + maxX) / 2, (minZ + maxZ) / 2), id);
  }
  const { lake } = data.world;
  assert.ok(world.waterDepth(lake.x, lake.z) > 1.5, 'the lake is deep in the middle');
  assert.equal(world.waterDepth(data.world.start.x, data.world.start.z), 0);
});
