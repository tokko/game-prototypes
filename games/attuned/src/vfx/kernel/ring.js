// Flat rings that follow the ground: shock rings, pulses, the wards' ground arcs, prime rings and
// round pools of light.
import { gridGeometry, Instances, moduleMesh, rgb, show } from './shared.js';

const STYLE = Object.freeze({ band: 0, shock: 1, pool: 2, pair: 3, hex: 4, flames: 5 });
const VEC4S = 8;

const vertex = /* glsl */ `
attribute vec4 i0; // middle, birth
attribute vec4 i1; // radius at birth and death, width at birth and death
attribute vec4 i2; // colour, opacity
attribute vec4 i3; // second colour, add
attribute vec4 i4; // life, easing, start of the arc, length of the arc
attribute vec4 i5; // tooth every, tooth length, dash, gap (m)
attribute vec4 i6; // style, level (1 = does not follow the ground), erosion, seed
attribute vec4 i7; // opacity outside the arc, turns per second, sweep of the ending, -
varying vec2 vAt2;
flat varying vec4 vRing;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vArc;
flat varying vec4 vEdge;
flat varying vec4 vMore;
varying vec3 vAt;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  float t = (uNow - i0.w) / i4.x;
  if (t < 0.0 || t >= 1.0) return;
  float e = 1.0 - pow(1.0 - t, i4.y);
  float r = mix(i1.x, i1.y, e);
  float w = mix(i1.z, i1.w, t);
  float inner = max(0.0, r - w * 0.5 - 0.02);
  float outer = (r + w * 0.5 + i5.y + 0.02) / cos(3.14159 / SEGMENTS);
  float angle = position.x * 6.28319;
  float rho = mix(inner, outer, position.y);
  vAt2 = vec2(sin(angle), cos(angle)) * rho;
  vec2 xz = i0.xz + vAt2;
  float y = i6.y > 0.5 ? i0.y : groundAt(xz) + i0.y;
  vAt = vec3(xz.x, y, xz.y);
  vRing = vec4(r, w, t, uNow - i0.w);
  vA = i2;
  vB = i3;
  vArc = vec4(i4.z + i7.y * uNow * 6.28319, i4.w, i7.x, i7.z);
  vEdge = i5;
  vMore = i6;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec2 vAt2;
flat varying vec4 vRing;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vArc;
flat varying vec4 vEdge;
flat varying vec4 vMore;
varying vec3 vAt;
void main() {
  float r = vRing.x;
  float w = max(vRing.y, 1e-4);
  float t = vRing.z;
  float style = vMore.x;
  float rho = length(vAt2);
  float turn = mod(atan(vAt2.x, vAt2.y) - vArc.x, 6.28319);
  float across = (rho - r) / (w * 0.5);
  float metres = turn * max(r, 0.2);
  float px = fwidth(rho);
  float strokes = texture2D(uStrokes, vec2(metres * 0.22, rho * 0.3) + vMore.w).r;
  vec3 color = vA.rgb;
  float add = vB.w;
  float cover;
  float edge = w * 0.5;
  if (vEdge.x > 0.0) {
    float saw = abs(fract(metres / vEdge.x) * 2.0 - 1.0);
    edge += vEdge.y * (1.0 - saw);
  }
  cover = 1.0 - smoothstep(edge - px, edge + px, rho - r);
  cover *= smoothstep(-w * 0.5 - px, -w * 0.5 + px, rho - r);
  if (style == 1.0) {
    // A hard bright front; behind it the band breaks up into strokes.
    float behind = clamp(0.5 - across * 0.5, 0.0, 1.0);
    color = mix(vA.rgb, vB.rgb, smoothstep(0.1, 0.5, behind));
    cover *= behind < 0.14 ? 1.0 : smoothstep(behind * 1.05 - 0.1, behind * 1.05 + 0.05, strokes);
  } else if (style == 2.0) {
    float d = clamp(rho / (r + w * 0.5), 0.0, 1.0);
    strokes = texture2D(uStrokes, vAt.xz * 0.16 + vMore.w).r;
    cover = pow(1.0 - d, 1.6) * (0.75 + 0.5 * strokes);
    color = mix(vA.rgb, vB.rgb, d);
  } else if (style == 3.0) {
    color = across < 0.0 ? vA.rgb : vB.rgb;
    cover *= smoothstep(0.1, 0.16, abs(across));
    add = mix(add, 0.0, 0.0);
    color = mix(vec3(0.02, 0.015, 0.03), color, step(0.14, abs(across)));
    cover = max(cover, (1.0 - step(0.14, abs(across))) * 0.8);
  } else if (style == 4.0) {
    // Six-sided plates in a ring.
    float cell = fract(metres / w) - 0.5;
    float hex = max(abs(cell) * 1.15 + abs(across) * 0.33, abs(across) * 0.95);
    color = hex > 0.4 ? vB.rgb : vA.rgb * (0.8 + 0.5 * step(0.0, cell + across * 0.3));
    cover *= step(hex, 0.52);
  } else if (style == 5.0) {
    float lick = texture2D(uStrokes, vec2(metres * 0.3 + vMore.w, rho * 0.22 - floor(uNow * 12.0) * 0.11)).r;
    float high = clamp(0.5 + across * 0.5, 0.0, 1.0);
    cover *= smoothstep(high - 0.12, high, lick);
    color = mix(vB.rgb, vA.rgb, smoothstep(0.2, 0.75, high));
  }
  if (vEdge.z > 0.0) cover *= step(fract(metres / (vEdge.z + vEdge.w)) * (vEdge.z + vEdge.w), vEdge.z);
  if (vArc.y < 6.28) cover *= turn <= vArc.y ? 1.0 : vArc.z;
  float cut = vMore.z * pow(t, 2.0) * 1.1;
  if (cut > 0.001) cover *= smoothstep(cut - 0.14, cut + 0.01, strokes);
  paint(color, cover * vA.w * lying(), add, vAt);
}
`;

export function createRings({ render, shared, capacity, limits, low, rng, clock }) {
  const segments = low ? 48 : 72;
  const geometry = gridGeometry(segments, 2);
  const pool = new Instances(geometry, capacity, VEC4S);
  const mesh = moduleMesh(render, geometry, shared.material({
    vertex, fragment, ground: true, offset: -3, defines: { SEGMENTS: segments.toFixed(1) },
  }), 20);
  const { data, stride } = pool;
  const rings = Array.from({ length: capacity }, (_, index) => ({ index, until: 0, held: false }));
  let highest = 0;

  function write(ring, o) {
    const k = ring.index * stride;
    const a = rgb(o.hex ?? '#ffffff');
    const b = rgb(o.to ?? o.hex ?? '#ffffff');
    const bright = o.bright ?? 1;
    const dim = o.dim ?? bright;
    const r = o.r ?? 1;
    const w = o.width ?? 0.1;
    data[k] = o.x;
    data[k + 1] = o.level ? o.y : (o.lift ?? 0.05);
    data[k + 2] = o.z;
    data[k + 4] = typeof r === 'number' ? r : r[0];
    data[k + 5] = typeof r === 'number' ? r : r[1];
    data[k + 6] = typeof w === 'number' ? w : w[0];
    data[k + 7] = typeof w === 'number' ? w : w[1];
    data[k + 8] = a[0] * bright;
    data[k + 9] = a[1] * bright;
    data[k + 10] = a[2] * bright;
    data[k + 11] = o.alpha ?? 1;
    data[k + 12] = b[0] * dim;
    data[k + 13] = b[1] * dim;
    data[k + 14] = b[2] * dim;
    data[k + 15] = o.add ?? 0;
    data[k + 17] = o.ease ?? 2.5;
    data[k + 18] = o.from ?? 0;
    data[k + 19] = o.arc ?? 7;
    data[k + 20] = o.toothEvery ?? 0;
    data[k + 21] = o.tooth ?? 0;
    data[k + 22] = o.dash ?? 0;
    data[k + 23] = o.gap ?? 0;
    data[k + 24] = STYLE[o.style ?? 'band'];
    data[k + 25] = o.level ? 1 : 0;
    data[k + 26] = o.erode ?? 0;
    data[k + 28] = o.rest ?? 0;
    data[k + 29] = o.spin ?? 0;
    pool.touch(ring.index);
  }

  function open(o, life, held) {
    const mine = (r) => r.index < limits.rings;
    let ring = rings.find((r) => mine(r) && r.until <= clock.now);
    ring ??= rings.filter((r) => mine(r) && !r.held).reduce((a, b) => (a && a.until < b.until ? a : b), null);
    if (!ring) return null;
    const delay = o.delay ?? 0;
    ring.held = held;
    ring.until = clock.now + delay + life;
    ring.serial = (ring.serial ?? 0) + 1;
    write(ring, o);
    const k = ring.index * stride;
    data[k + 3] = clock.now + delay;
    data[k + 16] = life;
    data[k + 27] = rng.next();
    highest = Math.max(highest, ring.index + 1);
    return ring;
  }

  return {
    capacity,

    /**
     * A ring that runs by itself. Options: x, z, r and width as a number or [from, to], life, hex, to
     * (second colour), bright, alpha, add, ease, erode, delay, style (band, shock, pool, pair, hex,
     * flames), from and arc (yaw, radians), toothEvery and tooth, dash and gap, lift; level with y for
     * a ring that does not follow the ground.
     */
    pulse: (o) => open(o, o.life ?? 0.4, false),

    /** A ring that its owner rewrites with `set` as often as it likes and ends with `end`. */
    hold(o) {
      const ring = open(o, 1e6, true);
      return {
        set(next) { if (ring?.held) write(ring, next); },
        end() {
          if (!ring?.held) return;
          ring.held = false;
          ring.until = 0;
          data[ring.index * stride + 16] = 0.001;
          pool.touch(ring.index);
        },
      };
    },

    update() {
      while (highest > 0 && rings[highest - 1].until <= clock.now) highest--;
      pool.flush();
      show(mesh, highest);
    },

    clear() {
      for (const ring of rings) {
        ring.held = false;
        ring.until = 0;
        data[ring.index * stride + 16] = 0.001;
      }
      highest = 0;
    },

    live: () => rings.reduce((n, r) => n + (r.until > clock.now ? 1 : 0), 0),
  };
}
