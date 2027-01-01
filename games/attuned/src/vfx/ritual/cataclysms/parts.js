// Pieces that several cataclysms are put together from.

/** A wall that crosses the footprint away from the caster. `each(o, k, half)` adds what flies off it. */
export function sweep(c, p, { kind, high, life = 1.2, colours, lean = 0.4, back = 0, share = 1, delay = 0, each = null, beyond = 9 }) {
  const half = c.r * 1.35;
  c.play('strip', life, { kind, along: c.front(half, -0.2, back), size: 0.1, ...colours, taper: true, seed: c.rng.next() }, (o, t, k) => {
    o.shift = -c.r * 1.1 + (c.r * 2.1 + beyond) * k;
    o.size = high * share * p.k * c.ramp(k, 0, 0.18);
    o.lean = lean * (0.5 + k);
    o.worn = c.ramp(k, 0.7, 1);
    each?.(o, k, half);
  }, delay);
}

/** Something hard that stands up out of the ground and stays. */
export function raise(c, x, z, o) {
  const { rng, fx } = c;
  const h = rng.range(o.high[0], o.high[1]);
  const wide = h * rng.range(o.wide?.[0] ?? 0.45, o.wide?.[1] ?? 0.7);
  fx.solids.growth({
    shape: o.shape, x, z, y: fx.ground(x, z) - h * 0.06, size: [wide, h, wide], dir: o.dir ?? [rng.range(-0.25, 0.25), 1, rng.range(-0.25, 0.25)],
    hex: rng.pick(o.hex), bright: o.bright ?? 1, delay: o.delay ?? 0, rise: o.rise ?? 0.09, stay: o.stay ?? 12, sink: o.sink ?? 1.4, imp: o.imp ?? 3,
  });
  return h;
}

/** A bolt from the clouds onto a place. */
export function skyBolt(c, x, z, o = {}) {
  const { fx, rng } = c;
  const y = fx.ground(x, z);
  const high = o.high ?? 90;
  fx.bolt.strike({
    ax: x + rng.range(-9, 9), ay: y + high, az: z + rng.range(-9, 9), bx: x, by: y, bz: z, width: o.width ?? 0.5, kinks: o.kinks ?? 18, forks: o.forks ?? 5, jag: o.jag ?? 0.05,
    life: o.life ?? 0.08, after: o.after ?? 0.32, hex: o.hex ?? '#FFE94A', halo: o.halo ?? '#6A5CFF', white: o.white ?? 0.6,
  });
  fx.light.flash({ x, y: y + 3, z, hex: o.glow ?? '#FFF6B8', intensity: 90, range: 26, life: 0.22 });
  fx.ring.pulse({ x, z, r: [0.4, o.reach ?? 5], width: [1.4, 0.1], style: 'shock', life: 0.4, hex: '#FFFFFF', to: o.hex ?? '#FFE94A', bright: 1.5, add: 0.5, lift: 0.1 });
  fx.particles.burst({ n: 20, imp: 3, x, y: y + 0.3, z, cell: 'spark', align: 'velocity', thin: 2, stretch: 0.14, size: [0.08, 0.18], life: [0.3, 0.8], speed: [5, 14], up: [2, 10], gravity: 12, hex: '#FFFFFF', to: o.hex ?? '#FFE94A', bright: 2, add: 0.5 });
}

/** Small lights that rise, or anything else that leaves the footprint upwards, `n` a second. */
export function rising(c, key, n, dt, hex, to, o = {}) {
  const { fx, rng } = c;
  c.every(key, n, dt, () => c.fill(1, (x, z) => fx.particles.put({
    x, y: c.ground(x, z) + 0.15, z, v: [0, rng.range(o.slow ?? 0.8, o.fast ?? 2.6), 0], cell: o.cell ?? 'dab', align: o.align, thin: o.thin, stretch: o.stretch, size: rng.range(0.6, 1.3) * (o.size ?? 0.1),
    life: rng.range(1.2, 2.6), spin: o.spin, hex, to, bright: o.bright ?? 1.6, add: o.add ?? 0.3, appear: 0.15, imp: 2,
  })));
}

/** Everything loose runs over the ground to the middle. */
export function inwards(c, key, n, dt, hex, to, o = {}) {
  const { fx, rng } = c;
  c.every(key, n, dt, () => {
    const a = rng.next() * 6.283;
    const d = c.r * rng.range(1.1, o.wide ?? 2.4);
    const x = c.x + Math.sin(a) * d;
    const z = c.z + Math.cos(a) * d;
    fx.particles.put({
      x, y: c.ground(x, z) + rng.range(0.1, 1.4), z, pull: [c.x, c.y + (o.high ?? 1.5), c.z], bow: o.bow ?? 2, cell: o.cell ?? 'spark', align: o.cell ? undefined : 'velocity', thin: o.cell ? 1 : 2,
      stretch: o.cell ? 0 : 0.04, size: rng.range(0.7, 1.3) * (o.size ?? 0.16), life: rng.range(0.7, 1.2), spin: o.cell ? 3 : 0, hex, to, bright: o.bright ?? 1.5, add: o.add ?? 0.3, imp: 3,
    });
  });
}

/** Low cloud over the footprint. */
export function bank(c, key, n, dt, hex, to, size = 2.4, o = {}) {
  const { fx, rng } = c;
  c.every(key, n, dt, () => c.fill(1, (x, z) => fx.cards.put({
    x, y: c.ground(x, z) + size * 0.25, z, v: [c.ahead.x * (o.wind ?? 0.3) + rng.range(-0.4, 0.4), o.rise ?? 0.1, c.ahead.z * (o.wind ?? 0.3) + rng.range(-0.4, 0.4)], cell: ['wisp', 'dust'], align: 'up', turn: 0, thin: 2,
    size: size * rng.range(0.7, 1.3), end: 1.6, life: rng.range(2.2, 3.6), hex, to, appear: 0.3, erode: 1, imp: 2,
  })));
}

/** A glow under the footprint while it gathers; returns it, to be ended by the strike. */
export function underglow(c, colours, more = {}) {
  return c.mark('glow', 9, { ...colours, add: 0.6, heat: 0, ...more }, (o) => { o.heat = c.k; });
}
export const stop = (...parts) => parts.forEach((part) => { if (part) part.on = false; });

/** What stays on the ground: grows in `grow` seconds, cools over `cool`, and wears off at the end. */
export function residue(c, kind, ground, colours, { grow = 0.3, cool = 10, from = 0.1 } = {}) {
  c.mark(kind, ground, { heat: 1, ragged: 1, ...colours }, (o, t, k) => {
    o.grown = Math.min(1, from + t / grow);
    o.heat = Math.max(0, 1 - t / cool);
    o.worn = Math.max(0, (k - 0.86) / 0.14);
  });
}
