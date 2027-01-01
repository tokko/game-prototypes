// The five shifts (VISUAL 5.3): 0.7 s in which the old element is drained and the new one breaks out,
// each with a silhouette of its own. Also what the hands and feet of an attuned wolf give off (5.2).
import { elements } from '../../data/elements.js';
import { coldMist, embers, FLAME, flame, ICE, lightning, lightPool, scorchTree, sparks, VOLT } from './common.js';

const TURN = Math.PI * 2;
const STONE = elements.stone.palette;
const VOID = elements.void.palette;
const HANDS = ['Cast_L', 'Cast_R'];
const at = { x: 0, y: 0, z: 0 };
const chest = { x: 0, y: 0, z: 0 };
const feet = { x: 0, y: 0, z: 0 };

/** The old element runs up the arms into the chest. */
function drain(fx, id, from) {
  const { signal, palette } = elements[from];
  if (!fx.socket(id, 'Cast_Chest', chest)) return;
  for (const hand of HANDS) {
    fx.socket(id, hand, at);
    fx.particles.burst({
      n: 12, imp: 3, x: at.x, y: at.y, z: at.z, spread: 0.18, pull: [chest.x, chest.y, chest.z], bow: [0.05, 0.25], cell: from === 'frost' || from === 'stone' ? 'shard' : from === 'storm' ? 'spark' : 'dab',
      size: [0.07, 0.16], end: 0.4, life: [0.09, 0.17], hex: signal, to: palette.core, bright: 1.7,
    });
  }
}

/** Ready: a ring of 0.6 m beats at both hands. */
function ready(fx, id, to) {
  const { signal, palette } = elements[to];
  for (const hand of HANDS) {
    if (!fx.socket(id, hand, at)) continue;
    fx.cards.put({ x: at.x, y: at.y, z: at.z, cell: 'ring', size: 0.25, end: 5, life: 0.2, hex: palette.core, to: signal, bright: 1.8, erode: 0.5, imp: 4 });
    fx.cards.put({ x: at.x, y: at.y, z: at.z, cell: 'glow', size: 1, end: 1.4, life: 0.16, hex: signal, bright: 1.5, add: 1, erode: 0, imp: 3 });
  }
  if (fx.feet(id, feet)) lightPool(fx, feet.x, feet.z, 1.8, signal, 0.3, 0.45);
}

/**
 * Runs a list of [time, function] marks over the shift, and `every(t, dt)` each frame. What a shift
 * holds is let go in `end`.
 */
function timeline(fx, view, marks, every, end) {
  const { from, to } = view.shift;
  let done = 0;
  let t = 0;
  const all = [[0, () => drain(fx, view.id, from)], ...marks, [0.25, () => ready(fx, view.id, to)]].sort((a, b) => a[0] - b[0]);
  return {
    update(next, dt) {
      if (next.shift) t = fx.now - next.shift.t0;
      else t += dt;
      while (done < all.length && t >= all[done][0]) all[done++][1]();
      if (dt > 0) every?.(t, dt);
    },
    end: () => end?.(),
  };
}

const frost = (fx, e, view) => {
  const { id } = view;
  const needles = [];
  const dir = [0, 0, 0];
  let turn = 0;
  return timeline(fx, view, [
    [0.1, () => {
      fx.socket(id, 'Cast_Chest', chest);
      fx.cards.put({ ...chest, cell: 'glow', size: 0.6, end: 3, life: 0.16, hex: ICE.body, bright: 1.6, add: 1, erode: 0, imp: 3 });
    }],
    [0.25, () => {
      fx.feet(id, feet);
      fx.socket(id, 'Cast_Chest', chest);
      turn = view.yaw + Math.PI / 6;
      fx.ring.pulse({ x: feet.x, y: chest.y, z: feet.z, level: true, style: 'hex', r: [0.35, 1.5], width: [0.24, 0.42], ease: 4, life: 0.36, hex: '#CFEAFF', to: '#FFFFFF', bright: 1.15, erode: 0.5 });
      fx.ring.pulse({ x: feet.x, y: chest.y, z: feet.z, level: true, style: 'shock', r: [0.3, 1.75], width: [0.5, 0.05], ease: 4, life: 0.24, hex: '#FFFFFF', to: ICE.body, bright: 1.6 });
      for (let i = 0; i < 6; i++) needles.push(fx.solids.hold({ shape: 'spike', hex: i % 2 ? '#D2ECFF' : ICE.core, bright: 1.3 }));
      coldMist(fx, feet.x, feet.z, 1.2, 0.5);
      fx.decal.look({ x: feet.x, z: feet.z, r: 1.2, mask: 'star', hex: '#F2FAFF', to: ICE.body, bright: 1.1, grow: 0.1, life: 1.6, alpha: 0.85 });
    }],
    [0.56, () => {
      needles.forEach((n, i) => {
        const a = turn + (i / 6) * TURN;
        n?.end();
        fx.particles.burst({
          n: 5, imp: 3, x: feet.x + Math.sin(a) * 0.9, y: chest.y, z: feet.z + Math.cos(a) * 0.9, line: [Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7], cell: ['flake', 'shard'], size: [0.05, 0.12],
          life: [0.5, 0.9], gravity: 3.4, speed: 0.4, hex: ICE.core, to: ICE.body, bright: 1.4, spin: [-3, 3],
        });
      });
      needles.length = 0;
      fx.socket(id, 'Head', at);
      fx.cards.burst({ n: 2, imp: 2, x: at.x + Math.sin(view.yaw) * 0.3, y: at.y, z: at.z + Math.cos(view.yaw) * 0.3, cell: 'puff', size: [0.14, 0.22], end: 2, life: [0.4, 0.6], dir: [Math.sin(view.yaw), -0.5, Math.cos(view.yaw)], cone: 0.1, speed: 1.6, drag: 2.5, hex: '#EAF4FF', to: '#B9D2EC', alpha: 0.6 });
    }],
  ], (t) => {
    if (!needles.length) return;
    // Out in a tenth of a second, then dead still.
    fx.feet(id, feet);
    const k = 1 - (1 - Math.min(1, (t - 0.25) / 0.1)) ** 3;
    needles.forEach((n, i) => {
      const a = turn + (i / 6) * TURN;
      dir[0] = Math.sin(a);
      dir[1] = 0.12;
      dir[2] = Math.cos(a);
      n?.set(feet.x + dir[0] * (0.35 + 0.55 * k), chest.y, feet.z + dir[2] * (0.35 + 0.55 * k), dir, [0.6, 0.85 * Math.min(1, k * 1.5), 0.6]);
    });
  }, () => needles.forEach((n) => n?.end()));
};

const fire = (fx, e, view) => {
  const { id } = view;
  const strands = [];
  let shed = 0;
  return timeline(fx, view, [
    [0.1, () => {
      for (let i = 0; i < (fx.low ? 2 : 3); i++) strands.push(fx.ribbon.take({ style: 'flame', hex: i ? FLAME.body : '#FFD27A', to: FLAME.deep, bright: 1.9, erode: 0.85 }));
      fx.socket(id, 'Cast_R', at);
      fx.cards.put({ ...at, cell: 'glow', size: 1.2, end: 2, life: 0.2, hex: FLAME.body, bright: 1.4, add: 1, erode: 0, imp: 3 });
    }],
    [0.25, () => {
      fx.feet(id, feet);
      fx.ring.pulse({ x: feet.x, z: feet.z, style: 'flames', r: [0.3, 1.5], width: [0.7, 0.2], life: 0.4, hex: '#FFC56A', to: FLAME.deep, bright: 1.7, erode: 0.8 });
    }],
    [0.55, () => {
      strands.forEach((s) => s?.release(0.12));
      strands.length = 0;
      fx.socket(id, 'Head', at);
      embers(fx, at.x, at.y, at.z, 26, 0.5, 2.6, 3);
    }],
  ], (t, dt) => {
    if (!strands.length) return;
    fx.feet(id, feet);
    // A column that twists up from the chest to 2.2 m and past the raised fist.
    const rise = Math.min(1, (t - 0.1) / 0.18);
    strands.forEach((s, n) => {
      for (let i = 0; i < 20; i++) {
        const u = i / 19;
        const a = n * (TURN / strands.length) + u * 5.2 - t * 15;
        const r = 0.5 * (1 - u * 0.5) + 0.07 * Math.sin(u * 12 + t * 40);
        s?.set(i, feet.x + Math.sin(a) * r, feet.y + 0.75 + (view.h * 0.8) * u * rise, feet.z + Math.cos(a) * r, 0.26 * Math.sin(Math.PI * (0.1 + u * 0.88)));
      }
    });
    fx.light.glow(feet.x, feet.y + 2.7, feet.z, FLAME.body, 13 + 4 * fx.rng.next(), 8);
    for (shed += dt * 70; shed >= 1; shed--) {
      const a = fx.rng.next() * TURN;
      const r = 0.45;
      fx.particles.put({
        x: feet.x + Math.sin(a) * r, y: feet.y + fx.rng.range(0.7, 1.9), z: feet.z + Math.cos(a) * r, v: [Math.cos(a) * 1.4, fx.rng.range(3, 5.5), -Math.sin(a) * 1.4], align: 'velocity',
        cell: ['tongue', 'curl', 'plume'], size: fx.rng.range(0.4, 0.85), thin: 0.8, end: 0.5, life: fx.rng.range(0.2, 0.34), hex: '#ffffff', to: FLAME.deep, bright: 1.6, imp: 3,
      });
      embers(fx, feet.x, feet.y + 1.4, feet.z, 1, 0.5, 3, 2);
    }
  }, () => strands.forEach((s) => s?.end()));
};

const storm = (fx, e, view) => {
  const { id } = view;
  const points = new Float32Array(72);
  const race = () => {
    // The coat jumps in four steps; each one sends arcs over the body.
    const count = fx.avatars.get(id)?.bonePoints(points) ?? 0;
    for (let i = 0; i < 3 && count > 1; i++) {
      const a = fx.rng.int(count) * 3;
      const b = fx.rng.int(count) * 3;
      if (a === b) continue;
      const out = 0.16;
      lightning(fx, points[a] + fx.rng.range(-out, out), points[a + 1], points[a + 2] + fx.rng.range(-out, out), points[b] + fx.rng.range(-out, out), points[b + 1], points[b + 2] + fx.rng.range(-out, out),
        { width: 0.032, forks: 2, kinks: 7, jag: 0.12, life: 0.05, after: 0.12 });
    }
    if (count) sparks(fx, points[0], points[1] - 0.5, points[2], 5, 4);
  };
  return timeline(fx, view, [
    [0.12, () => {
      if (!fx.socket(id, 'Cast_R', at)) return;
      fx.feet(id, feet);
      const top = Math.max(at.y, feet.y + view.h * 1.2);
      lightning(fx, at.x + 1.6, top + 11, at.z - 1, at.x, top, at.z, { width: 0.1, kinks: 16, forks: 6, jag: 0.05, life: 0.07, after: 0.26 });
      lightning(fx, at.x, top, at.z, feet.x, feet.y + 1.2, feet.z, { width: 0.06, kinks: 6, forks: 2, life: 0.07, after: 0.2 });
      fx.cards.put({ x: at.x, y: top, z: at.z, cell: 'glow', size: fx.low ? 2.6 : 4.5, end: 1.1, life: 0.12, hex: VOLT.accent, bright: fx.low ? 1 : 1.8, add: 1, erode: 0, imp: 4 });
      fx.screen.flash('white', 1);
      sparks(fx, at.x, top, at.z, 22, 8, 3);
      lightPool(fx, feet.x, feet.z, 3, VOLT.body, 0.2, 0.9);
      scorchTree(fx, feet.x, feet.z, 1, 1.4);
    }],
    ...[0.25, 0.32, 0.39, 0.46].map((t) => [t, race]),
    [0.6, race],
  ]);
};

const stone = (fx, e, view) => {
  const { id } = view;
  const N = fx.low ? 6 : 8;
  let shards = [];
  const dir = [0, 0, 0];
  const goal = { x: 0, y: 0, z: 0 };
  const targets = ['Cast_L', 'Cast_R', 'Cast_Chest', 'Hips'];
  return timeline(fx, view, [
    [0.1, () => {
      shards = Array.from({ length: N }, (_, i) => fx.solids.hold({ shape: i % 3 ? 'slab' : 'wedge', hex: i % 2 ? STONE.body : '#A3937F', bright: 1 }));
      fx.feet(id, feet);
      fx.decal.look({ x: feet.x, z: feet.z, r: 1.3, mask: 'cracks', hex: '#2F2A2C', to: STONE.core, alpha: 0.9, grow: 0.08, life: 2.2 });
      fx.particles.burst({ n: 14, imp: 2, x: feet.x, y: feet.y + 0.1, z: feet.z, disc: 1.1, cell: 'shard', size: [0.04, 0.1], life: [0.3, 0.5], up: [1.5, 3], gravity: 12, hex: STONE.accent, to: STONE.deep });
    }],
    [0.36, () => {
      shards.forEach((s) => s?.end());
      shards = [];
      fx.feet(id, feet);
      fx.socket(id, 'Cast_Chest', chest);
      fx.screen.shake('small');
      fx.solids.chunks({ shape: 'rock', n: 12, imp: 3, x: chest.x, y: chest.y - 0.2, z: chest.z, spread: 0.45, speed: [2, 4.5], up: [0.5, 2.5], size: [0.07, 0.17], hex: [STONE.body, STONE.deep, '#A3937F'], life: [0.6, 1.2] });
      fx.ring.pulse({ x: feet.x, z: feet.z, style: 'shock', r: [0.4, 2], width: [0.8, 0.3], life: 0.45, hex: '#D8C6A4', to: '#8A7A66', erode: 0.9 });
      fx.cards.burst({ n: 9, imp: 3, x: feet.x, y: feet.y + 0.25, z: feet.z, disc: 0.6, radial: [2.5, 4], drag: 3, cell: ['dust', 'puff'], size: [0.6, 1], end: 1.7, life: [0.45, 0.8], hex: STONE.accent, to: '#7A6C5C', bright: 0.95, erode: 1 });
      fx.cards.put({ ...chest, cell: 'glow', size: 1.8, life: 0.14, hex: STONE.core, bright: 0.9, add: 1, erode: 0, imp: 2 });
    }],
    [0.58, () => {
      if (!fx.socket(id, 'Cast_Chest', chest)) return;
      fx.cards.burst({ n: 3, imp: 1, x: chest.x, y: chest.y - 0.2, z: chest.z, spread: 0.4, cell: 'dust', size: [0.3, 0.5], end: 1.5, life: [0.5, 0.8], gravity: 1.5, hex: STONE.accent, to: '#7A6C5C' });
    }],
  ], (t) => {
    if (!shards.length) return;
    fx.feet(id, feet);
    // A heave of 0.5 m, a held moment, then inwards.
    const heave = 1 - (1 - Math.min(1, (t - 0.1) / 0.12)) ** 2;
    const slam = Math.max(0, Math.min(1, (t - 0.27) / 0.085)) ** 2;
    shards.forEach((s, i) => {
      const a = (i / shards.length) * TURN + 0.2;
      fx.socket(id, targets[i % targets.length], goal);
      const x = feet.x + Math.sin(a) * 1.05;
      const z = feet.z + Math.cos(a) * 1.05;
      const y = fx.ground(x, z) - 0.35 + 0.95 * heave;
      dir[0] = Math.sin(a) * 0.4 * (1 - slam) + Math.sin(i * 3) * 0.15;
      dir[1] = 1;
      dir[2] = Math.cos(a) * 0.4 * (1 - slam) + Math.cos(i * 5) * 0.15;
      const size = 0.42 + 0.12 * (i % 3);
      s?.set(x + (goal.x - x) * slam, y + (goal.y - 0.2 - y) * slam, z + (goal.z - z) * slam, dir, [size * 0.95, size * 1.35, size * 1.6], a);
    });
  }, () => shards.forEach((s) => s?.end()));
};

const voidShift = (fx, e, view) => {
  const { id } = view;
  let dark = null;
  const state = { pattern: 'sphere', hex: '#0E0816', line: '#0E0816', fill: 1, strength: 0.3, h: 6, r: 3 };
  return timeline(fx, view, [
    [0.08, () => {
      dark = fx.shell.take();
      if (!fx.socket(id, 'Cast_R', at)) return;
      fx.feet(id, feet);
      fx.particles.burst({ n: 12, imp: 4, x: at.x, y: at.y, z: at.z, spread: 2.6, pull: [at.x, at.y, at.z], bow: [0.1, 0.5], cell: 'dab', size: [0.08, 0.13], end: 0.4, life: [0.1, 0.19], hex: '#FFFFFF', to: VOID.accent, bright: 2 });
      fx.ring.pulse({ x: feet.x, z: feet.z, r: [3, 0.4], width: [0.04, 0.12], life: 0.16, hex: '#FFFFFF', to: VOID.body, bright: 1.4, ease: 1 });
    }],
    [0.22, () => {
      if (!fx.socket(id, 'Cast_R', at)) return;
      fx.cards.put({ ...at, cell: 'dab', size: 1.05, life: 0.07, hex: '#050208', bright: 0.4, erode: 0, imp: 4 });
      fx.cards.put({ ...at, cell: 'ring', size: 1.15, end: 1.05, life: 0.075, hex: '#FFFFFF', bright: 2.2, erode: 0, imp: 4 });
    }],
    [0.3, () => {
      fx.socket(id, 'Cast_Chest', chest);
      fx.feet(id, feet);
      // The dark runs out over him like ink in water.
      fx.cards.burst({ n: 8, imp: 3, x: chest.x, y: chest.y, z: chest.z, spread: 0.3, cell: ['wisp', 'puff'], size: [0.5, 0.9], end: 1.8, life: [0.3, 0.5], speed: [0.8, 1.8], drag: 3, hex: '#1A0F28', to: '#3B1E5C', dim: 1.2, erode: 1 });
      fx.decal.look({ x: feet.x, z: feet.z, r: 1.3, mask: 'blot', hex: '#0B0612', to: '#2A1740', alpha: 0.85, grow: 0.2, life: 1.6 });
    }],
    [0.55, () => {
      if (!fx.socket(id, 'Head', at)) return;
      fx.particles.burst({ n: 14, imp: 3, x: at.x, y: at.y, z: at.z, spread: 0.45, cell: 'dab', size: [0.05, 0.1], end: 0.3, life: [0.6, 1.1], up: [0.8, 1.8], hex: VOID.accent, to: VOID.body, bright: 1.6 });
    }],
  ], (t) => {
    if (!dark || !fx.feet(id, feet)) return;
    state.x = feet.x;
    state.y = feet.y - 1.8;
    state.z = feet.z;
    state.strength = 0.34 * Math.min(1, (t - 0.08) / 0.1) * Math.max(0, 1 - Math.max(0, t - 0.3) / 0.15);
    dark.set(state);
    if (t > 0.45) {
      dark.end();
      dark = null;
    }
  }, () => dark?.end());
};

// ---- What hands and feet give off while an element is worn ---------------------------------------

const HAND = {
  frost(fx, p, dt) {
    if (fx.rng.next() < dt * 5) fx.particles.put({ x: p.x, y: p.y, z: p.z, v: [0, -0.35, 0], cell: 'dust', size: 0.16, end: 2, life: 0.4, hex: '#EAF4FF', to: '#C4DCF4', alpha: 0.4, appear: 0.2, imp: 1 });
    if (fx.rng.next() < dt * 1.4) fx.particles.put({ x: p.x, y: p.y + 0.05, z: p.z, cell: 'flake', size: 0.2, life: 0.12, hex: '#FFFFFF', bright: 1.8, imp: 1 });
  },
  fire(fx, p, dt) {
    if (fx.rng.next() < dt * 15) fx.particles.put({ x: p.x, y: p.y, z: p.z, v: [0, 0.9, 0], cell: ['tongue', 'curl'], align: 'up', turn: 0, pivot: 0.7, size: fx.rng.range(0.2, 0.34), end: 0.5, thin: 0.8, life: 0.22, hex: '#ffffff', to: FLAME.deep, bright: 1.5, imp: 1 });
  },
  storm(fx, p, dt) {
    if (fx.rng.next() < dt * 6) lightning(fx, p.x - 0.1, p.y - 0.06, p.z, p.x + fx.rng.range(-0.16, 0.16), p.y + 0.14, p.z + fx.rng.range(-0.16, 0.16), { width: 0.013, kinks: 5, forks: 0, jag: 0.22, life: 0.04, after: 0.06 });
  },
  stone(fx, p, dt) {
    if (fx.rng.next() < dt * 6) fx.particles.put({ x: p.x, y: p.y, z: p.z, cell: 'shard', size: fx.rng.range(0.025, 0.05), life: 0.45, gravity: 6, hex: STONE.accent, to: STONE.deep, imp: 1 });
  },
  void(fx, p, dt) {
    if (fx.rng.next() < dt * 7) fx.particles.put({ x: p.x + fx.rng.range(-0.2, 0.2), y: p.y + fx.rng.range(-0.2, 0.2), z: p.z, pull: [p.x, p.y, p.z], bow: 0.05, cell: 'dab', size: 0.04, end: 0.4, life: 0.35, hex: VOID.accent, to: VOID.body, bright: 1.4, imp: 1 });
  },
};

/** Called every frame for whoever wears an element; `old` is what the hands still carry in Afterglow. */
export function handGlow(fx, id, element, old, dt) {
  const give = HAND[old ?? element];
  if (!give || dt <= 0) return;
  for (const hand of HANDS) if (fx.socket(id, hand, at)) give(fx, at, dt);
}

/** The border has reached the claw tips: a puff of the old element and Afterglow is over. */
export function afterglowEnds(fx, id, old) {
  const { signal, palette } = elements[old];
  for (const hand of HANDS) {
    if (!fx.socket(id, hand, at)) continue;
    fx.particles.burst({ n: 7, x: at.x, y: at.y, z: at.z, cell: old === 'fire' ? 'spark' : old === 'frost' || old === 'stone' ? 'shard' : 'dab', size: [0.05, 0.11], end: 0.4, life: [0.2, 0.4], speed: [0.8, 2.2], drag: 3, hex: palette.core, to: signal, bright: 1.6 });
  }
}

const PRINT = {
  frost: (fx, e) => fx.decal.look({ x: e.x, z: e.z, r: 0.2, mask: 'star', hex: '#F2FAFF', to: ICE.body, life: 1.5, grow: 0.05 }),
  fire(fx, e) {
    fx.decal.look({ x: e.x, z: e.z, r: 0.2, mask: 'blot', hex: '#170C0C', to: FLAME.body, heat: 1, life: 1.2 });
    flame(fx, e.x, e.y, e.z, 0.22, 0.3, 1);
  },
  storm: (fx, e) => fx.decal.look({ x: e.x, z: e.z, r: 0.22, mask: 'tree', hex: '#FFF3A0', to: VOLT.deep, bright: 1.6, life: 0.12, fade: 0.05 }),
  stone(fx, e) {
    fx.decal.look({ x: e.x, z: e.z, r: 0.25, mask: 'cracks', hex: '#2F2A2C', to: STONE.accent, alpha: 0.8, life: 1.6 });
    fx.particles.burst({ n: 3, imp: 1, x: e.x, y: e.y + 0.03, z: e.z, cell: 'shard', size: 0.04, life: 0.3, up: [1, 2], speed: 0.6, gravity: 10, hex: STONE.accent, to: STONE.deep });
  },
  void: (fx, e) => fx.decal.look({ x: e.x, z: e.z, r: 0.24, mask: 'blot', hex: '#07030C', to: '#2A1740', life: 0.8, alpha: 0.85 }),
};

const footstep = {
  impact(fx, e) {
    const view = fx.actor(e.actor);
    // Prints are for the wolf and only where they do not push out what matters more.
    if (view?.kind === 'wolf' && fx.budget.load < 0.7) PRINT[e.element ?? view.element]?.(fx, e);
  },
};

export function register(vfx) {
  vfx.register('shift:frost', { travel: frost });
  vfx.register('shift:fire', { travel: fire });
  vfx.register('shift:storm', { travel: storm });
  vfx.register('shift:stone', { travel: stone });
  vfx.register('shift:void', { travel: voidShift });
  vfx.register('event:footstep', footstep);
}
