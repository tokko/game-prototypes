// Fire (VISUAL 4.2, 7.2): teardrops, tongues and feathers that climb and curl.
import { embers, FLAME, flame, flamePop, lightPool, muzzle, scorch, smoke } from './common.js';
import { lane } from './slice_zones.js';

const TURN = Math.PI * 2;
const PALE = '#FFE9B0';
const at = { x: 0, y: 0, z: 0 };

function handFire(fx, e, size) {
  let next = 0;
  fx.handles.add({
    name: e.spell, owner: e.actor, until: e.releaseAt,
    update(dt, age) {
      if (fx.now < next || !fx.socket(e.actor, 'Cast_R', at)) return;
      next = fx.now + 0.03;
      fx.particles.put({ x: at.x, y: at.y, z: at.z, cell: ['tongue', 'curl'], pivot: 0.8, turn: fx.rng.range(-0.6, 0.6), size: size * (0.5 + age * 3), life: 0.16, hex: '#ffffff', to: FLAME.deep, bright: 1.5, imp: 3 });
    },
  });
}

const trio = {
  tell(fx, e) { handFire(fx, e, 0.5); },
  travel(fx, e, view) {
    const flameTail = fx.ribbon.take({ style: 'flame', hex: FLAME.body, to: FLAME.deep, width: 0.36, life: 0.17, bright: 1.5, gap: 0.22, erode: 0.45 });
    const core = fx.ribbon.take({ style: 'flame', hex: '#FFD98A', to: FLAME.body, width: 0.17, life: 0.1, bright: 1.9, gap: 0.2, erode: 0.3 });
    const glow = fx.cards.put({ x: view.x, y: view.y, z: view.z, cell: 'glow', size: 1.5, life: 20, hex: FLAME.body, bright: 0.9, add: 1, imp: 4, erode: 0 });
    const head = fx.cards.put({ x: view.x, y: view.y, z: view.z, cell: 'dab', align: 'velocity', size: 0.5, thin: 0.7, life: 20, hex: FLAME.core, bright: 1.7, imp: 4, erode: 0 });
    muzzle(fx, view.owner, FLAME.body);
    let shed = 0;
    return {
      update(p, dt, here) {
        flameTail?.push(here.x, here.y, here.z);
        core?.push(here.x, here.y, here.z);
        fx.cards.move(glow, here.x, here.y, here.z);
        fx.cards.move(head, here.x, here.y, here.z, here.dx, here.dy, here.dz);
        fx.light.glow(here.x, here.y, here.z, FLAME.body, 12 + 4 * fx.rng.next(), 6);
        for (shed += dt * 40; shed >= 1; shed--) embers(fx, here.x, here.y, here.z, 1, 0.12, 1, 2);
      },
      end() {
        flameTail?.release();
        core?.release();
        fx.cards.kill(glow);
        fx.cards.kill(head);
      },
    };
  },
  impact(fx, e) {
    if (e.type !== 'hit' && e.why === 'hit') return;
    flamePop(fx, e.x, e.y, e.z, 0.85);
    lightPool(fx, e.x, e.z, 1.7, FLAME.body, 0.3);
    smoke(fx, e.x, e.y + 0.3, e.z, 2, 0.8, 1.2, 0.8);
  },
  residue(fx, e) {
    const ground = fx.ground(e.x, e.z);
    scorch(fx, e.x, e.z, 0.6, 4, 2.5);
    for (let i = 0; i < 3; i++) flame(fx, e.x + fx.rng.range(-0.35, 0.35), ground, e.z + fx.rng.range(-0.35, 0.35), fx.rng.range(0.35, 0.55), fx.rng.range(0.9, 1.5));
  },
};

const lash = {
  tell(fx, e) {
    handFire(fx, e, 0.6);
    const yaw = Math.atan2(e.tx - e.x, e.tz - e.z);
    const whip = fx.ribbon.take({ style: 'flame', hex: FLAME.body, to: FLAME.deep, width: 0.12, bright: 1.8 });
    if (!whip) return;
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    fx.handles.add({
      name: 'flame_lash', owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        if (!fx.socket(e.actor, 'Cast_R', at)) return;
        const k = Math.min(1, age / lasts);
        for (let i = 0; i < 16; i++) {
          const u = i / 15;
          const back = u * 3 * k;
          const wave = Math.sin(u * 5 - age * 30) * 0.4 * u;
          whip.set(i, at.x - Math.sin(yaw) * back + Math.cos(yaw) * wave, at.y + 0.5 * Math.sin(u * 3) * k, at.z - Math.cos(yaw) * back - Math.sin(yaw) * wave, 0.13 * (1 - u * 0.7));
        }
      },
      end: () => whip.end(),
    });
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      flamePop(fx, e.x, e.y, e.z, 0.75);
      // A burning slash across the body, along the sweep.
      const x = e.dirZ;
      const z = -e.dirX;
      fx.particles.put({ x: e.x, y: e.y, z: e.z, v: [x * 0.01, 0.004, z * 0.01], align: 'velocity', cell: 'plume', size: 2.1, thin: 0.4, end: 1.15, life: 0.28, hex: '#ffffff', to: FLAME.deep, bright: 1.8, imp: 4 });
      return;
    }
    const s = e.shape;
    if (!s || s.type !== 'sector') return;
    const N = 24;
    const sweep = 0.18;
    const whip = fx.ribbon.take({ style: 'flame', hex: '#FFC56A', to: FLAME.body, width: 0.2, bright: 2 });
    const wide = fx.ribbon.take({ style: 'flame', hex: FLAME.body, to: FLAME.deep, face: 'flat', bright: 1.6, erode: 0.9 });
    const rim = fx.ribbon.take({ style: 'flame', hex: '#FFD98A', to: FLAME.body, face: 'camera', bright: 1.9, erode: 0.9 });
    const y = fx.ground(s.x, s.z) + 1.05;
    const from = s.yaw - s.half;
    let shed = 0;
    fx.handles.add({
      name: 'flame_lash', until: fx.now + sweep + 0.2,
      update(dt, age) {
        const k = Math.min(1, age / sweep);
        const angle = from + s.half * 2 * k;
        // The start burns out first, so that the arc runs off over its end.
        const gone = Math.min(0.96, Math.max(0, (age - sweep * 0.55) / 0.26) ** 1.3);
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1);
          // Head first: the flame is widest a little behind the tip and thins out towards the start.
          const a = angle - s.half * 2 * (k - gone) * u;
          const body = Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) ** 0.7;
          const r = s.r * (0.8 - 0.05 * u);
          wide?.set(i, s.x + Math.sin(a) * r, y + 0.15 * Math.sin(u * 9 + fx.now * 20), s.z + Math.cos(a) * r, 1.05 * body);
          rim?.set(i, s.x + Math.sin(a) * s.r * 0.97, y + 0.1, s.z + Math.cos(a) * s.r * 0.97, 0.34 * body);
        }
        if (k < 1 || age - dt < sweep) {
          const late = Math.max(from, angle - 0.55);
          for (let i = 0; i < 16; i++) {
            const u = i / 15;
            const a = late + (angle - late) * u * u;
            whip?.set(i, s.x + Math.sin(a) * s.r * u, y + 0.35 * Math.sin(u * 3.1), s.z + Math.cos(a) * s.r * u, 0.2 * (1.1 - u * 0.6));
          }
          for (shed += dt * 90; shed >= 1; shed--) {
            const a = angle - fx.rng.next() * 0.4;
            const d = s.r * fx.rng.range(0.55, 1);
            const tx = Math.cos(a);
            const tz = -Math.sin(a);
            fx.particles.put({
              x: s.x + Math.sin(a) * d, y: y + fx.rng.range(-0.4, 0.3), z: s.z + Math.cos(a) * d, v: [tx * 6, 1.8, tz * 6], align: 'velocity', cell: ['plume', 'tongue', 'curl'],
              size: fx.rng.range(0.8, 1.5), thin: 0.75, end: 0.7, drag: 4, gravity: -3, life: fx.rng.range(0.2, 0.36), hex: '#ffffff', to: FLAME.deep, bright: 1.6, imp: 3,
            });
            embers(fx, s.x + Math.sin(a) * d, y, s.z + Math.cos(a) * d, 1, 0.3, 2, 2);
          }
          fx.light.glow(s.x + Math.sin(angle) * s.r * 0.7, y, s.z + Math.cos(angle) * s.r * 0.7, FLAME.body, 22, 9);
        } else {
          whip?.end();
        }
      },
      end() {
        whip?.end();
        wide?.release(0.05);
        rim?.release(0.05);
      },
    });
    const tip = s.yaw + s.half;
    fx.handles.after(sweep, () => {
      const x = s.x + Math.sin(tip) * s.r;
      const z = s.z + Math.cos(tip) * s.r;
      flamePop(fx, x, y, z, 1.15);
      lightPool(fx, x, z, 2.4, FLAME.body, 0.25);
    });
  },
  residue(fx, e) {
    const s = e.shape;
    if (!s || s.type !== 'sector') return;
    const n = fx.low ? 6 : 11;
    fx.decal.look({ shape: { ...s, r0: s.r * 0.72 }, style: 'burning', hex: FLAME.body, to: FLAME.deep, life: 2.4, fade: 1.2, grow: 0.18, from: { x: s.x - Math.cos(s.yaw) * s.r, z: s.z + Math.sin(s.yaw) * s.r } });
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const a = s.yaw - s.half + s.half * 2 * u;
      const x = s.x + Math.sin(a) * s.r * 0.86;
      const z = s.z + Math.cos(a) * s.r * 0.86;
      flame(fx, x, fx.ground(x, z), z, fx.rng.range(0.5, 0.8), fx.rng.range(1.2, 2), 2, u * 0.18);
    }
  },
};

const comet = {
  tell(fx, e) {
    handFire(fx, e, 0.8);
    // The spell falls no further off than its range, wherever he points.
    const { range, args } = fx.data.spells.comet;
    const far = Math.hypot(e.tx - e.x, e.tz - e.z);
    const k = Math.min(1, range / Math.max(far, 0.01));
    target(fx, { type: 'disc', x: e.x + (e.tx - e.x) * k, z: e.z + (e.tz - e.z) * k, r: args.r }, e.releaseAt - fx.now);
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      flamePop(fx, e.x, e.y, e.z, 0.8, 2);
      return;
    }
    if (e.part === 'launch') fall(fx, e);
    else if (e.shape) land(fx, e);
  },
  residue(fx, e) {
    if (e.part === 'launch' || !e.shape) return;
    const y = fx.ground(e.x, e.z);
    scorch(fx, e.x, e.z, e.shape.r * 0.75, 6, 5);
    fx.decal.look({ x: e.x, z: e.z, r: e.shape.r * 0.72, mask: 'cracks', hex: '#FFB04A', to: FLAME.deep, bright: 2, dim: 0.9, add: 0.6, life: 5, grow: 0.08, fade: 3.5 });
    let next = 0;
    fx.handles.add({
      name: 'comet smoke', until: fx.now + 3.4,
      update() {
        if (fx.now < next) return;
        next = fx.now + (fx.low ? 0.5 : 0.28);
        smoke(fx, e.x + fx.rng.range(-0.5, 0.5), y + 0.5, e.z + fx.rng.range(-0.5, 0.5), 1, 1.7, 2.4, 2.2, 2);
        embers(fx, e.x, y + 0.2, e.z, 3, 1.4, 2.4, 1);
      },
    });
  },
};

/** The ring where it will strike. The tell and the fall draw the same one, one after the other. */
function target(fx, shape, life) {
  fx.decal.look({ shape, style: 'preview', ticks: 'inward', every: 24, hex: '#FFD09A', bright: 1.4, life, yaw: 0 });
}

function fall(fx, e) {
  const { fall: lasts, height, r } = fx.data.spells.comet.args;
  const y = fx.ground(e.x, e.z);
  const caster = fx.actor(e.actor);
  // It comes in from behind the caster's right shoulder, across the picture.
  const from = caster ? Math.atan2(caster.x - e.x, caster.z - e.z) - 1.25 : 0;
  const lean = height / Math.tan((70 * Math.PI) / 180);
  const sx = Math.sin(from) * lean;
  const sz = Math.cos(from) * lean;
  target(fx, e.shape ?? { type: 'disc', x: e.x, z: e.z, r }, lasts);
  fx.cards.put({ x: e.x + sx * 0.8, y: y + height * 0.8, z: e.z + sz * 0.8, cell: 'glow', size: 13, end: 1.4, life: lasts * 0.7, hex: FLAME.deep, bright: 1.1, add: 1, imp: 3, erode: 0 });
  const tail = fx.ribbon.take({ style: 'flame', hex: FLAME.body, to: FLAME.deep, width: 1.25, life: 0.24, bright: 1.5, gap: 0.5, taper: 0.8, erode: 0.35 });
  const inner = fx.ribbon.take({ style: 'flame', hex: '#FFDE93', to: FLAME.body, width: 0.6, life: 0.15, bright: 1.9, gap: 0.5, erode: 0.2 });
  const soot = fx.ribbon.take({ style: 'smoke', hex: '#3A2A2C', to: '#4A3A40', width: 1, life: 0.42, gap: 1, alpha: 0.8, taper: 0.8, erode: 1 });
  const dx = -sx / Math.hypot(sx, height, sz);
  const dy = -height / Math.hypot(sx, height, sz);
  const dz = -sz / Math.hypot(sx, height, sz);
  const put = (o) => fx.cards.put({ x: e.x + sx, y: y + height, z: e.z + sz, life: 5, imp: 4, erode: 0, ...o });
  const glow = put({ cell: 'glow', size: 6.5, hex: FLAME.body, bright: 1.1, add: 1 });
  const ball = put({ cell: 'billow', size: 2.1, hex: '#FF8A2A', bright: 1.5, spin: 9 });
  const core = put({ cell: 'dab', size: 1.25, hex: FLAME.core, bright: 2.4, spin: -7 });
  let shed = 0;
  fx.handles.add({
    name: 'comet', until: fx.now + lasts,
    update(dt, age) {
      const k = 1 - (Math.min(1, age / lasts) ** 1.15);
      const x = e.x + sx * k;
      const h = y + 0.6 + height * k;
      const z = e.z + sz * k;
      soot?.push(x, h, z);
      tail?.push(x, h, z);
      inner?.push(x, h, z);
      fx.cards.move(glow, x, h, z);
      fx.cards.move(ball, x, h, z);
      fx.cards.move(core, x + dx * 0.25, h + dy * 0.25, z + dz * 0.25);
      fx.light.glow(x, h, z, FLAME.body, 60, 26);
      for (shed += dt * 90; shed >= 1; shed--) {
        fx.particles.put({
          x: x + fx.rng.range(-0.5, 0.5), y: h + fx.rng.range(-0.2, 0.6), z: z + fx.rng.range(-0.5, 0.5), v: [-dx * 5 + fx.rng.range(-3, 3), -dy * 5, -dz * 5 + fx.rng.range(-3, 3)],
          align: 'velocity', cell: ['tongue', 'curl', 'plume'], size: fx.rng.range(0.9, 1.8), thin: 0.8, end: 0.4, life: 0.28, hex: '#ffffff', to: FLAME.deep, bright: 1.5, imp: 3,
        });
      }
    },
    end() {
      for (const id of [glow, ball, core]) fx.cards.kill(id);
      for (const r of [tail, inner, soot]) r?.release();
    },
  });
}

function land(fx, e) {
  const { r } = e.shape;
  const y = fx.ground(e.x, e.z);
  fx.screen.shake('medium');
  fx.screen.flash('white', 1);
  fx.cards.put({ x: e.x, y: y + 1.4, z: e.z, cell: 'glow', size: r * 4.6, end: 1.15, life: 0.24, hex: '#FFC36A', bright: 1.7, add: 1, imp: 4, erode: 0 });
  lightPool(fx, e.x, e.z, r * 1.7, FLAME.body, 0.6, 0.9);
  // The dome: great tongues that open like petals and climb, a second layer inside.
  const petals = fx.low ? 9 : 15;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TURN + fx.rng.range(-0.15, 0.15);
    const lean = i % 3 === 0 ? 0.35 : 0.85;
    const speed = r * 2.6;
    fx.cards.put({
      x: e.x + Math.sin(a) * r * 0.25, y: y + 0.4, z: e.z + Math.cos(a) * r * 0.25, v: [Math.sin(a) * lean * speed, speed * (1.35 - lean * 0.55), Math.cos(a) * lean * speed],
      drag: 4.2, gravity: -2, align: 'velocity', cell: ['plume', 'curl', 'tongue'], size: r * fx.rng.range(0.6, 0.9), end: 1.3, thin: 0.95, life: fx.rng.range(0.42, 0.62),
      hex: '#ffffff', to: '#C23A1E', bright: 1.55, dim: 0.9, imp: 4,
    });
  }
  for (let i = 0; i < (fx.low ? 4 : 7); i++) {
    const a = fx.rng.next() * TURN;
    fx.cards.put({
      x: e.x + Math.sin(a) * r * 0.35, y: y + 0.9, z: e.z + Math.cos(a) * r * 0.35, v: [Math.sin(a) * 2.5, 3.4, Math.cos(a) * 2.5], drag: 1.6, cell: ['billow', 'puff'],
      size: r * 0.5, end: 2, life: fx.rng.range(0.6, 1), delay: 0.07, hex: '#F0702A', to: '#33242A', bright: 1.3, dim: 1, spin: [-1, 1], imp: 3,
    });
  }
  fx.ring.pulse({ x: e.x, z: e.z, r: [0.6, r], width: [0.9, 0.12], style: 'shock', life: 0.34, hex: '#FFE2A0', to: FLAME.body, bright: 1.7, add: 0.3 });
  fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, r * 1.05], width: [1.6, 0.4], style: 'flames', life: 0.55, hex: FLAME.body, to: FLAME.deep, bright: 1.7, erode: 0.8 });
  fx.solids.chunks({ shape: 'rock', n: 18, imp: 3, x: e.x, y: y + 0.4, z: e.z, spread: 0.8, dir: [0, 1, 0], cone: 0.62, speed: [6, 13], size: [0.14, 0.4], hex: ['#3A2A24', '#5A4A3C', '#4A4A30'], life: [1.4, 2.4] });
  embers(fx, e.x, y + 1, e.z, 46, 1.4, 6, 3);
}

/** A bird of flame feathers around the wolf: wings, tail, neck and beak are ribbons it reshapes every frame. */
function firebird(fx) {
  const wings = fx.low ? 4 : 6;
  const tails = fx.low ? 3 : 5;
  const take = (o) => fx.ribbon.take({ style: 'feather', bright: 1.55, dim: 1.1, erode: 0.75, ...o });
  const wing = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < wings; i++) {
      const u = i / (wings - 1);
      wing.push({ side, u, long: take({ hex: u < 0.35 ? PALE : FLAME.body, to: FLAME.deep, bright: 1.7 - u * 0.35 }) });
    }
  }
  const edge = fx.low ? [] : [-1, 1].map((side) => ({ side, line: take({ style: 'flame', hex: PALE, to: FLAME.body, bright: 2, erode: 0.35 }) }));
  const tail = Array.from({ length: tails }, (_, i) => ({ v: tails > 1 ? (i / (tails - 1)) * 2 - 1 : 0, long: take({ hex: FLAME.body, to: FLAME.deep }) }));
  const neck = take({ style: 'flame', hex: FLAME.body, to: FLAME.deep, bright: 1.7, erode: 0.2 });
  const head = take({ style: 'flame', hex: PALE, to: FLAME.body, bright: 2, erode: 0.1 });
  const beak = fx.solids.hold({ shape: 'wedge', hex: '#FFE2A0', bright: 1.6 });
  const all = [...wing.map((w) => w.long), ...edge.map((w) => w.line), ...tail.map((t) => t.long), neck, head];
  const dir = [0, 0, 1];

  return {
    /** Middle of the breast, flight direction, share of the wingbeat and how far the bird has opened. */
    set(x, y, z, fx0, fz0, beat, open) {
      const sx = fz0;
      const sz = -fx0;
      // Wings: roots along the shoulder, tips swept back; the first feathers are the longest.
      const lift = Math.sin(beat * TURN) * 0.75;
      const point = (long, i, n, ax, ay, az, bx, by, bz, cx, cy, cz, half, start = 0.14) => {
        const t = i / (n - 1);
        const p = (1 - t) * (1 - t);
        const q = 2 * t * (1 - t);
        const r = t * t;
        long?.set(i, ax * p + bx * q + cx * r, ay * p + by * q + cy * r, az * p + bz * q + cz * r, half * (0.35 + 0.95 * Math.sin(Math.PI * Math.min(1, start + t * (1 - start)))) * (1 - t * t * 0.55) * Math.min(1, start * 7 + t * 5));
      };
      for (const w of wing) {
        const { side, u } = w;
        const root = 0.25 + u * 0.12;
        const back = 0.45 - u * 0.95;
        const span = (2.15 - u * 0.95) * open;
        const sweep = -0.35 - u * 1.5;
        const ax = x + sx * side * root + fx0 * back;
        const az = z + sz * side * root + fz0 * back;
        const bx = x + sx * side * span * 0.62 + fx0 * (back + 0.35);
        const bz = z + sz * side * span * 0.62 + fz0 * (back + 0.35);
        const cx = x + sx * side * span + fx0 * (back + sweep);
        const cz = z + sz * side * span + fz0 * (back + sweep);
        for (let i = 0; i < 12; i++) point(w.long, i, 12, ax, y + 0.15, az, bx, y + 0.5 + lift * 0.6, bz, cx, y + 0.35 + lift * 1.5 - u * 0.25, cz, 0.3);
      }
      for (const w of edge) {
        const { side } = w;
        for (let i = 0; i < 12; i++) {
          point(w.line, i, 12, x + sx * side * 0.2 + fx0 * 0.5, y + 0.2, z + sz * side * 0.2 + fz0 * 0.5, x + sx * side * 1.4 * open + fx0 * 0.95, y + 0.58 + lift * 0.6, z + sz * side * 1.4 * open + fz0 * 0.95,
            x + sx * side * 2.2 * open + fx0 * 0.05, y + 0.42 + lift * 1.5, z + sz * side * 2.2 * open + fz0 * 0.05, 0.15);
        }
      }
      for (const t of tail) {
        const wave = Math.sin(fx.now * 16 + t.v * 2) * 0.16;
        for (let i = 0; i < 12; i++) {
          point(t.long, i, 12, x - fx0 * 0.5 + sx * t.v * 0.15, y - 0.05, z - fz0 * 0.5 + sz * t.v * 0.15, x - fx0 * 1.8 + sx * (t.v * 0.55 + wave), y + 0.1 + wave, z - fz0 * 1.8 + sz * (t.v * 0.55 + wave),
            x - fx0 * (3.3 - Math.abs(t.v) * 0.7) + sx * (t.v * 1.15 - wave), y - 0.1 - wave, z - fz0 * (3.3 - Math.abs(t.v) * 0.7) + sz * (t.v * 1.15 - wave), 0.26);
        }
      }
      for (let i = 0; i < 10; i++) {
        point(neck, i, 10, x + fx0 * 1.5, y + 0.42, z + fz0 * 1.5, x + fx0 * 0.9, y + 0.7, z + fz0 * 0.9, x - fx0 * 0.4, y + 0.35, z - fz0 * 0.4, 0.36, 0);
        point(head, i, 10, x + fx0 * 1.85, y + 0.38, z + fz0 * 1.85, x + fx0 * 1.55, y + 0.62, z + fz0 * 1.55, x + fx0 * 0.75, y + 0.85, z + fz0 * 0.75, 0.2, 0);
      }
      dir[0] = fx0;
      dir[1] = -0.35;
      dir[2] = fz0;
      beak?.set(x + fx0 * 1.72, y + 0.42, z + fz0 * 1.72, dir, [0.3, 0.5, 0.3]);
    },
    end() {
      for (const r of all) r?.release(0.16);
      beak?.end();
    },
  };
}

const phoenix = {
  tell(fx, e) {
    const yaw = Math.atan2(e.tx - e.x, e.tz - e.z);
    let next = 0;
    fx.handles.add({
      name: 'phoenix_rush', owner: e.actor, until: e.releaseAt,
      update() {
        if (fx.now < next) return;
        next = fx.now + 0.025;
        for (const hand of ['Cast_L', 'Cast_R', 'Hips']) {
          if (!fx.socket(e.actor, hand, at)) continue;
          fx.particles.put({ x: at.x, y: at.y, z: at.z, v: [-Math.sin(yaw) * 4, 1.5, -Math.cos(yaw) * 4], align: 'velocity', cell: ['plume', 'tongue'], size: 0.8, thin: 0.8, life: 0.2, hex: '#ffffff', to: FLAME.deep, bright: 1.6, imp: 3 });
        }
      },
    });
  },
  travel(fx, e) {
    const n = e.path.length / 3 - 1;
    const dx = e.path[n * 3] - e.path[0];
    const dz = e.path[n * 3 + 2] - e.path[2];
    const length = Math.hypot(dx, dz) || 1;
    const ux = dx / length;
    const uz = dz / length;
    const bird = firebird(fx);
    lane(fx, e);
    const glow = fx.cards.put({ x: e.path[0], y: e.path[1] + 1, z: e.path[2], cell: 'glow', size: 5.5, life: 5, hex: FLAME.deep, bright: 0.45, add: 1, imp: 4, erode: 0 });
    flamePop(fx, e.path[0], e.path[1] + 1, e.path[2], 1.3);
    lightPool(fx, e.path[0], e.path[2], 2.4, FLAME.body, 0.3);
    let shed = 0;
    return {
      until: fx.now + e.dur,
      update(dt, age) {
        const t = Math.min(1, age / e.dur);
        if (!fx.feet(e.actor, at)) return;
        const y = at.y + 1.15;
        // The wings flare forwards to brake in the last fifth.
        bird.set(at.x, y, at.z, ux, uz, 0.12 + t * 1.05, Math.min(1.05, 0.45 + t * 4) * (t > 0.8 ? 1 + (t - 0.8) : 1));
        fx.cards.move(glow, at.x, y, at.z);
        fx.light.glow(at.x, y + 1.6, at.z, FLAME.body, 20 + 6 * fx.rng.next(), 12);
        for (shed += dt * 110; shed >= 1; shed--) {
          const side = fx.rng.range(-1.7, 1.7);
          fx.particles.put({
            x: at.x + uz * side - ux * fx.rng.range(0.3, 1.6), y: y + fx.rng.range(-0.3, 0.5), z: at.z - ux * side - uz * fx.rng.range(0.3, 1.6),
            v: [-ux * 3 + uz * side, 1.2, -uz * 3 - ux * side], align: 'velocity', cell: ['plume', 'curl', 'tongue'], size: fx.rng.range(0.45, 1), thin: 0.8, end: 0.5,
            drag: 2, gravity: -3, life: fx.rng.range(0.22, 0.42), hex: '#ffffff', to: FLAME.deep, bright: 1.55, imp: 3,
          });
          if (shed > 1.5) embers(fx, at.x + uz * side, y - 0.3, at.z - ux * side, 1, 0.3, 2, 2);
        }
      },
      end() {
        bird.end();
        fx.cards.kill(glow);
      },
    };
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      flamePop(fx, e.x, e.y, e.z, 0.8);
      return;
    }
    if (e.part !== 'land') return;
    const y = fx.ground(e.x, e.z);
    const yaw = fx.actor(e.actor)?.yaw ?? 0;
    // A burst of flame feathers thrown forwards.
    for (let i = 0; i < (fx.low ? 9 : 16); i++) {
      const a = yaw + fx.rng.range(-1.9, 1.9);
      const speed = fx.rng.range(6, 11);
      fx.particles.put({
        x: e.x, y: y + 1, z: e.z, v: [Math.sin(a) * speed, fx.rng.range(1, 5), Math.cos(a) * speed], drag: 4, gravity: -1.5, align: 'velocity', cell: i % 3 ? 'feather' : 'plume',
        size: fx.rng.range(0.8, 1.4), life: fx.rng.range(0.35, 0.6), hex: i % 2 ? '#FFB04A' : PALE, to: FLAME.deep, bright: 1.8, imp: 4,
      });
    }
    fx.cards.put({ x: e.x, y: y + 1, z: e.z, cell: 'glow', size: 5, end: 1.2, life: 0.22, hex: FLAME.body, bright: 1.3, add: 1, imp: 3, erode: 0 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.5, 2.2], width: [0.6, 0.1], style: 'flames', life: 0.32, hex: '#FFC56A', to: FLAME.deep, bright: 1.7, erode: 0.8 });
    embers(fx, e.x, y + 0.8, e.z, 24, 0.8, 4, 2);
    lightPool(fx, e.x, e.z, 2.6, FLAME.body, 0.35, 0.8);
  },
};

export function register(vfx) {
  vfx.register('spell:cinder_trio', trio);
  vfx.register('spell:flame_lash', lash);
  vfx.register('spell:comet', comet);
  vfx.register('spell:phoenix_rush', phoenix);
}
