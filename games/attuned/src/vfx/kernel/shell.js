// Shells around a body: an ellipsoid with one pattern per element, lit from the feet up to a bright
// fill line. Also the frozen shell and plain spheres.
import * as THREE from 'three';
import { Instances, moduleMesh, rgb, show } from './shared.js';

export const PATTERN = Object.freeze({ frost: 0, fire: 1, storm: 2, stone: 3, void: 4, tide: 5, lifedeath: 6, ice: 7, sphere: 8 });

const vertex = /* glsl */ `
attribute vec4 i0; // feet, height
attribute vec4 i1; // radius, pattern, fill 0..1, seed
attribute vec4 i2; // colour of the bands, their strength
attribute vec4 i3; // colour of the fill line, its strength
attribute vec4 i4; // direction of the last hit, seconds since
attribute vec4 i5; // old level, its strength, share peeled off, flash
attribute vec4 i6; // number of bands, motion 0 or 1, opacity, swell
varying vec3 vUnit;
varying vec3 vNormal2;
varying vec3 vAt;
flat varying vec4 vShell;
flat varying vec4 vBand;
flat varying vec4 vLine;
flat varying vec4 vHit;
flat varying vec4 vState;
flat varying vec4 vMore;
void main() {
  vUnit = position;
  vec3 size = vec3(i1.x, i0.w * 0.5, i1.x) * (1.0 + i6.w);
  vAt = i0.xyz + vec3(0.0, i0.w * 0.5, 0.0) + position * size;
  vNormal2 = normalize(position / size);
  vShell = vec4(i1.x, i0.w, i1.y, i1.z);
  vBand = i2;
  vLine = i3;
  vHit = i4;
  vState = i5;
  vMore = vec4(i6.xyz, i1.w);
  gl_Position = i6.z <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec3 vUnit;
varying vec3 vNormal2;
varying vec3 vAt;
flat varying vec4 vShell;
flat varying vec4 vBand;
flat varying vec4 vLine;
flat varying vec4 vHit;
flat varying vec4 vState;
flat varying vec4 vMore;
vec2 hexEdge(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 cell = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - cell.xy * s, p - (cell.zw + 0.5) * s);
  vec4 near = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, cell.xy) : vec4(h.zw, cell.zw + 0.5);
  vec2 q = abs(near.xy);
  return vec2(max(dot(q, s * 0.5), q.x), hash2(near.zw));
}
void main() {
  float pattern = vShell.z;
  vec3 unit = normalize(vUnit);
  float level = unit.y * 0.5 + 0.5;
  float angle = atan(unit.x, unit.z);
  float around = angle * vShell.x;
  float high = level * vShell.y;
  float tick = floor(uNow * 12.0) * vMore.y;
  float now = uNow * vMore.y;
  vec3 eye = normalize(cameraPosition - vAt);
  float facing = abs(dot(vNormal2, eye));
  float rim = pow(1.0 - facing, 2.5);
  float back = gl_FrontFacing ? 1.0 : 0.45;
  float lines = 0.0;
  float body = 0.6 + 0.6 * rim;
  float strength = vBand.w;
  vec3 color = vBand.rgb;
  float add = 0.25;

  if (pattern < 0.5 || (pattern > 6.5 && pattern < 7.5)) {
    float scale = pattern < 0.5 ? 0.25 : 0.42;
    vec2 cell = hexEdge(vec2(around, high) / scale + vMore.w * 3.0);
    lines = smoothstep(0.43, 0.48, cell.x);
    body *= 0.5 + 1.1 * step(0.7, cell.y) + 0.5 * step(0.9, cell.y);
    color = mix(color, vec3(1.0, 1.05, 1.1), max(lines * 0.7, step(0.86, cell.y) * 0.6));
  } else if (pattern < 1.5) {
    float lick = texture2D(uStrokes, vec2(high * 0.16 - now * 0.13, around * 0.34 + vMore.w)).r;
    float lick2 = texture2D(uStrokes, vec2(high * 0.24 - now * 0.2, around * 0.5 + 0.4)).r;
    float tongue = smoothstep(0.5, 0.62, lick);
    lines = tongue * (0.6 + 0.4 * step(0.7, lick2));
    color = mix(color * vec3(0.85, 0.35, 0.2), mix(color, vec3(1.6, 1.35, 0.8), step(0.78, lick)), tongue);
    body *= 0.5;
  } else if (pattern < 2.5) {
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      float turn = angle + n * 2.0944 + (tick * 0.16) + vMore.w;
      float seg = turn * 3.5;
      float zig = mix(hash1(floor(seg) + n * 7.0 + tick), hash1(floor(seg) + 1.0 + n * 7.0 + tick), fract(seg));
      float at = (0.18 + 0.3 * n + 0.22 * (zig - 0.5)) * vShell.y * min(1.0, vShell.w + 0.15);
      float gap = abs(high - at);
      float on = step(0.45, fract(turn * 0.31831 * 0.5 + n * 0.31));
      lines = max(lines, (1.0 - smoothstep(0.018, 0.035, gap)) * on);
      body += (1.0 - smoothstep(0.0, 0.3, gap)) * on * 0.8;
    }
    color = mix(vec3(0.16, 0.12, 0.55), color, 0.35 + lines);
    color = mix(color, vec3(1.8, 1.7, 1.1), lines);
    lines *= 1.6;
  } else if (pattern < 3.5) {
    vec2 brick = vec2(around / 0.7 + floor(high / 0.5) * 0.5, high / 0.5);
    vec2 f = abs(fract(brick) - 0.5);
    lines = step(0.46, max(f.x, f.y)) * 0.6;
    body *= 0.45 + 0.5 * texture2D(uStrokes, vec2(around, high) * 0.4).r;
  } else if (pattern < 4.5) {
    color = mix(vec3(0.02, 0.008, 0.035), mix(color, vec3(1.2, 1.05, 1.3), step(0.8, rim)), smoothstep(0.32, 0.55, rim));
    lines = smoothstep(0.32, 0.55, rim) * 1.4;
    body = 0.85;
    add = 0.0;
  } else if (pattern < 5.5) {
    float film = texture2D(uStrokes, vec2(high * 0.2 + now * 0.22, around * 0.45 + vMore.w)).r;
    float ripple = sin(high * 11.0 + now * 7.0 + film * 6.0);
    lines = smoothstep(0.76, 0.84, film) + step(0.92, ripple) * 0.5;
    color = mix(color, vec3(0.8, 0.94, 0.84), clamp(lines, 0.0, 1.0));
    body *= 0.9;
  } else if (pattern < 6.5) {
    float row = high / 0.27;
    float best = 0.0;
    float shade = 0.0;
    // Tips point down and lie over the row below, like a folded wing.
    for (int i = 1; i >= 0; i--) {
      float r = floor(row) + float(i);
      float x = around / 0.23 + mod(r, 2.0) * 0.5;
      float down = (r + 1.0 - row) * 0.5;
      float k = max(0.0, (down - 0.3) / 0.7);
      float side = (fract(x) - 0.5) * 2.0 / max(sqrt(max(0.0, 1.0 - k * k)), 0.001);
      if (best < 0.5 && k < 1.0 && abs(side) < 1.0) {
        best = 1.0;
        float barb = texture2D(uStrokes, vec2(down * 0.35 + abs(side) * 0.2, hash1(floor(x) + r * 13.0) + side * 0.06)).r;
        shade = mix(0.3, 1.0, smoothstep(0.15, 0.75, down)) * (0.84 + 0.22 * step(0.5, barb));
        lines = max(smoothstep(0.86, 0.94, abs(side)), 1.0 - smoothstep(0.03, 0.07, abs(side)));
      }
    }
    color = mix(vec3(0.2, 0.15, 0.13), vec3(1.02, 0.94, 0.78), shade);
    color = mix(color, vec3(0.42, 0.3, 0.18), lines * 0.6);
    body = best * 2.6;
    add = 0.0;
  } else {
    lines = smoothstep(0.35, 0.6, rim);
    body *= 0.7;
  }

  float below = 1.0 - smoothstep(-0.004, 0.004, level - vShell.w);
  float bands = vMore.x > 0.0 ? fract(level * vMore.x) : 0.5;
  float seam = vMore.x > 0.0 ? 1.0 - smoothstep(0.02, 0.05, min(bands, 1.0 - bands)) : 0.0;
  float peel = 1.0;
  if (vState.z > 0.0) {
    float strip = hash1(floor(angle * 4.5) + 3.0);
    peel = step(vState.z * 1.4, strip + (1.0 - level) * 0.4);
    color = mix(color, vec3(1.3), step(abs(vState.z * 1.4 - strip - (1.0 - level) * 0.4), 0.06));
  }
  float cover = below * peel * (min(1.0, strength * 3.4) * min(1.0, lines) + strength * body * (1.0 - min(1.0, lines))) * back;
  cover *= 1.0 - seam * 0.6;
  // A hit runs over the shell as a ring and lights the bands behind it.
  if (vHit.w < 0.4) {
    float gap = acos(clamp(dot(unit, vHit.xyz), -1.0, 1.0)) * vShell.x;
    float ring = 1.0 - smoothstep(0.05, 0.14, abs(gap - vHit.w * 3.2));
    float glow = (1.0 - smoothstep(0.0, 0.9, gap)) * (1.0 - vHit.w / 0.4);
    color = mix(color, vLine.rgb * 1.7, max(ring, glow * 0.6));
    cover = max(cover, below * max(ring, glow * 0.8) * (1.0 - vHit.w / 0.4));
  }
  float line = 1.0 - smoothstep(0.018, 0.034, abs(level - vShell.w) * vShell.y);
  float old = (1.0 - smoothstep(0.014, 0.03, abs(level - vState.x) * vShell.y)) * vState.y;
  line = max(line * vLine.w * step(0.001, vShell.w), old);
  color = mix(color, vLine.rgb * 1.6, line);
  cover = max(cover, line);
  color = mix(color, vec3(1.7), vState.w * 0.9);
  cover = max(cover, below * vState.w * 0.85);
  paint(color, clamp(cover, 0.0, 1.0) * vMore.z * smoothstep(0.7, 2.0, distance(cameraPosition, vAt)) * attunedDepth(), add, vAt);
}
`;

const STRIDE = 28;

export function createShells({ render, shared, capacity, limits, low, rng }) {
  const ball = new THREE.SphereGeometry(1, low ? 18 : 28, low ? 12 : 20);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', ball.attributes.position);
  geometry.setIndex(ball.index);
  const pool = new Instances(geometry, capacity, STRIDE / 4);
  const mesh = moduleMesh(render, geometry, shared.material({ vertex, fragment }), 30);
  const used = new Array(capacity).fill(false);
  let highest = 0;

  return {
    capacity,

    /**
     * A shell its owner redraws with `set`: { x, y, z (feet), h, r, pattern, fill, hex, strength, line
     * (hex), lineStrength, hit [x, y, z] and hitAge, old and oldStrength, peel, flash, bands, still,
     * alpha, swell }.
     */
    take() {
      const index = used.indexOf(false);
      if (index < 0 || index >= limits.shells) return null;
      used[index] = true;
      highest = Math.max(highest, index + 1);
      const k = index * STRIDE;
      const { data } = pool;
      const seed = rng.next();
      let open = true;
      return {
        set(o) {
          if (!open) return;
          const a = rgb(o.hex);
          const b = rgb(o.line ?? o.hex);
          data[k] = o.x;
          data[k + 1] = o.y;
          data[k + 2] = o.z;
          data[k + 3] = o.h;
          data[k + 4] = o.r;
          data[k + 5] = PATTERN[o.pattern];
          data[k + 6] = o.fill;
          data[k + 7] = seed;
          data[k + 8] = a[0];
          data[k + 9] = a[1];
          data[k + 10] = a[2];
          data[k + 11] = o.strength;
          data[k + 12] = b[0];
          data[k + 13] = b[1];
          data[k + 14] = b[2];
          data[k + 15] = o.lineStrength ?? 0;
          data[k + 16] = o.hit ? o.hit[0] : 0;
          data[k + 17] = o.hit ? o.hit[1] : 1;
          data[k + 18] = o.hit ? o.hit[2] : 0;
          data[k + 19] = o.hit ? o.hitAge : 9;
          data[k + 20] = o.old ?? 0;
          data[k + 21] = o.oldStrength ?? 0;
          data[k + 22] = o.peel ?? 0;
          data[k + 23] = o.flash ?? 0;
          data[k + 24] = o.bands ?? 0;
          data[k + 25] = o.still ? 0 : 1;
          data[k + 26] = o.alpha ?? 1;
          data[k + 27] = o.swell ?? 0;
          pool.touch(index);
        },
        end() {
          if (!open) return;
          open = false;
          used[index] = false;
          data[k + 26] = 0;
          pool.touch(index);
        },
      };
    },

    update() {
      while (highest > 0 && !used[highest - 1]) highest--;
      pool.flush();
      show(mesh, highest);
    },

    live: () => used.reduce((n, u) => n + (u ? 1 : 0), 0),
  };
}
