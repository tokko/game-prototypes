export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Wraps an angle to (-PI, PI]. */
export function wrapAngle(a) {
  const turn = Math.PI * 2;
  const r = ((a % turn) + turn) % turn;
  return r > Math.PI ? r - turn : r;
}

/** Shortest signed turn from one angle to another. */
export const angleDelta = (from, to) => wrapAngle(to - from);

/** Frame-rate independent approach towards a target. */
export const damp = (current, target, lambda, dt) => lerp(current, target, 1 - Math.exp(-lambda * dt));

/** Stable noise in [0, 1) for a pair of numbers. */
export function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Squared distance in the plane. */
export const dist2 = (ax, az, bx, bz) => (bx - ax) * (bx - ax) + (bz - az) * (bz - az);
