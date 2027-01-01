// Afterglow: the old element around the new one (VISUAL 7b.4). It is a third as wide as the core,
// winds around it twice a second and arrives 0.04 s before it.
import { elements } from '../data/elements.js';
import { alongEdge } from './outline.js';
import { embers, FLAME, flame, ICE, lightning, sparks } from './recipes/common.js';

const TURN = Math.PI * 2;
const AHEAD = 0.04;
const STONE = elements.stone.palette;
const VOID = elements.void.palette;

/** Two directions across the flight, into `out` as [sx, sz, ux, uy, uz]. */
function across(at, out) {
  const flat = Math.hypot(at.dx, at.dz) || 1e-4;
  out[0] = -at.dz / flat;
  out[1] = at.dx / flat;
  out[2] = -(at.dx * at.dy) / flat;
  out[3] = flat;
  out[4] = -(at.dz * at.dy) / flat;
}

const RIBBON = {
  fire: { style: 'flame', hex: FLAME.body, to: FLAME.deep, width: 0.11, life: 0.3, bright: 1.7, gap: 0.16 },
  void: { style: 'streak', hex: VOID.shadow, to: VOID.body, width: 0.045, life: 0.34, bright: 1, dim: 1.6, gap: 0.16 },
  stone: { style: 'smoke', hex: '#E2D3B4', to: STONE.body, width: 0.09, life: 0.34, alpha: 0.9, gap: 0.2 },
  frost: { style: 'smoke', hex: '#CFEAFF', to: ICE.body, width: 0.05, life: 0.3, alpha: 0.6, gap: 0.2 },
};
const ORBIT = {
  frost: { cell: 'needle', n: 6, size: 0.34, thin: 0.8, hex: ICE.core, bright: 1.5 },
  stone: { cell: 'shard', n: 5, size: 0.3, thin: 1, hex: STONE.accent, bright: 1.1 },
};

/** Around a projectile or anything that flies: { update(at, dt), end() }. `r` is the core's radius. */
export function travelSheath(fx, old, r) {
  const wide = Math.max(0.16, r * 1.4);
  const ribbon = RIBBON[old] ? fx.ribbon.take(RIBBON[old]) : null;
  const orbit = ORBIT[old];
  const axes = [0, 0, 0, 0, 0];
  const last = { x: 0, y: 0, z: 0 };
  let next = 0;
  let known = false;
  return {
    update(at, dt) {
      if (!at) return;
      const angle = fx.now * 2 * TURN;
      const speed = known && dt > 0 ? Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z) / dt : 0;
      const lead = Math.min(1.6, speed * AHEAD);
      across(at, axes);
      const x = at.x + at.dx * lead;
      const y = at.y + at.dy * lead;
      const z = at.z + at.dz * lead;
      const put = (a, fn) => {
        const c = Math.cos(a) * wide;
        const s = Math.sin(a) * wide;
        fn(x + axes[0] * c + axes[2] * s, y + axes[3] * s, z + axes[1] * c + axes[4] * s);
      };
      if (ribbon) {
        // Fast cores cover metres in a frame: lay the winding down in between too.
        const steps = known ? 4 : 1;
        for (let i = steps - 1; i >= 0; i--) {
          const k = i / steps;
          const bx = known ? (last.x - at.x) * k : 0;
          const by = known ? (last.y - at.y) * k : 0;
          const bz = known ? (last.z - at.z) * k : 0;
          put(angle - (TURN * 2 * dt * k), (px, py, pz) => ribbon.push(px + bx, py + by, pz + bz));
        }
      }
      if (orbit) {
        for (let i = 0; i < orbit.n; i++) {
          put(angle + (i / orbit.n) * TURN, (px, py, pz) => fx.particles.put({
            x: px, y: py, z: pz, v: [at.dx * 0.01, at.dy * 0.01, at.dz * 0.01], align: 'velocity', cell: orbit.cell, thin: orbit.thin,
            size: orbit.size, life: Math.max(dt, 0.017) * 1.02, hex: orbit.hex, bright: orbit.bright, erode: 0, imp: 3,
          }));
        }
      }
      if (old === 'storm' && fx.now >= next) {
        next = fx.now + 0.066;
        const a = fx.rng.next() * TURN;
        put(a, (px, py, pz) => put(a + 2.6, (qx, qy, qz) => lightning(fx, px + at.dx * 0.4, py + at.dy * 0.4, pz + at.dz * 0.4,
          qx - at.dx * 0.5, qy - at.dy * 0.5, qz - at.dz * 0.5, { width: 0.02, kinks: 5, forks: 0, jag: 0.16, life: 0.06, after: 0.08 })));
      }
      if (old === 'fire') embers(fx, x, y, z, 1, 0.1, 1, 1);
      Object.assign(last, { x: at.x, y: at.y, z: at.z });
      known = true;
    },
    end() {
      ribbon?.release();
      if (known && old === 'stone') {
        fx.solids.chunks({ shape: 'rock', n: 4, x: last.x, y: last.y, z: last.z, speed: [1, 3], up: [1, 3], size: [0.08, 0.14], hex: STONE.body, life: [0.6, 1.1] });
      }
    },
  };
}

/** Along the border of a spell that strikes the ground. */
export function groundSheath(fx, old, shape) {
  const n = fx.budget.count(26, 3);
  if (old === 'storm') {
    const points = [];
    alongEdge(shape, Math.max(6, n >> 1), (x, z) => points.push([x, z]));
    points.forEach(([x, z], i) => {
      const [bx, bz] = points[(i + 1) % points.length];
      if (Math.hypot(bx - x, bz - z) > 4) return;
      const y = fx.ground(x, z) + 0.12;
      if (i % 2) sparks(fx, x, y, z, 2, 3, 2);
      else lightning(fx, x, y, z, bx, fx.ground(bx, bz) + 0.12, bz, { width: 0.022, kinks: 5, forks: 0, life: 0.12, after: 0.12 });
    });
    return;
  }
  if (old === 'frost' || old === 'void') {
    fx.decal.look({
      shape, style: 'ground', hex: old === 'frost' ? ICE.body : VOID.shadow, to: old === 'frost' ? ICE.core : VOID.body,
      edge: old === 'frost' ? 0.2 : 0.05, fill: 0, life: old === 'frost' ? 2.5 : 1.2, grow: 0.1, dim: 1.1,
    });
  }
  alongEdge(shape, n, (x, z, ox, oz) => {
    const y = fx.ground(x, z);
    if (old === 'fire') flame(fx, x, y, z, fx.rng.range(0.35, 0.6), fx.rng.range(0.4, 0.8), 2);
    if (old === 'frost') {
      fx.particles.put({ x, y: y + 0.05, z, v: [ox * 2, 1.4, oz * 2], align: 'velocity', cell: 'needle', size: 0.3, thin: 0.8, drag: 8, life: 0.5, hex: ICE.core, to: ICE.body, bright: 1.2, imp: 2 });
    }
    if (old === 'stone') {
      fx.solids.chunks({ shape: 'rock', n: 1, imp: 3, x, y: y + 0.1, z, dir: [ox, 0.4, oz], cone: 0.2, speed: 2.5, size: [0.07, 0.15], hex: STONE.body, life: [0.7, 1.2] });
    }
    if (old === 'void') {
      fx.particles.put({ x: x + ox * 0.9, y: y + 0.2, z: z + oz * 0.9, pull: [x, y + 0.02, z], bow: 0.1, cell: 'dab', size: 0.06, end: 0.2, life: 0.35, hex: STONE.accent, to: VOID.body, imp: 2 });
    }
  });
}
