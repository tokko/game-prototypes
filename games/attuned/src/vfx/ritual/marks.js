// What lies on the ground in the exact shape of a footprint: the preview and its hatching, and what a
// cataclysm leaves behind. Every kind is one branch of one shader, so a release compiles nothing.
import { createPolygons, CLAMP } from '../kernel/polygon.js';
import { gridGeometry } from '../kernel/shared.js';
import { createPool, NOISE, paintInto } from './gear.js';

export const MARK = Object.freeze({
  hatch: 0, molten: 1, frost: 2, water: 3, ash: 4, bloom: 5, bowl: 6, halves: 7, sectors: 8, rubble: 9, fulgurite: 10, leaves: 11, glow: 12,
});
const MARGIN = 4;

const vertex = /* glsl */ `
attribute vec4 i0; // middle x, z, half width of the patch, heading
attribute vec4 i1; // layer of the distance field or -1 for a disc, its half width, radius, seed
attribute vec4 i2; // kind, grown 0..1, worn 0..1, opacity
attribute vec4 i3; // first colour, heat 0..1
attribute vec4 i4; // second colour, add
attribute vec4 i5; // third colour, ragged edge (m)
attribute vec4 i6; // lowest height: water stands level at it
varying vec2 vLocal;
varying vec3 vAt;
flat varying vec4 vPlace;
flat varying vec4 vShape;
flat varying vec4 vState;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vC;
void main() {
  vLocal = (position.xy * 2.0 - 1.0) * i0.z;
  vec2 xz = i0.xy + vLocal;
  vAt = vec3(xz.x, max(groundAt(xz), i6.x) + 0.02, xz.y);
  vPlace = i0;
  vShape = i1;
  vState = i2;
  vA = i3;
  vB = i4;
  vC = i5;
  gl_Position = i2.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uLayers;
varying vec2 vLocal;
varying vec3 vAt;
flat varying vec4 vPlace;
flat varying vec4 vShape;
flat varying vec4 vState;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vC;
${NOISE}
/** Metres to the edge of the footprint, negative inside, down to -${CLAMP}. */
float edgeOf(vec2 p) {
  if (vShape.x < -0.5) return length(p) - vShape.z;
  vec2 over = max(abs(p) - vShape.y * 0.985, 0.0);
  vec2 uv = clamp(p / vShape.y, -0.985, 0.985) * 0.5 + 0.5;
  return (texture(uLayers, vec3(uv, vShape.x)).r - 0.5) * ${(CLAMP * 2).toFixed(1)} + length(over);
}
float band(float d, float half_, float px) { return 1.0 - smoothstep(half_ - px, half_ + px, abs(d)); }

void main() {
  float kind = vState.x;
  float wide = brush(vAt.xz * 0.09 + vShape.w);
  float fine = brush(vAt.xz * 0.37 + vShape.w * 3.1);
  float d = edgeOf(vLocal);
  float px = max(fwidth(d), 0.004);
  float heat = vA.w;
  float torn = d + (wide - 0.5) * vC.w + (fine - 0.5) * vC.w * 0.5;
  float inside = 1.0 - smoothstep(-0.05 - px, 0.05 + px, torn);
  float rho = length(vLocal) / max(vShape.z, 0.1);
  vec3 a = vA.rgb;
  vec3 b = vB.rgb;
  vec3 c = vC.rgb;
  vec3 color = a;
  float cover = inside;
  float add = vB.w;
  float sinYaw = sin(vPlace.w);
  float cosYaw = cos(vPlace.w);
  vec2 own = vec2(-vLocal.x * cosYaw + vLocal.y * sinYaw, vLocal.x * sinYaw + vLocal.y * cosYaw);

  if (kind < 0.5) {
    // The preview: 45 degrees, 1.2 m apart. For an enemy the lines thicken from the edge inwards.
    float s = (vLocal.x + vLocal.y) * 0.70711 / 1.2;
    float lines = abs(fract(s) - 0.5) * 1.2;
    float pen = 0.045 + 0.05 * fine;
    float hatch = 1.0 - smoothstep(pen, pen + max(px, 0.03), lines);
    float depth = clamp(max(-d / 4.0, 1.0 - rho), 0.0, 1.0);
    float filled = heat > 0.0 ? step(depth, heat * 1.02) : 0.0;
    float front = heat > 0.0 ? band(depth - heat, 0.02, 0.02) * inside : 0.0;
    float rim = band(d, 0.11, px + 0.02) * (0.55 + 0.6 * fine);
    float halo = exp(-abs(d) * 1.6) * 0.34;
    if (vC.w > 0.5) rim *= step(fract((atan(vLocal.x, vLocal.y) * vShape.z) / 0.7), 0.57);
    inside = 1.0 - smoothstep(-px, px, d);
    cover = max(max(hatch * inside * (0.42 + 0.4 * filled), filled * inside * 0.3), max(max(rim, halo), front * 0.9));
    color = mix(a, c, max(rim * 0.55, front));
    add = 0.55;
  } else if (kind < 1.5) {
    // Glass or slag: a dark crust whose cracks glow and close as it cools.
    vec2 warp = vec2(wide, fine) * 0.9;
    vec2 cell = cells(vAt.xz * 0.34 + warp);
    vec2 small = cells(vAt.xz * 1.05 + warp * 2.0 + 9.0);
    float open = mix(0.03, 0.62, heat * heat) * (0.7 + 0.6 * wide);
    float crack = 1.0 - smoothstep(open * 0.55, open + 0.05, min(cell.x, small.x * 1.9 + 0.1));
    float tick = 0.86 + 0.14 * sin(floor(uNow * 10.0) * 0.8 + cell.y * 40.0);
    vec3 crust = mix(vec3(0.012, 0.008, 0.013), vec3(0.075, 0.045, 0.05), step(0.52, fine));
    crust += b * 0.55 * heat * smoothstep(0.45, 0.0, cell.x);
    vec3 hot = mix(b, a * 1.3, smoothstep(0.0, 0.5, crack + heat * 0.25));
    hot = mix(hot, c * 1.5, smoothstep(0.62, 1.0, crack) * smoothstep(0.35, 0.9, heat));
    color = mix(crust, hot * tick, crack * smoothstep(0.0, 0.08, heat));
    float rim = smoothstep(-0.55, -0.05, torn) * inside;
    color = mix(color, mix(b, a * 1.4, heat), rim * smoothstep(0.02, 0.3, heat));
    float burnt = (1.0 - smoothstep(0.0, 2.6, torn + (wide - 0.4) * 2.0)) * 0.8;
    color = mix(vec3(0.014, 0.01, 0.014), color, inside);
    cover = max(inside * 0.97, burnt);
  } else if (kind < 2.5) {
    // Snow or ice with a hoar edge that creeps outwards.
    vec2 cell = cells(vAt.xz * 0.5 + wide * 0.6);
    color = mix(b, a, smoothstep(0.3, 0.62, wide * 0.6 + fine * 0.4 + cell.y * 0.3 - 0.1));
    color = mix(color, c * 1.12, step(0.72, fine));
    color = mix(color, c * 1.35, (1.0 - smoothstep(0.02, 0.06, cell.x)) * heat);
    float glint = step(0.985, hash2(floor(vAt.xz * 9.0) + floor(uNow * 3.0)));
    color = mix(color, vec3(1.9), glint);
    float fern = 1.0 - smoothstep(0.0, 2.8, torn + (1.0 - fine) * 2.4);
    cover = max(inside * 0.96, step(0.34, fern) * 0.9);
    color = mix(mix(a, c, 0.6), color, inside);
  } else if (kind < 3.5) {
    // Standing water: dark, with the moon or the sky in long strokes along the line of sight.
    vec3 eye = normalize(cameraPosition - vAt);
    vec2 flat_ = normalize(eye.xz + 1e-4);
    vec2 run = vec2(dot(vAt.xz, vec2(flat_.y, -flat_.x)), dot(vAt.xz, flat_));
    float slow = floor(uNow * 10.0) / 10.0;
    float ripple = brush(vec2(run.x * 0.07 + slow * 0.012, run.y * 0.3 - slow * 0.035));
    float ripple2 = brush(vec2(run.x * 0.16 - slow * 0.02, run.y * 0.62 + slow * 0.05) + 0.37);
    float glance = pow(1.0 - clamp(eye.y, 0.0, 1.0), 2.0);
    color = mix(b, a, step(0.56, ripple) * 0.75);
    color = mix(color, c * 0.55, glance * 0.55);
    float path = exp(-abs(run.x - vPlace.x * flat_.y + vPlace.y * flat_.x) * 0.22);
    color = mix(color, c * 1.35, step(0.7 - 0.3 * path * heat, ripple2) * (0.15 + 0.45 * path) * heat);
    float lap = sin(uNow * 1.9 + wide * 9.0) * 0.05;
    float foam = max(smoothstep(-0.2 - 0.16 * fine, -0.06, d + lap), band(d + 0.75 + 0.4 * wide + lap, 0.05, 0.03) * step(0.5, fine));
    color = mix(color, vec3(0.84, 0.95, 0.89), foam * 0.9);
    inside = 1.0 - smoothstep(-px, px, d);
    float wet = (1.0 - smoothstep(0.0, 1.4, torn)) * 0.5;
    color = mix(b * 0.35, color, inside);
    cover = max(inside * mix(0.9, 1.0, foam), wet);
  } else if (kind < 4.5) {
    // Ash: pale, combed by the wind, darker where the ground shows through.
    color = mix(b, a, smoothstep(0.34, 0.6, wide * 0.55 + fine * 0.45));
    color = mix(color, c, step(0.76, fine) * 0.8);
    float ember = step(0.8, brush(vAt.xz * 0.21 + 0.7)) * heat;
    color = mix(color, vec3(1.3, 0.42, 0.1), ember);
    cover = max(inside * 0.95, (1.0 - smoothstep(0.0, 2.2, torn + (1.0 - fine) * 1.4)) * 0.7);
  } else if (kind < 5.5) {
    // A meadow: strokes of green, with blossoms that open where it has grown.
    color = mix(b, a, smoothstep(0.36, 0.64, fine * 0.7 + wide * 0.3));
    vec2 at = vAt.xz * 1.7;
    vec2 id = floor(at);
    vec2 off = fract(at) - vec2(hash2(id + 2.0), hash2(id + 7.0)) * 0.6 - 0.2;
    float turn = atan(off.x, off.y) * 5.0 + hash2(id) * 6.0;
    float petal = (0.13 + 0.07 * cos(turn)) * step(0.42, hash2(id + 11.0));
    float flower = 1.0 - smoothstep(petal - 0.02, petal + 0.02, length(off));
    vec3 bloom = hash2(id + 4.0) < 0.45 ? vec3(1.15, 0.52, 0.08) : hash2(id + 4.0) < 0.85 ? vec3(1.2, 1.12, 0.95) : c;
    color = mix(color, mix(bloom, vec3(0.9, 0.6, 0.1), step(length(off), 0.045)), flower);
    cover = max(inside * 0.94, (1.0 - smoothstep(0.0, 2.0, torn + (1.0 - fine) * 1.8)) * 0.85);
  } else if (kind < 6.5) {
    // A bowl of black glass with stars in it and a cut, burning rim.
    color = mix(vec3(0.004, 0.003, 0.009), b * 0.5, smoothstep(0.55, 1.05, rho) * (0.5 + 0.5 * wide));
    vec2 cell = vAt.xz * 2.2;
    float star = hash2(floor(cell));
    float near = length(fract(cell) - 0.5);
    color += vec3(1.2, 1.1, 1.4) * step(0.9, star) * smoothstep(0.14 * star, 0.02, near) * step(d, -0.4);
    inside = 1.0 - smoothstep(-px, px, d);
    float rim = smoothstep(-0.34, -0.06, d + (fine - 0.5) * 0.12) * inside;
    color = mix(color, mix(a, c, heat), rim * (0.35 + 0.65 * heat));
    float gloss = step(0.78, brush(vec2(vAt.x + vAt.z, vAt.x - vAt.z) * vec2(0.05, 0.2)));
    color = mix(color, a * 0.25 + 0.05, gloss * 0.5 * inside);
    float glow = exp(-max(d, 0.0) * 1.3) * heat * 0.5 * (1.0 - inside);
    color = mix(color, a, 1.0 - inside);
    add = mix(1.0, 0.0, inside);
    cover = max(inside, glow);
  } else if (kind < 7.5) {
    // Half ash, half bloom, divided by the curve of the coin.
    vec2 p = own / max(vShape.z, 0.1);
    float curve = p.x - 0.42 * sin(p.y * 3.14159);
    float side = smoothstep(-0.02, 0.02, curve + (fine - 0.5) * 0.05);
    vec3 grey = mix(vec3(0.13, 0.115, 0.11), vec3(0.34, 0.32, 0.31), smoothstep(0.35, 0.62, fine * 0.6 + wide * 0.4));
    vec3 green = mix(vec3(0.1, 0.16, 0.05), vec3(0.34, 0.36, 0.09), smoothstep(0.36, 0.62, fine));
    vec2 at = vAt.xz * 1.5;
    vec2 off = fract(at) - vec2(hash2(floor(at) + 2.0), hash2(floor(at) + 7.0)) * 0.6 - 0.2;
    green = mix(green, hash2(floor(at)) < 0.5 ? vec3(1.1, 0.55, 0.08) : vec3(1.1, 1.05, 0.9), 1.0 - smoothstep(0.1, 0.14, length(off)));
    color = mix(grey, green, side);
    color = mix(color, a * 1.5, (1.0 - smoothstep(0.012, 0.035, abs(curve))) * (0.35 + 0.65 * heat));
    color = mix(color, a * 1.3, smoothstep(-0.4, -0.1, torn) * inside * heat);
    cover = inside * 0.95;
  } else if (kind < 8.5) {
    // Five sectors of residue.
    float turn = fract(atan(own.x, own.y) / 6.28319 + 1.0 + (fine - 0.5) * 0.02) * 5.0;
    float n = floor(turn);
    vec2 cell = cells(vAt.xz * 0.55 + wide * 0.5);
    float crack = 1.0 - smoothstep(0.03, 0.12, cell.x);
    vec3 frost = mix(vec3(0.3, 0.52, 0.84), vec3(0.88, 0.97, 1.05), step(0.5, fine));
    vec3 glass = mix(vec3(0.03, 0.015, 0.02), vec3(1.25, 0.42, 0.06), crack);
    vec3 bolt = mix(vec3(0.03, 0.02, 0.09), vec3(1.3, 1.1, 0.25), crack);
    vec3 rock = mix(vec3(0.16, 0.13, 0.11), vec3(0.42, 0.33, 0.22), step(0.5, fine)) * (1.0 - crack * 0.7);
    vec3 hole = mix(vec3(0.005, 0.003, 0.012), vec3(0.64, 0.07, 0.79), crack * 0.5);
    color = n < 0.5 ? frost : n < 1.5 ? glass : n < 2.5 ? bolt : n < 3.5 ? rock : hole;
    float seam = min(fract(turn), 1.0 - fract(turn)) * rho * vShape.z * 1.25;
    color = mix(color, vec3(1.6), (1.0 - smoothstep(0.06, 0.16, seam)) * heat);
    cover = inside * 0.96;
  } else if (kind < 9.5) {
    // Broken ground.
    vec2 cell = cells(vAt.xz * 0.42 + vec2(wide, fine) * 0.5);
    vec2 small = cells(vAt.xz * 1.3 + 4.0);
    color = mix(b, a, smoothstep(0.3, 0.7, cell.y * 0.5 + fine * 0.5));
    float crack = 1.0 - smoothstep(0.02, 0.13, min(cell.x, small.x + 0.06));
    color = mix(color, mix(vec3(0.01, 0.007, 0.012), c * 1.3, heat), crack);
    color = mix(color, color * 1.35, step(0.7, fine));
    cover = max(inside * 0.94, (1.0 - smoothstep(0.0, 2.4, torn + (1.0 - fine) * 2.0)) * 0.8);
  } else if (kind < 10.5) {
    // Scorched by lightning: branching veins that glow and go dull.
    vec2 cell = cells(vAt.xz * 0.3 + vec2(wide, fine) * 0.8);
    vec2 small = cells(vAt.xz * 0.85 + vec2(fine, wide) * 1.2 + 3.0);
    float vein = 1.0 - smoothstep(0.03, 0.1, min(cell.x, small.x + 0.05 + 0.12 * rho));
    vec3 burnt = mix(vec3(0.012, 0.01, 0.02), vec3(0.06, 0.05, 0.085), step(0.5, fine));
    float live = step(0.35, hash1(floor(uNow * 14.0) + floor(cell.y * 30.0)));
    color = mix(burnt, mix(b * 0.5 + 0.08, mix(a, c, vein) * 1.5 * (0.7 + 0.3 * live), heat), vein);
    cover = max(inside * 0.9, vein * (1.0 - smoothstep(0.0, 3.2, torn)));
  } else if (kind < 11.5) {
    // Fallen leaves.
    float best = 0.0;
    color = mix(vec3(0.07, 0.05, 0.04), vec3(0.15, 0.11, 0.08), step(0.5, fine));
    for (int i = 0; i < 2; i++) {
      vec2 at = vAt.xz * (1.6 + float(i) * 0.7) + float(i) * 5.3;
      vec2 id = floor(at);
      float turn = hash2(id + 1.0) * 6.28;
      vec2 p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * (fract(at) - 0.5);
      float leaf = length(p * vec2(2.9, 1.35)) + abs(p.x) * 0.6;
      if (leaf < 0.62 && hash2(id + 8.0) < 0.82) {
        vec3 tone = mix(a, b, hash2(id + 3.0));
        color = mix(tone, c, step(0.82, hash2(id + 6.0))) * (0.75 + 0.5 * step(0.0, p.x)) * (0.8 + 0.3 * fine);
        best = 1.0;
      }
    }
    cover = max(inside * mix(0.8, 1.0, best), best * (1.0 - smoothstep(0.0, 3.0, torn)));
  } else {
    // Light in the ground before the strike: it runs inwards from the line.
    float depth = clamp(max(-d / 4.0, 1.0 - rho), 0.0, 1.0);
    float full = smoothstep(depth - 0.1, depth + 0.02, heat * 1.15);
    vec2 cell = cells(vAt.xz * 0.45 + vec2(wide, fine) * 0.6);
    float vein = 1.0 - smoothstep(0.02, 0.16 + 0.1 * heat, cell.x);
    inside = 1.0 - smoothstep(-px, px, d);
    cover = full * inside * (0.16 + 0.84 * vein) * (0.4 + 0.6 * heat);
    cover = max(cover, band(d, 0.1 + 0.14 * heat, 0.05) * (0.5 + 0.6 * fine));
    cover = max(cover, exp(-abs(d) * 1.1) * 0.4 * (0.5 + heat));
    color = mix(b, mix(a, c, vein * heat), clamp(vein + full * 0.3, 0.0, 1.0));
  }
  float grown = vState.y;
  if (grown < 1.0) {
    float ahead = rho * 0.94 + (wide - 0.5) * 0.14 - grown * 1.1;
    cover *= step(ahead, 0.0);
    color = mix(color, c * 1.6, smoothstep(-0.07, 0.0, ahead) * step(1.5, kind));
  }
  float worn = vState.z;
  if (worn > 0.0) cover *= smoothstep(worn * 1.14 - 0.14, worn * 1.14 + 0.01, wide * 0.6 + fine * 0.4);
  paint(color, clamp(cover, 0.0, 1.0) * vState.w * lying(), add, vAt);
}
`;

export function createMarks(gear, low) {
  const polygons = createPolygons({ render: gear.render });
  const cells = low ? 48 : 84;
  const pool = createPool({
    render: gear.render, geometry: gridGeometry(cells, cells), capacity: 8, vec4s: 7, order: 9, alpha: 11,
    material: gear.material({ vertex, fragment, ground: true, offset: -2, uniforms: { uLayers: { value: polygons.texture } } }),
    write(data, k, o) {
      const { field } = o;
      data[k] = field.x;
      data[k + 1] = field.z;
      data[k + 2] = field.half + MARGIN;
      data[k + 3] = o.yaw ?? 0;
      data[k + 4] = field.layer;
      data[k + 5] = field.half;
      data[k + 6] = field.r;
      data[k + 7] = o.seed ?? 0.3;
      data[k + 8] = MARK[o.kind];
      data[k + 9] = o.grown ?? 1;
      data[k + 10] = o.worn ?? 0;
      data[k + 11] = o.alpha ?? 1;
      const bright = o.bright ?? 1;
      paintInto(data, k + 12, o.hex, bright, o.heat ?? 0);
      paintInto(data, k + 16, o.to ?? o.hex, bright, o.add ?? 0);
      paintInto(data, k + 20, o.hot ?? '#ffffff', bright, o.ragged ?? 0);
      data[k + 24] = o.level ?? -1000;
    },
  });

  return {
    ...pool,
    /** Measures a shape once. `free` it when nothing is drawn with it any more. */
    measure(shape) {
      if (shape.type === 'disc') return { layer: -1, x: shape.x, z: shape.z, half: shape.r, r: shape.r, free() {} };
      const m = polygons.measure(shape);
      return { ...m, r: m.half * 0.96, free: () => polygons.free(m.layer) };
    },
  };
}
