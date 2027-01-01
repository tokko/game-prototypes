// Frost alone and Frost with another: Long Winter, Steamburst, Whiteout, Glacier's Teeth, Dead Star.
import { bank, inwards, raise, residue, rising, skyBolt, stop, sweep, underglow } from './parts.js';

const ICE = ['#F2FAFF', '#9AD4FF', '#C8E8FF', '#6FB2EA'];
const SNOW = { hex: '#CFE6FA', to: '#6E9CCB', hot: '#FFFFFF' };
const COLD = { hex: '#9AD4FF', to: '#3C6EA8', hot: '#FFFFFF' };

const snow = (c, key, n, dt, o = {}) => c.rain(key, n, dt, { wide: c.r * 2.4, from: 1, top: 13, fall: -2.2, cell: 'flake', size: 0.13, life: 3.4, spin: 1.2, hex: '#FFFFFF', to: '#CFE6FA', bright: 1.25, ...o });
const glitter = (c) => c.fx.particles.burst({ n: 110, imp: 4, x: c.x, y: c.y + 4, z: c.z, disc: c.r * 1.1, spread: 3, cell: ['flake', 'spark'], size: [0.05, 0.16], life: [1, 2.6], speed: [0.3, 2.5], gravity: 1.3, spin: 2, hex: '#FFFFFF', to: '#9AD4FF', bright: 1.9, add: 0.3 });

/** Ice teeth along the edge, all in one frame. */
function crown(c, n, high, stay, lean = 0.35) {
  c.edge(n, (x, z, ox, oz) => raise(c, x + ox * c.rng.range(-0.6, 0.8), z + oz * c.rng.range(-0.6, 0.8), { shape: 'spike', high, hex: ICE, bright: 1.15, dir: [ox * lean, 1, oz * lean], stay: stay + c.rng.range(-2, 2), delay: c.rng.range(0, 0.07) }));
}

export const long_winter = {
  mood: { dark: 0.42, tint: '#B8C8DC', tintK: 0.62, light: '#BFD8FF', power: 0.72, lightK: 0.85, dir: 'up', after: { hold: 9 } },
  blow: { flash: ['white', 1], ring: ['#FFFFFF', '#7FB6E6'], reach: 34, light: '#BFE4FF', dust: '#CFE2F2', grass: 'rime', debris: { shape: 'splinter', n: 40, hex: ICE, size: [0.2, 0.7], bright: 1.2 } },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => {
      c.frost = c.mark('frost', 9, { ...COLD, hex: '#E8F6FF', ragged: 1.4 }, (o) => { o.grown = c.ramp(c.k, 0.35, 1) * 0.9; });
      c.glow = underglow(c, COLD);
    });
    snow(c, 'snow', 40 + 130 * k, dt);
    bank(c, 'mist', 7 * k, dt, '#CFE2F2', '#7F9CBC');
  },
  strike(c, p) {
    stop(c.glow);
    const spray = (o, k, half) => {
      for (let i = 0; i < 4; i++) {
        const a = c.at(c.rng.range(-1, 1) * half, o.shift + 1);
        c.fx.cards.put({ x: a.x, y: c.ground(a.x, a.z) + o.size * c.rng.range(0.1, 0.9), z: a.z, v: [c.ahead.x * 12, 1, c.ahead.z * 12], drag: 2, cell: 'puff', size: c.rng.range(1.6, 3.4), end: 1.8, life: 0.9, hex: '#FFFFFF', to: '#A9C8E6', appear: 0.1, imp: 4 });
      }
    };
    sweep(c, p, { kind: 'snow', high: 9, life: 0.85, colours: SNOW, each: spray });
    sweep(c, p, { kind: 'snow', high: 9, life: 0.95, colours: SNOW, back: -3, share: 0.7, delay: 0.08 });
    const stay = p.again ? 8 : 24;
    crown(c, c.fx.low ? 26 : 54, [2, 6.5 * p.k], stay);
    c.fill(c.fx.low ? 14 : 34, (x, z) => raise(c, x, z, { shape: 'spike', high: [0.8, 3.2], hex: ICE, bright: 1.1, stay, delay: c.rng.range(0.05, 0.25) }));
    glitter(c);
  },
  mark(c, ground) {
    stop(c.frost);
    residue(c, 'frost', ground, { hex: '#F2FAFF', to: '#8FBCE8', hot: '#FFFFFF' }, { grow: 0.35, from: 0.6 });
  },
  after(c, t, dt, ground) {
    const left = Math.max(0, 1 - t / (ground - 3));
    snow(c, 'snow', 90 * left, dt, { wide: c.r * 1.3 });
    bank(c, 'mist', 4 * left, dt, '#CFE2F2', '#7F9CBC');
  },
};

export const steamburst = {
  mood: { dark: 0.3, tint: '#C8A8A0', tintK: 0.35, light: '#FF8A4A', power: 0.9, lightK: 0.6, dir: 'below', after: { dark: 0, tint: '#E8DCD8', tintK: 0.5, light: '#F2E4DC', power: 1, lightK: 0.6, dir: 'up', hold: 3 } },
  blow: { flash: ['white', 2], ring: ['#FFFFFF', '#E8A890'], reach: 40, light: '#FFC8A0', dust: '#F2E8E4', debris: { shape: 'splinter', n: 70, hex: ICE, size: [0.3, 1.1], bright: 1.2, up: [10, 24], speed: [5, 16] } },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => {
      c.frost = c.mark('frost', 9, { ...COLD, hex: '#DFF0FF', ragged: 1.2 }, (o) => { o.grown = c.ramp(c.k, 0, 0.5); o.alpha = 1 - 0.45 * c.ramp(c.k, 0.6, 1); });
      c.glow = underglow(c, { hex: '#FF7A1E', to: '#D6341A', hot: '#FFE9B8' });
    });
    rising(c, 'hiss', 40 * c.ramp(k, 0.3, 1), dt, '#FFFFFF', '#FFB08A', { cell: 'wisp', size: 0.6, slow: 2, fast: 6, add: 0, bright: 1 });
    c.fx.light.glow(c.x, c.y + 1, c.z, '#FF7A1E', 60 * k * k, c.r * 2);
  },
  strike(c, p) {
    stop(c.glow, c.frost);
    c.spots(c.form === 'pillar' ? 1 : 6, (x, z, t, i) => {
      const r = c.form === 'pillar' ? c.r : c.r * c.rng.range(0.24, 0.42);
      c.play('column', c.rng.range(2, 2.9), { kind: 'cloud', x, y: c.ground(x, z) - 0.5, z, r: r * 0.5, top: r * 1.7, h: 78 * p.k, hex: '#FFFFFF', to: '#C8B4B8', hot: '#FF9A5A', speed: 12, seed: c.rng.next() }, (o, s, k) => {
        const open = Math.min(1, s / 0.3);
        o.h = 78 * p.k * (0.2 + 0.8 * open);
        o.worn = Math.max(0, (k - 0.4) / 0.6);
      }, i * 0.06);
    });
    for (let i = 0; i < 26; i++) c.fill(1, (x, z) => c.billow(x, z, c.r * 0.5, '#FFFFFF', '#C8B8BC', { rise: c.rng.range(1, 5), life: c.rng.range(2, 4), delay: c.rng.next() * 0.5, y: 1 }));
  },
  mark(c, ground) { residue(c, 'water', ground + 2, { hex: '#6E9CA8', to: '#2A3A44', hot: '#FFFFFF' }, { grow: 1.5, cool: 100 }); },
  after(c, t, dt) {
    const left = Math.max(0, 1 - t / 11);
    bank(c, 'fog', 16 * left, dt, '#F2ECEA', '#B8A8B0', c.r * 0.45, { wind: 0.8, rise: 0.3 });
    if (t < 6) c.rain('rain', 80, dt, { wide: c.r * 2, from: 8, top: 14, fall: -12, cell: 'spark', align: 'velocity', thin: 3, stretch: 0.05, size: 0.09, life: 1, hex: '#FFFFFF', to: '#9FC4D0', bright: 1 });
  },
};

export const whiteout = {
  mood: { dark: 0.52, tint: '#AEB8C8', tintK: 0.72, light: '#C8D8F2', power: 0.7, lightK: 0.85, dir: 'up', after: { hold: 3 } },
  blow: { flash: ['white', 1], ring: ['#FFFFFF', '#8FB4E0'], reach: 32, light: '#DCEBFF', dust: '#DCE8F4', grass: 'rime' },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => { c.glow = underglow(c, COLD); });
    snow(c, 'snow', 90 + 200 * k, dt, { wind: 13, fall: -2.5, life: 1.8, wide: c.r * 2.8, align: 'velocity', stretch: 0.02, cell: 'dab' });
    bank(c, 'fog', 12 * k, dt, '#E4ECF6', '#93A6C0', 3.2, { wind: 5 });
  },
  strike(c, p) {
    stop(c.glow);
    for (const [back, share, delay] of [[0, 1, 0], [-4, 0.9, 0.1], [-8, 0.7, 0.2]]) {
      sweep(c, p, {
        kind: 'snow', high: 13, life: 1.5, colours: SNOW, back, share, delay, lean: 0.25,
        each: (o, k, half) => {
          const a = c.at(c.rng.range(-1, 1) * half, o.shift);
          c.fx.cards.put({ x: a.x, y: c.ground(a.x, a.z) + o.size * c.rng.next(), z: a.z, v: [c.ahead.x * 14, 0, c.ahead.z * 14], drag: 1.2, cell: 'billow', size: c.rng.range(2.4, 5), end: 1.5, life: 1, hex: '#FFFFFF', to: '#9FB4D0', appear: 0.1, imp: 4 });
        },
      });
    }
    c.spots(7, (x, z, t, i) => c.fx.handles.after(0.1 + i * 0.09, () => skyBolt(c, x, z, { jag: 0.004, kinks: 5, forks: 0, width: 0.28, hex: '#FFFFFF', halo: '#8FC4FF', glow: '#DCEBFF' })));
  },
  mark(c, ground) {
    residue(c, 'frost', ground, { hex: '#FFFFFF', to: '#9FC0E6', hot: '#FFFFFF' }, { grow: 0.7 });
    c.fill(c.fx.low ? 24 : 60, (x, z) => raise(c, x, z, { shape: 'spike', high: [0.5, 1.9], wide: [0.25, 0.4], hex: ICE, bright: 1.15, dir: [c.ahead.x * 1.1, 1, c.ahead.z * 1.1], delay: 0.5, stay: ground - 2 }));
  },
  after(c, t, dt, ground) {
    const left = Math.max(0, 1 - t / ground);
    snow(c, 'snow', 160 * left * left, dt, { wind: 9 * left, fall: -2, life: 2 });
    bank(c, 'fog', 9 * left, dt, '#E4ECF6', '#93A6C0', 3, { wind: 3 });
  },
};

export const glaciers_teeth = {
  mood: { dark: 0.3, tint: '#8FB0CC', tintK: 0.42, light: '#BFDCFF', power: 0.8, lightK: 0.6, dir: 'below', after: { hold: 6 } },
  blow: { flash: ['white', 1], ring: ['#F2FAFF', '#8A8076'], reach: 35, light: '#BFE4FF', dust: '#B8C4CC', grass: 'rime', debris: { shape: 'rock', n: 46, hex: ['#6E6258', '#9FC4DC', '#4A4048'], size: [0.3, 1.2] } },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => {
      c.crack = c.play('strip', 9, { kind: 'fissure', along: c.form === 'field' ? c.front(c.r, 0.1) : 'line', size: 1.6, hex: '#9AD4FF', to: '#3C6EA8', hot: '#FFFFFF' }, (o) => { o.shown = c.ramp(c.k, 0.1, 0.7); });
      c.glow = underglow(c, COLD);
    });
    bank(c, 'breath', 14 * k, dt, '#DCEEFA', '#7FA6C8', 1.8, { rise: 1.4 });
    rising(c, 'chips', 24 * k, dt, '#C8E8FF', '#6E6258', { cell: 'shard', size: 0.16, spin: 4, add: 0, bright: 1.1 });
  },
  strike(c, p) {
    stop(c.glow);
    // Two rows that close over the line between them.
    const rows = c.form === 'field' || c.form === 'pillar' || c.form === 'chain' ? c.front(c.r * 1.05, 0.1) : Array.from(c.line);
    const n = c.fx.low ? 11 : 19;
    const count = rows.length / 2;
    for (let i = 0; i < n; i++) {
      const at = Math.min(count - 2, Math.floor((i / (n - 1)) * (count - 1)));
      const dx = rows[at * 2 + 2] - rows[at * 2];
      const dz = rows[at * 2 + 3] - rows[at * 2 + 1];
      const d = Math.hypot(dx, dz) || 1;
      for (const side of [-1, 1]) {
        const nx = (-dz / d) * side;
        const nz = (dx / d) * side;
        const high = (9 + 7 * Math.sin((i / (n - 1)) * Math.PI)) * c.size * p.k;
        raise(c, rows[at * 2] + nx * high * 0.42, rows[at * 2 + 1] + nz * high * 0.42, { shape: i % 4 === 1 ? 'slab' : 'spike', high: [high * 0.8, high * 1.1], wide: [0.28, 0.4], hex: i % 4 === 1 ? ['#7A8A9A', '#5E6A7A'] : ICE, bright: 1.1, dir: [-nx * 0.62, 1, -nz * 0.62], delay: i * 0.014 + (side > 0 ? 0.03 : 0), rise: 0.16, stay: p.again ? 9 : 24, imp: 4 });
      }
    }
    glitter(c);
  },
  mark(c, ground) { stop(c.crack); residue(c, 'frost', ground, { hex: '#DFF0FF', to: '#6E8CA8', hot: '#FFFFFF' }, { grow: 0.5 }); },
  after(c, t, dt, ground) { bank(c, 'breath', 7 * Math.max(0, 1 - t / ground), dt, '#DCEEFA', '#7FA6C8', 2, { rise: 0.2 }); },
};

export const dead_star = {
  mood: { dark: 0.68, tint: '#3A4A78', tintK: 0.6, light: '#C8DCFF', power: 0.7, lightK: 0.9, dir: 'up', after: { hold: 5 } },
  blow: { flash: ['invert', 1], fixed: true, shake: 'medium', ring: ['#FFFFFF', '#6F8FE0'], reach: 30, light: '#DCE8FF', dust: null, grass: 'rime' },
  sky(c, mood, k) {
    c.up ??= {};
    mood.window = { dir: c.rig.above(c.x, c.z, 27, c.up), radius: 0.36 * c.ramp(k, 0.1, 0.7) };
  },
  gather(c, k, dt) {
    c.k = k;
    const high = 15 + 4 * c.size;
    c.once('star', () => {
      c.glow = underglow(c, { hex: '#9AB8FF', to: '#3A4A90', hot: '#FFFFFF' });
      c.star = c.play('orb', 20, { kind: 'star', x: c.x, y: c.y + high, z: c.z, r: 0.1, hex: '#9AB8FF', to: '#3A4A90', hot: '#FFFFFF' }, (o, t) => {
        o.r = (0.1 + 1.1 * c.ramp(c.k, 0.15, 1)) * (1 + 0.08 * Math.sin(c.fx.now * 11)) * (c.faint ?? 1);
        o.turn = 0.08 * Math.sin(t * 0.7);
      });
    });
    inwards(c, 'frost', 46 * k, dt, '#FFFFFF', '#9AD4FF', { high: 6, bow: 5 });
    c.fx.light.glow(c.x, c.y + 10, c.z, '#C8DCFF', 70 * k, c.r * 3);
  },
  strike(c, p) {
    const { fx } = c;
    stop(c.glow);
    c.play('column', 0.22, { kind: 'beam', x: p.x, y: p.y, z: p.z, r: 0.7, top: 0.1, h: 24, hex: '#9AB8FF', hot: '#FFFFFF', add: 0.6 }, (o, t, k) => { o.alpha = 1 - k; });
    const r = Math.max(p.r, 5) * p.k;
    c.play('orb', 1.95, { kind: 'still', x: p.x, y: p.y + r * 0.25, z: p.z, r: 1, hex: '#A8BCE8', to: '#2A3464', hot: '#FFFFFF', seed: c.rng.next() }, (o, t) => {
      o.r = r * 1.15 * (1 - (1 - Math.min(1, t / 0.18)) ** 3) * (1 - c.ramp(t, 1.5, 1.72));
    });
    for (let i = 0; i < 70; i++) c.fill(1, (x, z) => fx.particles.put({ x, y: c.ground(x, z) + c.rng.range(0.3, r), z, cell: c.rng.next() < 0.5 ? 'flake' : 'shard', size: c.rng.range(0.1, 0.3), life: 1.6, hex: '#FFFFFF', to: '#9AB8FF', bright: 1.5, appear: 0.05, imp: 3 }));
    fx.handles.after(1.6, () => {
      fx.screen.shake('large');
      c.shock(40 * p.k, '#FFFFFF', '#6F8FE0', { dust: '#8FA0C8' });
      c.edge(c.fx.low ? 24 : 46, (x, z, ox, oz) => raise(c, x, z, { shape: 'spike', high: [1.5, 4.5], wide: [0.2, 0.34], hex: ['#2A3464', '#9AB8FF', '#F2FAFF'], bright: 1.1, dir: [-ox * 1.2, 1, -oz * 1.2], stay: 18 }));
      glitter(c);
    });
  },
  mark(c, ground) { residue(c, 'frost', ground, { hex: '#C8D4F2', to: '#2A3464', hot: '#FFFFFF' }, { grow: 0.3 }); },
  after(c, t, dt, ground) {
    c.faint = 0.45 + 0.55 * Math.max(0, 1 - t);
    if (t > 1.6) rising(c, 'snow', 50 * Math.max(0, 1 - t / ground), dt, '#FFFFFF', '#9AB8FF', { cell: 'flake', size: 0.13, spin: 1, add: 0 });
  },
};
