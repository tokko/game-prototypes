// Fire with another: Firestorm, Caldera, Black Sun.
import { embers, FLAME } from '../../recipes/common.js';
import { inwards, raise, residue, rising, skyBolt, stop, underglow } from './parts.js';

const HOT = { hex: FLAME.body, to: FLAME.deep, hot: FLAME.core };
const ember = (c, key, n, dt, o = {}) => rising(c, key, n, dt, FLAME.core, FLAME.deep, { cell: 'spark', align: 'velocity', thin: 2, stretch: 0.15, size: 0.13, slow: 2, fast: 7, bright: 1.9, add: 0.5, ...o });
const fallout = (c, n, dt, hex, to, size = 0.16) => c.rain('ash', n, dt, { wide: c.r * 2.6, from: 4, top: 14, fall: -1.5, cell: 'flake', size, life: 4, spin: 1, hex, to, bright: 1 });

export const firestorm = {
  mood: { dark: 0.58, tint: '#8A3A2A', tintK: 0.5, light: '#FF8A3A', power: 0.85, lightK: 0.75, dir: 'back', after: { hold: 4 } },
  blow: { flash: ['white', 2], ring: [FLAME.core, FLAME.deep], reach: 34, light: FLAME.body, dust: '#8A5A48', grass: 'burn', debris: { shape: 'rock', n: 34, hex: ['#2B2024', '#4A2A22'], size: [0.2, 0.7] } },
  sky(c, mood, k, t) { mood.swirl = { x: c.x, z: c.z, speed: 2.4, eye: t < 0 ? 0.14 * k : 0.14 }; },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => { c.glow = underglow(c, HOT); });
    inwards(c, 'in', 90 * k, dt, FLAME.core, FLAME.deep, { high: 12, bow: 7 });
    ember(c, 'up', 50 * k, dt);
    c.fx.light.glow(c.x, c.y + 4, c.z, FLAME.body, 50 * k, c.r * 2.4);
  },
  strike(c, p) {
    const { fx, rng } = c;
    stop(c.glow);
    const long = p.again ? 2.2 : 4.6;
    c.walk = { x: p.x, z: p.z, until: fx.now + long };
    const body = (r, hex, to, hot, spin) => c.play('column', long, { kind: 'funnel', x: p.x, y: p.y, z: p.z, r, top: r * 4.6, h: 84, hex, to, hot, speed: spin, sway: 2.4, seed: rng.next(), add: 0.05 }, (o, t, k) => {
      const a = t * 1.5;
      o.x = c.walk.x = p.x + Math.sin(a) * c.r * 0.5 * Math.min(1, t);
      o.z = c.walk.z = p.z + Math.cos(a) * c.r * 0.5 * Math.min(1, t);
      o.y = c.ground(o.x, o.z) - 0.4;
      o.h = 84 * c.ramp(t, -0.1, 0.35);
      o.worn = c.ramp(k, 0.75, 1);
    });
    body(3.1 * p.k, FLAME.body, FLAME.deep, FLAME.core, 7);
    body(1.7 * p.k, FLAME.core, FLAME.body, '#FFFFFF', 10);
    for (let i = 0; i < 9; i++) {
      fx.handles.after(0.1 + i * 0.42, () => c.fill(1, (x, z) => {
        skyBolt(c, x, z, { hex: '#FFD08A', halo: '#FF5A1E', width: 0.35 });
        c.play('orb', 0.9, { kind: 'blast', x, y: c.ground(x, z) + 1.5, z, r: 1, ...HOT, seed: rng.next() }, (o, t, k) => { o.r = 1.4 + 2.6 * Math.sqrt(k); o.k = k; });
      }));
    }
  },
  mark(c, ground) { residue(c, 'molten', ground, { ...HOT, ragged: 1.6 }, { grow: 3.5, cool: ground * 0.8 }); },
  after(c, t, dt, ground) {
    const { fx, rng } = c;
    if (fx.now < c.walk.until) {
      const { x, z } = c.walk;
      fx.light.glow(x, c.ground(x, z) + 5, z, FLAME.body, 110, c.r * 3);
      c.every('throw', 80, dt, () => {
        const a = rng.next() * 6.283;
        fx.particles.put({ x: x + Math.sin(a) * 3, y: c.ground(x, z) + rng.range(0, 12), z: z + Math.cos(a) * 3, v: [Math.cos(a) * 13, rng.range(2, 9), -Math.sin(a) * 13], drag: 0.6, cell: 'spark', align: 'velocity', thin: 2, stretch: 0.1, size: rng.range(0.12, 0.3), life: 1.5, hex: FLAME.core, to: FLAME.deep, bright: 2, add: 0.4, imp: 3 });
      });
      c.every('foot', 10, dt, () => c.billow(x + rng.range(-3, 3), z + rng.range(-3, 3), 2.6, '#8A4A32', '#4A3438', { rise: 3, life: 1.8 }));
    }
    ember(c, 'up', 24 * Math.max(0, 1 - t / ground), dt);
  },
};

export const caldera = {
  mood: { dark: 0.4, tint: '#7A3A2A', tintK: 0.45, light: '#FF5A2A', power: 1, lightK: 0.85, dir: 'below', after: { dark: 0.48, tintK: 0.55, power: 0.85, lightK: 0.7, hold: 8 } },
  blow: { flash: ['white', 2], ring: [FLAME.core, '#4A2A22'], reach: 40, light: '#FF7A2A', dust: '#6A4A42', grass: 'burn', debris: { shape: 'rock', n: 70, hex: ['#2B2024', '#4A2A22', '#1A1014', '#FF6A1E'], size: [0.3, 1.3], up: [12, 26], speed: [5, 15], life: [2, 3.6] } },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => { c.cracks = c.mark('molten', 9, { ...HOT, ragged: 0.6 }, (o) => { o.grown = c.ramp(c.k, 0, 0.8); o.heat = c.k; }); });
    c.every('slab', 16 * c.ramp(k, 0.2, 0.9), dt, () => c.fill(1, (x, z) => raise(c, x, z, { shape: 'slab', high: [0.5, 1.8], wide: [0.9, 1.5], hex: ['#3A2C30', '#2B2024', '#4A3438'], rise: 0.35, stay: 2.6, sink: 0.2 })));
    ember(c, 'up', 70 * k, dt);
    rising(c, 'vent', 12 * k, dt, '#8A7A78', '#4A3A40', { cell: 'puff', size: 1.3, slow: 3, fast: 6, add: 0, bright: 1 });
    c.fx.light.glow(c.x, c.y + 1, c.z, FLAME.deep, 90 * k, c.r * 2.6);
  },
  strike(c, p) {
    const { rng } = c;
    stop(c.cracks);
    const n = c.form === 'pillar' ? 4 : 9;
    c.edge(n, (x, z, ox, oz) => {
      const r = rng.range(0.8, 1.5) * (0.6 + 0.4 * c.size);
      c.play('column', rng.range(2.2, 3.6), { kind: 'fire', x, y: c.ground(x, z) - 0.5, z, r, top: r * 2.3, h: 1, ...HOT, speed: 16, seed: rng.next() }, (o, t, k) => {
        o.h = rng.range(0.96, 1.04) * 30 * c.size * p.k * Math.sin(Math.min(1, t / 0.5) * 1.57) * (1 - 0.7 * k);
        o.worn = c.ramp(k, 0.6, 1) * 0.9;
      }, rng.range(0, 0.25));
      for (let i = 0; i < 3; i++) raise(c, x + rng.range(-1.6, 1.6), z + rng.range(-1.6, 1.6), { shape: 'slab', high: [1.4, 3.6], wide: [0.5, 0.9], hex: ['#2B2024', '#3A2C30', '#1A1014'], dir: [ox * 0.7, 1, oz * 0.7], stay: 30, sink: 2 });
    });
    c.play('column', 7, { kind: 'cloud', x: c.x, y: c.y, z: c.z, r: c.r * 0.5, top: c.r * 1.7, h: 130, hex: '#6A5258', to: '#241A20', hot: FLAME.body, speed: 7, seed: rng.next() }, (o, t, k) => { o.h = 130 * c.ramp(t, -0.2, 1.3); o.worn = c.ramp(k, 0.55, 1); }, 0.1);
  },
  mark(c, ground) { residue(c, 'molten', ground, { ...HOT, ragged: 0.7 }, { grow: 0.35, cool: ground }); },
  after(c, t, dt, ground) {
    const left = Math.max(0, 1 - t / (ground * 0.8));
    ember(c, 'up', 36 * left, dt);
    if (t < 20) fallout(c, 50, dt, ['#8A8080', '#5E5258'], '#4A4048');
    c.every('bubble', 4 * left, dt, () => c.fill(1, (x, z) => embers(c.fx, x, c.ground(x, z) + 0.1, z, 6, 0.4, 5, 2)));
    c.fx.light.glow(c.x, c.y + 1.2, c.z, FLAME.deep, 80 * left, c.r * 2.6);
  },
};

export const black_sun = {
  mood: { dark: 0.72, tint: '#1E1838', tintK: 0.75, light: '#FF7A2A', power: 0.62, lightK: 0.95, dir: 'back', after: { hold: 2 } },
  blow: { flash: ['invert', 1], fixed: true, ring: [FLAME.core, '#8A1E2A'], reach: 50, light: FLAME.body, dust: '#4A3448', grass: 'burn' },
  sky(c, mood, k) {
    c.up ??= {};
    c.rig.above(c.x + c.ahead.x * 300, c.z + c.ahead.z * 300, 15, c.up);
    mood.bodies = [{ dir: c.up, radius: 0.055, hex: '#050208', k: c.ramp(k, 0, 0.5), corona: { hex: '#FF9A3A', width: 2.2 } }];
  },
  gather(c, k, dt) {
    c.k = k;
    const high = 11 + 4 * c.size;
    c.high = high;
    c.once('ground', () => {
      c.glow = underglow(c, { hex: '#8A1E3A', to: '#2A0E3A', hot: '#FF9A2E' });
      c.sun = c.play('orb', 30, { kind: 'eclipse', x: c.x, y: c.y + high, z: c.z, r: 0.1, ...HOT, to: '#B0281E', seed: 0.6 }, (o) => {
        o.r = (0.1 + 4.2 * c.size * c.ramp(c.k, 0.3, 1)) * (c.left ?? 1);
      });
    });
    c.every('feed', 90 * c.ramp(k, 0.3, 0.9), dt, () => c.fill(1, (x, z) => c.fx.particles.put({ x, y: c.ground(x, z) + 0.1, z, pull: [c.x, c.y + high, c.z], bow: 5, cell: c.rng.next() < 0.3 ? 'tongue' : 'spark', align: 'velocity', thin: 2, stretch: 0.05, size: c.rng.range(0.12, 0.3), life: c.rng.range(0.7, 1.1), hex: FLAME.core, to: FLAME.deep, bright: 1.8, add: 0.4, imp: 3 })));
    c.fx.light.glow(c.x, c.y + high * 0.8, c.z, FLAME.body, 90 * k, c.r * 3);
  },
  strike(c, p) {
    const { rng } = c;
    stop(c.glow);
    const r = (c.form === 'pillar' ? p.r : p.r * 0.85) * p.k;
    c.play('column', 1.9, { kind: 'dark', x: p.x, y: p.y - 0.5, z: p.z, r, top: 3.4 * c.size, h: c.high + 1, hex: '#FF7A1E', to: '#3A1230', hot: FLAME.core, speed: -12, seed: rng.next() }, (o, t, k) => {
      o.r = r * Math.min(1, 0.3 + t / 0.12);
      o.worn = c.ramp(k, 0.5, 1);
    });
    c.play('strip', 1.4, { kind: 'fire', along: 'edge', shape: p.shape, size: 2, hex: '#FF7A1E', to: '#4A1230', hot: FLAME.core, seed: rng.next() }, (o, t, k) => {
      o.size = 5.5 * p.k * Math.sin(Math.min(1, k * 1.6) * 2.3);
      o.lean = 0.4 + k;
      o.worn = Math.max(0, k * 1.4 - 0.4);
    });
    c.fx.handles.after(0.35, () => c.fx.ring.pulse({ x: p.x, z: p.z, r: [c.r, 46 * p.k], width: [3.4, 1.4], style: 'flames', life: 1.1, hex: FLAME.core, to: '#B0281E', bright: 1.5, add: 0.3, lift: 0.12 }));
    for (let i = 0; i < 10; i++) c.fill(1, (x, z) => c.billow(x, z, c.r * 0.45, '#1A0E1C', '#3A2A48', { rise: rng.range(1, 4), life: 2.6, delay: 0.3 + rng.next() * 0.5 }));
    // The shadow of everyone who stood there stays on the ash.
    c.victims(p.event, (a) => c.fx.decal.look({ x: a.x, z: a.z, r: 1.3 * a.h / 1.8, mask: 'blot', hex: '#050308', life: 26, grow: 0.5 }));
  },
  mark(c, ground) { residue(c, 'ash', ground, { hex: '#D8D0CC', to: '#6A6068', hot: '#FF9A4A' }, { grow: 0.4, cool: 8 }); },
  after(c, t, dt) {
    c.left = 1 - c.ramp(t, 1.4, 3.2);
    if (c.left <= 0) stop(c.sun);
    if (t < 14) fallout(c, 26, dt, ['#D8D0CC', '#8A8080'], '#5A5058', 0.12);
    if (t < 7) ember(c, 'up', 40 * (1 - t / 7), dt);
    c.fx.light.glow(c.x, c.y + c.high * 0.7, c.z, FLAME.body, 90 * c.left, c.r * 3);
  },
};
