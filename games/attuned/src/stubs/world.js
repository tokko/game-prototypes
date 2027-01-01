// Stand-in for src/world: flat ground with one box, one circle and one pool of water,
// near the Wether Gate. Same interface as ARCHITECTURE.md 4.3.
import { WORLD } from '../core/constants.js';
import { clamp, smoothstep } from '../core/math.js';
import { world as worldData } from '../data/world.js';

const SIZE = 513;
const CELL = (WORLD.half * 2) / (SIZE - 1);
const POOL = { x: -60, z: 104, r: 5, depth: 0.8 };

export const LAYOUTS = [{
  id: 'stub',
  flatten: [],
  colliders: [
    { type: 'box', x: -99, z: 104, hx: 1.5, hz: 1, yaw: 0.5, h: 2.2 },
    { type: 'circle', x: -62, z: 92, r: 1.5, h: 3 },
  ],
  landmarks: {},
}];

function groundY(x, z) {
  const d = Math.hypot(x - POOL.x, z - POOL.z);
  return d < POOL.r ? -POOL.depth * (1 - smoothstep(POOL.r * 0.5, POOL.r, d)) : 0;
}

/** Nearest point of a collider's outline and whether (x, z) is inside it. */
function nearestOn(c, x, z) {
  if (c.type === 'circle') {
    const d = Math.hypot(x - c.x, z - c.z) || 1e-6;
    return { x: c.x + ((x - c.x) / d) * c.r, z: c.z + ((z - c.z) / d) * c.r, inside: d < c.r };
  }
  if (c.type === 'segment') {
    const dx = c.bx - c.ax;
    const dz = c.bz - c.az;
    const t = clamp(((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const px = c.ax + dx * t;
    const pz = c.az + dz * t;
    const d = Math.hypot(x - px, z - pz) || 1e-6;
    return { x: px + ((x - px) / d) * c.r, z: pz + ((z - pz) / d) * c.r, inside: d < c.r };
  }
  const sin = Math.sin(c.yaw);
  const cos = Math.cos(c.yaw);
  const lx = (x - c.x) * cos - (z - c.z) * sin;
  const lz = (x - c.x) * sin + (z - c.z) * cos;
  const inside = Math.abs(lx) < c.hx && Math.abs(lz) < c.hz;
  let px = clamp(lx, -c.hx, c.hx);
  let pz = clamp(lz, -c.hz, c.hz);
  if (inside) {
    if (c.hx - Math.abs(lx) < c.hz - Math.abs(lz)) px = Math.sign(lx || 1) * c.hx;
    else pz = Math.sign(lz || 1) * c.hz;
  }
  return { x: c.x + px * cos + pz * sin, z: c.z - px * sin + pz * cos, inside };
}

export function createWorldQuery(layouts = LAYOUTS) {
  const colliders = new Map();
  layouts.flatMap((l) => l.colliders).forEach((c, i) => colliders.set(i + 1, c));
  let nextDynamic = 1000;
  const heights = new Float32Array(SIZE * SIZE);
  for (let iz = 0; iz < SIZE; iz++) {
    for (let ix = 0; ix < SIZE; ix++) heights[iz * SIZE + ix] = groundY(-WORLD.half + ix * CELL, -WORLD.half + iz * CELL);
  }

  function regionAt(x, z) {
    let best = 'lingmoor';
    let bestDistance = Infinity;
    for (const region of Object.values(worldData.regions)) {
      const b = region.bounds;
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
      const d = Math.hypot(x - (b.minX + b.maxX) / 2, z - (b.minZ + b.maxZ) / 2);
      if (d < bestDistance) {
        best = region.id;
        bestDistance = d;
      }
    }
    return best;
  }

  const waterDepth = (x, z) => Math.max(0, WORLD.lakeY - groundY(x, z));

  const world = {
    heights,
    size: SIZE,
    cell: CELL,
    groundY,
    normal(x, z, out = { x: 0, y: 1, z: 0 }) {
      const dx = groundY(x + 0.5, z) - groundY(x - 0.5, z);
      const dz = groundY(x, z + 0.5) - groundY(x, z - 0.5);
      const len = Math.hypot(dx, 1, dz);
      out.x = -dx / len;
      out.y = 1 / len;
      out.z = -dz / len;
      return out;
    },
    waterDepth,
    regionAt,
    regionBlend(x, z, out = {}) {
      for (const id of Object.keys(out)) out[id] = 0;
      out[regionAt(x, z)] = 1;
      return out;
    },
    walkable(x, z, kind) {
      if (Math.abs(x) > WORLD.half || Math.abs(z) > WORLD.half) return false;
      return kind === 'naga' || waterDepth(x, z) <= 0.5;
    },
    nearestShore(x, z, out = { x: 0, z: 0 }) {
      const d = Math.hypot(x - POOL.x, z - POOL.z) || 1e-6;
      out.x = POOL.x + ((x - POOL.x) / d) * POOL.r;
      out.z = POOL.z + ((z - POOL.z) / d) * POOL.r;
      return out;
    },
    resolveCircle(x, z, r, y, out = { x: 0, z: 0 }) {
      out.x = clamp(x, -WORLD.half + r, WORLD.half - r);
      out.z = clamp(z, -WORLD.half + r, WORLD.half - r);
      for (const c of colliders.values()) {
        if (y > groundY(out.x, out.z) + c.h) continue;
        const near = nearestOn(c, out.x, out.z);
        const dx = out.x - near.x;
        const dz = out.z - near.z;
        const d = Math.hypot(dx, dz);
        if (!near.inside && d >= r) continue;
        const sign = near.inside ? -1 : 1;
        const len = d || 1e-6;
        out.x = near.x + ((dx * sign) / len) * r;
        out.z = near.z + ((dz * sign) / len) * r;
      }
      return out;
    },
    segmentHit(ax, ay, az, bx, by, bz, r, out = { t: 0, colliderId: 0 }) {
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.25));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = ax + (bx - ax) * t;
        const y = ay + (by - ay) * t;
        const z = az + (bz - az) * t;
        if (y - r < groundY(x, z) - 0.05) return Object.assign(out, { t, colliderId: 0 });
        for (const [id, c] of colliders) {
          if (y > groundY(x, z) + c.h) continue;
          const near = nearestOn(c, x, z);
          if (near.inside || Math.hypot(x - near.x, z - near.z) < r) return Object.assign(out, { t, colliderId: id });
        }
      }
      return null;
    },
    rayGround(ox, oy, oz, dx, dy, dz, max = 200, out = { x: 0, y: 0, z: 0 }) {
      let near = 0;
      for (let far = 0.5; far <= max; far += 0.5) {
        if (oy + dy * far <= groundY(ox + dx * far, oz + dz * far)) {
          let hi = far;
          for (let i = 0; i < 6; i++) {
            const mid = (near + hi) / 2;
            if (oy + dy * mid <= groundY(ox + dx * mid, oz + dz * mid)) hi = mid;
            else near = mid;
          }
          return Object.assign(out, { x: ox + dx * hi, y: groundY(ox + dx * hi, oz + dz * hi), z: oz + dz * hi });
        }
        near = far;
      }
      return null;
    },
    addDynamic(collider) {
      colliders.set(nextDynamic, collider);
      return nextDynamic++;
    },
    removeDynamic(id) {
      colliders.delete(id);
    },
    colliders: () => [...colliders.values()],
    water: () => [POOL],
    landmarks: Object.fromEntries(Object.entries(worldData.landmarks)
      .map(([id, p]) => [id, { x: p.x, y: groundY(p.x, p.z), z: p.z, yaw: p.yaw ?? 0 }])),
  };
  return world;
}
