// Spring Tide: a moon climbs behind the footprint, dark water wells up in it, and the tide goes out.
import { elements } from '../../../data/elements.js';

const TIDE = elements.tide.palette;
const MOON = '#CFE6DC';
const WATER = { hex: '#3FA98A', to: '#0A3A38', hot: '#EAF6EC' };

function moonAt(c, k) {
  const high = -6 + 25 * c.ramp(k, 0, 0.85);
  c.moon ??= {};
  return c.rig.above(c.x + c.ahead.x * 300, c.z + c.ahead.z * 300, high, c.moon);
}

/** Mist that pours over the footprint. */
const mist = (c, x, z, size, life) => c.fx.cards.put({
  x, y: c.ground(x, z) + size * 0.22, z, v: [c.rng.range(-0.5, 0.5), 0.08, c.rng.range(-0.5, 0.5)], cell: ['wisp', 'dust'], align: 'up', turn: 0, thin: 2.2, size, end: 1.5, life,
  hex: '#9CC4BC', to: '#3A6468', appear: 0.35, erode: 1, imp: 2,
});

export default {
  mood: {
    dark: 0.62, tint: '#2E5A72', tintK: 0.5, light: MOON, power: 0.62, lightK: 0.85, dir: 'back',
    after: { dark: 0.5, tintK: 0.42, hold: 14 },
  },
  blow: { flash: ['white', 1], fixed: true, ring: ['#EAF6EC', TIDE.body], reach: 36, dust: '#8FB8B0', light: MOON, grass: 'flat' },

  sky(c, mood, k, t) {
    const dir = t < 0 ? moonAt(c, k) : c.moon;
    const set = t < 20 ? 1 : Math.max(0, 1 - (t - 20) / 8);
    mood.bodies = [{ dir, radius: 0.088 * (0.8 + 0.2 * c.size), hex: '#F2FFF6', k: c.ramp(k, 0.02, 0.2) * set, moon: true, corona: { hex: '#5C9A94', width: 1.5 } }];
    mood.fog = [{ x: c.x, z: c.z, r: c.r * 1.9, height: 3.2, density: 0.7 * (t < 0 ? c.ramp(k, 0.15, 0.8) : Math.max(0, 1 - t / 20)), hex: '#31606A' }];
  },

  gather(c, k, dt) {
    const { fx, rng } = c;
    c.once('water', () => {
      c.level = 0;
      c.pool = c.mark('water', 9, { hex: '#1F6A62', to: TIDE.shadow, hot: MOON, heat: 0 }, (o) => {
        o.grown = c.ramp(c.k, 0.08, 0.5);
        o.heat = c.ramp(c.k, 0.35, 0.85);
        o.level = c.y - 0.6 + 1.5 * c.ramp(c.k, 0.3, 0.95);
      });
      // The rim of the standing water.
      c.rim = c.play('strip', 9, { kind: 'wave', along: 'edge', size: 0.1, ...WATER, lean: 0.15 }, (o) => {
        o.size = 0.1 + 1.15 * c.ramp(c.k, 0.3, 0.95) * (1 + 0.06 * Math.sin(fx.now * 3));
        o.alpha = c.ramp(c.k, 0.25, 0.4);
      });
    });
    c.k = k;
    c.every('well', 12, dt, () => c.fill(1, (x, z) => fx.ring.pulse({ x, z, r: [0.1, rng.range(0.7, 1.6)], width: [0.1, 0.03], life: 1.1, hex: MOON, to: TIDE.body, alpha: 0.6, lift: 0.1 + 1.1 * c.ramp(k, 0.3, 0.95), ease: 1.4 })));
    // Drops leave the water and rise towards the moon.
    c.every('rise', 70 * c.ramp(k, 0.3, 0.9), dt, () => c.fill(1, (x, z) => fx.particles.put({
      x, y: c.y + 1 * k, z, v: [c.ahead.x * 0.5, rng.range(1, 3.4), c.ahead.z * 0.5], cell: 'dab', align: 'velocity', stretch: 0.12, thin: 1.2, size: rng.range(0.07, 0.17), life: rng.range(1, 2), hex: '#DDF2E6', to: '#6FBFB0', bright: 1.35, appear: 0.1, imp: 3,
    })));
    c.every('mist', 9, dt, () => c.fill(1, (x, z) => mist(c, x, z, rng.range(1.6, 3), 2.6)));
    fx.light.glow(c.x, c.y + 4, c.z, MOON, 26 * k, c.r * 2.6);
  },

  strike(c, p) {
    const { fx, rng } = c;
    if (c.rim) c.rim.on = false;
    const k0 = p.again ? 0.65 : 1;
    const half = c.form === 'wave' || c.form === 'rift' ? Math.max(c.r * 1.3, c.far * 0.35) : c.r * 1.35;
    const high = (5 + 3 * c.size) * k0;
    // Three walls, one behind the other: the tallest in front.
    [[0, 1, 0], [-3.2, 0.66, 0.1], [-6, 0.4, 0.2]].forEach(([back, share, delay], i) => {
      const run = c.r * 2.1 + 9;
      c.play('strip', 1.9, { kind: 'wave', along: c.front(half * (1 - i * 0.07), -0.2, back), size: 0.1, ...WATER, hex: i ? '#2F8F74' : WATER.hex, taper: true, seed: rng.next(), outward: 1, alpha: 0.98 }, (o, t, k) => {
        o.shift = -c.r * 0.95 + run * (k ** 1.15);
        o.size = high * share * c.ramp(k, 0, 0.16) * (1 - 0.94 * c.ramp(k, 0.72, 1));
        o.lean = 0.35 + 0.75 * c.ramp(k, 0.1, 0.8);
        o.worn = c.ramp(k, 0.84, 1) * 0.9;
        if (i) return;
        // Spray flies off the crest.
        for (let n = 0; n < (fx.low ? 2 : 6); n++) {
          const a = c.at(rng.range(-1, 1) * half * 0.9, o.shift + o.size * o.lean * 0.9);
          fx.particles.put({ x: a.x, y: c.ground(a.x, a.z) + o.size * rng.range(0.8, 1.02), z: a.z, v: [c.ahead.x * rng.range(2, 8) + rng.range(-1.5, 1.5), rng.range(1, 6), c.ahead.z * rng.range(2, 8) + rng.range(-1.5, 1.5)], gravity: 11, cell: 'dab', align: 'velocity', stretch: 0.07, size: rng.range(0.1, 0.34), life: rng.range(0.6, 1.2), hex: '#EAF6EC', to: '#6FBFB0', bright: 1.3, imp: 4 });
        }
        if (rng.next() < 0.7) {
          const a = c.at(rng.range(-1, 1) * half * 0.9, o.shift + 0.6);
          fx.cards.put({ x: a.x, y: c.ground(a.x, a.z) + rng.range(0.4, 1.4), z: a.z, v: [c.ahead.x * 5, rng.range(1, 3), c.ahead.z * 5], drag: 1.4, cell: 'puff', size: rng.range(1.6, 3), end: 1.7, life: 1, hex: '#E4F2E6', to: '#7FB8AE', appear: 0.1, imp: 4 });
        }
      }, delay);
    });
    c.fill(26, (x, z) => fx.particles.burst({ n: 8, imp: 3, x, y: c.ground(x, z) + 0.6, z, cell: 'dab', align: 'velocity', stretch: 0.1, size: [0.1, 0.26], life: [0.5, 1.1], speed: [1, 3], up: [4, 10], gravity: 14, hex: '#DDF2E6', to: '#3FA98A', bright: 1.2 }));
    c.victims(p.event, (a) => fx.cards.put({ x: a.x, y: a.y + 1.2, z: a.z, v: [0, 2.5, 0], cell: 'plume', size: 3, end: 1.3, life: 0.7, hex: '#BFE0D4', to: '#3FA98A', turn: 0, imp: 4 }));
  },

  mark(c, ground) {
    const falls = c.pool;
    c.k = 1;
    if (falls) falls.on = false;
    c.mark('water', ground, { hex: '#2A7A70', to: TIDE.shadow, hot: MOON, heat: 1 }, (o, t, k) => {
      o.level = c.y - 1.2 + 2.1 * Math.max(0, 1 - t / 1.1);
      o.heat = t < 20 ? 1 : Math.max(0.25, 1 - (t - 20) / 8);
      o.worn = Math.max(0, (k - 0.92) / 0.08);
    });
  },

  after(c, t, dt, ground) {
    const { fx, rng } = c;
    if (t > ground - 3) return;
    c.every('mist', t < 12 ? 5 : 2, dt, () => c.fill(1, (x, z) => mist(c, x, z, rng.range(1.4, 2.6), 3.4)));
    c.every('ripple', t < 6 ? 9 : 2, dt, () => c.fill(1, (x, z) => fx.ring.pulse({ x, z, r: [0.05, rng.range(0.4, 1.1)], width: [0.06, 0.02], life: 1.2, hex: MOON, alpha: 0.6, ease: 1.3, lift: 0.07 })));
    if (t < 3.4) c.rain('spray', 60 * (1 - t / 3.4), dt, { wide: c.r * 1.7, from: 3, top: 9, fall: -7, cell: 'dab', align: 'velocity', stretch: 0.06, size: 0.1, life: 1.2, hex: '#DDF2E6', to: '#6FBFB0', bright: 1.1 });
  },
};
