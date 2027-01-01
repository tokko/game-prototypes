// How a marked body gives itself away (VISUAL 7b.1): something on the body and something on the ground
// that follows it. The coat of the body itself is painted by the avatar.
import { elements } from '../../data/elements.js';
import { coldMist, embers, FLAME, ICE, iceShards, lightning, sparks } from './common.js';

const TURN = Math.PI * 2;
const TIDE = elements.tide.palette;
const at = { x: 0, y: 0, z: 0 };
const spot = { x: 0, y: 0, z: 0 };

/** Runs `beat` every `every` seconds while the frame clock moves. */
export function pulse(every, beat) {
  let left = 0;
  return (dt, ...args) => {
    for (left -= dt; dt > 0 && left <= 0; left += every) beat(...args);
  };
}

const chill = (fx, e, view) => {
  const wide = view.r + 0.35;
  const o = { style: 'hex', r: wide, width: 0.2, hex: '#BFE2FF', to: '#FFFFFF', alpha: 0.85 };
  const ring = fx.ring.hold({ ...o, x: view.x, z: view.z });
  const crust = [];
  const n = fx.low ? 4 : 7;
  for (let i = 0; i < n; i++) crust.push({ a: (i / n) * TURN + fx.rng.next(), h: fx.rng.range(0.7, 1.2), spike: fx.solids.hold({ shape: 'spike', hex: i % 2 ? '#CFE9FF' : ICE.core, bright: 1.1 }) });
  const dir = [0, 1, 0];
  let grown = 0;
  const plume = pulse(1.1, (now) => {
    if (!fx.socket(now.id, 'Head', spot)) return;
    fx.cards.burst({ n: 1, imp: 1, x: spot.x + Math.sin(now.yaw) * 0.25, y: spot.y, z: spot.z + Math.cos(now.yaw) * 0.25, cell: 'puff', size: 0.25, end: 2, life: 0.6, dir: [Math.sin(now.yaw), 0.2, Math.cos(now.yaw)], cone: 0.1, speed: 0.8, drag: 2, hex: '#EAF4FF', to: '#B9D2EC' });
  });
  const flakes = pulse(0.16, () => fx.particles.put({ x: at.x + fx.rng.range(-0.5, 0.5), y: at.y + fx.rng.range(0.4, 1.4), z: at.z + fx.rng.range(-0.5, 0.5), v: [0, -0.4, 0], cell: 'flake', size: 0.07, life: 0.8, hex: ICE.core, bright: 1.3, imp: 1 }));
  return {
    update(now, dt, status) {
      if (!fx.feet(now.id, at)) return;
      grown = Math.min(1, grown + dt / 0.12);
      Object.assign(o, { x: at.x, z: at.z, r: wide * grown });
      ring.set(o);
      // One stack to the knees, two to the hips.
      const tall = (status.stacks > 1 ? 0.62 : 0.36) * grown;
      for (const c of crust) {
        const a = c.a + now.yaw;
        dir[0] = Math.sin(a) * 0.35;
        dir[2] = Math.cos(a) * 0.35;
        c.spike?.set(at.x + Math.sin(a) * now.r * 0.85, at.y - 0.05, at.z + Math.cos(a) * now.r * 0.85, dir, [tall * 0.7, tall * c.h * (now.h / 1.9), tall * 0.7], c.a);
      }
      plume(dt, now);
      flakes(dt);
    },
    end() {
      ring.end();
      for (const c of crust) c.spike?.end();
    },
  };
};

const frozen = (fx, e, view) => {
  const shell = fx.shell.take();
  const o = { pattern: 'ice', hex: '#CFEAFF', line: '#FFFFFF', fill: 1, strength: 0.44, h: view.h * 1.12, r: view.r + 0.28, still: true };
  const spikes = [[0.4, 0.82, 0.95, 0.75], [2.4, 0.5, 0.8, 1.2], [4.3, 0.68, 0.9, 0.9], [1.4, 0.15, 1, 0.9], [3.4, 0.12, 1.05, 1], [5.4, 0.14, 0.9, 1.1]]
    .map(([a, h, size, out]) => ({ a, h, size, out, spike: fx.solids.hold({ shape: 'spike', hex: size > 0.9 ? ICE.core : '#CFE9FF', bright: 1.15 }) }));
  const dir = [0, 0, 0];
  let born = true;
  let age = 0;
  const glint = pulse(0.8, () => {
    fx.particles.put({ x: at.x + 0.2, y: at.y + view.h * 0.35, z: at.z, v: [0, view.h * 1.6, 0], cell: 'flake', size: 0.5, life: 0.32, hex: '#FFFFFF', bright: 2.4, erode: 0.2, imp: 3 });
  });
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      age += dt;
      const k = Math.min(1, age / 0.09);
      if (born) {
        born = false;
        fx.decal.look({ x: at.x, z: at.z, r: 1.5, mask: 'star', hex: '#F2FAFF', to: ICE.body, bright: 1.1, grow: 0.06, life: 2.4 });
        coldMist(fx, at.x, at.z, 1.2, 1.2);
        fx.cards.put({ x: at.x, y: at.y + now.h / 2, z: at.z, cell: 'glow', size: now.h * 1.5, life: 0.12, hex: ICE.body, bright: 1.5, add: 1, erode: 0, imp: 3 });
      }
      Object.assign(o, { x: at.x, y: at.y - 0.05, z: at.z, flash: Math.max(0, 1 - age / 0.07), swell: 0.12 * Math.max(0, 1 - age / 0.1) });
      shell?.set(o);
      for (const s of spikes) {
        const a = s.a + now.yaw;
        dir[0] = Math.sin(a) * s.out;
        dir[1] = 1;
        dir[2] = Math.cos(a) * s.out;
        s.spike?.set(at.x + Math.sin(a) * now.r * 0.75, at.y + s.h * now.h - 0.1, at.z + Math.cos(a) * now.r * 0.75, dir, [s.size * 0.75 * k, s.size * k, s.size * 0.75 * k], s.a);
      }
      glint(dt);
    },
    event(e2) {
      if (e2.type === 'status.end' && e2.why === 'expired' && fx.feet(view.id, at)) iceShards(fx, at.x, at.y + 1, at.z, 7, [0.16, 0.34], 3.5);
    },
    end() {
      shell?.end();
      for (const s of spikes) s.spike?.end();
    },
  };
};

const burn = (fx, e, view) => {
  const seats = [[0, 0.94, 0], [0.62, 0.74, 0.1], [-0.62, 0.74, 0.1], [0.3, 0.5, -0.6], [-0.35, 0.45, 0.55]].slice(0, fx.low ? 3 : 5);
  const tongues = seats.map(([x, y, z], i) => ({
    x, y, z, id: fx.cards.put({ x: view.x, y: view.y, z: view.z, cell: 'tongue', anim: 'flame', align: 'up', turn: 0, pivot: 0.85, thin: 0.85, size: (i ? 0.72 : 0.95) * (view.h / 1.9), life: 60, hex: '#ffffff', bright: 1.5, erode: 0, imp: 4 }),
  }));
  const smokes = pulse(0.32, (now) => fx.cards.burst({ n: 1, imp: 1, x: at.x, y: at.y + now.h, z: at.z, spread: 0.15, cell: 'puff', size: 0.4, end: 2, life: 0.9, up: [1, 1.6], hex: '#3A2C30', to: '#5A4A56', appear: 0.2, spin: [-0.6, 0.6] }));
  const sparksUp = pulse(0.07, (now) => embers(fx, at.x, at.y + now.h * 0.7, at.z, 1, 0.45, 2, 2));
  let left = { x: view.x, z: view.z };
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      const c = Math.cos(now.yaw);
      const s = Math.sin(now.yaw);
      for (const t of tongues) {
        fx.cards.move(t.id, at.x + (t.x * c + t.z * s) * now.r, at.y + t.y * now.h, at.z + (-t.x * s + t.z * c) * now.r);
      }
      smokes(dt, now);
      sparksUp(dt, now);
      if (Math.hypot(at.x - left.x, at.z - left.z) > 0.9) {
        fx.decal.look({ x: at.x, z: at.z, r: 0.45, mask: 'blot', hex: '#120B0D', to: FLAME.body, heat: 1.2, life: 2.2, alpha: 0.8 });
        left = { x: at.x, z: at.z };
      }
    },
    end() { for (const t of tongues) fx.cards.kill(t.id); },
  };
};

const charge = (fx) => {
  const points = new Float32Array(72);
  const crawl = pulse(0.1, (now) => {
    const count = fx.avatars.get(now.id)?.bonePoints(points) ?? 0;
    if (count < 2) return;
    for (let i = 0; i < (fx.low ? 1 : 2); i++) {
      const a = fx.rng.int(count) * 3;
      const b = fx.rng.int(count) * 3;
      if (a === b) continue;
      const turn = fx.rng.next() * TURN;
      const ox = Math.sin(turn) * now.r * 0.95;
      const oz = Math.cos(turn) * now.r * 0.95;
      lightning(fx, points[a] + ox, points[a + 1], points[a + 2] + oz, points[b] + ox * 0.7, points[b + 1], points[b + 2] + oz * 0.7, { width: 0.032, kinks: 7, forks: 2, jag: 0.14, life: 0.07, after: 0.1 });
    }
  });
  const feet = pulse(0.18, () => {
    sparks(fx, at.x, at.y + 0.1, at.z, 3, 3, 2);
    const a = fx.rng.next() * TURN;
    lightning(fx, at.x, at.y + 0.08, at.z, at.x + Math.sin(a) * 0.75, at.y + 0.06, at.z + Math.cos(a) * 0.75, { width: 0.02, kinks: 5, forks: 1, life: 0.05, after: 0.08 });
  });
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      crawl(dt, now);
      feet(dt);
    },
  };
};

const soaked = (fx, e, view) => {
  // A look, not a surface: it follows a body and carries no rule.
  const pool = { x: view.x, z: view.z, r: 0.42, width: 0.84, style: 'pool', hex: TIDE.shadow, to: '#1E5A4E', alpha: 1, lift: 0.04 };
  const wet = fx.ring.hold(pool);
  const rim = { x: view.x, z: view.z, r: 0.82, width: 0.055, hex: TIDE.core, bright: 1.05, alpha: 0.95 };
  const foam = fx.ring.hold(rim);
  const drips = ['Cast_L', 'Cast_R', 'Head', 'Hips'];
  const drip = pulse(0.055, (now) => {
    if (!fx.socket(now.id, drips[fx.rng.int(drips.length)], spot)) return;
    fx.particles.put({
      x: spot.x + fx.rng.range(-0.18, 0.18), y: spot.y - 0.1, z: spot.z + fx.rng.range(-0.18, 0.18), v: [0, -0.4, 0], gravity: 9, align: 'velocity', cell: 'drop', size: fx.rng.range(0.13, 0.2), thin: 0.7,
      life: 0.42, floor: at.y + 0.06, hex: '#F4FBF6', to: TIDE.core, bright: 1.35, erode: 0, imp: 3,
    });
  });
  const ripple = pulse(0.45, () => fx.ring.pulse({ x: at.x, z: at.z, r: [0.15, 0.78], width: [0.05, 0.025], life: 0.6, hex: TIDE.core, alpha: 0.7, ease: 1.4 }));
  return {
    update(now, dt) {
      if (!fx.feet(now.id, at)) return;
      Object.assign(pool, { x: at.x, z: at.z });
      Object.assign(rim, { x: at.x, z: at.z });
      wet.set(pool);
      foam.set(rim);
      drip(dt, now);
      ripple(dt);
    },
    end() {
      wet.end();
      foam.end();
      fx.decal.look({ x: pool.x, z: pool.z, r: 0.8, mask: 'splash', hex: '#12302C', to: '#1E4A42', alpha: 0.7, life: 1.5 });
    },
  };
};

export function register(vfx) {
  vfx.register('status:chill', { travel: chill });
  vfx.register('status:frozen', { travel: frozen });
  vfx.register('status:burn', { travel: burn });
  vfx.register('status:charge', { travel: charge });
  vfx.register('status:soaked', { travel: soaked });
}
