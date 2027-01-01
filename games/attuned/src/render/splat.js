// What covers the ground: computed once from regions, slope, height and paths, 512 x 512 texels.
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/math.js';
import { WORLD } from '../core/constants.js';
import { moorSwell, noise, pathPoints, regionWeights, REGION_IDS, shoreDistance } from '../world/height.js';
import { fillPools, placePools } from './puddles.js';

export const SPLAT = 512;
const at = Object.fromEntries(REGION_IDS.map((id, i) => [id, i]));

function pathDistance(paths) {
  const out = new Float32Array(SPLAT * SPLAT).fill(99);
  const metre = SPLAT / (WORLD.half * 2);
  for (const path of paths) {
    for (const p of pathPoints(path, 0.8)) {
      const cx = (p.x + WORLD.half) * metre;
      const cz = (p.z + WORLD.half) * metre;
      for (let iz = Math.max(0, Math.floor(cz - 5)); iz <= Math.min(SPLAT - 1, cz + 5); iz++) {
        for (let ix = Math.max(0, Math.floor(cx - 5)); ix <= Math.min(SPLAT - 1, cx + 5); ix++) {
          const d = Math.hypot(ix + 0.5 - cx, iz + 0.5 - cz) / metre;
          if (d < out[iz * SPLAT + ix]) out[iz * SPLAT + ix] = d;
        }
      }
    }
  }
  return out;
}

function texture(bytes) {
  const t = new THREE.DataTexture(bytes, SPLAT, SPLAT, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * surface: normal x, normal z, path, growth (how thick grass stands)
 * splatA:  heather, leaf litter, shore, scree     (what is left over is heath)
 * splatB:  ash, snow, rock, peat                (peat up to 0.5; above that water stands in it)
 */
export function buildSplat({ world, data }) {
  const surface = new Uint8Array(SPLAT * SPLAT * 4);
  const splatA = new Uint8Array(SPLAT * SPLAT * 4);
  const splatB = new Uint8Array(SPLAT * SPLAT * 4);
  const path = pathDistance(data.world.paths);
  const pools = fillPools(world, placePools(world), SPLAT);
  const weights = new Float64Array(REGION_IDS.length);
  const n = { x: 0, y: 1, z: 0 };
  const masks = world.layouts?.filter((l) => l.scatterMask) ?? [];
  const byte = (v) => Math.round(clamp(v, 0, 1) * 255);
  for (let iz = 0; iz < SPLAT; iz++) {
    for (let ix = 0; ix < SPLAT; ix++) {
      const x = ((ix + 0.5) / SPLAT - 0.5) * WORLD.half * 2;
      const z = ((iz + 0.5) / SPLAT - 0.5) * WORLD.half * 2;
      const i = iz * SPLAT + ix;
      world.normal(x, z, n);
      regionWeights(x, z, weights);
      const h = world.groundY(x, z);
      const shore = shoreDistance(x, z);
      const patchy = noise(x / 17, z / 17, 101);
      const fine = noise(x / 5, z / 5, 102);
      // The snow line runs lower inside the pass. Streaks follow the fall of the slopes seen from the south.
      const line = 57 - 17 * (weights[at.pass] + weights[at.marrowhold]);
      const cold = smoothstep(line, line + 7, h + (noise(x / 6, z / 24, 106) - 0.5) * 20 + (patchy - 0.5) * 8);
      const steep = 1 - smoothstep(0.74, 0.86, n.y + (fine - 0.5) * 0.06);
      const moor = weights[at.lingmoor];

      const litter = weights[at.silverholt] * smoothstep(0.2, 0.5, patchy + 0.12);
      const wet = Math.max(1 - smoothstep(1, 9 + 8 * patchy, shore), 0);
      const scree = weights[at.harkridge] * 0.95 + (weights[at.pass] + weights[at.marrowhold]) * (1 - cold) * 0.8
        + weights[at.vespermere] * 0.35 * (1 - wet);
      const ash = weights[at.sear] * smoothstep(0.25, 0.6, patchy + 0.25 * weights[at.sear]);
      const snow = cold * smoothstep(0.55, 0.72, n.y + (fine - 0.5) * 0.12);
      const rock = Math.max(steep * (1 - snow * 0.7), weights[at.harkridge] * smoothstep(0.7, 0.8, fine) * 0.8 * (1 - cold));

      // Long drifts that follow the crests, thinning out into single cushions.
      const swell = moorSwell(x, z);
      const u = x * 0.68 + z * 0.73;
      const v = x * -0.73 + z * 0.68;
      const drift = noise(u / 19, v / 7, 103) * 0.62 + noise(x / 4, z / 4, 104) * 0.38;
      const heather = moor * smoothstep(0.57, 0.67, drift + swell * 0.08) * (1 - wet);
      const worn = 1 - smoothstep(0.7, 2.1, path[i] + (fine - 0.5) * 1.6);
      const pool = pools[i] * (1 - worn);
      const peat = Math.max(moor * smoothstep(0.45, 0.8, -swell) * smoothstep(0.55, 0.68, noise(x / 11, z / 11, 105)), smoothstep(0, 0.3, pool));

      let growth = moor + weights[at.silverholt] * 0.45 + weights[at.vespermere] * 0.8 + weights[at.harkridge] * 0.4
        + weights[at.sear] * 0.06 + weights[at.pass] * 0.4;
      growth *= (1 - cold) * (1 - steep) * (1 - worn) * smoothstep(1.5, 7, shore) * (1 - 0.85 * peat) * (1 - smoothstep(0.15, 0.4, pool));
      for (const layout of masks) growth *= layout.scatterMask(x, z);

      const a = i * 4;
      surface[a] = byte(n.x * 0.5 + 0.5);
      surface[a + 1] = byte(n.z * 0.5 + 0.5);
      surface[a + 2] = byte(shore > 0 ? worn : 0);
      surface[a + 3] = byte(growth);
      splatA[a] = byte(heather * (1 - worn) * Math.min(1, growth * 1.5));
      splatA[a + 1] = byte(litter * (1 - cold));
      splatA[a + 2] = byte(shore <= 0 ? 1 : wet);
      splatA[a + 3] = byte(scree);
      splatB[a] = byte(ash);
      splatB[a + 1] = byte(snow);
      splatB[a + 2] = byte(rock);
      splatB[a + 3] = byte((peat + pool) / 2);
    }
  }
  return { surface: texture(surface), splatA: texture(splatA), splatB: texture(splatB), surfaceData: surface, splatAData: splatA };
}
