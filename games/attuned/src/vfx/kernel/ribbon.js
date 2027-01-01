// Ribbons: strips of up to 32 points for trails, whips, ropes and threads. The points live in one
// texture; each ribbon is an instance that reads its row.
import * as THREE from 'three';
import { gridGeometry, Instances, moduleMesh, rgb, show } from './shared.js';

const POINTS = 32;
const STYLE = Object.freeze({ streak: 0, flame: 1, thread: 2, water: 3, smoke: 4, feather: 5, dots: 6 });
const FACE = Object.freeze({ camera: 0, flat: 1, wall: 2 });

const vertex = /* glsl */ `
uniform highp sampler2D uPoints;
attribute vec4 i0; // row, points, style, facing
attribute vec4 i1; // head colour, add
attribute vec4 i2; // tail colour, opacity
attribute vec4 i3; // seed, erosion, length, birth
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vStyle;
flat varying float vKind;
varying vec4 vMore;
varying vec3 vAt;
vec4 point(float i) { return texelFetch(uPoints, ivec2(int(clamp(i, 0.0, i0.y - 1.0)), int(i0.x)), 0); }
void main() {
  float i = position.x * ${(POINTS - 1).toFixed(1)};
  vec4 here = point(i);
  vec3 along = point(i - 1.0).xyz - point(i + 1.0).xyz;
  vec3 eye = cameraPosition - here.xyz;
  vec3 side = i0.w == 2.0 ? vec3(0.0, 1.0, 0.0) : cross(along, i0.w == 1.0 ? vec3(0.0, 1.0, 0.0) : eye);
  float len = length(side);
  side = len > 1e-5 ? side / len : vec3(0.0);
  float across = position.y * 2.0 - 1.0;
  vAt = here.xyz + side * across * here.w;
  float u = min(i, i0.y - 1.0) / max(1.0, i0.y - 1.0);
  vUv = vec2(u, across);
  vColor = mix(i1.rgb, i2.rgb, u);
  vKind = i0.z;
  vStyle = vec4(0.0, i1.w, i2.w * smoothstep(0.6, 1.8, length(eye)), i3.y);
  vMore = vec4(i3.x, i3.z, here.w, uNow - i3.w);
  gl_Position = i > i0.y - 0.5 && i0.y < 1.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vStyle;
flat varying float vKind;
varying vec4 vMore;
varying vec3 vAt;
void main() {
  float u = vUv.x;
  float v = abs(vUv.y);
  float metres = u * vMore.y;
  float tick = floor(uNow * 12.0);
  float cut = vStyle.w * mix(0.05, 1.05, pow(u, 1.4));
  vec3 color = vColor;
  float cover;
  float add = vStyle.y;
  if (vKind == 1.0) {
    // Tongues lick backwards from the head: three flat tones, the edge torn by the brush.
    vec2 at = vec2(metres * 0.32 - vMore.w * 1.3 + hash1(tick + vMore.x) * 0.15, vUv.y * 0.16 + vMore.x * 7.0);
    float lick = texture2D(uStrokes, at).r;
    float edge = v + (1.0 - lick) * (0.3 + 0.4 * u);
    cover = 1.0 - smoothstep(0.93, 1.0, edge);
    float hot = edge + u * 0.55;
    vec3 deep = color * vec3(0.5, 0.13, 0.1);
    color = hot < 0.5 ? mix(color, vec3(1.7, 1.3, 0.5), 0.8) : hot < 0.9 ? color * 0.78 : deep;
    add *= hot < 0.92 ? 1.0 : 0.3;
  } else if (vKind == 2.0) {
    cover = (1.0 - smoothstep(0.2, 1.0, v)) * (1.0 - u * u);
  } else if (vKind == 3.0) {
    float run = texture2D(uStrokes, vec2(metres * 0.25 - vMore.w * 1.6, vUv.y * 0.12 + vMore.x)).r;
    float foam = step(0.72, v + (run - 0.5) * 0.5);
    float gloss = step(0.8, run) * step(v, 0.6);
    color = mix(color, vec3(0.78, 0.9, 0.8), max(foam, gloss * 0.7));
    cover = 1.0 - smoothstep(0.86, 1.0, v + (1.0 - run) * 0.2 * (0.4 + u));
  } else if (vKind == 5.0) {
    // A feather: a bright quill and barbs that slant backwards.
    float barb = texture2D(uStrokes, vec2(metres * 0.9 + v * 0.35, v * 0.08 + vMore.x)).r;
    float edge = v + (1.0 - barb) * 0.3;
    cover = 1.0 - smoothstep(0.92, 1.0, edge);
    color = v < 0.1 ? color * 1.5 : mix(color, color * vec3(0.75, 0.35, 0.22), smoothstep(0.35, 0.95, edge + u * 0.35));
  } else if (vKind == 6.0) {
    // Round dots, one every vStyle.w metres.
    vec2 at = vec2((fract(metres / vStyle.w) - 0.5) * vStyle.w, vUv.y * vMore.z);
    cover = 1.0 - smoothstep(0.7, 1.0, length(at) / vMore.z);
  } else {
    float run = texture2D(uStrokes, vec2(metres * (vKind == 4.0 ? 0.13 : 0.4) + vMore.x * 3.0, vUv.y * 0.22 + vMore.x * 7.0)).r;
    cover = 1.0 - smoothstep(0.82, 1.0, v + (1.0 - run) * 0.4);
    cover *= smoothstep(cut - 0.12, cut + 0.02, run);
    if (vKind == 0.0) color *= 0.75 + 0.5 * (1.0 - v);
  }
  if (vKind != 0.0 && vKind != 4.0 && vKind != 6.0) {
    float worn = texture2D(uStrokes, vec2(metres * 0.6, vUv.y * 0.3 + vMore.x * 5.0)).r;
    cover *= smoothstep(cut - 0.12, cut + 0.02, worn);
  }
  paint(color, cover * vStyle.z * attunedDepth(), add, vAt);
}
`;

export function createRibbons({ render, shared, capacity, limits, rng, clock }) {
  const geometry = gridGeometry(POINTS - 1, 1);
  const pool = new Instances(geometry, capacity, 4);
  const points = new Float32Array(POINTS * capacity * 4);
  const texture = new THREE.DataTexture(points, POINTS, capacity, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  const mesh = moduleMesh(render, geometry, shared.material({ vertex, fragment, uniforms: { uPoints: { value: texture } } }), 40);
  class Ribbon {
    constructor(row) {
      this.row = row;
      this.live = false;
      this.serial = 0;
      this.age = new Float64Array(POINTS);
    }

    /**
     * Moves the head. Points older than `life` seconds are dropped; the width at a point is
     * `width` times its remaining life, thinner towards both ends.
     */
    push(x, y, z) {
      const base = this.row * POINTS * 4;
      const far = this.used < 2 ? Infinity
        : Math.hypot(x - points[base + 4], y - points[base + 5], z - points[base + 6]);
      if (this.used === 0 || far > this.gap) {
        const keep = Math.min(this.used, POINTS - 1);
        points.copyWithin(base + 4, base, base + keep * 4);
        this.age.copyWithin(1, 0, keep);
        this.used = keep + 1;
      }
      points[base] = x;
      points[base + 1] = y;
      points[base + 2] = z;
      this.age[0] = clock.now;
      drawn = true;
    }

    /** Places point `i` of a ribbon that is shaped by its recipe, with its half width. */
    set(i, x, y, z, half) {
      const k = (this.row * POINTS + i) * 4;
      points[k] = x;
      points[k + 1] = y;
      points[k + 2] = z;
      points[k + 3] = half;
      this.used = Math.max(this.used, i + 1);
      this.shaped = true;
      drawn = true;
    }

    /** Lets the trail run out behind a head that has stopped. */
    release(fade = 0) {
      if (!this.live) return;
      this.until = Math.min(this.until, clock.now + (this.shaped ? fade : this.life));
      this.fade = fade;
    }

    end() { this.until = 0; }
  }

  const ribbons = Array.from({ length: capacity }, (_, row) => new Ribbon(row));
  let highest = 0;
  let drawn = false;

  function measure(r) {
    const base = r.row * POINTS * 4;
    let length = 0;
    if (!r.shaped) {
      while (r.used > 1 && clock.now - r.age[r.used - 1] > r.life) r.used--;
    }
    for (let i = 0; i < r.used; i++) {
      const k = base + i * 4;
      if (i) length += Math.hypot(points[k] - points[k - 4], points[k + 1] - points[k - 3], points[k + 2] - points[k - 2]);
      if (r.shaped) continue;
      const u = r.used > 1 ? i / (r.used - 1) : 0;
      const left = 1 - (clock.now - r.age[i]) / r.life;
      points[k + 3] = r.width * Math.min(1, 0.35 + u * 5) * Math.max(0, left) ** r.taper;
    }
    return length;
  }

  return {
    capacity,
    POINTS,

    /**
     * Options: hex, to, width (half, m), life (s a point lives), style, face, add, bright, dim, erode,
     * gap (m between points), taper, until. Returns null when all are taken by more recent ones.
     */
    take(o) {
      let ribbon = ribbons.find((r) => r.row < limits.ribbons && !r.live);
      ribbon ??= ribbons.reduce((a, b) => (b.row >= limits.ribbons || a.birth < b.birth ? a : b));
      const from = rgb(o.hex ?? '#ffffff');
      const to = rgb(o.to ?? o.hex ?? '#ffffff');
      const bright = o.bright ?? 1;
      const dim = o.dim ?? bright;
      Object.assign(ribbon, {
        live: true, used: 0, shaped: false, birth: clock.now, until: o.until ?? Infinity, fade: 0,
        width: o.width ?? 0.1, life: o.life ?? 0.3, gap: o.gap ?? 0.12, taper: o.taper ?? 1, alpha: o.alpha ?? 1,
      });
      ribbon.serial++;
      const k = ribbon.row * pool.stride;
      pool.data.set([
        ribbon.row, 0, STYLE[o.style ?? 'streak'], FACE[o.face ?? 'camera'],
        from[0] * bright, from[1] * bright, from[2] * bright, o.add ?? 0,
        to[0] * dim, to[1] * dim, to[2] * dim, ribbon.alpha,
        rng.next(), o.erode ?? 0.6, 0, clock.now,
      ], k);
      highest = Math.max(highest, ribbon.row + 1);
      return ribbon;
    },

    update() {
      for (let row = 0; row < highest; row++) {
        const r = ribbons[row];
        const k = row * pool.stride;
        if (r.live && (clock.now >= r.until || (r.used === 1 && !r.shaped && clock.now - r.age[0] > r.life))) r.live = false;
        if (!r.live) {
          pool.data[k + 1] = 0;
        } else {
          pool.data[k + 14] = measure(r);
          pool.data[k + 1] = r.used < 2 ? 0 : r.used;
          pool.data[k + 11] = r.alpha * (r.fade > 0 ? Math.min(1, (r.until - clock.now) / r.fade) : 1);
        }
        pool.touch(row);
      }
      while (highest > 0 && !ribbons[highest - 1].live) highest--;
      pool.flush();
      if (drawn || highest) texture.needsUpdate = true;
      drawn = false;
      show(mesh, highest);
    },

    clear() { for (const r of ribbons) r.live = false; },

    live: () => ribbons.reduce((n, r) => n + (r.live ? 1 : 0), 0),
  };
}
