// The ground of Carrow Vale: one pure function of (x, z), sampled once into a grid that everybody
// shares (terrain, simulation, decals, grass). No Three.js.
//
// VISUAL.md 3.1 gives heights for each region. Above 15 m they are halved here, and the peaks above
// 75 m pressed further: at full height the west face of Hark Ridge would be a 45 degree wall (80 m up
// in 80 m) and the two Teeth would stand above the top of the Roam frame, where target 01 wants them
// inside it.
import { WORLD } from '../core/constants.js';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { world as DATA } from '../data/world.js';

export const SIZE = 513;
export const CELL = (WORLD.half * 2) / (SIZE - 1);

const scaled = (h) => (h > 75 ? 45 + (h - 75) * 0.24 : h > 15 ? 15 + (h - 15) / 2 : h);
const LAKE = DATA.lake;
const REGIONS = Object.values(DATA.regions);
export const REGION_IDS = Object.freeze(REGIONS.map((r) => r.id));

function lattice(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1]; one cell is one unit. */
export function noise(x, z, seed = 0) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  return lerp(
    lerp(lattice(ix, iz, seed), lattice(ix + 1, iz, seed), u),
    lerp(lattice(ix, iz + 1, seed), lattice(ix + 1, iz + 1, seed), u),
    v,
  );
}

/** Distance to the shore of the lake, positive on land. The abbey's spit reaches in from the north-east. */
export function shoreDistance(x, z) {
  const dx = x - LAKE.x;
  const dz = z - LAKE.z;
  const k0 = Math.hypot(dx / LAKE.rx, dz / LAKE.rz);
  const k1 = Math.hypot(dx / (LAKE.rx * LAKE.rx), dz / (LAKE.rz * LAKE.rz));
  const lake = (k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -LAKE.rz) + (noise(x / 26, z / 26, 5) - 0.5) * 12;
  const t = clamp(((x - 44) * 46 + (z + 36) * -40) / (46 * 46 + 40 * 40), 0, 1);
  const spit = 15 - Math.hypot(x - (44 + 46 * t), z - (-36 - 40 * t)) + (noise(x / 11, z / 11, 6) - 0.5) * 5;
  return Math.max(lake, Math.min(spit, 15));
}

/** Weights of the seven regions at a point, blended over `DATA.blend` metres; they add up to 1. */
export function regionWeights(x, z, out) {
  // The borders of the plan are straight; in the world they wander.
  const px = x + (noise(x / 48, z / 48, 7) - 0.5) * 44;
  const pz = z + (noise(x / 48, z / 48, 8) - 0.5) * 44;
  let nearest = Infinity;
  for (let i = 0; i < REGIONS.length; i++) {
    const b = REGIONS[i].bounds;
    const qx = Math.max(b.minX - px, px - b.maxX);
    const qz = Math.max(b.minZ - pz, pz - b.maxZ);
    const d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
    out[i] = d;
    if (d < nearest) nearest = d;
  }
  let sum = 0;
  for (let i = 0; i < REGIONS.length; i++) {
    const w = Math.max(0, 1 - (out[i] - nearest) / DATA.blend);
    out[i] = w * w * (3 - 2 * w);
    sum += out[i];
  }
  for (let i = 0; i < REGIONS.length; i++) out[i] /= sum;
  return out;
}

const wave = (x, z, bearing, length, seed) => {
  const along = x * Math.sin(bearing) - z * Math.cos(bearing);
  return Math.sin(((along + (noise(x / 70, z / 70, seed) - 0.5) * 40) / length) * Math.PI * 2);
};

/** Crests (1) and hollows (-1) of the moor; heather, boulders and puddles follow it. */
export const moorSwell = (x, z) => wave(x - 9, z, 0.82, DATA.regions.lingmoor.height.swell, 11);

// Height of each region alone, d metres from the shore.
const GROUND = {
  lingmoor(x, z, d, r) {
    const rise = lerp(3, scaled(r.max), Math.pow(clamp(d / 215, 0, 1), 1.55));
    const swell = moorSwell(x, z) * (r.amp / 2) * smoothstep(18, 70, d);
    const knoll = 3.6 * Math.exp(-((x + 80) ** 2 + (z - 98) ** 2) / 700);   // under the Wether Gate
    return rise + swell + knoll;
  },
  silverholt(x, z, d, r) {
    return lerp(2.5, scaled(r.max), smoothstep(0, 190, d)) + (noise(x / 45, z / 45, 21) - 0.5) * 2 * r.amp;
  },
  vespermere(x, z, d) {
    return 0.6 + clamp(d, 0, 90) * 0.07 + (noise(x / 24, z / 24, 31) - 0.5) * 0.9;
  },
  harkridge(x, z, d) {
    const crestX = 160 + ((130 - z) / 260) * 20 + (noise(z / 34, 9, 42) - 0.5) * 16;
    const crest = lerp(31, 40, Math.exp(-((z / 65) ** 2))) + (noise(z / 21, 3, 41) - 0.5) * 7;
    const u = crestX - x;
    if (u < 0) return crest * (1 - 0.82 * smoothstep(14, 46, -u)) + 1;
    const spur = (noise(z / 24, x / 60, 43) - 0.5) * 22;
    return crest * (1 - smoothstep(-0.25, 1.05, (u + spur) / 80) * clamp((u - 7) / 30, 0, 1)) + 1;
  },
  sear(x, z, d, r) {
    return lerp(3, scaled(r.max) - 4, smoothstep(6, 130, d)) + wave(x, z, 0.4, r.swell, 51) * r.amp * 0.7 * smoothstep(20, 80, d);
  },
  pass(x, z, d, r) {
    const up = clamp((-66 - z) / 170, 0, 1);
    const side = Math.abs(x - 14) / 90;
    return lerp(1.5, scaled(r.max), up * up * (1.6 - 0.6 * up)) + side * side * 13 * smoothstep(-90, -170, z)
      + (noise(x / 30, z / 30, 61) - 0.5) * 7 * up;
  },
  marrowhold() {
    return scaled(125);
  },
};

/** The two Teeth: sharp ridged peaks that grow out of whatever is below them. */
function mountains(x, z, h) {
  for (const m of DATA.mountains) {
    const dx = x - m.x;
    const dz = z - m.z;
    const angle = Math.atan2(dz, dx);
    const ridge = Math.abs(((angle / Math.PI) * 2.5 + m.x * 0.01 + 10) % 1 - 0.5) * 2;
    const spur = Math.abs(((angle / Math.PI) * 6 + 7.3) % 1 - 0.5) * 2;
    const reach = m.r * (1.12 + 0.34 * ridge + 0.1 * spur);
    const d = Math.hypot(dx, dz) + (noise(x / 14, z / 14, 71) - 0.5) * 9;
    if (d >= reach) continue;
    const t = 1 - clamp(d, 0, reach) / reach;
    const top = scaled(m.height);
    const climb = Math.pow(t, 1.9) * smoothstep(0, 0.3, t);
    h = Math.max(h, lerp(h, top, climb) + (noise(x / 9, z / 9, 72) - 0.5) * 5 * t);
  }
  return h;
}

function baseHeight(x, z, weights) {
  const d = shoreDistance(x, z);
  if (d <= 0) {
    const out = -d;
    return out < LAKE.shallows ? (-0.5 * out) / LAKE.shallows
      : -0.5 - 7.5 * smoothstep(LAKE.shallows, LAKE.shallows + 34, out);
  }
  regionWeights(x, z, weights);
  let h = 0;
  for (let i = 0; i < REGIONS.length; i++) {
    if (weights[i] > 0) h += weights[i] * GROUND[REGIONS[i].id](x, z, d, REGIONS[i].height);
  }
  h = mountains(x, z, h);
  // Low country between the regions still closes the bowl.
  h += smoothstep(-130, -240, z) * smoothstep(90, 150, Math.abs(x - 15)) * (6 + 16 * noise(x / 40, z / 40, 81));
  const rough = clamp(d / 40, 0, 1);
  h += rough * ((noise(x / 38, z / 38, 1) - 0.5) * 2.6 + (noise(x / 15, z / 15, 2) - 0.5) * 0.9 + (noise(x / 6, z / 6, 3) - 0.5) * 0.24);
  return lerp(0.03 * d, Math.max(h, 0.35), smoothstep(3, 26, d));
}

const index = (ix, iz) => iz * SIZE + ix;
const toGrid = (v) => (v + WORLD.half) / CELL;

/** Bilinear read while the grid is still being shaped. */
function read(grid, x, z) {
  const gx = clamp(toGrid(x), 0, SIZE - 1.001);
  const gz = clamp(toGrid(z), 0, SIZE - 1.001);
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const at = index(ix, iz);
  return lerp(lerp(grid[at], grid[at + 1], gx - ix), lerp(grid[at + SIZE], grid[at + SIZE + 1], gx - ix), gz - iz);
}

function eachCell(minX, maxX, minZ, maxZ, visit) {
  const x0 = Math.max(0, Math.ceil(toGrid(minX)));
  const x1 = Math.min(SIZE - 1, Math.floor(toGrid(maxX)));
  const z0 = Math.max(0, Math.ceil(toGrid(minZ)));
  const z1 = Math.min(SIZE - 1, Math.floor(toGrid(maxZ)));
  for (let iz = z0; iz <= z1; iz++) {
    for (let ix = x0; ix <= x1; ix++) visit(index(ix, iz), ix * CELL - WORLD.half, iz * CELL - WORLD.half);
  }
}

/** Level ground under camps, circles and buildings; it runs out over 60 % more than its radius. */
function flatten(grid, { x, z, r, y = read(grid, x, z) }) {
  const reach = r * 1.6 + 2;
  eachCell(x - reach, x + reach, z - reach, z + reach, (at, px, pz) => {
    const d = Math.hypot(px - x, pz - z);
    grid[at] = lerp(y, grid[at], smoothstep(r, reach, d));
  });
}

/** Points along a path of the plan, its corners rounded. */
export function pathPoints(path, step = 2) {
  const points = [];
  for (let i = 0; i + 3 < path.length; i += 2) {
    const [ax, az, bx, bz] = path.slice(i, i + 4);
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step));
    for (let k = i ? 1 : 0; k <= n; k++) points.push({ x: lerp(ax, bx, k / n), z: lerp(az, bz, k / n) });
  }
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 1; i + 1 < points.length; i++) {
      points[i].x = (points[i - 1].x + points[i].x * 2 + points[i + 1].x) / 4;
      points[i].z = (points[i - 1].z + points[i].z * 2 + points[i + 1].z) / 4;
    }
  }
  return points;
}

const STEEPEST = Math.tan((27 * Math.PI) / 180);

function layPath(grid, path) {
  const points = pathPoints(path);
  const raw = points.map((p) => read(grid, p.x, p.z));
  // Two curves that never climb faster than STEEPEST, one under and one over the ground; the path
  // takes the middle. Under water the bed is raised, so that the causeway can be waded.
  const low = raw.map((h) => Math.max(h, -0.22));
  const high = low.slice();
  const limit = (i, from) => {
    const climb = STEEPEST * Math.hypot(points[i].x - points[from].x, points[i].z - points[from].z);
    low[i] = Math.min(low[i], low[from] + climb);
    high[i] = Math.max(high[i], high[from] - climb);
  };
  for (let i = 1; i < raw.length; i++) limit(i, i - 1);
  for (let i = raw.length - 2; i >= 0; i--) limit(i, i + 1);
  const level = low.map((h, i) => (h + high[i]) / 2 - (raw[i] > 0.6 ? 0.1 : 0));
  const nearest = new Map();
  const reach = 18;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    eachCell(Math.min(a.x, b.x) - reach, Math.max(a.x, b.x) + reach, Math.min(a.z, b.z) - reach, Math.max(a.z, b.z) + reach, (at, px, pz) => {
      const t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      const d = Math.hypot(px - a.x - dx * t, pz - a.z - dz * t);
      const known = nearest.get(at);
      if (!known || d < known.d) nearest.set(at, { d, y: lerp(level[i], level[i + 1], t), wet: raw[i] < 0 });
    });
  }
  for (const [at, { d, y, wet }] of nearest) {
    // A deep cut or a high bank needs a longer slope beside it.
    const feather = wet ? 3 : clamp(5 + 1.3 * Math.abs(grid[at] - y), 5, reach);
    if (d < feather) grid[at] = lerp(y, grid[at], smoothstep(wet ? 1.2 : 1.5, feather, d));
  }
}

/** 513 x 513 heights, row by row from north (z = -250) to south. */
export function buildHeights(layouts = []) {
  const grid = new Float32Array(SIZE * SIZE);
  const weights = new Float64Array(REGIONS.length);
  for (let iz = 0; iz < SIZE; iz++) {
    for (let ix = 0; ix < SIZE; ix++) {
      grid[index(ix, iz)] = baseHeight(ix * CELL - WORLD.half, iz * CELL - WORLD.half, weights);
    }
  }
  for (const layout of layouts) for (const disc of layout.flatten) flatten(grid, disc);
  for (const path of DATA.paths) layPath(grid, path);
  return grid;
}
