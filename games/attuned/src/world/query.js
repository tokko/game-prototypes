// Questions about the ground, the water and the solids of the valley. Everybody reads the same
// height grid with the same triangles that the terrain mesh draws. No Three.js.
import { WORLD } from '../core/constants.js';
import { clamp } from '../core/math.js';
import { data } from '../data/index.js';
import { CELL, REGION_IDS, SIZE, buildHeights, regionWeights } from './height.js';

const { half, lakeY } = WORLD;
const { move } = data.tuning;
const MIN_UP = Math.cos((move.maxSlopeDeg * Math.PI) / 180);
const BUCKET = 8;
const BUCKETS = Math.ceil((half * 2) / BUCKET);
const FIRST_DYNAMIC = 100000;

const grids = new WeakMap();   // the same layouts always give the same ground

const up = { x: 0, y: 1, z: 0 };

/** The border gives way over its last metres and then holds. `v` is x or z. */
function keepInside(v) {
  const over = Math.abs(v) - (half - move.edgeSoft);
  return over > 0 ? Math.sign(v) * Math.min(half - 0.5, Math.abs(v) - 0.14 * Math.min(over / move.edgeSoft, 1) ** 2) : v;
}

const bucketOf = (v) => clamp(Math.floor((v + half) / BUCKET), 0, BUCKETS - 1);

/** Half extents of a collider along x and z around its middle. */
function extent(c) {
  if (c.type === 'circle') return { x: c.x, z: c.z, ex: c.r, ez: c.r };
  if (c.type === 'segment') {
    return {
      x: (c.ax + c.bx) / 2, z: (c.az + c.bz) / 2,
      ex: Math.abs(c.bx - c.ax) / 2 + c.r, ez: Math.abs(c.bz - c.az) / 2 + c.r,
    };
  }
  const sin = Math.abs(Math.sin(c.yaw));
  const cos = Math.abs(Math.cos(c.yaw));
  return { x: c.x, z: c.z, ex: c.hx * cos + c.hz * sin, ez: c.hx * sin + c.hz * cos };
}

/** Nearest point on the outline of a collider, and whether (x, z) is inside. */
function nearestOn(c, x, z, out) {
  if (c.type === 'box') {
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    const lx = (x - c.x) * cos - (z - c.z) * sin;
    const lz = (x - c.x) * sin + (z - c.z) * cos;
    let px = clamp(lx, -c.hx, c.hx);
    let pz = clamp(lz, -c.hz, c.hz);
    out.inside = px === lx && pz === lz;
    if (out.inside) {
      if (c.hx - Math.abs(lx) < c.hz - Math.abs(lz)) px = lx < 0 ? -c.hx : c.hx;
      else pz = lz < 0 ? -c.hz : c.hz;
    }
    out.x = c.x + px * cos + pz * sin;
    out.z = c.z - px * sin + pz * cos;
    return out;
  }
  let { x: mx, z: mz } = c;
  if (c.type === 'segment') {
    const dx = c.bx - c.ax;
    const dz = c.bz - c.az;
    const t = clamp(((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    mx = c.ax + dx * t;
    mz = c.az + dz * t;
  }
  const d = Math.hypot(x - mx, z - mz);
  const nx = d > 1e-6 ? (x - mx) / d : 1;
  const nz = d > 1e-6 ? (z - mz) / d : 0;
  out.x = mx + nx * c.r;
  out.z = mz + nz * c.r;
  out.inside = d < c.r;
  return out;
}

/** Where the line a + t * d is within `r` of a disc: writes t0 and t1, or returns false. */
function crossDisc(ax, az, dx, dz, x, z, r, span) {
  const fx = ax - x;
  const fz = az - z;
  const a = dx * dx + dz * dz;
  const c = fx * fx + fz * fz - r * r;
  if (a < 1e-12) {
    if (c > 0) return false;
    span.t0 = 0;
    span.t1 = 1;
    return true;
  }
  const b = fx * dx + fz * dz;
  const root = b * b - a * c;
  if (root < 0) return false;
  const s = Math.sqrt(root);
  span.t0 = (-b - s) / a;
  span.t1 = (-b + s) / a;
  return span.t1 >= 0 && span.t0 <= 1;
}

/** The same for a turned rectangle. */
function crossBox(ax, az, dx, dz, x, z, yaw, hx, hz, span) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const ox = (ax - x) * cos - (az - z) * sin;
  const oz = (ax - x) * sin + (az - z) * cos;
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  let t0 = -Infinity;
  let t1 = Infinity;
  for (const [o, d, h] of [[ox, lx, hx], [oz, lz, hz]]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(o) > h) return false;
      continue;
    }
    const a = (-h - o) / d;
    const b = (h - o) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  span.t0 = t0;
  span.t1 = t1;
  return t0 <= t1 && t1 >= 0 && t0 <= 1;
}

function crossCollider(c, ax, az, dx, dz, r, span) {
  if (c.type === 'circle') return crossDisc(ax, az, dx, dz, c.x, c.z, c.r + r, span);
  if (c.type === 'box') return crossBox(ax, az, dx, dz, c.x, c.z, c.yaw, c.hx + r, c.hz + r, span);
  const length = Math.hypot(c.bx - c.ax, c.bz - c.az);
  const yaw = Math.atan2(c.bx - c.ax, c.bz - c.az);
  let t0 = Infinity;
  let t1 = -Infinity;
  const join = (hit) => {
    if (!hit) return;
    t0 = Math.min(t0, span.t0);
    t1 = Math.max(t1, span.t1);
  };
  join(crossBox(ax, az, dx, dz, (c.ax + c.bx) / 2, (c.az + c.bz) / 2, yaw, c.r + r, length / 2, span));
  join(crossDisc(ax, az, dx, dz, c.ax, c.az, c.r + r, span));
  join(crossDisc(ax, az, dx, dz, c.bx, c.bz, c.r + r, span));
  span.t0 = t0;
  span.t1 = t1;
  return t0 <= t1;
}

export function createWorldQuery(layouts) {
  if (!grids.has(layouts)) grids.set(layouts, buildHeights(layouts));
  const heights = grids.get(layouts);

  /** The two triangles of a cell meet along the line from its (0, 1) to its (1, 0) corner. */
  function groundY(x, z) {
    const gx = clamp((x + half) / CELL, 0, SIZE - 1.000001);
    const gz = clamp((z + half) / CELL, 0, SIZE - 1.000001);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const at = iz * SIZE + ix;
    const h10 = heights[at + 1];
    const h01 = heights[at + SIZE];
    if (fx + fz <= 1) {
      const h00 = heights[at];
      return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
    }
    const h11 = heights[at + SIZE + 1];
    return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  }

  function normal(x, z, out = { x: 0, y: 1, z: 0 }) {
    const dx = (groundY(x + CELL, z) - groundY(x - CELL, z)) / (2 * CELL);
    const dz = (groundY(x, z + CELL) - groundY(x, z - CELL)) / (2 * CELL);
    const length = Math.hypot(dx, 1, dz);
    out.x = -dx / length;
    out.y = 1 / length;
    out.z = -dz / length;
    return out;
  }

  const waterDepth = (x, z) => Math.max(0, lakeY - groundY(x, z));

  // Solids. Static ones are sorted into buckets once; conjured ones are few and tested directly.
  const statics = layouts.flatMap((l) => l.colliders);
  const buckets = Array.from({ length: BUCKETS * BUCKETS }, () => []);
  const dynamics = new Map();
  let nextDynamic = FIRST_DYNAMIC;
  const topOf = (c, x, z) => c.top ?? groundY(x, z) + c.h;

  const withTop = (c) => (c.type === 'segment' ? c : { ...c, top: groundY(c.x, c.z) + c.h });
  const solids = statics.map(withTop);
  solids.forEach((c, i) => {
    const e = extent(c);
    for (let bz = bucketOf(e.z - e.ez); bz <= bucketOf(e.z + e.ez); bz++) {
      for (let bx = bucketOf(e.x - e.ex); bx <= bucketOf(e.x + e.ex); bx++) buckets[bz * BUCKETS + bx].push(i);
    }
  });
  const seen = new Uint32Array(solids.length);
  let visit = 0;
  const found = [];
  const foundIds = [];

  /** Collects the solids that may touch the box in `found` and `foundIds`; returns how many. */
  function gather(minX, maxX, minZ, maxZ) {
    let n = 0;
    visit++;
    const x1 = bucketOf(maxX);
    const z1 = bucketOf(maxZ);
    for (let bz = bucketOf(minZ); bz <= z1; bz++) {
      for (let bx = bucketOf(minX); bx <= x1; bx++) {
        for (const i of buckets[bz * BUCKETS + bx]) {
          if (seen[i] === visit) continue;
          seen[i] = visit;
          found[n] = solids[i];
          foundIds[n++] = i + 1;
        }
      }
    }
    for (const [id, c] of dynamics) {
      found[n] = c;
      foundIds[n++] = id;
    }
    return n;
  }

  const point = { x: 0, z: 0, inside: false };
  const span = { t0: 0, t1: 0 };

  function resolveCircle(x, z, r, y = -Infinity, out = { x: 0, z: 0 }) {
    out.x = x;
    out.z = z;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      const n = gather(out.x - r, out.x + r, out.z - r, out.z + r);
      for (let i = 0; i < n; i++) {
        const c = found[i];
        nearestOn(c, out.x, out.z, point);
        const dx = out.x - point.x;
        const dz = out.z - point.z;
        const d = Math.hypot(dx, dz);
        if (!point.inside && d >= r) continue;
        if (y >= topOf(c, point.x, point.z)) continue;
        const sign = point.inside ? -1 : 1;
        const length = d || 1e-6;
        out.x = point.x + ((dx * sign) / length) * (r + 1e-4);
        out.z = point.z + ((dz * sign) / length) * (r + 1e-4);
        moved = true;
      }
      if (!moved) break;
    }
    out.x = keepInside(out.x);
    out.z = keepInside(out.z);
    return out;
  }

  function segmentHit(ax, ay, az, bx, by, bz, r = 0, out = { t: 0, colliderId: 0 }) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    let first = Infinity;
    let hitId = 0;
    const n = gather(Math.min(ax, bx) - r, Math.max(ax, bx) + r, Math.min(az, bz) - r, Math.max(az, bz) + r);
    for (let i = 0; i < n; i++) {
      const c = found[i];
      if (!crossCollider(c, ax, az, dx, dz, r, span)) continue;
      const t0 = Math.max(span.t0, 0);
      const t1 = Math.min(span.t1, 1);
      const top = topOf(c, ax + dx * t0, az + dz * t0) + r;
      let t = t0;
      if (ay + dy * t0 > top) {
        if (dy >= 0) continue;
        t = (top - ay) / dy;
        if (t > t1) continue;
      }
      if (t < first) {
        first = t;
        hitId = foundIds[i];
      }
    }
    const length = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(length / 0.5));
    for (let i = 0; i <= steps && i / steps < first; i++) {
      const t = i / steps;
      if (ay + dy * t - r < groundY(ax + dx * t, az + dz * t) - 0.05) {
        first = t;
        hitId = 0;
      }
    }
    if (first === Infinity) return null;
    out.t = first;
    out.colliderId = hitId;
    return out;
  }

  function rayGround(ox, oy, oz, dx, dy, dz, max = 200, out = { x: 0, y: 0, z: 0 }) {
    let nearT = 0;
    let t = 0;
    while (t < max) {
      const above = oy + dy * t - groundY(ox + dx * t, oz + dz * t);
      if (above <= 0) {
        let lo = nearT;
        let hi = t;
        for (let i = 0; i < 12; i++) {
          const mid = (lo + hi) / 2;
          if (oy + dy * mid <= groundY(ox + dx * mid, oz + dz * mid)) hi = mid;
          else lo = mid;
        }
        out.x = ox + dx * hi;
        out.z = oz + dz * hi;
        out.y = groundY(out.x, out.z);
        return out;
      }
      nearT = t;
      t += clamp(above * 0.5, 0.25, 4);
    }
    return null;
  }

  const weights = new Float64Array(REGION_IDS.length);
  function regionAt(x, z) {
    regionWeights(x, z, weights);
    let best = 0;
    for (let i = 1; i < weights.length; i++) if (weights[i] > weights[best]) best = i;
    return REGION_IDS[best];
  }

  // Points where the lake is just shallow enough to stand, for a swimmer without a course.
  const landing = [];
  for (let iz = 2; iz < SIZE - 2; iz += 2) {
    for (let ix = 2; ix < SIZE - 2; ix += 2) {
      const h = heights[iz * SIZE + ix];
      if (h > -0.4 && h < -0.1) landing.push(ix * CELL - half, iz * CELL - half);
    }
  }

  const landmarks = {};
  for (const [id, p] of Object.entries(data.world.landmarks)) landmarks[id] = { x: p.x, y: groundY(p.x, p.z), z: p.z, yaw: p.yaw ?? 0 };
  for (const layout of layouts) {
    for (const [id, p] of Object.entries(layout.landmarks)) landmarks[id] = { x: p.x, y: p.y ?? groundY(p.x, p.z), z: p.z, yaw: p.yaw ?? 0 };
  }

  return {
    heights,
    size: SIZE,
    cell: CELL,
    layouts,
    landmarks,
    groundY,
    normal,
    waterDepth,
    regionAt,
    regionBlend(x, z, out = {}) {
      regionWeights(x, z, weights);
      REGION_IDS.forEach((id, i) => { out[id] = weights[i]; });
      return out;
    },
    walkable(x, z, kind) {
      if (Math.abs(x) >= half - 0.5 || Math.abs(z) >= half - 0.5) return false;
      const depth = waterDepth(x, z);
      if (depth > 0) return depth <= move.maxWade || kind === 'naga';
      return normal(x, z, up).y >= MIN_UP;
    },
    nearestShore(x, z, out = { x: 0, z: 0 }) {
      let best = Infinity;
      out.x = x;
      out.z = z;
      if (waterDepth(x, z) <= move.maxWade) return out;
      for (let i = 0; i < landing.length; i += 2) {
        const d = (landing[i] - x) ** 2 + (landing[i + 1] - z) ** 2;
        if (d >= best) continue;
        best = d;
        out.x = landing[i];
        out.z = landing[i + 1];
      }
      return out;
    },
    resolveCircle,
    segmentHit,
    rayGround,
    addDynamic(collider) {
      dynamics.set(nextDynamic, withTop(collider));
      return nextDynamic++;
    },
    removeDynamic(id) { dynamics.delete(id); },
    colliders: () => [...solids, ...dynamics.values()],
  };
}
