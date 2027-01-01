// Ysra's magic (VISUAL 4.6, 7.8, 10b.3): ropes and waves of deep green river water with a dark heart,
// a bright edge and warm white foam. It swells, sloshes and falls; nothing in it stands still.
import { elements } from '../../data/elements.js';
import { manaThread } from './basic.js';

const TURN = Math.PI * 2;
const TIDE = elements.tide.palette;
const JADE = elements.tide.signal;
const WET = { hex: '#12302C', to: '#1E4A42' };
const MIST = '#B9CFC6';
const MANA = '#8FA2FF';
const MANA_LIGHT = '#E6EAFF';
const at = { x: 0, y: 0, z: 0 };
const hand = { x: 0, y: 0, z: 0 };
const p = { x: 0, y: 0, z: 0, half: 0 };

const ease = (k) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;

// ---- Water, in pieces that every spell uses ------------------------------------------------------

/**
 * A rope of water in three strokes: the jade skin, a dark heart and foam along the upper side.
 * `draw(path)` calls path(u, p) for points from the head (0) to the tail (1); it fills in x, y, z, half.
 */
export function rope(fx, { foam = 0.5, heart = true, points = 26, bright = 1.15, alpha = 1 } = {}) {
  const skin = fx.ribbon.take({ style: 'water', hex: TIDE.body, to: '#1F6E5B', bright, erode: 0.12, alpha });
  const dark = heart ? fx.ribbon.take({ style: 'streak', hex: TIDE.deep, to: TIDE.shadow, erode: 0.25, alpha: 0.9 * alpha }) : null;
  const edge = fx.low ? null : fx.ribbon.take({ style: 'streak', hex: TIDE.core, to: '#CFE6DA', bright: 1.1, erode: foam, alpha });
  return {
    draw(path) {
      for (let i = 0; i < points; i++) {
        path(i / (points - 1), p);
        skin?.set(i, p.x, p.y, p.z, p.half);
        dark?.set(i, p.x, p.y - p.half * 0.2, p.z, p.half * 0.5);
        edge?.set(i, p.x, p.y + p.half * 0.74, p.z, p.half * 0.18);
      }
    },
    release(fade = 0.12) { for (const r of [skin, dark, edge]) r?.release(fade); },
  };
}

export function drops(fx, x, y, z, n, speed = 4, o = {}) {
  fx.particles.burst({
    n, imp: 3, x, y, z, spread: 0.15, cell: 'drop', size: [0.07, 0.2], thin: 0.75, stretch: 0.05, align: 'velocity', life: [0.35, 0.75],
    speed: [speed * 0.3, speed], up: [speed * 0.3, speed * 0.9], gravity: 13, floor: fx.ground(x, z) + 0.03, hex: TIDE.core, to: '#8CC9B4', bright: 1.15, erode: 0.2, ...o,
  });
}

/** Foam that tumbles over the ground and melts. */
export function foam(fx, x, y, z, n, size, o = {}) {
  fx.cards.burst({
    n, imp: 2, x, y, z, disc: size * 0.5, cell: ['puff', 'dust'], size: [size * 0.5, size], end: 1.5, life: [0.3, 0.6], up: [0.3, 1.2], gravity: 2.5,
    hex: TIDE.core, to: '#9CC7B6', bright: 1.05, erode: 1.1, ...o,
  });
}

/** Mist from the censer: it veils what stands in it and hides nothing. */
export function mist(fx, x, y, z, n, size, o = {}) {
  fx.cards.burst({
    n, imp: 2, x, y, z, disc: size * 0.5, cell: ['dust', 'wisp', 'puff'], align: 'up', turn: 0, thin: 1.3, size: [size * 0.6, size], end: 1.5, life: [1, 1.8],
    dir: [1, 0, 0], cone: 1, speed: 0.25, drag: 0.6, hex: MIST, bright: 0.5, add: 0.7, appear: 0.3, erode: 0.9, ...o,
  });
}

/** A ring of water thrown up around a place: a standing crown with a foam rim that opens and falls. */
export function splash(fx, x, y, z, r, { wet = 3, high = 0.9 } = {}) {
  const ground = fx.ground(x, z);
  const crown = fx.wall.take();
  const look = { x, y: ground, z, h: high * r, r: 0.2, half: Math.PI, yaw: 0, raised: 0, style: 'wave', hex: TIDE.body, rim: TIDE.core, bright: 0.9, alpha: 0.95, lean: 0 };
  if (crown) {
    fx.handles.add({
      name: 'splash', until: fx.now + 0.42,
      update(dt, age) {
        const t = age / 0.42;
        look.r = r * (0.22 + 0.5 * ease(t));
        look.raised = Math.max(0.01, Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)));
        look.lean = r * (0.15 + 0.5 * t);
        look.alpha = 0.95 * Math.min(1, (1 - t) * 4);
        crown.set(look);
      },
      end: () => crown.end(),
    });
  }
  drops(fx, x, y, z, Math.round(22 * r), 5 + r);
  foam(fx, x, ground + 0.2, z, 5, r * 0.8, { radial: [1, 2.5] });
  fx.ring.pulse({ x, z, r: [r * 0.3, r * 1.15], width: [0.34, 0.07], style: 'shock', life: 0.5, hex: TIDE.core, to: TIDE.body, erode: 0.7 });
  fx.decal.look({ x, z, r: r * 1.05, mask: 'splash', ...WET, alpha: 0.75, life: wet, grow: 0.12 });
}

const handOf = (fx, id, out, socket = 'Cast_R') => fx.socket(id, socket, out);

/** Water drawn out of the ground and the censer into a raised hand. */
function gather(fx, e, socket, r = 1) {
  const pull = (n) => {
    if (!handOf(fx, e.actor, hand, socket)) return;
    fx.particles.burst({
      n, imp: 3, x: e.x, y: e.y + 0.2, z: e.z, disc: r, pull: [hand.x, hand.y, hand.z], bow: [0.1, 0.4], cell: 'drop', size: [0.09, 0.2], life: [0.12, 0.22], hex: TIDE.core, to: JADE, bright: 1.2, erode: 0,
    });
  };
  pull(10);
  fx.handles.after(0.07, pull, 10);
  mist(fx, e.x, e.y + 0.15, e.z, 2, 0.8, { life: [0.4, 0.7], bright: 0.35 });
}

// ---- Tidehook ------------------------------------------------------------------------------------

/** The crest at the end of the rope: a curl of water that closes on itself. */
function hookCurl(fx) {
  const curl = rope(fx, { foam: 0.15, heart: false, points: 16, bright: 1.35 });
  return {
    draw(here, age, size) {
      const sx = here.dz;
      const sz = -here.dx;
      curl.draw((u, q) => {
        const a = -0.9 + u * 4.9 + Math.sin(age * 20) * 0.12;
        const r = size * (1 - u * 0.72);
        const ahead = Math.cos(a) * r;
        const aside = ahead * 0.6;   // turned a little, or it is only a line when seen from behind her
        q.x = here.x + here.dx * ahead + sx * aside;
        q.y = here.y + size * 0.35 + Math.sin(a) * r;
        q.z = here.z + here.dz * ahead + sz * aside;
        q.half = size * 0.3 * Math.sin(Math.PI * (0.12 + 0.8 * u));
      });
    },
    release: (fade) => curl.release(fade),
  };
}

/** The line between her hand and its end, with a standing wave that runs along it. */
function drawLine(line, from, to, age, slack, half) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const far = Math.hypot(dx, dz) || 1e-3;
  const sx = dz / far;
  const sz = -dx / far;
  line.draw((u, q) => {
    const taut = Math.sin(Math.PI * Math.min(1, u * 1.02));
    const k = (1 - u) * far;
    const side = Math.sin(k * 1.7 - age * 26) * slack * taut;
    const lift = Math.cos(k * 1.25 - age * 21) * slack * 0.7 * taut;
    q.x = to.x - dx * u + sx * side;
    q.y = to.y - dy * u + lift;
    q.z = to.z - dz * u + sz * side;
    q.half = half * (1 - 0.35 * u) * (0.9 + 0.2 * Math.sin(k * 3.1 - age * 30));
  });
}

const tidehook = {
  tell(fx, e) { gather(fx, e, 'Cast_R', 1.1); },

  travel(fx, e, view) {
    const line = rope(fx, { foam: 0.45 });
    const curl = hookCurl(fx);
    const from = { x: view.x, y: view.y, z: view.z };
    handOf(fx, view.owner, from);
    foam(fx, from.x, from.y, from.z, 3, 0.45);
    let age = 0;
    let shed = 0;
    const head = { x: view.x, y: view.y, z: view.z, dx: 0, dz: 1 };
    return {
      update(next, dt, here) {
        age += dt;
        Object.assign(head, here);
        handOf(fx, next.owner, from);
        drawLine(line, from, head, age, 0.26, 0.32);
        curl.draw(head, age, 0.72);
        for (shed += dt * 90; shed >= 1; shed--) {
          drops(fx, head.x - head.dx * fx.rng.next(), head.y, head.z - head.dz * fx.rng.next(), 1, 2, { dir: [-head.dx, 0.6, -head.dz], cone: 0.5 });
        }
      },
      event(end) {
        if (end.type !== 'projectile.end' || end.why === 'hit') return;
        splash(fx, end.x, Math.max(end.y - 0.5, fx.ground(end.x, end.z) + 0.2), end.z, 0.9);
        rain(fx, from, end, 0.1);
      },
      end() {
        line.release(0.08);
        curl.release(0.05);
      },
    };
  },

  impact(fx, e) {
    if (e.type !== 'hit') return;
    drops(fx, e.x, e.y, e.z, 20, 5);
    foam(fx, e.x, e.y, e.z, 4, 0.8);
    haul(fx, e);
  },
};

/** What is left of a rope that lets go: a line of rain. */
function rain(fx, from, to, arch) {
  const n = fx.low ? 10 : 22;
  for (let i = 0; i < n; i++) {
    const u = (i + fx.rng.next()) / n;
    fx.particles.put({
      x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u + 4 * arch * u * (1 - u), z: from.z + (to.z - from.z) * u, v: [fx.rng.range(-0.4, 0.4), fx.rng.range(-0.3, 0.6), fx.rng.range(-0.4, 0.4)],
      cell: 'drop', align: 'velocity', size: fx.rng.range(0.1, 0.22), thin: 0.7, stretch: 0.1, gravity: 12, life: fx.rng.range(0.4, 0.65), hex: i % 3 ? JADE : TIDE.core, to: TIDE.core, bright: 1.1, erode: 0.2, imp: 3,
    });
  }
}

/** The loop closes round the waist and the rope hauls its catch in, with a bow wave before it. */
function haul(fx, e) {
  const line = rope(fx, { foam: 0.4 });
  const loop = rope(fx, { foam: 0.2, heart: false, points: 20, bright: 1.25 });
  const waist = { x: e.x, y: e.y, z: e.z };
  const from = { x: e.x, y: e.y, z: e.z };
  const start = { x: e.x, z: e.z };
  const lasts = fx.data.spells[e.spell].args.dragTime + 0.1;
  let shed = 0;
  handOf(fx, e.src, from);
  const turn = Math.atan2(from.x - e.x, from.z - e.z);
  fx.handles.add({
    name: 'tidehook', owner: e.src, until: fx.now + lasts,
    update(dt, age) {
      const caught = fx.actor(e.victim);
      if (!caught || !fx.feet(e.victim, at)) return;
      handOf(fx, e.src, from);
      waist.x = at.x;
      waist.y = at.y + caught.h * 0.45;
      waist.z = at.z;
      const close = ease(age / 0.1);
      const r = caught.r + 0.5 - 0.28 * close;
      loop.draw((u, q) => {
        const a = turn + u * TURN * 1.35 * close;
        q.x = at.x + Math.sin(a) * r;
        q.y = waist.y - 0.18 + u * 0.36 + Math.sin(age * 22 + u * 9) * 0.03;
        q.z = at.z + Math.cos(a) * r;
        q.half = 0.25 * Math.sin(Math.PI * (0.15 + 0.75 * u));
      });
      hand.x = at.x + Math.sin(turn) * r;
      hand.y = waist.y;
      hand.z = at.z + Math.cos(turn) * r;
      drawLine(line, from, hand, age, 0.16 * (1 - close) + 0.05, 0.3);
      for (shed += dt * 70; shed >= 1; shed--) {
        const side = fx.rng.next() < 0.5 ? 1.1 : -1.1;
        drops(fx, hand.x, at.y + 0.1, hand.z, 2, 4.5, { dir: [Math.sin(turn + side), 0.5, Math.cos(turn + side)], cone: 0.25 });
        if (fx.rng.next() < 0.3) foam(fx, hand.x, at.y + 0.15, hand.z, 1, 0.6);
      }
    },
    end() {
      line.release(0.1);
      loop.release(0.16);
      rain(fx, from, waist, 0.05);
      splash(fx, waist.x, waist.y, waist.z, 1.15, { wet: 5 });
      fx.decal.look({ shape: { type: 'capsule', ax: start.x, az: start.z, bx: waist.x, bz: waist.z, r: 0.38 }, style: 'strokes', ...WET, fill: 0.85, edge: 0.3, life: 6, fade: 2, alpha: 0.8 });
    },
  });
}

// ---- Riptide -------------------------------------------------------------------------------------

// From behind to the front: how far back, how high, how far the top leans over, and how dark.
const SWELLS = [
  { back: 1.3, h: 0.62, lean: 0.75, hex: TIDE.deep, rim: '#7FB9A6', bright: 1.25, wide: 0.96 },
  { back: 0.72, h: 1.12, lean: 0.62, hex: '#1D6654', rim: '#B5DACB', bright: 1, wide: 1 },
  { back: 0, h: 1.6, lean: 0.55, hex: TIDE.body, rim: TIDE.core, bright: 0.95, wide: 0.94 },
];

/** A rolling wave: three swells behind each other and a lip that curls over the first. */
function wave(fx, width) {
  const swells = (fx.low ? SWELLS.slice(1) : SWELLS).map((s) => ({ ...s, wall: fx.wall.take() }));
  const lip = rope(fx, { foam: 0.1, points: 30, bright: 1.3 });
  const spill = fx.ribbon.take({ style: 'water', hex: TIDE.core, to: '#BFE0D2', erode: 0.35 });
  const look = { style: 'wave', r: 0 };
  let spray = 0;
  let wash = 0;
  let pressAt = -Infinity;
  return {
    /** `k` is how high it stands (0 to 1), `fall` how far it has broken (0 to 1). */
    set(x, z, yaw, k, fall, age, dt) {
      const ux = Math.sin(yaw);
      const uz = Math.cos(yaw);
      const sx = uz;
      const sz = -ux;
      const ground = fx.ground(x, z);
      if (fx.now >= pressAt) {
        pressAt = fx.now + 0.07;
        for (const side of [-0.33, 0, 0.33]) fx.render.bend.stamp(x + sx * side * width, z + sz * side * width, width * 0.4, ux, uz, 'flat');
      }
      for (const [i, s] of swells.entries()) {
        const slosh = 1 + 0.07 * Math.sin(age * 9 + i * 2);
        Object.assign(look, {
          x: x - ux * s.back, y: ground, z: z - uz * s.back, yaw, half: (width / 2) * s.wide, h: s.h * slosh, raised: Math.max(0.02, k * (1 - fall)),
          lean: s.lean * (1 + fall * 2.2), hex: s.hex, rim: s.rim, bright: s.bright, alpha: 0.7 * Math.min(1, (1 - fall) * 3),
        });
        s.wall?.set(look);
      }
      const top = 1.6 * k * (1 - fall);
      const out = 0.55 + fall * 1.2;
      const along = (u) => (u - 0.5) * width * 0.98;
      const bulge = (u) => Math.sin(Math.PI * u) ** 0.45;
      lip.draw((u, q) => {
        const w = along(u);
        const b = bulge(u);
        const far = out + 0.12 * Math.sin(u * 17 - age * 11);
        q.x = x + sx * w + ux * far * b;
        q.y = ground + top * (0.78 + 0.2 * b) + 0.07 * Math.sin(u * 13 + age * 12);
        q.z = z + sz * w + uz * far * b;
        q.half = 0.24 * b * (1 - fall * 0.5);
      });
      for (let i = 0; i < 30; i++) {
        const u = i / 29;
        const w = along(u);
        const b = bulge(u);
        spill?.set(i, x + sx * w + ux * (out + 0.28) * b, ground + top * (0.55 + 0.1 * b) + 0.06 * Math.sin(u * 21 - age * 14), z + sz * w + uz * (out + 0.28) * b, 0.17 * b);
      }
      if (fall > 0) return;
      for (spray += dt * 110 * k; spray >= 1; spray--) {
        const w = along(fx.rng.next());
        drops(fx, x + sx * w + ux * 0.4, ground + top, z + sz * w + uz * 0.4, 1, 3.5, { dir: [ux, 0.9, uz], cone: 0.35 });
      }
      for (wash += dt * 34 * k; wash >= 1; wash--) {
        const w = along(fx.rng.next());
        const foot = fx.rng.next() < 0.6;
        foam(fx, x + sx * w + ux * (foot ? 0.9 : 0.5), ground + (foot ? 0.1 : top), z + sz * w + uz * (foot ? 0.9 : 0.5), 1, foot ? 0.7 : 0.5, { dir: [ux, 0.1, uz], cone: 0.3, speed: 3, drag: 2 });
      }
    },
    release() {
      for (const s of swells) s.wall?.end();
      lip.release(0.1);
      spill?.release(0.1);
    },
  };
}

/** The wave breaks: it falls forwards into a wash of foam. */
function breakWave(fx, w, x, z, yaw, width) {
  const ux = Math.sin(yaw);
  const uz = Math.cos(yaw);
  const ground = fx.ground(x, z);
  fx.handles.add({
    name: 'riptide', until: fx.now + 0.4,
    update(dt, age) { w.set(x + ux * age * 2, z + uz * age * 2, yaw, 1, Math.min(1, age / 0.38) ** 1.5, age, dt); },
    end: () => w.release(),
  });
  for (let i = 0; i < 7; i++) {
    const side = (i / 6 - 0.5) * width;
    const px = x + uz * side + ux * 0.7;
    const pz = z - ux * side + uz * 0.7;
    fx.handles.after(0.12 + fx.rng.next() * 0.1, () => {
      drops(fx, px, ground + 0.3, pz, 9, 6, { dir: [ux, 1, uz], cone: 0.45 });
      foam(fx, px, ground + 0.2, pz, 2, 1.3, { dir: [ux, 0.2, uz], cone: 0.5, speed: [1, 4], drag: 3, life: [0.5, 1] });
    });
  }
  fx.ring.pulse({ x: x + ux, z: z + uz, r: [0.6, width * 0.65], width: [0.7, 0.1], style: 'shock', life: 0.7, delay: 0.16, hex: TIDE.core, to: TIDE.body, erode: 0.7 });
  fx.decal.look({ x: x + ux * 1.2, z: z + uz * 1.2, r: width * 0.62, mask: 'splash', hex: TIDE.core, to: '#5FA08C', alpha: 0.7, life: 1.3, grow: 0.25, delay: 0.14 });
}

/** How the thin water behind the wave looks; the zone that lies there afterwards takes it over. */
export const SHALLOW = { style: 'strokes', hex: '#1A5A50', to: '#2F8570', edge: 0.6, fill: 0.95, alpha: 0.55 };

/** The ground it has passed over is water before the zone lies there. */
const flood = (fx, ax, az, bx, bz, r, dur) => fx.decal.look({
  shape: { type: 'capsule', ax, az, bx, bz, r }, ...SHALLOW, grow: dur, life: dur + 0.04, fade: 0.04,
});

/** A streak of foam that the push carries along over the shallow water. */
export function streak(fx, x, y, z, ux, uz, life = 0.45) {
  fx.particles.put({
    x, y, z, v: [ux * 6, 0, uz * 6], align: 'flat', turn: Math.atan2(-uz, ux), cell: 'wisp', size: fx.rng.range(0.9, 1.6), thin: 0.8, life, hex: TIDE.core, to: '#8FC9B4', bright: 1, appear: 0.25, erode: 0.8, imp: 2,
  });
}

const riptide = {
  tell(fx, e) {
    const yaw = Math.atan2(e.tx - e.x, e.tz - e.z);
    const { w } = fx.data.spells[e.spell].args;
    gather(fx, e, 'Cast_Chest', 1.6);
    for (const side of [-1, -0.33, 0.33, 1]) {
      const x = e.x - Math.sin(yaw) * 0.9 + Math.cos(yaw) * side * w * 0.42;
      const z = e.z - Math.cos(yaw) * 0.9 - Math.sin(yaw) * side * w * 0.42;
      drops(fx, x, e.y + 0.1, z, 7, 3.2);
      foam(fx, x, e.y + 0.15, z, 1, 0.8);
      fx.ring.pulse({ x, z, r: [0.1, 0.75], width: [0.2, 0.05], life: 0.3, hex: TIDE.core, to: TIDE.body, erode: 0.5 });
    }
  },

  /** She rides it. */
  travel(fx, e) {
    const n = e.path.length - 3;
    const [x0, , z0] = e.path;
    const dx = e.path[n] - x0;
    const dz = e.path[n + 2] - z0;
    const yaw = Math.atan2(dx, dz);
    const { w } = fx.data.spells[e.spell].args;
    const body = wave(fx, w);
    let broken = false;
    let trail = 0;
    let x = x0;
    let z = z0;
    flood(fx, x0, z0, e.path[n], e.path[n + 2], w / 2, e.dur);
    return {
      until: fx.now + e.dur,
      update(dt, age) {
        const t = Math.min(1, age / e.dur);
        x = x0 + dx * t + Math.sin(yaw) * 0.7;
        z = z0 + dz * t + Math.cos(yaw) * 0.7;
        body.set(x, z, yaw, ease(age / 0.22), 0, age, dt);
        const ux = Math.sin(yaw);
        const uz = Math.cos(yaw);
        const behind = Math.hypot(x - x0, z - z0);
        for (trail += dt * (fx.low ? 26 : 44); trail >= 1; trail--) {
          const back = 1.5 + fx.rng.next() * behind;
          const side = (fx.rng.next() - 0.5) * (w - 0.9);
          const px = x - ux * back + uz * side;
          const pz = z - uz * back - ux * side;
          if (back < behind) streak(fx, px, fx.ground(px, pz) + 0.06, pz, ux, uz);
        }
      },
      end() {
        if (broken) return;
        broken = true;
        breakWave(fx, body, x, z, yaw, w);
      },
    };
  },

  impact(fx, e) {
    if (e.type === 'hit') {
      drops(fx, e.x, e.y, e.z, 16, 5, { dir: [e.dirX ?? 0, 0.8, e.dirZ ?? 0], cone: 0.5 });
      foam(fx, e.x, e.y - 0.3, e.z, 3, 1);
      return;
    }
    if (e.part !== 'launch') return;
    // Let go of: it rolls on alone.
    const { ax, az, bx, bz, r } = e.shape;
    const { dur } = fx.data.spells[e.spell].args;
    const yaw = Math.atan2(bx - ax, bz - az);
    const body = wave(fx, r * 2);
    let x = ax;
    let z = az;
    flood(fx, ax, az, bx, bz, r, dur);
    fx.handles.add({
      name: 'riptide', until: fx.now + dur,
      update(dt, age) {
        const t = Math.min(1, age / dur);
        x = ax + (bx - ax) * t;
        z = az + (bz - az) * t;
        body.set(x, z, yaw, ease(age / 0.22), 0, age, dt);
      },
      end: () => breakWave(fx, body, x, z, yaw, r * 2),
    });
  },
};

// ---- Constrict -----------------------------------------------------------------------------------

const COILS = [0.36, 0.5, 0.64];

/** Water wrung out of the coils: a skirt that is pressed out, falls, and streams that run from it. */
function wring(fx, id, strength) {
  const held = fx.actor(id);
  if (!held || !fx.feet(id, at)) return;
  const { x, y, z } = at;
  const r = held.r + 0.28;
  const ground = fx.ground(x, z);
  for (const k of COILS) {
    const h = y + held.h * k;
    const n = fx.budget.count(13 * strength, 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN + fx.rng.range(-0.15, 0.15);
      const speed = fx.rng.range(2, 4.4) * strength;
      fx.particles.put({
        x: x + Math.sin(a) * r, y: h + fx.rng.range(-0.08, 0.08), z: z + Math.cos(a) * r, v: [Math.sin(a) * speed, fx.rng.range(0.4, 1.8), Math.cos(a) * speed],
        cell: 'drop', align: 'velocity', size: fx.rng.range(0.1, 0.24), thin: 0.7, stretch: 0.06, gravity: 12, drag: 0.6, floor: ground + 0.03, life: fx.rng.range(0.4, 0.65),
        hex: i % 4 ? TIDE.core : JADE, to: '#A9DCCB', bright: 1.2, erode: 0.2, imp: 4,
      });
    }
  }
  skirt(fx, x, y + held.h * 0.42, z, r, ground, strength);
  const streams = fx.low ? 3 : 7;
  const turn = fx.rng.next() * TURN;
  for (let i = 0; i < streams; i++) stream(fx, x, y + held.h * COILS[i % COILS.length], z, r, turn + (i / streams) * TURN, ground, strength);
  fx.ring.pulse({ x, z, r: [r, r + 1.15 * strength], width: [0.3, 0.05], style: 'shock', life: 0.45, delay: 0.1, hex: TIDE.core, to: TIDE.body, erode: 0.6 });
  fx.handles.after(0.22, () => foam(fx, x, ground + 0.1, z, 4, 0.6, { radial: [0.6, 1.6] }));
  fx.decal.look({ x, z, r: 1 + 0.35 * strength, mask: 'splash', ...WET, alpha: 0.6, life: 3, grow: 0.15 });
}

/** The sheet of water that is pressed out between the coils all round, sinks and tears at the ground. */
function skirt(fx, x, y, z, r, ground, strength) {
  const sheet = fx.wall.take();
  if (!sheet) return;
  const look = { x, y, z, h: 0.5, r, half: Math.PI, yaw: 0, raised: 1, style: 'wave', hex: TIDE.body, rim: TIDE.core, bright: 0.95, alpha: 0.95, lean: 0 };
  fx.handles.add({
    name: 'wrung', until: fx.now + 0.36,
    update(dt, age) {
      const t = age / 0.36;
      look.r = r + 0.75 * strength * ease(t);
      look.y = y + (ground - y) * t * t;
      look.raised = Math.max(0.05, Math.min(1, t * 5) * (1 - 0.5 * t));
      look.lean = -0.25 * (1 - t);
      look.alpha = 0.95 * Math.min(1, (1 - t) * 3);
      sheet.set(look);
    },
    end: () => sheet.end(),
  });
}

/** One thick stream that is squeezed out in an arc and breaks on the ground. */
function stream(fx, x, y, z, r, a, ground, strength) {
  const body = fx.ribbon.take({ style: 'water', hex: '#57B89C', to: TIDE.body, bright: 1.2, erode: 0.35 });
  if (!body) return;
  const out = 1.25 * strength;
  const spot = (t) => {
    const d = r + out * t;
    p.x = x + Math.sin(a) * d;
    p.y = Math.max(ground + 0.05, y + 1.1 * t - 5.5 * t * t);
    p.z = z + Math.cos(a) * d;
  };
  fx.handles.add({
    name: 'wrung', until: fx.now + 0.42,
    update(dt, age) {
      const t = age / 0.42;
      for (let i = 0; i < 12; i++) {
        const u = i / 11;
        spot(Math.max(0, t * 1.15 - u * 0.5 * Math.min(1, t * 3)));
        body.set(i, p.x, p.y, p.z, 0.17 * Math.sin(Math.PI * (0.15 + 0.8 * u)) * (1 - t * 0.4));
      }
    },
    end: () => body.release(0.06),
  });
}

const constrict = {
  tell(fx, e) {
    drops(fx, e.x, e.y + 0.1, e.z, 12, 3);
    fx.ring.pulse({ x: e.x, z: e.z, r: [1.3, 0.4], width: [0.08, 0.2], life: 0.16, hex: TIDE.core, to: JADE });
  },
  impact(fx, e) {
    if (e.type !== 'hit') return;
    if (!e.tags?.includes('squeeze')) {
      drops(fx, e.x, e.y, e.z, 18, 4);
      return;
    }
    const n = fx.actor(e.src)?.hold?.squeezes ?? 1;
    wring(fx, e.victim, Math.min(1.35, 0.9 + n * 0.06));
  },
};

/** Her body shoots out over wet ground. */
function strikeOut(fx, e) {
  const from = { ...(fx.feet(e.holder, at) ?? at) };
  const wake = [-1, 1].map(() => fx.ribbon.take({ style: 'water', hex: '#8CCDB6', to: TIDE.body, width: 0.13, life: 0.3, gap: 0.2, erode: 0.7 }));
  fx.handles.add({
    name: 'constrict', owner: e.holder, until: fx.now + 0.18,
    update() {
      if (!fx.feet(e.holder, at)) return;
      const yaw = fx.actor(e.holder)?.yaw ?? 0;
      wake.forEach((r, i) => r?.push(at.x + Math.cos(yaw) * (i ? 0.45 : -0.45), at.y + 0.14, at.z - Math.sin(yaw) * (i ? 0.45 : -0.45)));
      drops(fx, at.x, at.y + 0.1, at.z, 3, 3.5);
    },
    end() {
      wake.forEach((r) => r?.release());
      fx.decal.look({ shape: { type: 'capsule', ax: from.x, az: from.z, bx: at.x, bz: at.z, r: 0.4 }, style: 'strokes', ...WET, fill: 0.8, edge: 0.3, life: 3, alpha: 0.7 });
    },
  });
}

/** While she holds: first a coil of water that soaks the victim, then the ring that runs out. */
function keepHold(fx, e) {
  const coil = rope(fx, { foam: 0.3, heart: false, points: 26 });
  const ring = { x: 0, z: 0, r: 1.2, width: 0.1, hex: JADE, bright: 1.2, from: 0, arc: 7, alpha: 0.95 };
  const under = { x: 0, z: 0, r: 1.2, width: 0.17, hex: TIDE.shadow, alpha: 0.55 };
  let marks = null;
  let soaked = false;
  let drip = 0;
  const turn = fx.rng.next() * TURN;
  fx.handles.add({
    name: 'constrict', owner: e.holder, until: fx.now + 6,
    update(dt, age) {
      const hold = fx.actor(e.holder)?.hold;
      const held = fx.actor(e.victim);
      if (!hold || !held || (hold.phase !== 'wind' && hold.phase !== 'hold') || !fx.feet(e.victim, at)) {
        this.done = true;
        return;
      }
      if (age < 0.5) {
        const k = ease(age / 0.4);
        coil.draw((u, q) => {
          const v = (1 - u) * k;
          const a = turn + v * TURN * 2.2 + age * 3;
          const r = held.r + 0.5 - 0.12 * k;
          q.x = at.x + Math.sin(a) * r;
          q.y = at.y + 0.1 + v * held.h * 0.78;
          q.z = at.z + Math.cos(a) * r;
          q.half = 0.16 * Math.sin(Math.PI * (0.08 + 0.84 * u)) * (1 - Math.max(0, age - 0.38) * 6);
        });
      } else if (!soaked) {
        soaked = true;
        coil.release(0.08);
      }
      for (drip += dt * 26; drip >= 1; drip--) {
        const a = fx.rng.next() * TURN;
        const r = held.r + 0.25;
        fx.particles.put({ x: at.x + Math.sin(a) * r, y: at.y + held.h * fx.rng.pick(COILS), z: at.z + Math.cos(a) * r, v: [0, -0.3, 0], cell: 'drop', align: 'velocity', size: fx.rng.range(0.08, 0.15), thin: 0.7, gravity: 11, life: 0.4, floor: at.y + 0.03, hex: TIDE.core, bright: 1.1, erode: 0, imp: 2 });
      }
      const mine = fx.actor(e.holder);
      ring.x = under.x = (at.x + mine.x) / 2;
      ring.z = under.z = (at.z + mine.z) / 2;
      const left = hold.phase === 'wind' ? 1 : Math.max(0, (hold.until - fx.now) / (hold.until - hold.t0));
      ring.arc = left * TURN;
      ring.from = TURN - ring.arc;
      marks ??= [fx.ring.hold(under), fx.ring.hold(ring)];
      marks[0].set(under);
      marks[1].set(ring);
    },
    end() {
      if (!soaked) coil.release(0.08);
      marks?.forEach((m) => m.end());
    },
  });
}

/** The coils let go: what they still held falls out of them. */
const letGo = (strong) => (fx, e) => {
  if (!e.victim || !fx.feet(e.victim, at)) return;
  const h = fx.actor(e.victim)?.h ?? 1.8;
  splash(fx, at.x, at.y + h * 0.4, at.z, strong ? 1.6 : 1, { wet: 4 });
  if (strong && fx.feet(e.holder, at)) splash(fx, at.x, at.y + 0.3, at.z, 0.9);
};

/** Mana goes with the water, to whoever has the least. */
function wrungMana(fx, e) {
  if (e.why !== 'squeeze') return;
  const from = fx.s.actors.find((a) => a.hold?.role === 'held') ?? fx.actor(e.from);
  if (!from) return;
  for (let i = 0; i < (fx.low ? 1 : 3); i++) manaThread(fx, from.x, from.y + from.h * (0.45 + 0.15 * i), from.z, e.actor);
}

// ---- Mirrorpool ----------------------------------------------------------------------------------

const mirrorpool = {
  tell(fx, e) {
    fx.socket(e.actor, 'Cast_R', at);
    // The censer tips: mist runs out of it and down, towards where the pool will lie.
    const dx = e.tx - at.x;
    const dz = e.tz - at.z;
    const far = Math.hypot(dx, dz) || 1;
    for (let i = 0; i < 7; i++) {
      const speed = Math.min(far * 2.2, 14) * fx.rng.range(0.6, 1);
      fx.cards.put({
        x: at.x, y: at.y - 0.2, z: at.z, v: [(dx / far) * speed + fx.rng.range(-0.6, 0.6), 0.1, (dz / far) * speed + fx.rng.range(-0.6, 0.6)], drag: 2.2, gravity: 2.4, floor: fx.ground(at.x, at.z) + 0.25, delay: i * 0.035,
        cell: ['dust', 'puff'], size: fx.rng.range(0.5, 0.8), end: 2, life: fx.rng.range(0.55, 0.9), hex: MIST, bright: 0.6, add: 0.6, appear: 0.1, erode: 1, imp: 3,
      });
    }
  },
  impact(fx, e) {
    if (e.type === 'hit' || !e.shape) return;
    const { r } = e.shape;
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.2, r], width: [0.5, 0.12], life: 0.4, hex: TIDE.core, to: TIDE.body, style: 'shock' });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.1, r * 0.8], width: [0.1, 0.03], life: 0.9, delay: 0.2, hex: TIDE.core, alpha: 0.6, ease: 1.4 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TURN;
      drops(fx, e.x + Math.sin(a) * r * 0.9, e.y + 0.05, e.z + Math.cos(a) * r * 0.9, 3, 2);
    }
    mist(fx, e.x, e.y + 0.4, e.z, 7, 1.7, { radial: [0.6, 1.8], drag: 1.6 });
  },
};

/** The reflection rises out of the pool and casts again: a pale figure of water, gone at once. */
function reflection(fx, e) {
  if (e.part !== 'echo') return;
  const r = 0.34;
  const ground = fx.ground(e.x, e.z);
  const strands = Array.from({ length: fx.low ? 2 : 4 }, () => fx.ribbon.take({ style: 'water', hex: '#CDEBDD', to: '#6FBFA5', bright: 1.2, erode: 0.5, alpha: 0.75 }));
  fx.ring.pulse({ x: e.x, z: e.z, r: [0.2, 1.7], width: [0.25, 0.04], life: 0.6, hex: TIDE.core, to: JADE });
  fx.handles.add({
    name: 'reflection', until: fx.now + 0.4,
    update(dt, age) {
      const k = Math.sin(Math.PI * Math.min(1, 0.12 + age / 0.45));
      strands.forEach((s, n) => {
        for (let i = 0; i < 14; i++) {
          const u = i / 13;
          const a = (n / strands.length) * TURN + (1 - u) * 1.6 + age * 4;
          const wide = r * (0.45 + 0.75 * Math.sin(Math.PI * (0.15 + 0.7 * (1 - u))));
          s?.set(i, e.x + Math.sin(a) * wide, ground + (1 - u) * 2.1 * k, e.z + Math.cos(a) * wide, 0.19 * Math.sin(Math.PI * (0.1 + 0.85 * u)));
        }
      });
    },
    end() {
      strands.forEach((s) => s?.release(0.1));
      drops(fx, e.x, ground + 1.2, e.z, 16, 3);
    },
  });
}

// ---- Pour ----------------------------------------------------------------------------------------

const ARCH = 1.5;

const pour = {
  tell(fx, e) { gather(fx, e, 'Cast_L', 0.8); },

  travel(fx, e, view) {
    const water = rope(fx, { foam: 0.6, points: 28, alpha: 0.7 });
    const braid = (fx.low ? [0] : [0, 1]).map((i) => fx.ribbon.take({ style: 'streak', hex: i ? MANA : MANA_LIGHT, to: MANA, bright: 1.1, add: 0.2, erode: 0.2 }));
    const from = { x: view.ax, y: view.ay, z: view.az };
    const to = { x: view.bx, y: view.by, z: view.bz };
    const line = { ax: 0, ay: 0, az: 0 };
    let age = 0;
    let shed = 0;
    let beat = 0;
    let flow = 0;
    const along = (u, q) => {
      q.x = from.x + (to.x - from.x) * u;
      q.y = from.y + (to.y - from.y) * u + 4 * ARCH * u * (1 - u);
      q.z = from.z + (to.z - from.z) * u;
    };
    return {
      update(next, dt) {
        age += dt;
        Object.assign(from, { x: next.ax, y: next.ay, z: next.az });
        Object.assign(to, { x: next.bx, y: next.by, z: next.bz });
        handOf(fx, next.owner, from, 'Cast_L');
        handOf(fx, next.targetId, to, 'Cast_Chest');
        // It never runs quite dry while she holds it, so the tie between the two stays visible.
        flow += ((next.ramp > 0 ? 1 : 0.45) - flow) * Math.min(1, dt * 8);
        const reached = ease(age / 0.22);
        line.ax = to.z - from.z;
        line.az = -(to.x - from.x);
        const far = Math.hypot(line.ax, line.az) || 1;
        line.ax /= far;
        line.az /= far;
        const wobble = (u, phase) => Math.sin(u * 15 - age * 13 + phase) * 0.07 * Math.sin(Math.PI * u);
        water.draw((u, q) => {
          const v = (1 - u) * reached;
          along(v, q);
          const side = wobble(v, 0);
          q.x += line.ax * side;
          q.z += line.az * side;
          q.half = (0.125 + 0.02 * Math.sin(v * 24 - age * 18)) * flow * (0.75 + 0.5 * v);
        });
        braid.forEach((r, n) => {
          for (let i = 0; i < 28; i++) {
            const v = (1 - i / 27) * reached;
            along(v, p);
            const phase = v * far * 2.6 - age * 14 + n * Math.PI;
            const side = wobble(v, 0) + Math.sin(phase) * 0.09;
            r?.set(i, p.x + line.ax * side, p.y + Math.cos(phase) * 0.09, p.z + line.az * side, 0.022 * (0.5 + 0.5 * flow));
          }
        });
        for (shed += dt * 32 * flow; shed >= 1; shed--) {
          along(fx.rng.next() * reached, p);
          fx.particles.put({ x: p.x, y: p.y - 0.1, z: p.z, v: [0, -0.2, 0], cell: 'drop', align: 'velocity', size: fx.rng.range(0.08, 0.17), thin: 0.7, stretch: 0.08, gravity: 11, life: fx.rng.range(0.4, 0.6), hex: TIDE.core, to: JADE, bright: 1.1, erode: 0.2, imp: 2 });
        }
        if (reached < 0.98) return;
        beat -= dt;
        if (beat > 0) return;
        beat = 0.16;
        drops(fx, to.x, to.y, to.z, 4, 2.2, { size: [0.06, 0.13] });
        fx.cards.put({ x: to.x, y: to.y, z: to.z, cell: 'ring', size: 0.25, end: 3.2, life: 0.3, hex: TIDE.core, to: JADE, bright: 1.1, erode: 0.6, imp: 3 });
        for (const socket of ['Cast_L', 'Cast_R', 'Cast_Chest']) {
          if (fx.socket(next.targetId, socket, at)) fx.cards.put({ x: at.x, y: at.y, z: at.z, cell: 'glow', size: 0.8, end: 1.2, life: 0.26, hex: MANA, bright: 1.1 * flow, add: 1, erode: 0, appear: 0.3, imp: 3 });
        }
      },
      end() {
        water.release(0.1);
        braid.forEach((r) => r?.release(0.1));
        rain(fx, from, to, ARCH);
      },
    };
  },
};

export function register(vfx) {
  vfx.register('spell:tidehook', tidehook);
  vfx.register('spell:riptide', riptide);
  vfx.register('spell:constrict', constrict);
  vfx.register('spell:mirrorpool', mirrorpool);
  vfx.register('spell:pour', pour);
  vfx.register('event:hold.strike', { impact: strikeOut });
  vfx.register('event:hold.wind', { impact: keepHold });
  vfx.register('event:hold.release', { impact: letGo(false) });
  vfx.register('event:hold.torn', { impact: letGo(true) });
  vfx.register('event:mana.gain', { impact: wrungMana });
  vfx.register('event:spell.arrive', { impact: reflection });
}
