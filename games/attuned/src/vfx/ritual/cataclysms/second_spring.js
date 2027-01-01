// Second Spring: the clouds break, a shaft of warm light comes down, and the ground flowers under it.
const WARM = '#FFF6DC';
const GOLD = '#F2C76A';
const PETALS = ['#FFF6DC', '#FFB43A', '#FFD9C0', '#FFFFFF'];

function flower(c, x, z, delay, stay) {
  const { fx, rng } = c;
  const h = rng.range(0.4, 1.35);
  const y = c.ground(x, z);
  const lean = [rng.range(-0.25, 0.25), 1, rng.range(-0.25, 0.25)];
  fx.solids.growth({ shape: 'reed', x, z, size: [1.1, h, 1.1], dir: lean, hex: rng.pick(['#8FA04A', '#B8B45A', '#6E8A3A']), bright: 1.1, delay, rise: 0.45, stay, sink: 0.8, imp: 3 });
  if (rng.next() > 0.62) return;
  fx.cards.put({ x: x + lean[0] * h, y: y + h, z: z + lean[2] * h, cell: 'dab', size: rng.range(0.2, 0.42), life: stay, delay: delay + 0.35, hex: rng.pick(PETALS), to: '#FFD08A', bright: 1.25, appear: 0.03, erode: 0.4, imp: 2 });
}

const drift = (c, x, y, z, v, life) => c.fx.particles.put({
  x, y, z, v, cell: c.rng.next() < 0.35 ? 'feather' : 'dab', size: c.rng.range(0.1, 0.24), life, spin: c.rng.range(-2, 2), hex: c.rng.pick(PETALS), to: '#F2C76A', bright: 1.3, appear: 0.12, imp: 3,
});

export default {
  mood: {
    dark: 0.16, tint: '#F2D9A0', tintK: 0.3, light: WARM, power: 1.05, lightK: 0.75, dir: 'up',
    after: { dark: 0, tintK: 0.22, power: 1.25, hold: 9 },
  },
  blow: { flash: ['white', 1], fixed: true, shake: 'small', light: WARM, ring: [WARM, GOLD], reach: 26, dust: null, ringLife: 1.3 },

  sky(c, mood, k) {
    c.up ??= {};
    mood.bodies = [{ dir: c.rig.above(c.x, c.z, 33, c.up), radius: 0.2, hex: '#FFF0C8', k: 0.8 * c.ramp(k, 0.1, 0.7), corona: { hex: '#E8B45A', width: 1.3 } }];
  },

  gather(c, k, dt) {
    const { fx, rng } = c;
    c.once('shaft', () => {
      const pour = (right, on, size, delay) => {
        const p = c.at(right, on);
        c.play('column', 40, { kind: 'shaft', x: p.x, y: c.ground(p.x, p.z) - 0.2, z: p.z, r: size, top: size * 0.8, h: 95, hex: '#FFD98A', hot: WARM, add: 0.9, speed: -1, alpha: 0, seed: rng.next() }, (o, t) => { o.alpha = 0.38 * c.shine * c.ramp(t, 0, 1); }, delay);
      };
      pour(0, 0, c.r * 1.02, 0.3);
      pour(0, 0, c.r * 0.55, 0.5);
      for (let i = 0; i < 5; i++) pour(Math.sin(i * 1.9) * c.r * 0.7, Math.cos(i * 1.9) * c.r * 0.7, c.r * rng.range(0.1, 0.2), 0.6 + i * 0.12);
      c.ground_ = c.mark('glow', 9, { hex: GOLD, to: '#B4762A', hot: WARM, add: 0.7, heat: 0 }, (o) => { o.heat = c.k * 0.8; });
    });
    c.k = k;
    c.shine = 0.75 * c.ramp(k, 0.1, 0.9);
    c.every('mote', 50 * k, dt, () => c.fill(1, (x, z) => fx.particles.put({ x, y: c.ground(x, z) + rng.range(0, 9), z, v: [0, rng.range(0.2, 0.8), 0], cell: 'dab', size: rng.range(0.04, 0.1), life: 2, hex: WARM, to: GOLD, bright: 1.9, add: 0.6, appear: 0.3, imp: 2 })));
    c.every('shoot', 24 * c.ramp(k, 0.4, 0.8), dt, () => c.fill(1, (x, z) => fx.solids.growth({ shape: 'reed', x, z, size: [0.8, rng.range(0.15, 0.4), 0.8], hex: '#B8C46A', bright: 1.2, rise: 0.4, stay: 3, sink: 0.5, imp: 2 })));
    fx.light.glow(c.x, c.y + 4, c.z, WARM, 50 * k, c.r * 2.6);
  },

  strike(c, p) {
    const { fx, rng } = c;
    if (c.ground_) c.ground_.on = false;
    c.shine = 1;
    const stay = p.again ? 9 : 26;
    // Bloom runs outwards from the middle.
    c.fill((fx.low ? 70 : 210) * (p.again ? 0.35 : 1), (x, z) => flower(c, x, z, Math.hypot(x - c.x, z - c.z) / c.r * 0.55 + rng.next() * 0.2, stay));
    for (let i = 0; i < 3; i++) fx.ring.pulse({ x: c.x, z: c.z, r: [0.4, c.r * (1.1 + i * 0.35)], width: [0.9, 0.1], life: 1 + i * 0.25, delay: i * 0.16, hex: WARM, to: GOLD, bright: 1.4, add: 0.6, lift: 0.14 });
    // White feathers rise in a turning column.
    for (let i = 0; i < (fx.low ? 60 : 170); i++) {
      const a = i * 0.42;
      const d = c.r * rng.range(0.15, 0.85);
      const x = c.x + Math.sin(a) * d;
      const z = c.z + Math.cos(a) * d;
      fx.particles.put({ x, y: c.ground(x, z) + 0.3, z, v: [Math.cos(a) * 3.2 - Math.sin(a) * 0.8, rng.range(3, 8.5), -Math.sin(a) * 3.2 - Math.cos(a) * 0.8], drag: 0.35, delay: rng.range(0, 0.9), cell: 'feather', size: rng.range(0.28, 0.62), life: rng.range(1.8, 3.4), spin: rng.range(-2, 2), hex: '#FFFFFF', to: '#FFE2A8', bright: 1.25, appear: 0.06, imp: 4 });
    }
    for (const a of fx.s.actors) {
      if (a.side !== 'party' || Math.hypot(a.x - c.x, a.z - c.z) > c.r * 1.2) continue;
      fx.ring.pulse({ x: a.x, z: a.z, r: [0.5, 1.6], width: [0.4, 0.05], life: 0.8, hex: WARM, to: GOLD, add: 0.6 });
    }
  },

  mark(c, ground) {
    c.mark('bloom', ground, { hex: '#7C8A34', to: '#3E5A24', hot: '#F2A8A0', ragged: 1.2 }, (o, t, k) => {
      o.grown = Math.min(1, 0.05 + t / 0.75);
      o.worn = Math.max(0, (k - 0.85) / 0.15);
    });
  },

  after(c, t, dt, ground) {
    const { fx, rng } = c;
    c.shine = 1 - c.ramp(t, 2, 12);
    const left = Math.max(0, 1 - t / (ground - 4));
    c.every('petal', 34 * left, dt, () => c.fill(1, (x, z) => drift(c, x, c.ground(x, z) + rng.range(0.4, 6), z, [rng.range(-0.6, 0.6), rng.range(-0.5, 0.4), rng.range(-0.6, 0.6)], rng.range(2, 3.6))));
    c.every('mote', 14 * left, dt, () => c.fill(1, (x, z) => fx.particles.put({ x, y: c.ground(x, z) + 0.2, z, v: [0, rng.range(0.3, 0.9), 0], cell: 'dab', size: 0.07, life: 2.4, hex: WARM, to: GOLD, bright: 1.8, add: 0.6, appear: 0.3, imp: 2 })));
    fx.light.glow(c.x, c.y + 4, c.z, WARM, 46 * c.shine, c.r * 2.6);
  },
};
