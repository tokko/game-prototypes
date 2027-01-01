// Lightning: polylines with forks, rebuilt with new kinks every 1/30 s while they are alight and
// followed by an indigo after-image. Each segment is one camera-facing instance with round ends.
import { gridGeometry, Instances, moduleMesh, rgb, show } from './shared.js';

const SEGMENTS = 52;
const STEP = 1 / 30;

const vertex = /* glsl */ `
attribute vec4 i0; // start, half width there
attribute vec4 i1; // end, half width there
attribute vec4 i2; // body colour, share of the width that is white
attribute vec4 i3; // halo colour, opacity
varying vec4 vLine;
flat varying vec4 vBody;
flat varying vec4 vHalo;
varying vec3 vAt;
void main() {
  vec3 along = i1.xyz - i0.xyz;
  float len = max(length(along), 1e-4);
  along /= len;
  vec3 mid = mix(i0.xyz, i1.xyz, position.x);
  vec3 side = normalize(cross(along, cameraPosition - mid) + vec3(1e-6));
  float wide = max(i0.w, i1.w) * 2.6;
  float x = mix(-wide, len + wide, position.x);
  float y = (position.y * 2.0 - 1.0) * wide;
  vAt = i0.xyz + along * x + side * y;
  vLine = vec4(x, y, len, mix(i0.w, i1.w, clamp(x / len, 0.0, 1.0)));
  vBody = i2;
  vHalo = i3;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec4 vLine;
flat varying vec4 vBody;
flat varying vec4 vHalo;
varying vec3 vAt;
void main() {
  float d = length(vec2(vLine.x - clamp(vLine.x, 0.0, vLine.z), vLine.y)) / vLine.w;
  float body = 1.0 - smoothstep(0.88, 1.0, d);
  float halo = pow(max(0.0, 1.0 - d / 2.6), 2.0);
  vec3 color = d < vBody.w ? vec3(2.4) : vBody.rgb;
  vec3 mixed = mix(vHalo.rgb, color, body);
  float cover = max(body, halo * 0.75) * vHalo.w;
  paint(mixed, cover * attunedDepth(), mix(0.9, 0.0, body), vAt);
}
`;

export function createBolts({ render, shared, capacity, limits, rng, clock }) {
  const geometry = gridGeometry(1, 1);
  const pool = new Instances(geometry, capacity * SEGMENTS, 4);
  const mesh = moduleMesh(render, geometry, shared.material({ vertex, fragment }), 70);
  const bolts = Array.from({ length: capacity }, () => ({ live: false, a: new Float32Array(3), b: new Float32Array(3) }));
  const line = new Float32Array(25 * 3);
  let written = 0;
  let last = -1;

  function segment(bolt, ax, ay, az, bx, by, bz, wa, wb, alpha, after) {
    if (written >= pool.capacity) return;
    const k = written * pool.stride;
    const { data } = pool;
    const body = after ? bolt.halo : bolt.body;
    data[k] = ax;
    data[k + 1] = ay;
    data[k + 2] = az;
    data[k + 3] = wa;
    data[k + 4] = bx;
    data[k + 5] = by;
    data[k + 6] = bz;
    data[k + 7] = wb;
    data[k + 8] = body[0] * (after ? 1 : 1.5);
    data[k + 9] = body[1] * (after ? 1 : 1.5);
    data[k + 10] = body[2] * (after ? 1 : 1.5);
    data[k + 11] = after ? 0 : bolt.white;
    data[k + 12] = bolt.halo[0];
    data[k + 13] = bolt.halo[1];
    data[k + 14] = bolt.halo[2];
    data[k + 15] = alpha;
    pool.touch(written++);
  }

  function build(bolt) {
    const { a, b } = bolt;
    const after = clock.now >= bolt.until;
    const fade = after ? Math.max(0, 1 - (clock.now - bolt.until) / Math.max(bolt.after, 0.001)) : 1;
    const width = bolt.width * (after ? 0.35 + 0.3 * fade : 0.8 + rng.next() * 0.4);
    const alpha = after ? fade * 0.85 : 1;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const length = Math.hypot(dx, dy, dz) || 0.01;
    const n = bolt.kinks;
    // Two directions across the bolt.
    const flat = Math.hypot(dx, dz) || 1e-4;
    const sx = -dz / flat;
    const sz = dx / flat;
    const ux = -(dx / length) * (dy / flat);
    const uy = flat / length;
    const uz = -(dz / length) * (dy / flat);
    const reach = length * bolt.jag;
    if (bolt.through) {
      // A given line: its points tremble, its course does not change.
      for (let i = 0; i < line.length && i < bolt.through.length; i++) {
        line[i] = bolt.through[i] + (after ? 0 : (rng.next() - 0.5) * bolt.jag);
      }
      bolt.shape ??= new Float32Array(line.length);
      if (!after) bolt.shape.set(line);
    } else if (!after || !bolt.shape) {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const free = i === 0 || i === n ? 0 : 1;
        const side = (rng.next() - 0.5) * 2 * reach * free * (i % 2 ? 1 : -0.6);
        const high = (rng.next() - 0.5) * 1.6 * reach * free + bolt.arch * 4 * t * (1 - t);
        line[i * 3] = a[0] + dx * t + sx * side + ux * high;
        line[i * 3 + 1] = a[1] + dy * t + uy * high;
        line[i * 3 + 2] = a[2] + dz * t + sz * side + uz * high;
      }
      bolt.shape ??= new Float32Array(line.length);
      bolt.shape.set(line);
    }
    const p = bolt.shape;
    let forks = 0;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const thin = bolt.taper ? 1 - 0.6 * (i / n) : 1;
      segment(bolt, p[k], p[k + 1], p[k + 2], p[k + 3], p[k + 4], p[k + 5], width * thin, width * thin * 0.9, alpha, after);
      if (after || i === 0 || forks >= bolt.forks || rng.next() > 0.45) continue;
      forks++;
      let x = p[k];
      let y = p[k + 1];
      let z = p[k + 2];
      const out = (rng.next() - 0.5) * 2.4;
      const rise = (rng.next() - 0.6) * 1.4;
      const step = (length / n) * (0.5 + rng.next() * 0.5);
      for (let j = 0; j < 3; j++) {
        const kink = (rng.next() - 0.5) * 1.2;
        const nx = x + (dx / length + sx * (out + kink)) * step;
        const ny = y + (dy / length + rise + kink * 0.6) * step;
        const nz = z + (dz / length + sz * (out + kink)) * step;
        segment(bolt, x, y, z, nx, ny, nz, width * (0.5 - j * 0.14), width * (0.36 - j * 0.14), alpha, after);
        x = nx;
        y = ny;
        z = nz;
      }
    }
  }

  return {
    capacity,

    /**
     * Lightning from (ax, ay, az) to (bx, by, bz). Options: width (half, m), kinks 4 to 24, forks,
     * jag (sideways, share of the length), arch (m), life (alight), after (after-image), hex, halo,
     * white (share of the width), through (up to 25 points [x, y, z, ...] it follows). Returns the bolt: move it with `from` and `to`, end it with `until`.
     */
    strike(o) {
      let bolt = bolts.find((b, i) => i < limits.bolts && !b.live);
      // All taken: the least visible one gives way, so a main stroke outlives its side strokes.
      const weight = (b) => b.width * (clock.now < b.until ? 1 : 0.35);
      bolt ??= bolts.reduce((x, y, i) => (i >= limits.bolts || weight(x) <= weight(y) ? x : y));
      const length = Math.hypot(o.bx - o.ax, o.by - o.ay, o.bz - o.az);
      Object.assign(bolt, {
        live: true, width: o.width ?? 0.06, kinks: o.kinks ?? Math.min(20, Math.max(5, Math.round(length * 1.4))),
        forks: o.forks ?? 3, jag: o.jag ?? Math.min(0.09, 0.45 / Math.max(length, 1)), arch: o.arch ?? 0, taper: !!o.taper,
        until: clock.now + (o.life ?? 0.05), after: o.after ?? 0.2, white: o.white ?? 0.45,
        body: rgb(o.hex ?? '#FFE94A'), halo: rgb(o.halo ?? '#6A5CFF'), through: o.through ?? null,
      });
      if (o.through) {
        bolt.kinks = Math.min(24, o.through.length / 3 - 1);
        bolt.jag = o.jag ?? 0.05;
      }
      bolt.a[0] = o.ax;
      bolt.a[1] = o.ay;
      bolt.a[2] = o.az;
      bolt.b[0] = o.bx;
      bolt.b[1] = o.by;
      bolt.b[2] = o.bz;
      last = -1;
      return bolt;
    },

    update() {
      const step = Math.floor(clock.now / STEP);
      let any = false;
      for (const bolt of bolts) {
        if (!bolt.live) continue;
        if (clock.now >= bolt.until + bolt.after) bolt.live = false;
        else any = true;
      }
      if (step === last && any) return;
      last = step;
      written = 0;
      for (const bolt of bolts) if (bolt.live) build(bolt);
      pool.flush();
      show(mesh, written);
    },

    clear() { for (const b of bolts) b.live = false; },

    live: () => bolts.reduce((n, b) => n + (b.live ? 1 : 0), 0),
  };
}
