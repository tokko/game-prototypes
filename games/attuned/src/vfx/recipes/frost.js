// Frost (VISUAL 4.1, 7.1): needles, facets and hexagons that snap out and then stand dead still.
import { coldMist, ICE, iceShards, iceStar, lightPool, muzzle, rime, standingNeedles } from './common.js';
import { lane } from './slice_zones.js';

const TURN = Math.PI * 2;
const at = { x: 0, y: 0, z: 0 };

function breath(fx, id) {
  if (!fx.socket(id, 'Head', at)) return;
  const yaw = fx.actor(id)?.yaw ?? 0;
  fx.cards.burst({
    n: 2, imp: 1, x: at.x + Math.sin(yaw) * 0.35, y: at.y, z: at.z + Math.cos(yaw) * 0.35, cell: 'dust', size: [0.3, 0.45], end: 2.2,
    life: [0.4, 0.7], dir: [Math.sin(yaw), 0.15, Math.cos(yaw)], cone: 0.15, speed: 1.2, drag: 2.5, hex: '#EAF4FF', to: '#C6DAF0', alpha: 0.45, appear: 0.2,
  });
}

/** A shard that grows along the forearm until it is thrown. */
function shardInHand(fx, e, length) {
  const shard = fx.solids.hold({ shape: 'spike', hex: ICE.core, bright: 1.2 });
  const lasts = Math.max(0.05, e.releaseAt - fx.now);
  const yaw = Math.atan2(e.tx - e.x, e.tz - e.z);
  const dir = [Math.sin(yaw), 0.05, Math.cos(yaw)];
  fx.handles.add({
    name: e.spell, owner: e.actor, until: fx.now + lasts,
    update(dt, age) {
      if (!fx.socket(e.actor, 'Cast_R', at)) return;
      const long = length * Math.min(1, (Math.floor((age / lasts) * 4) + 1) / 4);
      shard?.set(at.x - dir[0] * long * 0.35, at.y, at.z - dir[2] * long * 0.35, dir, [long * 0.75, long, long * 0.75]);
    },
    end: () => shard?.end(),
  });
  coldMist(fx, e.x, e.z, 0.9, 0.5, 2);
}

const lance = {
  tell(fx, e) { shardInHand(fx, e, 1.2); },

  travel(fx, e, view) {
    const long = fx.data.spells[view.spell]?.side === 'ashen' ? 1.1 : 1.7;
    const shard = fx.solids.hold({ shape: 'spike', hex: '#DDF1FF', bright: 1.15 });
    const streak = fx.ribbon.take({ style: 'streak', hex: '#FFFFFF', to: ICE.body, width: 0.09, life: 0.12, bright: 1.6, gap: 0.5, erode: 0.4 });
    const glow = fx.cards.put({ x: view.x, y: view.y, z: view.z, cell: 'glow', size: 1.8, life: 20, hex: ICE.deep, bright: 0.55, add: 1, imp: 4, erode: 0 });
    const dir = [0, 0, 1];
    let roll = 0;
    let left = 0;
    let lastX = view.x;
    let lastZ = view.z;
    muzzle(fx, view.owner, ICE.body);
    return {
      update(p, dt, here) {
        dir[0] = here.dx;
        dir[1] = here.dy;
        dir[2] = here.dz;
        roll += dt * 9;
        const k = long * 0.7;
        shard?.set(here.x - dir[0] * k, here.y - dir[1] * k, here.z - dir[2] * k, dir, [long * 0.8, long, long * 0.8], roll);
        streak?.push(here.x - dir[0] * k, here.y - dir[1] * k, here.z - dir[2] * k);
        fx.cards.move(glow, here.x, here.y, here.z);
        fx.light.glow(here.x, here.y - 0.5, here.z, ICE.body, 10, 7);
        // Needles stay hanging along the path, then drop.
        left += Math.hypot(here.x - lastX, here.z - lastZ);
        for (const step = fx.low ? 1.1 : 0.55; left > step; left -= step) {
          const side = fx.rng.range(-0.16, 0.16);
          fx.particles.put({
            x: here.x - dir[0] * left + dir[2] * side, y: here.y + fx.rng.range(-0.16, 0.2), z: here.z - dir[2] * left - dir[0] * side,
            v: [dir[0] * 0.02, 0, dir[2] * 0.02], align: 'velocity', cell: 'needle', thin: 0.8, size: fx.rng.range(0.3, 0.55),
            gravity: 2.2, life: fx.rng.range(0.45, 0.65), hex: ICE.core, to: ICE.body, bright: 1.25, erode: 0.7, imp: 3,
          });
        }
        lastX = here.x;
        lastZ = here.z;
      },
      event(end) {
        if (end.type !== 'projectile.end') return;
        const y = fx.ground(end.x, end.z);
        iceStar(fx, end.x, Math.max(y + 0.4, Math.min(end.y, y + 1.4)), end.z, 0.7);
        iceShards(fx, end.x, y + 0.8, end.z, 6, [0.18, 0.4], 5, [-dir[0], 0.6, -dir[2]], 0.5);
        fx.solids.growth({ shape: 'spike', x: end.x, z: end.z, dir: [dir[0] * 0.8, 1, dir[2] * 0.8], size: [0.9, long * 0.85, 0.9], hex: ICE.core, rise: 0.04, stay: 3, sink: 0.4, imp: 3 });
        standingNeedles(fx, end.x, end.z, 5, 0.55, 0.45, 3);
        rime(fx, end.x, end.z, 0.85, 3.2);
        coldMist(fx, end.x, end.z, 0.9, 1.4);
      },
      end() {
        shard?.end();
        streak?.release();
        fx.cards.kill(glow);
      },
    };
  },

  impact(fx, e) {
    if (e.type !== 'hit') return;
    iceStar(fx, e.x, e.y, e.z, 0.95);
    iceShards(fx, e.x, e.y, e.z, 7, [0.16, 0.36], 6, [e.dirX, 0.3, e.dirZ], 0.35);
    lightPool(fx, e.x, e.z, 1.6, ICE.body, 0.25);
  },
};

const ROWS = 9;
const rowYaw = (s, i) => s.yaw - s.half + ((i + 0.5) / ROWS) * s.half * 2;

const fan = {
  tell(fx, e) {
    breath(fx, e.actor);
    coldMist(fx, e.x, e.z, 1.4, 0.6, 3);
  },
  impact(fx, e) {
    const s = e.shape;
    if (e.type === 'hit') {
      iceStar(fx, e.x, e.y - 0.4, e.z, 0.6, 2);
      return;
    }
    if (!s || s.type !== 'sector') return;
    for (let i = 0; i < ROWS; i++) {
      const a = rowYaw(s, i);
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      for (let pulse = 0; pulse < 3; pulse++) {
        for (let n = 0; n < (fx.low ? 1 : 2); n++) {
          const d = s.r * ((pulse + (n + 0.5) / 2) / 3) * 0.96 + 0.4;
          const h = (0.7 + 0.75 * (d / s.r)) * fx.rng.range(0.8, 1.2);
          const x = s.x + dx * d + dz * fx.rng.range(-0.12, 0.12);
          const z = s.z + dz * d - dx * fx.rng.range(-0.12, 0.12);
          fx.solids.growth({
            shape: 'spike', x, z, dir: [dx * 0.9, 1, dz * 0.9], size: [h * 0.62, h, h * 0.62], imp: 3,
            hex: (i + n) % 3 ? '#D6EEFF' : ICE.core, bright: 1.1, delay: pulse * 0.06 + n * 0.02, rise: 0.05, stay: 0.7 + fx.rng.next() * 0.3, sink: 0.3,
          });
          fx.particles.put({
            x, y: fx.ground(x, z) + h * 0.7, z, v: [dx * 7, 2.5, dz * 7], align: 'velocity', cell: 'needle', thin: 0.8, size: h * 0.5,
            drag: 7, gravity: 3, delay: pulse * 0.06, life: 0.55, hex: ICE.core, to: ICE.body, bright: 1.3, imp: 2,
          });
        }
      }
      fx.cards.put({
        x: s.x + dx * s.r * 0.4, y: fx.ground(s.x, s.z) + 0.35, z: s.z + dz * s.r * 0.4, v: [dx * 6, 0.2, dz * 6], drag: 3.5, cell: ['puff', 'dust'],
        align: 'up', turn: 0, size: 1.3, end: 1.5, life: 0.6, delay: 0.05, hex: '#F2FAFF', to: '#A9C8EA', alpha: 0.7, erode: 1, imp: 2,
      });
    }
    const mx = s.x + Math.sin(s.yaw) * s.r * 0.5;
    const mz = s.z + Math.cos(s.yaw) * s.r * 0.5;
    lightPool(fx, mx, mz, 4, ICE.body, 0.35, 0.5);
  },
  residue(fx, e) {
    const s = e.shape;
    if (!s || s.type !== 'sector') return;
    fx.decal.look({ shape: s, style: 'strokes', hex: '#FFFFFF', to: ICE.body, fill: 0.62, edge: 0.9, grow: 0.18, life: 4, fade: 1.2, from: s });
    // The needles that stay keep to the nine rows of the blast.
    const inRow = Math.ceil(fx.budget.count(8 * ROWS, 3) / ROWS);
    for (let i = 0; i < ROWS; i++) {
      const a = rowYaw(s, i);
      for (let n = 0; n < inRow; n++) {
        const d = s.r * (0.14 + 0.82 * ((n + fx.rng.range(0.2, 0.8)) / inRow));
        const side = fx.rng.range(-0.14, 0.14);
        const h = fx.rng.range(0.2, 0.32);
        fx.solids.growth({
          shape: 'spike', x: s.x + Math.sin(a) * d + Math.cos(a) * side, z: s.z + Math.cos(a) * d - Math.sin(a) * side, dir: [Math.sin(a) * 0.4, 1, Math.cos(a) * 0.4],
          size: [h * 1.3, h, h * 1.3], hex: n % 3 ? '#D6EEFF' : ICE.core, bright: 1.2, delay: 0.2 * (d / s.r), rise: 0.05, stay: fx.rng.range(3.5, 4), sink: 0.3, imp: 3,
        });
      }
      const d = s.r * (0.3 + 0.55 * ((i * 4) % ROWS) / ROWS);
      fx.render.bend.stamp(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d, 1.3, Math.sin(a), Math.cos(a), 'rime');
    }
  },
};

const crown = {
  tell(fx, e) {
    breath(fx, e.actor);
    // The hand draws the crown out of the air: small shards round his head, one after another, that
    // open to where the real ones will stand.
    const { count, radius, height } = fx.data.spells.hail_crown.args;
    const shards = Array.from({ length: count }, (_, i) => fx.solids.hold({ shape: 'spike', hex: i % 2 ? ICE.core : '#D2ECFF', bright: 1.3 }));
    const trail = fx.ribbon.take({ style: 'streak', hex: '#FFFFFF', to: ICE.body, width: 0.05, life: 0.16, bright: 1.4, gap: 0.1, erode: 0.7 });
    const lasts = Math.max(0.05, e.releaseAt - fx.now);
    const dir = [0, 1, 0];
    fx.handles.add({
      name: e.spell, owner: e.actor, until: e.releaseAt,
      update(dt, age) {
        const keeper = fx.actor(e.actor);
        if (!keeper || !fx.socket(e.actor, 'Cast_R', at)) return;
        trail?.push(at.x, at.y, at.z);
        if (!fx.socket(e.actor, 'Head', at)) return;
        const k = Math.min(1, age / lasts);
        const far = radius * (0.45 + 0.45 * k * k);
        const y = at.y + (keeper.y + height - 0.2 - at.y) * k * k;
        shards.forEach((shard, i) => {
          const a = (i / count) * TURN;
          const size = 0.34 * Math.min(1, Math.max(0, k * count * 1.4 - i));
          dir[0] = Math.sin(a) * 0.65;
          dir[2] = Math.cos(a) * 0.65;
          shard?.set(at.x + Math.sin(a) * far, y, at.z + Math.cos(a) * far, dir, [size * 0.9, size, size * 0.9]);
        });
      },
      end() {
        for (const shard of shards) shard?.end();
        trail?.release();
      },
    });
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      iceStar(fx, e.x, e.y, e.z, 0.7);
      iceShards(fx, e.x, e.y, e.z, 4, [0.12, 0.26], 5, [e.dirX, 0.4, e.dirZ], 0.4);
      return;
    }
    if (e.part !== 'launch') return;
    const { height } = fx.data.spells.hail_crown.args;
    fx.cards.put({ x: e.x, y: fx.ground(e.x, e.z) + height, z: e.z, cell: 'glow', size: 2.6, life: 0.2, hex: ICE.body, bright: 1.2, add: 1, erode: 0, imp: 3 });
  },
  /** A shard: it stands in the crown, pointing outwards, until it leaves for somebody. */
  travel(fx, e, view) {
    const shard = fx.solids.hold({ shape: 'spike', hex: view.id % 2 ? ICE.core : '#D2ECFF', bright: 1.3 });
    const dir = [0, 0, 1];
    let streak = null;
    let age = 0;
    let circling = true;
    return {
      update(p, dt, here) {
        age += dt;
        if (circling && Math.hypot(p.vx, p.vz) > 0.1) {
          circling = false;
          streak = fx.ribbon.take({ style: 'streak', hex: '#FFFFFF', to: ICE.body, width: 0.07, life: 0.1, bright: 1.5, gap: 0.4, erode: 0.4 });
          iceStar(fx, here.x, here.y, here.z, 0.35, 2);
        }
        if (circling) {
          const keeper = fx.actor(p.owner);
          const x = here.x - (keeper?.x ?? here.x);
          const z = here.z - (keeper?.z ?? here.z);
          const far = Math.hypot(x, z) || 1;
          dir[0] = (x / far) * 0.55;
          dir[1] = 0.85;
          dir[2] = (z / far) * 0.55;
          const open = Math.min(1, 0.2 + Math.floor(age / 0.05) / 4);
          shard?.set(here.x, here.y - 0.2, here.z, dir, [0.55 * open, 0.66 * open, 0.55 * open], 0);
          if (fx.rng.next() < dt * 1.5) fx.particles.put({ x: here.x, y: here.y, z: here.z, cell: 'flake', size: 0.09, life: 0.8, gravity: 1.2, v: [0, 0.2, 0], hex: ICE.core, bright: 1.3, imp: 1 });
          return;
        }
        dir[0] = here.dx;
        dir[1] = here.dy;
        dir[2] = here.dz;
        shard?.set(here.x, here.y, here.z, dir, [0.6, 0.75, 0.6], age * 12);
        streak?.push(here.x, here.y, here.z);
      },
      event(end) {
        if (end.type === 'projectile.end' && circling) iceShards(fx, end.x, end.y, end.z, 2, [0.12, 0.22], 1.5);
      },
      end() {
        shard?.end();
        streak?.release();
      },
    };
  },
};

const glissade = {
  tell(fx, e) {
    breath(fx, e.actor);
    coldMist(fx, e.x, e.z, 1.1, 0.5, 3);
  },
  travel(fx, e) {
    const n = e.path.length / 3 - 1;
    const x0 = e.path[0];
    const z0 = e.path[2];
    const dx = e.path[n * 3] - x0;
    const dz = e.path[n * 3 + 2] - z0;
    const length = Math.hypot(dx, dz) || 1;
    const ux = dx / length;
    const uz = dz / length;
    const wide = 0.62;
    lane(fx, e);
    // Ice crystals snap up along both edges a little ahead of him.
    for (let d = 0.3; d < length; d += fx.low ? 1 : 0.5) {
      for (const side of [-1, 1]) {
        const h = fx.rng.range(0.22, 0.55);
        fx.solids.growth({
          shape: 'spike', x: x0 + ux * d + uz * wide * side, z: z0 + uz * d - ux * wide * side, dir: [uz * side * 0.7 + ux * 0.3, 1, -ux * side * 0.7 + uz * 0.3],
          size: [h * 0.6, h, h * 0.6], hex: ICE.core, bright: 1.1, delay: Math.max(0, ((d - 1.5) / length) * e.dur), rise: 0.05, stay: fx.rng.range(0.8, 4.5), sink: 0.3,
        });
      }
    }
    const trails = [-1, 1].map(() => fx.ribbon.take({ style: 'streak', hex: '#FFFFFF', to: ICE.body, width: 0.16, life: 0.22, bright: 1.3, gap: 0.3, erode: 0.7 }));
    muzzle(fx, e.actor, ICE.body, 0.9, 'Hips');
    let spray = 0;
    return {
      until: fx.now + e.dur,
      update(dt, age) {
        const t = Math.min(1, age / e.dur);
        const x = x0 + dx * t;
        const z = z0 + dz * t;
        const y = fx.ground(x, z);
        trails.forEach((r, i) => r?.push(x + uz * (i ? 0.35 : -0.35), y + (i ? 0.25 : 1.1), z - ux * (i ? 0.35 : -0.35)));
        fx.light.glow(x, y + 1, z, ICE.body, 12, 6);
        for (spray += dt * 60; spray >= 1; spray--) {
          fx.particles.burst({
            n: 5, imp: 3, x: x - ux * 0.4, y: y + 0.1, z: z - uz * 0.4, cell: ['shard', 'needle', 'flake'], size: [0.08, 0.24], align: 'camera', life: [0.25, 0.55],
            dir: [-ux, 0.55, -uz], cone: 0.42, speed: [4, 9], gravity: 12, hex: ICE.core, to: ICE.body, bright: 1.25, spin: [-4, 4],
          });
        }
      },
      end: () => trails.forEach((r) => r?.release()),
    };
  },
  impact(fx, e) {
    if (e.type === 'hit') {
      iceStar(fx, e.x, e.y - 0.3, e.z, 0.7);
      iceShards(fx, e.x, e.y, e.z, 5, [0.14, 0.3], 5, [e.dirX, 0.5, e.dirZ], 0.4);
      return;
    }
    if (e.part !== 'land') return;
    // The hockey stop: a fan of ice thrown forwards.
    const yaw = fx.actor(e.actor)?.yaw ?? 0;
    const y = fx.ground(e.x, e.z);
    for (let i = 0; i < 9; i++) {
      const a = yaw + (i / 8 - 0.5) * 2.6;
      const h = 0.55 + 0.75 * Math.cos((i / 8 - 0.5) * 2.4);
      fx.solids.growth({
        shape: 'spike', x: e.x + Math.sin(a) * 0.8, z: e.z + Math.cos(a) * 0.8, dir: [Math.sin(a) * 1.5, 1, Math.cos(a) * 1.5],
        size: [h * 0.5, h, h * 0.5], hex: i % 2 ? '#D6EEFF' : ICE.core, bright: 1.1, rise: 0.05, stay: 0.55, sink: 0.25, imp: 3,
      });
    }
    fx.particles.burst({
      n: 46, imp: 3, x: e.x, y: y + 0.2, z: e.z, cell: ['shard', 'needle'], size: [0.1, 0.32], life: [0.3, 0.7], dir: [Math.sin(yaw), 0.7, Math.cos(yaw)],
      cone: 0.45, speed: [4, 11], gravity: 13, drag: 1, hex: ICE.core, to: ICE.body, bright: 1.3, spin: [-4, 4],
    });
    iceShards(fx, e.x, y + 0.3, e.z, 7, [0.14, 0.34], 6, [Math.sin(yaw), 0.8, Math.cos(yaw)], 0.35);
    coldMist(fx, e.x, e.z, 1.6, 1);
    lightPool(fx, e.x, e.z, 2.2, ICE.body, 0.3);
    rime(fx, e.x, e.z, 1.4, 3);
  },
};

export function register(vfx) {
  vfx.register('spell:ice_lance', lance);
  vfx.register('spell:rime_fan', fan);
  vfx.register('spell:hail_crown', crown);
  vfx.register('spell:glissade', glissade);
}
