// The Turning: her coin hangs over the footprint as large as a house. It turns over, and what was
// theirs is ours.
const GOLD = '#F2C76A';
const WARM = '#FFF6DC';
const DARK = '#1A1716';

const high = (c) => 8 + 4.5 * c.size;

/** A stream of gold from one place to another, as a rope of light that thins behind its head. */
function stream(c, from, to, delay, life, hex = GOLD) {
  const { fx, rng } = c;
  const n = fx.low ? 10 : 26;
  for (let i = 0; i < n; i++) {
    fx.particles.put({
      x: from.x + rng.range(-0.4, 0.4), y: from.y + rng.range(-0.3, 0.3), z: from.z + rng.range(-0.4, 0.4), pull: [to.x + rng.range(-0.4, 0.4), to.y, to.z + rng.range(-0.4, 0.4)], bow: [0.6, 2.2],
      cell: i % 4 ? 'spark' : 'feather', align: 'velocity', thin: i % 4 ? 2.2 : 1, stretch: i % 4 ? 0.04 : 0, size: i % 4 ? rng.range(0.12, 0.26) : rng.range(0.25, 0.4), life, delay: delay + i * (0.9 / n),
      hex: WARM, to: hex, bright: 1.7, add: 0.4, erode: 0.2, imp: 4,
    });
  }
}

export default {
  mood: {
    dark: 0.44, tint: '#7A6A52', tintK: 0.4, light: GOLD, power: 0.9, lightK: 0.72, dir: 'back',
    after: { dark: 0.3, tint: '#8A7A5C', tintK: 0.34, power: 1, hold: 3 },
  },
  blow: { flash: ['woodcut', 1], fixed: true, shake: 'medium', light: GOLD, ring: [WARM, GOLD], reach: 30, dust: '#8A8078' },

  gather(c, k, dt) {
    const { fx, rng } = c;
    c.once('coin', () => {
      c.turn = Math.PI / 2;
      c.coin = c.play('orb', 30, { kind: 'coin', x: c.from.x, y: c.from.y, z: c.from.z, r: 0.2, hex: GOLD, to: DARK, hot: WARM, turn: 0 }, (o) => {
        const k2 = c.rise;
        o.x = c.from.x + (c.x - c.from.x) * k2;
        o.z = c.from.z + (c.z - c.from.z) * k2;
        o.y = c.from.y + 1.2 + (c.y + high(c) - c.from.y - 1.2) * k2 + 2.5 * Math.sin(k2 * Math.PI) + 0.25 * Math.sin(fx.now * 1.1);
        o.r = (0.25 + 4.4 * c.size * k2 * k2) * (c.shrink ?? 1);
        o.turn = c.turn;
      });
      c.ground_ = c.mark('halves', 9, { hex: GOLD, heat: 0.8, ragged: 0.6 }, (o) => {
        o.grown = c.ramp(c.k, 0.35, 0.9);
        o.alpha = 0.75;
      });
    });
    c.k = k;
    c.rise = c.ramp(k, 0.05, 0.75);
    c.turn += dt * (0.9 + 1.6 * (1 - c.rise));
    c.every('gold', 40 * k, dt, () => c.fill(1, (x, z) => {
      const side = (x - c.x) * -c.ahead.z + (z - c.z) * c.ahead.x;
      fx.particles.put(side > 0
        ? { x, y: c.ground(x, z) + 0.1, z, v: [0, rng.range(0.6, 2), 0], cell: 'dab', size: 0.09, life: 1.6, hex: WARM, to: GOLD, bright: 1.8, add: 0.5, appear: 0.2, imp: 2 }
        : { x, y: c.ground(x, z) + rng.range(3, 7), z, v: [0.3, -1.3, 0.2], cell: 'feather', size: rng.range(0.24, 0.42), life: 2.2, spin: 1.5, hex: '#2A2622', to: '#5A5048', appear: 0.15, imp: 3 });
    }));
    fx.light.glow(c.x, c.y + high(c) * 0.7, c.z, GOLD, 70 * c.rise, c.r * 3.4);
  },

  strike(c, p) {
    const { fx, rng } = c;
    if (c.ground_ && p.first) c.ground_.on = false;
    const middle = { x: c.x, y: c.y + high(c), z: c.z };
    // It goes over once, hard, and rings on.
    const before = c.turn;
    c.spin = { from: before % (Math.PI * 2), at: fx.now };
    fx.cards.put({ ...middle, cell: 'glow', size: 15 * c.size, end: 1.5, life: 0.5, hex: GOLD, bright: 1.5, add: 1, erode: 0, imp: 4 });
    c.victims(p.event, (a) => {
      stream(c, { x: a.x, y: a.y + 1, z: a.z }, middle, 0, 0.9);
      for (let i = 0; i < 9; i++) fx.particles.put({ x: a.x + rng.range(-0.9, 0.9), y: a.y + rng.range(2.5, 5), z: a.z + rng.range(-0.9, 0.9), v: [0, -1.5, 0], floor: a.y + 0.05, delay: rng.range(0.3, 1.4), cell: 'feather', size: rng.range(0.3, 0.5), life: 2.6, spin: 1.6, hex: '#0E0C0C', to: '#2A2622', appear: 0.1, imp: 3 });
    });
    for (const a of fx.s.actors) {
      if (a.side !== (c.ashen ? 'ashen' : 'party') || !a.alive) continue;
      stream(c, middle, { x: a.x, y: a.y + a.h * 0.7, z: a.z }, 0.8, 1);
      fx.handles.after(1.7, () => fx.ring.pulse({ x: a.x, z: a.z, r: [0.3, 1.5], width: [0.5, 0.05], life: 0.7, hex: WARM, to: GOLD, add: 0.6, lift: 0.1 }));
    }
  },

  mark(c, ground) {
    c.mark('halves', ground, { hex: GOLD, heat: 1, ragged: 0.6 }, (o, t, k) => {
      o.heat = 0.3 + 0.7 * Math.max(0, 1 - t / 8);
      o.worn = Math.max(0, (k - 0.85) / 0.15);
    });
    const { fx, rng } = c;
    c.fill(fx.low ? 30 : 90, (x, z) => {
      const side = (x - c.x) * -c.ahead.z + (z - c.z) * c.ahead.x;
      fx.solids.growth({ shape: 'reed', x, z, size: [1.1, rng.range(0.4, 1.1), 1.1], dir: [rng.range(-0.3, 0.3), 1, rng.range(-0.3, 0.3)], hex: side > 0 ? rng.pick(['#8FA04A', '#C8B45A']) : rng.pick(['#5A5048', '#3A3430']), delay: rng.range(0, 0.8), rise: 0.4, stay: ground - 2, sink: 1, imp: 2 });
    });
  },

  after(c, t, dt) {
    const { fx } = c;
    const k = Math.min(1, t / 0.9);
    // Three half turns, slower and slower, until it has changed sides.
    c.turn = c.spin.from + Math.PI * 3 * (1 - (1 - k) ** 3) + Math.max(0, t - 0.9) * 0.5;
    c.shrink = 1 - c.ramp(t, 3, 5);
    if (t > 3) c.rise = 1 - 0.96 * c.ramp(t, 3, 5);
    if (t > 5 && c.coin) c.coin.on = false;
    if (t < 9) c.every('feather', 12, dt, () => c.fill(1, (x, z) => fx.particles.put({ x, y: c.ground(x, z) + 6, z, v: [0.2, -1.2, 0.1], floor: c.ground(x, z) + 0.05, cell: 'feather', size: c.rng.range(0.25, 0.45), life: 4, spin: 1.4, hex: c.rng.next() < 0.5 ? '#FFF6DC' : '#1A1716', to: '#8A8078', appear: 0.1, imp: 2 })));
    fx.light.glow(c.x, c.y + high(c) * 0.7, c.z, GOLD, 80 * c.shrink, c.r * 3.4);
  },
};
