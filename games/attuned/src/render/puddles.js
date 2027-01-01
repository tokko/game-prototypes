// Where water stands on the moor: small pools in its level hollows, each as wide as the ground allows.
// No Three.js here, so that a test can ask the same function as the picture.
import { WORLD } from '../core/constants.js';
import { clamp, smoothstep } from '../core/math.js';
import { makeRng } from '../core/rng.js';
import { noise, REGION_IDS, regionWeights, shoreDistance } from '../world/height.js';

const CELL = 9;                  // metres: at most one pool in each
const TRIES = 14;
const LEVEL = Math.cos((2.2 * Math.PI) / 180);
const STEEP = Math.cos((3 * Math.PI) / 180);
const AROUND = 5;                // the ground this far away has to lie higher ...
const HOLLOW = 0.06;             // ... by this much on average
const DEEP = 0.09;               // of the water in the middle
const DRY = 4;                   // metres round a place that somebody has levelled
const MOOR = REGION_IDS.indexOf('lingmoor');

function hollow(world, x, z, h) {
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += world.groundY(x + Math.cos(i * 0.785) * AROUND, z + Math.sin(i * 0.785) * AROUND);
  return sum / 8 - h;
}

/** The pools as { x, z, r, level }: `level` is the height of the water, `r` as far as it may reach. */
export function placePools(world) {
  const rng = makeRng(505);
  const weights = new Float64Array(REGION_IDS.length);
  const n = { x: 0, y: 1, z: 0 };
  const pools = [];
  const levelled = world.layouts.flatMap((l) => l.flatten);
  for (let gz = -WORLD.half; gz < WORLD.half; gz += CELL) {
    for (let gx = -WORLD.half; gx < WORLD.half; gx += CELL) {
      let best = null;
      for (let i = 0; i < TRIES; i++) {
        const x = gx + rng.next() * CELL;
        const z = gz + rng.next() * CELL;
        if (regionWeights(x, z, weights)[MOOR] < 0.6 || shoreDistance(x, z) < 10) continue;
        if (world.normal(x, z, n).y < LEVEL) continue;
        const h = world.groundY(x, z);
        if (best && h > best.h || hollow(world, x, z, h) < HOLLOW) continue;
        best = { x, z, h };
      }
      const r = rng.range(1.3, 2.6);
      const near = (p, gap) => Math.hypot(p.x - best.x, p.z - best.z) < p.r + r + gap;
      if (!best || pools.some((p) => near(p, 1)) || levelled.some((p) => near(p, DRY))) continue;
      pools.push({ x: best.x, z: best.z, r, level: best.h + DEEP });
    }
  }
  return pools;
}

/** How deep in the water each point of a map of width x width over the whole valley lies, 0 to 1. */
export function fillPools(world, pools, width) {
  const out = new Float32Array(width * width);
  const metre = width / (WORLD.half * 2);
  const n = { x: 0, y: 1, z: 0 };
  for (const { x, z, r, level } of pools) {
    const cx = (x + WORLD.half) * metre;
    const cz = (z + WORLD.half) * metre;
    const reach = r * metre + 1;
    for (let iz = Math.max(0, Math.floor(cz - reach)); iz <= Math.min(width - 1, cz + reach); iz++) {
      for (let ix = Math.max(0, Math.floor(cx - reach)); ix <= Math.min(width - 1, cx + reach); ix++) {
        const px = (ix + 0.5) / metre - WORLD.half;
        const pz = (iz + 0.5) / metre - WORLD.half;
        const d = Math.hypot(px - x, pz - z) / r + (noise(px / 1.7, pz / 1.7, 107) - 0.5) * 0.5;
        const deep = clamp((level - world.groundY(px, pz)) / DEEP, 0, 1);
        const flat = smoothstep(STEEP, LEVEL, world.normal(px, pz, n).y);
        out[iz * width + ix] = Math.max(out[iz * width + ix], deep * flat * (1 - smoothstep(0.6, 1, d)));
      }
    }
  }
  return out;
}
