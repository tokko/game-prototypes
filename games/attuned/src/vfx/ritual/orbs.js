// Round bodies in the air that always face the camera: suns, the black sun, the horizon of a hole, a
// star, the coin, a stopped sphere, a ball of fire.
import { gridGeometry } from '../kernel/shared.js';
import { createPool, NOISE, paintInto } from './gear.js';

export const ORB = Object.freeze({ sun: 0, eclipse: 1, horizon: 2, star: 3, coin: 4, still: 5, blast: 6, knot: 7, moon: 8 });
const REACH = [2.6, 2.8, 2.5, 7, 1.5, 1.1, 1.5, 2.2, 1.9];

const vertex = /* glsl */ `
attribute vec4 i0; // middle, radius
attribute vec4 i1; // kind, k 0..1, seed, turn (radians)
attribute vec4 i2; // first colour, opacity
attribute vec4 i3; // second colour, add
attribute vec4 i4; // third colour, reach in radii
varying vec2 vP;
varying vec3 vAt;
flat varying vec4 vKind;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vC;
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vP = (position.xy * 2.0 - 1.0) * i4.w;
  vAt = i0.xyz + (right * vP.x + up * vP.y) * i0.w;
  vKind = i1;
  vA = i2;
  vB = i3;
  vC = i4;
  gl_Position = i2.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec2 vP;
varying vec3 vAt;
flat varying vec4 vKind;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vC;
${NOISE}
/** Flames around a disc: how far they reach at an angle, 0 to 1. */
float corona(float angle, float r) {
  float turn = angle / 6.28319;
  float a = brush(vec2(turn * 2.0 + vKind.z, r * 0.12 - uNow * 0.12));
  float b = brush(vec2(turn * 5.0 + vKind.z, r * 0.22 - uNow * 0.25));
  return a * 0.65 + b * 0.35;
}
void main() {
  float kind = vKind.x;
  float k = vKind.y;
  float r = length(vP);
  float angle = atan(vP.y, vP.x);
  float px = fwidth(r);
  vec3 color = vA.rgb;
  float cover = 0.0;
  float add = vB.w;
  float disc = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
  if (kind < 0.5) {
    float boil = brush(vP * 0.16 + vec2(uNow * 0.02, uNow * 0.05) + vKind.z);
    float lick = corona(angle, r);
    float flame = 1.0 - smoothstep(0.0, 0.1, (r - 1.0) / 1.5 - (lick - 0.34) * 0.9);
    float glow = pow(max(0.0, 1.0 - (r - 0.6) / (vC.w - 0.6)), 2.6) * 0.6;
    color = mix(vB.rgb, vA.rgb * 1.2, smoothstep(1.7, 1.05, r));
    color = mix(color, mix(vA.rgb * 1.35, vC.rgb * 2.0, smoothstep(0.25, 0.5, boil + (1.0 - r) * 0.5)), disc);
    cover = max(max(disc, flame * 0.92), glow);
    add = mix(1.0, 0.15, max(disc, flame));
    color = mix(vB.rgb * 1.2, color, max(disc, flame));
  } else if (kind < 1.5) {
    float lick = corona(angle, r);
    float flame = 1.0 - smoothstep(-0.02, 0.1, (r - 1.0) / 1.7 - (lick - 0.36) * 0.95);
    float glow = pow(max(0.0, 1.0 - (r - 1.0) / (vC.w - 1.0)), 3.0) * 0.55;
    float bead = 1.0 - smoothstep(0.02, 0.09, abs(r - 1.02) - 0.02 * lick);
    color = mix(vB.rgb, vA.rgb * 1.3, smoothstep(1.55, 1.05, r));
    color = mix(vB.rgb, color, flame);
    color = mix(color, vC.rgb * 1.9, bead);
    cover = max(max(flame, glow), bead);
    add = mix(1.0, 0.2, max(flame, bead));
    float inner = 1.0 - smoothstep(0.96, 1.0, r);
    color = mix(color, vec3(0.004, 0.003, 0.008), inner);
    cover = max(cover, inner);
    add = mix(add, 0.0, inner);
  } else if (kind < 2.5) {
    // The disc of light lies tilted: in front of the hole below, behind it above.
    vec2 q = mat2(0.94, 0.342, -0.342, 0.94) * vP;
    float e = length(vec2(q.x, q.y * 3.6));
    float turn = atan(q.y * 3.6, q.x) / 6.28319;
    float swirl = brush(vec2(turn * 3.0 + uNow * 0.35 - e * 0.25, e * 0.35 + vKind.z));
    float ring = smoothstep(1.15, 1.35, e) * (1.0 - smoothstep(1.7, 2.35, e)) * smoothstep(0.28, 0.6, swirl + 0.16);
    float front = step(q.y, 0.0);
    float photon = exp(-abs(r - 1.03) * 22.0) * 1.4 + exp(-abs(r - 1.1) * 7.0) * 0.5;
    float hole = 1.0 - smoothstep(0.97, 1.0, r);
    float glow = pow(max(0.0, 1.0 - (r - 1.0) / (vC.w - 1.0)), 3.0) * 0.4;
    color = mix(vB.rgb, vA.rgb * 1.3, swirl);
    color = mix(color, vC.rgb * 1.8, max(step(0.72, swirl) * ring, clamp(photon, 0.0, 1.0)));
    cover = clamp(max(max(ring, photon), glow), 0.0, 1.0);
    add = 0.55;
    float black = hole * (1.0 - ring * front);
    color = mix(color, vec3(0.002, 0.001, 0.005), black);
    cover = max(cover, black);
    add = mix(add, 0.0, black);
  } else if (kind < 3.5) {
    vec2 q = abs(mat2(cos(vKind.w), sin(vKind.w), -sin(vKind.w), cos(vKind.w)) * vP);
    float spike = 0.05 / (q.x * 2.2 + 0.02) * max(0.0, 1.0 - q.y / vC.w) + 0.05 / (q.y * 2.2 + 0.02) * max(0.0, 1.0 - q.x / vC.w);
    float glow = pow(max(0.0, 1.0 - r / vC.w), 5.0);
    float core = 1.0 - smoothstep(0.5, 1.0, r);
    color = mix(vA.rgb, vC.rgb * 2.0, clamp(core + spike * 0.5, 0.0, 1.0));
    cover = clamp(max(core, spike * 0.9 + glow * 0.7), 0.0, 1.0);
    add = 0.85;
  } else if (kind < 4.5) {
    // The coin turns about its upright axis; seen from behind the halves change places.
    float c = cos(vKind.w);
    float wide = max(abs(c), 0.05);
    vec2 p = vec2(vP.x / wide * sign(c + 1e-4), vP.y);
    float d = length(p);
    float face = 1.0 - smoothstep(0.985, 1.0, d);
    float rimWide = length(vec2(max(0.0, abs(vP.x) - (1.0 - wide) * 0.0) / (wide + 0.07), vP.y));
    float body = 1.0 - smoothstep(0.985, 1.0, rimWide);
    float up = length(p - vec2(0.0, 0.5));
    float down = length(p + vec2(0.0, 0.5));
    float gold = p.y > 0.0 && up < 0.5 ? 1.0 : p.y <= 0.0 && down < 0.5 ? 0.0 : step(0.0, p.x);
    if (up < 0.13) gold = 0.0;
    if (down < 0.13) gold = 1.0;
    float grain = brush(p * 0.22 + 0.3);
    float gleam = smoothstep(0.12, 0.0, abs(p.x * 0.5 + p.y * 0.4 - sin(uNow * 0.9) * 0.9));
    vec3 lit = vA.rgb * (0.75 + 0.6 * grain) + vC.rgb * gleam * 0.6;
    vec3 dim = vB.rgb * (0.6 + 0.9 * grain) + vC.rgb * gleam * 0.12;
    color = mix(dim, lit, gold);
    float ring = smoothstep(0.9, 0.92, d);
    color = mix(color, vC.rgb * 1.3, ring * 0.8 + step(abs(d - 0.84), 0.012) * 0.7);
    color = mix(vA.rgb * 0.5, color, face);
    float halo = pow(max(0.0, 1.0 - max(0.0, r - 0.8) / (vC.w - 0.8)), 2.5) * 0.4;
    cover = max(body, halo);
    add = mix(1.0, 0.0, body);
    color = mix(vA.rgb, color, body);
  } else if (kind < 5.5) {
    float rim = pow(clamp(r, 0.0, 1.0), 5.0);
    vec2 cell = cells(vP * 2.2 + vKind.z * 9.0);
    float pane = 1.0 - smoothstep(0.02, 0.07, cell.x);
    color = mix(vB.rgb, vA.rgb, clamp(rim + pane * 0.6 + cell.y * 0.25, 0.0, 1.0));
    color = mix(color, vC.rgb * 1.5, smoothstep(0.94, 0.985, r));
    cover = disc * clamp(0.34 + rim * 0.55 + pane * 0.3, 0.0, 1.0);
  } else if (kind < 6.5) {
    // k runs from white heat to smoke.
    float roll = brush(vP * 0.13 + vKind.z + vec2(0.0, uNow * 0.03));
    float fine = brush(vP * 0.34 + vKind.z * 3.0);
    float edge = r + (1.0 - roll) * 0.5 - 0.18;
    cover = 1.0 - smoothstep(0.86, 0.94, edge);
    cover *= smoothstep(k * 1.25 - 0.3, k * 1.25 - 0.12, roll * 0.6 + fine * 0.4);
    float hot = (1.0 - k) * 1.25 - edge * 0.55 + (fine - 0.5) * 0.5;
    color = hot > 0.62 ? vC.rgb * 1.8 : hot > 0.28 ? vA.rgb * 1.25 : hot > 0.02 ? vB.rgb : mix(vec3(0.05, 0.03, 0.04), vec3(0.16, 0.12, 0.13), step(0.5, roll));
  } else if (kind < 7.5) {
    float glow = pow(max(0.0, 1.0 - r / vC.w), 3.0) * 0.8;
    float core = 1.0 - smoothstep(0.2, 0.42, r);
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      float t = uNow * (1.3 + n * 0.5) + n * 2.1;
      vec2 q = mat2(cos(n * 2.1), sin(n * 2.1), -sin(n * 2.1), cos(n * 2.1)) * vP;
      q.y /= max(0.15, abs(cos(t)));
      core = max(core, 1.0 - smoothstep(0.03, 0.075, abs(length(q) - 0.85)));
    }
    color = mix(vA.rgb, vC.rgb * 1.8, core);
    cover = max(core, glow);
    add = mix(1.0, 0.3, core);
  } else {
    // A painted moon: pale, with violet seas, and a wide cold halo.
    float sea = brush(vP * 0.19 + vec2(0.4, 0.15));
    float fine = brush(vP * 0.5 + 0.2);
    float limb = smoothstep(0.2, 1.0, r);
    color = mix(vA.rgb * 1.5, vB.rgb, smoothstep(0.42, 0.7, sea * 0.75 + fine * 0.25) * 0.62);
    color = mix(color, vC.rgb * 1.5, step(0.7, fine) * 0.35);
    color *= 1.05 - 0.22 * limb;
    float halo = pow(max(0.0, 1.0 - (r - 0.95) / (vC.w - 0.95)), 2.6) * 0.5;
    cover = max(disc, halo);
    add = mix(1.0, 0.0, disc);
    color = mix(vA.rgb, color, disc);
  }
  paint(color, clamp(cover, 0.0, 1.0) * vA.w * attunedDepth(), add, vAt);
}
`;

export function createOrbs(gear) {
  return createPool({
    render: gear.render, geometry: gridGeometry(1, 1), capacity: 16, vec4s: 5, order: 45, alpha: 11,
    material: gear.material({ vertex, fragment }),
    write(data, k, o) {
      const kind = ORB[o.kind];
      data[k] = o.x;
      data[k + 1] = o.y;
      data[k + 2] = o.z;
      data[k + 3] = o.r;
      data[k + 4] = kind;
      data[k + 5] = o.k ?? 0;
      data[k + 6] = o.seed ?? 0.3;
      data[k + 7] = o.turn ?? 0;
      const bright = o.bright ?? 1;
      paintInto(data, k + 8, o.hex, bright, o.alpha ?? 1);
      paintInto(data, k + 12, o.to ?? o.hex, bright, o.add ?? 0);
      paintInto(data, k + 16, o.hot ?? '#ffffff', 1, REACH[kind]);
    },
  });
}
