// Wards (VISUAL 6): a shell that fills from the feet to the crown, a fill line and a ring on the
// ground. One handle per actor reads everything from the snapshot; events add ripples, strips and
// the break.
import { damp } from '../../core/math.js';
import { elements } from '../../data/elements.js';
import { palette } from '../../data/palette.js';
import { FLAME, ICE, lightning, lightPool, VOLT } from './common.js';

const TURN = Math.PI * 2;
const SIZE = { wolf: [0.9, 2.7], minotaur: [1.2, 3.2], naga: [1.1, 2.6], heron: [0.7, 2.9] };
const POINTS_PER_BAND = 5;
const STONE = elements.stone.palette;
const SLABS = 8;
const FRIEND = palette.ring.friend;
const FOE = palette.ring.foe;
const MANA = palette.mana;
const chest = { x: 0, y: 0, z: 0 };
const broken = { x: 0, y: 0, z: 0 };

/** Radius and height of the shell around an actor. */
function sizeOf(view) {
  return SIZE[view.kind] ?? [view.r * 1.15 + 0.42, view.h * 1.15 + 0.35];
}

function open(fx, e, view) {
  const [radius, height] = sizeOf(view);
  const foe = view.side === 'ashen';
  const shell = fx.shell.take();
  const slabs = [];
  const ground = { x: 0, z: 0, r: radius, width: foe ? 0.1 : 0.06, hex: foe ? FOE : FRIEND, bright: foe ? 1.5 : 1.25, toothEvery: foe ? 0.2 : 0, tooth: foe ? 0.08 : 0, arc: 0, from: 0, rest: 0.15, alpha: 1 };
  const ring = fx.ring.hold(ground);
  const o = { h: height, r: radius, pattern: view.ward.element, hex: '#ffffff', hit: [0, 0, 1], hitAge: 9, bands: Math.max(1, Math.round(view.ward.max / POINTS_PER_BAND)), still: false, fill: 0, old: 0 };
  const dir = [0, 1, 0];
  const at = { x: 0, y: 0, z: 0 };
  let level = view.ward.v / view.ward.max;
  let strength = 0.06;
  let line = 0.25;
  let ghost = 0;
  let peel = -1;
  let hitAt = -9;
  let sealedAt = -9;
  let struck = false;
  let feed = 0;
  let drip = 0;

  return {
    update(now, dt, fighting) {
      const { ward } = now;
      if (!fx.feet(now.id, at)) return;
      const share = ward.max > 0 ? ward.v / ward.max : 0;
      if (!struck) ghost = share;
      struck = fx.now - hitAt < 0.4;
      level = share < level ? damp(level, share, 40, dt) : damp(level, share, 18, dt);
      if (Math.abs(level - share) < 0.002) level = share;
      const { element } = ward;
      const colours = elements[element] ?? elements.frost;
      const lit = fighting || ward.committing;
      strength = damp(strength, lit ? (fx.low ? 0.22 : 0.18) : 0.06, 10, dt);
      line = damp(line, lit ? 0.75 : 0.25, 10, dt);
      const sealed = Math.max(0, 1 - (fx.now - sealedAt) / 0.25);

      o.x = at.x;
      o.y = at.y - 0.1;
      o.z = at.z;
      o.pattern = element;
      o.fill = level;
      o.still = fx.low;
      o.hex = colours.signal;
      o.strength = strength * (element === 'void' ? 2.4 : 1) + sealed * 0.4;
      o.line = foe ? '#E8485A' : colours.pale;
      o.lineStrength = level > 0.01 ? Math.min(1, line + (ward.committing ? 0.4 : 0) + sealed) : 0;
      o.hitAge = fx.now - hitAt;
      o.old = ghost;
      o.oldStrength = struck && ghost > level + 0.01 ? 0.8 * (1 - (fx.now - hitAt) / 0.4) : 0;
      o.peel = peel >= 0 && fx.now - peel < 0.45 ? 0.15 + (fx.now - peel) * 1.4 : 0;
      o.swell = sealed * 0.03;
      o.alpha = level > 0.004 || o.oldStrength > 0 ? 1 : 0;
      shell?.set(o);

      // Stone wears real plates: as many as the fill has reached.
      if (element === 'stone' && level > 0.02) plates(now, colours);
      else if (slabs.length) drop();

      ground.x = at.x;
      ground.z = at.z;
      ground.from = now.yaw + Math.PI;
      if (fx.now < ward.lockUntil) {
        // Locked: grey and dashed, with a sweep that closes until it may be filled again.
        const left = (ward.lockUntil - fx.now) / fx.data.tuning.ward.lockAfterBreak;
        Object.assign(ground, { hex: '#8A8680', bright: 1, dash: 0.14, gap: 0.1, arc: (1 - left) * TURN, rest: 0.4, alpha: 0.9 });
      } else {
        Object.assign(ground, { hex: foe ? FOE : FRIEND, bright: foe ? 1.5 : 1.25, dash: 0, gap: 0, arc: share > 0.999 ? 7 : share * TURN, rest: 0.15, alpha: lit || share === 0 ? 1 : 0.8 });
      }
      ring.set(ground);
      if (dt <= 0) return;
      if (ward.committing && share < 1) commit(now, dt);
      else if (ward.leaking && level > 0.02) leak(dt);
    },

    event(e2) {
      if (!fx.feet(e2.actor, at)) return;
      if (e2.type === 'ward.full') {
        sealedAt = fx.now;
        const y = at.y + height * 0.97;
        fx.cards.put({ x: at.x, y, z: at.z, cell: 'glow', size: 1.4, end: 1.5, life: 0.25, hex: foe ? FOE : elements[o.pattern].pale, bright: 1.4, add: 1, erode: 0, imp: 3 });
        fx.ring.pulse({ x: at.x, z: at.z, y, level: true, r: [0.7 * radius, 0.05], width: 0.07, life: 0.22, hex: elements[o.pattern].pale, bright: 1.7 });
        fx.ring.pulse({ x: at.x, z: at.z, r: [radius, radius * 1.6], width: [0.2, 0.03], life: 0.35, hex: foe ? FOE : FRIEND, bright: 1.6, delay: 0.08 });
      } else if (e2.type === 'ward.hit') {
        const src = fx.actor(e2.src);
        const ax = (src?.x ?? e2.x) - at.x;
        const az = (src?.z ?? e2.z) - at.z;
        const flat = Math.hypot(ax, az) || 1;
        const up = Math.max(-0.6, Math.min(0.5, (e2.y - at.y) / height * 2 - 1));
        const wide = Math.sqrt(1 - up * up);
        o.hit = [(ax / flat) * wide, up, (az / flat) * wide];
        hitAt = fx.now;
        struck = true;
        if (e2.stripped) peel = fx.now;
        fx.recipe(`ward:${o.pattern}`).impact(fx, { ...e2, x: at.x + o.hit[0] * radius, y: at.y + height * (0.5 + up * 0.5), z: at.z + o.hit[2] * radius, dx: o.hit[0], dy: up, dz: o.hit[2], foe });
      }
    },

    end() {
      shell?.end();
      ring.end();
      drop();
    },
  };

  function plates(now, colours) {
    const wanted = fx.low ? 6 : SLABS;
    while (slabs.length < wanted) slabs.push(fx.solids.hold({ shape: 'slab', hex: slabs.length % 2 ? STONE.body : '#A3937F', bright: 1.05 }));
    slabs.forEach((slab, i) => {
      const a = (i / wanted) * TURN + fx.now * 0.3 * TURN;
      const high = 0.06 + 0.7 * ((i * 3) % wanted) / wanted;
      const shown = Math.min(1, Math.max(0, (level - high) * 5));
      const belly = Math.sin(Math.PI * Math.min(1, high + 0.2)) * 0.25 + 0.75;
      dir[0] = Math.sin(a) * 0.12;
      dir[1] = 1;
      dir[2] = Math.cos(a) * 0.12;
      const size = 0.62 * shown * (height / 2.7);
      slab?.set(at.x + Math.sin(a) * radius * belly, at.y + high * height + (1 - shown) * -0.2, at.z + Math.cos(a) * radius * belly, dir, [size * 0.72, size * 1.35, size], a);
    });
  }

  function drop() {
    for (const slab of slabs) slab?.end();
    slabs.length = 0;
  }

  /** Mana runs from the chest down to the feet and in at the fill line. */
  function commit(now, dt) {
    fx.socket(now.id, 'Cast_Chest', chest);
    for (feed += dt * (fx.low ? 26 : 60); feed >= 1; feed--) {
      const a = fx.now * 9 + fx.rng.int(3) * (TURN / 3);
      const y = at.y + level * height;
      fx.particles.put({
        x: chest.x, y: chest.y, z: chest.z, pull: [at.x + Math.sin(a) * radius * 0.92, y, at.z + Math.cos(a) * radius * 0.92], bow: fx.rng.range(0.4, 0.8), cell: 'dab',
        size: fx.rng.range(0.05, 0.1), end: 0.6, life: fx.rng.range(0.22, 0.34), hex: MANA.pale, to: MANA.signal, bright: 1.8, add: 0.3, imp: 3,
      });
    }
  }

  function leak(dt) {
    drip += dt;
    if (drip < 1) return;
    drip = 0;
    const a = fx.rng.next() * TURN;
    fx.particles.put({ x: at.x + Math.sin(a) * radius * 0.8, y: at.y + level * height, z: at.z + Math.cos(a) * radius * 0.8, cell: 'drop', size: 0.12, thin: 0.6, align: 'up', turn: 0, gravity: 6, life: 0.6, hex: elements[o.pattern].pale, bright: 1.6, add: 0.3, floor: at.y, imp: 2 });
  }
}

/** Pieces of the pattern: `flying` for a hit (few, along `dir`) and for the break (all around). */
const PIECES = {
  frost: { cell: 'shard', hex: ICE.core, to: ICE.body, solid: 'splinter' },
  fire: { cell: ['curl', 'tongue'], hex: '#ffffff', to: FLAME.deep, gravity: -2, align: 'velocity' },
  storm: { cell: 'spark', hex: VOLT.accent, to: VOLT.body, align: 'velocity', thin: 2 },
  stone: { cell: 'shard', hex: STONE.accent, to: STONE.deep, solid: 'slab' },
  void: { cell: 'dab', hex: elements.void.palette.accent, to: elements.void.palette.body },
  tide: { cell: 'drop', hex: elements.tide.palette.core, to: elements.tide.palette.body, gravity: 13, align: 'velocity' },
  lifedeath: { cell: 'quill', hex: '#FFF6DC', to: '#E8DCC0', gravity: 1.5 },
};

function chips(fx, element, e) {
  const p = PIECES[element];
  fx.particles.burst({
    n: e.stripped ? 20 : 12, imp: 3, x: e.x, y: e.y, z: e.z, spread: 0.25, dir: [e.dx, 0.35 + e.dy * 0.5, e.dz], cone: 0.4, speed: [2.5, 6], drag: 2, gravity: p.gravity ?? 5, cell: p.cell,
    size: element === 'lifedeath' || element === 'fire' ? [0.2, 0.42] : [0.08, 0.22], align: p.align, thin: p.thin, life: [0.25, 0.5], hex: p.hex, to: p.to, bright: 1.5, spin: [-4, 4],
  });
  fx.cards.put({ x: e.x, y: e.y, z: e.z, cell: 'glow', size: 0.9, end: 1.7, life: 0.12, hex: elements[element].signal, bright: 1.3, add: 1, erode: 0, imp: 3 });
  if (!e.stripped) return;
  // Long vertical strips peel away instead of a ripple.
  for (let i = 0; i < 5; i++) {
    const side = fx.rng.range(-0.6, 0.6);
    fx.particles.put({ x: e.x + e.dz * side, y: e.y + fx.rng.range(-0.4, 0.4), z: e.z - e.dx * side, v: [e.dx * 2.4, 0.5, e.dz * 2.4], drag: 2, gravity: 3, cell: 'quill', align: 'up', turn: [-0.3, 0.3], size: 1, thin: 0.6, life: 0.5, spin: [-2, 2], hex: elements[element].signal, bright: 1.4, imp: 3 });
  }
}

const ward = (element) => ({ travel: open, impact: (fx, e) => chips(fx, element, e) });

/** Event `ward.break`: two white frames, then the shell flies apart as what it was made of. */
function burst(element) {
  return {
    impact(fx, e) {
      const view = fx.actor(e.actor);
      if (!view || !fx.feet(e.actor, broken)) return;
      const [radius, height] = sizeOf(view);
      const { signal, pale } = elements[element];
      const foe = view.side === 'ashen';
      const { x, y, z } = broken;
      const shell = fx.shell.take();
      const o = { x, y: y - 0.1, z, h: height, r: radius, pattern: element, hex: signal, line: pale, fill: 1, strength: 0.5, flash: 1, alpha: 1 };
      const folds = element === 'void';
      fx.handles.add({
        name: 'ward break', until: fx.now + (folds ? 0.2 : 0.075),
        update(dt, age) {
          o.flash = age < 0.03 ? 1 : folds ? 0 : 0.25;
          if (folds) {
            const k = Math.max(0.02, 1 - (age / 0.2) ** 2);
            o.h = height * k;
            o.r = radius * k;
            o.y = y + (height * (1 - k)) / 2;
          } else {
            o.swell = age * 2;
          }
          shell?.set(o);
        },
        end() {
          shell?.end();
          if (!folds) return;
          fx.cards.put({ x, y: y + height / 2, z, cell: 'ring', size: 0.4, end: 6, life: 0.2, hex: '#FFFFFF', to: signal, bright: 2, erode: 0.4, imp: 4 });
        },
      });
      fx.ring.pulse({ x, z, r: [radius, 3], width: [0.5, 0.06], style: 'shock', life: 0.42, hex: foe ? '#E8485A' : '#FFFFFF', to: foe ? FOE : FRIEND, bright: 1.6 });
      lightPool(fx, x, z, 3, signal, 0.3, 0.8);
      const p = PIECES[element];
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TURN + fx.rng.range(-0.2, 0.2);
        const h = fx.rng.range(0.12, 0.92);
        const wide = Math.sin(Math.PI * h) * radius;
        const sx = Math.sin(a);
        const sz = Math.cos(a);
        const px = x + sx * wide;
        const pz = z + sz * wide;
        const py = y + h * height;
        if (folds) {
          fx.particles.put({ x: x + sx * 2.2, y: py, z: z + sz * 2.2, pull: [x, y + height / 2, z], bow: 0.4, cell: 'dab', size: 0.12, end: 0.3, life: fx.rng.range(0.14, 0.24), hex: p.hex, to: p.to, bright: 1.6, imp: 4 });
          continue;
        }
        if (element === 'storm') {
          lightning(fx, px, py, pz, px + sx * 1.8, py + fx.rng.range(-0.6, 0.8), pz + sz * 1.8, { width: 0.04, kinks: 5, forks: 0, jag: 0.16, life: 0.05, after: 0.3 });
          if (i > 9) continue;
        }
        if (p.solid && i % 2 === 0) {
          fx.solids.chunks({ shape: p.solid, n: 1, imp: 4, x: px, y: py, z: pz, dir: [sx, 0.35, sz], cone: 0.15, speed: [4, 6.5], size: element === 'stone' ? [0.4, 0.62] : [0.3, 0.55], hex: element === 'stone' ? [STONE.body, '#A3937F'] : [ICE.core, ICE.body], bright: 1.15, life: element === 'stone' ? [0.9, 1.4] : [0.5, 0.8] });
        }
        const large = element === 'lifedeath' || element === 'fire';
        fx.particles.put({
          x: px, y: py, z: pz, v: [sx * fx.rng.range(4, 7), fx.rng.range(0.5, 3), sz * fx.rng.range(4, 7)], drag: 3.2, gravity: p.gravity ?? 6, cell: Array.isArray(p.cell) ? p.cell[i % 2] : p.cell, align: p.align ?? 'camera',
          thin: p.thin ?? 1, size: fx.rng.range(0.7, 1.2) * (large ? 0.75 : 0.42), end: 0.8, life: fx.rng.range(0.4, 0.6), spin: fx.rng.range(-5, 5), hex: p.hex, to: p.to, bright: 1.6, imp: 4,
        });
      }
      if (element === 'tide') {
        fx.particles.burst({ n: 40, imp: 3, x, y: y + height * 0.6, z, spread: radius, cell: 'drop', align: 'velocity', size: [0.08, 0.2], speed: [2, 5], up: [0, 2.5], gravity: 14, life: [0.4, 0.7], hex: p.hex, to: p.to, bright: 1.3 });
        fx.decal.look({ x, z, r: 1.6, mask: 'splash', hex: '#12302C', to: '#1E4A42', alpha: 0.7, life: 2.5, grow: 0.15 });
      }
      if (element === 'frost') fx.decal.look({ x, z, r: 1.5, mask: 'star', hex: '#F2FAFF', to: ICE.body, life: 1.8, grow: 0.06, alpha: 0.85 });
    },
  };
}

export function register(vfx) {
  for (const element of Object.keys(elements)) {
    vfx.register(`ward:${element}`, ward(element));
    vfx.register(`break:${element}`, burst(element));
  }
}
