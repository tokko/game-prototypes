// Points along the edge of a Shape and inside it, for whatever stands or burns there.

/** Calls visit(x, z, outX, outZ) for `n` points spread evenly over the edge. */
export function alongEdge(shape, n, visit) {
  switch (shape.type) {
    case 'disc':
    case 'ring':
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        visit(shape.x + Math.sin(a) * shape.r, shape.z + Math.cos(a) * shape.r, Math.sin(a), Math.cos(a));
      }
      break;
    case 'sector': {
      const curve = shape.r * shape.half * 2;
      const total = curve + shape.r * 2;
      for (let i = 0; i < n; i++) {
        const s = ((i + 0.5) / n) * total;
        if (s < curve) {
          const a = shape.yaw - shape.half + s / shape.r;
          visit(shape.x + Math.sin(a) * shape.r, shape.z + Math.cos(a) * shape.r, Math.sin(a), Math.cos(a));
        } else {
          const right = s - curve > shape.r;
          const d = right ? s - curve - shape.r : s - curve;
          const a = shape.yaw + (right ? shape.half : -shape.half);
          visit(shape.x + Math.sin(a) * d, shape.z + Math.cos(a) * d, right ? Math.cos(a) : -Math.cos(a), right ? -Math.sin(a) : Math.sin(a));
        }
      }
      break;
    }
    case 'capsule': {
      const dx = shape.bx - shape.ax;
      const dz = shape.bz - shape.az;
      const length = Math.hypot(dx, dz) || 1e-4;
      const ux = dx / length;
      const uz = dz / length;
      const cap = Math.PI * shape.r;
      const total = 2 * length + 2 * cap;
      for (let i = 0; i < n; i++) {
        let s = ((i + 0.5) / n) * total;
        const back = s > length + cap;
        if (back) s -= length + cap;
        const sign = back ? -1 : 1;
        if (s < length) {
          const t = back ? length - s : s;
          visit(shape.ax + ux * t - uz * shape.r * sign, shape.az + uz * t + ux * shape.r * sign, -uz * sign, ux * sign);
        } else {
          const a = (s - length) / shape.r;
          const nx = (-uz * Math.cos(a) + ux * Math.sin(a)) * sign;
          const nz = (ux * Math.cos(a) + uz * Math.sin(a)) * sign;
          visit((back ? shape.ax : shape.bx) + nx * shape.r, (back ? shape.az : shape.bz) + nz * shape.r, nx, nz);
        }
      }
      break;
    }
    case 'poly': {
      const { pts } = shape;
      const count = pts.length / 2;
      let total = 0;
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        total += Math.hypot(pts[j * 2] - pts[i * 2], pts[j * 2 + 1] - pts[i * 2 + 1]);
      }
      let at = 0;
      let next = total / n / 2;
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        const dx = pts[j * 2] - pts[i * 2];
        const dz = pts[j * 2 + 1] - pts[i * 2 + 1];
        const length = Math.hypot(dx, dz);
        for (; next < at + length; next += total / n) {
          const t = (next - at) / length;
          visit(pts[i * 2] + dx * t, pts[i * 2 + 1] + dz * t, dz / length, -dx / length);
        }
        at += length;
      }
      break;
    }
    default:
      for (const item of shape.items) alongEdge(item, Math.max(1, Math.round(n / shape.items.length)), visit);
  }
}

/** Calls visit(x, z) for `n` random points inside a disc, sector, ring or capsule. */
export function inside(shape, n, rng, visit) {
  for (let i = 0; i < n; i++) {
    if (shape.type === 'capsule') {
      const t = rng.next();
      const side = (rng.next() * 2 - 1) * shape.r;
      const dx = shape.bx - shape.ax;
      const dz = shape.bz - shape.az;
      const length = Math.hypot(dx, dz) || 1e-4;
      visit(shape.ax + dx * t - (dz / length) * side, shape.az + dz * t + (dx / length) * side);
    } else if (shape.type === 'multi') {
      inside(shape.items[i % shape.items.length], 1, rng, visit);
    } else if (shape.type === 'poly') {
      const corner = rng.int(shape.pts.length / 2) * 2;
      let cx = 0;
      let cz = 0;
      for (let k = 0; k < shape.pts.length; k += 2) {
        cx += (shape.pts[k] * 2) / shape.pts.length;
        cz += (shape.pts[k + 1] * 2) / shape.pts.length;
      }
      const t = Math.sqrt(rng.next()) * 0.9;
      visit(cx + (shape.pts[corner] - cx) * t, cz + (shape.pts[corner + 1] - cz) * t);
    } else {
      const half = shape.type === 'sector' ? shape.half : Math.PI;
      const a = (shape.yaw ?? 0) + (rng.next() * 2 - 1) * half;
      const least = ((shape.r0 ?? 0) / shape.r) ** 2;
      const d = shape.r * Math.sqrt(least + (1 - least) * rng.next()) * 0.95;
      visit(shape.x + Math.sin(a) * d, shape.z + Math.cos(a) * d);
    }
  }
}
