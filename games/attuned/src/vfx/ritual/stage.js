// What a cataclysm works with: where it strikes, how large it is, and a few verbs that put things
// there for a while. Everything it starts is driven from here, so that it ends with it.
import { alongEdge, inside } from '../outline.js';
import { ramp } from './skyrig.js';

const TURN = Math.PI * 2;

/** `where` is a footprint, or one blow of it with its own shape. */
export function createStage({ fx, strips, marks, columns, orbs, rig, props }, info) {
  const { rng } = fx;
  const pools = { strip: strips, mark: marks, column: columns, orb: orbs };
  const playing = [];
  const due = {};
  const fields = new Map();
  const { footprint } = info;
  const { x, z } = footprint.centre;
  const line = footprint.points;
  const count = line.length / 2;
  const r = Math.max(2.5, Math.sqrt(footprint.area / Math.PI));
  let ax = x - info.from.x;
  let az = z - info.from.z;
  const far = Math.hypot(ax, az);
  if (far < 1) {
    ax = Math.sin(info.from.yaw);
    az = Math.cos(info.from.yaw);
  } else {
    ax /= far;
    az /= far;
  }
  const pal = fx.elements[info.dominant].palette;
  const second = fx.elements[info.undertone ?? info.dominant].palette;

  function field(shape) {
    if (!fields.has(shape)) fields.set(shape, marks.measure(shape));
    return fields.get(shape);
  }

  const c = {
    ...info, fx, rng, rig, props, footprint, form: footprint.form, shape: footprint.shape, line, count,
    x, z, y: fx.ground(x, z), r, pal, second, far,
    /** Unit vector from the caster to the footprint, and its heading. */
    ahead: { x: ax, z: az }, yaw: Math.atan2(ax, az),
    ground: (px, pz) => fx.ground(px, pz),
    ramp,

    /** A point `right` and `on` metres from the middle as the caster sees it. */
    at: (right, on) => ({ x: x - az * right + ax * on, z: z + ax * right + az * on }),

    /**
     * Puts one item of a pool there for `life` seconds and calls `change(o, t, k)` every frame, t in
     * seconds and k from 0 to 1. A strip takes `o.along`: 'line', 'edge' or a flat list of points.
     */
    play(pool, life, o, change = null, delay = 0) {
      playing.push({ pool, life, o, change, t0: fx.now + delay, item: null, on: true });
      return playing[playing.length - 1];
    },
    mark(kind, life, o, change, delay) {
      return c.play('mark', life, { kind, field: field(o.shape ?? footprint.shape), yaw: c.yaw, seed: rng.next(), ragged: 0.5, ...o }, change, delay);
    },

    /** Runs `n` times a second, spread over the frames. */
    every(key, n, dt, run) {
      due[key] = (due[key] ?? 0) + n * dt * fx.budget.count(100, 3) / 100;
      for (let i = 0; due[key] >= 1 && i < 14; i++) {
        due[key]--;
        run();
      }
      if (due[key] > 1) due[key] = 0;
    },
    /** Once only. */
    once(key, run) {
      if (due[key]) return;
      due[key] = 1;
      run();
    },

    fill(n, visit, shape = footprint.shape) { inside(shape, n, rng, visit); },
    edge(n, visit, shape = footprint.shape) { alongEdge(shape, n, visit); },

    /**
     * Places that suit the form: one in the middle, along the line, at the corners, on a spiral, or
     * spread over the field. `t` from 0 to 1 is the order in which they go off.
     */
    spots(n, visit) {
      if (footprint.form === 'pillar') {
        for (let i = 0; i < n; i++) {
          const a = i * 2.39996;
          const d = i ? r * 0.8 * Math.sqrt(i / n) : 0;
          visit(x + Math.sin(a) * d, z + Math.cos(a) * d, i / n, i);
        }
      } else if (footprint.form === 'field' || footprint.form === 'vortex') {
        for (let i = 0; i < n; i++) {
          const a = i * 2.39996 + 0.5;
          const d = r * 0.9 * Math.sqrt((i + 0.35) / n);
          visit(x + Math.sin(a) * d, z + Math.cos(a) * d, i / n, i);
        }
      } else {
        for (let i = 0; i < n; i++) {
          const t = n > 1 ? i / (n - 1) : 0.5;
          const k = t * (count - 1);
          const a = Math.min(count - 2, Math.floor(k));
          const f = k - a;
          visit(line[a * 2] + (line[a * 2 + 2] - line[a * 2]) * f, line[a * 2 + 1] + (line[a * 2 + 3] - line[a * 2 + 1]) * f, t, i);
        }
      }
    },

    /** Falling or drifting things over the footprint and `wide` metres around it, `n` a second. */
    rain(key, n, dt, o) {
      const wide = o.wide ?? r;
      c.every(key, n, dt, () => {
        const a = rng.next() * TURN;
        const d = wide * Math.sqrt(rng.next());
        const px = x + Math.sin(a) * d;
        const pz = z + Math.cos(a) * d;
        const ground = fx.ground(px, pz);
        fx.particles.put({
          x: px, y: ground + (o.from === undefined ? rng.range(3, 11) : rng.range(o.from, o.top ?? o.from + 1)), z: pz,
          v: [(o.wind ?? 0) * ax + rng.range(-0.4, 0.4), typeof o.fall === 'number' ? o.fall * rng.range(0.7, 1.3) : -2, (o.wind ?? 0) * az + rng.range(-0.4, 0.4)],
          floor: ground + 0.04, cell: o.cell ?? 'dab', align: o.align, thin: o.thin, stretch: o.stretch, size: rng.range(o.size * 0.6, o.size * 1.3), end: o.end,
          life: rng.range(o.life * 0.7, o.life), spin: o.spin, hex: Array.isArray(o.hex) ? rng.pick(o.hex) : o.hex, to: o.to, bright: o.bright ?? 1, add: o.add ?? 0, appear: o.appear ?? 0.1, imp: o.imp ?? 2,
        });
      });
    },

    /** A burst that leaves the ground of the whole footprint. */
    throwUp(n, o) {
      const each = Math.max(1, Math.round(n / 9));
      c.spots(9, (px, pz) => fx.solids.chunks({ n: each, x: px, y: fx.ground(px, pz) + 0.4, z: pz, spread: r * 0.25, speed: [3, 9], up: [7, 17], size: [0.25, 0.9], life: [1.6, 3], imp: 3, ...o }));
    },

    /** Rings over the ground, the first hard and bright, the second slow and wide. */
    shock(reach, hex, to, o = {}) {
      const px = o.x ?? x;
      const pz = o.z ?? z;
      fx.ring.pulse({ x: px, z: pz, r: [r * 0.3, reach], width: [r * 0.5, r * 0.12], style: 'shock', life: o.life ?? 0.8, hex, to, bright: 1.5, add: o.add ?? 0.35, lift: 0.1 });
      fx.ring.pulse({ x: px, z: pz, r: [r * 0.2, reach * 0.62], width: [r * 0.3, r * 0.4], style: 'shock', life: (o.life ?? 0.8) * 1.5, hex: to, to, alpha: 0.6, delay: 0.1, lift: 0.08 });
      if (o.dust === null) return;
      fx.cards.burst({ n: 26, x: px, y: c.y + 0.5, z: pz, disc: r * 0.9, cell: ['dust', 'puff'], align: 'up', turn: 0, size: [r * 0.28, r * 0.5], thin: 1.2, end: 2, radial: [reach * 0.4, reach * 0.9], drag: 1.6, up: [0.3, 1.2], life: [1.2, 2.2], hex: o.dust ?? '#A58C84', to: '#5E4C5C', appear: 0.05, imp: 3 });
    },

    /** A billow of smoke, steam, snow or dust that stands over a place. */
    billow(px, pz, size, hex, to, o = {}) {
      fx.cards.put({
        x: px, y: fx.ground(px, pz) + (o.y ?? size * 0.35), z: pz, v: [rng.range(-0.5, 0.5) + (o.wind ?? 0) * ax, o.rise ?? 1, rng.range(-0.5, 0.5) + (o.wind ?? 0) * az], drag: 0.3,
        cell: rng.next() < 0.5 ? 'puff' : 'billow', size: size * rng.range(0.7, 1.1), end: o.end ?? 1.8, life: o.life ?? 3, delay: o.delay ?? 0, hex, to, appear: 0.2, spin: rng.range(-0.15, 0.15), imp: o.imp ?? 3, erode: 1,
      });
    },

    /** The grass under the footprint: 'burn', 'rime' or 'flat'. */
    grass(kind) { c.spots(14, (px, pz) => fx.render.bend.stamp(px, pz, Math.max(2, r * 0.38), 0, 0, kind)); },

    /** Everyone who was hit, as views. */
    victims(e, visit) {
      for (const id of e.victims ?? []) {
        const a = fx.actor(id);
        if (a) visit(a);
      }
    },

    step() {
      for (let i = playing.length - 1; i >= 0; i--) {
        const p = playing[i];
        const t = fx.now - p.t0;
        if (t < 0) continue;
        if (t >= p.life || !p.on) {
          p.item?.end();
          playing.splice(i, 1);
          continue;
        }
        if (!p.item) {
          p.item = pools[p.pool].take();
          if (!p.item) {
            playing.splice(i, 1);
            continue;
          }
          if (p.pool === 'strip') lay(p.item, p.o);
        }
        p.change?.(p.o, t, t / p.life);
        p.item.set(p.o);
      }
    },

    end() {
      for (const p of playing.splice(0)) p.item?.end();
      for (const f of fields.values()) f.free();
      fields.clear();
    },
  };

  function lay(item, o) {
    if (o.along === 'edge') {
      const points = [];
      alongEdge(o.shape ?? footprint.shape, 96, (px, pz) => points.push(px, pz));
      item.follow(points, points.length / 2, true);
    } else if (o.along === 'line' || !o.along) item.follow(line, count, footprint.form === 'field');
    else item.follow(o.along, o.along.length / 2);
  }

  /** A front across the footprint, square to the way from the caster: a flat list of points. */
  c.front = (half = r * 1.25, bow = 0.18, on = 0) => {
    const points = [];
    for (let i = 0; i <= 24; i++) {
      const side = (i / 12 - 1) * half;
      const p = c.at(side, on - bow * half * (side / half) ** 2);
      points.push(p.x, p.z);
    }
    return points;
  };
  return c;
}
