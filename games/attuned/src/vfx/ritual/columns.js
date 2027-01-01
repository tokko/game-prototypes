// Upright round bodies as wide as a footprint: falling fire, poured metal, steam, shafts of light, a
// tornado, and the flames that stand in the trench of the circle.
import { gridGeometry } from '../kernel/shared.js';
import { createPool, NOISE, paintInto } from './gear.js';

export const COLUMN = Object.freeze({ fire: 0, molten: 1, cloud: 2, shaft: 3, dark: 4, funnel: 5, hem: 6, beam: 7 });

const vertex = /* glsl */ `
attribute vec4 i0; // foot, height
attribute vec4 i1; // radius below and above, kind, seed
attribute vec4 i2; // first colour, opacity
attribute vec4 i3; // second colour, add
attribute vec4 i4; // third colour, speed (positive rises)
attribute vec4 i5; // twist (turns), sway (m), worn 0..1, 1 = the foot follows the ground
varying vec4 vUv;
varying vec3 vAt;
varying float vFacing;
flat varying vec4 vKind;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vC;
flat varying vec2 vMore;
void main() {
  float v = position.y;
  float turn = position.x * 6.28319;
  float funnel = i1.z > 4.5 && i1.z < 5.5 ? 1.0 : 0.0;
  float r = mix(i1.x, i1.y, mix(v, pow(v, 2.2), funnel));
  r *= 1.0 + 0.06 * sin(turn * 3.0 + v * 7.0 - uNow * 3.0) * (i1.z < 4.5 ? 1.0 : 0.0);
  vec3 out_ = vec3(sin(turn), 0.0, cos(turn));
  vec3 middle = i0.xyz;
  middle.x += sin(v * 4.2 + uNow * 2.6 + i1.w * 9.0) * i5.y * v;
  middle.z += cos(v * 3.4 + uNow * 2.1 + i1.w * 5.0) * i5.y * v;
  vAt = middle + out_ * r;
  if (i5.w > 0.5) vAt.y = groundAt(vAt.xz) + 0.02;
  vAt.y += v * i0.w;
  vec3 eye = normalize(cameraPosition - vAt);
  vFacing = abs(dot(normalize(vec3(eye.x, 0.0, eye.z)), out_));
  vUv = vec4(position.x, v, r, i0.w);
  vKind = vec4(i1.z, i1.w, i4.w, i5.x);
  vA = i2;
  vB = i3;
  vC = i4;
  vMore = i5.zw;
  gl_Position = i2.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec4 vUv;
varying vec3 vAt;
varying float vFacing;
flat varying vec4 vKind;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vC;
flat varying vec2 vMore;
${NOISE}
void main() {
  float kind = vKind.x;
  float seed = vKind.y;
  float v = vUv.y;
  float high = v * vUv.w;
  float go = uNow * vKind.z;
  // Whole turns of the brush around the body, so that it closes without a seam.
  float round_ = vUv.x + vKind.w * v;
  float scale = max(1.0, floor(vUv.z * 0.9 + 0.5));
  vec3 color = vA.rgb;
  float cover = 1.0;
  float add = vB.w;
  float f = vFacing;
  if (kind < 0.5 || (kind > 3.5 && kind < 4.5)) {
    float run = brush(vec2(round_ * scale + seed, high * 0.035 - go * 0.05));
    float lick = brush(vec2(round_ * scale * 2.0 + seed, high * 0.08 - go * 0.11));
    float body = f * 0.95 + (run - 0.5) * 0.85 + (lick - 0.5) * 0.35;
    float foot = 1.0 - smoothstep(0.0, 0.16, v);
    cover = smoothstep(0.1, 0.2, body + foot * 0.3) * (1.0 - smoothstep(0.72, 1.0, v + (1.0 - run) * 0.25));
    if (kind < 0.5) color = body > 0.62 ? vC.rgb * 1.6 : body > 0.36 ? vA.rgb * 1.2 : vB.rgb;
    else {
      // Black flame: dark where it is thick, burning where it ends.
      color = body > 0.44 ? mix(vec3(0.006, 0.004, 0.012), vB.rgb * 0.5, step(0.66, lick)) : body > 0.24 ? vA.rgb * 1.2 : vC.rgb * 1.3;
      add = body > 0.44 ? 0.0 : add;
    }
  } else if (kind < 1.5) {
    // Poured metal: ropes with black seams between them, brightest in the middle.
    float warp = brush(vec2(round_ * scale, high * 0.02 - go * 0.04)) * 0.25;
    float rope = brush(vec2(round_ * scale * 2.0 + warp + seed, high * 0.012 - go * 0.03));
    float fine = brush(vec2(round_ * scale * 4.0 + seed, high * 0.03 - go * 0.07));
    float hot = rope * 0.75 + fine * 0.3 + f * 0.3 - 0.15;
    color = hot > 0.72 ? vC.rgb * 1.6 : hot > 0.5 ? vA.rgb * 1.2 : hot > 0.36 ? vB.rgb : vec3(0.03, 0.014, 0.014);
    cover = smoothstep(0.1, 0.16, f + (rope - 0.5) * 0.35) * (1.0 - smoothstep(0.9, 1.0, v));
  } else if (kind < 2.5) {
    float roll = brush(vec2(round_ * scale * 0.5 * 2.0 + seed, high * 0.03 - go * 0.03));
    float puff = brush(vec2(round_ * scale * 2.0 + seed + 0.3, high * 0.07 - go * 0.05));
    float body = f * 0.9 + (roll - 0.5) * 0.8 + (puff - 0.5) * 0.4;
    color = mix(vB.rgb, vA.rgb, smoothstep(0.35, 0.6, roll * 0.6 + puff * 0.35 + v * 0.1));
    color = mix(color, vC.rgb * 1.2, (1.0 - smoothstep(0.0, 0.3, v)) * step(0.45, puff));
    cover = smoothstep(0.16, 0.3, body) * (1.0 - smoothstep(0.55, 1.0, v + (1.0 - roll) * 0.35)) * 0.95;
  } else if (kind < 3.5) {
    float ray = brush(vec2(round_ * scale + seed, high * 0.008 - go * 0.01));
    float fine = brush(vec2(round_ * scale * 3.0 + seed, high * 0.014 - go * 0.016));
    cover = pow(f, 1.3) * (0.35 + 0.75 * ray + 0.4 * step(0.66, fine)) * smoothstep(1.0, 0.45, v) * 0.6;
    color = mix(vA.rgb, vC.rgb, step(0.66, fine) * 0.7);
  } else if (kind < 5.5) {
    float spin = vUv.x * 1.0 + v * 2.2 - go * 0.25;
    float bandy = brush(vec2(spin * 2.0 + seed, high * 0.05 + vUv.x * 2.0));
    float fine = brush(vec2(spin * 5.0 + seed, high * 0.1 + vUv.x * 3.0));
    float body = f * 0.9 + (bandy - 0.5) * 0.9;
    float hot = bandy * 0.7 + fine * 0.3;
    color = hot > 0.64 ? vC.rgb * 1.5 : hot > 0.5 ? vA.rgb * 1.15 : hot > 0.36 ? vB.rgb : vB.rgb * 0.25;
    cover = smoothstep(0.12, 0.26, body) * (1.0 - smoothstep(0.82, 1.0, v));
  } else if (kind < 6.5) {
    float s = vUv.x * vUv.z * 6.28319;
    float lick = brush(vec2(floor(vUv.z * 6.28319 * 0.2 + 0.5) * vUv.x + seed, high * 0.35 - go * 0.55));
    float fine = brush(vec2(floor(vUv.z * 6.28319 * 0.55 + 0.5) * vUv.x + seed, high * 0.5 - go * 0.9));
    float edge = v * 1.1 + (1.0 - lick) * 0.72 - fine * 0.25;
    cover = (1.0 - smoothstep(0.5, 0.72, edge)) * (1.0 - v * 0.45);
    color = mix(vC.rgb * 1.4, vA.rgb, smoothstep(0.0, 0.22, edge));
    color = mix(color, vB.rgb, smoothstep(0.3, 0.62, edge));
    cover = max(cover, (1.0 - smoothstep(0.02, 0.08, high)) * 0.9);
    color *= 0.9 + 0.1 * step(0.5, fract(s));
  } else {
    float core = smoothstep(0.55, 0.9, f);
    float run = brush(vec2(round_ + seed, high * 0.05 - go * 0.2));
    color = mix(vA.rgb, vC.rgb * 1.8, core);
    cover = max(core, pow(f, 2.0) * (0.35 + 0.7 * run)) * (1.0 - smoothstep(0.6, 1.0, v));
  }
  float worn = vMore.x;
  if (worn > 0.0) cover *= smoothstep(worn * 1.14 - 0.14, worn * 1.14 + 0.01, brush(vec2(round_ * scale + seed, high * 0.05 - go * 0.05)));
  paint(color, clamp(cover, 0.0, 1.0) * vA.w * (vMore.y > 0.5 ? lying() : attunedDepth()), add, vAt);
}
`;

export function createColumns(gear, low) {
  return createPool({
    render: gear.render, geometry: gridGeometry(low ? 32 : 56, low ? 8 : 16), capacity: 24, vec4s: 6, order: 34, alpha: 11,
    material: gear.material({ vertex, fragment, ground: true }),
    write(data, k, o) {
      data[k] = o.x;
      data[k + 1] = o.y;
      data[k + 2] = o.z;
      data[k + 3] = o.h;
      data[k + 4] = o.r;
      data[k + 5] = o.top ?? o.r;
      data[k + 6] = COLUMN[o.kind];
      data[k + 7] = o.seed ?? 0.3;
      const bright = o.bright ?? 1;
      paintInto(data, k + 8, o.hex, bright, o.alpha ?? 1);
      paintInto(data, k + 12, o.to ?? o.hex, bright, o.add ?? 0);
      paintInto(data, k + 16, o.hot ?? '#ffffff', 1, o.speed ?? 1);
      data[k + 20] = o.twist ?? 0;
      data[k + 21] = o.sway ?? 0;
      data[k + 22] = o.worn ?? 0;
      data[k + 23] = o.draped ? 1 : 0;
    },
  });
}
