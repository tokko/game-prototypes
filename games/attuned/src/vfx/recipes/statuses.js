// How the other marks show on a body (VISUAL 7b.1): something on it and something on the ground that
// follows it. Each part is placed anew every frame, so a mark is right however it began.
import { elements } from '../../data/elements.js';
import { palette } from '../../data/palette.js';
import { coldMist, FLAME, ICE, lightning, sparks, VOLT } from './common.js';
import { pulse } from './slice_statuses.js';

const TURN = Math.PI * 2;
const STONE = elements.stone.palette;
const VOID = elements.void.palette;
const at = { x: 0, y: 0, z: 0 };
const spot = { x: 0, y: 0, z: 0 };

/** A sprite that the mark keeps for as long as it lasts; the pool may take it back, then it is made again. */
function held(fx, look) {
  let id = null;
  return {
    set(x, y, z, dx, dy, dz) {
      if (id !== null && fx.particles.move(id, x, y, z, dx, dy, dz)) return;
      id = fx.particles.put({ x, y, z, life: 600, erode: 0, imp: 4, ...look });
      if (dx !== undefined) fx.particles.move(id, x, y, z, dx, dy, dz);
    },
    end() { if (id !== null) fx.particles.kill(id); },
  };
}

/** A ring on the ground that goes where the body goes. */
function underfoot(fx, view, look) {
  const o = { x: view.x, z: view.z, ...look };
  const ring = fx.ring.hold(o);
  return {
    o,
    set(more) {
      Object.assign(o, { x: at.x, z: at.z }, more);
      ring.set(o);
    },
    end: () => ring.end(),
  };
}

const endAll = (parts) => () => { for (const part of parts) part?.end(); };

/** Point on the surface of a body: turn from its front, share of its height, metres outside its radius. */
function surface(now, a, k, out = 0) {
  const turn = a + now.yaw;
  const wide = now.r * (k > 0.75 ? 0.62 : 0.86) + out;
  spot.x = at.x + Math.sin(turn) * wide;
  spot.y = at.y + now.h * k;
  spot.z = at.z + Math.cos(turn) * wide;
  return spot;
}

const flow = (fx, e, view) => {
  const { signal, pale } = palette.mana;
  const ripple = pulse(0.5, () => fx.ring.pulse({ x: at.x, z: at.z, r: [0.25, 1.05], width: [0.07, 0.03], life: 0.7, ease: 1.5, hex: pale, to: signal, bright: 1.3, alpha: 0.9 }));
  const n = fx.low ? 2 : 4;
  const threads = Array.from({ length: n }, (_, i) => ({ phase: i / n, line: fx.ribbon.take({ style: 'thread', hex: pale, to: signal, bright: 1.7, add: 0.4, erode: 0.2 }) }));
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      ripple(dt);
      for (const { phase, line } of threads) {
        const t = (fx.now * 0.8 + phase) % 1;
        for (let i = 0; i < 12; i++) {
          const k = Math.max(0, t * 1.5 - (i / 11) * 0.5);
          const a = phase * TURN + k * 4;
          const wide = (now.r + 0.18) * (1 - 0.35 * k);
          line?.set(i, at.x + Math.sin(a) * wide, at.y + Math.min(1.15, k) * now.h, at.z + Math.cos(a) * wide, 0.05 * Math.sin(Math.PI * Math.min(1, t)));
        }
      }
    },
    end() { for (const t of threads) t.line?.release(0.15); },
  };
};

// ---- Stone ---------------------------------------------------------------------------------------

// Cracks across the front and the back: corners as turn and share of the height.
const CRACKS = [
  [[-0.7, 0.8], [-0.25, 0.7], [-0.35, 0.58], [0.2, 0.5], [0.1, 0.38]],
  [[0.8, 0.72], [0.4, 0.66], [0.2, 0.5]],
  [[2.4, 0.8], [2.9, 0.68], [2.7, 0.55], [3.3, 0.44], [3.1, 0.34]],
  [[-2.2, 0.74], [-2.6, 0.62], [-3, 0.55]],
];

const cracked = (fx, e, view) => {
  const pieces = CRACKS.flatMap((corners) => corners.slice(1).map((to, i) => ({ from: corners[i], to, body: held(fx, { cell: 'needle', align: 'velocity', size: 0.44 * (view.h / 1.9), thin: 0.8, hex: '#FFE0A0', bright: 1.5 }) })));
  const chips = Array.from({ length: fx.low ? 3 : 7 }, (_, i) => ({ a: (i / 7) * TURN + fx.rng.next(), d: fx.rng.range(0.15, 0.5), s: fx.rng.range(0.1, 0.22), body: fx.solids.hold({ shape: 'rock', hex: i % 2 ? STONE.body : STONE.accent, bright: 1.1 }) }));
  const dust = pulse(0.14, (now) => {
    const s = surface(now, fx.rng.next() * TURN, fx.rng.range(0.4, 0.8));
    fx.particles.put({ x: s.x, y: s.y, z: s.z, v: [0, -0.2, 0], gravity: 6, cell: ['dab', 'shard'], size: fx.rng.range(0.05, 0.11), life: 0.5, floor: at.y + 0.04, hex: STONE.accent, to: STONE.body, bright: 1.2, imp: 2 });
  });
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      for (const p of pieces) {
        const { x, y, z } = surface(now, ...p.from, 0.06);
        const s = surface(now, ...p.to, 0.06);
        p.body.set((x + s.x) / 2, (y + s.y) / 2, (z + s.z) / 2, s.x - x, s.y - y, s.z - z);
      }
      for (const c of chips) {
        const d = now.r + c.d;
        const x = at.x + Math.sin(c.a) * d;
        const z = at.z + Math.cos(c.a) * d;
        c.body?.set(x, fx.ground(x, z) + c.s * 0.3, z, [Math.sin(c.a), 1, 0.2], c.s, c.a * 3);
      }
      dust(dt, now);
    },
    end: endAll([...pieces.map((p) => p.body), ...chips.map((c) => c.body)]),
  };
};

const slagged = (fx, e, view) => {
  const n = fx.low ? 6 : 12;
  const crust = Array.from({ length: n }, (_, i) => ({ a: i * 2.4, k: 0.14 + 0.72 * ((i * 0.37) % 1), s: fx.rng.range(0.26, 0.44) * (view.h / 1.9), body: fx.solids.hold({ shape: 'rock', hex: i % 3 ? '#3A2420' : '#5A2418', bright: 1.1 }) }));
  const seams = Array.from({ length: fx.low ? 4 : 8 }, (_, i) => ({ a: i * 2.4 + 0.5, k: 0.2 + 0.62 * ((i * 0.41) % 1), body: held(fx, { cell: 'dab', size: 0.24, hex: '#FF8A2E', bright: 1.9, add: 0.4 }) }));
  const pool = underfoot(fx, view, { r: 0.01, width: 1.7, style: 'pool', hex: FLAME.deep, to: FLAME.deep, alpha: 0.6, add: 0.7, lift: 0.05 });
  const drip = pulse(0.12, (now) => {
    const s = surface(now, fx.rng.next() * TURN, fx.rng.range(0.3, 0.8), 0.05);
    fx.particles.put({ x: s.x, y: s.y, z: s.z, v: [0, -0.2, 0], gravity: 5, align: 'velocity', cell: 'drop', size: fx.rng.range(0.13, 0.24), life: 0.75, floor: at.y + 0.05, hex: '#FFC46A', to: '#8A1F12', bright: 1.9, erode: 0.2, imp: 3 });
  });
  const steam = pulse(0.4, (now) => fx.cards.burst({ n: 1, imp: 1, x: at.x, y: at.y + now.h * 0.9, z: at.z, spread: 0.25, cell: 'puff', size: 0.45, end: 2, life: 0.9, up: [0.7, 1.3], hex: '#4A3438', to: '#6A5A5E', appear: 0.2 }));
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      const heat = 0.5 + 0.2 * Math.sin(fx.now * 5);
      pool.set({ alpha: heat });
      for (const c of crust) {
        const s = surface(now, c.a, c.k, -0.04);
        c.body?.set(s.x, s.y, s.z, [Math.sin(c.a + now.yaw), 0.5, Math.cos(c.a + now.yaw)], [c.s, c.s * 0.6, c.s], c.a);
      }
      for (const c of seams) {
        const s = surface(now, c.a, c.k, 0.06);
        c.body.set(s.x, s.y, s.z);
      }
      drip(dt, now);
      steam(dt, now);
    },
    end: endAll([pool, ...crust.map((c) => c.body), ...seams.map((c) => c.body)]),
  };
};

const mired = (fx, e, view) => {
  const collar = underfoot(fx, view, { r: view.r + 0.22, width: 0.4, hex: '#5E4631', to: '#33251A', bright: 1.1, lift: 0.1 });
  const lumps = Array.from({ length: fx.low ? 4 : 8 }, (_, i) => ({ a: (i / 8) * TURN, s: fx.rng.range(0.3, 0.5), body: fx.solids.hold({ shape: 'rock', hex: i % 2 ? '#4C3826' : '#5E4631', bright: 1.15 }) }));
  const suck = pulse(0.5, () => {
    fx.ring.pulse({ x: at.x, z: at.z, r: [0.4, 1.2], width: [0.12, 0.05], life: 0.8, ease: 1.2, hex: '#A58C6C', to: '#5A4330', alpha: 0.8 });
    fx.particles.burst({ n: 4, imp: 2, x: at.x, y: at.y + 0.2, z: at.z, disc: view.r + 0.2, up: [1.5, 3], gravity: 10, cell: 'drop', align: 'velocity', size: [0.1, 0.2], life: [0.35, 0.6], floor: at.y + 0.05, hex: '#7A5E42', to: '#33251A' });
  });
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      collar.set();
      for (const c of lumps) {
        const swell = 1 + 0.12 * Math.sin(fx.now * 3 + c.a * 2);
        c.body?.set(at.x + Math.sin(c.a) * now.r * 0.95, at.y + 0.1, at.z + Math.cos(c.a) * now.r * 0.95, [Math.sin(c.a) * 0.5, 1, Math.cos(c.a) * 0.5], [c.s, c.s * swell, c.s], c.a);
      }
      suck(dt);
    },
    end: endAll([collar, ...lumps.map((c) => c.body)]),
  };
};

const rooted = (fx, e, view) => {
  const n = fx.low ? 5 : 10;
  const roots = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TURN, h: fx.rng.range(0.7, 1.15), lean: i % 2 ? 0.9 : -0.9, body: fx.solids.hold({ shape: 'reed', hex: i % 3 ? '#8A7448' : '#B8A070', bright: 1.1 }) }));
  const band = underfoot(fx, view, { r: view.r + 0.25, width: 0.1, hex: '#B8A070', to: '#5A4A2E', lift: 0.08, toothEvery: 0.3, tooth: 0.16 });
  let grown = 0;
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      grown = Math.min(1, grown + dt / 0.15);
      band.set();
      for (const c of roots) {
        const s = Math.sin(c.a);
        const k = Math.cos(c.a);
        const tall = c.h * grown * (now.h / 1.9);
        c.body?.set(at.x + s * (now.r + 0.2), at.y - 0.05, at.z + k * (now.r + 0.2), [-s * 0.35 + k * c.lean * 0.6, 1, -k * 0.35 - s * c.lean * 0.6], [2.6, tall, 2.6], c.a);
      }
    },
    end: endAll([band, ...roots.map((c) => c.body)]),
  };
};

// ---- Void, Storm, Frost --------------------------------------------------------------------------

const hollow = (fx, e, view) => {
  const shade = underfoot(fx, view, { r: 0.01, width: 2.1, style: 'pool', hex: VOID.shadow, to: VOID.shadow, alpha: 0.9, lift: 0.045 });
  const size = 0.5 * (view.h / 1.9);
  const disc = held(fx, { cell: 'dab', size, turn: 0, hex: '#05020A', bright: 1 });
  const rim = held(fx, { cell: 'ring', size: size * 1.25, turn: 0, hex: '#F0B8FF', bright: 1.9 });
  const leak = pulse(0.05, (now) => fx.particles.put({ x: spot.x + fx.rng.range(-0.08, 0.08), y: spot.y, z: spot.z + fx.rng.range(-0.08, 0.08), v: [fx.rng.range(-0.25, 0.25), fx.rng.range(1.1, 2), fx.rng.range(-0.25, 0.25)], align: 'velocity', cell: 'spark', thin: 1, size: fx.rng.range(0.2, 0.36), end: 0.2, life: fx.rng.range(0.5, 0.9), hex: fx.rng.next() < 0.5 ? palette.mana.signal : VOID.body, to: VOID.deep, bright: 1.8, imp: now.side === 'party' ? 3 : 2 }));
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      // Its shadow leans the wrong way: towards the light.
      shade.o.x = at.x - 0.35;
      shade.set();
      if (!fx.socket(now.id, 'Cast_Chest', spot)) return;
      // The hole is seen from every side: it always stands between the chest and the eye.
      const eye = fx.render.camera.position;
      const d = Math.hypot(eye.x - spot.x, eye.y - spot.y, eye.z - spot.z) || 1;
      const out = (now.r + 0.12) / d;
      const x = spot.x + (eye.x - spot.x) * out;
      const y = spot.y + (eye.y - spot.y) * out;
      const z = spot.z + (eye.z - spot.z) * out;
      disc.set(x, y, z);
      rim.set(x, y, z);
      leak(dt, now);
    },
    end: endAll([shade, disc, rim]),
  };
};

const silenced = (fx, e, view) => {
  // A circle with its lower right torn open, over the mouth.
  const arcs = Array.from({ length: 9 }, (_, i) => ({ a: 0.5 + (i / 9) * 5.1, body: held(fx, { cell: 'needle', align: 'velocity', size: 0.15, thin: 1.4, hex: '#B8A8C8', bright: 1.3 }) }));
  const slash = held(fx, { cell: 'needle', align: 'velocity', size: 0.62, thin: 0.6, hex: VOID.body, bright: 1.5 });
  const dark = held(fx, { cell: 'glow', size: 0.85, hex: VOID.shadow, bright: 1 });
  const fizz = pulse(0.5, (now) => {
    if (fx.socket(now.id, fx.rng.next() < 0.5 ? 'Cast_L' : 'Cast_R', spot)) fx.cards.burst({ n: 1, imp: 1, x: spot.x, y: spot.y, z: spot.z, cell: 'wisp', size: 0.3, end: 1.8, life: 0.5, up: 0.7, hex: '#3A2A4A', to: '#5A4A6A' });
  });
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at) || !fx.socket(now.id, 'Head', spot)) return;
      const eye = fx.render.camera.position;
      const dx = eye.x - spot.x;
      const dz = eye.z - spot.z;
      const d = Math.hypot(dx, dz) || 1;
      const x = spot.x + (dx / d) * 0.35;
      const z = spot.z + (dz / d) * 0.35;
      const y = spot.y + 0.05;
      const sx = dz / d;
      const sz = -dx / d;
      dark.set(x - dx / d * 0.1, y, z - dz / d * 0.1);
      for (const c of arcs) {
        const u = Math.sin(c.a) * 0.27;
        c.body.set(x + sx * u, y + Math.cos(c.a) * 0.27, z + sz * u, sx * Math.cos(c.a), -Math.sin(c.a), sz * Math.cos(c.a));
      }
      slash.set(x, y, z, sx, 0.9, sz);
      fizz(dt, now);
    },
    end: endAll([dark, slash, ...arcs.map((c) => c.body)]),
  };
};

const magnetised = (fx, e, view) => {
  const n = fx.low ? 3 : 6;
  const loops = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TURN, line: fx.ribbon.take({ style: 'thread', hex: '#FFF7B0', to: VOLT.body, bright: 1.6, add: 0.3, erode: 0 }) }));
  const chips = Array.from({ length: fx.low ? 4 : 10 }, (_, i) => ({ a: i * 2.4, k: (i * 0.37) % 1, s: fx.rng.range(0.12, 0.26), body: fx.solids.hold({ shape: 'rock', hex: i % 3 ? STONE.body : STONE.core, bright: 1.15 }) }));
  const dust = underfoot(fx, view, { r: [1.5, 1.5], width: 0.5, hex: STONE.core, to: '#4A4038', dash: 0.06, gap: 0.3, alpha: 0.8 });
  const crackle = pulse(0.16, (now) => {
    const a = fx.rng.next() * TURN;
    lightning(fx, at.x, at.y + now.h * 0.95, at.z, at.x + Math.sin(a) * 1.1, at.y + now.h * 0.5, at.z + Math.cos(a) * 1.1, { width: 0.022, kinks: 5, forks: 1, life: 0.05, after: 0.1 });
    sparks(fx, at.x + Math.sin(a) * 1.1, at.y + now.h * 0.5, at.z + Math.cos(a) * 1.1, 2, 3, 2);
  });
  let age = 0;
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      age += dt;
      const open = Math.min(1, age / 0.12);
      for (const { a, line } of loops) {
        const turn = a + fx.now * 0.5;
        // From the head over and round to the feet, like the lines of a bar magnet.
        for (let i = 0; i < 20; i++) {
          const t = (i / 19) * Math.PI;
          const wide = Math.sin(t) * 1.75 * open;
          line?.set(i, at.x + Math.sin(turn) * wide, at.y + now.h * (0.5 + 0.62 * Math.cos(t)) + 0.35 * Math.sin(t) * Math.cos(t), at.z + Math.cos(turn) * wide, 0.032 + 0.02 * Math.sin(t * 3 - fx.now * 9));
        }
      }
      for (const c of chips) {
        const a = c.a + fx.now * (2.2 + c.k);
        const wide = 0.9 + 0.5 * c.k;
        c.body?.set(at.x + Math.sin(a) * wide, at.y + now.h * (0.2 + 0.75 * c.k) + 0.1 * Math.sin(fx.now * 4 + c.a), at.z + Math.cos(a) * wide, [Math.sin(a), 1, Math.cos(a)], c.s, fx.now * 4 + c.a);
      }
      dust.set();
      crackle(dt, now);
    },
    end() {
      for (const { line } of loops) line?.release(0.08);
      for (const c of chips) c.body?.end();
      dust.end();
      sparks(fx, at.x, at.y + view.h * 0.6, at.z, 14, 7, 3);
    },
  };
};

const stasis = (fx, e, view) => {
  const wide = Math.max(1.35, view.r + 0.75);
  const shell = fx.shell.take();
  const veil = fx.shell.take();
  const body = { h: view.h * 1.3, r: wide, fill: 1, still: true };
  const ring = underfoot(fx, view, { r: wide + 0.3, width: 0.07, hex: '#FFFFFF', bright: 1.4 });
  const ticks = underfoot(fx, view, { r: wide + 0.3, width: 0.34, hex: '#E9DCFF', to: '#E9DCFF', bright: 1.3, dash: 0.09, gap: ((wide + 0.3) * TURN) / 12 - 0.09 });
  const motes = Array.from({ length: fx.low ? 6 : 16 }, (_, i) => ({ a: i * 2.4, k: (i * 0.29) % 1, d: 0.6 + 0.35 * ((i * 0.53) % 1), body: held(fx, { cell: i % 2 ? 'flake' : 'shard', size: fx.rng.range(0.06, 0.14), hex: '#FFFFFF', bright: 1.2 }) }));
  let age = 0;
  return {
    update(now, dt, status) {
      if (!fx.feet(now.id, at)) return;
      age += dt;
      const left = Math.max(0, Math.min(1, (status.until - fx.now) / Math.max(0.1, status.until - status.t0)));
      const close = 1 + 0.7 * Math.max(0, 1 - age / 0.1);
      const place = { x: at.x, y: at.y - 0.12 * now.h, z: at.z, ...body, r: wide * close, flash: Math.max(0, 1 - age / 0.06) };
      veil?.set({ ...place, pattern: 'sphere', hex: '#4A4470', strength: 0.5, alpha: 0.85 });
      shell?.set({ ...place, pattern: 'ice', hex: '#8A86B8', line: '#FFFFFF', strength: 0.3 });
      // The white line is the time that is left.
      ring.set({ from: 0, arc: left * TURN });
      ticks.set({ from: 0, arc: Math.ceil(left * 12) * (TURN / 12) });
      for (const m of motes) m.body.set(at.x + Math.sin(m.a) * wide * m.d, at.y + now.h * (0.1 + m.k), at.z + Math.cos(m.a) * wide * m.d);
    },
    end() {
      endAll([shell, veil, ring, ticks, ...motes.map((m) => m.body)])();
      if (age < 0.2) return;
      // All that was held back strikes at once.
      const y = at.y + view.h * 0.55;
      fx.screen.shake('medium');
      fx.cards.put({ x: at.x, y, z: at.z, cell: 'glow', size: 4.5, end: 0.4, life: 0.14, hex: '#FFFFFF', bright: 1.7, add: 1, erode: 0, imp: 4 });
      fx.ring.pulse({ x: at.x, z: at.z, r: [wide, 3.4], width: [0.8, 0.06], style: 'shock', life: 0.3, hex: '#FFFFFF', to: VOID.body, bright: 1.6 });
      fx.solids.chunks({ shape: 'splinter', n: 16, imp: 3, x: at.x, y, z: at.z, spread: wide * 0.8, speed: [3, 7], up: [1, 3], size: [0.14, 0.34], hex: ['#B8B0E0', ICE.core, '#6A5A9A'], life: [0.7, 1.3] });
      coldMist(fx, at.x, at.z, 1.6, 1);
    },
  };
};

// ---- States without an element -------------------------------------------------------------------

const blinded = (fx, e, view) => {
  const puff = pulse(0.1, (now) => {
    if (!fx.socket(now.id, 'Head', spot)) return;
    const a = fx.rng.next() * TURN;
    fx.cards.put({ x: spot.x + Math.sin(a) * 0.28, y: spot.y + fx.rng.range(-0.1, 0.15), z: spot.z + Math.cos(a) * 0.28, v: [Math.cos(a) * 0.7, 0.25, -Math.sin(a) * 0.7], drag: 1, cell: ['puff', 'wisp'], size: fx.rng.range(0.4, 0.62) * (view.h / 1.9), end: 1.4, life: fx.rng.range(0.5, 0.8), hex: '#FFFFFF', to: '#CFC8D4', bright: 1.1, appear: 0.15, erode: 1, imp: 2 });
  });
  return {
    update(now, dt) {
      if (fx.feet(now.id, at)) puff(dt, now);
    },
  };
};

const exposed = (fx, e, view) => {
  const marks = [0, 1, 2].map((i) => ({ a: (i / 3) * TURN, body: held(fx, { cell: 'needle', align: 'velocity', size: 0.5, thin: 1.3, hex: '#FFF0CC', bright: 1.6 }) }));
  return {
    update(now) {
      if (!fx.feet(now.id, at)) return;
      const eye = fx.render.camera.position;
      const d = Math.hypot(eye.x - at.x, eye.z - at.z) || 1;
      const sx = (eye.z - at.z) / d;
      const sz = -(eye.x - at.x) / d;
      const wide = now.r + 0.45 + 0.1 * Math.sin(fx.now * 20);
      // Three strokes point at the opening.
      for (const m of marks) {
        const u = Math.sin(m.a);
        const v = Math.cos(m.a);
        m.body.set(at.x + sx * u * wide, at.y + now.h * 0.58 + v * wide, at.z + sz * u * wide, -sx * u, -v, -sz * u);
      }
    },
    end: endAll(marks.map((m) => m.body)),
  };
};

const taunted = (fx, e, view) => {
  const ring = underfoot(fx, view, { r: view.r + 0.3, width: 0.1, hex: '#E0703A', bright: 1.3, toothEvery: 0.42, tooth: 0.2, spin: 0.15 });
  const horns = [-1, 1].map((side) => ({ side, line: fx.ribbon.take({ style: 'streak', hex: '#FFC48A', to: '#E0703A', bright: 1.7, erode: 0 }) }));
  const spark = pulse(0.14, () => fx.particles.put({ x: spot.x + fx.rng.range(-0.2, 0.2), y: spot.y + 0.6, z: spot.z, v: [0, 0.9, 0], cell: 'spark', align: 'velocity', size: 0.12, thin: 1.6, life: 0.5, hex: '#FFD0A0', to: FLAME.deep, bright: 1.9, imp: 2 }));
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at) || !fx.socket(now.id, 'Head', spot)) return;
      ring.set();
      const eye = fx.render.camera.position;
      const d = Math.hypot(eye.x - at.x, eye.z - at.z) || 1;
      const sx = (eye.z - at.z) / d;
      const sz = -(eye.x - at.x) / d;
      const bob = 0.05 * Math.sin(fx.now * 7);
      // A pair of horns over the head: the one they belong to has its attention.
      for (const { side, line } of horns) {
        for (let i = 0; i < 9; i++) {
          const t = i / 8;
          const u = side * (0.05 + 0.27 * Math.sin(t * 2.1));
          line?.set(i, spot.x + sx * u, spot.y + 0.48 + 0.34 * t * t + bob, spot.z + sz * u, 0.06 * (1 - t * 0.85));
        }
      }
      spark(dt);
    },
    end() {
      ring.end();
      for (const h of horns) h.line?.release(0.12);
    },
  };
};

const hasted = (fx) => {
  const wind = pulse(0.05, (now) => {
    const vx = now.x - now.px;
    const vz = now.z - now.pz;
    const speed = Math.hypot(vx, vz);
    const dx = speed > 0.01 ? vx / speed : Math.sin(now.yaw);
    const dz = speed > 0.01 ? vz / speed : Math.cos(now.yaw);
    fx.particles.put({ x: at.x + fx.rng.range(-0.5, 0.5) + dx * 0.4, y: at.y + fx.rng.range(0.1, now.h * 0.8), z: at.z + fx.rng.range(-0.5, 0.5) + dz * 0.4, v: [-dx * 4, 0.1, -dz * 4], align: 'velocity', cell: 'spark', size: fx.rng.range(0.35, 0.7), thin: 0.5, life: 0.22, hex: '#FFFFFF', to: '#CFEAFF', bright: 1.5, imp: 2 });
  });
  const steps = pulse(0.22, () => fx.ring.pulse({ x: at.x, z: at.z, r: [0.2, 0.8], width: [0.06, 0.02], life: 0.3, hex: '#FFFFFF', to: '#CFEAFF', alpha: 0.8 }));
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      wind(dt, now);
      steps(dt);
    },
  };
};

const knockdown = (fx) => {
  let fallen = false;
  return {
    update(now) {
      if (fallen || !fx.feet(now.id, at)) return;
      fallen = true;
      fx.cards.burst({ n: 6, imp: 2, x: at.x, y: at.y + 0.25, z: at.z, disc: 0.5, radial: [1.5, 3], drag: 3, cell: ['dust', 'puff'], size: [0.5, 0.9], end: 1.6, life: [0.4, 0.8], hex: '#CDB894', to: '#8A7A66', erode: 1 });
    },
  };
};

// What holds a body in Constrict is the naga herself: her spell draws the water, not the mark.
const drawnBySpell = () => null;

export function register(vfx) {
  const marks = {
    flow, cracked, slagged, mired, rooted, hollow, silenced, magnetised, stasis, blinded, exposed, taunted, hasted,
    knockdown, bound: drawnBySpell, holding: drawnBySpell,
  };
  // A companion's own file may have drawn the mark of its spell already.
  for (const [id, travel] of Object.entries(marks)) if (!vfx.has(`status:${id}`)) vfx.register(`status:${id}`, { travel });
}
