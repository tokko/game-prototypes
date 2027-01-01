// Void (VISUAL 4.5, 7.5): it takes light away. Black spheres, one thin bright ring, torn edges;
// everything runs inwards, holds still for a breath, and snaps.
import { elements } from '../../data/elements.js';

const TURN = Math.PI * 2;
const VOID = elements.void.palette;
const BLACK = '#07030C';
const DARK = '#1A0A2A';
const CORE = '#7A3CFF';
const GLOW = '#FF5AD0';
const RIM = VOID.body;
const STAR = VOID.accent;
const at = { x: 0, y: 0, z: 0 };
const hand = { x: 0, y: 0, z: 0 };

// ---- What all of them share --------------------------------------------------------------------

/** A black ball with a bright rim that its owner moves: middle and radius. */
function orb(fx, hex = RIM) {
  const shell = fx.shell.take();
  const o = { pattern: 'void', hex, line: '#FFFFFF', fill: 1, strength: 0.9, lineStrength: 0, still: true, alpha: 1 };
  return {
    set(x, y, z, r) {
      Object.assign(o, { x, y: y - r, z, r, h: r * 2, alpha: r > 0.01 ? 1 : 0 });
      shell?.set(o);
    },
    end: () => shell?.end(),
  };
}

/** Shade on the ground: the only light a Void spell gives is the light it takes. */
function shade(fx, x, z, r, life, alpha = 0.5, hex = VOID.shadow) {
  fx.ring.pulse({ x, z, r: 0.01, width: r * 2, style: 'pool', hex, to: VOID.deep, alpha, life, erode: 0.5, lift: 0.04 });
}

/** A perfect thin ring that faces the camera and closes. */
function closing(fx, x, y, z, size, life, hex = GLOW, delay = 0, end = 0.05) {
  fx.cards.put({ x, y, z, cell: 'ring', size, end, life, delay, turn: 0, hex, to: RIM, bright: 1.7, add: 0.3, erode: 0, imp: 4 });
}

/** Motes that are born at the edge and die in the middle. */
function inward(fx, x, y, z, r, n, life = [0.25, 0.45], flat = false, imp = 3) {
  fx.particles.burst({
    n, imp, x, y, z, ...(flat ? { disc: r } : { spread: r }), pull: [x, y, z], bow: [0.1, r * 0.4], cell: ['spark', 'shard', 'dab'], align: 'velocity', size: [0.07, 0.2], end: 0.3, thin: 0.9,
    life, hex: STAR, to: RIM, bright: 1.5, erode: 0,
  });
}

/** Light bends towards a place for a moment: needs the tier with the finished picture. */
function pinch(fx, x, y, z, r, k, life) {
  fx.screen.lens({ x, y, z, r, k: -k });
  fx.handles.after(life, () => fx.screen.lens(null));
}

/** A burst played backwards: shards and a ring close on a point, it holds its breath, and snaps. */
function collapse(fx, x, y, z, r, o = {}) {
  const hold = o.hold ?? 0.07;
  const close = o.close ?? 0.1;
  const ball = orb(fx);
  let snapped = false;
  closing(fx, x, y, z, r * 3, close);
  inward(fx, x, y, z, r * 1.5, 18, [close * 0.8, close + 0.02]);
  fx.handles.add({
    name: 'void collapse', until: fx.now + close + hold + 0.12,
    update(dt, age) {
      // Grows while it swallows, stands dead still, then is gone within three frames.
      const k = Math.min(1, age / close);
      const left = age - close - hold;
      ball.set(x, y, z, r * 0.5 * (left <= 0 ? k : Math.max(0, 1 - left / 0.06)));
      if (left < 0 || snapped) return;
      snapped = true;
      rip(fx, x, y, z, r);
      o.snap?.();
    },
    end: () => ball.end(),
  });
}

/** The snap: hairlines torn through a point, a white ring of one breath, and dark splinters. */
function rip(fx, x, y, z, r) {
  fx.cards.put({ x, y, z, cell: 'ring', size: r * 0.8, end: 2.6, life: 0.13, turn: 0, hex: '#F6C8FF', to: RIM, bright: 1.9, add: 0.3, erode: 0, imp: 4 });
  fx.cards.put({ x, y, z, cell: 'glow', size: r * 3, end: 0.7, life: 0.14, hex: RIM, bright: 1.1, add: 1, erode: 0, imp: 3 });
  const turn = fx.rng.next() * TURN;
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * TURN + fx.rng.range(-0.3, 0.3);
    fx.particles.put({ x, y, z, cell: 'needle', size: r * fx.rng.range(0.9, 1.7), end: 1.3, thin: 0.5, pivot: 0.9, turn: a, life: 0.16, hex: i % 2 ? '#FFFFFF' : RIM, to: VOID.deep, bright: 1.6, erode: 0.5, imp: 4 });
    fx.particles.put({ x, y, z, cell: 'shard', size: r * 0.5, end: 0.2, v: [Math.cos(a) * 3, fx.rng.range(0, 3), Math.sin(a) * 3], drag: 5, gravity: -3, life: 0.5, hex: BLACK, to: VOID.deep, erode: 0.4, imp: 3 });
  }
}

/** Ground without life: grass lies flat and grey, a few motes fall upwards. */
function absence(fx, x, z, r, life) {
  fx.decal.look({ x, z, r, mask: 'blot', hex: '#2A2430', to: '#4A4450', life, grow: 0.06, alpha: 0.7 });
  fx.render.bend.stamp(x, z, r * 1.3, 0, 0, 'flat');
  fx.particles.burst({ n: 7, imp: 2, x, y: fx.ground(x, z) + 0.05, z, disc: r * 0.9, up: [0.5, 1.2], cell: 'dab', size: [0.04, 0.09], end: 0.3, life: [0.9, 1.8], gravity: -0.5, hex: RIM, to: VOID.deep, bright: 1.1, erode: 0 });
}

/** An almond-shaped tear with stars in it, upright and turned to the camera. Its edge never rests. */
function tear(fx, tall) {
  const points = 14;
  const edge = fx.ribbon.take({ style: 'streak', hex: RIM, to: RIM, bright: 1.5, add: 0.35, erode: 0 });
  const white = fx.ribbon.take({ style: 'streak', hex: '#FFFFFF', to: STAR, bright: 1.3, erode: 0 });
  const dark = fx.ribbon.take({ style: 'thread', hex: BLACK, to: BLACK, erode: 0 });
  const core = fx.ribbon.take({ style: 'streak', hex: BLACK, to: VOID.shadow, erode: 0 });
  const wide = new Float32Array(points);
  let frame = -1;
  let twinkle = 0;
  return {
    /** Foot of the tear and how far it is open, from 0 to 1. */
    set(x, y, z, open, dt = 0) {
      const now = Math.floor(fx.now * 14);
      if (now !== frame) for (let i = 0; i < points; i++) wide[i] = fx.rng.range(0.75, 1.2);
      frame = now;
      for (let i = 0; i < points; i++) {
        const u = i / (points - 1);
        const half = tall * 0.19 * Math.sin(Math.PI * u) ** 1.3 * open * wide[i];
        const h = y + tall * (0.5 + (u - 0.5) * (0.4 + 0.6 * Math.sqrt(open)));
        edge?.set(i, x, h, z, half * 1.45 + 0.05 * open);
        white?.set(i, x, h, z, half * 1.14 + 0.018 * open);
        core?.set(i, x, h, z, half);
        dark?.set(i, x, h, z, half);
      }
      twinkle -= dt;
      if (dt <= 0 || twinkle > 0 || open < 0.5) return;
      twinkle = 0.05;
      const u = fx.rng.range(0.22, 0.78);
      const side = fx.rng.range(-0.1, 0.1) * tall * Math.sin(Math.PI * u);
      fx.particles.put({ x: x + side, y: y + u * tall, z: z + side * 0.3, cell: 'spark', thin: 1.5, turn: 0, size: fx.rng.range(0.06, 0.16), life: 0.35, hex: STAR, bright: 1.8, erode: 0, imp: 4 });
    },
    end(fade = 0) { for (const r of [edge, white, core, dark]) r?.release(fade); },
  };
}

// ---- Null Dart ---------------------------------------------------------------------------------

/** What was drained runs back along the way the dart came, into his hand. */
function drain(fx, e, n) {
  if (!fx.socket(e.src, 'Cast_R', hand)) return;
  const count = fx.budget.count(n, 3);
  for (let i = 0; i < count; i++) {
    const mana = i % 3 === 0;
    fx.particles.put({
      x: e.x + fx.rng.range(-0.3, 0.3), y: e.y + fx.rng.range(-0.5, 0.5), z: e.z + fx.rng.range(-0.3, 0.3), pull: [hand.x, hand.y, hand.z], bow: [0.1, 0.7], align: 'velocity',
      cell: mana ? 'dab' : 'spark', thin: mana ? 0.8 : 1.4, size: fx.rng.range(0.1, 0.22), end: 0.5, stretch: 0.04, life: fx.rng.range(0.32, 0.5), delay: 0.14 + (i / count) * 0.16, hex: mana ? '#8FA2FF' : STAR, to: RIM, bright: 1.6, erode: 0, imp: 4,
    });
  }
}

const dart = {
  tell(fx, e) {
    const ball = orb(fx);
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    if (fx.socket(e.actor, 'Cast_R', at)) closing(fx, at.x, at.y, at.z, 1.1, lasts);
    fx.handles.add({
      name: e.spell, owner: e.actor, until: e.releaseAt,
      update(dt, age) { if (fx.socket(e.actor, 'Cast_R', at)) ball.set(at.x, at.y, at.z, 0.16 * Math.min(1, age / lasts)); },
      end: () => ball.end(),
    });
  },
  travel(fx, e, view) {
    const needle = fx.solids.hold({ shape: 'wedge', hex: CORE, bright: 1.6 });
    const halo = fx.ribbon.take({ style: 'streak', hex: GLOW, to: CORE, width: 0.24, life: 0.26, bright: 1.2, add: 0.6, gap: 0.3, erode: 0.7 });
    const wake = fx.ribbon.take({ style: 'streak', hex: CORE, to: DARK, width: 0.11, life: 0.34, gap: 0.3, erode: 0.5 });
    const ring = fx.cards.put({ x: view.x, y: view.y, z: view.z, cell: 'ring', size: 0.62, turn: 0, life: 20, hex: GLOW, bright: 1.3, add: 0.4, erode: 0, imp: 4 });
    const ball = orb(fx);
    const dir = [0, 0, 1];
    return {
      update(p, dt, here) {
        dir[0] = here.dx;
        dir[1] = here.dy;
        dir[2] = here.dz;
        needle?.set(here.x - dir[0] * 0.3, here.y - dir[1] * 0.3, here.z - dir[2] * 0.3, dir, [0.22, 1.15, 0.22]);
        ball.set(here.x, here.y, here.z, 0.17);
        halo?.push(here.x - dir[0] * 0.2, here.y, here.z - dir[2] * 0.2);
        wake?.push(here.x - dir[0] * 0.2, here.y, here.z - dir[2] * 0.2);
        fx.cards.move(ring, here.x, here.y, here.z);
        if (dt > 0) inward(fx, here.x - dir[0] * 0.4, here.y, here.z - dir[2] * 0.4, 0.5, 2, [0.14, 0.24]);
      },
      event(end) {
        if (end.type !== 'projectile.end' || end.why === 'hit') return;
        collapse(fx, end.x, Math.max(end.y, fx.ground(end.x, end.z) + 0.25), end.z, 0.4);
        absence(fx, end.x, end.z, 0.5, 2);
      },
      end() {
        needle?.end();
        ball.end();
        halo?.release();
        wake?.release();
        fx.cards.kill(ring);
      },
    };
  },
  impact(fx, e) {
    if (e.type !== 'hit') return;
    collapse(fx, e.x, e.y, e.z, 0.62, { hold: 0.06 });
    drain(fx, e, 26);
    shade(fx, e.x, e.z, 1.5, 0.5, 0.6);
    absence(fx, e.x, e.z, 0.6, 2);
  },
};

// ---- Gravity Well ------------------------------------------------------------------------------

const MIDDLE = 1.2;

/** As long as it pulls: black ball, bright ring, and everything loose spirals in. */
const wellZone = {
  travel(fx, e, zone) {
    const { x, z, r } = zone.shape;
    const ground = fx.ground(x, z);
    const y = ground + (fx.data.spells.gravity_well.args.height ?? MIDDLE);
    const ball = orb(fx);
    const pool = fx.ring.hold({ x, z, r: 0.01, width: r * 2.1, style: 'pool', hex: BLACK, to: VOID.deep, alpha: 0.85, lift: 0.04 });
    const edge = fx.ring.hold({ x, z, r: r - 0.04, width: 0.07, hex: RIM, bright: 1.3, alpha: 0.9 });
    const halo = fx.cards.put({ x, y, z, cell: 'ring', size: 1.95, turn: 0, life: 60, hex: '#FFFFFF', bright: 1.9, erode: 0, imp: 4 });
    const glow = fx.cards.put({ x, y, z, cell: 'glow', size: 3.4, life: 60, hex: RIM, bright: 0.6, add: 1, erode: 0, imp: 4 });
    const armCount = fx.low ? 3 : 5;
    const arms = Array.from({ length: armCount }, (_, i) => ({ a: (i / armCount) * TURN, line: fx.ribbon.take({ style: 'streak', hex: STAR, to: RIM, bright: 1.3, dim: 0.8, add: 0.3, erode: 0.85 }) }));
    let feed = 0;
    let beat = 0;
    let bend = 0;
    return {
      update(now, dt) {
        const age = fx.now - now.t0;
        const open = Math.min(1, age / 0.14);
        const breath = 1 + 0.06 * Math.sin(age * 9);
        ball.set(x, y, z, 0.62 * open * (2 - open) * breath);
        // Arms of bent light wind into the ball.
        for (const arm of arms) {
          for (let i = 0; i < 16; i++) {
            const u = i / 15;
            const far = 0.45 + (r * 0.86 - 0.45) * u ** 1.3 * open;
            const a = arm.a - age * 3.2 + u * 2.3;
            arm.line?.set(i, x + Math.sin(a) * far, ground + 0.15 + (y - ground - 0.15) * (1 - u) ** 1.8, z + Math.cos(a) * far, 0.085 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)));
          }
        }
        fx.screen.lens({ x, y, z, r: r * 0.85, k: -0.42 * open });
        if (dt <= 0) return;
        for (feed += dt * (fx.low ? 30 : 75); feed >= 1; feed--) {
          const a = fx.rng.next() * TURN;
          const d = r * fx.rng.range(0.55, 1);
          const px = x + Math.sin(a) * d;
          const pz = z + Math.cos(a) * d;
          const grass = fx.rng.next() < 0.55;
          fx.particles.put({
            x: px, y: fx.ground(px, pz) + fx.rng.range(0.05, 0.5), z: pz, pull: [x, y, z], bow: [0.4, 1.5], align: 'velocity', cell: grass ? ['needle', 'shard'] : 'spark', size: fx.rng.range(0.1, 0.3), end: 0.25,
            thin: grass ? 0.8 : 1.3, life: fx.rng.range(0.5, 0.85), hex: grass ? '#8C7A46' : STAR, to: grass ? VOID.deep : RIM, bright: grass ? 1 : 1.5, erode: 0, imp: 3,
          });
        }
        beat -= dt;
        if (beat <= 0) {
          beat = 0.5;
          fx.ring.pulse({ x, z, r: [r, 0.4], width: [0.1, 0.05], ease: 0.6, life: 0.48, hex: RIM, to: '#FFFFFF', bright: 1.5 });
        }
        bend -= dt;
        if (bend > 0) return;
        bend = 0.12;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TURN + age;
          const sin = Math.sin(a);
          const cos = Math.cos(a);
          fx.render.bend.stamp(x + sin * r * 0.62, z + cos * r * 0.62, r * 0.4, -sin * 0.8 - cos * 0.5, -cos * 0.8 + sin * 0.5, 'bend');
        }
      },
      end() {
        pool.end();
        edge.end();
        ball.end();
        fx.cards.kill(halo);
        fx.cards.kill(glow);
        for (const arm of arms) arm.line?.release(0.08);
        fx.screen.lens(null);
        close(fx, x, y, z, r);
      },
    };
  },
};

/** The well shuts: one last gulp, silence, then a white ring and the ground hops inwards. */
function close(fx, x, y, z, r) {
  inward(fx, x, y, z, r * 0.8, 34, [0.12, 0.2], false, 4);
  fx.ring.pulse({ x, z, r: [r, 0.3], width: [0.3, 0.1], ease: 1, life: 0.14, hex: '#FFFFFF', to: RIM, bright: 1.7 });
  collapse(fx, x, y, z, 1.25, {
    close: 0.14, hold: 0.1,
    snap() {
      fx.screen.shake('small');
      fx.ring.pulse({ x, z, r: [0.4, r * 0.7], width: [0.5, 0.05], life: 0.16, hex: '#FFFFFF', to: RIM, bright: 1.9 });
      fx.particles.burst({ n: 24, imp: 3, x, y: fx.ground(x, z) + 0.1, z, disc: r * 0.9, up: [1, 2.6], radial: [-2.4, -1], gravity: 11, cell: ['shard', 'needle'], size: [0.07, 0.18], life: [0.35, 0.6], hex: '#8C7A46', to: VOID.deep, erode: 0.2 });
    },
  });
  pinch(fx, x, y, z, r, 0.55, 0.24);
  // A pinwheel of flattened grass stays.
  fx.decal.look({ x, z, r: r * 0.92, mask: 'rays', hex: '#2C2434', to: '#4A4052', life: 5, grow: 0.15, alpha: 0.6 });
  fx.decal.look({ x, z, r: r * 0.42, mask: 'blot', hex: '#150E1C', to: '#2C2434', life: 5, grow: 0.1, alpha: 0.75 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TURN;
    fx.render.bend.stamp(x + Math.sin(a) * r * 0.55, z + Math.cos(a) * r * 0.55, r * 0.4, -Math.cos(a), Math.sin(a), 'flat');
  }
}

const well = {
  tell(fx, e) {
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    const { r } = fx.data.spells.gravity_well.args;
    // The place goes quiet and dark before anything is there.
    fx.ring.pulse({ x: e.tx, z: e.tz, r: [r, 0.5], width: [0.06, 0.16], ease: 0.7, life: lasts, hex: RIM, to: '#FFFFFF', bright: 1.5 });
    shade(fx, e.tx, e.tz, r * 0.8, lasts + 0.3, 0.45);
    fx.handles.add({
      name: e.spell, owner: e.actor, until: e.releaseAt,
      update(dt) { if (dt > 0 && fx.socket(e.actor, 'Cast_R', at)) inward(fx, at.x, at.y, at.z, 0.9, 2, [0.1, 0.18]); },
    });
  },
  impact(fx, e) {
    if (e.type !== 'hit') {
      if (e.part === 'impact') {
        const y = fx.ground(e.x, e.z) + MIDDLE;
        closing(fx, e.x, y, e.z, 2.8, 0.16);
        inward(fx, e.x, y, e.z, 2.6, 26, [0.12, 0.2]);
      }
      return;
    }
    // Each pull tears a shred off whoever is held.
    const pull = fx.s.zones.find((zone) => zone.kind === 'gravity_well' && zone.cast === e.cast);
    if (!pull) return;
    const { x, z } = pull.shape;
    fx.particles.burst({ n: 7, imp: 3, x: e.x, y: e.y, z: e.z, spread: 0.45, pull: [x, fx.ground(x, z) + MIDDLE, z], bow: [0.2, 0.8], align: 'velocity', cell: ['shard', 'spark'], size: [0.12, 0.26], end: 0.3, life: [0.3, 0.5], hex: STAR, to: RIM, bright: 1.5, erode: 0 });
    closing(fx, e.x, e.y, e.z, 1.3, 0.16, RIM);
  },
};

// ---- Eclipse -----------------------------------------------------------------------------------

const eclipse = {
  tell(fx, e) {
    const disc = orb(fx);
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    fx.handles.add({
      name: e.spell, owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        if (!between(fx, e.actor)) return;
        const k = Math.min(1, age / lasts);
        disc.set(at.x, at.y, at.z, 0.3 * k);
        if (dt > 0) inward(fx, at.x, at.y, at.z, 1.3, 3, [0.1, 0.2]);
      },
      end: () => disc.end(),
    });
    if (between(fx, e.actor)) closing(fx, at.x, at.y, at.z, 1.8, lasts, GLOW, 0, 0.3);
  },
  travel(fx, e, view) {
    const { w, wMax } = fx.data.spells.eclipse.args;
    const corona = { style: 'light', hex: GLOW, core: CORE, bright: 1, add: 1, alpha: 0.5 };
    const core = { style: 'dark', hex: CORE, core: GLOW, white: 1.2, alpha: 1 };
    const glow = fx.beam.take({ ...corona, ax: view.ax, ay: view.ay, az: view.az, bx: view.bx, by: view.by, bz: view.bz, width: 0.01 });
    const dark = fx.beam.take({ ...core, ax: view.bx, ay: view.by, az: view.bz, bx: view.ax, by: view.ay, bz: view.az, width: 0.01 });
    const disc = orb(fx);
    const far = orb(fx);
    const halo = fx.cards.put({ x: view.ax, y: view.ay, z: view.az, cell: 'ring', size: 1, turn: 0, life: 60, hex: GLOW, bright: 1.3, add: 0.4, erode: 0, imp: 4 });
    const crown = fx.cards.put({ x: view.bx, y: view.by, z: view.bz, cell: 'ring', size: 1, turn: 0, life: 60, hex: GLOW, bright: 1.3, add: 0.4, erode: 0, imp: 4 });
    const poolCount = fx.low ? 2 : 4;
    const pools = Array.from({ length: poolCount }, (_, i) => ({ u: (i + 0.5) / poolCount, o: { x: 0, z: 0, r: 0.01, width: 7.5, style: 'pool', hex: DARK, to: VOID.deep, alpha: 0, lift: 0.04 }, ring: null }));
    for (const p of pools) p.ring = fx.ring.hold(p.o);
    let last = view;
    let age = 0;
    let flakes = 0;
    let started = false;
    return {
      update(now, dt) {
        last = now;
        age += dt;
        if (!between(fx, now.owner)) Object.assign(at, { x: now.ax, y: now.ay, z: now.az });
        const { ramp } = now;
        const shoot = Math.min(1, age / 0.08);
        const bx = at.x + (now.bx - at.x) * shoot;
        const by = at.y + (now.by - at.y) * shoot;
        const bz = at.z + (now.bz - at.z) * shoot;
        // A beam as thin as the rule would vanish behind its own edge: it is drawn a third wider.
        const half = (w + (wMax - w) * ramp) * 0.66 * (1 + 0.05 * Math.sin(fx.now * 31));
        glow.set({ ...corona, ax: at.x, ay: at.y, az: at.z, bx, by, bz, width: half * 2.6 + 0.1, widthEnd: half * 2.6 + 0.1 });
        // It is laid from the far end, so that its strokes run towards him.
        dark.set({ ...core, ax: bx, ay: by, az: bz, bx: at.x, by: at.y, bz: at.z, width: half });
        disc.set(at.x, at.y, at.z, 0.3 + half * 0.5);
        far.set(bx, by, bz, half * 1.5 + 0.08);
        fx.cards.move(halo, at.x, at.y, at.z);
        fx.cards.resize(halo, (0.3 + half * 0.5) * 2.9 + 0.05 * Math.sin(fx.now * 40));
        fx.cards.move(crown, bx, by, bz);
        fx.cards.resize(crown, (half * 1.5 + 0.08) * 3);
        for (const p of pools) {
          p.o.x = at.x + (bx - at.x) * p.u;
          p.o.z = at.z + (bz - at.z) * p.u;
          p.o.alpha = 0.4 + 0.35 * ramp;
          p.ring?.set(p.o);
        }
        if (!started) {
          started = true;
          rip(fx, at.x, at.y, at.z, 0.6);
        }
        if (dt <= 0) return;
        for (flakes += dt * (fx.low ? 18 : 48) * (0.6 + ramp); flakes >= 1; flakes--) {
          const u = fx.rng.next();
          const a = fx.rng.next() * TURN;
          const d = half + fx.rng.range(0.25, 1);
          const px = at.x + (bx - at.x) * u;
          const pz = at.z + (bz - at.z) * u;
          const back = Math.max(0, u - 0.12);
          fx.particles.put({
            x: px + Math.cos(a) * d, y: at.y + (by - at.y) * u + Math.sin(a) * d, z: pz + Math.cos(a) * d * 0.4, pull: [at.x + (bx - at.x) * back, at.y + (by - at.y) * back, at.z + (bz - at.z) * back], bow: 0.15, align: 'velocity',
            cell: 'spark', thin: 1.2, size: fx.rng.range(0.1, 0.24), end: 0.3, life: fx.rng.range(0.2, 0.35), hex: STAR, to: RIM, bright: 1.5, erode: 0, imp: 3,
          });
        }
      },
      end() {
        glow.end();
        dark.end();
        disc.end();
        far.end();
        for (const p of pools) p.ring?.end();
        fx.cards.kill(halo);
        fx.cards.kill(crown);
        // The beam goes out like a struck string: a white line, then nothing but glass on the ground.
        fx.beam.take({ style: 'hair', ax: last.ax, ay: last.ay, az: last.az, bx: last.bx, by: last.by, bz: last.bz, hex: RIM, core: '#FFFFFF', bright: 1.5, white: 1.6, width: 0.05, life: 0.12 });
        const ux = last.bx - last.ax;
        const uz = last.bz - last.az;
        const long = Math.hypot(ux, uz) || 1;
        const line = { type: 'capsule', ax: last.ax + (ux / long) * 0.9, az: last.az + (uz / long) * 0.9, bx: last.bx, bz: last.bz, r: 0.16 + 0.16 * last.ramp };
        fx.decal.look({ shape: line, style: 'ground', hex: DARK, to: '#6A2C86', edge: 0.05, fill: 1, grow: 0.1, life: 3, fade: 1.2, alpha: 0.95 });
      },
    };
  },
  impact(fx, e) {
    if (e.type !== 'hit' || !fx.socket(e.src, 'Cast_R', hand)) return;
    // Ten blows a second: each is one ring and a few flakes of the victim that stream back.
    closing(fx, e.x, e.y, e.z, 1.3, 0.14, GLOW, 0, 0.5);
    fx.particles.burst({ n: 4, imp: 3, x: e.x, y: e.y, z: e.z, spread: 0.45, pull: [hand.x, hand.y, hand.z], bow: [0.1, 0.5], align: 'velocity', cell: ['shard', 'dab'], size: [0.1, 0.24], end: 0.4, life: [0.35, 0.55], hex: '#B98A8A', to: RIM, bright: 1.2, erode: 0 });
  },
};

/** The point between his hands, a little in front of the chest, into `at`. */
function between(fx, id) {
  const view = fx.actor(id);
  if (!view || !fx.socket(id, 'Cast_L', at) || !fx.socket(id, 'Cast_R', hand)) return false;
  at.x = (at.x + hand.x) / 2 + Math.sin(view.yaw) * 0.25;
  at.y = (at.y + hand.y) / 2;
  at.z = (at.z + hand.z) / 2 + Math.cos(view.yaw) * 0.25;
  return true;
}

// ---- Riftwalk ----------------------------------------------------------------------------------

// The open tear of each walker: the way back.
const tears = new Map();

const riftwalk = {
  tell(fx, e) {
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    const y = fx.ground(e.x, e.z);
    const h = fx.actor(e.actor)?.h ?? 1.95;
    // Light leaves him from both sides: he is pressed into a line.
    fx.beam.take({ style: 'hair', ax: e.x, ay: y, az: e.z, bx: e.x, by: y + h * 1.35, bz: e.z, hex: RIM, core: '#FFFFFF', bright: 1.5, white: 1.7, width: 0.05, life: lasts + 0.08 });
    closing(fx, e.x, y + h * 0.55, e.z, h * 1.9, lasts);
    inward(fx, e.x, y + h * 0.5, e.z, 1.4, 20, [lasts * 0.7, lasts]);
    shade(fx, e.x, e.z, 1.6, lasts + 0.25, 0.6);
  },
  travel(fx, e) {
    const n = e.path.length - 3;
    const [x0, , z0] = e.path;
    const [x1, z1] = [e.path[n], e.path[n + 2]];
    const { startR } = fx.data.spells.riftwalk.args;
    const y = fx.ground(x0, z0);
    fx.ring.pulse({ x: x0, z: z0, r: [startR, 0.05], width: 0.06, ease: 1.2, life: 0.18, hex: GLOW, to: CORE, bright: 1.3, add: 0.3 });
    shade(fx, x0, z0, startR, 0.45, 0.6, DARK);
    closing(fx, x0, y + 1, z0, startR * 2.2, 0.12);
    inward(fx, x0, y + 1, z0, startR, 24, [0.08, 0.16]);
    absence(fx, x0, z0, 1.1, 3);
    const open = tears.get(e.actor);
    if (open) {
      open.until = fx.now;
      tears.delete(e.actor);
      return null;
    }
    const gate = tear(fx, 2.25);
    const seam = { type: 'capsule', ax: x0, az: z0, bx: x1, bz: z1, r: 0.055 };
    const wait = fx.data.spells.riftwalk.args.returnWindow;
    fx.decal.look({ shape: { ...seam, r: 0.16 }, style: 'ground', hex: DARK, to: DARK, fill: 1, edge: 0, grow: 0.08, life: wait, fade: 0.5, alpha: 0.6 });
    fx.decal.look({ shape: seam, style: 'ground', hex: CORE, to: GLOW, fill: 1, edge: 0.03, bright: 1.2, grow: 0.08, life: wait, fade: 0.5 });
    const state = { until: fx.now + e.dur + wait };
    tears.set(e.actor, state);
    let shut = -1;
    fx.handles.add({
      name: 'riftwalk tear', until: fx.now + e.dur + wait + 0.4,
      update(dt, age) {
        // Gone as soon as the way back is used or has run out.
        const again = fx.actor(e.actor)?.again;
        if (shut < 0 && (fx.now >= state.until || (age > e.dur + 0.2 && again?.spell !== e.spell))) shut = fx.now;
        const k = Math.min(1, age / 0.16);
        const size = shut < 0 ? k * (2 - k) : Math.max(0, 1 - (fx.now - shut) / 0.14);
        gate.set(x0, y + 0.08, z0, size, dt);
        if (size > 0) return;
        rip(fx, x0, y + 1.1, z0, 0.5);
        this.done = true;
      },
      end() {
        gate.end();
        if (tears.get(e.actor) === state) tears.delete(e.actor);
      },
    });
    return null;
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      collapse(fx, e.x, e.y, e.z, 0.55, { close: 0.06, hold: 0.06 });
      return;
    }
    if (e.type !== 'spell.arrive' || !e.shape || (e.part !== 'land' && e.part !== 'echo')) return;
    const { r } = e.shape;
    const y = fx.ground(e.x, e.z);
    const h = 2.6;
    // The world opens as a line, holds, and lets him out with a snap.
    const gate = tear(fx, h);
    shade(fx, e.x, e.z, r * 1.2, 0.5, 0.75);
    fx.beam.take({ style: 'hair', ax: e.x, ay: y, az: e.z, bx: e.x, by: y + h * 1.25, bz: e.z, hex: RIM, core: '#FFFFFF', bright: 1.5, white: 1.8, width: 0.06, life: 0.2 });
    fx.handles.add({
      name: 'riftwalk arrival', until: fx.now + 0.22,
      update(dt, age) { gate.set(e.x, y, e.z, age < 0.07 ? age / 0.07 : Math.max(0.01, 1 - (age - 0.07) / 0.14), dt); },
      end: () => gate.end(),
    });
    fx.handles.after(0.05, () => {
      fx.screen.shake('small');
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.2, r], width: [0.2, 0.06], ease: 2.2, life: 0.26, hex: GLOW, to: CORE, bright: 1.3, add: 0.4 });
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.1, r * 0.8], width: [1, 0.6], style: 'band', ease: 2, life: 0.32, hex: DARK, to: VOID.deep, alpha: 0.6, erode: 0.9 });
      rip(fx, e.x, y + 1.1, e.z, 1.1);
      fx.particles.burst({ n: 26, imp: 3, x: e.x, y: y + 0.9, z: e.z, spread: 0.4, speed: [4, 9], drag: 5, gravity: -2, cell: ['shard', 'spark'], align: 'velocity', size: [0.12, 0.3], end: 0.3, life: [0.25, 0.5], hex: STAR, to: RIM, bright: 1.5, erode: 0 });
      pinch(fx, e.x, y + 1, e.z, r, 0.4, 0.12);
    });
    absence(fx, e.x, e.z, 1.2, 2);
  },
};

export function register(vfx) {
  vfx.register('spell:null_dart', dart);
  vfx.register('spell:gravity_well', well);
  vfx.register('zone:gravity_well', wellZone);
  vfx.register('spell:eclipse', eclipse);
  vfx.register('spell:riftwalk', riftwalk);
}
