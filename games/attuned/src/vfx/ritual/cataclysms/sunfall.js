// Sunfall: a second sun opens over the footprint and comes down. Borran's is a crucible that tips.
import { embers, flame, FLAME, smoke } from '../../recipes/common.js';

const GOLD = '#FFE9B8';
const MOLTEN = { hex: FLAME.body, to: FLAME.deep, hot: FLAME.core };

const height = (c) => 13 + 5 * c.size;

/** Where the crucible hangs: beside the footprint, so that it pours onto its middle. */
function crucible(c, k, fallen) {
  const size = c.r * 0.62 * c.ramp(k, 0.08, 0.5);
  const p = c.at(-size * 1.05, 0);
  const tilt = 0.12 * Math.sin(c.fx.now * 1.4) * (1 - c.ramp(k, 0.6, 0.8)) + 1.75 * c.ramp(k, 0.72, 1);
  if (size < 0.05 || fallen > 1.9) return c.props.crucible(null);
  c.props.crucible({ x: p.x, y: c.y + height(c) + 2 + 26 * c.ramp(fallen, 1.1, 1.9), z: p.z, size, tilt, yaw: c.yaw - Math.PI / 2 });
}

export default {
  mood: {
    dark: 0.1, tint: '#FFC070', tintK: 0.28, light: GOLD, power: 1.55, lightK: 0.92, dir: 'up',
    after: { dark: 0.42, tint: '#C8442A', tintK: 0.42, light: '#FF7A3A', power: 0.95, lightK: 0.7, hold: 2 },
  },
  blow: {
    flash: ['white', 4], ring: [FLAME.core, FLAME.deep], reach: 42, light: FLAME.body, dust: '#8A5A48', grass: 'burn',
    debris: { shape: 'rock', n: 60, hex: ['#4A2420', '#5A2620', '#3E1C1C', '#8A341C'], sunlit: 0.55, size: [0.25, 0.9] },
  },

  gather(c, k, dt) {
    const { fx, rng } = c;
    const borran = c.kind === 'minotaur';
    c.once('ground', () => {
      c.ground_ = c.mark('glow', 9, { hex: FLAME.body, to: FLAME.deep, hot: FLAME.core, add: 0.6, heat: 0 }, (o) => { o.heat = c.glow; });
      if (borran) return;
      c.sun = c.play('orb', 9, { kind: 'sun', x: c.x, y: c.y, z: c.z, r: 0.1, hex: '#FFB347', to: FLAME.deep, hot: '#FFF6D8', seed: 0.2 }, (o) => {
        o.r = c.sunSize;
        o.y = c.y + c.sunHigh;
      });
    });
    c.glow = k;
    c.sunSize = (0.25 + 4.6 * c.ramp(k, 0.1, 0.95)) * c.size * (1 + 0.03 * Math.sin(fx.now * 17));
    c.sunHigh = height(c) + 4 * c.ramp(k, 0.8, 0.97);
    if (borran) {
      crucible(c, k, 0);
      // Drops run over the lip before it goes.
      c.every('drip', 14 * c.ramp(k, 0.55, 0.9), dt, () => fx.particles.put({ x: c.x + rng.range(-1.2, 1.2), y: c.y + height(c) + 1, z: c.z + rng.range(-1, 1), v: [0, -4, 0], gravity: 16, floor: c.y + 0.1, cell: 'dab', align: 'velocity', stretch: 0.12, size: rng.range(0.2, 0.5), life: 1.2, hex: FLAME.core, to: FLAME.deep, bright: 1.7, imp: 3 }));
    } else if (k > 0.3) {
      // Fire runs up from the ground into it.
      c.every('feed', 50 * k, dt, () => c.fill(1, (x, z) => fx.particles.put({ x, y: c.ground(x, z) + 0.1, z, pull: [c.x, c.y + c.sunHigh, c.z], bow: 4, cell: 'spark', align: 'velocity', thin: 2, stretch: 0.03, size: rng.range(0.1, 0.2), life: rng.range(0.8, 1.3), hex: FLAME.core, to: FLAME.body, bright: 1.9, add: 0.6, imp: 3 })));
    }
    c.every('ember', 30 * k, dt, () => c.fill(1, (x, z) => embers(fx, x, c.ground(x, z) + 0.2, z, 1, 0.3, 3 + 3 * k, 2)));
    if (k > 0.35) c.every('fume', 7, dt, () => c.fill(1, (x, z) => smoke(fx, x, c.ground(x, z) + 0.5, z, 1, 1.4, 1.8, 1.6, 2, '#6A5560')));
    fx.light.glow(c.x, c.y + 5, c.z, FLAME.body, 60 * k, c.r * 3);
  },

  strike(c, p) {
    const { fx, rng } = c;
    const borran = c.kind === 'minotaur';
    if (c.sun) c.sun.on = false;
    if (c.ground_) c.ground_.on = false;
    const r = p.r * (p.again ? 0.7 : 1);
    const wide = c.form === 'rift' || c.form === 'wave';
    if (!borran && p.first) {
      c.play('orb', 0.16, { kind: 'sun', x: p.x, y: p.y, z: p.z, r: 5 * c.size, hex: '#FFB347', to: FLAME.deep, hot: '#FFF6D8' }, (o, t, k) => { o.y = p.y + c.sunHigh * (1 - k * k); });
    }
    // The column: one over a loop, several along a line.
    const columns = wide ? 5 : 1;
    const body = (x, z, size, delay) => {
      const style = borran ? 'molten' : 'fire';
      const tall = borran ? height(c) + 2 : 130;
      c.play('column', borran ? 1.9 : 1.7, { kind: style, x, y: c.ground(x, z) - 0.5, z, r: size, top: size * (borran ? 0.34 : 0.82), h: tall, ...MOLTEN, speed: borran ? -14 : -9, seed: rng.next(), add: 0 }, (o, t, k) => {
        const open = Math.min(1, t / 0.12);
        o.r = size * (0.35 + 0.65 * open) * (1 - 0.35 * k);
        o.top = o.r * (borran ? 0.34 : 0.82);
        o.worn = Math.max(0, (k - 0.45) / 0.55);
      }, delay);
      if (!borran) c.play('column', 1.1, { kind: 'fire', x, y: c.ground(x, z) - 0.5, z, r: size * 0.5, h: 150, hex: FLAME.core, to: FLAME.body, hot: '#FFFFFF', speed: -14, seed: rng.next() }, (o, t, k) => { o.worn = Math.max(0, (k - 0.3) / 0.7); }, delay);
      c.play('orb', 1.5, { kind: 'blast', x, y: c.ground(x, z) + size * 0.35, z, r: size, ...MOLTEN, seed: rng.next() }, (o, t, k) => {
        o.r = size * (0.9 + 1.1 * Math.sqrt(k));
        o.y = c.ground(x, z) + size * (0.35 + 0.5 * k);
        o.k = k;
      }, delay);
    };
    if (columns > 1) c.spots(columns, (x, z, t) => body(x, z, r * 0.42, t * 0.35));
    else body(p.x, p.z, r * 0.86, 0);

    // A crown of fire jumps outwards from the edge.
    if (!p.again) c.play('strip', 1.3, { kind: 'fire', along: 'edge', size: 2, ...MOLTEN, lean: 0.5, seed: rng.next() }, (o, t, k) => {
      o.size = r * (0.75 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.72) + 0.05);
      o.lean = 0.3 + k * 0.9;
      o.worn = Math.max(0, k * 1.3 - 0.3);
    });
    fx.particles.burst({ n: 130, imp: 4, x: p.x, y: p.y + 1, z: p.z, disc: r, cell: 'spark', align: 'velocity', thin: 2, stretch: 0.16, size: [0.1, 0.26], end: 0.3, life: [0.8, 2.2], speed: [4, 14], radial: [4, 16], up: [6, 24], gravity: 9, drag: 0.5, hex: FLAME.core, to: FLAME.deep, bright: 2, add: 0.4 });
    for (let i = 0; i < 12; i++) c.fill(1, (x, z) => c.billow(x, z, r * 0.55, '#2B2024', '#5A4A56', { rise: rng.range(3, 7), life: rng.range(2.4, 4.4), delay: 0.25 + rng.next() * 0.8 }));
    c.glow = 1;
  },

  mark(c, ground) {
    c.mark('molten', ground, { hex: FLAME.body, to: FLAME.deep, hot: FLAME.core, heat: 1, ragged: 0.8 }, (o, t, k) => {
      o.grown = Math.min(1, 0.3 + t * 6);
      o.heat = Math.max(0, 1 - t / (ground * 0.85));
      o.worn = Math.max(0, (k - 0.85) / 0.15);
    });
    c.edge(22, (x, z) => flame(c.fx, x, c.ground(x, z), z, c.rng.range(0.9, 2.2), c.rng.range(6, 11), 4, c.rng.range(0.3, 0.8)));
  },

  after(c, t, dt) {
    const { fx, rng } = c;
    if (c.kind === 'minotaur') crucible(c, 1, t);
    if (t < 10) c.rain('fallout', 26 * (1 - t / 10), dt, { wide: c.r * 2.4, from: 4, top: 16, fall: -2.2, cell: 'spark', align: 'velocity', thin: 2, size: 0.09, life: 3, hex: FLAME.core, to: FLAME.deep, bright: 1.9, add: 0.5, wind: 0.6 });
    const hot = Math.max(0, 1 - t / 24);
    c.every('ember', 16 * hot, dt, () => c.fill(1, (x, z) => embers(fx, x, c.ground(x, z) + 0.1, z, 1, 0.3, 2.6, 1)));
    if (t < 14) c.every('plume', 2.4, dt, () => c.fill(1, (x, z) => c.billow(x, z, c.r * 0.5, t < 4 ? '#4A2A26' : '#3A2C34', '#5A4A56', { rise: rng.range(3, 5), life: 4.5, wind: 0.6, end: 2.4 })));
    fx.light.glow(c.x, c.y + 1.5, c.z, FLAME.body, 46 * hot * hot, c.r * 2.4);
  },

  end(c) { c.props.crucible(null); },
};
