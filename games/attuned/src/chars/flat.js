// Quaternions and points in flat arrays. Poses of a whole crowd are computed every frame, so nothing
// here allocates. `a`, `b`, `o` are arrays with the offset that follows them; `o` may be an input.

export function mulQ(a, i, b, j, o, k) {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3];
  const bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  o[k] = aw * bx + ax * bw + ay * bz - az * by;
  o[k + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[k + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[k + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/** conj(a) * b */
export function mulConjQ(a, i, b, j, o, k) {
  const ax = -a[i], ay = -a[i + 1], az = -a[i + 2], aw = a[i + 3];
  const bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  o[k] = aw * bx + ax * bw + ay * bz - az * by;
  o[k + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[k + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[k + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

export function normQ(o, k) {
  const n = 1 / (Math.hypot(o[k], o[k + 1], o[k + 2], o[k + 3]) || 1);
  o[k] *= n;
  o[k + 1] *= n;
  o[k + 2] *= n;
  o[k + 3] *= n;
}

/** Blend of a and b along the short way, normalised. */
export function blendQ(a, i, b, j, t, o, k) {
  const dot = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3];
  const s = 1 - t;
  const u = dot < 0 ? -t : t;
  o[k] = a[i] * s + b[j] * u;
  o[k + 1] = a[i + 1] * s + b[j + 1] * u;
  o[k + 2] = a[i + 2] * s + b[j + 2] * u;
  o[k + 3] = a[i + 3] * s + b[j + 3] * u;
  normQ(o, k);
}

/** a * (the share w of the turn b) */
export function addQ(a, i, b, j, w, o, k) {
  const sign = b[j + 3] < 0 ? -w : w;
  const x = b[j] * sign, y = b[j + 1] * sign, z = b[j + 2] * sign;
  const bw = 1 - w + b[j + 3] * sign;
  const n = 1 / Math.hypot(x, y, z, bw);
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3];
  o[k] = (aw * x + ax * bw + ay * z - az * y) * n;
  o[k + 1] = (aw * y - ax * z + ay * bw + az * x) * n;
  o[k + 2] = (aw * z + ax * y - ay * x + az * bw) * n;
  o[k + 3] = (aw * bw - ax * x - ay * y - az * z) * n;
}

export function rotateV(q, i, x, y, z, o, k) {
  const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[k] = x + qw * tx + qy * tz - qz * ty;
  o[k + 1] = y + qw * ty + qz * tx - qx * tz;
  o[k + 2] = z + qw * tz + qx * ty - qy * tx;
}

export function axisQ(x, y, z, angle, o, k) {
  const s = Math.sin(angle / 2);
  o[k] = x * s;
  o[k + 1] = y * s;
  o[k + 2] = z * s;
  o[k + 3] = Math.cos(angle / 2);
}

/** The shortest turn from direction a to direction b, both of length 1. */
export function betweenQ(ax, ay, az, bx, by, bz, o, k) {
  const w = 1 + ax * bx + ay * by + az * bz;
  if (w < 1e-5) {
    axisQ(Math.abs(ax) > 0.7 ? 0 : 1, Math.abs(ax) > 0.7 ? 1 : 0, 0, Math.PI, o, k);
    return;
  }
  o[k] = ay * bz - az * by;
  o[k + 1] = az * bx - ax * bz;
  o[k + 2] = ax * by - ay * bx;
  o[k + 3] = w;
  normQ(o, k);
}
