// The ritual circle on the ground (VISUAL.md 8.2): core, five seats, spokes, binding ring, trench and
// echo rings in one patch draped over the land. circle.js decides what it shows.
import * as THREE from 'three';
import { NOISE } from './gear.js';
import { createGlyphs } from './glyphs.js';

export const CIRCLE = Object.freeze({ core: 0.9, seats: 1.72, socket: 0.44, binding: 2.45, trench: 3.2, echo: 4, echoStep: 0.8 });
const HALF = 8.2;

const vertex = /* glsl */ `
uniform vec4 uAt; // middle x, z, heading
varying vec2 vP;
varying vec3 vAt;
void main() {
  vec2 local = (position.xy * 2.0 - 1.0) * ${HALF.toFixed(1)};
  vec2 xz = uAt.xy + local;
  float s = sin(uAt.z);
  float c = cos(uAt.z);
  // x to the caster's right, y ahead of him.
  vP = vec2(-local.x * c + local.y * s, local.x * s + local.y * c);
  vAt = vec3(xz.x, groundAt(xz) + 0.03, xz.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
uniform sampler2D uGlyphs;
uniform vec4 uAt;
uniform vec4 uSeats[5];   // sigil or -1, done 0..1, flash 0..1, makes a hole
uniform vec3 uTones[5];
uniform vec3 uLine;
uniform vec3 uHot;
uniform vec4 uCut;        // trench carved, rings etched, core lit, all
uniform vec4 uState;      // share of the ink left, echo rings, dwell, bind
uniform vec4 uMood;       // enemy, share of the light gone, gathering, glyph of the core
uniform vec4 uFloor;      // kind of residue, strike teeth, balance of life and death, flicker
uniform vec3 uRest[2];    // colours of the residue
varying vec2 vP;
varying vec3 vAt;
${NOISE}
const float TURN = 6.28319;
float glyphAt(float n, vec2 p, out float glow) {
  vec2 uv = (vec2(mod(n, GLYPHS.x), floor(n / GLYPHS.x)) + clamp(vec2(p.x, -p.y) * 0.5 + 0.5, 0.02, 0.98)) / GLYPHS;
  vec4 tex = texture2D(uGlyphs, uv);
  float box = step(max(abs(p.x), abs(p.y)), 1.0);
  glow = tex.g * box;
  return tex.r * box;
}
void main() {
  float grain = brush(vP * 0.42);
  float fine = brush(vP * 1.3 + 0.4);
  // Cut by hand: no line is quite true.
  vec2 p = vP + (vec2(brush(vP * 0.21), brush(vP * 0.21 + 0.5)) - 0.5) * 0.07;
  float r = length(p);
  float angle = atan(p.x, p.y);
  float px = max(fwidth(r), 0.004);
  float light = 0.0;
  float glow = 0.0;
  float dark = 0.0;
  vec3 tone = uLine;
  float rough = 0.55 + 0.75 * grain;
#define CUT(d, w) (1.0 - smoothstep((w) * rough, (w) * rough + px + 0.012, abs(d)))

  // The two points of light run from the front around to the back and throw the trench open.
  float round_ = abs(angle) / 3.14159;
  float carved = smoothstep(uCut.x + 0.004, uCut.x - 0.004, round_);
  float head = exp(-abs(round_ - uCut.x) * 46.0) * step(0.001, uCut.x) * step(uCut.x, 0.999);
  float trench = r - ${CIRCLE.trench.toFixed(2)};
  dark = max(dark, (1.0 - smoothstep(0.1, 0.17, abs(trench))) * carved * 0.95);
  float line_ = CUT(trench, 0.055) * carved;
  glow += exp(-abs(trench) * 4.2) * 0.5 * carved;
  line_ = max(line_, CUT(r - ${(CIRCLE.trench - 0.24).toFixed(2)}, 0.014) * carved * 0.6);
  light = max(light, max(line_, head * (1.0 - smoothstep(0.0, 0.5, abs(trench)))));
  // Notches inside the trench, as in shot 07.
  float notch = abs(fract(angle / TURN * 40.0) - 0.5) / 40.0 * TURN * r;
  light = max(light, (1.0 - smoothstep(0.016, 0.03 + px, notch)) * step(abs(r - ${(CIRCLE.trench - 0.42).toFixed(2)}), 0.09) * 0.75 * carved);

  float etched = smoothstep(${CIRCLE.trench.toFixed(2)} * (1.0 - uCut.y) - 0.1, ${CIRCLE.trench.toFixed(2)} * (1.0 - uCut.y), r) * step(0.001, uCut.y);
  // Binding ring: two lines and sixty ticks, as many alight as there is ink.
  float bind = r - ${CIRCLE.binding.toFixed(2)};
  float weave = uState.w > 0.0 ? 0.075 * sin(angle * 30.0) * uState.w : 0.0;
  float pair = max(CUT(bind - 0.11 + weave, 0.016), CUT(bind + 0.11 - weave, 0.016));
  float tickAt = fract(angle / TURN + 1.0);
  float tick = abs(fract(tickAt * 60.0) - 0.5) / 60.0 * TURN * r;
  float full = step(floor(tickAt * 60.0) / 60.0, uState.x - 0.001);
  float ticks = (1.0 - smoothstep(0.02, 0.034 + px, tick)) * step(abs(bind), 0.085);
  dark = max(dark, step(abs(bind), 0.13) * 0.5 * etched);
  light = max(light, max(pair * 0.85, ticks * mix(0.1, 1.0, full)) * etched);
  if (uFloor.y > 0.0) {
    // Teeth of the Strike, pointing inwards.
    float saw = abs(fract(angle / TURN * 30.0) - 0.5) * 2.0;
    float tooth = step(r, ${(CIRCLE.binding - 0.13).toFixed(2)}) * step(${(CIRCLE.binding - 0.13).toFixed(2)} - 0.2 * saw * uFloor.y, r);
    light = max(light, tooth * 0.8 * etched);
  }

  float ring = r - ${CIRCLE.seats.toFixed(2)};
  float seats = CUT(ring, 0.012) * 0.5;
  float coreLine = max(CUT(r - ${CIRCLE.core.toFixed(2)}, 0.028), CUT(r - ${(CIRCLE.core - 0.1).toFixed(2)}, 0.01) * 0.6);
  light = max(light, coreLine * etched);
  glow += exp(-abs(r - ${CIRCLE.core.toFixed(2)}) * 7.0) * 0.16 * etched;

  // What Dwell leaves on the floor of the circle.
  vec3 residue = uRest[0];
  float rest = 0.0;
  if (uState.z > 0.0 && r < ${CIRCLE.trench.toFixed(2)}) {
    vec2 cell = cells(vAt.xz * 2.4);
    float patchy = smoothstep(0.62 - 0.3 * uState.z, 0.72 - 0.3 * uState.z, brush(vAt.xz * 0.23 + 0.2) * 0.6 + cell.y * 0.45);
    float beat = 0.72 + 0.28 * sin(uNow * 2.1 + cell.y * 30.0);
    residue = mix(uRest[1], uRest[0] * beat, smoothstep(0.1, 0.32, cell.x) * step(0.45, fine));
    rest = patchy * (uFloor.x > 0.5 ? 0.9 : smoothstep(0.05, 0.14, cell.x));
  }
  // The balance in the heron's circle: ash, bloom, or both along the curve of the coin.
  if (uFloor.z > 0.5 && r < ${(CIRCLE.trench - 0.1).toFixed(2)}) {
    float curve = p.x - 1.05 * sin(p.y / ${CIRCLE.trench.toFixed(2)} * 3.14159);
    float life = uFloor.z < 1.5 ? 0.0 : uFloor.z < 2.5 ? 1.0 : smoothstep(-0.04, 0.04, curve);
    vec2 cell = cells(vAt.xz * 2.0);
    vec3 bloom = mix(vec3(0.12, 0.17, 0.05), vec3(0.95, 0.62, 0.16), step(cell.x, 0.08) * 0.0 + step(0.72, cell.y) * step(0.34, cell.x));
    vec3 ash = mix(vec3(0.1, 0.09, 0.09), vec3(0.34, 0.32, 0.31), step(0.5, fine));
    residue = mix(ash, bloom, life);
    rest = max(rest, 0.72 * smoothstep(0.3, 0.45, grain + 0.1));
    if (uFloor.z > 2.5) light = max(light, CUT(curve, 0.03) * etched);
  }

  for (int i = 0; i < 5; i++) {
    float a = float(i) * 1.256637;
    vec2 way = vec2(sin(a), cos(a));
    vec2 q = p - way * ${CIRCLE.seats.toFixed(2)};
    float d = length(q);
    float in_ = 1.0 - smoothstep(${CIRCLE.socket.toFixed(2)} - 0.02, ${CIRCLE.socket.toFixed(2)}, d);
    seats *= 1.0 - in_;
    rest *= 1.0 - in_;
    float rim = CUT(d - ${CIRCLE.socket.toFixed(2)}, 0.024) * etched;
    vec4 seat = uSeats[i];
    vec3 own = uTones[i];
    float on = seat.x >= 0.0 ? 1.0 : 0.0;
    dark = max(dark, in_ * mix(0.62, 0.9, on) * etched);
    light = max(light * (1.0 - in_), rim * mix(0.55, 1.0, on));
    tone = mix(tone, own, max(in_, rim) * on);
    if (on < 0.5) continue;
    float halo;
    float mark = glyphAt(seat.x, q / ${(CIRCLE.socket * 0.98).toFixed(3)}, halo);
    // Drawn from left to right, as a hand would.
    float pen = smoothstep(seat.y * 1.3 - 0.15, seat.y * 1.3 - 0.3, q.x / ${(CIRCLE.socket * 2).toFixed(2)} + 0.5);
    mark = smoothstep(0.35, 0.6, mark * (0.72 + 0.5 * fine)) * pen;
    if (seat.w > 0.5) {
      // A hole: the sign is cut out of the ground and its edge burns.
      float star = step(0.94, hash2(floor(q * 26.0)));
      tone = mix(tone, mix(own, vec3(1.3), star * 0.8), in_ * (1.0 - mark));
      light = max(light, star * in_ * 0.35 * (1.0 - mark));
    }
    light = max(light, mark);
    glow += halo * pen * 0.75 * in_ + exp(-max(d - ${CIRCLE.socket.toFixed(2)}, 0.0) * 5.0) * (0.3 + seat.z * 1.4) * (1.0 - in_);
    light = max(light, seat.z * in_ * 0.85);
    // The spoke to the core.
    float along = dot(p, way);
    float off = abs(p.x * way.y - p.y * way.x);
    float spoke = (1.0 - smoothstep(0.022 * rough, 0.034 * rough + px, off)) * step(${CIRCLE.core.toFixed(2)}, along) * step(along, ${(CIRCLE.seats - CIRCLE.socket).toFixed(2)});
    spoke = max(spoke, (1.0 - smoothstep(0.016 * rough, 0.026 * rough + px, off)) * step(${(CIRCLE.seats + CIRCLE.socket).toFixed(2)}, along) * step(along, ${(CIRCLE.binding - 0.12).toFixed(2)}));
    spoke *= smoothstep(0.75, 1.0, seat.y);
    light = max(light, spoke);
    tone = mix(tone, own, spoke);
  }
  light = max(light, seats * etched);

  if (r < ${CIRCLE.core.toFixed(2)} && uMood.w >= 0.0) {
    float halo;
    float mark = glyphAt(uMood.w, p / 0.72, halo);
    mark = smoothstep(0.35, 0.6, mark * (0.7 + 0.5 * fine)) * uCut.z;
    light = max(light, mark * 0.8);
    glow += halo * 0.35 * uCut.z;
    rest *= 0.4;
  }
  for (int i = 0; i < 5; i++) {
    if (float(i) >= uState.y) break;
    float at = ${CIRCLE.echo.toFixed(1)} + float(i) * ${CIRCLE.echoStep.toFixed(1)};
    float beat = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uNow * 3.4 - float(i) * 1.1), 2.0);
    float d = r - at;
    light = max(light, CUT(d, 0.026) * 0.75 * beat);
    glow += exp(-abs(d) * 6.0) * 0.16 * beat;
  }
  if (uMood.x > 0.5) {
    light *= step(fract(angle / TURN * 24.0 + r * 0.7), 0.72);
    tone = mix(tone, vec3(0.53, 0.02, 0.04), 0.5 * step(0.5, fine));
  }
  // The circle lights the ground around it.
  float pool = exp(-max(0.0, r - ${CIRCLE.trench.toFixed(2)}) * 1.1) * (0.1 + 0.12 * uMood.z) * uCut.x;
  glow += pool * (0.6 + 0.6 * grain);

  float gone = uMood.y;
  float keep = smoothstep((1.0 - gone) * 3.5 + 0.02, (1.0 - gone) * 3.5 - 0.3, gone > 0.0 ? r : -1.0);
  float pulse = uFloor.w * (0.9 + 0.1 * sin(uNow * 9.0)) * (1.0 + 0.5 * uMood.z);
  light *= keep;
  glow *= keep * pulse;
  vec3 color = mix(vec3(0.012, 0.008, 0.016), residue, clamp(rest * keep, 0.0, 1.0) * (1.0 - dark * 0.6));
  float cover = max(dark, rest * keep);
  vec3 lit = mix(tone * 1.25, uHot * 1.6, smoothstep(0.62, 1.0, light * (0.6 + 0.6 * fine)) * 0.55) * pulse;
  color = mix(color, lit, light);
  cover = max(cover, light);
  float shine = clamp(glow, 0.0, 1.0);
  // The glow only adds; the cuts and the lines cover.
  float total = max(cover, shine);
  color = mix(tone * 1.1, color, cover / max(total, 1e-3));
  paint(color, clamp(total, 0.0, 1.0) * uCut.w * lying(), 1.0 - cover / max(total, 1e-3) * 0.9, vAt);
}
`;

/** `count` circles, hidden until their owner shows them. */
export function createDiscs(gear, { count, low }) {
  const cells = low ? 30 : 52;
  const geometry = new THREE.PlaneGeometry(1, 1, cells, cells).translate(0.5, 0.5, 0);
  const glyphs = createGlyphs(low);
  return Array.from({ length: count }, () => {
    const vec4 = () => ({ value: new THREE.Vector4() });
    const own = {
      uAt: vec4(), uCut: vec4(), uState: vec4(), uMood: vec4(), uFloor: vec4(), uGlyphs: { value: glyphs.texture },
      uSeats: { value: Array.from({ length: 5 }, () => new THREE.Vector4(-1, 0, 0, 0)) },
      uTones: { value: Array.from({ length: 5 }, () => new THREE.Color()) },
      uRest: { value: [new THREE.Color(), new THREE.Color()] },
      uLine: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
    };
    const material = gear.material({
      vertex, fragment, ground: true, offset: -4, uniforms: own,
      defines: { GLYPHS: `vec2(${glyphs.columns.toFixed(1)}, ${glyphs.rows.toFixed(1)})` },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 14;
    mesh.matrixAutoUpdate = false;
    gear.render.fx.add(mesh);
    const example = new THREE.Mesh(geometry, material);
    example.frustumCulled = false;
    gear.render.hold(example);
    return { mesh, u: own, used: false };
  });
}
