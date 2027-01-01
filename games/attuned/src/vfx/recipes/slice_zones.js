// Surfaces on the ground (VISUAL 7b.3). Each holds a decal of the game for as long as the rule holds,
// so the outline is the rule; flames, wisps and arcs stand on it.
import { contains, distanceTo } from '../../core/shapes.js';
import { elements } from '../../data/elements.js';
import { alongEdge, inside } from '../outline.js';
import { embers, FLAME, ICE, lightning, smoke, sparks } from './common.js';

const TIDE = elements.tide.palette;
const FADE = 0.5;
// The decal would be worn away before the zone stops hurting; so its fade is cut off while it still shows.
const OUTLAST = 0.3;

/** Seconds a lane takes to lay itself from its start. The lane of a dash was painted while he ran (`lane`). */
function layTime(fx, zone) {
  if (fx.data.spells[zone.spell]?.kind.startsWith('dash.')) return 0;
  return zone.shape.type === 'capsule' ? 0.25 : 0.12;
}

/** Share of the way from a lane's start to its end at a point. */
function along(shape, x, z) {
  if (shape.type !== 'capsule') return 0;
  const dx = shape.bx - shape.ax;
  const dz = shape.bz - shape.az;
  return Math.max(0, Math.min(1, ((x - shape.ax) * dx + (z - shape.az) * dz) / (dx * dx + dz * dz || 1)));
}

const wet = (fx, x, z) => {
  if (fx.world.waterDepth(x, z) > 0.02) return true;
  const { zones } = fx.s;
  for (let i = 0; i < zones.length; i++) if (fx.data.surfaces.kinds[zones[i].kind]?.water && contains(zones[i].shape, x, z)) return true;
  return false;
};

const LANE = {
  ice_ribbon: { style: 'ice', hex: '#A9D8FF', to: ICE.deep },
  burning: { style: 'burning', hex: FLAME.body, to: FLAME.deep },
};

/** What a dash paints behind itself until its zone lies there. */
export function lane(fx, e) {
  const { zone, w } = fx.data.spells[e.spell].args;
  const n = e.path.length - 3;
  const shape = { type: 'capsule', ax: e.path[0], az: e.path[2], bx: e.path[n], bz: e.path[n + 2], r: w / 2 };
  fx.decal.look({ ...LANE[zone], shape, grow: e.dur, life: e.dur + 0.12, fade: 0.1, edge: 0 });
}

const base = (fx, zone, o) => ({ shape: zone.shape, t0: zone.t0, until: zone.until + OUTLAST, fade: FADE, floor: fx.world.waterDepth(zone.shape.x ?? zone.shape.ax, zone.shape.z ?? zone.shape.az) > 0 ? zone.y : -1000, ...o });

/** Keeps a held decal in step with its zone. */
function follow(decal, o, zone, change) {
  const until = zone.until + OUTLAST;
  if (o.until === until && o.shape === zone.shape && !change) return;
  o.until = until;
  o.shape = zone.shape;
  decal.set(o);
}

const ice = (fx, e, zone) => {
  const o = base(fx, zone, { ...LANE.ice_ribbon, grow: layTime(fx, zone) });
  const decal = fx.decal.hold('zone', o);
  let next = fx.now + 0.6;
  return {
    update(now, dt) {
      follow(decal, o, now);
      if (dt <= 0 || fx.now < next || fx.now > now.until - FADE) return;
      next = fx.now + 0.12;
      inside(now.shape, 1, fx.rng, (x, z) => fx.particles.put({ x, y: Math.max(fx.ground(x, z), o.floor) + 0.08, z, cell: 'flake', size: 0.2, life: 0.18, hex: '#FFFFFF', bright: 2, erode: 0.2, imp: 1 }));
    },
    event(e2) {
      // Fire ends the ice early and lays a puddle in its place.
      if (e2.type === 'zone.end' && fx.now < o.until - OUTLAST - FADE) melt(fx, zone.shape);
    },
    end: () => decal.end(),
  };
};

/** Plates sag and break into water under a line of steam. */
function melt(fx, shape) {
  fx.solids.melt(shape);
  fx.decal.look({ shape, style: 'ice', hex: '#7FB4D8', to: '#2A5A78', life: 0.45, fade: 0.4 });
  inside(shape, fx.budget.count(16, 3), fx.rng, (x, z) => fx.cards.put({
    x, y: fx.ground(x, z) + 0.25, z, v: [0, fx.rng.range(1, 2), 0], drag: 0.8, cell: ['wisp', 'puff'], size: fx.rng.range(0.6, 1.1), end: 1.9, life: fx.rng.range(0.7, 1.3), delay: fx.rng.next() * 0.3,
    hex: '#FFF4EA', to: '#C9BFC8', bright: 1.05, appear: 0.15, erode: 1, imp: 2,
  }));
}

const burning = (fx, e, zone) => {
  const lay = layTime(fx, zone);
  const o = base(fx, zone, { ...LANE.burning, grow: lay });
  const decal = fx.decal.hold('zone', o);
  const flames = [];
  const light = (x, z, size) => {
    if (wet(fx, x, z)) return;
    const born = Math.max(fx.now, zone.t0 + along(zone.shape, x, z) * lay);
    const life = zone.until - born - fx.rng.next() * 0.35;
    if (life < 0.1) return;
    flames.push(fx.cards.put({
      x, y: fx.ground(x, z) - size * 0.08, z, cell: 'tongue', anim: 'flame', align: 'up', turn: 0, pivot: 1, thin: 0.85, size, end: 0.75, life, delay: born - fx.now, appear: 0.03,
      hex: '#ffffff', to: '#FF9A6A', bright: 1.45, erode: 0.7, imp: 4,
    }));
  };
  const n = fx.low ? 8 : 20;
  alongEdge(zone.shape, n, (x, z, ox, oz) => light(x - ox * 0.12, z - oz * 0.12, fx.rng.range(0.5, 0.85)));
  if (!fx.low) inside(zone.shape, 9, fx.rng, (x, z) => light(x, z, fx.rng.range(0.3, 0.6)));
  let ember = 0;
  let fume = 0.4;
  return {
    update(now, dt) {
      follow(decal, o, now);
      if (dt <= 0 || fx.now > now.until - FADE) return;
      ember -= dt;
      fume -= dt;
      if (ember <= 0) {
        ember = 0.09;
        inside(now.shape, 1, fx.rng, (x, z) => { if (!wet(fx, x, z)) embers(fx, x, fx.ground(x, z) + 0.2, z, 1, 0.2, 1.8, 1); });
      }
      if (fume <= 0) {
        fume = 0.55;
        inside(now.shape, 1, fx.rng, (x, z) => smoke(fx, x, fx.ground(x, z) + 0.7, z, 1, 0.8, 1.5, 1.4));
      }
      fx.light.glow(now.shape.x ?? (now.shape.ax + now.shape.bx) / 2, now.y + 0.9, now.shape.z ?? (now.shape.az + now.shape.bz) / 2, FLAME.body, 14 + 5 * fx.rng.next(), 7);
    },
    end() {
      decal.end();
      for (const id of flames) fx.cards.kill(id);
    },
  };
};

const puddle = (fx, e, zone) => {
  const o = base(fx, zone, { style: 'water', hex: TIDE.shadow, to: '#1E5A50', grow: 0.25, edge: zone.electrified ? 1 : 0 });
  const decal = fx.decal.hold('zone', o);
  let strikeAt = zone.electrified ? fx.now : Infinity;
  let arcUntil = zone.electrified ? fx.now + 3 : -Infinity;
  let next = 0;
  let ripple = 0.3;
  return {
    update(now, dt) {
      const charged = now.electrified || fx.now < arcUntil ? 1 : 0;
      follow(decal, o, now, o.edge !== charged && ((o.edge = charged), true));
      if (dt <= 0) return;
      ripple -= dt;
      if (ripple <= 0) {
        ripple = 0.7;
        inside(now.shape, 1, fx.rng, (x, z) => {
          const room = -distanceTo(now.shape, x, z);
          if (room > 0.12) fx.ring.pulse({ x, z, r: [0.05, Math.min(0.5, room)], width: [0.04, 0.02], life: 0.9, hex: TIDE.core, alpha: 0.6, ease: 1.3 });
        });
      }
      if (fx.now < strikeAt || !charged || fx.now < next) return;
      next = fx.now + 0.075;
      // Arcs skate over the surface in jumps.
      for (let i = 0; i < (fx.low ? 1 : 2); i++) {
        const ends = [];
        inside(now.shape, 2, fx.rng, (x, z) => ends.push(x, Math.max(fx.ground(x, z), o.floor) + 0.09, z));
        lightning(fx, ...ends, { width: 0.035, forks: 2, life: 0.05, after: 0.12 });
        if (i === 0) sparks(fx, ends[0], ends[1], ends[2], 2, 3);
      }
    },
    event(e2) {
      if (e2.type !== 'zone.electrify') return;
      strikeAt = e2.strikeAt ?? fx.now + 0.3;
      arcUntil = strikeAt + 3;
    },
    end: () => decal.end(),
  };
};

export function register(vfx) {
  vfx.register('zone:ice_ribbon', { travel: ice });
  vfx.register('zone:burning', { travel: burning });
  vfx.register('zone:puddle', { travel: puddle });
}
