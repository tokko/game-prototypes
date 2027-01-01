// Borran (VISUAL 4.2, 7.7): molten, not burning. What the wolf's fire does upwards and at once, his
// does downwards and slowly: thick gobbets, a dark crust over an orange heart, slag that cools where it lies.
import { manaThread } from './basic.js';
import { lightPool, smoke } from './common.js';

const TURN = Math.PI * 2;
const WHITE = '#FFBE70';
const HOT = '#FF6E1C';
const BODY = '#E2451B';
const DULL = '#7A1A12';
const CRUST = '#2B2024';
const GLASS = '#120C10';
const SOOT = '#2E2428';

const at = { x: 0, y: 0, z: 0 };
const other = { x: 0, y: 0, z: 0 };
const up = [0, 1, 0];
const dir = [0, 1, 0];
const side = [0, 1, 0];

// ---- Pieces ------------------------------------------------------------------------------------

/** A lump of slag: dark plates with the melt showing between them. Placed every frame by `set`. */
function lump(fx) {
  const shell = fx.solids.hold({ shape: 'rock', hex: '#3A2A2A' });
  const heart = fx.solids.hold({ shape: 'rock', hex: HOT, bright: 2 });
  const sized = [0, 0, 0];
  return {
    set(x, y, z, towards, size, roll) {
      shell?.set(x, y, z, towards, size, roll);
      for (let i = 0; i < 3; i++) sized[i] = (typeof size === 'number' ? size : size[i]) * 0.93;
      heart?.set(x, y, z, towards, sized, roll + 1.9);
    },
    end() {
      shell?.end();
      heart?.end();
    },
  };
}

/** Heavy drops: they leave bright, fall fast and are dark before they lie. */
function gobs(fx, x, y, z, n, size, speed, o = {}) {
  fx.particles.burst({
    n, imp: 3, x, y, z, cell: 'drop', align: 'velocity', size: [size * 0.5, size], thin: 1.1, stretch: 0.05, end: 0.7, life: [0.45, 0.85], speed: [speed * 0.4, speed],
    gravity: 15, floor: fx.ground(x, z) + 0.05, hex: '#FF7E26', to: '#4A1610', bright: 1.6, dim: 0.7, erode: 0.4, ...o,
  });
}

/** Lumps of slag that fly, bounce and lie: some still glow. */
function slag(fx, x, y, z, n, size, speed, towards = up, cone = 0.6, spread = 0.2) {
  const o = { shape: 'rock', x, y, z, spread, dir: towards, cone, speed: [speed * 0.45, speed], imp: 3 };
  fx.solids.chunks({ ...o, n: Math.ceil(n * 0.6), size: [size * 0.5, size], hex: [CRUST, '#3A2A2A', '#1E1518'], life: [1.4, 2.6] });
  fx.solids.chunks({ ...o, n: Math.ceil(n * 0.4), size: [size * 0.4, size * 0.8], hex: [BODY, HOT], bright: 2, life: [0.7, 1.3] });
}

/** A mass of melt that slaps against something, hangs for a moment and runs down. */
function splat(fx, x, y, z, r, dx = 0, dz = 0) {
  fx.cards.put({ x, y, z, cell: 'glow', size: r * 2.4, end: 1.2, life: 0.3, hex: BODY, bright: 1.2, add: 1, erode: 0, imp: 2 });
  fx.particles.put({ x, y, z, cell: 'billow', size: r * 0.9, end: 1.4, life: 0.12, hex: WHITE, to: HOT, bright: 1.7, erode: 0.8, imp: 4 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN + fx.rng.range(-0.3, 0.3);
    const wide = fx.rng.range(1.2, 2.6) * r;
    fx.particles.put({
      x, y, z, v: [Math.cos(a) * wide + dx * 2, Math.sin(a) * wide + 1.4, Math.sin(a * 1.7) * wide + dz * 2], drag: 2.4, gravity: 9, cell: ['billow', 'puff'],
      size: r * fx.rng.range(0.5, 0.85), end: 0.8, life: fx.rng.range(0.35, 0.6), hex: HOT, to: '#5A1810', bright: 1.5, dim: 0.8, erode: 0.9, imp: 3,
    });
  }
  gobs(fx, x, y, z, 12, r * 0.42, 6.5, { dir: [dx * 0.7, 0.8, dz * 0.7], cone: 0.55 });
}

/** Melt on a body: it drips for a while after the blow. */
function cling(fx, victim, seconds) {
  let next = 0;
  fx.handles.add({
    name: 'melt', owner: victim, until: fx.now + seconds,
    update(dt, age) {
      if (fx.now < next || !fx.feet(victim, other)) return;
      next = fx.now + 0.07 + (age / seconds) * 0.2;
      const { h, r } = fx.actor(victim);
      const a = fx.rng.next() * TURN;
      const k = 1 - age / seconds;
      fx.particles.put({
        x: other.x + Math.cos(a) * r * 0.8, y: other.y + h * fx.rng.range(0.3, 0.8), z: other.z + Math.sin(a) * r * 0.8, v: [0, -0.3, 0], align: 'velocity', gravity: 6, floor: other.y + 0.04,
        cell: 'drop', size: 0.14 + 0.16 * k, end: 0.7, life: 0.7, hex: HOT, to: DULL, bright: 1.2 + k, dim: 0.7, erode: 0.3, imp: 2,
      });
    },
  });
}

/** Melt on the ground: it glows for `glow` seconds and stays as black glass until `life`. */
function puddle(fx, x, z, r, glow, life, delay = 0) {
  fx.decal.look({ x, z, r, mask: 'blot', hex: GLASS, to: BODY, dim: 1.5, heat: glow, life, grow: 0.1, fade: Math.min(2, life * 0.4), alpha: 0.95, delay });
  fx.decal.look({ x, z, r: r * 0.86, mask: 'blot', hex: '#FF7E26', to: '#C22E0C', bright: 1.5, dim: 1.2, life: glow, grow: 0.12, fade: glow * 0.85, delay });
}

/** A mark in the air that a heavy thing leaves on its way round: melt in front, soot behind it. */
function arc(fx, s, sweep, cools, height, radius, width, place) {
  const N = 20;
  const melt = fx.ribbon.take({ style: 'streak', face: 'flat', hex: '#FF7E26', to: '#B8260C', bright: 1.5, dim: 1, erode: 0.9 });
  const lip = fx.ribbon.take({ style: 'streak', hex: WHITE, to: HOT, bright: 1.5, erode: 0.7 });
  const dark = fx.ribbon.take({ style: 'smoke', hex: '#4A2420', to: SOOT, bright: 1, alpha: 0.85, erode: 1 });
  const y = fx.ground(s.x, s.z);
  fx.handles.add({
    name: 'molten arc', until: fx.now + sweep + cools,
    update(dt, age) {
      const k = Math.min(1, age / sweep) ** 1.25;
      const head = s.yaw - s.half + s.half * 2 * k;
      const gone = Math.min(0.97, Math.max(0, (age - sweep * 0.8) / cools) ** 1.2);
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const a = head - s.half * 2 * (k - gone) * u;
        const fat = Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8)) ** 0.6;
        // The melt sags while it cools.
        const h = y + height(Math.max(0, k - (k - gone) * u)) - 0.5 * gone * u;
        const sin = Math.sin(a);
        const cos = Math.cos(a);
        melt?.set(i, s.x + sin * radius, h, s.z + cos * radius, width * fat);
        lip?.set(i, s.x + sin * (radius + width * 0.8), h, s.z + cos * (radius + width * 0.8), width * 0.32 * fat);
        dark?.set(i, s.x + sin * (radius - width * 0.5), h + 0.1 + u * 0.25, s.z + cos * (radius - width * 0.5), width * 0.8 * fat * (0.5 + u));
      }
      place?.(age, k, head, y + height(k));
    },
    end() {
      for (const ribbon of [melt, lip, dark]) ribbon?.release(0.08);
    },
  });
}

/** The middle between the two hands, written into `out`. */
function hands(fx, id, out) {
  if (!fx.socket(id, 'Cast_L', other)) return null;
  const { x, y, z } = other;
  if (!fx.socket(id, 'Cast_R', out)) return null;
  out.x = (out.x + x) / 2;
  out.y = (out.y + y) / 2;
  out.z = (out.z + z) / 2;
  return out;
}

// ---- Magma Maul --------------------------------------------------------------------------------

const SWEEP = 0.18;
const HEAD = [0.72, 1.15, 0.78];
const scaled = [0, 0, 0];
const grip = [0, 0, 0];

/** Head and haft of the maul, from the hands at `from` to the head at x, y, z. */
function createMaul(fx) {
  const head = lump(fx);
  const haft = fx.solids.hold({ shape: 'wedge', hex: '#33262A' });
  const glow = fx.cards.put({ x: 0, y: -50, z: 0, cell: 'glow', size: 2.6, life: 5, hex: BODY, bright: 0.9, add: 1, erode: 0, imp: 4 });
  return {
    set(from, x, y, z, across, k) {
      dir[0] = x - from.x;
      dir[1] = y - from.y;
      dir[2] = z - from.z;
      grip[0] = grip[2] = 0.26 * k;
      grip[1] = Math.hypot(dir[0], dir[1], dir[2]);
      haft?.set(from.x, from.y, from.z, dir, grip);
      for (let i = 0; i < 3; i++) scaled[i] = HEAD[i] * k;
      head.set(x, y, z, across, scaled, 0.6);
      fx.cards.move(glow, x, y, z);
    },
    end() {
      head.end();
      haft?.end();
      fx.cards.kill(glow);
    },
  };
}

const maul = {
  tell(fx, e) {
    const made = createMaul(fx);
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    let next = 0;
    fx.handles.add({
      name: 'magma_maul', owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        if (!hands(fx, e.actor, at)) return;
        const yaw = fx.actor(e.actor).yaw;
        const k = Math.min(1, age / (lasts * 0.75));
        const x = at.x - Math.sin(yaw) * 0.5;
        const y = at.y + 0.5 + k * 0.7;
        const z = at.z - Math.cos(yaw) * 0.5;
        side[0] = Math.sin(yaw);
        side[1] = 0.3;
        side[2] = Math.cos(yaw);
        made.set(at, x, y, z, side, 0.25 + 0.75 * k);
        fx.light.glow(x, y, z, BODY, 22 * k, 8);
        if (fx.now < next) return;
        next = fx.now + 0.03;
        fx.particles.burst({ n: 3, imp: 3, x, y, z, spread: 1.1, pull: [x, y, z], cell: 'dab', size: [0.1, 0.2], life: [0.12, 0.2], hex: HOT, to: WHITE, bright: 1.8 });
        gobs(fx, x, y - 0.2, z, 1, 0.22, 0.6);
      },
      end: () => made.end(),
    });
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      // The blow lands when the head comes past.
      const caster = fx.actor(e.src);
      const s = caster ? Math.atan2(e.x - caster.x, e.z - caster.z) - caster.yaw : 0;
      const half = (fx.data.spells.magma_maul.args.arcDeg * Math.PI) / 360;
      const k = Math.min(1, Math.max(0, (Math.atan2(Math.sin(s), Math.cos(s)) + half) / (2 * half)));
      const { x, y, z, dirX, dirZ, victim } = e;
      fx.handles.after(k * SWEEP * 0.9, () => {
        splat(fx, x, y, z, 0.9, dirX, dirZ);
        slag(fx, x, y, z, 7, 0.24, 7, [dirX, 0.7, dirZ], 0.4);
        fx.screen.shake('small');
        cling(fx, victim, 1.6);
      });
      return;
    }
    const s = e.shape;
    if (s?.type !== 'sector') return;
    const made = createMaul(fx);
    const radius = s.r * 0.8;
    let broken = false;
    let shed = 0;
    arc(fx, s, SWEEP, 0.42, (k) => 0.95 + 1.5 * (1 - k) ** 3, radius, 0.62, (age, k, head, y) => {
      if (broken) return;
      const sin = Math.sin(head);
      const cos = Math.cos(head);
      const x = s.x + sin * radius;
      const z = s.z + cos * radius;
      // The echo out of a Mirrorpool swings a maul without him.
      if (!hands(fx, e.actor, at) || Math.hypot(at.x - s.x, at.z - s.z) > 2) Object.assign(at, { x: s.x, y, z: s.z });
      side[0] = cos;
      side[1] = 0;
      side[2] = -sin;
      made.set(at, x, y, z, side, 1);
      fx.light.glow(x, y, z, BODY, 34, 9);
      for (shed += k < 1 ? 1.6 : 0; shed >= 1; shed--) {
        gobs(fx, x, y, z, 3, 0.34, 5, { dir: [cos, 0.5, -sin], cone: 0.35, spread: 0.4 });
        fx.solids.chunks({ shape: 'rock', n: 1, imp: 3, x, y, z, spread: 0.4, dir: [cos, 0.3, -sin], cone: 0.3, speed: [2, 5], size: [0.1, 0.22], hex: [BODY, HOT, CRUST], bright: 1.6, life: [0.7, 1.4] });
      }
      if (age < SWEEP + 0.14) return;
      // It was only slag: it falls apart at the end of the swing.
      broken = true;
      made.end();
      slag(fx, x, y, z, 12, 0.42, 2.6, up, 0.9, 0.5);
      gobs(fx, x, y, z, 10, 0.3, 3);
      smoke(fx, x, y, z, 2, 1, 0.8, 1.2, 2, SOOT);
      lightPool(fx, x, z, 2.2, BODY, 0.8, 0.6);
    });
  },
  residue(fx, e) {
    const s = e.shape;
    if (s?.type !== 'sector') return;
    const n = fx.low ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const a = s.yaw - s.half + s.half * 2 * u;
      const r = s.r * fx.rng.range(0.72, 0.92);
      puddle(fx, s.x + Math.sin(a) * r, s.z + Math.cos(a) * r, fx.rng.range(0.4, 0.7), 2.4, 3.6, u * SWEEP + 0.12);
    }
  },
};

// ---- Kiln Roar ---------------------------------------------------------------------------------

const roar = {
  tell(fx, e) {
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    const glow = fx.cards.put({ x: 0, y: -50, z: 0, cell: 'glow', size: 1, life: 2, hex: HOT, bright: 1.5, add: 1, erode: 0, imp: 4 });
    fx.handles.add({
      name: 'kiln_roar', owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        if (!fx.socket(e.actor, 'Cast_Chest', at)) return;
        const k = Math.min(1, age / lasts);
        fx.cards.move(glow, at.x, at.y, at.z);
        fx.cards.resize(glow, 0.8 + 2.2 * k * k);
        fx.light.glow(at.x, at.y, at.z, HOT, 30 * k, 7);
        // The furnace draws breath.
        fx.particles.burst({ n: 3, imp: 3, x: at.x, y: at.y, z: at.z, spread: 2.2, pull: [at.x, at.y, at.z], bow: 0.2, cell: 'dab', size: [0.07, 0.15], life: [0.15, 0.25], hex: BODY, to: WHITE, bright: 1.7 });
      },
      end: () => fx.cards.kill(glow),
    });
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      const { x, y, z } = e;
      const far = Math.hypot(x - (fx.actor(e.src)?.x ?? x), z - (fx.actor(e.src)?.z ?? z));
      fx.handles.after((far / 9) * 0.22, () => splat(fx, x, y, z, 0.4));
      return;
    }
    if (!e.shape) return;
    const { r } = e.shape;
    const y = fx.ground(e.x, e.z);
    fx.screen.shake('medium');
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.8, r - 0.3], width: [1.5, 0.5], style: 'shock', life: 0.42, ease: 1.8, hex: '#FF8A30', to: '#C22E0C', bright: 1.5, dim: 1.1, erode: 0.5 });
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, r * 0.86], width: [2.6, 1.6], style: 'shock', life: 0.6, ease: 1.9, hex: '#6A3A2C', to: SOOT, bright: 1, alpha: 0.6, erode: 0.9 });
    // The bellow itself: bands of hot air that leave his mouth one after the other.
    if (!fx.socket(e.actor, 'Head', at)) Object.assign(at, { x: e.x, y: y + 2.2, z: e.z });
    for (let i = 0; i < 3; i++) {
      fx.ring.pulse({ x: at.x, y: at.y - i * 0.25, z: at.z, level: true, r: [0.3, 3.6 - i * 0.5], width: [0.3, 0.05], life: 0.4, delay: i * 0.07, ease: 2, hex: '#FF9A50', to: BODY, bright: 1.2, alpha: 0.6, erode: 1 });
    }
    for (let i = 0; i < (fx.low ? 10 : 20); i++) {
      const a = (i / 20) * TURN + fx.rng.range(-0.15, 0.15);
      fx.cards.put({
        x: e.x + Math.sin(a) * 1.2, y: y + 0.35, z: e.z + Math.cos(a) * 1.2, v: [Math.sin(a) * fx.rng.range(9, 15), 0.6, Math.cos(a) * fx.rng.range(9, 15)], drag: 2.6, cell: ['dust', 'puff'],
        size: 0.9, end: 2, life: fx.rng.range(0.45, 0.75), hex: '#B8583A', to: '#3A2C30', bright: 1, erode: 1, appear: 0.1, imp: 2,
      });
    }
    gobs(fx, e.x, y + 0.3, e.z, 22, 0.34, 8, { dir: [0, 1, 0], cone: 0.7, disc: 1.4 });
    // The stamp breaks the crust of the ground: plates tip outwards.
    const plates = fx.low ? 6 : 11;
    for (let i = 0; i < plates; i++) {
      const a = (i / plates) * TURN + fx.rng.range(-0.2, 0.2);
      const d = fx.rng.range(1.55, 2);
      const size = fx.rng.range(0.4, 0.75);
      fx.solids.growth({
        shape: 'slab', x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, dir: [Math.sin(a) * 1.1, 1, Math.cos(a) * 1.1], roll: fx.rng.next() * TURN,
        size: [size, size * 0.8, size * 1.4], hex: i % 3 ? CRUST : '#4A342E', rise: 0.07, stay: fx.rng.range(3, 5.4), sink: 0.5, delay: 0.03, imp: 3,
      });
    }
    lightPool(fx, e.x, e.z, 4, BODY, 0.9, 1);
  },
  residue(fx, e) {
    if (e.shape) aura(fx, e.actor);
  },
  tick(fx, e) {
    gobs(fx, e.x, e.y, e.z, 4, 0.2, 2.4);
  },
};

/** The ground under him stays a kiln for as long as it hurts, and goes where he goes. */
function aura(fx, owner) {
  const { auraR, auraDur } = fx.data.spells.kiln_roar.args;
  const rim = { x: 0, z: 0, r: auraR, width: 0.16, hex: HOT, to: BODY, bright: 1.5, alpha: 0.9, dash: 0.9, gap: 0.22, spin: 0.03 };
  const pool = { x: 0, z: 0, r: 0.01, width: auraR * 2.1, style: 'pool', hex: HOT, to: BODY, alpha: 0.5, add: 0.7, lift: 0.06 };
  const ring = fx.ring.hold(rim);
  const light = fx.ring.hold(pool);
  const chest = fx.cards.put({ x: 0, y: -50, z: 0, cell: 'glow', size: 1.5, life: auraDur, hex: HOT, bright: 0.9, add: 1, erode: 0, imp: 3 });
  const last = { x: Infinity, z: Infinity };
  let next = 0;
  const handle = {
    name: 'kiln', owner, until: fx.now + auraDur,
    update(dt, age) {
      const a = fx.actor(owner);
      if (!a || a.down || !fx.feet(owner, at)) {
        handle.done = true;
        return;
      }
      const { x, y, z } = at;
      const left = Math.min(1, (auraDur - age) / 1.2);
      // It breathes like bellows, once per beat of the damage.
      const breath = 0.5 + 0.5 * Math.cos(age * 2 * TURN);
      rim.x = pool.x = x;
      rim.z = pool.z = z;
      rim.alpha = 0.9 * left;
      pool.alpha = (0.32 + 0.25 * breath) * left;
      ring.set(rim);
      light.set(pool);
      fx.light.glow(x, y + 1, z, BODY, (12 + 8 * breath) * left, 6);
      if (fx.socket(owner, 'Cast_Chest', other)) fx.cards.move(chest, other.x, other.y, other.z);
      const first = last.x === Infinity;
      if (Math.hypot(x - last.x, z - last.z) > 1.1) {
        last.x = x;
        last.z = z;
        const stays = Math.min(first ? auraDur : 2.4, auraDur - age + 0.4);
        fx.decal.look({ x, z, r: auraR * 0.95, mask: 'blot', hex: '#1E1417', to: HOT, dim: 1.5, heat: stays, life: stays, fade: 0.8, grow: 0.1, alpha: 0.8 });
        fx.decal.look({ x, z, r: auraR * 1.05, mask: 'cracks', hex: '#FF8A30', to: BODY, bright: 1.9, dim: 1.3, life: stays, fade: stays * 0.5, grow: 0.1 });
      }
      if (fx.now < next) return;
      next = fx.now + 0.12;
      const turn = fx.rng.next() * TURN;
      const d = auraR * Math.sqrt(fx.rng.next());
      const px = x + Math.sin(turn) * d;
      const pz = z + Math.cos(turn) * d;
      gobs(fx, px, fx.ground(px, pz) + 0.05, pz, 2, 0.17, 2.6, { dir: up, cone: 0.25, imp: 2 });
      fx.cards.put({ x: px, y: y + 0.5, z: pz, v: [0, 0.9, 0], cell: 'wisp', size: 0.9, end: 1.5, life: 0.8, hex: '#C9856A', to: '#5A444A', bright: 1, alpha: 0.5, appear: 0.3, erode: 1, imp: 1 });
    },
    end() {
      ring.end();
      light.end();
      fx.cards.kill(chest);
    },
  };
  fx.handles.add(handle);
}

// ---- Slag Barrage ------------------------------------------------------------------------------

const COLUMN = 6;
const SOOT_LIFE = 0.65;
const MELT_LIFE = 0.3;

const barrage = {
  tell(fx, e) {
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    const held = [lump(fx), lump(fx)];
    const yaw = Math.atan2(e.tx - e.x, e.tz - e.z);
    const x = e.x + Math.sin(yaw) * 1.1;
    const z = e.z + Math.cos(yaw) * 1.1;
    const y = fx.ground(x, z);
    puddle(fx, x, z, 1, 1.4, 2.4);
    let next = 0;
    fx.handles.add({
      name: 'slag_barrage', owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        const k = Math.min(1, age / lasts);
        held.forEach((rock, i) => {
          if (fx.socket(e.actor, i ? 'Cast_R' : 'Cast_L', at)) rock.set(at.x, at.y + 0.1, at.z, up, 0.2 + 0.45 * k, i * 2);
        });
        fx.light.glow(x, y + 0.8, z, BODY, 20 * k, 6);
        if (fx.now < next || !hands(fx, e.actor, at)) return;
        next = fx.now + 0.03;
        // Threads of melt are pulled out of the ground into his hands.
        fx.particles.put({ x: x + fx.rng.range(-0.5, 0.5), y: y + 0.1, z: z + fx.rng.range(-0.5, 0.5), pull: [at.x, at.y, at.z], bow: 0.3, cell: 'dab', size: 0.24, end: 0.6, life: 0.16, hex: HOT, to: BODY, bright: 1.7, imp: 3 });
      },
      end: () => held.forEach((rock) => rock.end()),
    });
  },
  travel(fx, e, view) {
    const { fall, r } = fx.data.spells[view.spell].args;
    const rock = lump(fx);
    const size = fx.rng.range(0.65, 0.85);
    const soot = fx.ribbon.take({ style: 'smoke', hex: '#6A3018', to: '#3A1C12', width: 0.5, life: SOOT_LIFE, gap: 0.3, alpha: 0.55, taper: 0.7, erode: 1 });
    const melt = fx.ribbon.take({ style: 'flame', hex: '#FF8A2A', to: '#C22E0C', width: 0.36, life: MELT_LIFE, gap: 0.25, bright: 1.5, dim: 1.1, add: 0.6, erode: 0.5 });
    const glow = fx.cards.put({ x: view.x, y: view.y, z: view.z, cell: 'glow', size: 1.9, life: 5, hex: BODY, bright: 0.8, add: 1, erode: 0, imp: 3 });
    const x = view.x + view.vx * fall;
    const z = view.z + view.vz * fall;
    fx.decal.look({ x, z, r: r * 0.55, style: 'preview', ticks: 'inward', every: 8, hex: '#FF9A4A', bright: 1.6, life: fall * 0.55, delay: fall * 0.45 });
    fx.ring.pulse({ x, z, r: 0.01, width: [0.6, r * 1.6], style: 'pool', hex: BODY, alpha: 0.6, add: 0.8, life: fall * 0.55, delay: fall * 0.45 });
    let age = 0;
    let shed = 0;
    const before = { x: view.x, y: view.y, z: view.z };
    return {
      update(p, dt, here) {
        age += dt;
        // However fast it falls, the trail is never longer than the column.
        const speed = dt > 0 ? Math.hypot(here.x - before.x, here.y - before.y, here.z - before.z) / dt : 0;
        if (speed > 1) {
          if (soot) soot.life = Math.min(SOOT_LIFE, COLUMN / speed);
          if (melt) melt.life = Math.min(MELT_LIFE, (COLUMN * 0.6) / speed);
        }
        Object.assign(before, { x: here.x, y: here.y, z: here.z });
        dir[0] = Math.sin(age * 9);
        dir[1] = Math.cos(age * 9);
        dir[2] = 0.3;
        rock.set(here.x, here.y, here.z, dir, size, age * 3);
        soot?.push(here.x, here.y, here.z);
        melt?.push(here.x, here.y, here.z);
        fx.cards.move(glow, here.x, here.y, here.z);
        for (shed += dt * 22; shed >= 1; shed--) gobs(fx, here.x, here.y, here.z, 1, 0.2, 1, { life: [0.3, 0.6], imp: 2 });
      },
      end() {
        rock.end();
        soot?.release();
        melt?.release();
        fx.cards.kill(glow);
      },
    };
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      cling(fx, e.victim, 1);
      return;
    }
    if (!e.shape) return;
    const { r } = e.shape;
    const y = fx.ground(e.x, e.z);
    fx.screen.shake('small');
    // A crown of melt: thick tongues thrown out that fall back in the same moment.
    const n = fx.low ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN + fx.rng.range(-0.25, 0.25);
      const out = r * fx.rng.range(1.7, 2.6);
      fx.particles.put({
        x: e.x, y: y + 0.15, z: e.z, v: [Math.sin(a) * out, fx.rng.range(3.5, 6), Math.cos(a) * out], gravity: 16, align: 'velocity', cell: 'drop', size: fx.rng.range(0.7, 1.1), thin: 1, end: 0.7,
        life: fx.rng.range(0.45, 0.65), floor: y + 0.05, hex: '#FF7E26', to: '#5A1810', bright: 1.6, dim: 0.8, erode: 0.5, imp: 4,
      });
    }
    splat(fx, e.x, y + 0.5, e.z, 1.15);
    slag(fx, e.x, y + 0.3, e.z, 8, 0.28, 6, up, 0.6);
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.2, r - 0.2], width: [0.7, 0.3], style: 'shock', life: 0.35, hex: HOT, to: DULL, bright: 1.5, dim: 1, erode: 0.8 });
    smoke(fx, e.x, y + 0.5, e.z, 2, 1.1, 1.1, 1.4, 2, SOOT);
    lightPool(fx, e.x, e.z, 1.8, BODY, 0.7, 0.7);
  },
  residue(fx, e) {
    if (e.type !== 'spell.arrive') return;
    puddle(fx, e.x, e.z, 1.1, 3, 8);
    const n = fx.low ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TURN + fx.rng.next();
      const size = fx.rng.range(0.25, 0.5);
      fx.solids.growth({ shape: 'rock', x: e.x + Math.sin(a) * 0.5, z: e.z + Math.cos(a) * 0.5, size: [size, size * 0.5, size], hex: i ? CRUST : '#1A1216', rise: 0.15, stay: fx.rng.range(5, 7.5), sink: 0.5 });
    }
  },
};

// ---- Horn Charge -------------------------------------------------------------------------------

/** Where the tips of his horns are, from the head socket: the right one stands up, the left one lies level. */
function tip(fx, id, right, yaw, out) {
  if (!fx.socket(id, 'Head', out)) return null;
  const wide = right ? 0.4 : -0.75;
  const ahead = 0.45;
  out.x += Math.sin(yaw) * ahead - Math.cos(yaw) * wide;
  out.y += right ? 0.55 : 0.3;
  out.z += Math.cos(yaw) * ahead + Math.sin(yaw) * wide;
  return out;
}

const charge = {
  tell(fx, e) {
    const yaw = Math.atan2(e.tx - e.x, e.tz - e.z);
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    let pawed = 0;
    fx.handles.add({
      name: 'horn_charge', owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        const k = Math.min(1, age / lasts);
        for (const right of [false, true]) {
          if (!tip(fx, e.actor, right, yaw, at)) return;
          fx.cards.put({ x: at.x, y: at.y, z: at.z, cell: 'glow', size: 0.4 + k * 0.7, life: 0.05, hex: '#FFC98A', bright: 1.6, add: 1, erode: 0, imp: 3 });
        }
        if (k < pawed * 0.5 || pawed > 1 || !fx.socket(e.actor, 'Foot_R', at)) return;
        pawed++;
        const back = [-Math.sin(yaw) * 0.9, 0.5, -Math.cos(yaw) * 0.9];
        gobs(fx, at.x, at.y + 0.1, at.z, 9, 0.2, 6, { dir: back, cone: 0.25 });
        fx.particles.burst({ n: 10, imp: 3, x: at.x, y: at.y + 0.1, z: at.z, dir: back, cone: 0.3, speed: [4, 9], gravity: 10, cell: 'spark', align: 'velocity', size: [0.08, 0.14], thin: 1.8, stretch: 0.25, life: [0.2, 0.4], hex: WHITE, to: BODY, bright: 2.1 });
        fx.cards.burst({ n: 3, imp: 2, x: at.x, y: at.y + 0.2, z: at.z, cell: ['dust', 'puff'], dir: back, cone: 0.3, speed: [1.5, 3], drag: 2, size: [0.5, 0.9], end: 1.8, life: [0.4, 0.7], hex: '#8A6A58', to: '#4A3C40', erode: 1 });
      },
    });
  },
  travel(fx, e) {
    const n = e.path.length - 3;
    const ax = e.path[0];
    const az = e.path[2];
    const length = Math.hypot(e.path[n] - ax, e.path[n + 2] - az) || 1;
    const ux = (e.path[n] - ax) / length;
    const uz = (e.path[n + 2] - az) / length;
    const yaw = Math.atan2(ux, uz);
    const { w } = fx.data.spells.horn_charge.args;
    const furrow = { type: 'capsule', ax, az, bx: e.path[n], bz: e.path[n + 2], r: w * 0.5 };
    fx.decal.look({ shape: furrow, style: 'strokes', hex: '#5A2A14', to: '#FF7A2A', edge: 0.35, fill: 0.9, life: e.dur + 1.1, fade: 0.5, grow: e.dur, alpha: 0.8 });
    fx.decal.look({ shape: { ...furrow, r: 0.34 }, style: 'strokes', hex: '#FF7E26', to: '#C22E0C', bright: 1.5, dim: 1.2, edge: 0.2, fill: 0.7, life: e.dur + 1.3, fade: 0.6, grow: e.dur });
    const wings = [-1, 1].map((s) => ({
      s,
      hot: fx.ribbon.take({ style: 'streak', hex: '#FF8A30', to: '#C22E0C', bright: 1.6, dim: 1.1, erode: 0.6 }),
      dark: fx.ribbon.take({ style: 'smoke', hex: '#8A3A1A', to: '#5A2A14', alpha: 0.6, erode: 1 }),
      horn: fx.ribbon.take({ style: 'streak', hex: WHITE, to: HOT, width: 0.1, life: 0.2, bright: 2, erode: 0.5, gap: 0.2 }),
    }));
    const glow = fx.cards.put({ x: ax, y: -50, z: az, cell: 'glow', size: 3.6, life: 3, hex: BODY, bright: 0.8, add: 1, erode: 0, imp: 3 });
    let ploughed = 0;
    let hoof = 1;
    let foot = 1;
    let shed = 0;
    return {
      until: fx.now + e.dur,
      update(dt, age) {
        if (!fx.feet(e.actor, at)) return;
        const { x, y, z } = at;
        const open = Math.min(1, age * 7);
        for (const wing of wings) {
          for (let i = 0; i < 12; i++) {
            const u = i / 11;
            // A bow wave: closed in front of the horns, wide open at the hips.
            const out = wing.s * (0.1 + 1.55 * u ** 0.7) * open;
            const ahead = 1.9 - 3.1 * u * u - 0.5 * u;
            const px = x + ux * ahead + uz * out;
            const pz = z + uz * ahead - ux * out;
            const h = y + 1.35 - 0.75 * u + 0.08 * Math.sin(u * 14 - age * 50);
            const fat = Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75));
            wing.hot?.set(i, px, h, pz, 0.3 * fat);
            wing.dark?.set(i, px - ux * 0.3, h - 0.2, pz - uz * 0.3, 0.55 * fat);
          }
          if (tip(fx, e.actor, wing.s < 0, yaw, other)) wing.horn?.push(other.x, other.y, other.z);
        }
        fx.cards.move(glow, x + ux * 1.3, y + 1.2, z + uz * 1.3);
        fx.light.glow(x + ux * 1.4, y + 1.3, z + uz * 1.4, BODY, 34, 9);
        for (shed += dt * 60; shed >= 1; shed--) {
          const s = fx.rng.next() < 0.5 ? -1 : 1;
          gobs(fx, x + ux * 0.8 + uz * s * 0.7, y + fx.rng.range(0.2, 1), z + uz * 0.8 - ux * s * 0.7, 1, 0.3, 6, { dir: [uz * s, 0.7, -ux * s], cone: 0.2 });
        }
        // Earth turned over on both sides, and a glowing print under every step.
        for (const far = (x - ax) * ux + (z - az) * uz; ploughed < far; ploughed += 0.55) {
          const px = ax + ux * ploughed;
          const pz = az + uz * ploughed;
          for (const s of fx.low ? [hoof] : [-1, 1]) {
            const d = s * fx.rng.range(0.7, 0.95);
            const size = fx.rng.range(0.3, 0.6);
            fx.solids.growth({
              shape: fx.rng.next() < 0.5 ? 'slab' : 'wedge', x: px + uz * d, z: pz - ux * d, dir: [uz * s * 0.9 + ux * 0.4, 1, -ux * s * 0.9 + uz * 0.4], size: [size, size * 0.9, size],
              hex: fx.rng.next() < 0.3 ? '#5A3A2C' : CRUST, rise: 0.06, stay: fx.rng.range(2, 3.2), sink: 0.5, imp: 2,
            });
          }
          hoof = -hoof;
          if (hoof > 0) {
            foot = -foot;
            fx.decal.look({ x: px + uz * 0.28 * foot, z: pz - ux * 0.28 * foot, r: 0.36, mask: 'blot', hex: '#FF9A40', to: BODY, bright: 1.6, dim: 1.3, life: 1.7, fade: 1.4, grow: 0.04 });
          }
          fx.cards.put({ x: px, y: y + 0.4, z: pz, v: [0, 0.7, 0], cell: ['puff', 'billow'], size: 0.7, end: 1.6, life: fx.rng.range(0.4, 0.55), hex: '#9A4A22', to: '#6A3018', bright: 1, appear: 0.1, erode: 1, imp: 2 });
        }
      },
      end() {
        for (const wing of wings) {
          wing.hot?.release(0.12);
          wing.dark?.release(0.2);
          wing.horn?.release();
        }
        fx.cards.kill(glow);
      },
    };
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      splat(fx, e.x, e.y, e.z, 0.8, e.dirX, e.dirZ);
      slag(fx, e.x, e.y, e.z, 5, 0.2, 6, [e.dirX, 0.8, e.dirZ], 0.4);
      cling(fx, e.victim, 1.4);
      return;
    }
    if (!e.shape) return;
    const yaw = fx.actor(e.actor)?.yaw ?? 0;
    const y = fx.ground(e.x, e.z);
    const ahead = [Math.sin(yaw), 0.75, Math.cos(yaw)];
    const x = e.x + ahead[0] * 1.2;
    const z = e.z + ahead[2] * 1.2;
    fx.screen.shake('medium');
    gobs(fx, x, y + 1, z, 30, 0.42, 12, { dir: ahead, cone: 0.35, spread: 0.5 });
    slag(fx, x, y + 0.5, z, 14, 0.4, 9, ahead, 0.35, 0.6);
    splat(fx, x, y + 1.2, z, 1.2, ahead[0], ahead[2]);
    fx.ring.pulse({ x, z, r: [0.3, 2.6], width: [1, 0.3], style: 'shock', life: 0.4, hex: '#FF8A30', to: DULL, bright: 1.5, dim: 1, erode: 0.7 });
    smoke(fx, x, y + 0.6, z, 4, 1.3, 0.9, 1.3, 2, SOOT);
    lightPool(fx, x, z, 2.6, BODY, 0.8, 0.9);
  },
  residue(fx, e) {
    if (!e.shape) return;
    puddle(fx, e.x, e.z, 1.1, 2.4, 4);
  },
};

// ---- Basic attack ------------------------------------------------------------------------------

const basic = {
  release(fx, e) {
    const { args, range } = fx.data.spells[e.spell];
    const yaw = fx.actor(e.actor)?.yaw ?? 0;
    arc(fx, { x: e.x, z: e.z, yaw, half: ((args.arcDeg ?? 60) * Math.PI) / 360 }, 0.1, 0.22, (k) => 1.7 - 0.6 * k, range * 0.68, 0.34);
  },
  impact(fx, e) {
    if (e.type !== 'hit') return;
    splat(fx, e.x, e.y, e.z, 0.6, e.dirX, e.dirZ);
    // Three drops that cool where they fall.
    fx.solids.chunks({ shape: 'rock', n: 3, imp: 4, x: e.x, y: e.y, z: e.z, dir: [e.dirX, 0.7, e.dirZ], cone: 0.4, speed: [2, 4], size: [0.14, 0.22], hex: [HOT, BODY], bright: 1.8, life: [0.8, 1.2] });
    puddle(fx, e.x - e.dirX * 0.3, e.z - e.dirZ * 0.3, 0.42, 1, 1.8, 0.15);
    manaThread(fx, e.x, e.y, e.z, e.src);
  },
};

export function register(vfx) {
  vfx.register('spell:magma_maul', maul);
  vfx.register('spell:kiln_roar', roar);
  vfx.register('spell:slag_barrage', barrage);
  vfx.register('spell:horn_charge', charge);
  vfx.register('basic:minotaur', basic);
}
