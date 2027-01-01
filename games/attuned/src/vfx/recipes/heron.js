// Life and Death (VISUAL 4.7, 7.9, 7.12): one power with two faces. The same feather is white on its
// way to a friend and black on its way to an enemy; the same reed blooms or withers. Everything of
// hers moves slowly and weighs nothing. The face her coin shows is the face of her wings.
import { clamp, lerp } from '../../core/math.js';
import { lightPool } from './common.js';

const TURN = Math.PI * 2;
const GOLD = '#F2C76A';
const GLOW = '#FFF6DC';
const PALE = '#FFE9B0';
const INK = '#151214';
const SOOT = '#3A332F';
const DUSK = '#2A1A3A';
const ASH = '#8A8278';
const FACE = {
  life: { cell: 'quill', hex: '#FFFFFF', bright: 1.35, line: PALE, tail: GOLD },
  death: { cell: 'feather', hex: '#FFFFFF', bright: 1, line: '#4A423C', tail: INK },
};
const faceOf = (side) => (side === 'party' ? 'life' : 'death');

const at = { x: 0, y: 0, z: 0 };
const spot = { x: 0, y: 0, z: 0 };

// Which side her coin showed when a cast began: that side is drawn strong (VISUAL 7.12).
const shown = new Map();
function remember(e) {
  shown.set(e.cast, e.side ?? 'life');
  if (shown.size > 32) shown.delete(shown.keys().next().value);
}

/** Runs `beat` every `every` seconds while the frame clock moves. */
function pulse(every, beat) {
  let left = 0;
  return (dt, ...args) => {
    for (left -= dt; dt > 0 && left <= 0; left += every) beat(...args);
  };
}

// ---- Feathers ----------------------------------------------------------------------------------

/** Feathers that burst from a point and then sink, turning. */
function shed(fx, x, y, z, face, n, o = {}) {
  const { cell, hex, bright } = FACE[face];
  fx.particles.burst({
    n, imp: 3, x, y, z, spread: 0.2, cell, hex, bright, size: [0.28, 0.5], life: [0.9, 1.7], speed: [1.2, 3.4], up: [0.3, 1.8],
    drag: 2.6, gravity: 1.5, spin: [-2.2, 2.2], erode: 0.7, floor: fx.ground(x, z) + 0.06, ...o,
  });
}

/** A feather that settles on the ground, stands for a while and crumbles. */
function plant(fx, x, y, z, face, stay = 3) {
  const { cell, hex, bright } = FACE[face];
  const ground = fx.ground(x, z);
  const look = { cell, hex, bright, size: 0.55, imp: 3 };
  fx.particles.put({ ...look, x, y, z, v: [0, (ground - y) / 0.4, 0], life: 0.4, erode: 0, turn: 2.6, spin: 1.2 });
  fx.particles.put({ ...look, x, y: ground - 0.06, z, align: 'up', pivot: 1, turn: fx.rng.range(-0.5, 0.5), life: stay, delay: 0.38, to: face === 'death' ? SOOT : GOLD, erode: 1 });
}

/** Black and grey over a body that has been struck: ash, dark feathers, one edge of light. */
function blight(fx, x, y, z, k, strong = false) {
  fx.cards.burst({ n: 4, imp: 2, x, y, z, spread: 0.25 * k, cell: ['puff', 'billow'], size: [0.5 * k, 0.9 * k], end: 1.5, life: [0.3, 0.55], speed: 0.6, hex: INK, to: '#5E564E', erode: 1 });
  fx.particles.burst({ n: 12, x, y, z, cell: 'flake', size: [0.04, 0.1], life: [0.5, 1.1], speed: [0.6, 2.4], up: [0.2, 1.2], gravity: 1.6, drag: 1.6, hex: ASH, to: INK, spin: [-3, 3] });
  fx.ring.pulse({ x, z, r: [0.3, strong ? 1.3 : 0.9], width: [0.2, 0.05], life: 0.5, style: 'shock', hex: '#CFC4B2', to: INK, erode: 0.6 });
  if (strong) fx.ring.pulse({ x, z, r: [0.2, 1.2], width: 0.06, life: 0.6, hex: INK, delay: 0.06 });
}

/**
 * A wing made of light and feathers: `set` places its shoulder, `yaw` is where its owner looks,
 * `open` goes from a sleeve (0) to full span (1), `low` and `high` are the angles of the innermost
 * and the outermost feather above the horizontal.
 */
function makeWing(fx, side, face, { n = 9, size = 1, life = 1, bright = 1, delay = 0 } = {}) {
  const look = FACE[face];
  const feathers = [];
  const count = fx.low ? Math.ceil(n * 0.7) : n;
  // The short coverts lie over the long feathers, so they come later.
  for (const row of [0, 1]) {
    for (let i = 0; i < count - row * 2; i++) {
      feathers.push({
        t: i / (count - 1 - row * 2), row,
        id: fx.particles.put({
          x: 0, y: -50, z: 0, align: 'velocity', pivot: 1, cell: look.cell, size: 1, life, delay, appear: 0.04, erode: 0.9,
          hex: look.hex, to: face === 'life' ? PALE : '#FFFFFF', bright: look.bright * bright * (row ? 1.12 : 0.92), imp: 4,
        }),
      });
    }
  }
  return {
    set(x, y, z, yaw, open, low = -1.35, high = 0.5) {
      const rx = -Math.cos(yaw) * side;
      const rz = Math.sin(yaw) * side;
      const bx = -Math.sin(yaw);
      const bz = -Math.cos(yaw);
      for (const f of feathers) {
        const arm = size * 0.62 * f.t * open;
        const rise = size * 0.16 * Math.sin(Math.PI * f.t) * open;
        const a = lerp(low, low + (high - low) * f.t, open) + f.row * 0.1;
        const long = size * (0.62 + 0.42 * Math.sin(Math.PI * (0.2 + 0.55 * f.t))) * (f.row ? 0.55 : 1) * (0.55 + 0.45 * open);
        fx.particles.resize(f.id, long);
        fx.particles.move(f.id, x + rx * arm + bx * 0.05 * f.row, y + rise, z + rz * arm + bz * 0.05 * f.row, rx * Math.cos(a) + bx * 0.25, Math.sin(a), rz * Math.cos(a) + bz * 0.25);
      }
    },
    /** World place of the outermost tip. */
    tip(x, y, z, yaw, open, high, out) {
      const far = size * (0.62 * open + 0.85 * Math.cos(high));
      out.x = x - Math.cos(yaw) * side * far;
      out.y = y + Math.sin(high) * size * 0.85;
      out.z = z + Math.sin(yaw) * side * far;
      return out;
    },
    end() { for (const f of feathers) fx.particles.kill(f.id); },
  };
}

/** Both of her wings snap open and stay with her for `lasts` seconds. */
function openWings(fx, id, face, lasts, size, sides = [-1, 1]) {
  const wings = sides.map((side) => ({ side, wing: makeWing(fx, side, face, { n: 9, size, life: lasts + 0.25 }) }));
  fx.handles.add({
    name: 'wings', owner: id, until: fx.now + lasts + 0.25,
    update(dt, age) {
      const a = fx.actor(id);
      if (!a || !fx.feet(id, at)) return;
      const open = 1 - (1 - Math.min(1, age / 0.14)) ** 3;
      const shake = Math.sin(age * 38) * 0.06 * Math.max(0, 1 - age / lasts);
      for (const { side, wing } of wings) {
        const out = a.r * 0.6 * side;
        wing.set(at.x - Math.cos(a.yaw) * out, at.y + a.h * 0.62, at.z + Math.sin(a.yaw) * out, a.yaw, open, -1.2, 0.6 + shake);
      }
    },
    end: () => wings.forEach((w) => w.wing.end()),
  });
}

/** Two great wings that open behind somebody, lifted, and dissolve. */
function raiseWings(fx, id, face, size, lasts) {
  const wings = [-1, 1].map((side) => makeWing(fx, side, face, { n: 11, size, life: lasts, bright: 1.1 }));
  fx.handles.add({
    name: 'raised wings', owner: id, until: fx.now + lasts,
    update(dt, age) {
      const a = fx.actor(id);
      if (!a || !fx.feet(id, at)) return;
      const open = 1 - (1 - Math.min(1, age / 0.28)) ** 3;
      const bx = Math.sin(a.yaw) * 0.3;
      const bz = Math.cos(a.yaw) * 0.3;
      for (const wing of wings) wing.set(at.x - bx, at.y + Math.min(a.h, 2) * 0.6 + age * 0.2, at.z - bz, a.yaw, open, -0.7, 1.25);
      fx.light.glow(at.x, at.y + 1.5, at.z, GOLD, 30 * (1 - age / lasts), 9);
    },
    end: () => wings.forEach((w) => w.end()),
  });
}

// ---- The coin ----------------------------------------------------------------------------------

const coins = new Map();
const COIN = 0.18;
const COIN_STAYS = 8;
const POINTS = 11;

/** One half of the coin, split by the S-curve, as a strip that faces the camera. */
function half(fx, side, lit) {
  const life = side === 'life';
  const look = life
    ? { hex: lit ? '#FFD884' : '#4A3F2C', bright: lit ? 1.5 : 0.8 }
    : { hex: lit ? '#0C0A0C' : '#2A2622', bright: 1 };
  const strip = fx.ribbon.take({ style: 'streak', ...look, to: look.hex, erode: 0 });
  return {
    draw(x, y, z, right, width) {
      for (let i = 0; i < POINTS; i++) {
        const v = Math.cos((i / (POINTS - 1)) * Math.PI);
        const edge = Math.sqrt(Math.max(0, 1 - v * v));
        const bow = Math.sqrt(Math.max(0, 0.25 - (Math.abs(v) - 0.5) ** 2)) * Math.sign(v);
        const a = life ? bow : -edge;
        const b = life ? edge : bow;
        const m = ((a + b) / 2) * COIN * width;
        strip?.set(i, x + right[0] * m, y + v * COIN, z + right[2] * m, ((b - a) / 2) * COIN * width);
      }
    },
    end: () => strip?.release(0),
  };
}

/** The coin hangs over her head while she works: the lit half is the side whose next effect is strong. */
function showCoin(fx, id) {
  const open = coins.get(id);
  if (open) {
    open.until = fx.now + COIN_STAYS;
    return open;
  }
  let side = fx.actor(id)?.coin ?? 'life';
  let halves = [];
  let rim = -1;
  let turnAt = -9;
  let dressed = true;
  const right = [1, 0, 0];
  const pool = { x: 0, z: 0, r: 0.01, width: 2.6, style: 'pool', lift: 0.05 };
  const ground = fx.ring.hold({ ...pool, alpha: 0 });
  const dress = () => {
    halves.forEach((h) => h.end());
    halves = ['death', 'life'].map((s) => half(fx, s, s === side));
    fx.particles.kill(rim);
    rim = fx.particles.put({ x: 0, y: -50, z: 0, cell: 'ring', size: COIN * 2.7, life: 600, turn: 0, erode: 0, imp: 4, hex: side === 'life' ? GOLD : '#F4ECDC', bright: side === 'life' ? 1.7 : 1.25 });
    Object.assign(pool, side === 'life' ? { hex: GOLD, to: GOLD, add: 0.9 } : { hex: '#0A080A', to: '#2A2622', add: 0 });
  };
  const seeds = pulse(0.22, () => {
    const a = fx.rng.next() * TURN;
    const x = at.x + Math.sin(a) * 0.7;
    const z = at.z + Math.cos(a) * 0.7;
    if (side === 'life') fx.particles.put({ x, y: at.y + 0.2, z, v: [0, 0.9, 0], cell: 'dab', size: 0.06, life: 1.2, hex: PALE, to: GOLD, bright: 2, appear: 0.2, imp: 1 });
    else fx.particles.put({ x, y: at.y + 1.6, z, v: [0, -0.9, 0], cell: 'flake', size: 0.09, life: 1.3, hex: INK, to: SOOT, appear: 0.2, spin: 2, imp: 1 });
  });
  dress();
  const coin = fx.handles.add({
    name: 'coin', owner: id, until: fx.now + COIN_STAYS,
    turn(next) {
      side = next;
      turnAt = fx.now;
      dressed = false;
      coin.until = fx.now + COIN_STAYS;
    },
    update(dt, age) {
      const a = fx.actor(id);
      if (!a || a.down || !fx.feet(id, at)) return;
      const turn = Math.min(1, (fx.now - turnAt) / 0.26);
      // The other face comes to light while the coin stands edge on.
      if (!dressed && turn >= 0.5) {
        dress();
        dressed = true;
      }
      const width = Math.max(0.04, Math.abs(Math.cos(turn * Math.PI)));
      const k = Math.min(1, age / 0.25, Math.max(0, coin.until - fx.now) / 0.4);
      const m = fx.render.camera.matrixWorld.elements;
      const flat = Math.hypot(m[0], m[2]) || 1;
      right[0] = m[0] / flat;
      right[2] = m[2] / flat;
      const y = at.y + a.h + 0.5 + Math.sin(fx.now * Math.PI) * 0.03;
      halves.forEach((h) => h.draw(at.x, y, at.z, right, width * k));
      fx.particles.move(rim, at.x, y, at.z);
      fx.particles.resize(rim, COIN * 2.7 * k * (1 + 0.25 * (1 - width)));
      ground.set({ ...pool, x: at.x, z: at.z, alpha: (side === 'life' ? 0.4 : 0.62) * k });
      seeds(dt);
    },
    end() {
      halves.forEach((h) => h.end());
      fx.particles.kill(rim);
      ground.end();
      coins.delete(id);
    },
  });
  coins.set(id, coin);
  return coin;
}

const coinTurn = {
  impact(fx, e) {
    showCoin(fx, e.actor).turn(e.side);
    if (!fx.feet(e.actor, at)) return;
    const life = e.side === 'life';
    const a = fx.actor(e.actor);
    fx.ring.pulse({ x: at.x, z: at.z, r: [0.4, 1.5], width: [0.16, 0.03], life: 0.5, hex: life ? GOLD : DUSK, bright: life ? 1.5 : 1, add: life ? 0.5 : 0 });
    if (!life) fx.ring.pulse({ x: at.x, z: at.z, r: [0.32, 1.42], width: [0.08, 0.04], life: 0.5, hex: '#F2DCA0', bright: 1.3, add: 0.3 });
    fx.cards.put({ x: at.x, y: at.y + a.h + 0.5, z: at.z, cell: 'glow', size: 1.5, end: 0.6, life: 0.3, hex: life ? GOLD : '#E8DCC8', bright: life ? 1.6 : 0.6, add: 1, erode: 0, imp: 3 });
  },
};

// ---- Healing -----------------------------------------------------------------------------------

const bloomed = new Map();

/**
 * The gold that rises from the feet to the head of somebody who is healed, with white feathers that
 * open from the chest. `k` from 0 to 1 is how much it means.
 */
function bloom(fx, id, k, strong = false) {
  const body = fx.actor(id);
  if (!body || !fx.feet(id, at)) return;
  // Several feathers of one fan may reach the same friend: together they are one bloom.
  if (fx.now - (bloomed.get(id) ?? -9) < 0.3) return;
  bloomed.set(id, fx.now);
  const h = Math.min(body.h, 2.6);
  const wide = body.r + 0.35;
  const { x, y, z } = at;
  const lasts = 0.5;
  const rounds = strong ? 2 : 1;
  const rings = [0, 1].map(() => fx.ring.hold({ x, y, z, r: wide, width: 0.01, level: true, hex: GOLD, alpha: 0 }));
  const veil = fx.beam.take({ ax: x, ay: y, az: z, bx: x, by: y + 0.1, bz: z, style: 'light', width: wide, hex: GOLD, alpha: 0, add: 1 });
  fx.handles.add({
    name: 'bloom', owner: id, until: fx.now + lasts * rounds,
    update(dt, age) {
      if (!fx.feet(id, spot)) return;
      const t = (age / lasts) % 1;
      const fade = 1 - Math.max(0, age / lasts - rounds + 0.35) / 0.35;
      rings.forEach((ring, i) => {
        const u = clamp(t * 1.25 - i * 0.22, 0, 1);
        ring.set({ x: spot.x, y: spot.y + h * u * (2 - u), z: spot.z, r: wide * (1.05 - 0.35 * u), width: 0.13 - 0.05 * i, level: true, hex: i ? GLOW : GOLD, bright: 1.7, add: 0.5, alpha: u > 0 && u < 1 ? fade : 0 });
      });
      const top = h * Math.min(1, t * 1.5);
      veil.set({ ax: spot.x, ay: spot.y, az: spot.z, bx: spot.x, by: spot.y + top + 0.1, bz: spot.z, style: 'light', width: wide * 0.95, widthEnd: wide * 0.6, hex: GOLD, core: PALE, white: 0.7, alpha: 0.34 * k * fade, add: 1 });
      fx.light.glow(spot.x, spot.y + 1.2, spot.z, GOLD, 26 * k * fade, 7);
    },
    end() {
      rings.forEach((r) => r.end());
      veil.end();
    },
  });
  fx.particles.burst({ n: 10 + 26 * k, imp: 3, x, y: y + 0.1, z, disc: wide, cell: ['spark', 'dab'], size: [0.05, 0.12], end: 0.4, up: [1.6, 4.2], drag: 1.3, life: [0.5, 1.2], delay: [0, 0.3], hex: GLOW, to: GOLD, bright: 2, add: 0.5 });
  shed(fx, x, y + h * 0.6, z, 'life', 4 + 9 * k, { speed: [1, 2.6], up: [1, 2.6], size: [0.3, 0.3 + 0.3 * k], delay: [0.05, 0.3] });
  fx.ring.pulse({ x, z, r: [0.3, strong ? 2.2 : 1 + 0.8 * k], width: [0.22, 0.04], life: 0.6, hex: PALE, to: GOLD, bright: 1.6, add: 0.5, style: 'shock', erode: 0.4 });
  lightPool(fx, x, z, 1.2 + k, GOLD, 0.7, 0.5);
  marigolds(fx, x, z, 0.7 + 0.7 * k, 3 + 2 * k);
}

/** Small flowers and straw that stand where life was given. */
function marigolds(fx, x, z, r, life) {
  fx.decal.look({ x, z, r, mask: 'petals', hex: '#FFE2A0', to: '#E8B04A', bright: 1.3, grow: 0.4, life, fade: 1.2 });
  const n = fx.budget.count(6, 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TURN + fx.rng.next();
    const d = r * fx.rng.range(0.55, 1);
    const px = x + Math.sin(a) * d;
    const pz = z + Math.cos(a) * d;
    fx.particles.put({ x: px, y: fx.ground(px, pz) - 0.05, z: pz, align: 'up', pivot: 1, turn: fx.rng.range(-0.3, 0.3), cell: 'reed', size: fx.rng.range(0.35, 0.65), life: life * fx.rng.range(0.7, 1), delay: 0.1 + 0.3 * fx.rng.next(), appear: 0.06, hex: GLOW, to: '#C9A968', bright: 1.3, imp: 2 });
  }
}

const HERS = new Set(['pinions', 'reedbed', 'stillpoint', 'moult', 'crossing']);

const heal = {
  impact(fx, e) {
    if (!HERS.has(e.spell)) return;
    // The reedbed gives in small sips; Stillpoint and Moult bring their own splendour.
    if (e.spell === 'reedbed') {
      fx.particles.burst({ n: 6, imp: 2, x: e.x, y: e.y - 0.6, z: e.z, spread: 0.4, cell: 'spark', size: [0.05, 0.1], up: [1, 2.4], drag: 1, life: [0.4, 0.8], hex: GLOW, to: GOLD, bright: 2, add: 0.5 });
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.3, 0.9], width: [0.1, 0.03], life: 0.45, hex: GOLD, bright: 1.5, add: 0.4 });
      return;
    }
    if (e.spell === 'pinions' || e.spell === 'crossing') bloom(fx, e.victim, 0.4, e.strong);
  },
};

// ---- Pinions -----------------------------------------------------------------------------------

/** The nearest body a feather is about to reach, if any: it decides the face of the feather. */
function ahead(fx, p, here) {
  let best = null;
  let near = 3;
  for (const a of fx.s.actors) {
    if (!a.alive || a.down || a.id === p.owner) continue;
    const dx = a.x - here.x;
    const dz = a.z - here.z;
    const along = dx * here.dx + dz * here.dz;
    if (along < -0.4 || along > near || Math.abs(dx * here.dz - dz * here.dx) > a.r + 0.5) continue;
    near = along;
    best = a;
  }
  return best;
}

const pinions = {
  tell(fx, e) {
    remember(e);
    showCoin(fx, e.actor);
    openWings(fx, e.actor, e.side ?? 'life', Math.max(0.1, e.releaseAt - fx.now) + 0.12, 1.3);
  },

  travel(fx, e, view) {
    let face = shown.get(view.cast) ?? 'life';
    const strong = face;
    const size = 1.05;
    let feather = -1;
    let trail = null;
    let glow = -1;
    const dress = (here) => {
      const look = FACE[face];
      const k = face === strong ? 1.15 : 1;
      fx.particles.kill(feather);
      fx.cards.kill(glow);
      trail?.release();
      feather = fx.particles.put({ x: here.x, y: here.y, z: here.z, align: 'velocity', cell: look.cell, hex: look.hex, bright: look.bright * 1.1, size: size * k, life: 5, erode: 0, imp: 4 });
      glow = face === 'life'
        ? fx.cards.put({ x: here.x, y: here.y, z: here.z, cell: 'glow', size: 0.9 * k, life: 5, hex: GOLD, bright: 1, add: 1, erode: 0, imp: 3 })
        : fx.cards.put({ x: here.x, y: here.y, z: here.z, cell: 'glow', size: 1 * k, life: 5, hex: INK, bright: 1, add: 0, erode: 0, imp: 3 });
      trail = fx.ribbon.take({ style: 'streak', hex: look.line, to: look.tail, width: 0.032 * k, life: 0.12, bright: face === 'life' ? 1.5 : 0.9, gap: 0.3, erode: 0.8 });
    };
    dress(view);
    return {
      update(p, dt, here) {
        const body = ahead(fx, p, here);
        const next = body ? faceOf(body.side) : face;
        if (next !== face) {
          face = next;
          dress(here);
          fx.cards.put({ x: here.x, y: here.y, z: here.z, cell: 'spark', size: 0.7, end: 0.3, life: 0.1, hex: GOLD, bright: 2, add: 0.6, imp: 3 });
        }
        // Tilted up a little, or a feather that flies away from the camera would only show its end.
        fx.particles.move(feather, here.x, here.y, here.z, here.dx, 0.6, here.dz);
        fx.cards.move(glow, here.x, here.y, here.z);
        trail?.push(here.x - here.dx * 0.3, here.y, here.z - here.dz * 0.3);
      },
      event(end) {
        if (end.type === 'projectile.end' && end.why !== 'hit') plant(fx, end.x, end.y, end.z, face);
      },
      end() {
        fx.particles.kill(feather);
        fx.cards.kill(glow);
        trail?.release();
      },
    };
  },

  impact(fx, e) {
    if (e.type !== 'hit') return;
    const strong = shown.get(e.cast) === 'death';
    blight(fx, e.x, e.y, e.z, strong ? 1.1 : 0.8, strong);
    shed(fx, e.x, e.y, e.z, 'death', strong ? 6 : 3, { dir: [e.dirX ?? 0, 0.3, e.dirZ ?? 0], cone: 0.5 });
  },
};

// ---- Reedbed -----------------------------------------------------------------------------------

const REED = {
  rest: { hex: '#E4D2A6', bright: 1 },
  life: { hex: '#FFF3CC', bright: 1.6 },
  death: { hex: '#5E564E', bright: 0.75 },
};

const reedbed = {
  travel(fx, e, zone) {
    const { x, z, r } = zone.shape;
    const strong = shown.get(zone.cast) ?? null;
    const reach = { life: strong === 'life' ? 1.5 : 1.1, death: strong === 'death' ? 1.5 : 1.1 };
    const n = fx.low ? 34 : 80;
    const camera = fx.render.camera.position;
    const reeds = Array.from({ length: n }, (_, i) => {
      // A spiral of equal gaps, so the bed has no holes and keeps its outline.
      const far = Math.sqrt((i + 0.5) / n) * (r - 0.12);
      const a = i * 2.39996 + fx.rng.range(-0.25, 0.25);
      const px = x + Math.sin(a) * far;
      const pz = z + Math.cos(a) * far;
      return { x: px, z: pz, y: fx.ground(px, pz) - 0.05, far, tall: fx.rng.range(1, 1.75), phase: fx.rng.next() * TURN, fall: fx.rng.next() * TURN, tone: null, id: -1, lean: 0, lx: 0, lz: 0 };
    }).sort((a, b) => Math.hypot(b.x - camera.x, b.z - camera.z) - Math.hypot(a.x - camera.x, a.z - camera.z));
    const dress = (reed, tone) => {
      reed.tone = tone;
      fx.particles.kill(reed.id);
      reed.id = fx.particles.put({ x: reed.x, y: reed.y, z: reed.z, align: 'velocity', pivot: 1, cell: 'reed', size: 0.01, life: 60, erode: 0, imp: 4, ...REED[tone] });
    };
    const o = { shape: zone.shape, t0: zone.t0, until: zone.until, fade: 0.5, style: 'strokes', hex: '#F2E0B4', to: '#9A8050', fill: 0.5, edge: 0.5, grow: 0.35, alpha: 0.9 };
    const decal = fx.decal.hold('zone', o);
    const line = fx.ring.hold({ x, z, r: r - 0.05, width: 0.09, hex: PALE, to: GOLD, bright: 1.3, alpha: 0.9 });
    const near = [];
    const threads = new Map();
    const motes = pulse(strong === 'life' ? 0.07 : 0.13, (body) => {
      const a = fx.rng.next() * TURN;
      const px = body.x + Math.sin(a) * 1.1;
      const pz = body.z + Math.cos(a) * 1.1;
      fx.particles.put({ x: px, y: fx.ground(px, pz) + 1.2, z: pz, pull: [body.x, body.y + body.h * 0.55, body.z], bow: [0.2, 0.7], cell: 'dab', size: 0.11, end: 0.5, life: 0.7, hex: GLOW, to: GOLD, bright: 2.2, add: 0.5, erode: 0, imp: 3 });
    });
    const drain = pulse(0.09, (body) => {
      const a = fx.rng.next() * TURN;
      const px = body.x + Math.sin(a) * 1.2;
      const pz = body.z + Math.cos(a) * 1.2;
      fx.particles.put({ x: body.x, y: body.y + body.h * 0.6, z: body.z, pull: [px, fx.ground(px, pz), pz], bow: [0.1, 0.5], cell: ['flake', 'dab'], size: 0.13, end: 0.5, life: 0.8, hex: INK, to: ASH, erode: 0, imp: 3 });
    });

    /** Dark threads that wind from a body into the roots. */
    const bind = (body) => {
      let strips = threads.get(body.id);
      if (!strips) {
        strips = Array.from({ length: fx.low ? 2 : strong === 'death' ? 5 : 3 }, (_, i) => ({
          a: i * 2.1 + fx.rng.next(), strip: fx.ribbon.take({ style: 'streak', hex: INK, to: '#4A423C', width: 0.04, erode: 0.3 }),
        }));
        threads.set(body.id, strips);
      }
      for (const { a, strip } of strips) {
        for (let i = 0; i < 9; i++) {
          const t = i / 8;
          const turn = a + t * 2.6 + fx.now * 0.9;
          const d = 0.3 + body.r + t * t * 0.9;
          const px = body.x + Math.sin(turn) * d;
          const pz = body.z + Math.cos(turn) * d;
          strip?.set(i, px, lerp(body.y + body.h * 0.55, fx.ground(px, pz) + 0.04, 1 - (1 - t) ** 2), pz, 0.045 * (1 - 0.6 * t));
        }
      }
    };

    return {
      update(now, dt) {
        const age = fx.now - now.t0;
        const left = now.until - fx.now;
        if (o.until !== now.until) {
          o.until = now.until;
          decal.set(o);
        }
        near.length = 0;
        for (const a of fx.s.actors) {
          if (a.alive && !a.down && Math.hypot(a.x - x, a.z - z) < r + a.r) near.push(a);
        }
        for (const [id, strips] of threads) {
          if (near.some((a) => a.id === id)) continue;
          strips.forEach((s) => s.strip?.release(0.2));
          threads.delete(id);
        }
        for (const body of near) {
          if (left < 0.5 || age < 0.3) continue;
          if (body.side === now.side) motes(dt, body);
          else {
            drain(dt, body);
            bind(body);
          }
        }
        const dying = clamp(1 - left / 0.5, 0, 1);
        for (const reed of reeds) {
          let tone = 'rest';
          let push = 0;
          for (const body of near) {
            const friend = body.side === now.side;
            const d = Math.hypot(reed.x - body.x, reed.z - body.z);
            if (d > reach[friend ? 'life' : 'death'] + body.r) continue;
            tone = friend ? 'life' : 'death';
            push = friend ? 0.18 : 0.75;
            reed.lx = (reed.x - body.x) / (d || 1);
            reed.lz = (reed.z - body.z) / (d || 1);
          }
          if (dying > 0.2) tone = 'death';
          if (tone !== reed.tone) dress(reed, tone);
          reed.lean += (push - reed.lean) * Math.min(1, dt * 5);
          const grown = clamp((age - (reed.far / r) * 0.28) / 0.2, 0, 1);
          const sway = Math.sin(fx.now * 1.7 + reed.phase + reed.x * 0.6) * 0.1;
          const bow = dying * dying * 2.2;
          fx.particles.resize(reed.id, Math.max(0.01, reed.tall * grown * (2 - grown) * (tone === 'life' ? 1.12 : 1)));
          fx.particles.move(reed.id, reed.x, reed.y, reed.z, reed.lx * reed.lean + sway + Math.sin(reed.fall) * bow, 1, reed.lz * reed.lean + sway * 0.6 + Math.cos(reed.fall) * bow);
        }
        fx.light.glow(x, now.y + 1.2, z, GOLD, 9, 6);
      },
      end() {
        decal.end();
        line.end();
        for (const strips of threads.values()) strips.forEach((s) => s.strip?.release(0.2));
        for (const reed of reeds) fx.particles.kill(reed.id);
        fx.particles.burst({ n: 60, imp: 2, x, y: fx.ground(x, z) + 0.4, z, disc: r, cell: ['needle', 'flake'], size: [0.08, 0.22], up: [0.2, 1.4], speed: 0.6, gravity: 1.8, drag: 1.5, life: [0.6, 1.3], hex: '#D9C48E', to: SOOT, spin: [-3, 3] });
        fx.decal.look({ x, z, r, style: 'strokes', hex: '#D9C48E', to: '#8A7248', fill: 0.4, edge: 0.6, alpha: 0.7, life: 4, fade: 2 });
      },
    };
  },
};

const reedCast = {
  tell(fx, e) {
    remember(e);
    showCoin(fx, e.actor);
    const { r } = fx.data.spells.reedbed.args;
    fx.ring.pulse({ x: e.tx, z: e.tz, r: [0.2, r], width: [0.3, 0.06], life: Math.max(0.15, e.releaseAt - fx.now), hex: PALE, to: GOLD, bright: 1.3, style: 'shock' });
  },
  impact(fx, e) {
    if (e.type === 'hit') blight(fx, e.x, e.y - 0.3, e.z, 0.6, shown.get(e.cast) === 'death');
  },
  tick(fx, e) {
    fx.particles.burst({ n: 4, imp: 2, x: e.x, y: e.y, z: e.z, spread: 0.3, cell: ['leaf', 'flake'], size: [0.1, 0.2], gravity: 1.8, drag: 1.4, speed: 0.8, life: [0.6, 1], hex: '#8A7A66', to: INK, spin: [-3, 3] });
  },
};

// ---- Stillpoint --------------------------------------------------------------------------------

/** Who she waits for: the one she points at, or the nearest to where she points. */
function awaited(fx, act) {
  const named = act.targetId ? fx.actor(act.targetId) : null;
  if (named) return named;
  let best = null;
  let near = 1.6;
  for (const a of fx.s.actors) {
    const d = Math.hypot(a.x - act.x, a.z - act.z);
    if (!a.alive || a.down || d > near) continue;
    near = d;
    best = a;
  }
  return best;
}

/** A stroke of the brush through a body: ink with a white-gold edge. */
function slash(fx, x, y, z, tall, lasts) {
  const lean = 0.28;
  for (const [hex, half_, bright] of [[PALE, 0.19, 1.05], [INK, 0.13, 1]]) {
    const strip = fx.ribbon.take({ style: 'streak', hex, to: hex, bright, erode: 0.15 });
    if (!strip) return;
    const m = fx.render.camera.matrixWorld.elements;
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      const v = t - 0.5;
      const bow = (Math.cos(v * 2.6) - 0.6) * 0.35 - v * lean;
      strip.set(i, x + m[0] * bow, y - v * tall, z + m[2] * bow, half_ * Math.sin(Math.PI * t) ** 0.7);
    }
    // Ink that fades early would let the light edge under it shine through.
    fx.handles.after(lasts * 0.6, () => strip.release(lasts * 0.4));
  }
}

const stillpoint = {
  tell(fx, e) {
    remember(e);
    const face = e.side ?? 'life';
    const { maxWait } = fx.data.spells.stillpoint.args;
    showCoin(fx, e.actor);
    const hair = fx.beam.take({ ax: e.x, ay: e.y + 1, az: e.z, bx: e.x, by: e.y + 1, bz: e.z, style: 'hair', width: 0.012, hex: GOLD, alpha: 0 });
    const closing = fx.ring.hold({ x: e.tx, z: e.tz, r: 2, width: 0.05, hex: PALE, alpha: 0 });
    const floor = fx.ring.hold({ x: e.x, z: e.z, r: 1.3, width: 0.04, hex: PALE, alpha: 0 });
    // Ash and dust hang still around her while she waits.
    fx.particles.burst({ n: 26, imp: 2, x: e.x, y: e.y + 1.4, z: e.z, spread: 1.5, cell: ['dab', 'flake'], size: [0.03, 0.07], life: [0.8, maxWait + 0.2], hex: PALE, to: GOLD, bright: 1.6, appear: 0.2, erode: 0.4 });
    fx.handles.add({
      name: 'stillpoint', owner: e.actor, until: fx.now + maxWait + 0.5,
      update(dt, age) {
        const act = fx.actor(e.actor)?.act;
        if (age > 0.05 && act?.spell !== 'stillpoint') {
          this.done = true;
          return;
        }
        if (!act || !fx.socket(e.actor, 'Beak_Tip', at)) return;
        showCoin(fx, e.actor);
        const k = clamp(age / maxWait, 0, 1);
        const body = awaited(fx, act);
        const friend = body && body.side === 'party';
        const hex = friend ? GOLD : '#F4ECDC';
        fx.feet(e.actor, spot);
        floor.set({ x: spot.x, z: spot.z, r: lerp(1.9, 0.7, k), width: 0.05, hex: face === 'life' ? GOLD : '#CFC4B2', bright: 1.3, alpha: 0.8 });
        const x = body?.x ?? act.x;
        const z = body?.z ?? act.z;
        const y = (body?.y ?? fx.ground(x, z)) + (body?.h ?? 1.6) * 0.6;
        if (body?.id === e.actor) hair.set({ ax: at.x, ay: at.y, az: at.z, bx: at.x, by: at.y, bz: at.z, alpha: 0 });
        else hair.set({ ax: at.x, ay: at.y, az: at.z, bx: x, by: y, bz: z, style: 'hair', width: 0.012 + 0.02 * k, hex: GOLD, core: GLOW, white: 1.5, alpha: 0.5 + 0.5 * k, add: 0.4 });
        closing.set({ x, z, r: lerp(2, (body?.r ?? 0.4) + 0.2, k), width: 0.05 + 0.07 * k, hex, to: hex, bright: 1.4, alpha: 0.5 + 0.5 * k, dash: 0.5 - 0.1 * k, gap: 0.25 * (1 - k), spin: 0.1 });
      },
      end() {
        hair.end();
        closing.end();
        floor.end();
      },
    });
  },

  /** The stroke: the beam of the rules stands for 0.15 s, and the blow lands in the same frame. */
  travel(fx, e, view) {
    const body = fx.actor(view.targetId);
    const friend = body?.side === 'party';
    const side = friend ? 'life' : 'death';
    const strong = shown.get(view.cast) === side;
    const from = fx.socket(view.owner, 'Beak_Tip', at) ?? { x: view.ax, y: view.ay, z: view.az };
    const line = { ax: from.x, ay: from.y, az: from.z, bx: view.bx, by: view.by, bz: view.bz };
    const wide = strong ? 0.13 : 0.08;
    if (view.targetId !== view.owner) {
      fx.beam.take({ ...line, style: 'light', width: wide * 2.6, hex: GOLD, core: PALE, alpha: 0.5, add: 1, life: 0.16 });
      fx.beam.take({ ...line, style: 'light', width: wide, hex: friend ? GOLD : PALE, core: friend ? GLOW : INK, white: friend ? 1.8 : 1, bright: 1.6, life: 0.26 });
    }
    if (!body) return null;
    const k = clamp(view.ramp, 0, 1);
    const { bx: x, by: y, bz: z } = view;
    if (friend) {
      raiseWings(fx, body.id, 'life', (strong ? 1.5 : 1.15) + 0.5 * k, 0.75 + 0.35 * k);
      bloom(fx, body.id, 0.5 + 0.5 * k, strong);
      fx.cards.put({ x, y, z, cell: 'glow', size: 3.4, end: 1.3, life: 0.35, hex: GOLD, bright: 1.5, add: 1, erode: 0, imp: 3 });
    } else {
      const tall = (2.3 + 1.3 * k) * (strong ? 1.2 : 1);
      slash(fx, x, y, z, tall, 0.4 + 0.15 * k);
      blight(fx, x, y, z, 1.2 + 0.6 * k, strong);
      shed(fx, x, y, z, 'death', 14 + 14 * k, { speed: [2.5, 6.5], size: [0.35, 0.65] });
      fx.cards.put({ x, y, z, cell: 'glow', size: 2.2, end: 0.5, life: 0.12, hex: PALE, bright: 1.8, add: 1, erode: 0, imp: 3 });
      if (strong) fx.ring.pulse({ x, z, r: 0.01, width: 4, style: 'pool', hex: INK, to: SOOT, alpha: 0.7, life: 0.9, erode: 0.5 });
      fx.decal.look({ x, z, r: 1.2 + 0.5 * k, mask: 'petals', hex: '#4A423C', to: INK, life: 3.5 });
    }
    if (fx.feet(view.owner, spot)) shed(fx, spot.x, spot.y + 1.8, spot.z, side, 1, { speed: 0.2, up: 0.2, gravity: 0.7, life: 2 });
    return null;
  },
};

// ---- Moult -------------------------------------------------------------------------------------

/** The friend at the place a spell arrived. */
function friendAt(fx, x, z) {
  let best = null;
  let near = 1.5;
  for (const a of fx.s.actors) {
    const d = Math.hypot(a.x - x, a.z - z);
    if (a.side !== 'party' || d >= near) continue;
    near = d;
    best = a;
  }
  return best;
}

// What falls off a friend is still warm; it only darkens where it strikes an enemy.
const COAT = { cell: 'quill', hex: '#F4E2A8', bright: 1.1 };

const moult = {
  tell(fx, e) {
    remember(e);
    showCoin(fx, e.actor);
    openWings(fx, e.actor, e.side ?? 'life', Math.max(0.1, e.releaseAt - fx.now) + 0.3, 1.45);
  },

  impact(fx, e) {
    if (e.type === 'hit') {
      const strong = shown.get(e.cast) === 'death';
      blight(fx, e.x, e.y, e.z, strong ? 1.3 : 1, strong);
      shed(fx, e.x, e.y, e.z, 'death', strong ? 16 : 10, { speed: [2, 5] });
      return;
    }
    if (e.type !== 'spell.arrive') return;
    const friend = friendAt(fx, e.x, e.z);
    if (!friend) return;
    const h = Math.min(friend.h, 2.6);
    const y = fx.ground(e.x, e.z);
    // The old coat: straw gold feathers that lie on the whole body, then burst away.
    const n = fx.budget.count(34, 3);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996;
      const up = (i + 0.5) / n;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      const px = e.x + dx * (friend.r + 0.12);
      const pz = e.z + dz * (friend.r + 0.12);
      const look = { ...COAT, size: fx.rng.range(0.4, 0.62), imp: 4, y: y + h * (0.15 + 0.8 * up) };
      const start = 0.16 * up;
      fx.particles.put({ ...look, x: px, z: pz, align: 'velocity', v: [dx * 0.01, -0.02, dz * 0.01], life: 0.1 + start, erode: 0 });
      fx.particles.put({ ...look, x: px, z: pz, v: [dx * fx.rng.range(3, 6), fx.rng.range(0.5, 2.6), dz * fx.rng.range(3, 6)], delay: 0.1 + start, drag: 3, gravity: 2, spin: fx.rng.range(-5, 5), life: fx.rng.range(0.8, 1.6), to: '#B88A4A', floor: y + 0.06 });
    }
    fx.cards.burst({ n: 5, imp: 2, x: e.x, y: y + h * 0.5, z: e.z, spread: 0.3, cell: ['puff', 'billow'], size: [0.8, 1.2], end: 1.7, life: [0.35, 0.6], speed: 1.2, hex: '#C9A868', to: '#A08A6A', delay: 0.12 });
    const strong = shown.get(e.cast) === 'life';
    fx.handles.after(0.2, () => {
      bloom(fx, friend.id, 1, strong);
      raiseWings(fx, friend.id, 'life', strong ? 1.35 : 1.1, 0.8);
    });
  },

  /** The shed feathers on their way: a flock that turns around its middle. */
  travel(fx, e, view) {
    const strong = shown.get(view.cast) === 'death';
    const flock = Array.from({ length: strong ? 11 : 8 }, (_, i) => ({
      a: i * 2.39996, r: fx.rng.range(0.2, 0.65), lag: fx.rng.range(0, 0.9), from: { x: view.x, y: view.y, z: view.z },
      id: fx.particles.put({ x: view.x, y: view.y, z: view.z, align: 'velocity', ...COAT, size: fx.rng.range(0.5, 0.75), life: 6, erode: 0, imp: 4 }),
    }));
    const trails = [0, 1, 2].map(() => fx.ribbon.take({ style: 'smoke', hex: '#F2DCA0', to: DUSK, width: 0.05, life: 0.2, gap: 0.2, erode: 0.9 }));
    let age = 0;
    return {
      update(p, dt, here) {
        age += dt;
        flock.forEach((f, i) => {
          const turn = f.a + age * 11;
          const wide = f.r * Math.min(1, age * 7 + 0.3);
          const x = here.x - here.dx * f.lag + here.dz * Math.cos(turn) * wide;
          const y = here.y + Math.sin(turn) * wide;
          const z = here.z - here.dz * f.lag - here.dx * Math.cos(turn) * wide;
          fx.particles.move(f.id, x, y, z, here.dx + here.dz * -Math.sin(turn) * 0.5, Math.cos(turn) * 0.5, here.dz + here.dx * Math.sin(turn) * 0.5);
          trails[i]?.push(x, y, z);
        });
      },
      end() {
        flock.forEach((f) => fx.particles.kill(f.id));
        trails.forEach((t) => t?.release());
      },
    };
  },
};

// ---- Crossing ----------------------------------------------------------------------------------

const crossing = {
  tell(fx, e) {
    remember(e);
    showCoin(fx, e.actor);
  },

  travel(fx, e) {
    const face = shown.get(e.cast) ?? fx.actor(e.actor)?.coin ?? 'life';
    const look = FACE[face];
    const lasts = e.dur + 0.3;
    const size = 1.75;
    const wings = [-1, 1].map((side) => ({
      side, wing: makeWing(fx, side, face, { n: 11, size, life: lasts }),
      line: fx.ribbon.take({ style: 'streak', hex: face === 'life' ? GLOW : '#E8DCC8', to: face === 'life' ? GOLD : INK, width: 0.05, life: 0.45, bright: 1.6, dim: 1.2, gap: 0.25, erode: 0.7 }),
    }));
    const n = e.path.length - 3;
    const yaw = Math.atan2(e.path[n] - e.path[0], e.path[n + 2] - e.path[2]);
    const drop = pulse(0.035, (x, y, z) => {
      const side = (fx.rng.next() - 0.5) * 2.6;
      fx.particles.put({ x: x - Math.cos(yaw) * side, y: y + fx.rng.range(-0.2, 0.3), z: z + Math.sin(yaw) * side, v: [Math.sin(yaw) * 2, 0.2, Math.cos(yaw) * 2], drag: 2.5, gravity: 0.9, cell: look.cell, hex: look.hex, bright: look.bright, size: fx.rng.range(0.3, 0.5), life: fx.rng.range(1, 2), spin: fx.rng.range(-2, 2), floor: fx.ground(x, z) + 0.06, imp: 3 });
    });
    return {
      until: fx.now + lasts,
      update(dt, age) {
        const a = fx.actor(e.actor);
        if (!a || !fx.feet(e.actor, at)) return;
        const y = at.y + a.h * 0.62;
        const open = (1 - (1 - Math.min(1, age / 0.1)) ** 3) * clamp((lasts - age) / 0.25, 0, 1);
        const beat = Math.sin(clamp(age / e.dur, 0, 1) * TURN) * 0.5;
        for (const { side, wing, line } of wings) {
          const out = a.r * 0.5 * side;
          const x = at.x - Math.cos(yaw) * out;
          const z = at.z + Math.sin(yaw) * out;
          wing.set(x, y, z, yaw, open, -0.85, 0.35 + beat);
          if (age < e.dur) {
            wing.tip(x, y, z, yaw, open, 0.35 + beat, spot);
            line?.push(spot.x, spot.y, spot.z);
          }
        }
        if (age < e.dur) drop(dt, at.x, y - 0.3, at.z);
        fx.light.glow(at.x, y, at.z, GOLD, face === 'life' ? 26 : 10, 8);
      },
      end: () => wings.forEach(({ wing, line }) => {
        wing.end();
        line?.release();
      }),
    };
  },

  impact(fx, e) {
    if (e.type === 'hit') {
      const strong = shown.get(e.cast) === 'death';
      blight(fx, e.x, e.y, e.z, 1, strong);
      shed(fx, e.x, e.y + 0.6, e.z, 'death', strong ? 12 : 8);
      if (strong) fx.ring.pulse({ x: e.x, z: e.z, r: 0.01, width: 2.6, style: 'pool', hex: INK, to: SOOT, alpha: 0.7, life: 2, erode: 0.6 });
      return;
    }
    if (e.part !== 'land') return;
    const face = shown.get(e.cast) ?? 'life';
    const y = fx.ground(e.x, e.z);
    fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 2], width: [0.4, 0.06], life: 0.5, style: 'shock', hex: face === 'life' ? PALE : '#CFC4B2', to: face === 'life' ? GOLD : INK, bright: 1.2, erode: 0.7 });
    fx.cards.burst({ n: 5, imp: 1, x: e.x, y: y + 0.2, z: e.z, cell: 'dust', align: 'up', turn: 0, size: [0.7, 1.1], end: 1.6, radial: [1.5, 2.6], drag: 3, life: [0.4, 0.7], hex: '#C9B896', to: '#8A7A66' });
    shed(fx, e.x, y + 1.2, e.z, face, 8);
  },
};

// ---- The fallen get up -------------------------------------------------------------------------

const revive = {
  /** The one moment of hers that may fill the screen: a pillar of lantern light, wings, and white feathers. */
  impact(fx, e) {
    const body = fx.actor(e.actor);
    if (!body || !fx.feet(e.actor, at)) return;
    const { x, z } = at;
    const y = fx.ground(x, z);
    const lasts = 1.5;
    const pillars = [[1.5, 0.28, GOLD], [0.5, 0.32, PALE]].map(([width, alpha, hex]) => ({
      width, alpha, hex, beam: fx.beam.take({ ax: x, ay: y, az: z, bx: x, by: y + 0.1, bz: z, style: 'light', width, hex, alpha: 0, add: 1 }),
    }));
    fx.handles.add({
      name: 'revive', until: fx.now + lasts,
      update(dt, age) {
        const up = 1 - (1 - Math.min(1, age / 0.25)) ** 3;
        const fade = clamp((lasts - age) / 0.9, 0, 1);
        for (const p of pillars) {
          p.beam.set({ ax: x, ay: y - 0.2, az: z, bx: x, by: y + 6.5 * up, bz: z, style: 'light', width: p.width * (0.5 + 0.5 * fade), widthEnd: p.width * 0.45 * fade, hex: p.hex, core: GLOW, white: 0.9, alpha: p.alpha * fade, add: 1 });
        }
        fx.light.glow(x, y + 2, z, GOLD, 60 * fade, 14);
      },
      end: () => pillars.forEach((p) => p.beam.end()),
    });
    for (let i = 0; i < 3; i++) {
      fx.ring.pulse({ x, z, r: [0.4, 2.2 + i * 1.4], width: [0.35, 0.05], life: 0.9, delay: i * 0.16, style: 'shock', hex: GLOW, to: GOLD, bright: 1.7, add: 0.5, erode: 0.3 });
    }
    lightPool(fx, x, z, 4.5, GOLD, 1.4, 0.9);
    fx.cards.put({ x, y: y + 1.2, z, cell: 'glow', size: 7, end: 1.3, life: 0.6, hex: GOLD, bright: 1.6, add: 1, erode: 0, imp: 4 });
    shed(fx, x, y + 0.6, z, 'life', 46, { imp: 4, speed: [2, 5.5], up: [2.5, 7], size: [0.35, 0.75], life: [1.4, 2.8], gravity: 2.2, drag: 1.6, delay: [0, 0.25] });
    fx.particles.burst({ n: 90, imp: 3, x, y, z, disc: 1.4, cell: ['spark', 'dab'], size: [0.05, 0.14], up: [2, 7], drag: 0.9, life: [0.7, 1.8], delay: [0, 0.7], hex: GLOW, to: GOLD, bright: 2.2, add: 0.6 });
    raiseWings(fx, e.actor, 'life', 2.1, 1.5);
    bloomed.delete(e.actor);
    bloom(fx, e.actor, 1, true);
    marigolds(fx, x, z, 2.2, 8);
  },
};

/** What dies withered leaves its life behind: leaves fall, a gold mote rises and finds a friend. */
const mote = {
  impact(fx, e) {
    const from = { ...e.from };
    const mana = e.kind === 'mana';
    const hex = mana ? '#8FA2FF' : GOLD;
    const core = mana ? '#E6EAFF' : GLOW;
    if (e.kind === 'wither') {
      fx.particles.burst({ n: 18, imp: 3, x: from.x, y: from.y, z: from.z, spread: 0.5, cell: ['leaf', 'feather'], size: [0.16, 0.34], speed: [0.6, 2], up: [0.4, 1.8], gravity: 1.5, drag: 1.8, life: [0.9, 1.8], hex: '#B8A894', to: SOOT, spin: [-3, 3], floor: fx.ground(from.x, from.z) + 0.05 });
    }
    const head = fx.particles.put({ ...from, cell: 'dab', size: 0.3, life: 5, hex: core, bright: 2.4, erode: 0, imp: 4 });
    const halo = fx.cards.put({ ...from, cell: 'glow', size: 1.5, life: 5, hex, bright: 1.5, add: 1, erode: 0, imp: 4 });
    const tail = fx.ribbon.take({ style: 'streak', hex: core, to: hex, width: 0.09, life: 0.35, bright: 1.8, add: 0.4, gap: 0.12 });
    const goal = fx.feet(e.to, spot) ?? from;
    const flight = clamp(Math.hypot(goal.x - from.x, goal.z - from.z) / 12, 0.2, 1.5);
    fx.handles.add({
      name: 'mote', owner: e.to, until: fx.now + 0.25 + flight,
      update(dt, age) {
        if (!fx.socket(e.to, 'Cast_Chest', spot)) return;
        const t = clamp((age - 0.25) / flight, 0, 1);
        const k = t * t * (3 - 2 * t);
        const lift = Math.min(1, age / 0.25) * (1 - k) + Math.sin(Math.PI * k) * 0.8;
        const x = lerp(from.x, spot.x, k);
        const y = lerp(from.y, spot.y, k) + lift;
        const z = lerp(from.z, spot.z, k);
        fx.particles.move(head, x, y, z);
        fx.cards.move(halo, x, y, z);
        tail?.push(x, y, z);
      },
      end() {
        fx.particles.kill(head);
        fx.cards.kill(halo);
        tail?.release();
        if (!fx.socket(e.to, 'Cast_Chest', spot)) return;
        fx.ring.pulse({ x: spot.x, z: spot.z, r: [0.2, 0.9], width: [0.14, 0.03], life: 0.45, hex, bright: 1.6, add: 0.4 });
        fx.cards.put({ ...spot, cell: 'glow', size: 1.6, end: 0.6, life: 0.3, hex, bright: 1.5, add: 1, erode: 0, imp: 3 });
        fx.particles.burst({ n: 12, x: spot.x, y: spot.y, z: spot.z, cell: 'spark', size: [0.05, 0.1], speed: [0.8, 2.4], drag: 2, life: [0.3, 0.7], hex: core, to: hex, bright: 2, add: 0.5 });
      },
    });
  },
};

// ---- What her touch leaves on a body -----------------------------------------------------------

/** Withered: one black feather stands in the body for every stack; the ground greys, leaves fall. */
const wither = {
  travel(fx, e, view) {
    const most = fx.low ? 5 : 8;
    const feathers = [];
    const pool = { x: view.x, z: view.z, r: 0.01, width: 2.2, style: 'pool', hex: INK, to: SOOT, alpha: 0.7, lift: 0.05 };
    const shade = fx.ring.hold(pool);
    const ring = { x: view.x, z: view.z, r: view.r + 0.35, width: 0.05, hex: ASH, to: ASH, alpha: 0.9, dash: 0.3, gap: 0.16 };
    const line = fx.ring.hold(ring);
    const fall = pulse(0.2, (body) => fx.particles.put({
      x: at.x + fx.rng.range(-0.4, 0.4), y: at.y + body.h * fx.rng.range(0.5, 0.9), z: at.z + fx.rng.range(-0.4, 0.4), v: [0, -0.3, 0], gravity: 0.9, drag: 1.2,
      cell: fx.rng.next() < 0.4 ? 'leaf' : 'flake', size: fx.rng.range(0.08, 0.2), life: 1.2, hex: '#8A7A66', to: INK, spin: fx.rng.range(-3, 3), floor: at.y + 0.05, imp: 2,
    }));
    return {
      update(body, dt, status) {
        if (!fx.feet(body.id, at)) return;
        const want = Math.min(most, status.stacks);
        while (feathers.length > want) fx.particles.kill(feathers.pop().id);
        while (feathers.length < want) {
          const i = feathers.length;
          feathers.push({
            a: i * 2.39996 + 0.5, h: 0.5 + 0.35 * ((i * 0.618) % 1), born: fx.now,
            id: fx.particles.put({ x: at.x, y: at.y, z: at.z, align: 'velocity', pivot: 1, ...FACE.death, size: 0.62, life: 120, erode: 0, imp: 4 }),
          });
        }
        for (const f of feathers) {
          const a = f.a + body.yaw;
          const dx = Math.sin(a);
          const dz = Math.cos(a);
          const inside = body.r * 0.45;
          const quiver = Math.exp(-(fx.now - f.born) * 7) * Math.sin((fx.now - f.born) * 60) * 0.3;
          fx.particles.move(f.id, at.x + dx * inside, at.y + body.h * f.h, at.z + dz * inside, dx, 0.55 + quiver, dz);
        }
        shade.set(Object.assign(pool, { x: at.x, z: at.z, alpha: 0.45 + 0.05 * Math.min(8, status.stacks) }));
        line.set(Object.assign(ring, { x: at.x, z: at.z }));
        fall(dt, body);
      },
      end() {
        shade.end();
        line.end();
        for (const f of feathers) fx.particles.kill(f.id);
        shed(fx, pool.x, at.y + view.h * 0.6, pool.z, 'death', feathers.length, { speed: [0.3, 1], up: 0.2 });
      },
    };
  },
};

/** Mending: two white feathers circle the body, gold seeds rise, a soft light lies at the feet. */
const mend = {
  travel(fx, e, view) {
    const feathers = [0, 1].map((i) => ({ a: i * Math.PI, id: fx.particles.put({ x: view.x, y: view.y, z: view.z, align: 'velocity', ...FACE.life, size: 0.5, life: 120, erode: 0, appear: 0.002, imp: 4 }) }));
    const pool = { x: view.x, z: view.z, r: 0.01, width: 2.2, style: 'pool', hex: GOLD, to: GOLD, alpha: 0.4, add: 0.9, lift: 0.05 };
    const light = fx.ring.hold(pool);
    const ring = { x: view.x, z: view.z, r: view.r + 0.35, width: 0.05, hex: PALE, to: GOLD, bright: 1.4, alpha: 0.85 };
    const line = fx.ring.hold(ring);
    const rise = pulse(0.11, (body) => {
      const a = fx.rng.next() * TURN;
      fx.particles.put({ x: at.x + Math.sin(a) * (body.r + 0.2), y: at.y + fx.rng.range(0, 0.6), z: at.z + Math.cos(a) * (body.r + 0.2), v: [0, 1.3, 0], cell: 'dab', size: 0.08, end: 0.4, life: 1.1, hex: GLOW, to: GOLD, bright: 2.1, add: 0.4, appear: 0.15, imp: 2 });
    });
    return {
      update(body, dt) {
        if (!fx.feet(body.id, at)) return;
        const far = body.r + 0.45;
        for (const f of feathers) {
          const a = f.a + fx.now * 2.4;
          fx.particles.move(f.id, at.x + Math.sin(a) * far, at.y + body.h * (0.5 + 0.22 * Math.sin(fx.now * 1.3 + f.a)), at.z + Math.cos(a) * far, Math.cos(a), 0.35, -Math.sin(a));
        }
        light.set(Object.assign(pool, { x: at.x, z: at.z, alpha: 0.34 + 0.08 * Math.sin(fx.now * Math.PI) }));
        line.set(Object.assign(ring, { x: at.x, z: at.z }));
        rise(dt, body);
      },
      end() {
        light.end();
        line.end();
        for (const f of feathers) fx.particles.kill(f.id);
      },
    };
  },
};

// ---- The stab of the beak ----------------------------------------------------------------------

/** What `basic.js` draws where her beak strikes. */
export function peck(fx, e) {
  blight(fx, e.x, e.y, e.z, 0.5);
  shed(fx, e.x, e.y, e.z, 'death', 3, { size: [0.22, 0.36] });
}

export function register(vfx) {
  vfx.register('spell:pinions', pinions);
  vfx.register('spell:reedbed', reedCast);
  vfx.register('zone:reedbed', reedbed);
  vfx.register('spell:stillpoint', stillpoint);
  vfx.register('spell:moult', moult);
  vfx.register('spell:crossing', crossing);
  vfx.register('status:wither', wither);
  vfx.register('status:mend', mend);
  vfx.register('event:coin.turn', coinTurn);
  vfx.register('event:heal', heal);
  vfx.register('event:revive', revive);
  vfx.register('event:mote', mote);
}
