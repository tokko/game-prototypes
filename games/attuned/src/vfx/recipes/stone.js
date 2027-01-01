// Stone (VISUAL 4.4, 7.4): real rock with weight. The ground warns, heaves, and what falls stays down.
// Nothing shines but the seams; a blow is told by dust, cracks and the camera.
import { Quaternion, Vector3 } from 'three';
import { elements } from '../../data/elements.js';

const TURN = Math.PI * 2;
const STONE = elements.stone.palette;
// Darker and colder than the straw it breaks out of, or it cannot be seen there.
const ROCK = ['#4A4652', '#57515C', '#3B3844'];
const SUNLIT = '#E0A060';
const DUST = '#A58062';
const DUST_OLD = '#745650';
const CONTACT = '#17111A';
const EARTH = [STONE.deep, '#4A3C30', '#6B5A48'];
const TURF = '#7D7136';
const SEAM = STONE.core;
const at = { x: 0, y: 0, z: 0 };

// ---- What all of them share --------------------------------------------------------------------

/** Dust that is thrown out low, lags behind and hangs. */
function dust(fx, x, z, n, size, speed, life = [0.8, 1.5], imp = 3) {
  fx.cards.burst({
    n, imp, x, y: fx.ground(x, z) + size * 0.3, z, disc: size * 0.3, radial: [speed * 0.6, speed], up: [0.3, 1.2], drag: 3.6, cell: ['dust', 'puff', 'billow'],
    size: [size * 0.6, size], end: 1.9, life, hex: DUST, to: DUST_OLD, bright: 1, alpha: 0.5, spin: [-0.4, 0.4], appear: 0.05, erode: 1,
  });
}

/** A wall of dust that runs outwards along a ring and is left behind by it. */
function dustRing(fx, x, z, r, n = 16) {
  const count = fx.budget.count(n, 3);
  const life = 0.9;
  for (let i = 0; i < count; i++) {
    const a = ((i + fx.rng.next() * 0.6) / count) * TURN;
    const size = r * fx.rng.range(0.3, 0.44);
    const speed = r * 2.6;
    fx.cards.put({
      x: x + Math.sin(a) * r * 0.25, y: fx.ground(x, z) + size * 0.3, z: z + Math.cos(a) * r * 0.25, v: [Math.sin(a) * speed, 0.7, Math.cos(a) * speed], drag: 3.8,
      cell: ['dust', 'puff'], size, end: 1.7, life: life * fx.rng.range(0.8, 1.5), hex: DUST, to: DUST_OLD, alpha: 0.5, spin: [-0.4, 0.4], erode: 1, imp: 3,
    });
  }
  fx.ring.pulse({ x, z, r: [0.3, r], width: [1.1, 0.35], style: 'shock', ease: 3, life: 0.42, hex: SUNLIT, to: DUST, bright: 1, alpha: 0.6, erode: 0.9 });
}

/** Lumps of rock and clods of earth that fly, bounce once and lie. */
function rubble(fx, x, y, z, n, size, speed, dir = [0, 1, 0], cone = 0.6, life = [2.6, 4.2]) {
  const o = { x, y, z, dir, cone, speed: [speed * 0.5, speed], up: [1, 3], spread: size[1] * 0.6, life, imp: 3 };
  fx.solids.chunks({ ...o, shape: 'rock', n: Math.ceil(n * 0.6), size, hex: ROCK, sunlit: 0.8 });
  fx.solids.chunks({ ...o, shape: 'slab', n: Math.ceil(n * 0.25), size, hex: ROCK, sunlit: 0.8 });
  fx.solids.chunks({ ...o, shape: 'rock', n: Math.ceil(n * 0.5), size: [size[0] * 0.4, size[1] * 0.45], hex: [...EARTH, TURF], imp: 2 });
}

/** Grit: too small to be a solid, gone in half a second. */
function grit(fx, x, y, z, n, speed, dir = [0, 1, 0], cone = 0.6) {
  fx.particles.burst({
    n, imp: 2, x, y, z, spread: 0.2, cell: 'shard', size: [0.04, 0.13], life: [0.35, 0.8], dir, cone, speed: [speed * 0.3, speed], up: [0.5, 2.5], gravity: 14, drag: 0.5,
    hex: '#6A6270', to: STONE.deep, bright: 0.95, spin: [-8, 8], erode: 0.3, floor: fx.ground(x, z) + 0.03,
  });
}

/** The dark place where standing stone meets the ground. */
function contact(fx, x, z, r, life) {
  fx.ring.pulse({ x, z, r: 0.01, width: r * 2, style: 'pool', hex: CONTACT, to: CONTACT, alpha: 0.7, life, erode: 0.4, lift: 0.04 });
}

function cracks(fx, x, z, r, life, glow = 0) {
  contact(fx, x, z, r, life * 0.8);
  fx.decal.look({ x, z, r: r * 0.62, mask: 'blot', hex: '#33291F', to: '#4A3B2C', life, grow: 0.04, alpha: 0.75 });
  fx.decal.look({ x, z, r, mask: 'cracks', hex: '#17100C', to: '#2A211B', life, grow: 0.07, alpha: 0.95 });
  // The seams glow for a moment, steadily, and never as bright as a flame.
  if (glow) fx.decal.look({ x, z, r: r * 0.99, mask: 'cracks', hex: SEAM, to: '#8A6A34', bright: 1.1, dim: 0.8, life: glow, grow: 0.07, alpha: 0.6, yaw: 0 });
}

/** Pebbles hop on ground that is about to break. */
function pebbles(fx, x, z, r, n, high = 2.4) {
  const count = fx.budget.count(n, 2);
  for (let i = 0; i < count; i++) {
    const a = fx.rng.next() * TURN;
    const d = r * Math.sqrt(fx.rng.next());
    const px = x + Math.sin(a) * d;
    const pz = z + Math.cos(a) * d;
    const y = fx.ground(px, pz) + 0.05;
    fx.particles.put({ x: px, y, z: pz, v: [0, fx.rng.range(high * 0.5, high), 0], gravity: 14, floor: y, cell: 'shard', size: fx.rng.range(0.07, 0.16), life: 0.35, delay: fx.rng.next() * 0.12, hex: '#A89A84', to: '#6E655B', spin: [-6, 6], erode: 0, imp: 2 });
  }
}

/** The blow on a body: a slab of dust, splinters away from the blow, no light. */
function blow(fx, e, size = 1) {
  const dir = [e.dirX * 0.9, 0.5, e.dirZ * 0.9];
  rubble(fx, e.x, e.y, e.z, 6 * size, [0.12, 0.3 * size], 6, dir, 0.4, [0.9, 1.6]);
  grit(fx, e.x, e.y, e.z, 16, 8, dir, 0.5);
  fx.cards.burst({
    n: 4, imp: 3, x: e.x, y: e.y, z: e.z, spread: 0.25, dir, cone: 0.5, speed: [1.5, 4], drag: 4, cell: ['billow', 'puff'], size: [0.5 * size, 0.9 * size], end: 1.8, life: [0.35, 0.7],
    hex: '#A88C6C', to: DUST_OLD, alpha: 0.7, erode: 1,
  });
  // One frame of bare shock: short flat strokes that fly apart from the point of contact.
  fx.particles.burst({ n: 9, imp: 3, x: e.x, y: e.y, z: e.z, cell: 'needle', align: 'velocity', size: [0.35 * size, 0.6 * size], thin: 1.1, life: 0.12, speed: [7, 11], hex: '#FFF3D6', bright: 1.3, erode: 0.2 });
}

/** A piece of moor pulled out of the ground: rock below, earth and turf on top. */
function clod(fx, size) {
  const parts = [
    { piece: fx.solids.hold({ shape: 'rock', hex: ROCK[0], sunlit: 0.9 }), up: 0, s: [1.1, 1, 1.05] },
    { piece: fx.solids.hold({ shape: 'rock', hex: ROCK[2], sunlit: 0.9 }), up: 0.19, s: [0.98, 0.72, 0.95] },
    { piece: fx.solids.hold({ shape: 'rock', hex: TURF, sunlit: 0.9 }), up: 0.31, s: [0.9, 0.5, 0.86] },
  ];
  const scale = [1, 1, 1];
  return {
    /** Middle, the way its top points, a turn about that, and the share of its size. */
    set(x, y, z, dir, roll, k = 1) {
      const long = Math.hypot(dir[0], dir[1], dir[2]) || 1;
      parts.forEach(({ piece, up, s }, i) => {
        const d = (up * size * k) / long;
        for (let n = 0; n < 3; n++) scale[n] = s[n] * size * k;
        piece?.set(x + dir[0] * d, y + dir[1] * d, z + dir[2] * d, dir, scale, roll + i * 0.9);
      });
    },
    end() { for (const { piece } of parts) piece?.end(); },
  };
}

const ahead = (e) => {
  const length = Math.hypot(e.tx - e.x, e.tz - e.z) || 1;
  return [(e.tx - e.x) / length, (e.tz - e.z) / length];
};

// ---- Boulder -----------------------------------------------------------------------------------

// Times its radius: a little more than the rule, for thrown rock must be the heaviest thing in the picture.
const LARGE = 2.5;

const boulder = {
  tell(fx, e) {
    const size = fx.data.spells.boulder.args.size * LARGE;
    const [ux, uz] = ahead(e);
    const px = e.x + ux * 0.9;
    const pz = e.z + uz * 0.9;
    const ground = fx.ground(px, pz);
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    const rock = clod(fx, size);
    const dir = [0, 1, 0];
    fx.decal.look({ x: px, z: pz, r: 0.95, mask: 'blot', hex: '#2A2019', to: '#45372A', life: 5, grow: lasts * 0.5, alpha: 0.95 });
    fx.decal.look({ x: px, z: pz, r: 1.15, mask: 'cracks', hex: '#17100C', to: '#2A211B', life: 5, grow: lasts * 0.4, alpha: 0.8 });
    pebbles(fx, px, pz, 1, 14);
    fx.handles.after(lasts * 0.35, () => {
      dust(fx, px, pz, 5, 0.9, 2.4);
      grit(fx, px, ground + 0.2, pz, 14, 5, [0, 1, 0], 0.35);
    });
    fx.handles.add({
      name: e.spell, owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        // It sticks, then comes loose at once and is overhead when he throws.
        const k = Math.min(1, age / lasts);
        const rise = k < 0.35 ? k * 0.25 : 0.09 + 0.91 * (1 - (1 - (k - 0.35) / 0.65) ** 2);
        if (!fx.socket(e.actor, 'Head', at)) return;
        const y = ground - size * 0.35 + (at.y + size * 0.75 - ground + size * 0.35) * rise;
        const shake = k < 0.4 ? fx.rng.range(-0.03, 0.03) : 0;
        dir[0] = -ux * 0.25 * rise;
        dir[2] = -uz * 0.25 * rise;
        rock.set(px + (at.x - px) * rise + shake, y, pz + (at.z - pz) * rise, dir, rise * 0.8);
        if (dt > 0) grit(fx, px + (at.x - px) * rise, y - size * 0.4, pz + (at.z - pz) * rise, 1, 1, [0, -1, 0], 0.4);
      },
      end: () => rock.end(),
    });
  },
  travel(fx, e, view) {
    const size = view.r * LARGE;
    const rock = clod(fx, size);
    const dark = { x: view.x, z: view.z, r: 0.01, width: size * 1.3, style: 'pool', hex: CONTACT, to: CONTACT, alpha: 0.6, lift: 0.04 };
    const under = fx.ring.hold(dark);
    const wake = fx.ribbon.take({ style: 'smoke', hex: DUST, to: DUST_OLD, width: size * 0.42, life: 0.5, gap: 0.3, alpha: 0.5, taper: 0.7, erode: 1 });
    const dir = [0, 1, 0];
    let turn = 0;
    return {
      update(p, dt, here) {
        turn += dt * 8;
        const flat = Math.hypot(here.dx, here.dz) || 1;
        // Head over heels along its way.
        dir[0] = (here.dx / flat) * Math.sin(turn);
        dir[1] = Math.cos(turn);
        dir[2] = (here.dz / flat) * Math.sin(turn);
        rock.set(here.x, here.y, here.z, dir, 0.4);
        dark.x = here.x;
        dark.z = here.z;
        under?.set(dark);
        wake?.push(here.x, here.y, here.z);
        if (dt <= 0) return;
        grit(fx, here.x, here.y - size * 0.2, here.z, 3, 2, [0, -0.4, 0], 0.8);
        if (fx.rng.next() < 0.35) fx.solids.chunks({ shape: 'rock', n: 1, x: here.x, y: here.y, z: here.z, spread: size * 0.4, speed: [0.5, 2], size: [0.07, 0.16], hex: [...EARTH, TURF], life: [0.8, 1.4] });
      },
      end() {
        rock.end();
        under?.end();
        wake?.release();
      },
    };
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      blow(fx, e, 1.1);
      return;
    }
    if (e.type !== 'spell.arrive' || !e.shape) return;
    const { r } = e.shape;
    const y = fx.ground(e.x, e.z);
    fx.screen.shake('medium');
    rubble(fx, e.x, y + 0.4, e.z, 12, [0.25, 0.62], 7.5, [0, 1, 0], 0.72);
    grit(fx, e.x, y + 0.2, e.z, 34, 10, [0, 1, 0], 0.55);
    dustRing(fx, e.x, e.z, r, 12);
    dust(fx, e.x, e.z, 3, r * 0.5, 2.4, [0.7, 1.2]);
    // Plates of ground stand up round the hole.
    const n = fx.low ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const a = ((i + fx.rng.range(-0.2, 0.2)) / n) * TURN;
      const d = r * fx.rng.range(0.32, 0.46);
      const s = fx.rng.range(0.7, 1.15);
      fx.solids.growth({ shape: 'slab', x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, dir: [Math.sin(a) * 0.9, 1, Math.cos(a) * 0.9], roll: a, size: [s * 1.1, s, s * 1.1], hex: fx.rng.pick(i % 3 ? ROCK : EARTH), sunlit: 0.8, rise: 0.07, stay: fx.rng.range(3, 4), sink: 0.4, imp: 3 });
    }
  },
  residue(fx, e) {
    if (e.type !== 'spell.arrive' || !e.shape) return;
    cracks(fx, e.x, e.z, e.shape.r * 0.95, 5, 0.9);
    fx.render.bend.stamp(e.x, e.z, e.shape.r, 0, 0, 'flat');
  },
};

// ---- Spine Ridge -------------------------------------------------------------------------------

const ridge = {
  tell(fx, e) {
    const [ux, uz] = ahead(e);
    const { range } = fx.data.spells.spine_ridge;
    pebbles(fx, e.x + ux * 0.6, e.z + uz * 0.6, 1, 8);
    for (let d = 1.5; d < range; d += 1.5) pebbles(fx, e.x + ux * d, e.z + uz * d, 0.7, 4, 1.8);
    fx.decal.look({
      shape: { type: 'capsule', ax: e.x + ux * 0.7, az: e.z + uz * 0.7, bx: e.x + ux * range, bz: e.z + uz * range, r: 0.16 }, style: 'strokes', hex: SEAM, to: '#8A6A34', fill: 0.75, edge: 0.14, grow: e.releaseAt - fx.now, life: e.releaseAt - fx.now + 0.25, fade: 0.2, alpha: 0.7,
    });
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      blow(fx, e, 0.9);
      return;
    }
    const s = e.shape;
    if (!s || s.type !== 'capsule') return;
    const { range, args } = fx.data.spells.spine_ridge;
    const caster = fx.actor(e.actor);
    const length = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
    const ux = (s.bx - s.ax) / length;
    const uz = (s.bz - s.az) / length;
    const far = caster ? Math.hypot(s.bx - caster.x, s.bz - caster.z) : range;
    const step = Math.round(far / (range / args.steps));
    const side = step % 2 ? 1 : -1;
    const tall = 0.8 + Math.min(1, step / args.steps);
    const yaw = Math.atan2(ux, uz);
    const x = (s.ax + s.bx) / 2;
    const z = (s.az + s.bz) / 2;
    const stay = 2.5 - step * args.stepTime + fx.rng.next() * 0.2;
    const tooth = (along, off, h, lean, hex, shape = 'wedge') => fx.solids.growth({
      shape, x: x + ux * along + uz * off, z: z + uz * along - ux * off, dir: [ux * 0.3 + uz * lean, 1, uz * 0.3 - ux * lean], roll: yaw + 0.4,
      size: shape === 'wedge' ? [h * 0.72, h * 1.08, h * 0.62] : [h * 1.1, h, h * 1.5], hex, sunlit: 0.9, rise: 0.06, stay, sink: 0.4, imp: 3,
    });
    tooth(0, side * 0.08, tall, side * 0.27, ROCK[step % 3]);
    tooth(0.35, -side * 0.34, tall * 0.62, -side * 0.5, ROCK[(step + 1) % 3]);
    tooth(-0.4, side * 0.44, tall * 0.45, side * 0.8, EARTH[step % 3], 'slab');
    if (!fx.low) tooth(-0.3, -side * 0.5, tall * 0.34, -side * 0.9, TURF, 'slab');
    const y = fx.ground(x, z);
    contact(fx, x, z, 1.15, stay);
    for (const out of [-1, 1]) {
      const dir = [uz * out * 0.9 + ux * 0.3, 1, -ux * out * 0.9 + uz * 0.3];
      fx.solids.chunks({ shape: 'rock', n: 3, imp: 2, x, y: y + 0.3, z, dir, cone: 0.3, speed: [3, 6.5], size: [0.1, 0.28], hex: [...ROCK, ...EARTH, TURF], life: [1.2, 2.4] });
      grit(fx, x, y + 0.2, z, 6, 7, dir, 0.35);
      fx.cards.put({
        x: x + uz * out * 0.4, y: y + 0.35, z: z - ux * out * 0.4, v: [uz * out * 3, 1.2, -ux * out * 3], drag: 3, cell: ['dust', 'puff'], size: 0.9, end: 1.9, life: fx.rng.range(0.7, 1.2),
        hex: DUST, to: DUST_OLD, alpha: 0.5, erode: 1, imp: 3,
      });
    }
    if (step % 3 === 1) fx.screen.shake('small');
    fx.render.bend.stamp(x, z, 0.9, ux, uz, 'flat');
    if (e.part !== 'end') return;
    const start = { x: x - ux * (far - length / 2), z: z - uz * (far - length / 2) };
    fx.decal.look({ shape: { type: 'capsule', ax: start.x + ux * 0.6, az: start.z + uz * 0.6, bx: s.bx, bz: s.bz, r: 0.62 }, style: 'strokes', hex: '#3A2E23', to: '#1E1712', fill: 0.85, edge: 0.4, alpha: 0.9, life: 6, fade: 2 });
    cracks(fx, s.bx, s.bz, 1.3, 6, 0.8);
  },
};

// ---- Obelisk -----------------------------------------------------------------------------------

// How far each side of the shaft leans in over its height.
const TAPER = 0.17;
// The sign on each face, as strokes of [across, foot, width, height] in shares of the shaft.
const RUNE = [[0, 0.34, 0.08, 0.34], [-0.15, 0.5, 0.08, 0.13], [0.15, 0.38, 0.08, 0.13], [0, 0.72, 0.3, 0.025]];
const UP = new Vector3(0, 1, 0);
const axis = new Vector3();
const spot = new Vector3();
const tilt = new Quaternion();

/** The shaft with its four lit signs: a place for the foot, the way the tip points, a turn about that. */
function shaft(fx, size, h) {
  const stone = fx.solids.hold({ shape: 'pillar', hex: '#5A5462', sunlit: 0.9 });
  const marks = [];
  for (let face = 0; face < 4; face++) {
    for (const [across, foot, w, tall] of fx.low ? RUNE.slice(0, 1) : RUNE) {
      marks.push({ face, across, foot, w, tall, piece: fx.solids.hold({ shape: 'slab', hex: '#FFD98C', bright: 2.2 }) });
    }
  }
  return {
    set(x, y, z, dir, roll) {
      stone?.set(x, y, z, dir, [size, h, size], roll);
      tilt.setFromUnitVectors(UP, axis.fromArray(dir).normalize());
      for (const m of marks) {
        const a = roll + m.face * (TURN / 4);
        const out = size * (0.5 - TAPER * m.foot);
        spot.set(Math.sin(a) * out + Math.cos(a) * m.across * size, m.foot * h, Math.cos(a) * out - Math.sin(a) * m.across * size).applyQuaternion(tilt);
        m.piece?.set(x + spot.x, y + spot.y, z + spot.z, dir, [m.w * size, m.tall * h, 0.12], a);
      }
    },
    end() {
      stone?.end();
      for (const m of marks) m.piece?.end();
    },
  };
}

const middle = ({ pts }) => ({ x: (pts[0] + pts[4]) / 2, z: (pts[1] + pts[5]) / 2 });

/** What is left where a pillar stood: a stump and its rubble. */
function stump(fx, x, z, size, life) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TURN + 0.6;
    const s = size * fx.rng.range(0.55, 0.95);
    fx.solids.growth({ shape: i % 2 ? 'wedge' : 'slab', x: x + Math.sin(a) * size * 0.3, z: z + Math.cos(a) * size * 0.3, dir: [Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35], roll: a, size: [s * 1.1, s * 0.8, s * 1.5], hex: ROCK[i % 3], sunlit: 0.8, rise: 0.03, stay: life, sink: 0.5, imp: 3 });
  }
}

/** The pillar as long as it stands: it is cover, so what is drawn is the rule. */
const standing = {
  travel(fx, e, view) {
    const { size, rise } = fx.data.spells.obelisk.args;
    const { x, z } = middle(view.shape);
    const y = fx.ground(x, z) - 0.1;
    const pillar = shaft(fx, size, view.h + 0.1);
    const dir = [0, 1, 0];
    let why = null;
    let next = 0;
    return {
      update(now, dt) {
        const age = fx.now - now.t0;
        const k = Math.min(1, Math.max(0, age / rise));
        // Slow while the ground holds it, then up at once, a hand too high, and down on its foot.
        const up = k < 0.3 ? k * 0.3 : k < 1 ? 0.09 + 1.01 * (1 - (1 - (k - 0.3) / 0.7) ** 3) : 1 + 0.1 * Math.max(0, 1 - (age - rise) / 0.1) ** 2;
        const left = now.until - fx.now;
        const sway = left < 0.6 ? fx.rng.range(-0.02, 0.02) : k < 1 ? fx.rng.range(-0.03, 0.03) * (1 - k) : 0;
        pillar.set(x + sway, y - view.h * (1 - up), z, dir, 0);
        if (dt <= 0 || fx.now < next || (k >= 1 && left > 0.6)) return;
        next = fx.now + 0.05;
        dust(fx, x, z, 2, 0.9, 2.6, [0.6, 1]);
        grit(fx, x, y + 0.3, z, 4, 5, [0, 1, 0], 0.5);
      },
      event(e2) { if (e2.type === 'solid.end') why = e2.why ?? 'done'; },
      end() {
        pillar.end();
        stump(fx, x, z, size, why === 'launched' ? 6 : 3);
        if (why === 'launched') return;
        for (const up of [0.4, 1.2, 2.1, 2.8]) rubble(fx, x, y + up, z, 5, [0.25, 0.6], 2, [0, -1, 0], 0.8);
        dust(fx, x, z, 8, 1.5, 3);
      },
    };
  },
};

const obelisk = {
  tell(fx, e) {
    if (fx.actor(e.actor)?.again?.spell === e.spell) return;
    pebbles(fx, e.tx, e.tz, 0.8, 14, 3);
    fx.decal.look({ x: e.tx, z: e.tz, r: 0.9, mask: 'cracks', hex: SEAM, to: '#8A6A34', bright: 1.1, life: 0.6, grow: 0.25, alpha: 0.8 });
  },
  /** Cast again: the pillar tips over, lies down in the air and flies point first. */
  travel(fx, e, view) {
    const { size, h } = fx.data.spells.obelisk.args;
    const pillar = shaft(fx, size, h);
    const wake = fx.ribbon.take({ style: 'smoke', hex: DUST, to: DUST_OLD, width: 0.75, life: 0.45, gap: 0.4, alpha: 0.5, taper: 0.7, erode: 1 });
    const dir = [0, 1, 0];
    let age = 0;
    return {
      update(p, dt, here) {
        age += dt;
        const over = Math.min(1, 0.22 + age / 0.16) * (Math.PI / 2);
        dir[0] = here.dx * Math.sin(over);
        dir[1] = Math.cos(over);
        dir[2] = here.dz * Math.sin(over);
        const y = here.y + 0.25;
        pillar.set(here.x - dir[0] * h * 0.5, y - dir[1] * h * 0.45, here.z - dir[2] * h * 0.5, dir, age * 5);
        wake?.push(here.x - dir[0] * h * 0.4, y, here.z - dir[2] * h * 0.4);
        if (dt <= 0) return;
        grit(fx, here.x, here.y, here.z, 3, 3, [0, -0.3, 0], 0.8);
        fx.cards.put({ x: here.x, y: fx.ground(here.x, here.z) + 0.25, z: here.z, v: [fx.rng.range(-1, 1), 0.6, fx.rng.range(-1, 1)], cell: ['dust', 'puff'], size: 0.7, end: 1.9, life: 0.6, hex: DUST, to: DUST_OLD, alpha: 0.5, imp: 2 });
      },
      end() {
        pillar.end();
        wake?.release();
      },
    };
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      blow(fx, e, 1.2);
      return;
    }
    if (e.type !== 'spell.arrive') return;
    const y = fx.ground(e.x, e.z);
    if (e.part === 'launch') {
      fx.screen.shake('small');
      dust(fx, e.x, e.z, 8, 1.1, 4);
      rubble(fx, e.x, y + 0.4, e.z, 8, [0.15, 0.4], 5);
      return;
    }
    if (!e.shape) return;
    if (e.part === 'end') {
      fx.screen.shake('medium');
      rubble(fx, e.x, y + 1, e.z, 18, [0.3, 0.85], 8.5, [0, 1, 0], 0.75, [3, 5]);
      grit(fx, e.x, y + 0.6, e.z, 40, 11);
      dustRing(fx, e.x, e.z, e.shape.r, 16);
      dust(fx, e.x, e.z, 7, 1.9, 2.5, [1.2, 2]);
      cracks(fx, e.x, e.z, e.shape.r * 0.85, 6, 0.9);
      return;
    }
    fx.screen.shake('small');
    dustRing(fx, e.x, e.z, 1.9, 12);
    rubble(fx, e.x, y + 0.3, e.z, 8, [0.14, 0.36], 5.5, [0, 1, 0], 0.5);
    cracks(fx, e.x, e.z, 1.7, 9, 1.2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TURN + fx.rng.range(-0.2, 0.2);
      const s = fx.rng.range(0.3, 0.55);
      fx.solids.growth({ shape: 'slab', x: e.x + Math.sin(a) * 0.62, z: e.z + Math.cos(a) * 0.62, dir: [Math.sin(a) * 0.9, 1, Math.cos(a) * 0.9], roll: a, size: [s * 1.2, s, s * 1.2], hex: i % 2 ? TURF : EARTH[i % 3], rise: 0.06, stay: 9, sink: 0.5, imp: 3 });
    }
  },
};

// ---- Quakestep ---------------------------------------------------------------------------------

const SLAB = [2.3, 2.1, 1.8];
const LAUNCH = 50 * (Math.PI / 180);

const quakestep = {
  tell(fx, e) {
    const [ux, uz] = ahead(e);
    pebbles(fx, e.x, e.z, 1.5, 18, 2.6);
    // Gold seams run round the piece of ground that will throw him.
    const life = e.releaseAt - fx.now + 0.12;
    const corner = (f, s) => [e.x + ux * f + uz * s, e.z + uz * f - ux * s];
    const ring = [corner(1, 1), corner(1, -1), corner(-1, -1), corner(-1, 1)];
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % 4];
      fx.decal.look({ shape: { type: 'capsule', ax, az, bx, bz, r: 0.07 }, style: 'ground', hex: SEAM, to: '#FFE7B0', bright: 1.5, fill: 1, grow: life * 0.5, life, fade: 0.05 });
    });
    dust(fx, e.x, e.z, 4, 0.7, 2.5);
  },
  travel(fx, e) {
    const n = e.path.length - 3;
    const [x0, , z0] = e.path;
    const length = Math.hypot(e.path[n] - x0, e.path[n + 2] - z0) || 1;
    const ux = (e.path[n] - x0) / length;
    const uz = (e.path[n + 2] - z0) / length;
    const yaw = Math.atan2(ux, uz);
    const y0 = fx.ground(x0, z0);
    const hinge = { x: x0 + ux, z: z0 + uz };
    const y = fx.ground(hinge.x, hinge.z) - 0.12;
    const rock = fx.solids.hold({ shape: 'slab', hex: ROCK[0], sunlit: 0.9 });
    const turf = fx.solids.hold({ shape: 'slab', hex: TURF, bright: 1 });
    const dir = [0, 0, 1];
    fx.screen.shake('medium');
    fx.decal.look({ shape: { type: 'capsule', ax: x0 - ux * 0.35, az: z0 - uz * 0.35, bx: x0 + ux * 0.35, bz: z0 + uz * 0.35, r: 1.05 }, style: 'strokes', hex: '#2A2019', to: '#1A130F', fill: 1, edge: 0.3, life: 4, fade: 0.6, alpha: 0.95 });
    cracks(fx, x0, z0, 2.1, 5, 0.8);
    rubble(fx, x0 - ux * 0.6, y0 + 0.3, z0 - uz * 0.6, 12, [0.15, 0.45], 9, [ux * 0.5, 1, uz * 0.5], 0.4);
    grit(fx, x0, y0 + 0.2, z0, 26, 9, [ux * 0.4, 1, uz * 0.4], 0.4);
    dustRing(fx, x0, z0, 2.2, 12);
    // The plate stays tipped after him and lies down again.
    fx.handles.add({
      name: 'quakestep slab', until: fx.now + 3.4,
      update(dt, age) {
        const k = Math.min(1, age / 0.1);
        const settle = Math.max(0, age - 2.9) / 0.5;
        const wobble = age > 0.1 && age < 0.4 ? 0.07 * Math.sin((age - 0.1) * 30) * (1 - (age - 0.1) / 0.3) : 0;
        const a = (LAUNCH * (1 - (1 - k) ** 2) + wobble) * (1 - settle * settle);
        dir[0] = -ux * Math.cos(a);
        dir[1] = Math.sin(a);
        dir[2] = -uz * Math.cos(a);
        const sunk = y - settle * 0.25;
        rock?.set(hinge.x, sunk, hinge.z, dir, SLAB, yaw);
        // Turf lies on the side that was up.
        const lift = 0.17;
        turf?.set(hinge.x + ux * Math.sin(a) * lift, sunk + Math.cos(a) * lift, hinge.z + uz * Math.sin(a) * lift, dir, [SLAB[0] * 1.01, SLAB[1] * 1.01, 0.6], yaw);
      },
      end() {
        rock?.end();
        turf?.end();
        dust(fx, x0, z0, 4, 0.9, 1.6);
      },
    });
    const wake = fx.ribbon.take({ style: 'smoke', hex: DUST, to: DUST_OLD, width: 0.5, life: 0.6, gap: 0.3, alpha: 0.5, taper: 0.8, erode: 1 });
    const stones = Array.from({ length: fx.low ? 3 : 6 }, (_, i) => ({ piece: fx.solids.hold({ shape: i % 2 ? 'rock' : 'slab', hex: i % 3 ? ROCK[i % 3] : TURF, sunlit: 0.8 }), a: i * 2.4, r: 0.75 + 0.12 * i, h: 0.3 + i * 0.27, s: 0.2 + 0.05 * (i % 3) }));
    const spin = [0, 1, 0];
    return {
      until: fx.now + e.dur,
      update(dt, age) {
        if (!fx.feet(e.actor, at)) return;
        wake?.push(at.x, at.y + 0.6, at.z);
        // Stones that left the ground with him and lag a little more the longer he flies.
        for (const s of stones) {
          const a = s.a + age * 3;
          const lag = age * 0.9 + 0.2;
          spin[0] = Math.sin(a * 2);
          spin[1] = Math.cos(a * 2);
          spin[2] = Math.sin(a * 3) * 0.5;
          s.piece?.set(at.x - ux * lag + Math.sin(a) * s.r, at.y + s.h - age * 0.5, at.z - uz * lag + Math.cos(a) * s.r, spin, s.s, a);
        }
        if (dt > 0) grit(fx, at.x, at.y + 0.3, at.z, 2, 1.5, [-ux, -0.5, -uz], 0.5);
      },
      end() {
        wake?.release();
        for (const s of stones) s.piece?.end();
      },
    };
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      blow(fx, e, 1);
      return;
    }
    if (e.type !== 'spell.arrive' || !e.shape || (e.part !== 'land' && e.part !== 'echo')) return;
    const { r } = e.shape;
    const y = fx.ground(e.x, e.z);
    fx.screen.shake('large');
    dustRing(fx, e.x, e.z, r, 20);
    dust(fx, e.x, e.z, 5, 1.1, 3);
    rubble(fx, e.x, y + 0.2, e.z, 10, [0.14, 0.42], 7, [0, 1, 0], 0.65);
    grit(fx, e.x, y + 0.2, e.z, 34, 10, [0, 1, 0], 0.6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TURN + fx.rng.range(-0.08, 0.08);
      const h = fx.rng.range(0.6, 0.95);
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      fx.solids.growth({ shape: 'wedge', x: e.x + sin * r * 0.86, z: e.z + cos * r * 0.86, dir: [sin * 0.75, 1, cos * 0.75], roll: a, size: [h * 1.1, h, h * 0.8], hex: ROCK[i % 3], sunlit: 0.9, delay: 0.05, rise: 0.06, stay: fx.rng.range(2.8, 3.2), sink: 0.4, imp: 3 });
      if (fx.low || i % 2) continue;
      const s = fx.rng.range(0.4, 0.65);
      fx.solids.growth({ shape: 'slab', x: e.x + sin * r * 0.5, z: e.z + cos * r * 0.5, dir: [sin * 1.7, 1, cos * 1.7], roll: a, size: [s * 1.5, s, s * 1.3], hex: i % 4 ? TURF : EARTH[i % 3], rise: 0.05, stay: fx.rng.range(2.6, 3), sink: 0.4, imp: 3 });
    }
  },
  residue(fx, e) {
    if (e.type !== 'spell.arrive' || !e.shape) return;
    cracks(fx, e.x, e.z, e.shape.r * 0.98, 5, 1);
    fx.render.bend.stamp(e.x, e.z, e.shape.r, 0, 0, 'flat');
  },
};

export function register(vfx) {
  vfx.register('spell:boulder', boulder);
  vfx.register('spell:spine_ridge', ridge);
  vfx.register('spell:obelisk', obelisk);
  vfx.register('solid:obelisk', standing);
  vfx.register('spell:quakestep', quakestep);
}
