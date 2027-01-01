// Stone and Void, and all five at once: Mountain's Wake, Gravemaw, Event Horizon, Confluence.
import { bank, inwards, raise, residue, rising, skyBolt, stop, underglow } from './parts.js';

const ROCK = ['#8A8076', '#6E6258', '#A08E7A', '#4A4048'];
const EARTH = { hex: '#E9C57C', to: '#6A4A32', hot: '#FFE9B8' };
const VOID = { hex: '#D14BE6', to: '#3B1E5C', hot: '#FFFFFF' };
const dustOver = (c, n, rise = [1, 4]) => {
  for (let i = 0; i < n; i++) c.fill(1, (x, z) => c.billow(x, z, c.r * 0.5, '#C2A684', '#6A5458', { rise: c.rng.range(...rise), life: c.rng.range(2.6, 4.6), delay: c.rng.next() * 0.6, wind: 1.5 }));
};

export const mountains_wake = {
  mood: { dark: 0.24, tint: '#C89A6A', tintK: 0.36, light: '#FFC88A', power: 0.85, lightK: 0.5, dir: 'back', after: { dark: 0.3, tintK: 0.46, hold: 7 } },
  blow: { flash: ['white', 1], ring: ['#FFE9B8', '#6A4A32'], reach: 60, ringLife: 1.3, light: '#FFD08A', dust: '#C2A684', grass: 'flat', debris: { shape: 'rock', n: 90, hex: ROCK, size: [0.3, 1.6], up: [10, 22], speed: [4, 14], life: [2, 3.4] } },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => {
      c.glow = underglow(c, EARTH);
      c.crack = c.play('strip', 9, { kind: 'fissure', along: c.form === 'field' ? c.front(c.r, 0.12) : 'line', size: 1.4, ...EARTH }, (o) => { o.shown = c.ramp(c.k, 0.35, 0.9); });
    });
    rising(c, 'pebbles', 60 * k, dt, '#A08E7A', '#4A4048', { cell: 'shard', size: 0.22, spin: 3, add: 0, bright: 1.1, slow: 0.6, fast: 3 });
    bank(c, 'dust', 10 * k, dt, '#C2A684', '#6A5458', 2);
    if (k > 0.5) c.every('shake', 4, dt, () => c.fx.screen.shake('small'));
  },
  strike(c, p) {
    const { rng } = c;
    stop(c.glow);
    const n = c.fx.low ? 20 : 42;
    const stay = p.again ? 10 : 36;
    // A ridge: tallest in the middle, falling off to both ends and to the sides.
    c.spots(n, (x, z, t, i) => {
      const d = c.form === 'field' || c.form === 'pillar' || c.form === 'vortex' ? Math.hypot(x - c.x, z - c.z) / c.r : Math.abs(t - 0.5) * 2;
      const high = (15 - 9.5 * d) * c.size * p.k * rng.range(0.7, 1.15);
      const side = rng.range(-1, 1);
      const lean = 0.28 + 0.3 * d;
      raise(c, x + c.ahead.x * side * 1.6, z + c.ahead.z * side * 1.6, { shape: i % 3 ? 'slab' : 'wedge', high: [high, high], wide: [0.34, 0.6], hex: ROCK, dir: [((x - c.x) / c.r) * lean + rng.range(-0.2, 0.2), 1, ((z - c.z) / c.r) * lean + rng.range(-0.2, 0.2)], delay: d * 0.28 + rng.next() * 0.06, rise: 0.16, stay: stay + rng.range(-3, 3), sink: 3, imp: 4 });
    });
    dustOver(c, c.fx.low ? 10 : 24, [1, 6]);
    c.fx.handles.after(0.3, () => c.fx.screen.shake('large'));
  },
  mark(c, ground) { stop(c.crack); residue(c, 'rubble', ground, { hex: '#8A7A68', to: '#3E3434', hot: '#C2A684' }, { grow: 0.4 }); },
  after(c, t, dt) {
    if (t < 9) bank(c, 'dust', 9 * (1 - t / 9), dt, '#C2A684', '#6A5458', c.r * 0.35, { wind: 1.2, rise: 0.4 });
    if (t < 3) c.rain('grit', 40 * (1 - t / 3), dt, { wide: c.r * 2, from: 9, top: 16, fall: -9, cell: 'shard', size: 0.2, life: 1.6, spin: 5, hex: ['#8A8076', '#6E6258'], to: '#4A4048' });
  },
};

export const gravemaw = {
  mood: { dark: 0.46, tint: '#4A3A58', tintK: 0.5, light: '#B89AC8', power: 0.7, lightK: 0.6, dir: 'below', after: { hold: 4 } },
  blow: { flash: ['dark', 2], fixed: true, ring: ['#FFE9B8', '#4A3448'], reach: 60, ringLife: 1.2, light: '#D14BE6', dust: '#9A8478', grass: 'flat' },
  gather(c, k, dt) {
    const { fx, rng } = c;
    c.k = k;
    c.once('ground', () => {
      c.pit = c.mark('bowl', 9, { hex: VOID.hex, to: '#12081C', hot: '#FFFFFF', ragged: 0.8 }, (o) => { o.grown = c.ramp(c.k, 0.2, 0.9); o.heat = c.k; });
      // Pieces of the ground itself come up and hang there.
      c.stones = [];
      c.fill(fx.low ? 14 : 34, (x, z) => {
        const solid = fx.solids.hold({ shape: rng.pick(['rock', 'slab', 'wedge']), hex: rng.pick(ROCK) });
        if (solid) c.stones.push({ solid, x, z, h: rng.range(2, 8), size: rng.range(0.4, 1.7), a: rng.next() * 6.28, late: rng.next() * 0.3 });
      });
    });
    lift(c, c.ramp(k, 0.15, 1));
    rising(c, 'mote', 40 * k, dt, '#FFFFFF', VOID.hex, { size: 0.09 });
  },
  strike(c, p) {
    const { rng } = c;
    c.fall = c.fx.now;
    c.edge(c.fx.low ? 14 : 30, (x, z, ox, oz) => {
      const high = rng.range(4, 7.5) * (0.5 + 0.5 * c.size) * p.k;
      raise(c, x - ox * high * 0.1, z - oz * high * 0.1, { shape: 'slab', high: [high, high], wide: [0.35, 0.5], hex: ROCK, dir: [-ox * 1.1, 1, -oz * 1.1], delay: 0.1, rise: 0.12, stay: p.again ? 8 : 24, sink: 2, imp: 4 });
    });
    c.fill(c.fx.low ? 10 : 22, (x, z) => raise(c, x, z, { shape: 'wedge', high: [1.5, 4.5], hex: ROCK, dir: [(c.x - x) / c.r, 1, (c.z - z) / c.r], delay: 0.16, stay: 24, sink: 2 }));
    c.fx.handles.after(0.14, () => { c.fx.screen.shake('large'); dustOver(c, 14, [1, 5]); });
  },
  mark(c, ground) { stop(c.pit); residue(c, 'rubble', ground, { hex: '#7A6A60', to: '#2A2030', hot: VOID.hex }, { grow: 0.25 }); },
  after(c, t, dt) {
    if (c.stones?.length) {
      lift(c, 1 - c.ramp(t, 0, 0.14) * 1.25);
      if (t > 0.16) for (const s of c.stones.splice(0)) s.solid.end();
    }
    if (t < 6) bank(c, 'dust', 6 * (1 - t / 6), dt, '#9A8478', '#5A4858', 2.4);
  },
  end(c) { for (const s of c.stones?.splice(0) ?? []) s.solid.end(); },
};

function lift(c, k) {
  for (const s of c.stones) {
    const up = Math.max(-1, (k - s.late) / (1 - s.late));
    const turn = s.a + c.fx.now * 0.5;
    s.solid.set(s.x, c.ground(s.x, s.z) + s.h * up - s.size * 0.5, s.z, [Math.sin(turn) * 0.5 * up, 1, Math.cos(turn) * 0.5 * up], s.size, turn);
  }
}

export const event_horizon = {
  mood: { dark: 0.66, tint: '#2A1A44', tintK: 0.65, light: '#D8A8F2', power: 0.55, lightK: 0.9, dir: 'back', after: { hold: 3 } },
  blow: { flash: ['invert', 1], fixed: true, shake: 'medium', light: VOID.hex, grass: 'flat' },
  sky(c, mood, k) {
    c.up ??= {};
    mood.window = { dir: c.rig.above(c.x, c.z, 24, c.up), radius: 0.44 * c.ramp(k, 0.3, 1) };
  },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => { c.glow = underglow(c, VOID); });
    inwards(c, 'leaves', 90 * k, dt, '#8A5A48', '#1A0E28', { cell: 'leaf', size: 0.24, add: 0, bright: 1, wide: 3, high: 3 });
    inwards(c, 'light', 70 * k, dt, '#FFFFFF', VOID.hex, { wide: 3, high: 3, bow: 1 });
    rising(c, 'mote', 30 * k, dt, '#08040E', VOID.hex, { size: 0.15, add: 0 });
    c.fx.light.glow(c.x, c.y + 3, c.z, VOID.hex, 50 * k, c.r * 2.4);
  },
  strike(c, p) {
    const { fx } = c;
    stop(c.glow);
    const r = Math.min(8.5, Math.max(3.4, p.r * 0.72)) * p.k;
    const y = p.y + r * 0.72;
    c.play('orb', 1.15, { kind: 'horizon', x: p.x, y, z: p.z, r: 0.1, ...VOID, seed: c.rng.next() }, (o, t) => {
      o.r = r * (1 - (1 - Math.min(1, t / 0.22)) ** 3) * (1 - c.ramp(t, 0.9, 1.1)) + 0.02;
      if (p.first) fx.screen.lens(t > 1.05 ? null : { x: p.x, y, z: p.z, r: o.r * 3.4, k: 0.85 });
    });
    fx.handles.after(1.08, () => {
      fx.screen.lens(null);
      fx.screen.shake('large');
      fx.screen.flash('white', 1);
      fx.ring.pulse({ x: p.x, z: p.z, r: [1, 90 * p.k], width: [1.6, 0.5], life: 1.5, hex: '#FFFFFF', to: VOID.hex, bright: 1.8, add: 0.7, ease: 2, lift: 0.14 });
      fx.particles.burst({ n: 90, imp: 4, x: p.x, y, z: p.z, cell: 'spark', align: 'velocity', thin: 2, stretch: 0.1, size: [0.1, 0.24], life: [0.5, 1.4], speed: [8, 22], drag: 1.5, hex: '#FFFFFF', to: VOID.hex, bright: 2, add: 0.5 });
    });
    for (let i = 0; i < 60; i++) c.fill(1, (x, z) => fx.particles.put({ x, y: c.ground(x, z) + c.rng.range(0, 3), z, pull: [p.x, y, p.z], bow: 2, cell: c.rng.next() < 0.5 ? 'shard' : 'leaf', size: c.rng.range(0.2, 0.5), end: 0.1, life: c.rng.range(0.4, 1), spin: 5, hex: '#6E5A58', to: '#08040E', imp: 4 }));
  },
  mark(c, ground) { residue(c, 'bowl', ground, { hex: VOID.hex, to: '#0A0612', hot: '#FFFFFF', ragged: 0.15 }, { grow: 0.3, cool: 14 }); },
  after(c, t, dt) { rising(c, 'mote', 50 * Math.max(0, 1 - t / 12), dt, '#FFFFFF', VOID.hex, { size: 0.09 }); },
  end(c) { c.fx.screen.lens(null); },
};

const FIVE = ['#E9C57C', '#9AD4FF', '#FF9A2E', '#FFE94A', '#D14BE6'];

export const confluence = {
  mood: { dark: 0.5, tint: '#6A5A7A', tintK: 0.4, light: '#FFFFFF', power: 0.9, lightK: 0.75, dir: 'up', after: { hold: 3 } },
  blow: { flash: ['white', 2], ring: ['#FFFFFF', '#E9C57C'], reach: 46, light: '#FFFFFF', dust: '#B8A8A0', debris: { shape: 'rock', n: 60, hex: [...ROCK, '#9AD4FF'], size: [0.3, 1.2] } },
  sky(c, mood, k, t) {
    mood.swirl = { x: c.x, z: c.z, speed: 2.6, eye: 0.16 * (t < 0 ? k : 1) };
    const at = Math.floor((t < 0 ? c.fx.now * 2 : t / 0.18)) % 5;
    mood.light = t > 1.2 ? '#FFFFFF' : FIVE[at];
  },
  gather(c, k, dt) {
    c.k = k;
    c.once('braid', () => {
      c.glow = underglow(c, { hex: '#FFFFFF', to: '#8A7CFF', hot: '#FFFFFF' });
      for (let i = 0; i < 5; i++) c.play('column', 9, { kind: 'beam', x: c.x, y: c.y, z: c.z, r: 0.5, top: 0.3, h: 60, hex: FIVE[i], hot: '#FFFFFF', add: 0.7, seed: i / 5 }, (o) => {
        const a = (i / 5) * 6.283 + c.fx.now * 2.2;
        const d = c.r * (1 - c.ramp(c.k, 0.1, 1)) + 0.25;
        o.x = c.x + Math.sin(a) * d;
        o.z = c.z + Math.cos(a) * d;
        o.y = c.ground(o.x, o.z);
        o.alpha = c.struck ? 0 : c.ramp(c.k, 0, 0.3);
      });
    });
    for (let i = 0; i < 5; i++) rising(c, `m${i}`, 14 * k, dt, '#FFFFFF', FIVE[i], { size: 0.11, fast: 5 });
    c.fx.light.glow(c.x, c.y + 5, c.z, FIVE[Math.floor(c.fx.now * 5) % 5], 80 * k, c.r * 3);
  },
  strike(c, p) {
    const { fx, rng } = c;
    stop(c.glow);
    c.struck = true;
    c.spots(fx.low ? 12 : 24, (x, z) => raise(c, x, z, { shape: 'slab', high: [3 * c.size, 8 * c.size], wide: [0.4, 0.6], hex: ROCK, stay: 0.75, sink: 0.12, imp: 4 }));
    fx.handles.after(0.18, () => {
      fx.screen.punch(-1.5, 0.15);
      c.spots(fx.low ? 14 : 30, (x, z) => raise(c, x + rng.range(-1, 1), z + rng.range(-1, 1), { shape: 'spike', high: [3 * c.size, 9 * c.size], hex: ['#F2FAFF', '#9AD4FF'], bright: 1.2, stay: 0.55, sink: 0.1, imp: 4 }));
    });
    fx.handles.after(0.36, () => c.play('orb', 1.5, { kind: 'blast', x: p.x, y: p.y + c.r * 0.4, z: p.z, r: c.r, hex: '#FF9A2E', to: '#D6341A', hot: '#FFE9B8', seed: rng.next() }, (o, t, k) => { o.r = c.r * (0.7 + 0.9 * Math.sqrt(k)) * (1 - c.ramp(t, 0.36, 0.52)); o.k = k * 0.7; }));
    fx.handles.after(0.54, () => c.spots(8, (x, z) => skyBolt(c, x, z, { width: 0.5 })));
    fx.handles.after(0.72, () => {
      fx.screen.flash('invert', 1);
      c.play('orb', 0.5, { kind: 'horizon', x: p.x, y: p.y + 5, z: p.z, r: 1, ...VOID }, (o, t, k) => { o.r = Math.max(0.02, 6.5 * c.size * Math.sin(Math.min(1, k * 1.15) * 3.14)); });
    });
    fx.handles.after(1.2, () => {
      fx.screen.flash('white', 2);
      fx.screen.shake('large');
      FIVE.forEach((hex, i) => fx.ring.pulse({ x: p.x, z: p.z, r: [1, 90], width: [2.2, 0.6], delay: i * 0.07, life: 1.6, hex: '#FFFFFF', to: hex, bright: 1.6, add: 0.5, ease: 2, lift: 0.12 }));
    });
  },
  mark(c, ground) {
    c.mark('sectors', ground, { hex: '#FFFFFF', to: '#3A3448', hot: '#FFFFFF', heat: 1, ragged: 0.8 }, (o, t, k) => {
      o.grown = Math.min(1, 0.05 + Math.max(0, t - 0.6) * 1.6);
      o.heat = Math.max(0, 1 - t / 14);
      o.worn = Math.max(0, (k - 0.86) / 0.14);
    });
  },
  after(c, t, dt, ground) { for (let i = 0; i < 5; i++) rising(c, `m${i}`, 9 * Math.max(0, 1 - t / ground), dt, '#FFFFFF', FIVE[i], { size: 0.1 }); },
};
