// Where the birches of Silverholt stand. The trunks are solids, they cast the long baked shadows, and
// render/scatter.js draws them, so all three use this one list.
import { makeRng } from '../../core/rng.js';
import { clamp, dist2, smoothstep } from '../../core/math.js';
import { world as DATA } from '../../data/world.js';
import { noise, pathPoints, regionWeights, REGION_IDS, shoreDistance } from '../height.js';

const COUNT = 700;
const HOME = REGION_IDS.indexOf('silverholt');
const { bounds } = DATA.regions.silverholt;

// Open ground: [x, z, radius].
const CLEARINGS = [
  [DATA.landmarks.mother_birch.x, DATA.landmarks.mother_birch.z, 15],
  [-120, -36, 13],
  ...DATA.waystones.map((w) => [w.x, w.z, 6]),
  ...DATA.anchors.map((a) => [a.x, a.z, 11]),
];

function plant() {
  const rng = makeRng(700);
  const weights = new Float64Array(REGION_IDS.length);
  const trail = DATA.paths.flatMap((p) => pathPoints(p, 3));
  const trees = [];
  for (let tries = 0; trees.length < COUNT && tries < 60000; tries++) {
    const x = rng.range(bounds.minX - 6, bounds.maxX + 14);
    const z = rng.range(bounds.minZ - 6, bounds.maxZ + 14);
    const keep = rng.next();
    if (Math.abs(x) > 244 || shoreDistance(x, z) < 7) continue;
    const share = smoothstep(0.35, 0.75, regionWeights(x, z, weights)[HOME]);
    // Groves and gaps, a little thinner towards the borders.
    if (keep > share * (0.25 + 1.1 * noise(x / 26, z / 26, 90))) continue;
    if (CLEARINGS.some(([cx, cz, r]) => dist2(x, z, cx, cz) < r * r)) continue;
    if (trail.some((p) => dist2(x, z, p.x, p.z) < 7)) continue;
    const gap = 3.6 + 1.6 * rng.next();
    if (trees.some((t) => dist2(x, z, t.x, t.z) < gap * gap)) continue;
    const h = clamp(15 + 3 * (rng.next() + rng.next() - 1), 12, 18);
    trees.push({ x, z, h, r: 0.11 + h * 0.008, yaw: rng.next() * Math.PI * 2, lean: rng.range(-0.05, 0.05), tint: rng.next() });
  }
  return trees;
}

export const BIRCHES = Object.freeze(plant());
