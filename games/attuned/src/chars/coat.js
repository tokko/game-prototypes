// What a body shows of its state: the coat with its shift (VISUAL.md 5), and the marks of statuses (7b.1).
// The shader is in coat.glsl.js; here are its uniforms and how they follow from an ActorView.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../core/math.js';
import { patchCode } from './coat.glsl.js';

const DONE = 2;                  // a front beyond every limb
const LIMBS = 0.72;              // where the front waits while the Afterglow lasts: elbows and knees
const END = 1.1;
// Factors on shadow, body, highlight, extremity, edge and mane from root to tip. White fur in the sun must
// stay below the threshold of the bloom, and in the lit frame Storm must be clearly darker than Stone also
// without its colour.
const WHITE = [0.62, 0.93, 0.9, 0.82, 1, 0.85, 0.85, 0.85];
const TRIM = { frost: WHITE, storm: [0.8, 0.78, 0.36, 0.8], stone: [1.15, 1.14, 1.05, 1.1] };
const STORM_STEPS = [0.2, 0.42, 0.6, LIMBS];

/** Colours of the coats as a texture: a row per element and the neutral coat of the sheet. */
export function coatRamp(data) {
  const { coat } = data.palette;
  const rows = data.actors.wolf.elements.map((id) => {
    const c = coat[id];
    const middle = id === 'fire' ? '#E2451B' : new THREE.Color(c.maneRoot).lerp(new THREE.Color(c.maneTip), id === 'storm' ? 0.12 : 0.42);
    return [c.shadow, c.body, c.highlight, c.extremity, c.edge, c.maneRoot, middle, c.maneTip, c.eyes, c.veins];
  });
  const trims = [...data.actors.wolf.elements.map((id) => TRIM[id]), WHITE];
  const bare = coat.frost;
  rows.push([bare.shadow, bare.body, bare.highlight, bare.body, bare.edge, bare.maneRoot, bare.body, bare.highlight, coat.neutral.eyes, coat.neutral.veins]);
  const width = rows[0].length;
  const pixels = new Float32Array(rows.length * width * 4);
  rows.flat().forEach((colour, i) => {
    new THREE.Color(colour).multiplyScalar(trims[Math.floor(i / width)]?.[i % width] ?? 1).toArray(pixels, i * 4);
    pixels[i * 4 + 3] = 1;
  });
  const texture = new THREE.DataTexture(pixels, width, rows.length, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return { texture, edges: new Map(data.actors.wolf.elements.map((id) => [id, new THREE.Color(coat[id].edge)])) };
}

/** The uniforms of one body. All its materials share them. */
export function bodyUniforms(shared, { height, chest }) {
  const zero = () => ({ value: 0 });
  return {
    uBodyTime: shared.time, uBodyBrush: shared.brush, uBodySun: shared.sun,
    uBodySize: { value: new THREE.Vector2(height, chest) },
    uChill: zero(), uBurn: zero(), uCharge: zero(), uCracked: zero(), uHollow: zero(), uSoaked: zero(),
    uWither: zero(), uSlagged: zero(), uGrey: zero(), uMute: zero(),
    uGone: zero(), uGoneColor: { value: new THREE.Color('#E8485A') },
  };
}

export function coatUniforms(shared) {
  const zero = () => ({ value: 0 });
  return {
    uCoatRamp: { value: shared.ramp.texture }, uFrom: zero(), uTo: zero(), uFront: { value: DONE }, uFrontMode: zero(),
    uAfterglow: zero(), uCadence: zero(), uDrain: { value: new THREE.Vector2() }, uIgnite: zero(), uMane: zero(),
    uStand: zero(), uGlyph: zero(), uGlyphAt: { value: new THREE.Vector4(0, -9, 0, 0.08) },
    uTuck: { value: new THREE.Vector3() }, uCoatEye: { value: new THREE.Vector3(0, -9, 0) },
  };
}

/** A patch for `makePaint`: variants `body`, `skin`, `hair`, `gear`, `all`, `robe`, `ashen`, `weapon`. */
export const bodyPatch = (variant, uniforms) => ({ key: `body-${variant}`, uniforms, ...patchCode(variant) });

/** The front of a shift at `t` seconds of its 0.7, in units of `_chest`. */
export function frontAt(t, element) {
  if (t < 0.25) return -0.1;
  if (element === 'storm') return STORM_STEPS[Math.min(Math.floor((t - 0.25) / 0.07), 3)];
  const x = clamp((t - 0.25) / 0.28, 0, 1);
  return LIMBS * (1 - (1 - x) ** 1.35);
}

/**
 * Follows shift, afterglow and element of one actor. `update` returns { from, to, front, mode, border,
 * drain: [place, strength], ignite, mane, glyph } with elements by name.
 */
export function createCoatState(element) {
  const out = {
    from: element, to: element, front: DONE, mode: element, border: 0, drainAt: 0, drain: 0, ignite: 0, mane: 0, glyph: element,
  };
  let creepFrom = 0;
  out.update = (view, now, dt) => {
    const { shift, afterglow } = view;
    out.drain = out.ignite = out.mane = 0;
    const pace = shift ? Math.max(shift.readyAt - shift.t0, 0.01) / 0.25 : 1;
    const t = shift ? (now - shift.t0) / pace : 9;
    if (shift) {
      out.from = shift.from;
      out.to = out.mode = shift.to;
      out.glyph = t < 0.25 ? shift.from : shift.to;
    } else if (view.element !== out.to) {
      out.from = out.to = out.mode = out.glyph = view.element;
      out.front = DONE;
    }
    if (t < 0.53) {
      out.front = frontAt(t, shift.to);
      out.border = t < 0.25 ? 0 : 1;
      out.drainAt = 1.08 - 1.08 * clamp(t / 0.1, 0, 1);
      out.drain = 1 - smoothstep(0.1, 0.15, t);
      out.ignite = smoothstep(0.08, 0.2, t) * (1 - smoothstep(0.27, 0.4, t));
      out.mane = shift.to === 'fire' ? smoothstep(0.22, 0.3, t) * (1 - smoothstep(0.42, 0.6, t)) : 0;
      creepFrom = now;
      return out;
    }
    if (out.front >= DONE) return out;
    if (afterglow?.element === out.from) {
      const k = clamp((now - creepFrom) / Math.max(afterglow.until - creepFrom, 0.01), 0, 1);
      out.front = Math.max(out.front, LIMBS + (END - LIMBS) * k);
      out.border = damp(out.border, 0.55, 6, dt);
    } else {
      out.front += ((END - LIMBS) / 0.1) * dt;
    }
    if (out.front >= END) {
      out.front = DONE;
      out.border = 0;
      out.from = out.to;
    }
    return out;
  };
  return out;
}

export function applyCoat(u, state, view, now, dt, order) {
  u.uFrom.value = order.indexOf(state.from);
  u.uTo.value = order.indexOf(state.to);
  u.uFront.value = state.front;
  u.uFrontMode.value = order.indexOf(state.mode);
  u.uAfterglow.value = state.border;
  u.uDrain.value.set(state.drainAt, state.drain);
  u.uIgnite.value = state.ignite;
  u.uMane.value = state.mane;
  u.uGlyph.value = order.indexOf(state.glyph);
  // A step lights from root to tip in 0.15 s; the last tiers flicker before they go out.
  const steps = view.cadence?.steps ?? 0;
  const c = u.uCadence;
  c.value = steps > c.value ? Math.min(c.value + dt / 0.15, steps) : Math.max(c.value - dt / 0.2, steps);
  if (steps && view.cadence.until - now < 1 && Math.floor(now * 16) % 2) c.value = Math.max(steps - 0.4, 0);
  const electric = state.to === 'storm' && state.front > 0.3;
  const jitter = electric ? 0.85 + 0.3 * Math.abs(Math.sin(Math.floor(now * 20) * 12.9)) : 0;
  u.uStand.value = damp(u.uStand.value, electric ? jitter : state.to === 'stone' && state.front > 0.6 ? -0.25 : 0, electric ? 30 : 8, dt);
}

const NONE = Object.freeze([]);
const amount = (statuses, id) => {
  for (const s of statuses) if (s.id === id) return s.stacks || 1;
  return 0;
};

/** The marks of 8.2 from the snapshot alone. They come and go within 0.2 s. */
export function applyMarks(u, view, dt) {
  const statuses = view.statuses ?? NONE;
  const wither = Math.min(amount(statuses, 'wither') / 8, 1);
  const hollow = Math.min(amount(statuses, 'hollow'), 1);
  const stasis = Math.min(amount(statuses, 'stasis'), 1);
  const to = (uniform, target) => {
    uniform.value = damp(uniform.value, target, 16, dt);
    if (Math.abs(uniform.value - target) < 0.004) uniform.value = target;
  };
  to(u.uChill, amount(statuses, 'frozen') ? 1 : Math.min(amount(statuses, 'chill') / 3, 1));
  to(u.uBurn, Math.min(amount(statuses, 'burn'), 1));
  to(u.uCharge, Math.min(amount(statuses, 'charge'), 1));
  to(u.uCracked, Math.min(amount(statuses, 'cracked'), 1));
  to(u.uHollow, hollow);
  to(u.uSoaked, Math.min(amount(statuses, 'soaked'), 1));
  to(u.uWither, wither);
  to(u.uSlagged, Math.min(amount(statuses, 'slagged'), 1));
  to(u.uGrey, Math.max(wither, 0.4 * hollow, stasis));
  to(u.uMute, Math.min(amount(statuses, 'silenced'), 1));
}
