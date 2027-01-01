// The reactions beyond the first slice (VISUAL 7b.2). Every one opens with the shared frame and then
// goes further than the two spells that met: it reshapes the ground and the air around the victim.
import { distanceTo } from '../../core/shapes.js';
import { elements } from '../../data/elements.js';
import { palette } from '../../data/palette.js';
import { coldMist, embers, FLAME, flame, flamePop, ICE, iceShards, iceStar, lightning, lightPool, rime, scorch, scorchTree, smoke, sparkBall, sparks, standingNeedles, VOLT } from './common.js';
import { claim } from './links.js';
import { reactionFrame, sourceOf } from './slice_reactions.js';

const TURN = Math.PI * 2;
const TIDE = elements.tide.palette;
const STONE = elements.stone.palette;
const VOID = elements.void.palette;
const LIFE = elements.lifedeath.palette;
const ASH = palette.death;
const STRAW = '#B8A070';
const MUD = ['#3A2A1E', '#4C3826', '#5A4A3C', '#2F2218'];
const at = { x: 0, y: 0, z: 0 };
const from = { x: 0, y: 0, z: 0 };

const bodyOf = (fx, e) => {
  const view = fx.actor(e.victim);
  return { y: fx.ground(e.x, e.z), h: view?.h ?? 1.8, r: view?.r ?? 0.45 };
};

/** A rope of matter thrown on an arc: the head flies, the rest follows it. */
function rope(fx, x, y, z, a, far, high, time, look) {
  const line = fx.ribbon.take({ style: 'water', width: 0.14, life: 0.2, taper: 0.8, gap: 0.08, ...look });
  const ground = fx.ground(x + Math.sin(a) * far, z + Math.cos(a) * far);
  fx.handles.add({
    name: 'rope', until: fx.now + time,
    update(dt, age) {
      const t = Math.min(1, age / time);
      line?.push(x + Math.sin(a) * far * t, y + (ground - y) * t + 4 * high * t * (1 - t), z + Math.cos(a) * far * t);
    },
    end: () => line?.release(),
  });
}

/** Feathers from around a point, tip first: black ones, or white ones on their way to an ally. */
function feathers(fx, x, y, z, n, o) {
  fx.particles.burst({
    n, imp: 4, x, y, z, spread: 0.35, cell: 'feather', align: 'velocity', size: [0.5, 0.74], life: [0.6, 1.1], speed: [3, 6], drag: 5, gravity: 1,
    hex: '#FFFFFF', bright: 2.2, erode: 0.7, ...o,
  });
}

/** Darkness where light was: a Void part of a reaction takes light away before it gives any. */
function gloom(fx, x, y, z, r, life) {
  fx.ring.pulse({ x, z, r: 0.01, width: r * 2, style: 'pool', hex: VOID.shadow, to: VOID.shadow, alpha: 0.95, life, erode: 0.5, lift: 0.07 });
  fx.cards.put({ x, y, z, cell: 'glow', size: r * 0.85, end: 0.3, life: life * 0.7, hex: VOID.shadow, bright: 1, erode: 0, imp: 3 });
}

/** One brush stroke across a body, drawn from its high end to its low end. `px, pz` points sideways. */
function stroke(fx, x, y, z, px, pz, o) {
  const line = fx.ribbon.take({ style: 'streak', erode: 0.35, ...o.look });
  if (!line) return;
  const n = 20;
  fx.handles.add({
    name: 'stroke', until: fx.now + o.time + o.stay,
    update(dt, age) {
      const front = Math.min(1, age / o.time);
      const wane = 1 - Math.max(0, age - o.time) / o.stay;
      for (let i = 0; i < n; i++) {
        const t = front * (1 - i / (n - 1));
        const side = (t * 2 - 1) * o.half;
        const bow = o.bow * (1 - (t * 2 - 1) ** 2);
        line.set(i, x + px * side - pz * bow, y + o.tilt * (1 - t * 2), z + pz * side + px * bow, o.width * Math.sin(Math.PI * (0.06 + 0.9 * t)) ** 1.3 * (0.35 + 0.65 * wane));
      }
    },
    end: () => line.release(0.12),
  });
}

/** Unit vector across the blow that came from `from`. */
function across(e) {
  const dx = e.x - from.x;
  const dz = e.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  return [-dz / d, dx / d];
}

/** What arrives on a friend: a ring of lantern light, white feathers and petals. */
function bloom(fx, x, y, z) {
  fx.ring.pulse({ x, z, r: [0.3, 1.3], width: [0.24, 0.04], life: 0.6, hex: LIFE.core, to: LIFE.body, bright: 1.5, ease: 2, erode: 0.5 });
  fx.cards.put({ x, y, z, cell: 'glow', size: 2.6, end: 1.3, life: 0.55, hex: LIFE.body, bright: 1.2, add: 1, erode: 0, imp: 3 });
  feathers(fx, x, y - 0.3, z, 5, { cell: 'quill', size: [0.26, 0.4], speed: [0.6, 1.2], up: [1.2, 2.2], drag: 1.8, gravity: 0, life: [0.8, 1.3], bright: 1.2 });
  fx.decal.look({ x, z, r: 0.9, mask: 'petals', hex: LIFE.core, to: '#E8B04A', bright: 1.2, grow: 0.25, life: 2.6 });
}

/** A hard jet of steam, straight up. */
function steamJet(fx, x, z, high, size, core) {
  const y = fx.ground(x, z);
  fx.beam.take({ ax: x, ay: y, az: z, bx: x, by: y + high, bz: z, style: 'light', width: 0.34 * size, widthEnd: 0.1 * size, hex: '#FFFFFF', core, bright: 1.35, white: 1.9, life: 0.2 });
  const n = fx.budget.count(Math.round(22 * size), 3);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    fx.cards.put({
      x: x + fx.rng.range(-0.12, 0.12), y: y + 0.3 + high * 0.25 * t, z: z + fx.rng.range(-0.12, 0.12), v: [fx.rng.range(-0.7, 0.7), high * (2.5 + 3.6 * t), fx.rng.range(-0.7, 0.7)], drag: 5.5, gravity: -0.3,
      cell: ['puff', 'billow'], size: (0.55 + 0.75 * t) * size, end: 1.9, life: fx.rng.range(0.55, 1.1), delay: t * 0.12, hex: '#FFFFFF', to: '#D8D2DC', bright: 1.15, spin: [-1, 1], erode: 1, imp: 3,
    });
  }
  fx.particles.burst({ n: 24, imp: 3, x, y: y + 0.5, z, spread: 0.2, dir: [0, 1, 0], cone: 0.16, speed: [9, 17], drag: 1.6, gravity: 13, cell: 'drop', align: 'velocity', thin: 0.5, stretch: 0.1, size: [0.1, 0.22], life: [0.4, 0.8], hex: '#FFFFFF', to: '#FFE2C4', bright: 1.5 });
}

// ---- Soaked meets the other elements --------------------------------------------------------------

const flashFreeze = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.09);
    const { y, h } = bodyOf(fx, e);
    fx.screen.shake('medium');
    fx.screen.punch(-0.8, 0.16);
    fx.cards.put({ x: e.x, y: y + h / 2, z: e.z, cell: 'glow', size: h * 2.2, life: 0.1, hex: '#FFFFFF', bright: 1.8, add: 1, erode: 0, imp: 4 });
    fx.decal.look({ x: e.x, z: e.z, r: 2.5, style: 'ice', hex: '#7CC7CF', to: '#1F6A7C', grow: 0.06, life: 3.4, fade: 0.7 });
    fx.decal.look({ x: e.x, z: e.z, r: 3.2, mask: 'star', hex: '#FFFFFF', to: '#BDEBEA', bright: 1.3, grow: 0.05, life: 2.6 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.6, 3.6], width: [0.7, 0.06], style: 'shock', life: 0.26, hex: '#FFFFFF', to: '#A8E6EA', bright: 1.6 });
    // The splash stands where it was: each jet of water is a bow of ice that never comes down.
    const arms = fx.low ? 5 : 9;
    const turn = fx.rng.next() * TURN;
    for (let i = 0; i < arms; i++) {
      const a = turn + ((i + fx.rng.range(-0.2, 0.2)) / arms) * TURN;
      const far = fx.rng.range(1.1, 1.9);
      const high = fx.rng.range(0.8, 1.45);
      const links = 5;
      for (let j = 0; j < links; j++) {
        const t = (j / links) * 0.86;
        const d = 0.55 + far * t;
        const x = e.x + Math.sin(a) * d;
        const z = e.z + Math.cos(a) * d;
        const long = (0.95 - 0.35 * t) * (0.7 + high * 0.3);
        fx.solids.growth({
          shape: 'spike', x, y: y + 4 * high * t * (1 - t) - 0.06, z, dir: [Math.sin(a) * far, 4 * high * (1 - 2 * t), Math.cos(a) * far], size: [long * (0.95 - 0.4 * t), long, long * (0.95 - 0.4 * t)],
          hex: j % 2 ? '#BFEDEA' : '#E8FFFA', bright: 1.15, rise: 0.03, stay: 1.5 + fx.rng.next() * 0.5, sink: 0.3, delay: t * 0.04, imp: 3,
        });
      }
    }
    standingNeedles(fx, e.x, e.z, 16, 2.2, 0.5, 2.4, 0.03);
    // Drops that were falling hang as icicles, then drop all together.
    fx.particles.burst({ n: 34, imp: 3, x: e.x, y: y + 1.2, z: e.z, spread: 1.7, cell: ['needle', 'shard'], align: 'velocity', dir: [0, -1, 0], cone: 0, speed: 0.03, gravity: 0.5, size: [0.12, 0.3], thin: 0.8, life: [0.7, 1.3], hex: '#FFFFFF', to: '#A8E6EA', bright: 1.5, erode: 0.4 });
    iceStar(fx, e.x, e.y, e.z, 1.9, 4);
    lightPool(fx, e.x, e.z, 3.6, ICE.body, 0.35, 0.9);
    coldMist(fx, e.x, e.z, 2.6, 1.6, 5);
  },
};

const mire = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.07);
    const { y } = bodyOf(fx, e);
    fx.screen.shake('medium');
    fx.decal.look({ x: e.x, z: e.z, r: 3.1, mask: 'blot', hex: '#2A1D14', to: '#4C3826', dim: 1.1, grow: 0.16, life: 4.4, alpha: 0.97 });
    fx.decal.look({ x: e.x, z: e.z, r: 3.6, mask: 'splash', hex: '#241810', to: '#3A2A1E', grow: 0.2, life: 3.6 });
    // The ground itself turns over: clods heave up around the victim and are sucked down again.
    const clods = fx.budget.count(13, 3);
    for (let i = 0; i < clods; i++) {
      const a = (i / clods) * TURN + fx.rng.range(-0.2, 0.2);
      const d = fx.rng.range(1.3, 2.3);
      const s = fx.rng.range(0.6, 1.15);
      fx.solids.growth({ shape: i % 3 ? 'wedge' : 'slab', x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, dir: [Math.sin(a) * 0.7, 1, Math.cos(a) * 0.7], size: [s, s * 0.95, s], hex: fx.rng.pick(MUD), bright: 1.15, rise: 0.09, stay: fx.rng.range(0.35, 0.6), sink: 0.75, imp: 3 });
    }
    const ropes = fx.low ? 4 : 11;
    for (let i = 0; i < ropes; i++) {
      const a = ((i + fx.rng.next() * 0.6) / ropes) * TURN;
      rope(fx, e.x + Math.sin(a) * 0.5, y + 0.2, e.z + Math.cos(a) * 0.5, a, fx.rng.range(1.4, 2.9), fx.rng.range(1.1, 2.2), fx.rng.range(0.42, 0.6), { style: 'smoke', width: fx.rng.range(0.13, 0.22), life: 0.26, hex: '#6A5038', to: '#2F2218', bright: 1.1, erode: 0.2 });
    }
    fx.solids.chunks({ shape: 'rock', n: 30, imp: 3, x: e.x, y: y + 0.3, z: e.z, spread: 0.6, dir: [0, 1, 0], cone: 0.6, speed: [4, 9], size: [0.1, 0.34], hex: MUD, bright: 1.15, life: [0.9, 1.7] });
    fx.particles.burst({ n: 36, imp: 3, x: e.x, y: y + 0.3, z: e.z, spread: 0.5, dir: [0, 1, 0], cone: 0.5, speed: [4, 9], gravity: 13, cell: 'drop', align: 'velocity', size: [0.14, 0.34], thin: 0.9, life: [0.5, 0.9], floor: y + 0.05, hex: '#7A5E42', to: '#33251A', bright: 1.1, erode: 0.3 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 3.3], width: [0.9, 0.16], style: 'shock', life: 0.42, hex: '#C9B08A', to: '#5A4330', bright: 1.1 });
    // Slow thick ripples run back inwards: the sink, not the splash, has the last word.
    for (let i = 0; i < 4; i++) fx.ring.pulse({ x: e.x, z: e.z, r: [2.4, 0.5], width: [0.16, 0.07], delay: 0.35 + i * 0.32, life: 1.1, ease: 1.2, hex: '#A58C6C', to: '#5A4330', alpha: 0.85, erode: 0.5 });
  },
};

const undertow = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.07);
    const { y } = bodyOf(fx, e);
    const spin = fx.rng.next() < 0.5 ? 1 : -1;
    gloom(fx, e.x, y + 1, e.z, 3.4, 0.55);
    fx.decal.look({ x: e.x, z: e.z, r: 2.4, style: 'water', hex: TIDE.shadow, to: TIDE.deep, grow: 0.2, life: 1.6, fade: 0.5 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [7.5, 0.6], width: [0.1, 0.05], life: 0.42, ease: 0.6, hex: VOID.core, to: VOID.body, bright: 1.7 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [6, 0.5], width: [1.1, 0.3], style: 'shock', life: 0.42, ease: 0.6, hex: TIDE.core, to: TIDE.body, alpha: 0.85, erode: 0.6 });
    for (let i = 0; i < 5; i++) fx.ring.pulse({ x: e.x, z: e.z, lift: 0.08, r: [2.5 - i * 0.1, 0.25], width: [0.2, 0.06], from: (i / 5) * TURN, arc: 2.3, spin: spin * 1.5, delay: i * 0.1, life: 1, ease: 1.1, hex: TIDE.core, to: '#8FC9B6', alpha: 0.95, erode: 0.6 });
    // The water of the whole place comes in on a spiral.
    const arms = fx.low ? 4 : 10;
    for (let i = 0; i < arms; i++) spiralIn(fx, e.x, y, e.z, (i / arms) * TURN + fx.rng.range(-0.15, 0.15), fx.rng.range(4.2, 6.5), spin, fx.rng.range(0, 0.1));
    for (const id of e.targets) if (id !== e.victim) drag(fx, id, e.x, y + 0.7, e.z, spin);
    fx.particles.burst({ n: 60, imp: 3, x: e.x, y: y + 0.7, z: e.z, disc: 6, cell: 'drop', align: 'velocity', size: [0.12, 0.28], thin: 0.7, pull: [e.x, y + 0.5, e.z], bow: [0.4, 1.6], life: [0.3, 0.46], hex: '#FFFFFF', to: TIDE.body, bright: 1.3, erode: 0.2 });
    fx.handles.after(0.44, () => {
      fx.screen.shake('medium');
      fx.cards.put({ x: e.x, y: y + 0.8, z: e.z, cell: 'dab', size: 1.5, end: 0.2, life: 0.14, hex: VOID.shadow, bright: 1, imp: 4 });
      fx.cards.put({ x: e.x, y: y + 0.8, z: e.z, cell: 'ring', size: 1.9, end: 0.4, life: 0.16, hex: VOID.core, to: VOID.body, bright: 2, erode: 0, imp: 4 });
      const crown = fx.low ? 4 : 10;
      for (let i = 0; i < crown; i++) rope(fx, e.x, y + 0.2, e.z, ((i + fx.rng.next() * 0.5) / crown) * TURN, fx.rng.range(1, 2.3), fx.rng.range(1.5, 2.9), fx.rng.range(0.45, 0.62), { width: fx.rng.range(0.16, 0.26), hex: '#3FA98A', to: TIDE.deep, life: 0.26 });
      splash(fx, e.x, y, e.z, 1.3);
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 3.4], width: [0.9, 0.08], style: 'shock', life: 0.4, hex: '#FFFFFF', to: TIDE.body, bright: 1.25 });
    });
  },
};

/** An arm of water that runs around the middle and into it. */
function spiralIn(fx, x, y, z, a, r, spin, delay) {
  fx.handles.after(delay, () => {
    const line = fx.ribbon.take({ style: 'water', hex: '#3FA98A', to: TIDE.deep, width: fx.rng.range(0.16, 0.3), life: 0.24, gap: 0.14, taper: 0.7, bright: 1.1, erode: 0.4 });
    const time = 0.42;
    fx.handles.add({
      name: 'undertow', until: fx.now + time,
      update(dt, age) {
        const t = Math.min(1, age / time);
        const d = r * (1 - t ** 1.5) + 0.15;
        const b = a + spin * 2.3 * t * t;
        const px = x + Math.sin(b) * d;
        const pz = z + Math.cos(b) * d;
        line?.push(px, fx.ground(px, pz) + 0.25 + 0.55 * Math.sin(Math.PI * t), pz);
      },
      end: () => line?.release(),
    });
  });
}

/** The water that holds a body drags it: a taut rope with a wave along it. */
function drag(fx, id, x, y, z, spin) {
  if (!fx.socket(id, 'Cast_Chest', at)) return;
  const line = fx.ribbon.take({ style: 'water', hex: '#3FA98A', to: TIDE.deep, bright: 1.15, erode: 0.2 });
  splash(fx, at.x, fx.ground(at.x, at.z), at.z, 0.6);
  if (!line) return;
  fx.handles.add({
    name: 'undertow rope', until: fx.now + 0.45,
    update(dt, age) {
      if (!fx.socket(id, 'Cast_Chest', at)) return;
      const dx = at.x - x;
      const dz = at.z - z;
      const d = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < 20; i++) {
        const t = i / 19;
        const bow = Math.sin(Math.PI * t) * spin * 0.22 * d + Math.sin(t * 12 - age * 30) * 0.08;
        line.set(i, x + dx * t - (dz / d) * bow, y + (at.y - y) * t, z + dz * t + (dx / d) * bow, 0.2 + 0.1 * Math.sin(t * 16 - age * 40));
      }
    },
    end: () => line.release(0.12),
  });
}

/** White drops and foam thrown up from wet ground. */
function splash(fx, x, y, z, size) {
  fx.particles.burst({ n: Math.round(34 * size), imp: 3, x, y: y + 0.2, z, spread: 0.4 * size, dir: [0, 1, 0], cone: 0.5, speed: [3 * size, 8 * size], gravity: 13, drag: 0.6, cell: 'drop', align: 'velocity', size: [0.1, 0.26], thin: 0.7, stretch: 0.08, life: [0.4, 0.8], floor: y + 0.05, hex: '#FFFFFF', to: TIDE.core, bright: 1.35, erode: 0.3 });
  fx.cards.burst({ n: 5, imp: 2, x, y: y + 0.4, z, spread: 0.5 * size, cell: ['wisp', 'puff'], size: [0.6 * size, 1.1 * size], end: 1.6, life: [0.3, 0.6], up: [1, 2.5], drag: 2, hex: '#F2FFF8', to: '#A9CFC2', erode: 1 });
}

const scald = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.07);
    const { y } = bodyOf(fx, e);
    fx.screen.shake('medium');
    fx.screen.punch(-0.8, 0.16);
    steamJet(fx, e.x, e.z, 4.4, 1.25, '#FFB25A');
    flamePop(fx, e.x, y + 0.9, e.z, 1.5, 4);
    fx.cards.put({ x: e.x, y: y + 0.8, z: e.z, cell: 'glow', size: 5, end: 1.3, life: 0.5, hex: FLAME.body, bright: 1.4, add: 1, erode: 0, imp: 3 });
    lightPool(fx, e.x, e.z, 4, FLAME.body, 0.9, 0.9);
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 3.9], width: [1, 0.1], style: 'shock', life: 0.3, hex: '#FFFFFF', to: '#FFC48A', bright: 1.5 });
    // The cloud leaves the middle open and rolls outwards, lit from inside.
    const n = fx.budget.count(26, 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN + fx.rng.range(-0.12, 0.12);
      const inner = i % 3 === 0;
      const v = inner ? fx.rng.range(5, 8) : fx.rng.range(12, 16);
      fx.cards.put({
        x: e.x + Math.sin(a) * 0.4, y: y + fx.rng.range(0.3, 0.7), z: e.z + Math.cos(a) * 0.4, v: [Math.sin(a) * v, fx.rng.range(0.4, 2.2), Math.cos(a) * v], drag: 5, gravity: -0.35, cell: ['billow', 'puff'],
        size: fx.rng.range(0.9, 1.5), end: 1.7, life: fx.rng.range(0.9, 1.6), hex: inner ? '#FFD2A0' : '#FFFFFF', to: inner ? '#E4CFC6' : '#D4CEDA', bright: inner ? 1.3 : 1.1, spin: fx.rng.range(-0.5, 0.5), erode: 1, imp: 3,
      });
    }
    for (const id of e.targets) if (id !== e.victim && fx.feet(id, at)) steamJet(fx, at.x, at.z, 2.2, 0.6, '#FFB25A');
    fx.decal.look({ x: e.x, z: e.z, r: 2.6, mask: 'rays', hex: '#FFF1DC', to: '#C98A5A', bright: 1.1, grow: 0.1, life: 1.8 });
    fx.decal.look({ x: e.x, z: e.z, r: 1.6, mask: 'blot', hex: '#1A1210', to: FLAME.body, heat: 1.6, grow: 0.08, life: 3 });
    embers(fx, e.x, y + 1, e.z, 24, 0.7, 5, 3);
  },
};

const floodplain = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.06);
    const { y } = bodyOf(fx, e);
    const R = 5;
    const SPEED = 10;
    fx.screen.shake('small');
    const mirror = { style: 'water', hex: '#7A6238', to: '#F2D694', alpha: 0.66, life: 2.8, fade: 0.9, from: { x: e.x, z: e.z } };
    fx.decal.look({ ...mirror, x: e.x, z: e.z, r: R, grow: R / SPEED });
    // Water that touches the place is one body with it: the gold runs on through all of it.
    for (const zone of fx.s.zones) {
      if (fx.data.surfaces.kinds[zone.kind]?.water && distanceTo(zone.shape, e.x, e.z) < R) fx.decal.look({ ...mirror, shape: zone.shape, grow: 0.8 });
    }
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.3, R + 0.3], width: [0.8, 0.14], style: 'shock', life: 0.62, ease: 1.2, hex: LIFE.core, to: LIFE.body, bright: 1.6 });
    lightPool(fx, e.x, e.z, R, LIFE.body, 1.2, 0.8);
    fx.cards.put({ x: e.x, y: y + 1, z: e.z, cell: 'glow', size: 4.5, end: 1.5, life: 0.7, hex: LIFE.body, bright: 1.3, add: 1, erode: 0, imp: 3 });
    const foes = e.targets.filter((id) => fx.feet(id, at)).map((id) => ({ x: fx.feet(id, at).x, z: at.z }));
    const n = fx.budget.count(120, 4);
    for (let i = 0; i < n; i++) {
      const d = R * Math.sqrt((i + 0.5) / n);
      const a = i * 2.39996;
      const x = e.x + Math.sin(a) * d;
      const z = e.z + Math.cos(a) * d;
      const grey = foes.some((f) => (f.x - x) ** 2 + (f.z - z) ** 2 < 1.9);
      const size = fx.rng.range(1.1, 1.9) * (grey ? 0.75 : 1);
      const delay = d / SPEED + fx.rng.next() * 0.08;
      const lean = grey ? fx.rng.range(0.5, 0.9) * (i % 2 ? 1 : -1) : fx.rng.range(-0.22, 0.22);
      if (i % 2) fx.particles.put({ x, y: fx.ground(x, z) - 0.05, z, cell: 'reed', align: 'up', pivot: 0.96, turn: lean, size: size * 1.05, end: 1.12, life: fx.rng.range(2.4, 3.6), delay, appear: 0.03, hex: grey ? '#9A948C' : '#FFF2CC', to: grey ? '#6A645E' : '#E8C878', bright: 1.15, erode: 0.8, imp: 4 });
      else fx.solids.growth({ shape: 'reed', x, z, dir: [lean * 0.5, 1, fx.rng.range(-0.15, 0.15)], size: [2.6, size, 2.6], hex: grey ? ASH : STRAW, bright: 1.3, delay, rise: 0.28, stay: fx.rng.range(2.4, 3.4), sink: 0.5 });
    }
    // Decay for those who stand against it, bloom for those who stand with it.
    for (const id of e.targets) {
      if (!fx.socket(id, 'Cast_Chest', at)) continue;
      const ground = fx.ground(at.x, at.z);
      const wait = Math.hypot(at.x - e.x, at.z - e.z) / SPEED;
      fx.particles.burst({ n: 12, imp: 4, x: at.x, y: ground + 0.1, z: at.z, disc: 1.5, cell: 'feather', align: 'velocity', size: [0.4, 0.6], pull: [at.x, at.y, at.z], bow: [0.5, 1.1], life: [0.45, 0.75], delay: [wait, wait + 0.35], hex: '#FFFFFF', bright: 1.5, erode: 0.1 });
      fx.ring.pulse({ x: at.x, z: at.z, r: 0.01, width: 2.8, style: 'pool', hex: '#5C5650', to: '#8A847C', alpha: 0.85, delay: wait, life: 2, erode: 0.5, lift: 0.07 });
    }
    const victim = fx.actor(e.victim);
    for (const friend of fx.s.actors) {
      if (!victim || friend.side === victim.side || !friend.alive || Math.hypot(friend.x - e.x, friend.z - e.z) > R) continue;
      const { x, z } = friend;
      fx.handles.after(Math.hypot(x - e.x, z - e.z) / SPEED, () => bloom(fx, x, fx.ground(x, z) + friend.h * 0.6, z));
    }
    fx.particles.burst({ n: 40, imp: 2, x: e.x, y: y + 0.2, z: e.z, disc: R * 0.9, cell: 'dab', size: [0.05, 0.1], up: [0.5, 1.6], drag: 0.4, life: [1.2, 2.4], delay: [0.1, 0.6], hex: LIFE.core, to: LIFE.body, bright: 1.8, add: 0.5 });
  },
};

// ---- Wither meets the other elements --------------------------------------------------------------

const PYRE_GOLD = '#FFE0A0';

const pyre = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.07);
    const { y, h, r } = bodyOf(fx, e);
    fx.screen.shake('medium');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TURN;
      const x = e.x + Math.sin(a) * r;
      const z = e.z + Math.cos(a) * r;
      const fy = y + h * fx.rng.range(0.3, 0.9);
      fx.particles.put({ x, y: fy, z, v: [Math.sin(a) * 0.4, 0.5, Math.cos(a) * 0.4], cell: 'feather', align: 'velocity', size: 0.5, life: 0.32, hex: '#FFFFFF', to: '#FF9A2E', dim: 5, bright: 1.4, imp: 4 });
      flame(fx, x, fy, z, 0.5, 0.3, 3, i * 0.018);
    }
    fx.handles.after(0.14, () => {
      const high = h * 2.2;
      // Two braids of straw fire climb around the body, and a narrow column stands between them.
      for (const side of [0, 1, 2]) {
        const line = fx.ribbon.take({ style: 'flame', hex: PYRE_GOLD, to: FLAME.body, bright: 1.9, dim: 1.3, erode: 0.4 });
        if (!line) continue;
        fx.handles.add({
          name: 'pyre', until: fx.now + 0.75,
          update(dt, age) {
            const front = Math.min(1, age / 0.16);
            const wane = Math.min(1, (0.75 - age) / 0.3);
            for (let i = 0; i < 30; i++) {
              const t = front * (1 - i / 29);
              const a = side * (TURN / 3) + t * 6.5 - age * 11;
              const wide = (r + 0.3) * (1 - 0.75 * t);
              line.set(i, e.x + Math.sin(a) * wide, y + high * t, e.z + Math.cos(a) * wide, 0.34 * wane * Math.sin(Math.PI * (0.12 + 0.8 * (1 - t))));
            }
          },
          end: () => line.release(0.1),
        });
      }
      const n = fx.budget.count(46, 4);
      for (let i = 0; i < n; i++) {
        const t = fx.rng.next();
        const a = fx.rng.next() * TURN;
        const d = r * 0.9 * (1 - t);
        fx.particles.put({
          x: e.x + Math.sin(a) * d, y: y + high * 0.62 * t, z: e.z + Math.cos(a) * d, v: [0, fx.rng.range(2.5, 5), 0], cell: ['tongue', 'plume', 'split'], align: 'up', turn: 0, pivot: 0.7, size: fx.rng.range(0.9, 1.5) * (1 - 0.35 * t), end: 0.55, thin: 0.72,
          life: fx.rng.range(0.24, 0.42), delay: fx.rng.next() * 0.42, hex: '#FFF0C0', to: '#FF8A3A', bright: 1.5, imp: 4,
        });
      }
      for (const k of [0.3, 0.7]) fx.cards.put({ x: e.x, y: y + high * k, z: e.z, cell: 'glow', size: 4.2 - k * 1.6, end: 1.2, life: 0.75, hex: LIFE.body, bright: 1.4, add: 1, erode: 0, imp: 3 });
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 2.6], width: [1.1, 0.3], style: 'flames', life: 0.5, hex: PYRE_GOLD, to: FLAME.deep, bright: 1.7, erode: 0.8 });
      lightPool(fx, e.x, e.z, 4, '#FFC46A', 0.9, 1);
      // Burning chaff goes up to eight metres.
      fx.particles.burst({ n: 34, imp: 3, x: e.x, y: y + 0.8, z: e.z, spread: 0.5, dir: [0, 1, 0], cone: 0.22, speed: [5, 11], drag: 0.9, gravity: -0.5, cell: ['leaf', 'reed', 'quill'], size: [0.16, 0.34], life: [0.9, 1.9], delay: [0, 0.35], spin: [-5, 5], hex: '#FFD48A', to: '#8A3A1A', bright: 1.9, erode: 1 });
      embers(fx, e.x, y + 1.2, e.z, 44, 0.6, 7, 3);
      fx.handles.after(0.45, () => smoke(fx, e.x, y + high * 0.8, e.z, 4, 1.1, 2.6, 1.4));
    });
    scorch(fx, e.x, e.z, 1.7, 4, 3);
    fx.decal.look({ x: e.x, z: e.z, r: 2.3, mask: 'rays', hex: '#FFD48A', to: '#8A5A2A', bright: 1.2, grow: 0.2, life: 2.2, delay: 0.14 });
    let risen = false;
    fx.handles.add({
      name: 'pyre vigil', until: fx.now + 0.55,
      update() {
        if (risen || fx.actor(e.victim)?.alive) return;
        risen = this.done = true;
        ashBird(fx, e.x, y, e.z, fx.actor(e.victim)?.side ?? 'ashen');
      },
    });
  },
};

/** Out of the ash rises a small bird of fire that flies once around the victors. */
function ashBird(fx, x, y, z, side) {
  const friends = fx.s.actors.filter((a) => a.side !== side && a.alive);
  const mid = friends.length ? friends.reduce((m, a) => [m[0] + a.x / friends.length, m[1] + a.z / friends.length], [0, 0]) : [x, z];
  const take = (o) => fx.ribbon.take({ style: 'feather', hex: PYRE_GOLD, to: FLAME.body, bright: 1.9, dim: 1.2, erode: 0.5, ...o });
  const wings = [-1, 1].flatMap((hand) => [0, 1, 2].map((u) => ({ hand, u, line: take({}) })));
  const tail = take({ style: 'flame', hex: FLAME.body, to: FLAME.deep });
  const start = Math.atan2(x - mid[0], z - mid[1]);
  const far = Math.hypot(x - mid[0], z - mid[1]);
  const lasts = 1.9;
  const where = (t, out) => {
    const near = Math.min(1, t * 2.4);
    const r = far + (3 - far) * near * near * (3 - 2 * near);
    const a = start + TURN * 1.05 * t * t * (3 - 2 * t);
    out[0] = mid[0] + Math.sin(a) * r;
    out[1] = y + 0.5 + 3 * Math.min(1, t * 3) ** 0.7;
    out[2] = mid[1] + Math.cos(a) * r;
    return out;
  };
  const p = [0, 0, 0];
  const q = [0, 0, 0];
  let blessed = 0;
  fx.decal.look({ x, z, r: 1.3, mask: 'blot', hex: '#4A4642', to: FLAME.body, heat: 1.5, grow: 0.1, life: 4 });
  fx.cards.put({ x, y: y + 0.8, z, cell: 'glow', size: 3.6, end: 1.4, life: 0.4, hex: LIFE.body, bright: 1.6, add: 1, erode: 0, imp: 4 });
  fx.handles.add({
    name: 'ash bird', until: fx.now + lasts,
    update(dt, age) {
      const t = age / lasts;
      where(t, p);
      where(Math.min(1, t + 0.02), q);
      const d = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
      const dx = (q[0] - p[0]) / d;
      const dz = (q[2] - p[2]) / d;
      const open = Math.min(1, age / 0.2) * Math.min(1, (lasts - age) / 0.25);
      const lift = Math.sin(age * 15) * 0.5;
      for (const { hand, u, line } of wings) {
        const span = (1.05 - u * 0.25) * open * hand;
        for (let i = 0; i < 10; i++) {
          const k = i / 9;
          const back = -0.1 - u * 0.12 - k * k * (0.2 + u * 0.4);
          line?.set(i, p[0] + dz * span * k + dx * back, p[1] + lift * k * k + 0.25 * Math.sin(Math.PI * k), p[2] - dx * span * k + dz * back, 0.16 * open * (1 - k * 0.7));
        }
      }
      for (let i = 0; i < 12; i++) tail?.set(i, p[0] - dx * (i * 0.11 - 0.35), p[1] + 0.05 + Math.sin(i * 0.7 - age * 18) * 0.03 * i, p[2] - dz * (i * 0.11 - 0.35), 0.15 * open * (1 - i / 13));
      fx.light.glow(p[0], p[1], p[2], LIFE.body, 16, 7);
      if (dt > 0) embers(fx, p[0], p[1], p[2], 2, 0.3, 0.6, 2);
      // Warm motes fall to each friend as it passes.
      while (blessed < friends.length && t > 0.35 + 0.5 * (blessed / friends.length)) {
        const friend = friends[blessed++];
        if (!fx.socket(friend.id, 'Cast_Chest', at)) continue;
        const { x: fx0, y: fy0, z: fz0 } = at;
        fx.particles.burst({ n: 8, imp: 4, x: p[0], y: p[1], z: p[2], spread: 0.3, cell: 'dab', size: [0.1, 0.18], pull: [fx0, fy0, fz0], bow: [0.3, 0.9], life: [0.35, 0.5], hex: LIFE.core, to: LIFE.body, bright: 2, add: 0.5, erode: 0 });
        fx.handles.after(0.42, () => bloom(fx, fx0, fy0, fz0));
      }
    },
    end() {
      for (const w of wings) w.line?.release(0.15);
      tail?.release(0.15);
    },
  });
}

const galvanise = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.06);
    const link = sourceOf(fx, e, from);
    if (link) claim(fx, link);
    lightning(fx, from.x, from.y, from.z, e.x, e.y, e.z, { width: 0.1, forks: 5, life: 0.1, after: 0.28, hex: '#FFF2A0', halo: '#4A4440' });
    sparkBall(fx, e.x, e.y, e.z, 1.5, 4);
    // The feathers are torn out backwards, edged in yellow.
    feathers(fx, e.x, e.y, e.z, 20, { speed: [6, 12], drag: 6, life: [0.45, 0.8] });
    fx.particles.burst({ n: 26, imp: 3, x: e.x, y: e.y, z: e.z, spread: 0.4, cell: 'dab', size: [0.05, 0.13], speed: [2, 5], drag: 3, gravity: 1.5, life: [0.5, 1], hex: '#B8B0A6', to: ASH, bright: 1 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 3.2], width: [0.5, 0.06], style: 'shock', life: 0.28, hex: VOLT.body, to: '#4A4440', bright: 1.5 });
    scorchTree(fx, e.x, e.z, 1.9, 3.4);
    fx.screen.shake('small');
  },

  /** The bolt carries the feathers to the next one, and they lodge there. */
  travel(fx, jump) {
    if (!fx.socket(jump.from, 'Cast_Chest', from) || !fx.socket(jump.to, 'Cast_Chest', at)) return null;
    const a = [from.x, from.y, from.z];
    const b = [at.x, at.y, at.z];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const d = b.map((v, i) => (v - a[i]) / length);
    fx.handles.after(0.04 + 0.05 * jump.index, () => {
      lightning(fx, ...a, ...b, { width: 0.085, forks: 4, life: 0.12, after: 0.3, hex: '#FFF2A0', halo: '#4A4440' });
      const time = 0.17;
      for (let i = 0; i < (fx.low ? 4 : 8); i++) {
        const lag = i * 0.014;
        const off = [fx.rng.range(-0.2, 0.2), fx.rng.range(-0.2, 0.2), fx.rng.range(-0.2, 0.2)];
        fx.particles.put({ x: a[0] + off[0], y: a[1] + off[1], z: a[2] + off[2], v: d.map((v) => (v * (length - 0.4)) / time), cell: 'feather', align: 'velocity', size: fx.rng.range(0.5, 0.7), life: time, delay: lag, hex: '#FFF0B0', bright: 2, erode: 0, imp: 4 });
      }
      fx.handles.after(time, () => {
        sparkBall(fx, ...b, 0.9, 3);
        feathers(fx, ...b, 7, { dir: d.map((v) => -v), cone: 0.7, speed: [2, 4], drag: 9, life: [0.5, 0.9] });
        fx.ring.pulse({ x: b[0], z: b[2], r: [0.2, 1.4], width: [0.3, 0.05], style: 'shock', life: 0.26, hex: VOLT.body, to: ASH, bright: 1.4 });
      });
    });
    return null;
  },
};

const winterkill = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.08);
    const { y, h, r } = bodyOf(fx, e);
    fx.screen.shake('small');
    fx.cards.put({ x: e.x, y: y + h / 2, z: e.z, cell: 'glow', size: h * 1.9, life: 0.12, hex: '#E8F2FF', bright: 1.6, add: 1, erode: 0, imp: 4 });
    iceStar(fx, e.x, e.y, e.z, 1.7, 4);
    rime(fx, e.x, e.z, 2.8, 4);
    fx.ring.pulse({ x: e.x, z: e.z, r: [2.9, 1.5], width: [0.5, 0.16], style: 'hex', life: 0.5, hex: '#DCE8F4', to: '#9A948C', bright: 1.2, erode: 0.6 });
    // Dead leaves lie around it in hoar frost, and every feather stands stiff and white-edged.
    const n = fx.budget.count(44, 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN * 2;
      const d = fx.rng.range(1.1, 2.1);
      const x = e.x + Math.sin(a) * d;
      const z = e.z + Math.cos(a) * d;
      fx.particles.put({ x, y: fx.ground(x, z) + 0.09 + fx.rng.next() * 0.06, z, cell: 'leaf', align: 'flat', size: fx.rng.range(0.28, 0.46), life: fx.rng.range(2.6, 3.8), delay: (i / n) * 0.16, hex: '#8CB8FF', to: '#7FA4DC', bright: 2.6, erode: 0.9, imp: 4 });
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TURN + fx.rng.range(-0.2, 0.2);
      const k = fx.rng.range(0.25, 0.9);
      const out = [Math.sin(a) * 0.9, 0.55, Math.cos(a) * 0.9];
      const base = [e.x + Math.sin(a) * r * 0.9, y + h * k, e.z + Math.cos(a) * r * 0.9];
      fx.solids.growth({ shape: 'spike', x: base[0], y: base[1], z: base[2], dir: out, size: [0.34, 0.62, 0.34], hex: i % 2 ? '#DDE9F6' : ICE.core, bright: 1.1, rise: 0.04, stay: 0.9, sink: 0.25, imp: 3 });
      fx.particles.put({ x: base[0] + out[0] * 0.25, y: base[1] + 0.2, z: base[2] + out[2] * 0.25, v: out.map((v) => v * 0.02), cell: 'feather', align: 'velocity', size: 0.62, life: 1.3, hex: '#CFE2F6', bright: 2.6, erode: 0.6, imp: 4 });
    }
    // Ash that was falling stops in the air.
    fx.particles.burst({ n: 40, imp: 3, x: e.x, y: y + 1.3, z: e.z, spread: 1.6, cell: ['flake', 'dab'], size: [0.05, 0.12], life: [1.2, 2.2], hex: '#FFFFFF', to: '#A9B4C2', bright: 1.3, erode: 0.5 });
    coldMist(fx, e.x, e.z, 2.2, 1.8, 4);
    lightPool(fx, e.x, e.z, 2.8, ICE.body, 0.4, 0.8);
  },

  /** The Shatter that follows throws a shard with a black feather inside at each neighbour. */
  travel(fx, jump) {
    if (!fx.socket(jump.from, 'Cast_Chest', from) || !fx.socket(jump.to, 'Cast_Chest', at)) return null;
    const a = [from.x, from.y, from.z];
    const b = [at.x, at.y, at.z];
    const d = b.map((v, i) => v - a[i]);
    const length = Math.hypot(...d) || 1;
    const time = 0.2;
    const shard = fx.solids.hold({ shape: 'spike', hex: '#CFE2F0', bright: 1.3 });
    const streak = fx.ribbon.take({ style: 'streak', hex: '#FFFFFF', to: '#5A5650', width: 0.09, life: 0.2, bright: 1.5 });
    fx.particles.put({ x: a[0], y: a[1], z: a[2], v: d.map((v) => v / time), cell: 'feather', align: 'velocity', size: 0.8, life: time, hex: '#FFFFFF', bright: 1.4, erode: 0, imp: 4 });
    fx.handles.add({
      name: 'winterkill', until: fx.now + time,
      update(dt, age) {
        const t = Math.min(1, age / time);
        shard?.set(a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t, d, [0.7, 1.1, 0.7], age * 20);
        streak?.push(a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t);
      },
      end() {
        shard?.end();
        streak?.release();
        iceShards(fx, ...b, 7, [0.12, 0.3], 5);
        feathers(fx, ...b, 7, { dir: d.map((v) => -v / length), cone: 0.7, speed: [2, 4], drag: 9 });
        rime(fx, b[0], b[2], 1, 3);
      },
    });
    return null;
  },
};

const openWound = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.09);
    const { y, h, r } = bodyOf(fx, e);
    sourceOf(fx, e, from);
    const [px, pz] = across(e);
    const back = [pz, 0.25, -px];
    fx.screen.shake('medium');
    fx.screen.punch(-0.9, 0.16);
    const mid = y + h * 0.58;
    stroke(fx, e.x, mid, e.z, px, pz, { half: 2.1, tilt: 1.1, bow: 0.6, width: 0.5, time: 0.07, stay: 0.34, look: { hex: '#17120F', to: '#17120F' } });
    stroke(fx, e.x, mid, e.z, px, pz, { half: 1.95, tilt: 1.02, bow: 0.63, width: 0.18, time: 0.07, stay: 0.4, look: { hex: '#FFE6A8', to: LIFE.body, bright: 2, add: 0.3 } });
    fx.cards.put({ x: e.x, y: mid, z: e.z, cell: 'glow', size: 2.6, life: 0.14, hex: LIFE.body, bright: 1.5, add: 1, erode: 0, imp: 4 });
    // Beside each feather a second one bursts out.
    feathers(fx, e.x, mid, e.z, 26, { speed: [5, 12], drag: 7, size: [0.55, 0.85], life: [0.6, 1.2], gravity: 1.6 });
    fx.particles.burst({ n: 38, imp: 3, x: e.x, y: mid, z: e.z, spread: 0.3, dir: back.map((v) => -v), cone: 0.35, speed: [4, 10], drag: 3.5, gravity: 2.5, cell: ['dab', 'leaf'], size: [0.07, 0.22], life: [0.5, 1.1], spin: [-6, 6], hex: '#B8AEA2', to: '#5A524C', bright: 1.1 });
    fx.particles.burst({ n: 14, imp: 2, x: e.x, y: mid, z: e.z, spread: 0.3, dir: back.map((v) => -v), cone: 0.45, speed: [3, 7], drag: 3, gravity: 2, cell: 'leaf', size: [0.12, 0.2], life: [0.8, 1.4], spin: [-5, 5], hex: '#FFD890', to: '#B8863A', bright: 1.4 });
    fx.cards.burst({ n: 4, imp: 2, x: e.x, y: mid, z: e.z, spread: 0.4, cell: 'puff', size: [0.8, 1.3], end: 1.8, life: [0.4, 0.8], speed: [1, 2.5], drag: 3, hex: '#8A847C', to: '#5A544E', erode: 1 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 2.9], width: [0.6, 0.06], style: 'shock', life: 0.3, hex: palette.impact, to: '#2A2622', bright: 1.3 });
    fx.decal.look({ x: e.x, z: e.z, r: 2, mask: 'petals', hex: '#6A625A', to: '#2A2622', grow: 0.15, life: 3.4 });
    stitch(fx, e, r, h);
  },
};

/** A stitched gold line over the mark, until it can be opened again. */
function stitch(fx, e, r, h) {
  const view = fx.actor(e.victim);
  if (!view || !fx.feet(e.victim, at)) return;
  const face = Math.atan2(from.x - e.x, from.z - e.z) - view.yaw;
  const line = fx.ribbon.take({ style: 'streak', hex: '#FFE6A8', to: LIFE.body, bright: 1.7, erode: 0 });
  const knots = Array.from({ length: fx.low ? 3 : 6 }, () => fx.particles.put({ x: at.x, y: at.y, z: at.z, cell: 'needle', align: 'velocity', size: 0.26, thin: 0.9, life: 3, hex: '#FFF0C4', to: LIFE.body, bright: 1.7, erode: 0, imp: 4 }));
  const place = (t, yaw, out) => {
    const a = yaw + face + (t - 0.5) * 1.9;
    out[0] = at.x + Math.sin(a) * (r + 0.07);
    out[1] = at.y + h * (0.74 - 0.3 * t);
    out[2] = at.z + Math.cos(a) * (r + 0.07);
    return out;
  };
  const p = [0, 0, 0];
  const handle = fx.handles.add({
    name: 'stitch', owner: e.victim, until: fx.now + 3,
    update(dt, age) {
      const now = fx.actor(e.victim);
      if (!now?.alive || !fx.feet(e.victim, at)) {
        handle.done = true;
        return;
      }
      const wane = Math.min(1, (3 - age) / 0.5) * Math.min(1, age / 0.25);
      for (let i = 0; i < 12; i++) line?.set(i, ...place(i / 11, now.yaw, p), 0.035 * wane);
      knots.forEach((id, i) => {
        place((i + 0.5) / knots.length, now.yaw, p);
        fx.particles.move(id, ...p, 0.35, 1, 0.35 * (i % 2 ? 1 : -1));
      });
    },
    end() {
      line?.release(0.15);
      for (const id of knots) fx.particles.kill(id);
    },
  });
}

const reap = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.1);
    const { y, h } = bodyOf(fx, e);
    sourceOf(fx, e, from);
    const [px, pz] = across(e);
    const mid = y + h * 0.6;
    gloom(fx, e.x, mid, e.z, 2.6, 0.45);
    fx.screen.shake('small');
    fx.screen.punch(-0.8, 0.18);
    stroke(fx, e.x, mid, e.z, px, pz, { half: 2.3, tilt: 0.55, bow: 0.9, width: 0.42, time: 0.08, stay: 0.42, look: { hex: VOID.body, to: VOID.body, bright: 1.5, add: 0.4 } });
    stroke(fx, e.x, mid, e.z, px, pz, { half: 2.25, tilt: 0.55, bow: 0.9, width: 0.32, time: 0.08, stay: 0.42, look: { hex: '#060309', to: '#060309' } });
    feathers(fx, e.x, mid, e.z, 16, { speed: [2, 5], drag: 7, gravity: -0.6, life: [0.4, 0.7] });
    fx.particles.burst({ n: 34, imp: 3, x: e.x, y: mid, z: e.z, spread: 0.5, cell: 'dab', size: [0.05, 0.14], speed: [1, 3], drag: 3, gravity: -1, life: [0.5, 1], hex: '#B8B0A6', to: '#4A4440' });
    fx.ring.pulse({ x: e.x, z: e.z, r: [3, 0.3], width: [0.08, 0.04], life: 0.32, ease: 0.7, hex: VOID.core, to: VOID.body, bright: 1.8 });
    fx.decal.look({ x: e.x, z: e.z, r: 1.7, mask: 'rays', hex: '#1A1420', to: VOID.deep, grow: 0.1, life: 2.4 });
    const victim = fx.actor(e.victim);
    let i = 0;
    for (const friend of fx.s.actors) if (victim && friend.side !== victim.side && friend.alive) harvest(fx, e.x, mid, e.z, friend.id, i++);
  },
};

/** What was taken flies to a friend: black when it leaves, gold when it arrives. */
function harvest(fx, x, y, z, id, n) {
  const time = 0.55;
  const bow = (n % 2 ? 1 : -1) * (0.7 + 0.35 * n);
  fx.handles.after(0.12 + n * 0.03, () => {
    const gold = fx.ribbon.take({ style: 'streak', hex: LIFE.core, to: '#17120F', width: 0.13, life: 0.34, gap: 0.16, bright: 1.7, dim: 1, erode: 0.5 });
    const birds = Array.from({ length: fx.low ? 3 : 6 }, (_, i) => ({ lag: i * 0.05, side: fx.rng.range(-0.22, 0.22), white: false, id: null }));
    const spot = [0, 0, 0];
    const where = (t, side) => {
      const k = t * t * (3 - 2 * t);
      const dx = at.x - x;
      const dz = at.z - z;
      const d = Math.hypot(dx, dz) || 1;
      const out = Math.sin(Math.PI * k) * bow + side;
      spot[0] = x + dx * k - (dz / d) * out;
      spot[1] = y + (at.y - y) * k + Math.sin(Math.PI * k) * 1.5;
      spot[2] = z + dz * k + (dx / d) * out;
      return spot;
    };
    let done = false;
    fx.handles.add({
      name: 'harvest', owner: id, until: fx.now + time + 0.3,
      update(dt, age) {
        if (!fx.socket(id, 'Cast_Chest', at)) return;
        if (age < time) gold?.push(...where(age / time, 0));
        else if (!done) {
          done = true;
          gold?.release();
          bloom(fx, at.x, at.y, at.z);
        }
        for (const b of birds) {
          const t = (age - b.lag) / time;
          if (t < 0 || t >= 1) {
            if (t >= 1 && b.id !== null) fx.particles.kill(b.id);
            continue;
          }
          const [nx, ny, nz] = where(Math.min(1, t + 0.03), b.side);
          const [cx, cy, cz] = where(t, b.side);
          const white = t > 0.45;
          // A feather turns its white face outwards half way.
          if (b.id === null || white !== b.white) {
            if (b.id !== null) fx.particles.kill(b.id);
            b.white = white;
            b.id = fx.particles.put({ x: cx, y: cy, z: cz, cell: white ? 'quill' : 'feather', align: 'velocity', size: 0.5, life: 1, hex: white ? '#FFE9B8' : '#FFFFFF', bright: 1.5, erode: 0, imp: 4 });
          }
          fx.particles.move(b.id, cx, cy, cz, nx - cx, ny - cy, nz - cz);
        }
      },
      end() {
        gold?.release();
        for (const b of birds) if (b.id !== null) fx.particles.kill(b.id);
      },
    });
  });
}

// ---- The wolf's own pairs ------------------------------------------------------------------------

const stasis = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.06);
    const { y, h } = bodyOf(fx, e);
    gloom(fx, e.x, y + h / 2, e.z, 3.2, 0.4);
    // Everything rushes inwards and stops dead at the sphere that the status holds.
    fx.ring.pulse({ x: e.x, z: e.z, r: [4.5, 2], width: [0.3, 0.1], life: 0.14, ease: 1, hex: ICE.body, to: VOID.body, bright: 1.6 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TURN;
      const x = e.x + Math.sin(a) * 2;
      const z = e.z + Math.cos(a) * 2;
      fx.solids.growth({ shape: 'spike', x, z, dir: [-Math.sin(a) * 0.4, 1, -Math.cos(a) * 0.4], size: [0.4, i % 3 ? 0.45 : 0.8, 0.4], hex: i % 3 ? '#8A7CB8' : ICE.core, rise: 0.04, stay: 1.35, sink: 0.12 });
    }
    fx.particles.burst({ n: 50, imp: 3, x: e.x, y: y + h / 2, z: e.z, spread: 4, cell: ['needle', 'spark'], align: 'velocity', size: [0.14, 0.3], pull: [e.x, y + h / 2, e.z], bow: 0.05, life: [0.1, 0.18], hex: ICE.core, to: VOID.body, bright: 1.7, erode: 0 });
    fx.decal.look({ x: e.x, z: e.z, r: 2.4, mask: 'star', hex: '#E8E0FF', to: '#5A4A8A', bright: 1.1, grow: 0.05, life: 2 });
  },
};

const slag = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.07);
    const { y, h } = bodyOf(fx, e);
    fx.screen.shake('medium');
    flamePop(fx, e.x, e.y, e.z, 1.5, 4);
    fx.solids.chunks({ shape: 'rock', n: 20, imp: 3, x: e.x, y: y + h * 0.6, z: e.z, spread: 0.5, dir: [0, 1, 0], cone: 0.7, speed: [3, 7], size: [0.14, 0.36], hex: ['#FF7A2A', '#E2451B', '#2B2024', '#4A2A20'], bright: 1.5, life: [1, 1.9] });
    const ropes = fx.low ? 3 : 8;
    for (let i = 0; i < ropes; i++) rope(fx, e.x, y + h * 0.7, e.z, ((i + fx.rng.next() * 0.6) / ropes) * TURN, fx.rng.range(0.9, 2.1), fx.rng.range(0.4, 1.1), fx.rng.range(0.4, 0.6), { style: 'flame', width: fx.rng.range(0.12, 0.2), life: 0.24, hex: '#FFB04A', to: FLAME.deep, bright: 1.7, erode: 0.3 });
    fx.particles.burst({ n: 34, imp: 3, x: e.x, y: y + h * 0.6, z: e.z, spread: 0.5, cell: 'drop', align: 'velocity', dir: [0, 1, 0], cone: 0.6, speed: [3, 7], gravity: 13, size: [0.14, 0.3], life: [0.5, 0.9], floor: y + 0.05, hex: '#FFC46A', to: FLAME.deep, bright: 1.9, erode: 0.4 });
    fx.decal.look({ x: e.x, z: e.z, r: 2.3, mask: 'blot', hex: '#1A1012', to: '#FF7A2A', heat: 4, grow: 0.16, life: 4.6 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 2.9], width: [0.8, 0.1], style: 'shock', life: 0.34, hex: '#FFD49A', to: FLAME.deep, bright: 1.5 });
    lightPool(fx, e.x, e.z, 3.2, FLAME.deep, 0.9, 0.9);
    smoke(fx, e.x, y + h, e.z, 4, 1.1, 1.6, 1.3);
  },
};

const quench = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.09);
    const { y, h } = bodyOf(fx, e);
    fx.screen.shake('medium');
    fx.screen.punch(-0.8, 0.16);
    fx.cards.put({ x: e.x, y: y + h / 2, z: e.z, cell: 'glow', size: h * 2, life: 0.1, hex: '#FFFFFF', bright: 1.7, add: 1, erode: 0, imp: 4 });
    steamJet(fx, e.x, e.z, 3.4, 1, '#FF9A4A');
    // Slag that cools in one frame is black glass.
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TURN + fx.rng.range(-0.2, 0.2);
      const d = fx.rng.range(0.6, 1.5);
      const s = fx.rng.range(0.7, 1.35) * (1.25 - d * 0.35);
      fx.solids.growth({ shape: 'spike', x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, dir: [Math.sin(a) * 0.55, 1, Math.cos(a) * 0.55], size: [s, s, s], hex: i % 3 ? '#2A2030' : '#CFE9FF', bright: 1, rise: 0.04, stay: fx.rng.range(1.5, 2), sink: 0.3, imp: 3 });
    }
    iceShards(fx, e.x, e.y, e.z, 12, [0.12, 0.34], 7);
    fx.decal.look({ x: e.x, z: e.z, r: 2.2, mask: 'blot', hex: '#15101C', to: ICE.body, heat: 0.9, grow: 0.04, life: 3.6 });
    rime(fx, e.x, e.z, 2.6, 3.4);
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 3.2], width: [0.8, 0.08], style: 'shock', life: 0.3, hex: '#FFFFFF', to: ICE.body, bright: 1.5 });
    lightPool(fx, e.x, e.z, 3, ICE.body, 0.35, 0.8);
  },
};

const backdraft = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.12);
    const { y, h } = bodyOf(fx, e);
    const cy = y + h * 0.55;
    gloom(fx, e.x, cy, e.z, 3.2, 0.24);
    // Flames lie down and run into the chest.
    fx.particles.burst({ n: 60, imp: 4, x: e.x, y: cy, z: e.z, disc: 3.6, spread: 0.8, cell: ['tongue', 'curl', 'plume'], align: 'velocity', size: [0.5, 0.9], end: 0.3, pull: [e.x, cy, e.z], bow: [0.2, 0.8], life: [0.1, 0.17], hex: '#FFFFFF', to: FLAME.deep, bright: 1.6, erode: 0 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [5, 0.3], width: [0.5, 0.12], style: 'flames', life: 0.15, ease: 0.8, hex: FLAME.body, to: FLAME.deep, bright: 1.6 });
    fx.handles.after(0.21, () => {
      fx.screen.shake('medium');
      fx.screen.punch(-1, 0.18);
      flamePop(fx, e.x, cy, e.z, 2.6, 4);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TURN;
        fx.cards.put({ x: e.x + Math.sin(a) * 0.5, y: cy + fx.rng.range(-0.4, 0.5), z: e.z + Math.cos(a) * 0.5, v: [Math.sin(a) * 7, fx.rng.range(0, 3), Math.cos(a) * 7], drag: 4, gravity: -1, cell: ['plume', 'curl', 'split'], size: fx.rng.range(1.1, 1.7), end: 1.2, life: fx.rng.range(0.28, 0.44), hex: '#FFFFFF', to: FLAME.deep, bright: 1.6, erode: 1, imp: 4 });
      }
      // Its heart is black.
      fx.particles.put({ x: e.x, y: cy, z: e.z, cell: 'dab', size: 2, end: 0.5, life: 0.28, hex: VOID.shadow, bright: 1, erode: 0.4, imp: 4 });
      fx.particles.put({ x: e.x, y: cy, z: e.z, cell: 'ring', size: 2.1, end: 0.6, life: 0.28, hex: '#FFFFFF', to: VOID.body, bright: 2, erode: 0.3, imp: 4 });
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.6, 3.3], width: [1.5, 0.4], style: 'flames', life: 0.55, hex: FLAME.body, to: FLAME.deep, bright: 1.8, erode: 0.8 });
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.6, 3.8], width: [0.8, 0.08], style: 'shock', life: 0.32, hex: '#FFF0C8', to: FLAME.body, bright: 1.7 });
      scorch(fx, e.x, e.z, 2.6, 4.4, 4);
      lightPool(fx, e.x, e.z, 4.4, FLAME.body, 0.5, 1);
      smoke(fx, e.x, cy + 0.6, e.z, 6, 1.7, 2, 1.6);
    });
  },
};

const magnetise = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.07);
    const { y, h } = bodyOf(fx, e);
    fx.screen.shake('medium');
    sparkBall(fx, e.x, e.y, e.z, 1.9, 4);
    for (const id of e.targets) if (id !== e.victim && fx.socket(id, 'Cast_Chest', at)) lightning(fx, at.x, at.y, at.z, e.x, e.y, e.z, { arch: 0.6, width: 0.06, forks: 3, life: 0.16, after: 0.3 });
    fx.particles.burst({ n: 40, imp: 3, x: e.x, y: y + 0.4, z: e.z, disc: 5, cell: ['shard', 'dab'], size: [0.08, 0.2], pull: [e.x, y + h * 0.6, e.z], bow: [0.5, 1.6], life: [0.25, 0.5], hex: STONE.core, to: STONE.body, bright: 1.3, erode: 0 });
    fx.solids.chunks({ shape: 'rock', n: 14, imp: 3, x: e.x, y: y + 0.4, z: e.z, spread: 1.8, up: [3, 7], speed: 0.6, size: [0.12, 0.3], hex: [STONE.body, STONE.deep, STONE.core], life: [0.9, 1.5] });
    for (let i = 0; i < 3; i++) fx.ring.pulse({ x: e.x, z: e.z, r: [6 - i, 0.6], width: [0.3, 0.1], delay: i * 0.08, life: 0.34, ease: 0.8, hex: VOLT.body, to: STONE.core, bright: 1.5, erode: 0.3 });
    fx.decal.look({ x: e.x, z: e.z, r: 2.9, mask: 'rays', hex: '#FFF0A0', to: '#5E564E', bright: 1.2, grow: 0.08, life: 4 });
    lightPool(fx, e.x, e.z, 3, VOLT.body, 0.25, 0.9);
  },
};

const blackout = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.12);
    const { y, h, r } = bodyOf(fx, e);
    const cy = y + h * 0.55;
    fx.screen.shake('medium');
    const arcs = fx.low ? 6 : 14;
    for (let i = 0; i < arcs; i++) {
      const a = (i / arcs) * TURN;
      const k = fx.rng.range(-0.8, 1);
      const w = Math.sqrt(1 - k * k * 0.8) * (r + 1.1);
      const x = e.x + Math.sin(a) * w;
      const z = e.z + Math.cos(a) * w;
      fx.handles.after(i * 0.01, () => lightning(fx, x, cy + k * h * 0.7, z, e.x, cy, e.z, { width: 0.055, forks: 3, life: 0.08, after: 0.24, halo: VOID.body }));
    }
    fx.cards.put({ x: e.x, y: cy, z: e.z, cell: 'ring', size: h * 2, end: 0.15, life: 0.2, hex: '#FFFFFF', to: VOID.body, bright: 2, erode: 0, imp: 4 });
    fx.cards.put({ x: e.x, y: cy, z: e.z, cell: 'glow', size: h * 1.8, life: 0.1, hex: VOLT.body, bright: 1.6, add: 1, erode: 0, imp: 4 });
    // Then the light fails, twice.
    for (const delay of [0.2, 0.36]) {
      fx.handles.after(delay, () => {
        gloom(fx, e.x, cy, e.z, 5, 0.12);
        sparks(fx, e.x, cy, e.z, 10, 5, 3);
      });
    }
    fx.handles.after(0.5, () => gloom(fx, e.x, cy, e.z, 3, 1.3));
    fx.ring.pulse({ x: e.x, z: e.z, r: [5, 0.3], width: [0.14, 0.06], life: 0.34, ease: 0.7, hex: VOID.core, to: VOID.body, bright: 1.7 });
    fx.decal.look({ x: e.x, z: e.z, r: 2.4, mask: 'tree', hex: '#1A0E26', to: VOID.body, bright: 1.1, dim: 1.4, grow: 0.06, life: 3.4 });
    smoke(fx, e.x, y + h, e.z, 3, 0.8, 1.2, 1.3);
  },
};

const LIFTED = 0.6;

const deadfall = {
  impact(fx, e) {
    reactionFrame(fx, e, 0.06);
    const { y, h } = bodyOf(fx, e);
    gloom(fx, e.x, y + 0.8, e.z, 3.4, LIFTED);
    fx.ring.pulse({ x: e.x, z: e.z, r: [4, 0.8], width: [0.1, 0.05], life: LIFTED, ease: 0.8, hex: VOID.core, to: VOID.body, bright: 1.6 });
    fx.cards.put({ x: e.x, y: y + 0.5, z: e.z, cell: 'dab', size: 0.4, end: 3.2, life: LIFTED, hex: VOID.shadow, bright: 1, erode: 0, imp: 4 });
    fx.cards.put({ x: e.x, y: y + 0.5, z: e.z, cell: 'ring', size: 0.44, end: 3.3, life: LIFTED, hex: '#FFFFFF', to: VOID.body, bright: 1.9, erode: 0, imp: 4 });
    // Stones lose their weight with it.
    const stones = Array.from({ length: fx.low ? 5 : 12 }, (_, i) => ({ a: (i / 12) * TURN, d: fx.rng.range(0.9, 2.2), s: fx.rng.range(0.14, 0.42), up: fx.rng.range(1.1, 2.6), body: fx.solids.hold({ shape: 'rock', hex: i % 2 ? STONE.body : STONE.deep, bright: 1.1 }) }));
    fx.handles.add({
      name: 'deadfall', until: fx.now + LIFTED,
      update(dt, age) {
        const t = Math.min(1, age / 0.4);
        const k = 1 - (1 - t) ** 2;
        for (const s of stones) {
          const a = s.a + age * 1.4;
          const x = e.x + Math.sin(a) * s.d;
          const z = e.z + Math.cos(a) * s.d;
          s.body?.set(x, fx.ground(x, z) + s.up * k, z, [Math.sin(a), 1, 0.3], s.s, age * 5 + s.a);
        }
      },
      end() { for (const s of stones) s.body?.end(); },
    });
    fx.handles.after(LIFTED, () => {
      fx.screen.shake('large');
      fx.screen.punch(-1.4, 0.2);
      fx.beam.take({ ax: e.x, ay: y + 3.4, az: e.z, bx: e.x, by: y, bz: e.z, style: 'light', width: 0.1, widthEnd: 0.5, hex: '#FFF0D8', core: '#FFFFFF', bright: 1.2, white: 1.8, alpha: 0.8, life: 0.1 });
      fx.decal.look({ x: e.x, z: e.z, r: 3, mask: 'cracks', hex: '#17120F', to: '#2F2A2C', grow: 0.05, life: 5 });
      fx.decal.look({ x: e.x, z: e.z, r: 1.7, mask: 'blot', hex: '#231C18', to: '#4A4038', grow: 0.04, life: 5 });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TURN + fx.rng.range(-0.12, 0.12);
        const d = fx.rng.range(1.5, 2.1);
        const s = fx.rng.range(0.8, 1.5);
        fx.solids.growth({ shape: i % 3 ? 'wedge' : 'slab', x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, dir: [Math.sin(a) * 0.8, 1, Math.cos(a) * 0.8], size: [s * 0.9, s, s * 0.9], hex: i % 2 ? STONE.body : '#736A60', rise: 0.06, stay: fx.rng.range(2.4, 3.4), sink: 0.6, imp: 3 });
      }
      fx.solids.chunks({ shape: 'rock', n: 30, imp: 3, x: e.x, y: y + 0.3, z: e.z, spread: 0.9, dir: [0, 1, 0], cone: 0.7, speed: [4, 10], size: [0.12, 0.4], hex: [STONE.body, STONE.deep, '#6A604F'], life: [1.2, 2.2] });
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.6, 5.4], width: [1.3, 0.12], style: 'shock', life: 0.44, hex: '#FFF2DA', to: STONE.accent, bright: 1.4 });
      const n = fx.budget.count(18, 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TURN;
        fx.cards.put({ x: e.x + Math.sin(a), y: y + 0.4, z: e.z + Math.cos(a), v: [Math.sin(a) * 11, fx.rng.range(0.5, 2), Math.cos(a) * 11], drag: 4, cell: ['dust', 'puff'], size: fx.rng.range(1, 1.6), end: 1.8, life: fx.rng.range(0.7, 1.3), hex: '#D8C4A0', to: '#8A7A66', bright: 1.05, erode: 1, imp: 3 });
      }
      fx.cards.burst({ n: 5, imp: 2, x: e.x, y: y + h * 0.6, z: e.z, spread: 0.6, cell: 'billow', size: [1.1, 1.8], end: 1.6, life: [0.7, 1.2], up: [1, 2.6], drag: 2, hex: STONE.accent, to: '#7A6C5A', erode: 1 });
    });
  },
};

export function register(vfx) {
  const recipes = {
    flash_freeze: flashFreeze, mire, undertow, scald, floodplain, pyre, galvanise, winterkill, open_wound: openWound, reap,
    stasis, slag, quench, backdraft, magnetise, blackout, deadfall,
  };
  for (const [id, recipe] of Object.entries(recipes)) vfx.register(`react:${id}`, recipe);
}
