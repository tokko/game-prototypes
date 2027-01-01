// Storm alone and with Stone or Void: Heaven's Verdict, Lodestone, Null Tempest.
import { inwards, raise, residue, rising, skyBolt, stop, underglow } from './parts.js';

const VOLT = { hex: '#FFE94A', to: '#6A5CFF', hot: '#FFFFFF' };
const ROCK = ['#4A4048', '#6E6258', '#2E2A36'];

/** Thin arcs that run about the footprint. */
function crackle(c, key, n, dt, hex = '#FFE94A', halo = '#6A5CFF') {
  c.every(key, n, dt, () => c.fill(1, (x, z) => {
    const a = c.rng.next() * 6.283;
    const d = c.rng.range(1, 3.5);
    c.fx.bolt.strike({ ax: x, ay: c.ground(x, z) + 0.1, az: z, bx: x + Math.sin(a) * d, by: c.ground(x, z) + c.rng.range(0.1, 1.4), bz: z + Math.cos(a) * d, width: 0.04, forks: 1, arch: 0.3, life: 0.05, after: 0.12, hex, halo });
  }));
}

export const heavens_verdict = {
  mood: { dark: 0.66, tint: '#4A5A58', tintK: 0.5, light: '#8A98A8', power: 0.6, lightK: 0.85, dir: 'up', after: { hold: 1.5 } },
  blow: { flash: ['woodcut', 2], ring: ['#FFFFFF', '#FFE94A'], reach: 38, light: '#FFF6B8', dust: '#8A8A98', grass: 'flat', debris: { shape: 'rock', n: 30, hex: ROCK, size: [0.2, 0.7] } },
  sky(c, mood, k, t) { mood.swirl = { x: c.x, z: c.z, speed: 3, eye: 0.2 * (t < 0 ? k : 1) }; },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => { c.glow = underglow(c, VOLT); });
    crackle(c, 'arc', 5 + 24 * k, dt);
    inwards(c, 'dust', 40 * k, dt, '#8A7A6A', '#4A4048', { cell: 'leaf', size: 0.2, add: 0, bright: 1, high: 5, bow: 4 });
    // Faint leaders feel their way down.
    c.every('leader', 9 * c.ramp(k, 0.5, 0.8), dt, () => c.edge(1, (x, z) => skyLeader(c, x, z)));
    c.fx.light.glow(c.x, c.y + 3, c.z, '#8A7CFF', 50 * k, c.r * 2.4);
  },
  strike(c, p) {
    const { fx, rng } = c;
    stop(c.glow);
    if (c.form === 'pillar' || c.form === 'chain') {
      for (let i = 0; i < 3; i++) skyBolt(c, p.x + rng.range(-0.4, 0.4), p.z + rng.range(-0.4, 0.4), { width: 1.5 * p.k, life: 0.14, after: 0.5, reach: 12 });
    } else {
      const n = Math.round((fx.low ? 9 : 16 + 2 * c.bites) * p.k);
      c.spots(n, (x, z, t, i) => fx.handles.after(i * (0.5 / n) + rng.range(0, 0.02), () => {
        skyBolt(c, x, z, { width: rng.range(0.4, 0.8), reach: 6 });
        if (p.first && i % 4 === 2) fx.screen.flash('woodcut', 1);
        fx.decal.look({ x, z, r: rng.range(1.6, 3), mask: 'tree', hex: '#0B0710', to: '#FFE94A', life: 9, grow: 0.08 });
      }));
    }
    fx.handles.after(0.55, () => fx.screen.shake('large'));
  },
  mark(c, ground) { residue(c, 'fulgurite', ground, { ...VOLT, to: '#1C1830' }, { grow: 0.5, cool: 12 }); },
  after(c, t, dt, ground) {
    crackle(c, 'arc', 14 * Math.max(0, 1 - t / 7), dt);
    rising(c, 'spark', 26 * Math.max(0, 1 - t / ground), dt, '#FFFFFF', '#FFE94A', { size: 0.07 });
  },
};

function skyLeader(c, x, z) {
  const y = c.ground(x, z);
  c.fx.bolt.strike({ ax: x + c.rng.range(-4, 4), ay: y + 60, az: z + c.rng.range(-4, 4), bx: x, by: y + c.rng.range(3, 14), bz: z, width: 0.06, forks: 3, life: 0.05, after: 0.18, hex: '#8A7CFF', halo: '#6A5CFF', white: 0.2 });
}

export const lodestone = {
  mood: { dark: 0.44, tint: '#5A4A7A', tintK: 0.4, light: '#C8B88A', power: 0.75, lightK: 0.6, dir: 'back', after: { hold: 5 } },
  blow: { flash: ['white', 2], ring: ['#FFF6B8', '#6E6258'], reach: 34, light: '#FFE94A', dust: '#8A7A70', debris: { shape: 'rock', n: 50, hex: ROCK, size: [0.3, 1.1] } },
  sky(c, mood, k) { mood.swirl = { x: c.x, z: c.z, speed: 1.4, eye: 0.1 * k }; },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => { c.glow = underglow(c, VOLT); });
    rising(c, 'stones', 34 * k, dt, '#8A7A6A', '#4A4048', { cell: 'shard', size: 0.3, spin: 3, add: 0, bright: 1.1, slow: 1, fast: 3.4 });
    // Field lines arch over the whole of it.
    c.every('field', 7 * k, dt, () => {
      const a = c.rng.next() * 6.283;
      const d = c.r * c.rng.range(0.5, 1.2);
      const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        pts.push(c.x + x * (1 - 2 * t), c.y + Math.sin(t * Math.PI) * d * 1.5, c.z + z * (1 - 2 * t));
      }
      c.fx.bolt.strike({ ax: pts[0], ay: pts[1], az: pts[2], bx: pts[42], by: pts[43], bz: pts[44], through: pts, width: 0.07, forks: 0, jag: 0.012, life: 0.1, after: 0.35, hex: '#FFE94A', halo: '#6A5CFF' });
    });
    crackle(c, 'arc', 10 * k, dt);
  },
  strike(c, p) {
    const { fx, rng } = c;
    stop(c.glow);
    const high = 15 * (0.5 + 0.5 * c.size) * p.k;
    const stay = p.again ? 7 : 17;
    raise(c, p.x, p.z, { shape: 'slab', high: [high, high], wide: [0.34, 0.34], hex: ['#2A2634'], bright: 1.1, dir: [0.06, 1, 0.03], rise: 0.14, stay, sink: 2, imp: 4 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      raise(c, p.x + Math.sin(a) * high * 0.2, p.z + Math.cos(a) * high * 0.2, { shape: i % 2 ? 'slab' : 'wedge', high: [high * 0.25, high * 0.6], wide: [0.35, 0.55], hex: ROCK, dir: [Math.sin(a) * 0.4, 1, Math.cos(a) * 0.4], delay: 0.03, stay, sink: 2 });
    }
    c.top = high;
    for (let i = 0; i < 5; i++) fx.handles.after(0.28 + i * 0.11, () => {
      skyBolt(c, p.x, p.z, { width: 0.7 });
      for (const victim of (p.event.victims ?? []).slice(0, 4)) {
        const a = fx.actor(victim);
        if (a) fx.bolt.strike({ ax: p.x, ay: p.y + high * rng.range(0.3, 0.8), az: p.z, bx: a.x, by: a.y + 1, bz: a.z, width: 0.14, forks: 2, life: 0.07, after: 0.2 });
      }
    });
    for (let i = 0; i < 50; i++) c.fill(1, (x, z) => fx.particles.put({ x, y: c.ground(x, z) + rng.range(1, 6), z, pull: [p.x, p.y + rng.range(1, high * 0.8), p.z], bow: 1, cell: 'shard', size: rng.range(0.2, 0.5), life: rng.range(0.2, 0.4), spin: 6, hex: '#8A7A6A', to: '#4A4048', imp: 4 }));
  },
  mark(c, ground) { residue(c, 'fulgurite', ground, { ...VOLT, to: '#2E2A36' }, { grow: 0.6, cool: 16 }); },
  after(c, t, dt, ground) {
    const { fx, rng } = c;
    const left = Math.max(0, 1 - t / (ground - 2));
    crackle(c, 'arc', 9 * left, dt);
    c.every('climb', 7 * left, dt, () => {
      const a = rng.next() * 6.283;
      const y = c.y + rng.range(0.5, c.top * 0.7);
      fx.bolt.strike({ ax: c.x + Math.sin(a) * 2, ay: y, az: c.z + Math.cos(a) * 2, bx: c.x + Math.sin(a + 1.5) * 1.6, by: y + rng.range(1, 4), bz: c.z + Math.cos(a + 1.5) * 1.6, width: 0.07, forks: 2, life: 0.06, after: 0.15 });
    });
    fx.light.glow(c.x, c.y + 5, c.z, '#8A7CFF', 50 * left, 16);
  },
};

export const null_tempest = {
  mood: { dark: 0.62, tint: '#3A3A48', tintK: 0.7, light: '#B8B8C8', power: 0.6, lightK: 0.9, dir: 'up', after: { hold: 3 } },
  blow: { flash: ['invert', 3], fixed: true, shake: 'medium', ring: ['#FFFFFF', '#3B1E5C'], reach: 30, light: '#E4DCFF', dust: '#3A3448' },
  sky(c, mood, k, t) {
    c.up ??= {};
    mood.swirl = { x: c.x, z: c.z, speed: 2.6, eye: 0.16 * (t < 0 ? k : 1) };
    mood.window = { dir: c.rig.above(c.x, c.z, 30, c.up), radius: 0.3 * k };
  },
  gather(c, k, dt) {
    c.k = k;
    c.once('ground', () => { c.glow = underglow(c, { hex: '#8A7CB8', to: '#1A1428', hot: '#FFFFFF' }); });
    crackle(c, 'arc', 16 * k, dt, '#0A0612', '#FFFFFF');
    rising(c, 'mote', 50 * k, dt, '#0A0612', '#3B1E5C', { size: 0.17, add: 0, bright: 1 });
    c.every('leader', 8 * k, dt, () => c.fill(1, (x, z) => skyLeader(c, x, z)));
  },
  strike(c, p) {
    const { fx, rng } = c;
    stop(c.glow);
    const n = Math.round(13 * p.k);
    c.spots(n, (x, z, t, i) => fx.handles.after(i * 0.045, () => {
      skyBolt(c, x, z, { hex: '#08040E', halo: '#FFFFFF', white: 0, width: rng.range(0.5, 0.9), after: 0.55, glow: '#E4DCFF', reach: 5 });
      fx.ring.pulse({ x, z, r: [0.3, 3.4], width: [0.7, 0.06], life: 0.8, hex: '#08040E', to: '#3B1E5C', alpha: 0.9, lift: 0.12 });
    }));
    c.play('orb', p.again ? 2 : 6.4, { kind: 'still', x: c.x, y: c.y, z: c.z, r: c.r, hex: '#4A4260', to: '#0E0A18', hot: '#C8BCE8', seed: rng.next(), alpha: 0.7 }, (o, t, k) => {
      o.r = c.r * 1.1 * c.ramp(t, 0, 0.4) * (1 - c.ramp(k, 0.9, 1));
      o.alpha = 0.62 * (1 - c.ramp(k, 0.75, 1));
    }, 0.3);
    fx.handles.after(2, () => fx.screen.shake('large'));
  },
  mark(c, ground) { residue(c, 'fulgurite', ground + 6, { hex: '#E4DCFF', to: '#0E0816', hot: '#FFFFFF' }, { grow: 0.5, cool: 6 }); },
  after(c, t, dt, ground) { rising(c, 'mote', 60 * Math.max(0, 1 - t / ground), dt, '#0A0612', '#3B1E5C', { size: 0.18, add: 0, bright: 1 }); },
};
