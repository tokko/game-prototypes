// Basic attacks (VISUAL 7.10) and the Hexer's bolt (9.3): small versions of an element's spell.
import { elements } from '../../data/elements.js';
import { palette } from '../../data/palette.js';
import { ICE, FLAME, VOLT, flamePop, iceShards, iceStar, lightning, sparkBall, muzzle } from './common.js';
import { peck } from './heron.js';

const STONE = elements.stone.palette;
const VOID = elements.void.palette;
const MANA = { hex: '#E6EAFF', to: '#8FA2FF' };
const CRIMSON = palette.ring.foe;
const at = { x: 0, y: 0, z: 0 };
const scratch = { x: 0, y: 0, z: 0 };

/** What flies, by element: `body` makes it and moves it every frame. Sizes in metres. */
const DART = {
  frost(fx, size) {
    const shard = fx.solids.hold({ shape: 'spike', hex: ICE.core, bright: 1.4 });
    const streak = fx.ribbon.take({ style: 'streak', hex: '#FFFFFF', to: ICE.body, width: size * 0.13, life: 0.09, bright: 1.5, gap: 0.3, erode: 0.4 });
    const dir = [0, 0, 1];
    return {
      move(here, age) {
        dir[0] = here.dx;
        dir[1] = here.dy;
        dir[2] = here.dz;
        shard?.set(here.x - dir[0] * size * 0.6, here.y - dir[1] * size * 0.6, here.z - dir[2] * size * 0.6, dir, [size * 1.1, size * 1.3, size * 1.1], age * 12);
        streak?.push(here.x, here.y, here.z);
      },
      end() {
        shard?.end();
        streak?.release();
      },
    };
  },
  fire(fx, size) {
    const tail = fx.ribbon.take({ style: 'flame', hex: FLAME.body, to: FLAME.deep, width: size * 0.5, life: 0.11, bright: 1.8, gap: 0.14 });
    const head = fx.particles.put({ x: 0, y: -50, z: 0, align: 'velocity', cell: 'dab', size: size * 0.9, thin: 0.7, life: 20, hex: FLAME.core, bright: 2.2, erode: 0, imp: 4 });
    return {
      move(here) {
        tail?.push(here.x, here.y, here.z);
        fx.particles.move(head, here.x, here.y, here.z, here.dx, here.dy, here.dz);
      },
      end() {
        tail?.release();
        fx.particles.kill(head);
      },
    };
  },
  storm(fx, size) {
    let next = 0;
    return {
      move(here, age) {
        if (fx.now < next) return;
        next = fx.now + 0.033;
        const back = Math.min(1.5 + size, 0.4 + age * 30);
        lightning(fx, here.x - here.dx * back, here.y - here.dy * back, here.z - here.dz * back, here.x, here.y, here.z, { width: 0.02 + size * 0.05, kinks: 6, forks: 1, jag: 0.12, life: 0.034, after: 0.12 });
      },
      end() {},
    };
  },
  stone(fx, size) {
    const rock = fx.solids.hold({ shape: 'rock', hex: STONE.accent, bright: 1.25 });
    const dir = [0, 1, 0];
    let shed = 0;
    return {
      move(here, age) {
        dir[0] = Math.sin(age * 11) * here.dx;
        dir[1] = Math.cos(age * 11);
        dir[2] = Math.sin(age * 11) * here.dz;
        rock?.set(here.x, here.y, here.z, dir, size * 0.95);
        if (age < shed) return;
        shed = age + 0.05;
        fx.particles.put({ x: here.x, y: here.y, z: here.z, cell: 'dust', size: size * 0.9, end: 1.6, life: 0.35, hex: '#E8DCC4', to: '#A89880', bright: 1.1, imp: 2 });
      },
      end: () => rock?.end(),
    };
  },
  void(fx, size) {
    const bead = fx.cards.put({ x: 0, y: -50, z: 0, cell: 'dab', size: size * 0.75, life: 20, hex: VOID.shadow, bright: 0.4, erode: 0, imp: 4 });
    const ring = fx.cards.put({ x: 0, y: -50, z: 0, cell: 'ring', size: size * 1.1, life: 20, hex: '#FFFFFF', bright: 1.6, erode: 0, imp: 4 });
    const thread = fx.ribbon.take({ style: 'streak', hex: VOID.shadow, to: VOID.body, width: size * 0.2, life: 0.16, bright: 1, dim: 1.5, gap: 0.2 });
    return {
      move(here) {
        fx.cards.move(bead, here.x, here.y, here.z);
        fx.cards.move(ring, here.x, here.y, here.z);
        thread?.push(here.x, here.y, here.z);
      },
      end() {
        fx.cards.kill(bead);
        fx.cards.kill(ring);
        thread?.release();
      },
    };
  },
};
DART.tide = DART.lifedeath = DART.frost;

/** How each element lands, scaled by the size of what flew. */
const LAND = {
  frost(fx, e, size) {
    iceStar(fx, e.x, e.y, e.z, size * 1.3, 2);
    iceShards(fx, e.x, e.y, e.z, 3, [0.08, 0.18], 4, [e.dirX ?? 0, 0.5, e.dirZ ?? 0], 0.5);
  },
  fire(fx, e, size) { flamePop(fx, e.x, e.y, e.z, size * 1.4, 2); },
  storm(fx, e, size) { sparkBall(fx, e.x, e.y, e.z, size * 0.9, 2); },
  stone(fx, e, size) {
    fx.solids.chunks({ shape: 'rock', n: 4, x: e.x, y: e.y, z: e.z, speed: [1.5, 4], up: [1, 3], size: [size * 0.2, size * 0.45], hex: [STONE.body, STONE.deep], life: [1, 2] });
    fx.cards.burst({ n: 3, imp: 2, x: e.x, y: e.y, z: e.z, cell: ['dust', 'puff'], size: [size * 1.2, size * 2], end: 1.7, life: [0.35, 0.6], speed: 1, hex: STONE.accent, to: '#8A7A66', bright: 0.95 });
  },
  void(fx, e, size) {
    fx.cards.put({ x: e.x, y: e.y, z: e.z, cell: 'dab', size: size * 2.6, end: 0.1, life: 0.2, hex: VOID.shadow, bright: 0.5, erode: 0, imp: 3 });
    fx.cards.put({ x: e.x, y: e.y, z: e.z, cell: 'ring', size: size * 3.4, end: 0.1, life: 0.2, hex: '#FFFFFF', to: VOID.body, bright: 1.8, erode: 0, imp: 3 });
    fx.particles.burst({ n: 8, x: e.x, y: e.y, z: e.z, spread: size * 2.4, pull: [e.x, e.y, e.z], cell: 'dab', size: 0.06, end: 0.3, life: [0.15, 0.3], hex: VOID.accent, to: VOID.body, bright: 1.4 });
  },
  lifedeath(fx, e, size) {
    fx.particles.burst({ n: 7, x: e.x, y: e.y, z: e.z, cell: ['feather', 'leaf'], size: [size * 0.5, size], life: [0.5, 1], speed: [0.8, 2.4], gravity: 1.6, drag: 1.5, hex: '#E8E0D4', to: '#B8B0A6', spin: [-3, 3] });
  },
  tide(fx, e, size) {
    fx.particles.burst({ n: 8, imp: 3, x: e.x, y: e.y, z: e.z, cell: 'drop', size: [size * 0.25, size * 0.5], life: [0.35, 0.6], speed: [2, 5], up: [1, 3], gravity: 14, align: 'velocity', hex: elements.tide.palette.core, bright: 1.2 });
  },
};

/** Something small of one element that flies: the wolf's claw shard, the Hexer's bolt. */
function dart(fx, view, size, crimson) {
  const body = (DART[view.element] ?? DART.frost)(fx, size);
  const light = elements[view.element]?.signal ?? '#ffffff';
  const glow = fx.cards.put({ x: view.x, y: view.y, z: view.z, cell: 'glow', size: size * 3.4, life: 20, hex: crimson ?? light, bright: view.element === 'stone' ? 0.35 : 1, add: 1, erode: 0, imp: 3 });
  const core = crimson ? fx.cards.put({ x: view.x, y: view.y, z: view.z, cell: 'dab', size: size * 0.6, life: 20, hex: '#FF6A72', bright: 2, erode: 0, imp: 4 }) : -1;
  const red = crimson ? fx.ribbon.take({ style: 'streak', hex: crimson, to: '#6A1420', width: size * 0.2, life: 0.2, bright: 1.6, gap: 0.3 }) : null;
  muzzle(fx, view.owner, crimson ?? light, 0.45, view.side === 'ashen' ? 'Focus' : 'Cast_R');
  let age = 0;
  return {
    update(p, dt, here) {
      age += dt;
      red?.push(here.x, here.y, here.z);
      body.move(here, age);
      fx.cards.move(glow, here.x, here.y, here.z);
      if (crimson) fx.cards.move(core, here.x, here.y, here.z);
    },
    end() {
      body.end();
      red?.release();
      fx.cards.kill(glow);
      if (crimson) fx.cards.kill(core);
    },
  };
}

/** The mana a hit gives back: a thread from the wound to the attacker's chest in 0.25 s. */
export function manaThread(fx, x, y, z, to) {
  const thread = fx.ribbon.take({ style: 'streak', ...MANA, width: 0.035, life: 0.12, bright: 1.7, add: 0.4, gap: 0.12 });
  if (!thread) return;
  const bow = fx.rng.range(-0.8, 0.8);
  fx.handles.add({
    name: 'mana thread', owner: to, until: fx.now + 0.25,
    update(dt, age) {
      if (!fx.socket(to, 'Cast_Chest', scratch)) return;
      const t = (age / 0.25) ** 1.6;
      const arch = Math.sin(Math.PI * t);
      thread.push(x + (scratch.x - x) * t + arch * bow, y + (scratch.y - y) * t + arch * 0.5, z + (scratch.z - z) * t + arch * bow * 0.4);
    },
    end: () => thread.release(),
  });
}

const wolf = {
  travel: (fx, e, view) => dart(fx, view, view.element === 'fire' ? 0.3 : 0.42, null),
  impact(fx, e) {
    if (e.type !== 'hit') return;
    LAND[e.element]?.(fx, e, 0.32);
    manaThread(fx, e.x, e.y, e.z, e.src);
    if (e.element === 'void') manaThread(fx, e.x, e.y, e.z, e.src);
  },
  residue(fx, e) {
    if (e.type === 'projectile.end' && e.why !== 'hit') LAND[e.element]?.(fx, e, 0.24);
  },
};

/** The arc a hand or a tail leaves in the air. */
function swipe(fx, e, hex, to, height, style = 'streak') {
  const yaw = fx.actor(e.actor)?.yaw ?? 0;
  const { arcDeg = 60 } = fx.data.spells[e.spell].args;
  const s = { x: e.x, z: e.z, yaw, half: (arcDeg * Math.PI) / 360, r: fx.data.spells[e.spell].range };
  const line = fx.ribbon.take({ style, hex, to, width: 0.16, bright: 1.6, erode: 0.8 });
  if (!line) return;
  const y = fx.ground(s.x, s.z) + height;
  fx.handles.add({
    name: 'swipe', until: fx.now + 0.12,
    update(dt, age) {
      const k = Math.min(1, age / 0.09);
      for (let i = 0; i < 14; i++) {
        const u = i / 13;
        const a = s.yaw - s.half + s.half * 2 * k * (1 - u * 0.85);
        line.set(i, s.x + Math.sin(a) * s.r * 0.72, y - 0.25 * k * (1 - u), s.z + Math.cos(a) * s.r * 0.72, 0.26 * Math.sin(Math.PI * (0.1 + 0.9 * u)));
      }
    },
    end: () => line.release(0.1),
  });
}

const naga = {
  release: (fx, e) => swipe(fx, e, elements.tide.palette.core, elements.tide.palette.body, 1.1),
  impact(fx, e) {
    if (e.type !== 'hit') return;
    LAND.tide(fx, e, 0.34);
    fx.decal.look({ x: e.x, z: e.z, r: 0.45, mask: 'splash', hex: '#12302C', to: '#1E4A42', alpha: 0.7, life: 2, grow: 0.08 });
    manaThread(fx, e.x, e.y, e.z, e.src);
  },
};

const heron = {
  /** The neck strikes; for one frame a hairline of lantern light joins beak and wound, and a feather flies along it. */
  release(fx, e) {
    if (!fx.socket(e.actor, 'Beak_Tip', scratch)) return;
    const target = e.target && fx.feet(e.target, at) ? at : { x: e.tx, y: fx.ground(e.tx, e.tz), z: e.tz };
    const dx = target.x - scratch.x;
    const dy = target.y + 1.1 - scratch.y;
    const dz = target.z - scratch.z;
    const far = Math.hypot(dx, dy, dz);
    if (far > fx.data.spells[e.spell].range + 1.5) return;
    const life = Math.max(0.05, far / 45);
    fx.beam.take({ ax: scratch.x, ay: scratch.y, az: scratch.z, bx: target.x, by: target.y + 1.1, bz: target.z, style: 'hair', width: 0.02, hex: '#F2C76A', core: '#FFF6DC', white: 1.6, life: 0.05 });
    fx.particles.put({ x: scratch.x, y: scratch.y, z: scratch.z, v: [dx / life, dy / life, dz / life], align: 'velocity', cell: 'feather', size: 0.7, life, erode: 0, hex: '#FFFFFF', bright: 1.1, imp: 4 });
  },
  impact(fx, e) {
    if (e.type !== 'hit') return;
    peck(fx, e);
    manaThread(fx, e.x, e.y, e.z, e.src);
  },
};

const hexer = {
  tell(fx, e) {
    const light = elements[e.element]?.signal ?? CRIMSON;
    let next = 0;
    fx.handles.add({
      name: 'hexer_bolt', owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        if (fx.now < next || !fx.socket(e.actor, 'Focus', at)) return;
        next = fx.now + 0.05;
        const k = age / Math.max(0.1, e.releaseAt - e.time);
        fx.cards.put({ x: at.x, y: at.y, z: at.z, cell: 'glow', size: 0.5 + k * 0.9, life: 0.08, hex: light, bright: 1.2, add: 1, erode: 0, imp: 3 });
        fx.particles.burst({ n: 2, x: at.x, y: at.y, z: at.z, spread: 0.6, pull: [at.x, at.y, at.z], cell: 'spark', size: 0.07, life: 0.25, hex: light, to: CRIMSON, bright: 1.6 });
      },
    });
  },
  travel: (fx, e, view) => dart(fx, view, 0.62, CRIMSON),
  impact(fx, e) {
    if (e.type !== 'hit') return;
    LAND[e.element]?.(fx, e, 0.5);
    fx.cards.put({ x: e.x, y: e.y, z: e.z, cell: 'glow', size: 1.5, life: 0.12, hex: CRIMSON, bright: 1.4, add: 1, erode: 0, imp: 2 });
  },
  residue(fx, e) {
    if (e.type === 'projectile.end' && e.why !== 'hit') LAND[e.element]?.(fx, e, 0.35);
  },
};

export function register(vfx) {
  vfx.register('basic:wolf', wolf);
  vfx.register('basic:naga', naga);
  vfx.register('basic:heron', heron);
  vfx.register('spell:hexer_bolt', hexer);
}
