// Pieces that several recipes of Frost, Fire and Storm share: stars, pops, spark balls, residue.
import { elements } from '../../data/elements.js';

export const ICE = elements.frost.palette;
export const FLAME = elements.fire.palette;
export const VOLT = elements.storm.palette;
const SMOKE = FLAME.accent;
const TURN = Math.PI * 2;

const scratch = { x: 0, y: 0, z: 0 };

/** One frame of light at a casting hand. */
export function muzzle(fx, id, hex, size = 0.7, socket = 'Cast_R') {
  if (!fx.socket(id, socket, scratch)) return;
  const { x, y, z } = scratch;
  fx.cards.put({ x, y, z, cell: 'glow', size, end: 1.4, life: 0.08, hex, bright: 1.8, add: 1, imp: 3, erode: 0 });
  fx.cards.put({ x, y, z, cell: 'spark', size: size * 1.3, end: 0.4, life: 0.07, hex: '#ffffff', bright: 2, add: 0.6, imp: 2 });
}

/** Light on the ground and, where there is one, the real light. */
export function lightPool(fx, x, z, r, hex, life, strength = 0.55) {
  fx.ring.pulse({ x, z, r: 0.01, width: r * 2, style: 'pool', hex, to: hex, alpha: strength * 0.7, add: 1, life, erode: 0.6, lift: 0.06 });
  fx.light.flash({ x, y: fx.ground(x, z) + 1.2, z, hex, intensity: 26 * strength, range: r * 2.6, life });
}

// ---- Frost -------------------------------------------------------------------------------------

/** A six-point star of needles that snaps out and then hangs dead still. */
export function iceStar(fx, x, y, z, r, imp = 3) {
  const turn = fx.rng.next() * TURN;
  for (let i = 0; i < 12; i++) {
    const long = i % 2 ? r * 0.55 : r;
    fx.particles.put({
      x, y, z, cell: 'needle', size: long * 0.45, end: 2.4, thin: 0.75, pivot: 1, turn: turn + (i / 12) * TURN,
      life: 0.42, hex: i % 2 ? ICE.body : ICE.core, to: ICE.body, bright: 1.35, erode: 0.9, imp,
    });
  }
  fx.cards.put({ x, y, z, cell: 'glow', size: r * 2, end: 1.2, life: 0.16, hex: ICE.body, bright: 1.3, add: 0.9, imp: 2, erode: 0 });
  fx.particles.burst({
    n: 16, imp: 2, x, y, z, cell: ['shard', 'flake'], size: [0.05, 0.13], life: [0.45, 0.8], speed: [3, 7], drag: 9,
    gravity: 1.6, hex: ICE.core, to: ICE.deep, bright: 1.2, spin: [-3, 3],
  });
}

/** Shards of real ice that fly and bounce. */
export function iceShards(fx, x, y, z, n, size, speed, dir = [0, 1, 0], cone = 0.7) {
  fx.solids.chunks({
    shape: 'splinter', n, x, y, z, dir, cone, speed: [speed * 0.5, speed], up: [1, 3], size, spread: 0.15,
    hex: [ICE.core, ICE.body, '#CFEAFF'], bright: 1.15, life: [0.8, 1.6],
  });
}

export function rime(fx, x, z, r, life) {
  fx.decal.look({ x, z, r, mask: 'fern', hex: '#F2FAFF', to: ICE.body, bright: 1.15, grow: 0.14, life, alpha: 0.95 });
}

/** Needles standing on the ground around a place, leaning outwards. */
export function standingNeedles(fx, x, z, n, r, height, stay, delay = 0) {
  const count = fx.budget.count(n, 2);
  for (let i = 0; i < count; i++) {
    const a = fx.rng.next() * TURN;
    const d = r * Math.sqrt(fx.rng.next());
    const h = height * fx.rng.range(0.5, 1);
    const lean = 0.35 * (d / Math.max(r, 0.01));
    fx.solids.growth({
      shape: 'spike', x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, dir: [Math.sin(a) * lean, 1, Math.cos(a) * lean],
      size: [h * 0.55, h, h * 0.55], hex: fx.rng.next() < 0.4 ? ICE.core : '#BFE2FF', rise: 0.05, stay: stay * fx.rng.range(0.8, 1), sink: 0.25, delay,
    });
  }
}

export function coldMist(fx, x, z, r, life, n = 3) {
  const y = fx.ground(x, z) + 0.15;
  fx.cards.burst({
    n, imp: 1, x, y, z, disc: r * 0.6, cell: ['dust', 'puff'], align: 'up', turn: 0, size: [r * 0.5, r * 0.8], thin: 1.25, end: 1.4, alpha: 0.55, life: [life * 0.7, life],
    hex: '#E6F2FC', to: '#B4CFEA', bright: 1.05, speed: 0.15, dir: [1, 0, 0], cone: 0.9, appear: 0.2, erode: 1,
  });
}

// ---- Fire --------------------------------------------------------------------------------------

/** Sparks that climb and curl. */
export function embers(fx, x, y, z, n, r, up = 2.4, imp = 2) {
  fx.particles.burst({
    n, imp, x, y, z, spread: r, cell: 'spark', align: 'velocity', size: [0.05, 0.11], thin: 2, stretch: 0.25, end: 0.3,
    life: [0.5, 1.3], speed: [0.4, 1.8], up: [up * 0.5, up * 1.4], gravity: -1.2, drag: 1.4, hex: '#FFD27A', to: FLAME.deep, bright: 2, add: 0.6,
  });
}

/** Dark painted smoke that rises. */
export function smoke(fx, x, y, z, n, size, rise, life, imp = 1, hex = SMOKE) {
  fx.cards.burst({
    n, imp, x, y, z, spread: size * 0.35, cell: ['puff', 'billow'], size: [size * 0.6, size], end: 1.7, life: [life * 0.7, life],
    speed: 0.3, up: [rise * 0.7, rise], drag: 0.7, hex, to: '#5A4A56', bright: 1, spin: [-0.5, 0.5], appear: 0.12, erode: 1,
  });
}

/** Tongues that burst outwards from a point and climb. */
export function flamePop(fx, x, y, z, r, imp = 3) {
  const n = Math.max(4, Math.round(7 * Math.min(1.4, r) * (fx.low ? 0.6 : 1)));
  for (let i = 0; i < n; i++) {
    // Fire opens like a crown: long upwards, short to the sides, nothing below.
    const a = ((i + 0.5) / n - 0.5) * 4.2 + fx.rng.range(-0.2, 0.2);
    fx.particles.put({
      x, y: y - r * 0.25, z, cell: ['plume', 'curl', 'tongue'], size: r * fx.rng.range(0.8, 1.1) * (0.85 + 0.45 * Math.cos(a)), end: 1.35, pivot: 0.9, turn: -a,
      thin: 0.95, life: fx.rng.range(0.22, 0.34), hex: '#ffffff', to: FLAME.deep, bright: 1.5, dim: 0.9, erode: 1, imp,
    });
  }
  fx.cards.put({ x, y, z, cell: 'glow', size: r * 2.6, end: 1.3, life: 0.2, hex: FLAME.body, bright: 1.4, add: 1, imp: 2, erode: 0 });
  fx.particles.put({ x, y, z, cell: 'billow', size: r * 0.7, end: 1.5, life: 0.1, hex: FLAME.core, bright: 1.5, erode: 0.9, imp });
  embers(fx, x, y, z, 14, r * 0.35, 3);
}

/** Standing flames that flicker in place: at the edge of burning ground, on tufts. */
export function flame(fx, x, y, z, size, life, imp = 2, delay = 0) {
  return fx.cards.put({
    x, y: y - size * 0.05, z, cell: 'tongue', anim: 'flame', align: 'up', turn: 0, pivot: 1, thin: 0.8, size, end: 0.75, life, delay,
    hex: '#ffffff', to: '#FF9A6A', bright: 1.4, appear: 0.04, erode: 0.6, imp,
  });
}

export function scorch(fx, x, z, r, life, heat = 4) {
  fx.decal.look({ x, z, r, mask: 'blot', hex: '#0F0A0D', to: FLAME.body, dim: 1.5, heat, life, grow: 0.05, alpha: 0.94 });
}

// ---- Storm -------------------------------------------------------------------------------------

/** Lightning between two points. */
export function lightning(fx, ax, ay, az, bx, by, bz, o = {}) {
  return fx.bolt.strike({ ax, ay, az, bx, by, bz, hex: VOLT.body, halo: VOLT.deep, ...o });
}

export function sparks(fx, x, y, z, n, speed = 6, imp = 2) {
  fx.particles.burst({
    n, imp, x, y, z, cell: 'spark', align: 'velocity', size: [0.05, 0.1], thin: 1.6, stretch: 0.5, end: 0.3, life: [0.15, 0.4],
    speed: [speed * 0.4, speed], up: [0.5, 2], gravity: 12, drag: 2, hex: VOLT.accent, to: VOLT.body, bright: 2.2, add: 0.5,
  });
}

/** A ball of short arcs around a point. */
export function sparkBall(fx, x, y, z, r, imp = 3) {
  const n = fx.low ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const a = fx.rng.next() * TURN;
    const h = fx.rng.range(-0.7, 0.9);
    const w = Math.sqrt(Math.max(0, 1 - h * h));
    lightning(fx, x, y, z, x + Math.cos(a) * w * r, y + h * r, z + Math.sin(a) * w * r, { width: 0.022, kinks: 4, forks: 0, jag: 0.22, life: 0.07, after: 0.12 });
  }
  fx.cards.put({ x, y, z, cell: 'glow', size: r * 3, end: 0.8, life: 0.12, hex: VOLT.body, bright: 1.4, add: 1, imp: 2, erode: 0 });
  fx.particles.put({ x, y, z, cell: 'dab', size: r * 0.7, end: 0.5, life: 0.08, hex: '#ffffff', bright: 2.4, imp });
  sparks(fx, x, y, z, 10, 6, 2);
}

export function scorchTree(fx, x, z, r, life) {
  // Twelve places on Low: the tree alone tells the story there.
  if (!fx.low) fx.decal.look({ x, z, r: r * 1.02, mask: 'blot', hex: '#161026', to: '#161026', life: life * 0.9, grow: 0.02, alpha: 0.45 });
  fx.decal.look({ x, z, r, mask: 'tree', hex: '#FFF3A0', to: '#8A6BFF', bright: 1.7, dim: 1.1, life, grow: 0.05, fade: life * 0.75 });
}
