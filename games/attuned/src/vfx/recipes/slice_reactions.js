// The five reactions of the first slice (VISUAL 7b.2). All share one frame: a short hit stop and a ring
// in the two colours, prime inside, trigger outside.
import { elements } from '../../data/elements.js';
import { palette } from '../../data/palette.js';
import { coldMist, embers, FLAME, flamePop, ICE, iceShards, iceStar, lightning, lightPool, rime, scorchTree, sparks } from './common.js';
import { claim, linkOf, linkStart } from './links.js';

const TURN = Math.PI * 2;
const at = { x: 0, y: 0, z: 0 };
const from = { x: 0, y: 0, z: 0 };

const colourOf = (id) => {
  if (id === 'impact') return palette.impact;
  const element = elements[id] ?? Object.values(elements).find((el) => el.prime === id || (id === 'frozen' && el.id === 'frost'));
  if (element?.id === 'lifedeath') return palette.death;
  return element?.signal ?? palette.impact;
};

/** What every reaction does before it is itself. Later recipe files use it too. */
export function reactionFrame(fx, e, hold = 0.05) {
  fx.freeze(e.victim, hold);
  fx.ring.pulse({ x: e.x, z: e.z, r: [0.1, 2], width: 0.14, style: 'pair', ease: 2, life: 0.12, hex: colourOf(e.prime), to: colourOf(e.trigger), bright: 1.4 });
  fx.ring.pulse({ x: e.x, z: e.z, r: 2, width: [0.14, 0.12], style: 'pair', delay: 0.12, life: 0.34, hex: colourOf(e.prime), to: colourOf(e.trigger), bright: 1.4, erode: 0.8 });
}

/**
 * Where the blow came from: the start of its link in a chain, the caster's hand, or a point in front
 * of the victim. Returns the link, if there is one.
 */
export function sourceOf(fx, e, out) {
  const link = linkOf(fx, e);
  if (link) linkStart(fx, link, out);
  else if (!fx.actor(e.src) || !fx.socket(e.src, 'Cast_R', out)) Object.assign(out, { x: e.x, y: e.y, z: e.z + 4 });
  return link;
}

const shatter = {
  impact(fx, e) {
    const whole = e.prime === 'frozen';
    reactionFrame(fx, e, 0.08);
    const victim = fx.actor(e.victim);
    const y = fx.ground(e.x, e.z);
    const h = victim?.h ?? 1.8;
    const n = whole ? 24 : 8;
    const size = whole ? 1 : 0.5;
    // Three frames in which the shell goes white and cracks run over it.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TURN;
      lightning(fx, e.x, e.y, e.z, e.x + Math.sin(a) * 0.65, y + h * (0.15 + 0.8 * fx.rng.next()), e.z + Math.cos(a) * 0.65, { width: 0.022, kinks: 6, forks: 2, life: 0.07, after: 0.03, hex: '#FFFFFF', halo: ICE.body });
    }
    fx.cards.put({ x: e.x, y: e.y, z: e.z, cell: 'glow', size: h * 1.7, life: 0.09, hex: '#FFFFFF', bright: 1.8, add: 1, erode: 0, imp: 4 });
    fx.handles.after(0.08, () => {
      if (whole) {
        fx.screen.shake('medium');
        fx.screen.punch(-1.1, 0.18);
        fx.screen.flash('white', 1);
      }
      const turn = fx.rng.next() * TURN;
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * TURN + fx.rng.range(-0.1, 0.1);
        shard(fx, e.x, y + h * fx.rng.range(0.3, 0.75), e.z, a, fx.rng.range(4, 6) * (whole ? 1 : 0.6), size * fx.rng.range(0.75, 1.25));
      }
      iceStar(fx, e.x, e.y, e.z, 1.7 * size, 4);
      iceShards(fx, e.x, e.y, e.z, whole ? 22 : 8, [0.14, 0.42], 8, [0, 0.4, 0], 0.9);
      fx.cards.burst({ n: whole ? 7 : 3, imp: 3, x: e.x, y: e.y - 0.2, z: e.z, spread: 0.5, cell: ['puff', 'dust'], size: [0.9 * size, 1.5 * size], end: 1.9, life: [0.35, 0.6], speed: [2, 4], drag: 3, hex: '#F2FAFF', to: '#A9C8EA', erode: 1 });
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.5, 4.6 * size], width: [0.9, 0.08], style: 'shock', life: 0.32, hex: '#FFFFFF', to: ICE.body, bright: 1.6 });
      rime(fx, e.x, e.z, 1.9 * size, 4);
      lightPool(fx, e.x, e.z, 3 * size, ICE.body, 0.35, 0.9);
      coldMist(fx, e.x, e.z, 2 * size, 1.4);
    });
    for (const id of e.targets) if (id !== e.victim && fx.feet(id, at)) rime(fx, at.x, at.z, 0.8, 3);
  },
};

/** One flat shard of the burst: a white streak behind it, and it sticks where it ends. */
function shard(fx, x, y, z, a, far, size) {
  const body = fx.solids.hold({ shape: 'spike', hex: size > 0.9 ? ICE.core : '#CFE9FF', bright: 1.3 });
  if (!body) return;
  const streak = fx.ribbon.take({ style: 'streak', hex: '#FFFFFF', to: ICE.body, width: 0.05 * size + 0.02, life: 0.16, bright: 1.7, gap: 0.3 });
  const dir = [Math.sin(a), 0, Math.cos(a)];
  const lasts = 0.3 + far * 0.03;
  const long = 0.85 * size;
  const ex = x + dir[0] * far;
  const ez = z + dir[2] * far;
  const ground = fx.ground(ex, ez);
  fx.handles.add({
    name: 'shatter', until: fx.now + lasts,
    update(dt, age) {
      const t = age / lasts;
      const k = 1 - (1 - t) ** 1.7;
      const h = y + (ground + 0.12 - y) * t ** 3;
      dir[1] = -0.1 - t * 0.5;
      const px = x + dir[0] * far * k;
      const pz = z + dir[2] * far * k;
      body.set(px, h, pz, dir, [long * 0.75, long, long * 0.75], a * 3);
      streak?.push(px, h, pz);
    },
    end() {
      body.end();
      streak?.release();
      // It stands where it struck, driven in at a slant.
      fx.solids.growth({ shape: 'spike', x: ex, z: ez, dir: [-dir[0] * 1.1, 1, -dir[2] * 1.1], size: [long * 0.6, long * 0.8, long * 0.6], hex: ICE.core, rise: 0.02, stay: fx.rng.range(1.6, 2.8), sink: 0.4 });
      fx.particles.burst({ n: 3, x: ex, y: ground + 0.1, z: ez, cell: 'flake', size: 0.1, life: 0.4, up: [1, 2], speed: 1, gravity: 7, hex: ICE.core, bright: 1.3 });
    },
  });
}

const thaw = {
  impact(fx, e) {
    reactionFrame(fx, e);
    const y = fx.ground(e.x, e.z);
    const r = 2;
    lightPool(fx, e.x, e.z, 2.8, FLAME.body, 1.4, 0.8);
    fx.cards.put({ x: e.x, y: y + 0.7, z: e.z, cell: 'glow', size: 4.4, end: 1.3, life: 0.5, hex: '#FF9A4A', bright: 1.3, add: 1, erode: 0, imp: 3 });
    fx.particles.burst({ n: 26, imp: 3, x: e.x, y: y + 0.9, z: e.z, spread: 0.5, cell: ['drop', 'shard'], size: [0.08, 0.2], life: [0.35, 0.7], speed: [3, 7], up: [1, 3], gravity: 12, align: 'velocity', hex: '#FFFFFF', to: '#FFC08A', bright: 1.4 });
    // A swell of painted steam: puffs that shoot out, stop, and stand for two and a half seconds.
    const n = fx.low ? 9 : 17;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN * 2.4;
      const d = r * Math.sqrt((i + 0.5) / n);
      const high = (1 - d / r) * 1.5 + fx.rng.range(0, 0.5);
      const warm = high < 0.8;
      fx.cards.put({
        x: e.x, y: y + 0.6, z: e.z, v: [Math.sin(a) * d * 7, high * 6, Math.cos(a) * d * 7], drag: 7, gravity: -0.12, cell: ['billow', 'puff'], size: fx.rng.range(1.5, 2.1), end: 1.45, life: fx.rng.range(2, 2.7),
        hex: warm ? '#FFD9B4' : '#FFFFFF', to: warm ? '#E8D4C8' : '#D9D4E0', bright: warm ? 1.15 : 1.05, spin: fx.rng.range(-0.25, 0.25), erode: 0.95, imp: 3,
      });
    }
    fx.cards.burst({ n: 6, imp: 2, x: e.x, y: y + 0.3, z: e.z, disc: 1.4, cell: ['puff', 'billow'], size: [0.9, 1.5], end: 1.5, life: [1.2, 2.2], up: [0.5, 1.2], hex: '#FFF4EA', to: '#CFC6D0', erode: 1, appear: 0.1 });
    fx.decal.look({ x: e.x, z: e.z, r: 1.7, mask: 'splash', hex: '#152E30', to: '#27504A', alpha: 0.75, life: 3, grow: 0.2 });
  },
};

const superconduct = {
  impact(fx, e) {
    reactionFrame(fx, e);
    const link = sourceOf(fx, e, from);
    if (link) claim(fx, link);
    const dx = e.x - from.x;
    const dy = e.y - from.y;
    const dz = e.z - from.z;
    const length = Math.hypot(dx, dy, dz) || 1;
    const k = (length + 3) / length;
    const bx = from.x + dx * k;
    const by = from.y + dy * k;
    const bz = from.z + dz * k;
    // Perfectly straight: the one bolt of the game without a kink.
    fx.beam.take({ ax: from.x, ay: from.y, az: from.z, bx, by, bz, style: 'light', width: 0.13, widthEnd: 0.07, hex: ICE.body, core: '#FFFFFF', bright: 1.7, white: 2.6, add: 0.2, life: 0.17 });
    fx.beam.take({ ax: from.x, ay: from.y, az: from.z, bx, by, bz, style: 'light', width: 0.42, widthEnd: 0.2, hex: ICE.deep, core: ICE.body, bright: 0.9, white: 0.9, add: 1, alpha: 0.55, life: 0.17 });
    const yaw = Math.atan2(dx, dz);
    // The hole it leaves: a clean ring of rime, front and back.
    for (const side of [-0.45, 0.45]) {
      fx.cards.put({ x: e.x + Math.sin(yaw) * side, y: e.y, z: e.z + Math.cos(yaw) * side, cell: 'ring', size: 0.7, end: 1.25, life: 0.4, hex: '#FFFFFF', to: ICE.body, bright: 2, erode: 0.5, imp: 4 });
    }
    fx.cards.put({ x: e.x, y: e.y, z: e.z, cell: 'glow', size: 3, life: 0.17, hex: ICE.body, bright: 1.6, add: 1, erode: 0, imp: 3 });
    // Needles stand along the line and drop, dead straight behind it.
    const n = fx.budget.count(22, 3);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const side = i % 2 ? 1 : -1;
      fx.particles.put({
        x: from.x + (bx - from.x) * t, y: from.y + (by - from.y) * t + 0.05 * side, z: from.z + (bz - from.z) * t, v: [dx / length * 0.02, dy / length * 0.02, dz / length * 0.02], align: 'velocity', cell: 'needle',
        size: 0.5, thin: 0.6, life: fx.rng.range(0.35, 0.6), gravity: 1.8, hex: '#FFFFFF', to: ICE.body, bright: 1.5, erode: 0.8, imp: 3,
      });
    }
    // The current runs through the rime in hexagons.
    fx.ring.pulse({ x: e.x, z: e.z, y: e.y, level: true, style: 'hex', r: [0.5, 1.1], width: 0.28, life: 0.22, hex: ICE.body, to: '#FFFFFF', bright: 1.6 });
    fx.decal.look({ x: e.x, z: e.z, r: 1.5, mask: 'star', hex: '#FFFFFF', to: ICE.body, bright: 1.3, grow: 0.05, life: 2.4 });
    lightPool(fx, e.x, e.z, 2.4, ICE.body, 0.2, 0.9);
    iceShards(fx, bx, by, bz, 6, [0.12, 0.28], 6, [dx / length, 0.2, dz / length], 0.4);
  },
};

const flashover = {
  impact(fx, e) {
    reactionFrame(fx, e);
    const link = sourceOf(fx, e, from);
    if (link) claim(fx, link);
    burningBolt(fx, from.x, from.y, from.z, e.x, e.y, e.z);
    fx.handles.after(0.1, () => {
      flamePop(fx, e.x, e.y, e.z, 1.7, 4);
      lightPool(fx, e.x, e.z, 3, FLAME.body, 0.4, 0.9);
      fx.screen.shake('small');
    });
    let i = 0;
    for (const id of e.targets) {
      if (id === e.victim || !fx.socket(id, 'Cast_Chest', at)) continue;
      const { x, y, z } = at;
      fx.handles.after(0.15 + 0.05 * i++, () => {
        burningBolt(fx, e.x, e.y, e.z, x, y, z);
        flamePop(fx, x, y, z, 1.4, 4);
      });
    }
    fx.decal.look({ x: e.x, z: e.z, r: 1.4, mask: 'blot', hex: '#0F0A0D', to: FLAME.body, heat: 3, life: 4, grow: 0.06 });
    fx.decal.look({ x: e.x, z: e.z, r: 1.6, mask: 'tree', hex: '#FFC36A', to: FLAME.deep, bright: 1.6, life: 3.4, grow: 0.06, fade: 2.6 });
  },
};

/** A bolt whose every segment catches fire and keeps burning in the air. */
function burningBolt(fx, ax, ay, az, bx, by, bz) {
  const length = Math.hypot(bx - ax, by - ay, bz - az) || 1;
  const n = Math.min(12, Math.max(6, Math.round(length * 1.1)));
  const sx = -(bz - az) / length;
  const sz = (bx - ax) / length;
  const through = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const free = i === 0 || i === n ? 0 : 1;
    const side = fx.rng.range(0.18, 0.42) * (i % 2 ? 1 : -1) * free;
    const up = fx.rng.range(-0.3, 0.3) * free;
    through.push(ax + (bx - ax) * t + sx * side, ay + (by - ay) * t + up, az + (bz - az) * t + sz * side);
  }
  lightning(fx, ax, ay, az, bx, by, bz, { through, width: 0.075, forks: 4, hex: '#FFC04A', halo: FLAME.deep, life: 0.09, after: 0.3 });
  const line = fx.ribbon.take({ style: 'flame', hex: FLAME.body, to: FLAME.body, bright: 1.9, erode: 0.5 });
  const point = (t, k) => {
    const s = Math.min(n - 1e-4, t * n);
    const i = Math.floor(s) * 3;
    return through[i + k] + (through[i + 3 + k] - through[i + k]) * (s % 1);
  };
  if (line) {
    fx.handles.add({
      name: 'flashover', until: fx.now + 0.34,
      update(dt, age) {
        // The fire front runs down the bolt in 0.12 s, then the whole zigzag burns.
        const front = Math.min(1, age / 0.12);
        for (let i = 0; i < 30; i++) {
          const t = front * (1 - i / 29);
          line.set(i, point(t, 0), point(t, 1) + age * 0.5 * (1 - Math.abs(t * 2 - 1)), point(t, 2), 0.3 * (1 - Math.max(0, age - 0.2) * 3));
        }
      },
      end: () => line.release(0.1),
    });
  }
  const tongues = fx.budget.count(Math.round(length * 4), 3);
  for (let i = 0; i < tongues; i++) {
    const t = (i + fx.rng.next()) / tongues;
    fx.particles.put({
      x: point(t, 0), y: point(t, 1), z: point(t, 2), v: [0, fx.rng.range(1, 2.4), 0], cell: ['tongue', 'curl', 'plume'], align: 'up', turn: 0, pivot: 0.8, size: fx.rng.range(0.45, 0.85), end: 0.5, thin: 0.8,
      life: fx.rng.range(0.24, 0.42), delay: t * 0.12, hex: '#ffffff', to: FLAME.deep, bright: 1.6, imp: 3,
    });
  }
  embers(fx, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 12, length / 3, 2);
}

const WATER_LIGHT = '#D8FFE8';
const FORKED = '#EFFFB0';
const GENERATION = 0.06;
// The whole tree is announced within one tick: how many steps each victim is from the first.
const steps = new Map();

const fork = {
  impact(fx, e) {
    reactionFrame(fx, e);
    const step = steps.get(e.victim)?.now === fx.now ? steps.get(e.victim).step : 0;
    if (step) {
      fx.handles.after((step - 1) * GENERATION, () => blowOff(fx, e.x, e.y, e.z, 0.6));
      scorchTree(fx, e.x, e.z, 1.1, 4);
      return;
    }
    steps.clear();
    // The bolt of a chain is drawn by its spell; a clap or a leap has none to split.
    if (!sourceOf(fx, e, from)) lightning(fx, from.x, from.y, from.z, e.x, e.y, e.z, { width: 0.09, forks: 5, life: 0.08, after: 0.25, hex: FORKED });
    blowOff(fx, e.x, e.y, e.z, 1);
    fx.screen.shake('small');
    // Light skates over the wet ground whether or not anybody else is near.
    const n = fx.low ? 3 : 6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TURN + fx.rng.next() * 0.6;
      const d = fx.rng.range(1.6, 3);
      skate(fx, e.x, e.z, e.x + Math.sin(a) * d, e.z + Math.cos(a) * d, 0.03 + 0.03 * (k % 3));
    }
    scorchTree(fx, e.x, e.z, 2, 4);
  },

  /** One branch, from the victim that passes the light on. */
  travel(fx, jump) {
    const step = (steps.get(jump.from)?.now === fx.now ? steps.get(jump.from).step : 0) + 1;
    steps.set(jump.to, { now: fx.now, step });
    if (!fx.socket(jump.from, 'Cast_Chest', from) || !fx.socket(jump.to, 'Cast_Chest', at)) return null;
    const delay = (step - 1) * GENERATION;
    const [ax, ay, az] = [from.x, from.y, from.z];
    const [bx, by, bz] = [at.x, at.y, at.z];
    fx.handles.after(delay, () => {
      lightning(fx, ax, ay, az, bx, by, bz, { width: 0.06, forks: 4, life: 0.08, after: 0.22, hex: FORKED });
      sparks(fx, bx, by, bz, 6, 6);
    });
    skate(fx, ax, az, bx, bz, delay + 0.04);
    return null;
  },
};

/** A thin arc that crawls over the ground, or over the water that lies on it. */
function skate(fx, ax, az, bx, bz, delay) {
  fx.handles.after(delay, () => {
    lightning(fx, ax, fx.ground(ax, az) + 0.12, az, bx, fx.ground(bx, bz) + 0.1, bz, { width: 0.032, forks: 3, taper: true, life: 0.07, after: 0.26, hex: FORKED });
  });
}

/** The water on a body is blown off its shoulders in white jets; the body stays dark between them. */
function blowOff(fx, x, y, z, size) {
  fx.cards.put({ x, y: y + 0.3, z, cell: 'glow', size: 1 + 0.8 * size, life: 0.09, hex: WATER_LIGHT, bright: 0.6 * size, add: 1, erode: 0, imp: 4 });
  for (const side of [-1, 1]) {
    fx.particles.burst({
      n: 14, imp: 3, x: x + side * 0.3, y: y + 0.35, z, dir: [side * 0.75, 0.75, fx.rng.range(-0.4, 0.4)], cone: 0.22, speed: [5, 10], gravity: 13, drag: 1.2, cell: 'drop', align: 'velocity', size: [0.12, 0.28], thin: 0.7, stretch: 0.12,
      life: [0.3, 0.6], hex: '#FFFFFF', to: elements.tide.palette.core, bright: 1.5,
    });
  }
  fx.cards.burst({ n: 4, imp: 2, x, y: y + 0.45, z, spread: 0.5, cell: 'wisp', size: [0.4, 0.75], end: 1.7, life: [0.18, 0.34], speed: [1.5, 3.5], drag: 3, hex: '#F2FFF8', to: '#A9CFC2', erode: 1 });
  lightPool(fx, x, z, 2.2, WATER_LIGHT, 0.2, 0.5 * size);
}

export function register(vfx) {
  vfx.register('react:shatter', shatter);
  vfx.register('react:thaw', thaw);
  vfx.register('react:superconduct', superconduct);
  vfx.register('react:flashover', flashover);
  vfx.register('react:fork', fork);
}
