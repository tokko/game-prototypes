// Last Autumn: the land turns rust around the circle, and one wind takes everything hostile with it.
// The quietest of them: no flash, no shake.
const RUST = { hex: '#C8642A', to: '#7A3A1E', hot: '#E0A84A' };

const leaf = (c, x, y, z, v, life) => c.fx.particles.put({
  x, y, z, v, drag: 0.15, gravity: 0.5, cell: c.rng.next() < 0.86 ? 'leaf' : 'feather', size: c.rng.range(0.18, 0.4), life, spin: c.rng.range(-3, 3), floor: c.ground(x, z) + 0.05,
  hex: c.rng.pick(['#C8642A', '#E0A84A', '#8A3E1E', '#A8642E']), to: '#5A4038', bright: 1.1, appear: 0.1, imp: 3,
});

export default {
  mood: {
    dark: 0.34, tint: '#9A8468', tintK: 0.52, light: '#E8C48A', power: 0.8, lightK: 0.6, dir: 'back',
    after: { dark: 0.3, tint: '#8C8A8A', tintK: 0.6, light: '#CFC6BA', power: 0.72, lightK: 0.7, hold: 3 },
  },
  blow: { flash: ['white', 0], shake: null, light: '#E8C48A', grass: 'flat' },

  gather(c, k, dt) {
    const { fx, rng } = c;
    c.once('land', () => {
      // Far beyond the footprint the grass goes the colour of rust.
      const wide = { type: 'disc', x: c.x, z: c.z, r: Math.min(38, c.r * 3.4) };
      c.mark('leaves', 16, { shape: wide, ...RUST, ragged: 5, alpha: 0.62 }, (o, t, q) => {
        o.grown = Math.min(1, t / 2.2);
        o.worn = Math.max(0, (q - 0.55) / 0.45);
      });
      c.bed = c.mark('leaves', 9, { ...RUST, hot: '#F2C76A', ragged: 1.2 }, (o, t) => { o.grown = Math.min(1, t / 1.4); });
    });
    c.rain('leaves', 60 + 70 * k, dt, { wide: c.r * 2.6, from: 2, top: 13, fall: -1.5, wind: 0.5, cell: 'leaf', size: 0.3, life: 3.6, spin: 2.4, hex: ['#C8642A', '#E0A84A', '#8A3E1E'], to: '#6A4434', bright: 1.15, imp: 3 });
    // They begin to turn about the middle.
    c.every('turn', 90 * c.ramp(k, 0.4, 1), dt, () => {
      const a = rng.next() * 6.28;
      const d = c.r * Math.sqrt(rng.next());
      const x = c.x + Math.sin(a) * d;
      const z = c.z + Math.cos(a) * d;
      leaf(c, x, c.ground(x, z) + rng.range(0.2, 3.5), z, [Math.cos(a) * (2 + d * 0.7), rng.range(0.5, 2), -Math.sin(a) * (2 + d * 0.7)], 1.3);
    });
    lantern(c, 1 + k);
  },

  strike(c, p) {
    const { fx, rng } = c;
    if (c.bed) c.bed.on = false;
    const half = c.r * 1.5;
    const high = (7 + 4 * c.size) * (p.again ? 0.65 : 1);
    [[0, 1, 0], [-3, 0.8, 0.16], [-6.5, 0.55, 0.34]].forEach(([back, share, delay]) => {
      c.play('strip', 2.5, { kind: 'leaves', along: c.front(half, -0.22, back), ...RUST, taper: true, size: 0.1, seed: rng.next() }, (o, t, k) => {
        o.shift = -c.r * 1.15 + (c.r * 2.3 + 16) * k ** 1.3;
        o.size = high * share * c.ramp(k, 0, 0.22);
        o.lean = 0.25 + 0.5 * k;
        o.worn = c.ramp(k, 0.66, 1);
        for (let n = 0; n < (fx.low ? 2 : 5); n++) {
          const a = c.at(rng.range(-1, 1) * half * 0.95, o.shift + rng.range(-1, 2));
          leaf(c, a.x, c.ground(a.x, a.z) + o.size * rng.range(0.1, 1.05), a.z, [c.ahead.x * rng.range(7, 13), rng.range(-0.5, 3), c.ahead.z * rng.range(7, 13)], rng.range(0.9, 1.7));
        }
      }, delay);
    });
    // Who was hit comes apart into leaves from the feet up.
    c.victims(p.event, (a) => {
      for (let i = 0; i < 26; i++) {
        const t = i / 26;
        fx.handles.after(0.2 + t * 0.8, () => leaf(c, a.x + rng.range(-0.5, 0.5), a.y + t * a.h, a.z + rng.range(-0.5, 0.5), [c.ahead.x * rng.range(2, 7), rng.range(0.5, 3), c.ahead.z * rng.range(2, 7)], 1.8));
      }
    });
    // A pale breath over the ground instead of a shock.
    fx.ring.pulse({ x: c.x, z: c.z, r: [1, c.r * 2.4], width: [c.r * 0.7, c.r * 0.3], style: 'shock', life: 1.9, hex: '#EDE3CC', to: '#8A8078', alpha: 0.5, ease: 1.6, lift: 0.1 });
  },

  mark(c, ground) {
    c.mark('ash', ground, { hex: '#8C8580', to: '#453E3C', hot: '#B8B0A4', ragged: 1.1 }, (o, t, k) => {
      o.grown = Math.min(1, 0.1 + t / 1.1);
      o.worn = Math.max(0, (k - 0.86) / 0.14);
    });
    c.fill(c.fx.low ? 40 : 110, (x, z) => c.fx.solids.growth({ shape: 'reed', x, z, size: [1.1, c.rng.range(0.4, 1.3), 1.1], dir: [c.ahead.x * 0.4, 1, c.ahead.z * 0.4], hex: c.rng.pick(['#6A625C', '#8C8580', '#4A4440']), delay: 0.5 + c.rng.next() * 0.8, rise: 0.5, stay: ground - 3, sink: 1.5, imp: 2 }));
  },

  after(c, t, dt) {
    const { fx, rng } = c;
    if (t < 7) c.rain('last', 22 * (1 - t / 7), dt, { wide: c.r * 2, from: 3, top: 10, fall: -1.1, wind: 1.2, cell: 'leaf', size: 0.26, life: 4, spin: 2, hex: ['#8A6A54', '#C8642A', '#8C8580'], to: '#5A4A48' });
    if (t < 9) c.every('mote', 9, dt, () => c.fill(1, (x, z) => fx.particles.put({ x, y: c.ground(x, z) + 0.3, z, pull: [c.from.x + rng.range(-2, 2), c.from.y + 1.4, c.from.z + rng.range(-2, 2)], bow: 2.5, cell: 'glow', size: 0.34, end: 0.5, life: 2.6, hex: '#F2C76A', bright: 1.7, add: 0.9, erode: 0, imp: 3 })));
    if (t < 20) c.every('dust', 2, dt, () => c.fill(1, (x, z) => fx.cards.put({ x, y: c.ground(x, z) + 0.5, z, v: [c.ahead.x * 0.8, 0.1, c.ahead.z * 0.8], cell: 'wisp', align: 'up', turn: 0, thin: 2.6, size: rng.range(1.2, 2.2), end: 1.4, life: 3.4, hex: '#8C8580', to: '#5A5452', appear: 0.3, imp: 1 })));
    lantern(c, Math.max(0, 1 - t / 6));
  },
};

/** Her lantern is the brightest thing in view. */
function lantern(c, k) {
  if (k <= 0) return;
  c.fx.light.glow(c.from.x, c.from.y + 1.4, c.from.z, '#FFD48A', 34 * k, 11);
}
