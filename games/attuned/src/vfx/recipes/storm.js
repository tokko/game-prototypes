// Storm (VISUAL 4.3, 7.3): nothing travels. Light is there at full length, redrawn twice, and gone.
import { lightning, lightPool, scorchTree, sparkBall, sparks, VOLT } from './common.js';
import { claimed, linkStart } from './links.js';

const TURN = Math.PI * 2;
const FRAMES = 0.05;
const at = { x: 0, y: 0, z: 0 };

/** Short arcs between the claws while he winds up. */
function crackle(fx, e, sockets) {
  let next = 0;
  fx.handles.add({
    name: e.spell, owner: e.actor, until: e.releaseAt,
    update() {
      if (fx.now < next) return;
      next = fx.now + 0.05;
      for (const name of sockets) {
        if (!fx.socket(e.actor, name, at)) continue;
        const r = 0.35;
        lightning(fx, at.x, at.y, at.z, at.x + fx.rng.range(-r, r), at.y + fx.rng.range(-r, r), at.z + fx.rng.range(-r, r), { width: 0.022, kinks: 5, forks: 1, jag: 0.2, life: 0.04, after: 0.06 });
        fx.cards.put({ x: at.x, y: at.y, z: at.z, cell: 'glow', size: 0.9, life: 0.06, hex: VOLT.body, bright: 1.2, add: 1, erode: 0, imp: 2 });
      }
    },
  });
}

/** Spokes of lightning over the ground. */
function spokes(fx, x, z, r, n, width, o) {
  const turn = fx.rng.next() * TURN;
  const y = fx.ground(x, z) + 0.25;
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + fx.rng.range(-0.2, 0.2)) / n) * TURN;
    const d = r * fx.rng.range(0.8, 1.05);
    const bx = x + Math.sin(a) * d;
    const bz = z + Math.cos(a) * d;
    lightning(fx, x, y, z, bx, fx.ground(bx, bz) + 0.12, bz, { width, kinks: 8, forks: 2, jag: 0.07, taper: true, life: FRAMES, ...o });
  }
}

const arc = {
  tell(fx, e) { crackle(fx, e, ['Cast_R']); },
  travel(fx, e, beam) {
    if (claimed(fx, beam)) return null;
    const first = linkStart(fx, beam, at);
    const small = fx.data.spells[beam.spell]?.side === 'ashen' ? 0.6 : 1;
    lightning(fx, at.x, at.y, at.z, beam.bx, beam.by, beam.bz, { width: 0.105 * small, forks: fx.low ? 3 : 6, jag: 0.05, life: FRAMES * 1.6, after: 0.24 });
    lightning(fx, at.x, at.y, at.z, beam.bx, beam.by, beam.bz, { width: 0.035 * small, forks: 2, jag: 0.07, life: FRAMES * 1.6, after: 0.12 });
    if (first) {
      fx.cards.put({ ...at, cell: 'glow', size: 2.2, life: 0.1, hex: VOLT.body, bright: 1.6, add: 1, erode: 0, imp: 3 });
      sparks(fx, at.x, at.y, at.z, 8, 5);
    }
    const mx = (at.x + beam.bx) / 2;
    const mz = (at.z + beam.bz) / 2;
    lightPool(fx, mx, mz, 2.6, VOLT.body, 0.1, 0.35);
    return null;
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      sparkBall(fx, e.x, e.y, e.z, 0.65);
      lightPool(fx, e.x, e.z, 1.9, VOLT.body, 0.14, 0.7);
      return;
    }
    scorchTree(fx, e.x, e.z, 0.95, 3);
  },
};

const thunderclap = {
  tell(fx, e) { crackle(fx, e, ['Cast_L', 'Cast_R']); },
  impact(fx, e) {
    if (e.type === 'hit') {
      sparkBall(fx, e.x, e.y, e.z, 0.5, 2);
      return;
    }
    if (!e.shape) return;
    const { r } = e.shape;
    const y = fx.ground(e.x, e.z);
    fx.screen.shake('medium');
    fx.screen.flash('white', 1);
    fx.cards.put({ x: e.x, y: y + 2.4, z: e.z, cell: 'glow', size: 3.8, end: 1.4, life: 0.12, hex: VOLT.body, bright: 0.85, add: 1, erode: 0, imp: 4 });
    // The edge of the clap, the bent air behind it and a wall of light that rises for a moment.
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.6, r], width: [1.4, 0.3], style: 'shock', ease: 1.6, life: 0.26, hex: '#FFFFFF', to: VOLT.body, bright: 1.9, add: 0.35 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, r * 0.88], width: [1.8, 1.1], style: 'band', ease: 1.6, life: 0.32, hex: VOLT.deep, to: VOLT.shadow, bright: 0.9, alpha: 0.4, add: 0.6, erode: 0.9 });
    fx.screen.lens({ x: e.x, y: y + 1, z: e.z, r, k: 0.35 });
    fx.handles.after(0.2, () => fx.screen.lens(null));
    const n = fx.low ? 7 : 12;
    spokes(fx, e.x, e.z, r, n, 0.075);
    fx.handles.after(0.07, () => spokes(fx, e.x, e.z, r * 1.02, fx.low ? 4 : 7, 0.045));
    fx.cards.burst({
      n: 10, imp: 2, x: e.x, y: y + 0.4, z: e.z, disc: 1, radial: [10, 15], drag: 3.4, cell: 'dust', align: 'up', turn: 0, size: [0.9, 1.5], end: 1.8, life: [0.4, 0.7],
      hex: '#C9BFD8', to: '#6A6488', bright: 0.95, dim: 0.9,
    });
    sparks(fx, e.x, y + 1.5, e.z, 34, 13, 3);
    lightPool(fx, e.x, e.z, r, VOLT.body, 0.3, 0.9);
  },
  residue(fx, e) {
    if (!e.shape) return;
    const { r } = e.shape;
    fx.decal.look({ x: e.x, z: e.z, r: r * 0.96, mask: 'rays', hex: '#D8D2A8', to: '#8A8470', bright: 0.9, dim: 0.9, alpha: 0.5, grow: 0.15, life: 3 });
    scorchTree(fx, e.x, e.z, r * 0.4, 3);
    fx.render.bend.stamp(e.x, e.z, r, 0, 0, 'bend');
  },
};

const ball = {
  tell(fx, e) { crackle(fx, e, ['Cast_L', 'Cast_R']); },
  travel(fx, e, view) {
    // Its zaps are beams of the same spell.
    if (view.bx !== undefined) {
      if (!claimed(fx, view)) lightning(fx, view.ax, view.ay, view.az, view.bx, view.by, view.bz, { width: 0.06, forks: 4, life: FRAMES, after: 0.2 });
      return null;
    }
    const r = Math.max(0.4, view.r);
    const put = (o) => fx.cards.put({ x: view.x, y: view.y, z: view.z, life: 60, imp: 4, erode: 0, ...o });
    const cards = [
      put({ cell: 'glow', size: r * 7.5, hex: VOLT.deep, bright: 0.9, add: 1 }),
      put({ cell: 'glow', size: r * 4, hex: VOLT.body, bright: 1.5, add: 1 }),
      put({ cell: 'dab', size: r * 1.9, hex: '#FFF6B0', bright: 1.8, spin: 9 }),
      put({ cell: 'dab', size: r * 1.25, hex: '#FFFFFF', bright: 2.6, spin: -8 }),
    ];
    const trail = fx.ribbon.take({ style: 'streak', hex: VOLT.body, to: VOLT.deep, width: r * 0.7, life: 0.55, bright: 1.1, add: 0.8, gap: 0.18, erode: 0.9 });
    const start = { x: view.x, z: view.z };
    let next = 0;
    let lastX = view.x;
    let lastZ = view.z;
    return {
      update(p, dt, here) {
        for (const id of cards) fx.cards.move(id, here.x, here.y, here.z);
        trail?.push(here.x, here.y, here.z);
        fx.light.glow(here.x, here.y, here.z, VOLT.body, 26 + 14 * fx.rng.next(), 9);
        lastX = here.x;
        lastZ = here.z;
        if (fx.now < next || dt <= 0) return;
        next = fx.now + 0.066;
        // Three arcs circle the core in steps; one of them feels for the ground.
        for (let i = 0; i < 3; i++) {
          const a = fx.now * 9 + (i / 3) * TURN + fx.rng.range(-0.4, 0.4);
          const b = a + fx.rng.range(1.2, 2.2);
          const h = fx.rng.range(-0.7, 0.7);
          const o = r * 1.55;
          lightning(fx, here.x + Math.cos(a) * o, here.y + h * o, here.z + Math.sin(a) * o, here.x + Math.cos(b) * o, here.y - h * o * 0.8, here.z + Math.sin(b) * o,
            { width: 0.032, kinks: 6, forks: 1, jag: 0.14, arch: 0.25, life: 0.05, after: 0.1 });
        }
        const a = fx.rng.next() * TURN;
        const gx = here.x + Math.cos(a) * 0.9;
        const gz = here.z + Math.sin(a) * 0.9;
        lightning(fx, here.x, here.y - r * 0.6, here.z, gx, fx.ground(gx, gz) + 0.05, gz, { width: 0.022, kinks: 6, forks: 1, life: 0.04, after: 0.1 });
        sparks(fx, here.x, here.y, here.z, 2, 4, 2);
      },
      end() {
        for (const id of cards) fx.cards.kill(id);
        trail?.release();
        if (Math.hypot(lastX - start.x, lastZ - start.z) < 0.5) return;
        fx.decal.look({
          shape: { type: 'capsule', ax: start.x, az: start.z, bx: lastX, bz: lastZ, r: 0.34 }, style: 'strokes', hex: '#1A1330', to: '#3A2F66', fill: 0.8, edge: 0.32, alpha: 0.8, life: 3, fade: 2.2,
        });
      },
    };
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      sparkBall(fx, e.x, e.y, e.z, 0.5);
      return;
    }
    if (e.part !== 'end' || !e.shape) return;
    const { r } = e.shape;
    const y = fx.ground(e.x, e.z);
    fx.screen.shake('small');
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, r], width: [0.9, 0.16], style: 'shock', life: 0.26, hex: '#FFFFFF', to: VOLT.body, bright: 1.8, add: 0.3 });
    fx.cards.put({ x: e.x, y: y + 1.2, z: e.z, cell: 'glow', size: 6, end: 1.2, life: 0.18, hex: VOLT.body, bright: 1.7, add: 1, erode: 0, imp: 4 });
    const n = fx.low ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const a = ((i + fx.rng.next() * 0.5) / n) * TURN;
      lightning(fx, e.x, y + 1.2, e.z, e.x + Math.sin(a) * r, y + (i % 3 ? 0.1 : 2.4), e.z + Math.cos(a) * r, { width: 0.06, forks: 3, taper: true, life: FRAMES, after: 0.22 });
    }
    sparks(fx, e.x, y + 1.2, e.z, 30, 10, 3);
    lightPool(fx, e.x, e.z, r * 1.2, VOLT.body, 0.25, 0.9);
    scorchTree(fx, e.x, e.z, r * 0.55, 3);
  },
};

/** A figure of light where a body stood: [side, height] pairs of the outline, for a height of 1. */
const FIGURE = [[0.34, 0], [0.3, 0.3], [0.32, 0.5], [0.6, 0.34], [0.62, 0.62], [0.42, 0.82], [0.16, 0.86], [0.2, 0.97], [0, 1.04]];
function outline(fx, x, y, z, h, yaw, o) {
  const sx = Math.cos(yaw) * h * 0.42;
  const sz = -Math.sin(yaw) * h * 0.42;
  const through = [];
  for (let i = 0; i < FIGURE.length * 2 - 1; i++) {
    const right = i >= FIGURE.length;
    const [a, up] = FIGURE[right ? FIGURE.length * 2 - 2 - i : i];
    const side = right ? a : -a;
    through.push(x + sx * side, y + up * h, z + sz * side);
  }
  lightning(fx, x, y, z, x, y + h, z, { through, width: 0.032, forks: 2, halo: VOLT.body, ...o });
}

const boltstep = {
  tell(fx, e) {
    crackle(fx, e, ['Hips']);
    // A dotted zigzag runs over the ground to where he will be.
    const length = Math.hypot(e.tx - e.x, e.tz - e.z) || 1;
    const ux = (e.tx - e.x) / length;
    const uz = (e.tz - e.z) / length;
    const n = Math.max(6, Math.round(length / 0.45));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const zig = (Math.abs(((u * n) / 3) % 2 - 1) - 0.5) * 0.9 * Math.min(1, (1 - u) * 4);
      const x = e.x + ux * length * u + uz * zig;
      const z = e.z + uz * length * u - ux * zig;
      fx.particles.put({ x, y: fx.ground(x, z) + 0.07, z, align: 'flat', cell: 'dab', size: 0.17, life: 0.2, delay: u * 0.05, hex: VOLT.accent, to: VOLT.body, bright: 2.2, imp: 4 });
    }
  },
  travel(fx, e) {
    const n = e.path.length - 3;
    const [ax, ay, az] = e.path;
    const [bx, by, bz] = [e.path[n], e.path[n + 1], e.path[n + 2]];
    const view = fx.actor(e.actor);
    const h = view?.h ?? 1.95;
    const life = FRAMES * 1.8;
    lightning(fx, ax, ay + h * 0.6, az, bx, by + 0.4, bz, { arch: 4.4, width: 0.14, kinks: 14, forks: fx.low ? 4 : 8, jag: 0.045, life, after: 0.3 });
    lightning(fx, ax, ay + h * 0.6, az, bx, by + 0.4, bz, { arch: 4.7, width: 0.06, kinks: 18, forks: 4, jag: 0.075, life, after: 0.2 });
    outline(fx, ax, ay, az, h, Math.atan2(bx - ax, bz - az), { life: 0.12, after: 0.16 });
    sparks(fx, ax, ay + 1, az, 16, 6);
    lightPool(fx, ax, az, 2.4, VOLT.body, 0.18, 0.8);
    scorchTree(fx, ax, az, 1.5, 4);
    return null;
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      sparkBall(fx, e.x, e.y, e.z, 0.6);
      return;
    }
    if (e.part !== 'land') return;
    const r = e.shape?.r ?? 2.5;
    const y = fx.ground(e.x, e.z);
    fx.screen.shake('small');
    fx.screen.flash('white', 1);
    fx.cards.put({ x: e.x, y: y + 0.8, z: e.z, cell: 'glow', size: 6.5, end: 1.2, life: 0.18, hex: VOLT.accent, bright: 1.7, add: 1, erode: 0, imp: 4 });
    spokes(fx, e.x, e.z, r, 8, 0.08, { after: 0.26 });
    fx.handles.after(0.06, () => spokes(fx, e.x, e.z, r * 1.05, 5, 0.045));
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.3, r], width: [0.7, 0.1], style: 'shock', life: 0.22, hex: '#FFFFFF', to: VOLT.body, bright: 1.8, add: 0.3 });
    sparks(fx, e.x, y + 0.4, e.z, 26, 10, 3);
    lightPool(fx, e.x, e.z, r * 1.2, VOLT.body, 0.28, 0.9);
    scorchTree(fx, e.x, e.z, 2, 4);
  },
  /** He may step again: his outline glows and a ring beats at his feet until the time is up. */
  again(fx, e) {
    let next = 0;
    fx.handles.add({
      name: 'boltstep again', owner: e.actor, until: e.until,
      update(dt) {
        const view = fx.actor(e.actor);
        if (!view?.again || view.again.spell !== e.spell || view.act?.spell === e.spell && view.act.phase === 'tell') {
          this.done = true;
          return;
        }
        if (fx.now < next || dt <= 0 || !fx.feet(e.actor, at)) return;
        next = fx.now + 0.1;
        outline(fx, at.x, at.y, at.z, view.h * 1.03, view.yaw, { life: 0.09, after: 0.05, width: 0.02 });
        fx.ring.pulse({ x: at.x, z: at.z, r: [0.9, 0.55], width: 0.07, life: 0.12, hex: VOLT.body, bright: 1.6 });
      },
    });
  },
};

export function register(vfx) {
  vfx.register('spell:arc', arc);
  vfx.register('spell:thunderclap', thunderclap);
  vfx.register('spell:ball_lightning', ball);
  vfx.register('spell:boltstep', boltstep);
}
