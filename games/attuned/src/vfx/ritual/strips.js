// Everything that follows a drawn line: the line itself, cracks in the ground, and walls that stand on
// it and travel (waves, snow, fire, leaves). The points of a strip are one row of a texture.
import * as THREE from 'three';
import { gridGeometry } from '../kernel/shared.js';
import { createPool, NOISE, paintInto } from './gear.js';

export const STRIP = Object.freeze({ line: 0, fissure: 1, wave: 2, snow: 3, fire: 4, leaves: 5, light: 6, band: 7, dust: 8 });
const POINTS = 128;
const CAPACITY = 10;

const vertex = /* glsl */ `
uniform highp sampler2D uLine;
attribute vec4 i0; // row, points, kind, seed
attribute vec4 i1; // half width or height (m), shift along the outward side, lean, share of the length shown
attribute vec4 i2; // first colour, opacity
attribute vec4 i3; // second colour, add
attribute vec4 i4; // third colour, 1 = tapers to both ends
attribute vec4 i5; // length, outward sign, open or heat 0..1, worn 0..1
varying vec4 vUv;
varying vec3 vAt;
flat varying vec4 vKind;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vC;
flat varying vec4 vMore;
vec4 point(float i) { return texelFetch(uLine, ivec2(int(clamp(i, 0.0, i0.y - 1.0)), int(i0.x)), 0); }
void main() {
  float u = position.x;
  float i = u * (i0.y - 1.0);
  float a = floor(i);
  vec4 here = mix(point(a), point(a + 1.0), i - a);
  vec2 along = point(a + 2.0).xy - point(a - 1.0).xy;
  along = length(along) > 1e-5 ? normalize(along) : vec2(0.0, 1.0);
  vec2 out_ = vec2(-along.y, along.x) * i5.y;
  float v = position.y;
  bool standing = i0.z > 1.5 && i0.z < 6.5 || i0.z > 7.5;
  float ends = i4.w > 0.5 ? smoothstep(0.0, 0.16, min(u, 1.0 - u)) : 1.0;
  vec3 at;
  float tall = i1.x;
  if (standing) {
    tall *= 0.25 + 0.75 * ends;
    tall *= 0.9 + 0.1 * sin(here.z * 0.9 + uNow * 2.0);
    // A wave stands hollow: its foot drags, its crest hangs over.
    float over = i0.z < 2.5 ? i1.z * (v * v * 1.25 - 0.35 * sin(v * 3.14159)) : i1.z * v * v;
    vec2 xz = here.xy + out_ * (i1.y * mix(0.72, 1.0, ends) + over * tall);
    at = vec3(xz.x, groundAt(xz) - 0.1 + v * tall * (i0.z < 2.5 ? 1.0 - 0.12 * v * v : 1.0), xz.y);
  } else {
    float side = v * 2.0 - 1.0;
    vec2 xz = here.xy + out_ * (i1.y + side * i1.x * (i0.z > 0.5 && i0.z < 1.5 ? ends : 1.0));
    at = vec3(xz.x, groundAt(xz) + 0.035, xz.y);
  }
  vUv = vec4(here.z, v, u, tall);
  vAt = at;
  vKind = i0;
  vA = i2;
  vB = i3;
  vC = i4;
  vMore = vec4(i5.x, i5.z, i5.w, i1.w);
  gl_Position = i2.w <= 0.0 || i0.y < 1.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec4 vUv;
varying vec3 vAt;
flat varying vec4 vKind;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vC;
flat varying vec4 vMore;
${NOISE}
void main() {
  float kind = vKind.z;
  float seed = vKind.w;
  float s = vUv.x;
  float v = vUv.y;
  float high = v * vUv.w;
  float heat = vMore.y;
  vec3 color = vA.rgb;
  float cover = 1.0;
  float add = vB.w;
  float soft = attunedDepth();
  if (kind < 0.5) {
    float x = abs(v * 2.0 - 1.0);
    float flow = brush(vec2(s * 0.16 - uNow * 0.55, v * 0.14 + seed));
    float grain = brush(vec2(s * 0.7 - uNow * 0.3, v * 0.5 + seed));
    float core = 1.0 - smoothstep(0.1, 0.17 + 0.05 * grain, x);
    float body = 1.0 - smoothstep(0.2 + 0.14 * flow, 0.34 + 0.16 * flow, x);
    float glow = pow(max(0.0, 1.0 - x), 2.4) * 0.5;
    // The last of the ink runs out thin.
    float left = smoothstep(vMore.w + 0.001, vMore.w - 0.03, vUv.z);
    color = mix(vB.rgb, vA.rgb, body);
    color = mix(color, vC.rgb * 1.7, core);
    cover = max(max(body * (0.75 + 0.4 * flow), core), glow) * left;
    add = mix(0.95, 0.25, max(core, body));
    soft = lying();
  } else if (kind < 1.5) {
    float x = abs(v * 2.0 - 1.0);
    float jag = brush(vec2(s * 0.21 + seed, 0.3)) * 0.5 + brush(vec2(s * 0.83 + seed, 0.7)) * 0.35;
    float wide = heat * (0.35 + 0.75 * jag);
    float lip = 1.0 - smoothstep(wide - 0.05, wide + 0.05, x);
    float deep = 1.0 - smoothstep(0.0, wide * 0.75, x);
    float boil = brush(vec2(s * 0.3, v * 0.6 - uNow * 0.12));
    color = mix(vB.rgb * 0.5, mix(vA.rgb, vC.rgb * 1.5, step(0.62, boil)), deep);
    color = mix(vec3(0.01, 0.007, 0.012), color, smoothstep(0.05, 0.5, deep));
    float glow = exp(-max(0.0, x - wide) * 5.0) * 0.55 * heat;
    add = mix(1.0, 0.1, lip);
    color = mix(vA.rgb, color, lip);
    cover = max(lip, glow) * step(vUv.z, vMore.w);
    soft = lying();
  } else if (kind < 2.5) {
    // A wall of water: deep at the foot, light where it is thin, torn white at the crest.
    float pull = brush(vec2(s * 0.085 + seed, v * 0.5 - uNow * 0.5));
    float line_ = brush(vec2(s * 0.3 + seed * 3.0, high * 0.07 - uNow * 0.8));
    color = mix(vB.rgb, vA.rgb, smoothstep(0.15, 0.85, v + (pull - 0.5) * 0.5));
    color = mix(color, vA.rgb * 1.7 + 0.05, smoothstep(0.55, 0.9, v) * step(0.45, line_) * 0.7);
    float streak = step(0.7, line_) * smoothstep(0.1, 0.5, v);
    float crest = smoothstep(0.8, 0.86, v + (pull - 0.5) * 0.28 + (line_ - 0.5) * 0.1);
    float foot = smoothstep(0.1, 0.04, v - (line_ - 0.4) * 0.12);
    color = mix(color, vC.rgb, clamp(streak * 0.55 + crest + foot * 0.8, 0.0, 1.0));
    float top = brush(vec2(s * 0.22 - uNow * 0.3, seed + 0.4));
    cover = 1.0 - smoothstep(0.9, 0.93, v + (1.0 - top) * 0.16 - 0.04);
    cover *= 0.96;
  } else if (kind < 3.5) {
    float drift = brush(vec2(s * 0.05 - uNow * 0.5, v * 0.6 - uNow * 0.1 + seed));
    float fine = brush(vec2(s * 0.19 - uNow * 1.3, v * 1.4 + seed));
    color = mix(vB.rgb, vA.rgb, smoothstep(0.3, 0.7, drift * 0.6 + fine * 0.3 + v * 0.25));
    color = mix(color, vC.rgb * 1.3, step(0.74, fine));
    cover = smoothstep(v * 0.95 - 0.08, v * 0.95 + 0.06, drift * 0.7 + fine * 0.3 + 0.12);
    if (heat > 0.0) color = mix(color, vC.rgb * 1.8, heat * step(0.4, drift));
  } else if (kind < 4.5) {
    float lick = brush(vec2(s * 0.13 + seed, high * 0.07 - uNow * 0.9));
    float lick2 = brush(vec2(s * 0.33 + seed, high * 0.13 - uNow * 1.4));
    float edge = v * 1.05 + (1.0 - lick) * 0.5 - lick2 * 0.15;
    cover = 1.0 - smoothstep(0.78, 0.86, edge);
    color = edge < 0.34 ? vC.rgb * 1.5 : edge < 0.6 ? vA.rgb * 1.15 : vB.rgb;
  } else if (kind < 5.5) {
    // A wind of leaves: each cell is one leaf that turns as it flies.
    float best = 0.0;
    color = vB.rgb * 0.4;
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      vec2 at = vec2(s * (0.9 + n * 0.45) - uNow * (5.0 + n * 2.0), high * (1.0 + n * 0.4) + sin(s * 0.35 + uNow * 2.0 + n) * 1.2 + n * 3.7);
      vec2 id = floor(at);
      if (hash2(id + n) > 0.92 - v * v * 0.75) continue;
      float turn = hash2(id + 1.0) * 6.28 + uNow * (3.0 + 4.0 * hash2(id + 2.0));
      vec2 p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * (fract(at) - 0.5);
      float flip = 0.45 + 0.55 * abs(cos(turn * 0.7));
      float leaf = length(p * vec2(3.1 / flip, 1.45)) + abs(p.x) * 0.5;
      if (leaf > 0.64) continue;
      vec3 tone = mix(vA.rgb, vB.rgb, hash2(id + 3.0));
      color = mix(tone, vC.rgb, step(0.84, hash2(id + 6.0))) * (0.7 + 0.5 * flip) * (abs(p.x) < 0.025 ? 1.4 : 1.0);
      best = 1.0;
    }
    float haze = brush(vec2(s * 0.06 - uNow * 0.7, v * 0.5 + seed)) * (1.0 - v) * 0.55;
    cover = max(best, haze);
  } else if (kind < 6.5) {
    float ray = brush(vec2(s * 0.16 + seed, high * 0.03 - uNow * 0.12));
    float fine = brush(vec2(s * 0.45 + seed, high * 0.07 - uNow * 0.3));
    cover = smoothstep(v - 0.14, v + 0.12, ray * 0.7 + fine * 0.35) * (1.0 - v * 0.7);
    color = mix(vC.rgb * 1.3, vA.rgb, smoothstep(0.0, 0.16, v));
    color = mix(color, vB.rgb, smoothstep(0.45, 1.0, v));
  } else if (kind < 7.5) {
    // Cross hatches to both sides of a line.
    float x = v * 2.0 - 1.0;
    float tick = abs(fract(s / 1.2) - 0.5) * 1.2;
    float grain = brush(vec2(s * 0.3, v * 0.7));
    cover = (1.0 - smoothstep(0.045, 0.075 + fwidth(s), tick)) * (0.4 + 0.4 * grain);
    cover = max(cover, smoothstep(0.95, 0.975, abs(x)) * 0.8);
    soft = lying();
  } else {
    float roll = brush(vec2(s * 0.045 + seed, v * 0.35 - uNow * 0.12));
    float fine = brush(vec2(s * 0.14 - uNow * 0.1, v * 0.8 - uNow * 0.2 + seed));
    color = mix(vB.rgb, vA.rgb, smoothstep(0.3, 0.62, roll * 0.7 + fine * 0.2 + v * 0.3));
    color = mix(color, vC.rgb, smoothstep(0.66, 0.74, roll * 0.7 + fine * 0.3) * v);
    cover = smoothstep(v * 0.9 - 0.06, v * 0.9 + 0.1, roll * 0.75 + fine * 0.25 + 0.08) * 0.9;
  }
  float worn = vMore.z;
  if (worn > 0.0) cover *= smoothstep(worn * 1.14 - 0.14, worn * 1.14 + 0.01, brush(vec2(s * 0.11, v * 0.6 + seed)));
  if (kind > 1.5 && vMore.w < 1.0) cover *= smoothstep(vMore.w + 0.02, vMore.w - 0.02, vUv.z);
  paint(color, clamp(cover, 0.0, 1.0) * vA.w * soft, add, vAt);
}
`;

export function createStrips(gear, low) {
  const points = new Float32Array(POINTS * CAPACITY * 4);
  const texture = new THREE.DataTexture(points, POINTS, CAPACITY, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  const rows = Array.from({ length: CAPACITY }, () => ({ count: 0, length: 0 }));
  const pool = createPool({
    render: gear.render, geometry: gridGeometry(low ? 64 : 127, low ? 5 : 9), capacity: CAPACITY, vec4s: 6, order: 24, alpha: 11,
    material: gear.material({ vertex, fragment, ground: true, offset: -3, uniforms: { uLine: { value: texture } } }),
    write(data, k, o, row) {
      data[k] = row;
      data[k + 1] = rows[row].count;
      data[k + 2] = STRIP[o.kind];
      data[k + 3] = o.seed ?? 0.3;
      data[k + 4] = o.size;
      data[k + 5] = o.shift ?? 0;
      data[k + 6] = o.lean ?? 0;
      data[k + 7] = o.shown ?? 1;
      const bright = o.bright ?? 1;
      paintInto(data, k + 8, o.hex, bright, o.alpha ?? 1);
      paintInto(data, k + 12, o.to ?? o.hex, bright, o.add ?? 0);
      paintInto(data, k + 16, o.hot ?? '#ffffff', 1, o.taper ? 1 : 0);
      data[k + 20] = rows[row].length;
      data[k + 21] = o.outward ?? 1;
      data[k + 22] = o.heat ?? 1;
      data[k + 23] = o.worn ?? 0;
    },
  });

  return {
    ...pool,
    take() {
      const item = pool.take();
      if (!item) return null;
      const row = rows[item.index];
      row.count = 0;
      return {
        ...item,
        /** Lays the strip along the first `count` points of a flat [x, z, ...] line, evenly spaced. */
        follow(line, count, closed = false) {
          const n = closed ? count + 1 : count;
          const at = (i) => (i % count) * 2;
          let length = 0;
          for (let i = 1; i < n; i++) length += Math.hypot(line[at(i)] - line[at(i - 1)], line[at(i) + 1] - line[at(i - 1) + 1]);
          const base = item.index * POINTS * 4;
          const steps = n < 2 ? 0 : Math.min(POINTS, Math.max(2, Math.ceil(length / 0.3)));
          let from = 1;
          let passed = 0;
          for (let i = 0; i < steps; i++) {
            const goal = (i / (steps - 1)) * length;
            let piece = Math.hypot(line[at(from)] - line[at(from - 1)], line[at(from) + 1] - line[at(from - 1) + 1]);
            while (from < n - 1 && passed + piece < goal) {
              passed += piece;
              from++;
              piece = Math.hypot(line[at(from)] - line[at(from - 1)], line[at(from) + 1] - line[at(from - 1) + 1]);
            }
            const t = piece > 1e-6 ? Math.min(1, (goal - passed) / piece) : 0;
            const k = base + i * 4;
            points[k] = line[at(from - 1)] + (line[at(from)] - line[at(from - 1)]) * t;
            points[k + 1] = line[at(from - 1) + 1] + (line[at(from) + 1] - line[at(from - 1) + 1]) * t;
            points[k + 2] = goal;
          }
          row.count = steps;
          row.length = length;
          texture.needsUpdate = true;
        },
      };
    },
  };
}
