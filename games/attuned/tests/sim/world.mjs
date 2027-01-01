// A small world for rule tests: flat ground with optional pools, walls and a cliff.
import { clamp, smoothstep } from '../../src/core/math.js';

const SIZE = 250;

/** `pools`: {x,z,r,depth}; `walls`: colliders with h; `cliff`: {x, rise, run} climbing towards +x. */
export function testWorld({ pools = [], walls = [], cliff = null } = {}) {
  const colliders = new Map(walls.map((c, i) => [i + 1, c]));
  let next = 100000;

  function groundY(x, z) {
    let y = 0;
    for (const p of pools) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r) y -= p.depth * (1 - smoothstep(p.r * 0.8, p.r, d));
    }
    if (cliff) y += clamp((x - cliff.x) / cliff.run, 0, 1) * cliff.rise;
    return y;
  }

  function normal(x, z, out = { x: 0, y: 1, z: 0 }) {
    const dx = (groundY(x + 0.25, z) - groundY(x - 0.25, z)) / 0.5;
    const dz = (groundY(x, z + 0.25) - groundY(x, z - 0.25)) / 0.5;
    const length = Math.hypot(dx, 1, dz);
    return Object.assign(out, { x: -dx / length, y: 1 / length, z: -dz / length });
  }

  const waterDepth = (x, z) => Math.max(0, -groundY(x, z));

  /** The nearest point of a collider's outline and whether (x, z) is inside. */
  function near(c, x, z) {
    if (c.type === 'circle') {
      const d = Math.hypot(x - c.x, z - c.z) || 1e-6;
      return { x: c.x + ((x - c.x) / d) * c.r, z: c.z + ((z - c.z) / d) * c.r, inside: d < c.r };
    }
    if (c.type === 'segment') {
      const dx = c.bx - c.ax;
      const dz = c.bz - c.az;
      const t = clamp(((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const d = Math.hypot(x - c.ax - dx * t, z - c.az - dz * t) || 1e-6;
      const px = c.ax + dx * t;
      const pz = c.az + dz * t;
      return { x: px + ((x - px) / d) * c.r, z: pz + ((z - pz) / d) * c.r, inside: d < c.r };
    }
    const sin = Math.sin(c.yaw ?? 0);
    const cos = Math.cos(c.yaw ?? 0);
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

  function resolveCircle(x, z, r, y = -Infinity, out = { x: 0, z: 0 }) {
    Object.assign(out, { x, z });
    for (const c of colliders.values()) {
      if (y >= c.h) continue;
      const p = near(c, out.x, out.z);
      const dx = out.x - p.x;
      const dz = out.z - p.z;
      const d = Math.hypot(dx, dz);
      if (p.inside) {
        const k = (d + r) / (d || 1);
        out.x = p.x - dx * (k - 1);
        out.z = p.z - dz * (k - 1);
      } else if (d < r) {
        out.x = p.x + (dx / (d || 1)) * r;
        out.z = p.z + (dz / (d || 1)) * r;
      }
    }
    return out;
  }

  function segmentHit(ax, ay, az, bx, by, bz, r = 0, out = { t: 0, colliderId: 0 }) {
    const length = Math.hypot(bx - ax, by - ay, bz - az);
    const steps = Math.max(1, Math.ceil(length / 0.1));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const z = az + (bz - az) * t;
      if (y < groundY(x, z) - 1e-6 && !(waterDepth(x, z) > 0)) return Object.assign(out, { t, colliderId: 0 });
      for (const [id, c] of colliders) {
        if (y >= c.h) continue;
        const p = near(c, x, z);
        if (p.inside || Math.hypot(x - p.x, z - p.z) < r) return Object.assign(out, { t: (i - 1) / steps, colliderId: id });
      }
    }
    return null;
  }

  const walkable = (x, z, kind) => {
    if (Math.abs(x) >= SIZE - 0.5 || Math.abs(z) >= SIZE - 0.5) return false;
    const depth = waterDepth(x, z);
    if (depth > 0) return depth <= 0.5 || kind === 'naga';
    return normal(x, z).y >= Math.cos((40 * Math.PI) / 180);
  };

  function nearestShore(x, z, out = { x, z }) {
    Object.assign(out, { x, z });
    if (waterDepth(x, z) <= 0.5) return out;
    for (let r = 0.25; r < 60; r += 0.25) {
      for (let i = 0; i < 64; i++) {
        const yaw = (i / 64) * Math.PI * 2;
        const p = { x: x + Math.sin(yaw) * r, z: z + Math.cos(yaw) * r };
        if (waterDepth(p.x, p.z) <= 0.5) return Object.assign(out, p);
      }
    }
    return out;
  }

  return {
    groundY, normal, waterDepth, walkable, nearestShore, resolveCircle, segmentHit,
    regionAt: () => 'lingmoor',
    addDynamic(collider) {
      colliders.set(next, collider);
      return next++;
    },
    removeDynamic: (id) => colliders.delete(id),
    colliders: () => [...colliders.values()],
  };
}
