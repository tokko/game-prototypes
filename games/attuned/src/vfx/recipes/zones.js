// The surfaces that slice_zones.js leaves out (VISUAL 7b.3): open water, the Mirrorpool, sheet ice, mud,
// steam, rime and slag. The outline is the rule and stays for as long as it holds; the rest lives on it.
import { bounds, centre, distanceTo } from '../../core/shapes.js';
import { elements } from '../../data/elements.js';
import { alongEdge, inside } from '../outline.js';
import { manaThread } from './basic.js';
import { coldMist, embers, FLAME, ICE, lightning, sparks } from './common.js';
import { foam, SHALLOW, streak } from './naga.js';

const TURN = Math.PI * 2;
const TIDE = elements.tide.palette;
const FADE = 0.5;
// The paint would be worn away before the zone ends; so its fade is cut off while it still shows.
const OUTLAST = 0.3;
const MUD = { dark: '#2A1D15', light: '#6B4E36', gloss: '#B3936C' };

function middle(shape) {
  const { x, z } = centre(shape);
  return [x, z];
}

/** How far the edge is from the middle, at most. */
function reachOf(shape) {
  const b = bounds(shape);
  return Math.hypot(b.maxX - b.minX, b.maxZ - b.minZ) / (shape.type === 'disc' ? 2 * Math.SQRT2 : 2);
}

/** Calls `fn` every `seconds`, however long a frame was. */
function every(seconds, fn) {
  let left = seconds * 0.5;
  return (dt) => {
    left -= dt;
    if (left > 0) return;
    left = seconds;
    fn();
  };
}

/** Presses the grass under a surface flat, or the blades would stand up through it. */
function press(fx, shape) {
  const stamp = (x, z, r) => fx.render.bend.stamp(x, z, r * 1.7, 0.2, 0.2, 'flat');
  if (shape.type !== 'capsule') {
    const { x, z } = centre(shape);
    return stamp(x, z, Math.min(5, reachOf(shape)));
  }
  const dx = shape.bx - shape.ax;
  const dz = shape.bz - shape.az;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / shape.r));
  for (let i = 0; i <= n; i++) stamp(shape.ax + (dx * i) / n, shape.az + (dz * i) / n, shape.r);
}

/** The decal of a zone, kept in step with it; `set` changes its look. */
function paint(fx, zone, o) {
  const [x, z] = middle(zone.shape);
  const look = { shape: zone.shape, t0: zone.t0, until: zone.until + OUTLAST, fade: FADE, floor: fx.world.waterDepth(x, z) > 0 ? zone.y : -1000, ...o };
  const decal = fx.decal.hold('zone', look);
  let pressAt = -Infinity;
  return {
    look,
    follow(now, change) {
      if (fx.now >= pressAt) {
        pressAt = fx.now + 0.5;
        press(fx, now.shape);
      }
      const until = now.until + OUTLAST;
      if (!change && look.until === until && look.shape === now.shape) return;
      Object.assign(look, { until, shape: now.shape }, change);
      decal.set(look);
    },
    height: (px, pz) => Math.max(fx.ground(px, pz), look.floor),
    end: () => decal.end(),
  };
}

const ending = (fx, zone) => fx.now > zone.until - FADE;

/** A ring that widens on the surface and stays inside it. */
function ripple(fx, shape, most, o) {
  inside(shape, 1, fx.rng, (x, z) => {
    const room = -distanceTo(shape, x, z);
    if (room > 0.15) fx.ring.pulse({ x, z, r: [0.05, Math.min(most, room)], width: [0.06, 0.02], life: 1.1, hex: TIDE.core, alpha: 0.6, ease: 1.3, ...o });
  });
}

/** Storm in the water: a flicker along the edge as a warning, then arcs that skate over all of it. */
function charge(fx, zone, surface) {
  let strikeAt = zone.electrified ? fx.now : Infinity;
  let arcUntil = zone.electrified ? fx.now + 3 : -Infinity;
  const arc = every(0.075, () => {
    for (let i = 0; i < (fx.low ? 1 : 3); i++) {
      const ends = [];
      inside(zone.shape, 2, fx.rng, (x, z) => ends.push(x, surface.height(x, z) + 0.09, z));
      lightning(fx, ...ends, { width: 0.035, forks: 2, life: 0.05, after: 0.12 });
      if (i === 0) sparks(fx, ends[0], ends[1], ends[2], 2, 3);
    }
  });
  return {
    on: (now) => now.electrified || fx.now < arcUntil,
    update(dt) { if (fx.now >= strikeAt && fx.now < arcUntil) arc(dt); },
    event(e) {
      if (e.type !== 'zone.electrify') return;
      strikeAt = e.strikeAt ?? fx.now + 0.3;
      arcUntil = strikeAt + 3;
    },
  };
}

// ---- Water ---------------------------------------------------------------------------------------

/** Shallow water that a wave left: it sloshes, carries foam about, and drains in small swirls. */
const sheet = (fx, e, zone) => {
  const laid = fx.data.spells[zone.spell]?.owner === 'naga';
  const open = { style: 'water', hex: '#0B3234', to: '#22705F', edge: 0, alpha: 1 };
  // What a push has laid is thin and has no outline, until Storm runs along its edge.
  const surface = paint(fx, zone, { ...(laid ? SHALLOW : open), grow: laid ? 0 : 0.3 });
  const storm = charge(fx, zone, surface);
  const { ax, az, bx, bz } = zone.shape;
  const far = Math.hypot(bx - ax, bz - az) || 1;
  const run = laid && zone.shape.type === 'capsule' ? every(fx.low ? 0.035 : 0.02, () => inside(zone.shape, 1, fx.rng, (x, z) => {
    const ux = (bx - ax) / far;
    const uz = (bz - az) / far;
    if (distanceTo(zone.shape, x + ux * 2.6, z + uz * 2.6) < -0.3) streak(fx, x, surface.height(x, z) + 0.05, z, ux, uz);
  })) : null;
  const rings = every(0.3, () => ripple(fx, zone.shape, 0.8));
  const flecks = every(0.16, () => inside(zone.shape, 1, fx.rng, (x, z) => {
    const a = fx.rng.next() * TURN;
    fx.cards.put({
      x, y: surface.height(x, z) + 0.05, z, v: [Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35], align: 'flat', cell: 'wisp', size: fx.rng.range(0.5, 1), end: 1.3, life: 1.2, hex: TIDE.core, to: '#8FBFAC', bright: 0.95, appear: 0.25, erode: 1.2, imp: 1,
    });
  }));
  const drain = every(0.09, () => inside(zone.shape, 1, fx.rng, (x, z) => fx.ring.pulse({ x, z, r: [0.45, 0.04], width: [0.05, 0.1], arc: 4.4, from: fx.rng.next() * TURN, spin: 1.4, life: 0.45, hex: TIDE.core, alpha: 0.75 })));
  const spray = every(0.5, () => {
    const n = fx.low ? 1 : 3;
    alongEdge(zone.shape, 11, (x, z) => { if (fx.rng.next() < n / 11) foam(fx, x, surface.height(x, z) + 0.06, z, 1, 0.4); });
  });
  return {
    update(now, dt) {
      const look = storm.on(now) ? { ...open, edge: 1, alpha: laid ? 0.7 : 1 } : laid ? SHALLOW : open;
      surface.follow(now, surface.look.style === look.style && surface.look.edge === look.edge ? null : look);
      if (dt <= 0) return;
      storm.update(dt);
      if (ending(fx, now)) return drain(dt);
      run?.(dt);
      rings(dt);
      flecks(dt);
      spray(dt);
    },
    event: storm.event,
    end: surface.end,
  };
};

/** A dark mirror with a thin foam rim under mist that turns slowly; mana climbs out of it into friends. */
const mirrorpool = (fx, e, zone) => {
  const { x, z, r } = zone.shape;
  const surface = paint(fx, zone, { style: 'water', hex: '#082225', to: '#17504A', grow: 0.3, edge: 0 });
  const storm = charge(fx, zone, surface);
  const y = surface.height(x, z);
  const dusty = (now) => fx.now < (now.dustUntil ?? 0);
  let frosted = false;
  let turn = fx.rng.next() * TURN;
  const veil = every(fx.low ? 0.36 : 0.2, () => {
    turn += 2.4;
    const d = r * fx.rng.range(0.62, 1);   // round the rim: the mirror itself stays open
    const px = Math.sin(turn) * d;
    const pz = Math.cos(turn) * d;
    fx.cards.put({
      x: x + px, y: y + fx.rng.range(0.25, 1.1), z: z + pz, v: [(pz / d) * 0.55, fx.rng.range(-0.04, 0.1), (-px / d) * 0.55], align: 'up', turn: 0, thin: 1.5, cell: ['dust', 'wisp', 'puff'], size: fx.rng.range(0.9, 1.5), end: 1.25,
      life: fx.rng.range(1.8, 2.6), hex: frosted ? '#DCEEFF' : '#B9CFC6', bright: frosted ? 0.6 : 0.42, add: 0.72, appear: 0.35, erode: 0.9, imp: 2,
    });
  });
  const rings = every(0.55, () => ripple(fx, zone.shape, 1, { alpha: 0.5 }));
  const gloss = every(0.4, () => inside(zone.shape, 1, fx.rng, (px, pz) => {
    if (distanceTo(zone.shape, px, pz) > -0.5) return;
    fx.cards.put({ x: px, y: surface.height(px, pz) + 0.04, z: pz, align: 'flat', turn: 0, cell: 'wisp', size: fx.rng.range(0.7, 1.1), life: 1.5, hex: '#B98FA6', bright: 0.7, appear: 0.4, erode: 1.1, imp: 1 });
  }));
  const threads = every(0.22, () => {
    for (const a of fx.s.actors) {
      if (a.side !== zone.side || !a.alive || Math.hypot(a.x - x, a.z - z) > r) continue;
      const side = fx.rng.next() * TURN;
      manaThread(fx, a.x + Math.sin(side) * 0.8, y + 0.05, a.z + Math.cos(side) * 0.8, a.id);
    }
  });
  const glitter = every(0.03, () => inside(zone.shape, 1, fx.rng, (px, pz) => fx.particles.put({
    x: px, y: y + fx.rng.range(0.1, 1.4), z: pz, v: [0, -0.15, 0], cell: 'flake', size: fx.rng.range(0.05, 0.12), life: 0.6, hex: ICE.core, to: ICE.body, bright: 1.7, erode: 0.3, imp: 2,
  })));
  return {
    update(now, dt) {
      const edge = storm.on(now) ? 1 : 0;
      surface.follow(now, surface.look.edge === edge ? null : { edge });
      if (dt <= 0) return;
      storm.update(dt);
      const frost = dusty(now);
      if (frost && !frosted) {
        fx.decal.look({ x, z, r: r * 1.15, mask: 'fern', hex: ICE.core, to: ICE.body, life: 2.4, grow: 0.25, alpha: 0.9 });
        coldMist(fx, x, z, r, 1.2, 4);
      }
      frosted = frost;
      if (frost) glitter(dt);
      if (ending(fx, now)) return;
      veil(dt);
      rings(dt);
      gloss(dt);
      threads(dt);
    },
    event: storm.event,
    end() {
      surface.end();
      fx.decal.look({ x, z, r, mask: 'blot', hex: '#12302C', to: '#1E4A42', alpha: 0.6, life: 4, grow: 0.01 });
    },
  };
};

// ---- What the elements make of water -------------------------------------------------------------

/** Frost runs over the water as plates with a white front; what swam in it stands still. */
const ice = (fx, e, zone) => {
  const [x, z] = middle(zone.shape);
  const reach = reachOf(zone.shape);
  const surface = paint(fx, zone, { style: 'ice', hex: '#A9D8FF', to: ICE.deep, grow: reach / 8, from: { x, z }, reach });
  // Splashes caught in the act, along the edge only: the middle is for walking.
  alongEdge(zone.shape, fx.low ? 6 : 16, (px, pz, ox, oz) => {
    const h = fx.rng.range(0.14, 0.4);
    fx.solids.growth({
      shape: 'spike', x: px - ox * 0.1, z: pz - oz * 0.1, y: surface.height(px, pz), dir: [ox * 0.8, 1, oz * 0.8], size: [h * 0.7, h, h * 0.7], hex: ICE.core, bright: 1.15,
      delay: Math.hypot(px - x, pz - z) / 8, rise: 0.05, stay: Math.max(0.2, zone.until - fx.now - 0.6), sink: 0.4,
    });
  });
  coldMist(fx, x, z, Math.min(2.5, reach), 1.4, 4);
  const glint = every(0.12, () => inside(zone.shape, 1, fx.rng, (px, pz) => fx.particles.put({ x: px, y: surface.height(px, pz) + 0.08, z: pz, cell: 'flake', size: 0.2, life: 0.18, hex: '#FFFFFF', bright: 2, erode: 0.2, imp: 1 })));
  return {
    update(now, dt) {
      surface.follow(now);
      if (dt > 0 && !ending(fx, now)) glint(dt);
    },
    event(e2) {
      if (e2.type === 'zone.end' && !ending(fx, zone)) fx.solids.melt(zone.shape);
    },
    end: surface.end,
  };
};

/** Steam: fast white columns at first, then a warm cloud that rolls and thins. */
const steam = (fx, e, zone) => {
  const [x, z] = middle(zone.shape);
  const surface = paint(fx, zone, { style: 'ground', hex: '#2A3436', to: elements.stone.palette.accent, fill: 0.35, alpha: 0.55, fade: 1 });
  const size = Math.min(1.8, Math.max(0.9, (zone.shape.r ?? 1.5) * 0.7));
  const puff = (px, pz, up, grow, life) => fx.cards.put({
    x: px, y: surface.height(px, pz) + 0.25, z: pz, v: [fx.rng.range(-0.3, 0.3), up, fx.rng.range(-0.3, 0.3)], drag: 1.1, cell: ['billow', 'puff'], size: size * grow, end: 1.9, life,
    hex: '#FFF4EA', to: '#C9BFC8', bright: 1.05, spin: fx.rng.range(-0.3, 0.3), appear: 0.1, erode: 1, imp: 3,
  });
  inside(zone.shape, fx.budget.count(10, 3), fx.rng, (px, pz) => puff(px, pz, fx.rng.range(3, 6), fx.rng.range(0.5, 0.8), fx.rng.range(0.7, 1.2)));
  fx.ring.pulse({ x, z, r: [0.3, (zone.shape.r ?? 2) * 1.05], width: [0.7, 0.1], style: 'shock', life: 0.5, hex: '#FFF4EA', to: '#C9BFC8', erode: 0.7 });
  const cloud = every(fx.low ? 0.22 : 0.1, () => inside(zone.shape, 1, fx.rng, (px, pz) => puff(px, pz, fx.rng.range(0.6, 1.5), fx.rng.range(0.6, 1), fx.rng.range(0.9, 1.5))));
  return {
    update(now, dt) {
      surface.follow(now);
      if (dt > 0 && fx.now < now.until - 0.9) cloud(dt);
    },
    end: surface.end,
  };
};

/** Mud: glossy and brown, with slow thick ripples and bubbles that burst. */
const mire = (fx, e, zone) => {
  const surface = paint(fx, zone, { style: 'ground', hex: MUD.dark, to: MUD.light, edge: 0.16, fill: 0.96, grow: 0.3 });
  const [x, z] = middle(zone.shape);
  const fling = (px, pz, n, speed) => fx.particles.burst({
    n, imp: 3, x: px, y: surface.height(px, pz) + 0.1, z: pz, spread: 0.1, cell: 'dab', size: [0.1, 0.26], life: [0.4, 0.8], speed: [speed * 0.3, speed], up: [speed * 0.5, speed], gravity: 14, floor: surface.height(px, pz) + 0.03, hex: MUD.light, to: MUD.dark, bright: 1, erode: 0.2,
  });
  fling(x, z, 22, 4);
  const swell = every(0.5, () => ripple(fx, zone.shape, 1.1, { width: [0.16, 0.08], life: 1.9, hex: MUD.light, to: MUD.dark, alpha: 0.9, ease: 1.1 }));
  const gloss = every(0.3, () => inside(zone.shape, 1, fx.rng, (px, pz) => {
    if (distanceTo(zone.shape, px, pz) < -0.4) fx.cards.put({ x: px, y: surface.height(px, pz) + 0.04, z: pz, align: 'flat', turn: fx.rng.range(-0.3, 0.3), cell: 'wisp', size: fx.rng.range(0.5, 1), life: 1.4, hex: MUD.gloss, bright: 0.9, appear: 0.35, erode: 1.1, imp: 1 });
  }));
  const bubble = every(0.24, () => inside(zone.shape, 1, fx.rng, (px, pz) => {
    const size = fx.rng.range(0.2, 0.4);
    const life = fx.rng.range(0.4, 0.7);
    fx.cards.put({ x: px, y: surface.height(px, pz) + 0.02, z: pz, v: [0, 0.12, 0], cell: 'dab', size: size * 0.4, end: 2.5, life, hex: MUD.light, to: MUD.gloss, bright: 0.85, erode: 0, imp: 2 });
    fx.handles.after(life, () => fling(px, pz, 3, 1.8));
  }));
  return {
    update(now, dt) {
      surface.follow(now);
      if (dt <= 0 || ending(fx, now)) return;
      swell(dt);
      gloss(dt);
      bubble(dt);
      // Whoever wades in it drags thick rings behind him.
      for (const a of fx.s.actors) {
        if (a.alive && Math.hypot(a.x - a.px, a.z - a.pz) > 0.01 && distanceTo(now.shape, a.x, a.z) < 0 && fx.rng.next() < dt * 8) fling(a.x, a.z, 2, 2.4);
      }
    },
    end: surface.end,
  };
};

// ---- What is left of other spells ----------------------------------------------------------------

const rime = (fx, e, zone) => {
  const surface = paint(fx, zone, { style: 'strokes', hex: '#FFFFFF', to: ICE.body, fill: 0.7, edge: 0.4, grow: 0.15, fade: 1 });
  const glint = every(0.2, () => inside(zone.shape, 1, fx.rng, (x, z) => fx.particles.put({ x, y: surface.height(x, z) + 0.06, z, cell: 'flake', size: 0.16, life: 0.2, hex: '#FFFFFF', bright: 1.9, erode: 0.2, imp: 1 })));
  return {
    update(now, dt) {
      surface.follow(now);
      if (dt > 0 && !ending(fx, now)) glint(dt);
    },
    end: surface.end,
  };
};

const slag = (fx, e, zone) => {
  const surface = paint(fx, zone, { style: 'burning', hex: '#FFB03A', to: FLAME.deep, grow: 0.12 });
  const [x, z] = middle(zone.shape);
  const spit = every(0.14, () => inside(zone.shape, 1, fx.rng, (px, pz) => embers(fx, px, surface.height(px, pz) + 0.1, pz, 2, 0.1, 1.8, 2)));
  return {
    update(now, dt) {
      surface.follow(now);
      if (dt <= 0 || ending(fx, now)) return;
      spit(dt);
      fx.light.glow(x, now.y + 0.6, z, FLAME.body, 8 + 2 * fx.rng.next(), 4);
    },
    end: surface.end,
  };
};

const ALL = { water_sheet: sheet, tide_lake: sheet, mirrorpool, ice_sheet: ice, steam, mire, rime, slag };

export function register(vfx) {
  // A spell's own file comes first: what it has drawn for itself stays.
  for (const [kind, travel] of Object.entries(ALL)) if (!vfx.has(`zone:${kind}`)) vfx.register(`zone:${kind}`, { travel });
}
