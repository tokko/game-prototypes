// Pure shapes in the xz plane. Angles are yaws: 0 faces +Z.
//   { type: 'disc', x, z, r }
//   { type: 'capsule', ax, az, bx, bz, r }
//   { type: 'sector', x, z, yaw, half, r, r0? }     half angle in radians
//   { type: 'ring', x, z, r, r0 }
//   { type: 'poly', pts: [x0, z0, x1, z1, ...] }
//   { type: 'multi', items: Shape[] }
import { angleDelta } from './math.js';

const AREA_CELL = 0.5;

function segmentDistance(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = dx * dx + dz * dz;
  const t = len > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len)) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

function polyWinding(pts, x, z) {
  let winding = 0;
  for (let i = 0; i < pts.length; i += 2) {
    const ax = pts[i];
    const az = pts[i + 1];
    const bx = pts[(i + 2) % pts.length];
    const bz = pts[(i + 3) % pts.length];
    const side = (bx - ax) * (z - az) - (x - ax) * (bz - az);
    if (az <= z && bz > z && side > 0) winding++;
    else if (az > z && bz <= z && side < 0) winding--;
  }
  return winding;
}

function sectorDistance(s, x, z) {
  const dx = x - s.x;
  const dz = z - s.z;
  const d = Math.hypot(dx, dz);
  const r0 = s.r0 ?? 0;
  if (s.half >= Math.PI) return Math.max(d - s.r, r0 - d);
  const off = Math.abs(angleDelta(s.yaw, Math.atan2(dx, dz)));
  const inAngle = d === 0 || off <= s.half;
  let edge = Infinity;
  for (const sign of [-1, 1]) {
    const a = s.yaw + sign * s.half;
    const sx = Math.sin(a);
    const sz = Math.cos(a);
    edge = Math.min(edge, segmentDistance(x, z, s.x + sx * r0, s.z + sz * r0, s.x + sx * s.r, s.z + sz * s.r));
  }
  if (inAngle) {
    edge = Math.min(edge, Math.abs(s.r - d));
    if (r0 > 0) edge = Math.min(edge, Math.abs(d - r0));
  }
  return inAngle && d <= s.r && d >= r0 ? -edge : edge;
}

/** Signed distance in metres from a point to the shape's edge, negative inside. */
export function distanceTo(shape, x, z) {
  switch (shape.type) {
    case 'disc':
      return Math.hypot(x - shape.x, z - shape.z) - shape.r;
    case 'capsule':
      return segmentDistance(x, z, shape.ax, shape.az, shape.bx, shape.bz) - shape.r;
    case 'ring': {
      const d = Math.hypot(x - shape.x, z - shape.z);
      return Math.max(d - shape.r, shape.r0 - d);
    }
    case 'sector':
      return sectorDistance(shape, x, z);
    case 'poly': {
      const { pts } = shape;
      let edge = Infinity;
      for (let i = 0; i < pts.length; i += 2) {
        const j = (i + 2) % pts.length;
        edge = Math.min(edge, segmentDistance(x, z, pts[i], pts[i + 1], pts[j], pts[j + 1]));
      }
      return polyWinding(pts, x, z) !== 0 ? -edge : edge;
    }
    case 'multi': {
      let best = Infinity;
      for (const item of shape.items) best = Math.min(best, distanceTo(item, x, z));
      return best;
    }
    default:
      throw new Error(`unknown shape ${shape.type}`);
  }
}

/** True if a circle of radius `pad` at the point touches the shape. */
export const contains = (shape, x, z, pad = 0) => distanceTo(shape, x, z) <= pad;

/** Axis-aligned bounds, written into `out`. */
export function bounds(shape, out = { minX: 0, minZ: 0, maxX: 0, maxZ: 0 }) {
  out.minX = out.minZ = Infinity;
  out.maxX = out.maxZ = -Infinity;
  const add = (x, z, r) => {
    out.minX = Math.min(out.minX, x - r);
    out.maxX = Math.max(out.maxX, x + r);
    out.minZ = Math.min(out.minZ, z - r);
    out.maxZ = Math.max(out.maxZ, z + r);
  };
  const visit = (s) => {
    if (s.type === 'capsule') {
      add(s.ax, s.az, s.r);
      add(s.bx, s.bz, s.r);
    } else if (s.type === 'poly') {
      for (let i = 0; i < s.pts.length; i += 2) add(s.pts[i], s.pts[i + 1], 0);
    } else if (s.type === 'multi') {
      s.items.forEach(visit);
    } else {
      add(s.x, s.z, s.r);
    }
  };
  visit(shape);
  return out;
}

/** Area in square metres: exact for simple shapes, sampled for `multi`. */
export function area(shape) {
  switch (shape.type) {
    case 'disc':
      return Math.PI * shape.r * shape.r;
    case 'ring':
      return Math.PI * (shape.r * shape.r - shape.r0 * shape.r0);
    case 'sector':
      return Math.min(shape.half, Math.PI) * (shape.r * shape.r - (shape.r0 ?? 0) ** 2);
    case 'capsule':
      return Math.PI * shape.r * shape.r + 2 * shape.r * Math.hypot(shape.bx - shape.ax, shape.bz - shape.az);
    case 'poly': {
      const { pts } = shape;
      let sum = 0;
      for (let i = 0; i < pts.length; i += 2) {
        const j = (i + 2) % pts.length;
        sum += pts[i] * pts[j + 1] - pts[j] * pts[i + 1];
      }
      return Math.abs(sum) / 2;
    }
    default: {
      const b = bounds(shape);
      let cells = 0;
      for (let x = b.minX + AREA_CELL / 2; x < b.maxX; x += AREA_CELL) {
        for (let z = b.minZ + AREA_CELL / 2; z < b.maxZ; z += AREA_CELL) {
          if (distanceTo(shape, x, z) <= 0) cells++;
        }
      }
      return cells * AREA_CELL * AREA_CELL;
    }
  }
}

/** The shape offset outwards by `m` metres. Sectors and polygons become a `multi`. */
export function grow(shape, m) {
  const side = (ax, az, bx, bz) => ({ type: 'capsule', ax, az, bx, bz, r: m });
  switch (shape.type) {
    case 'disc':
    case 'capsule':
      return { ...shape, r: shape.r + m };
    case 'ring':
      return { ...shape, r: shape.r + m, r0: Math.max(0, shape.r0 - m) };
    case 'sector': {
      const { x, z, yaw, half, r } = shape;
      const r0 = Math.max(0, (shape.r0 ?? 0) - m);
      const edges = [-1, 1].map((sign) => {
        const a = yaw + sign * half;
        return side(x + Math.sin(a) * (shape.r0 ?? 0), z + Math.cos(a) * (shape.r0 ?? 0), x + Math.sin(a) * r, z + Math.cos(a) * r);
      });
      return { type: 'multi', items: [{ ...shape, r: r + m, r0 }, ...edges] };
    }
    case 'poly': {
      const { pts } = shape;
      const items = [shape];
      for (let i = 0; i < pts.length; i += 2) {
        const j = (i + 2) % pts.length;
        items.push(side(pts[i], pts[i + 1], pts[j], pts[j + 1]));
      }
      return { type: 'multi', items };
    }
    default:
      return { type: 'multi', items: shape.items.map((item) => grow(item, m)) };
  }
}

/** A representative middle point, written into `out`. */
export function centre(shape, out = { x: 0, z: 0 }) {
  switch (shape.type) {
    case 'capsule':
      out.x = (shape.ax + shape.bx) / 2;
      out.z = (shape.az + shape.bz) / 2;
      break;
    case 'sector': {
      const half = Math.min(shape.half, Math.PI);
      const d = half > 0 ? (2 * shape.r * Math.sin(half)) / (3 * half) : shape.r / 2;
      out.x = shape.x + Math.sin(shape.yaw) * d;
      out.z = shape.z + Math.cos(shape.yaw) * d;
      break;
    }
    case 'poly': {
      const n = shape.pts.length / 2;
      let x = 0;
      let z = 0;
      for (let i = 0; i < n; i++) {
        x += shape.pts[i * 2];
        z += shape.pts[i * 2 + 1];
      }
      out.x = x / n;
      out.z = z / n;
      break;
    }
    case 'multi': {
      const b = bounds(shape);
      out.x = (b.minX + b.maxX) / 2;
      out.z = (b.minZ + b.maxZ) / 2;
      break;
    }
    default:
      out.x = shape.x;
      out.z = shape.z;
  }
  return out;
}
