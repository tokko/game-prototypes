// Standing walls, bent around a middle or straight: the Bulwark's seven plates, a wave with a foam
// crest, and a wall of light.
import * as THREE from 'three';
import { clamp } from '../../core/math.js';
import { gridGeometry, Instances, moduleMesh, rgb, show } from './shared.js';

const STYLE = Object.freeze({ plates: 0, wave: 1, light: 2 });
const STRIDE = 24;

const vertex = /* glsl */ `
attribute vec4 i0; // middle at the ground, height
attribute vec4 i1; // radius (0 = straight), half angle or half length, yaw, raised 0..1
attribute vec4 i2; // colour, opacity
attribute vec4 i3; // rim colour, add
attribute vec4 i4; // style, crust 0..1, white 0..1, seed
attribute vec4 i5; // struck plate, seconds since, crumbled 0..1, lean
varying vec2 vUv;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vWall;
flat varying vec4 vMore;
varying vec4 vSize;
varying vec3 vAt;
const float STEP[7] = float[7](0.7, 0.8, 0.9, 1.0, 0.9, 0.8, 0.7);
void main() {
  float s = position.x * 2.0 - 1.0;
  float plate = min(6.0, floor(position.x * 7.0));
  float angle = i1.z + (i1.x > 0.0 ? s * i1.y : 0.0);
  vec3 out_ = vec3(sin(angle), 0.0, cos(angle));
  vec3 along = vec3(cos(i1.z), 0.0, -sin(i1.z));
  vec3 at = i0.xyz + (i1.x > 0.0 ? out_ * i1.x : along * s * i1.y);
  at.y = groundAt(at.xz) - 0.05;
  float tall = i0.w;
  if (i4.x < 0.5) {
    // The middle plate shoots up first; neighbours stand a hand apart like shields in a row.
    float late = abs(plate - 3.0) / 3.0;
    tall *= STEP[int(plate)] * clamp(i1.w * 2.0 - late, 0.0, 1.0);
    at += out_ * (mod(plate, 2.0) * 0.07);
  } else {
    tall *= i1.w;
  }
  at.y += position.y * tall;
  at += (i1.x > 0.0 ? out_ : vec3(sin(i1.z), 0.0, cos(i1.z))) * i5.w * position.y * position.y;
  vAt = at;
  vUv = position.xy;
  vA = i2;
  vB = i3;
  vWall = i4;
  vMore = i5;
  vSize = vec4(i1.x > 0.0 ? 2.0 * i1.y * i1.x : 2.0 * i1.y, tall, i1.w, 0.0);
  gl_Position = i2.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec2 vUv;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vWall;
flat varying vec4 vMore;
varying vec4 vSize;
varying vec3 vAt;
void main() {
  float metres = vUv.x * vSize.x;
  float high = vUv.y * vSize.y;
  float strokes = texture2D(uStrokes, vec2(high * 0.16, metres * 0.5) + vWall.w).r;
  float fine = texture2D(uStrokes, vec2(metres, high) * 0.55 + vWall.w).g;
  vec3 color = vA.rgb;
  float cover;
  float add = vB.w;
  if (vWall.x < 0.5) {
    float plate = min(6.0, floor(vUv.x * 7.0));
    float width = vSize.x / 7.0;
    float x = (fract(vUv.x * 7.0) - 0.5) * width;
    // The top of a plate is cut like a crown's point.
    float top = vSize.y - abs(x) * 0.42 - high;
    float side = width * 0.5 - 0.018 - abs(x);
    float edge = min(top, side);
    float px = fwidth(edge);
    cover = smoothstep(-px, px, edge);
    float rim = 1.0 - smoothstep(0.035, 0.055, edge);
    float inlay = (1.0 - smoothstep(0.006, 0.014, abs(edge - 0.12))) * 0.8;
    color *= 0.74 + 0.42 * step(0.4, strokes) + 0.18 * step(0.72, strokes);
    color = mix(color, vB.rgb * 0.75, inlay);
    if (plate == 3.0) {
      vec2 p = vec2(x, high - vSize.y * 0.6);
      float d = length(p);
      float ray = step(0.55, fract(atan(p.x, p.y) * 1.9099));
      float disc = 1.0 - smoothstep(0.125, 0.135, d);
      disc = max(disc, (1.0 - smoothstep(0.012, 0.02, abs(d - 0.17))) + ray * step(0.17, d) * (1.0 - smoothstep(0.23, 0.24, d)));
      color = mix(color, vec3(1.9, 1.55, 0.8), clamp(disc, 0.0, 1.0));
    }
    // The crust creeps in from the outer plates and up from the ground.
    float outer = abs(plate - 3.0) / 3.0;
    float cold = vWall.y * 2.1 - (1.0 - outer) * 0.75 - vUv.y * 0.3 + (fine - 0.5) * 0.35;
    float crust = smoothstep(0.02, 0.08, cold);
    vec3 cinder = mix(vec3(0.022, 0.014, 0.02), vec3(0.06, 0.04, 0.045), step(0.6, strokes));
    float vein = smoothstep(0.7, 0.76, fine) * (1.0 - clamp(cold, 0.0, 1.0));
    color = mix(color, mix(cinder, vB.rgb * 1.6, vein), crust);
    cover *= mix(vA.w, 1.0, max(crust, rim));
    color = mix(color, vB.rgb * mix(1.9, 0.9, crust * 0.7), rim);
    color = mix(color, vec3(1.0, 0.8, 0.42) * (0.86 + 0.3 * step(0.5, strokes)), vWall.z * (1.0 - rim) * (1.0 - inlay) * 0.7);
    if (plate == vMore.x && vMore.y < 0.35) color = mix(color, vec3(2.4, 1.9, 1.0), (1.0 - vMore.y / 0.35) * 0.9);
    cover *= smoothstep(vMore.z * 1.15 - 0.14, vMore.z * 1.15 + 0.01, fine);
  } else if (vWall.x < 1.5) {
    float crest = vSize.y * (0.86 + 0.14 * strokes) - high;
    cover = smoothstep(0.0, 0.05, crest) * vA.w;
    float run = texture2D(uStrokes, vec2(high * 0.3 - uNow * 0.7, metres * 0.4)).r;
    color = mix(color, vB.rgb, step(crest, 0.18) + step(0.74, run) * 0.6);
    cover *= smoothstep(0.0, 0.06, min(vUv.x, 1.0 - vUv.x) + strokes * 0.04);
  } else {
    float up = vUv.y;
    float run = texture2D(uStrokes, vec2(high * 0.09 - uNow * 0.25, metres * 0.35 + vWall.w)).r;
    cover = vA.w * smoothstep(up - 0.1, up + 0.1, run) * (1.0 - up * 0.6);
    color = mix(vB.rgb, vA.rgb, smoothstep(0.0, 0.12, up));
  }
  paint(color, cover * attunedDepth(), add, vAt);
}
`;

export function createWalls({ render, shared, capacity, limits, low, rng }) {
  const geometry = gridGeometry(low ? 28 : 56, 4);
  split(geometry, 7);
  const pool = new Instances(geometry, capacity, STRIDE / 4);
  const mesh = moduleMesh(render, geometry, shared.material({ vertex, fragment, ground: true }), 32);
  const used = new Array(capacity).fill(false);
  let highest = 0;

  return {
    capacity,

    /**
     * A wall its owner redraws with `set`: { x, y, z, h, r (0 = straight), half (angle or metres), yaw,
     * raised, hex, alpha, rim (hex), add, style (plates, wave, light), crust, white, struck, struckAge,
     * crumbled, lean }.
     */
    take() {
      const index = used.indexOf(false);
      if (index < 0 || index >= limits.walls) return null;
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
          const b = rgb(o.rim ?? o.hex);
          data[k] = o.x;
          data[k + 1] = o.y;
          data[k + 2] = o.z;
          data[k + 3] = o.h;
          data[k + 4] = o.r ?? 0;
          data[k + 5] = o.half;
          data[k + 6] = o.yaw;
          data[k + 7] = o.raised ?? 1;
          data[k + 8] = a[0] * (o.bright ?? 1);
          data[k + 9] = a[1] * (o.bright ?? 1);
          data[k + 10] = a[2] * (o.bright ?? 1);
          data[k + 11] = o.alpha ?? 1;
          data[k + 12] = b[0];
          data[k + 13] = b[1];
          data[k + 14] = b[2];
          data[k + 15] = o.add ?? 0;
          data[k + 16] = STYLE[o.style ?? 'light'];
          data[k + 17] = o.crust ?? 0;
          data[k + 18] = o.white ?? 0;
          data[k + 19] = seed;
          data[k + 20] = o.struck ?? -1;
          data[k + 21] = o.struckAge ?? 9;
          data[k + 22] = o.crumbled ?? 0;
          data[k + 23] = o.lean ?? 0;
          pool.touch(index);
        },
        end() {
          if (!open) return;
          open = false;
          used[index] = false;
          data[k + 11] = 0;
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

/** Gives every quad corners of its own, pulled a hair inside its plate. */
function split(geometry, parts) {
  const old = geometry.attributes.position;
  const index = geometry.index.array;
  const position = new Float32Array(index.length * 3);
  for (let i = 0; i < index.length; i += 6) {
    let middle = 0;
    for (let n = 0; n < 6; n++) middle += old.getX(index[i + n]) / 6;
    const plate = Math.floor(middle * parts);
    for (let n = 0; n < 6; n++) {
      const at = (i + n) * 3;
      position[at] = clamp(old.getX(index[i + n]), plate / parts + 1e-5, (plate + 1) / parts - 1e-5);
      position[at + 1] = old.getY(index[i + n]);
    }
  }
  geometry.setIndex(null);
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
}
