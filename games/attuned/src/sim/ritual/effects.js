// The effect ops of data/cataclysms.js. `e` is one strike after its damage has landed:
// { r, shape, centre, victims, allies, size, area, first, repeat, element }.
import { DT } from '../../core/constants.js';
import { bounds, contains, grow } from '../../core/shapes.js';
import { send } from '../state.js';
import { overlaps, standing, pushSpeed } from '../targeting.js';
import { addStatus, has, removeStatus } from '../statuses.js';
import { breakWard } from '../wards.js';
import { healParty, pullTo } from '../reactions.js';
import { stagger } from '../hits.js';
import { endZone } from '../zones.js';
import { alongStroke } from './footprint.js';
import { raise } from './walls.js';

const movable = (a) => !a.sim.steady && !a.hold && a.kind !== 'anchor';
const live = (list) => list.filter(standing);
const LIFT = 1.6;

export const countOf = (r, type) => r.sigils.filter((s) => s.type === type).length;

export function blow(ctx, r, victim, more) {
  ctx.hit({
    src: r.owner, victim: victim.id, spell: r.cataclysm, cast: -r.id, cls: 'spell', element: r.dominant, sheath: null,
    tags: ['ritual'], damage: 0, heal: 0, cleanse: false, poise: 0, prime: null, push: null, side: r.side,
    x: victim.x, y: victim.y + victim.h * 0.6, z: victim.z, ...more,
  });
}

const mark = (ctx, e, list, status, more) => {
  for (const v of live(list)) addStatus(ctx, v, status, { owner: e.r.owner, ...more });
};

function shove(ctx, a, dx, dz, dist) {
  if (!movable(a)) return;
  const d = Math.hypot(dx, dz) || 1;
  const speed = pushSpeed(ctx, dist);
  a.sim.push.x = (dx / d) * speed;
  a.sim.push.z = (dz / d) * speed;
}

function overWater(ctx, shape) {
  const b = bounds(shape);
  for (let i = 0; i <= 8; i++) {
    for (let j = 0; j <= 8; j++) {
      const x = b.minX + ((b.maxX - b.minX) * i) / 8;
      const z = b.minZ + ((b.maxZ - b.minZ) * j) / 8;
      if (!contains(shape, x, z)) continue;
      if (ctx.world.waterDepth(x, z) > 0) return true;
      if (ctx.state.zones.some((zone) => ctx.data.surfaces.kinds[zone.kind]?.water && contains(zone.shape, x, z))) return true;
    }
  }
  return false;
}

/** A point of the shape, by chance; its middle when none is found. */
function spot(ctx, e) {
  const b = bounds(e.shape);
  for (let i = 0; i < 12; i++) {
    const x = b.minX + (b.maxX - b.minX) * ctx.rng.next();
    const z = b.minZ + (b.maxZ - b.minZ) * ctx.rng.next();
    if (contains(e.shape, x, z)) return { x, z };
  }
  return e.centre;
}

/** Ground effects happen once for a ritual, over the whole of what was drawn. */
function zone(ctx, op, e) {
  if (!e.first) return;
  const { r } = e;
  const owner = ctx.state.actors.find((a) => a.id === r.owner);
  const kind = owner?.kind === 'minotaur' && op.minotaur ? op.minotaur : op.surface;
  const base = r.footprint.shape;
  const put = (shape) => ctx.spawnZone({
    kind, shape, owner: r.owner, spell: r.cataclysm, cast: -r.id, side: r.side, dur: op.dur,
  });
  if (op.count) {
    for (let i = 0; i < op.count; i++) {
      const p = spot(ctx, { shape: base, centre: r.footprint.centre });
      put({ type: 'disc', x: p.x, z: p.z, r: op.r * e.size });
    }
  } else if (op.lanes) {
    const b = bounds(base);
    const dx = Math.sin(r.yaw);
    const dz = Math.cos(r.yaw);
    const half = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
    const c = r.footprint.centre;
    for (let i = 0; i < op.lanes; i++) {
      const side = (i - (op.lanes - 1) / 2) * half * 0.6;
      const x = c.x - dz * side;
      const z = c.z + dx * side;
      put({
        type: 'capsule', ax: x - dx * half * 0.7, az: z - dz * half * 0.7, bx: x + dx * half * 0.7,
        bz: z + dz * half * 0.7, r: op.w / 2,
      });
    }
  } else put(op.grow ? grow(base, op.grow * e.size) : base);
}

function surface(ctx, op, e) {
  if (!e.first) return;
  const { r } = e;
  const shape = r.footprint.shape;
  if (op.from === 'water') {
    if (overWater(ctx, shape)) {
      ctx.spawnZone({ kind: op.to, shape, owner: r.owner, spell: r.cataclysm, cast: -r.id, side: r.side, dur: op.dur });
    }
    return;
  }
  const burning = ctx.state.zones.filter((z) => z.kind === op.from && overlaps(shape, z.shape));
  for (const z of burning) endZone(ctx, z);
  if (burning.length) for (const v of live(e.victims)) blow(ctx, r, v, { cls: 'tick', damage: op.damage * burning.length });
}

const OPS = {
  zone,
  surface,
  solid(ctx, op, e) {
    if (e.first) raise(ctx, e.r, op.kind, op.dur);
  },
  prime(ctx, op, e) {
    const binds = countOf(e.r, 'bind');
    if (op.ally) {
      const { mendDur, mendPerBind } = ctx.tune.ritual;
      mark(ctx, e, e.allies, op.status, { dur: mendDur + mendPerBind * binds });
    } else if (op.stacksPerBind) {
      if (binds) mark(ctx, e, e.victims, op.status, { stacks: binds * op.stacksPerBind });
    } else if (op.after) {
      ctx.later(op.after, () => mark(ctx, e, e.victims, op.status, { dur: op.dur }));
    } else mark(ctx, e, e.victims, op.status, { dur: op.dur });
  },
  blind(ctx, op, e) {
    mark(ctx, e, e.victims, 'blinded', { dur: op.dur });
  },
  root(ctx, op, e) {
    mark(ctx, e, e.victims, 'rooted', { dur: op.dur });
  },
  silence(ctx, op, e) {
    mark(ctx, e, e.victims, 'silenced', { dur: op.dur });
  },
  knockdown(ctx, op, e) {
    mark(ctx, e, e.victims, 'knockdown', { dur: op.dur });
  },
  stun(ctx, op, e) {
    for (const v of live(e.victims)) if (!v.sim.steady) stagger(ctx, v, e.r.owner);
  },
  lift(ctx, op, e) {
    for (const v of live(e.victims)) {
      if (!movable(v)) continue;
      addStatus(ctx, v, 'knockdown', { dur: op.dur, owner: e.r.owner });
      v.sim.lift = { t0: ctx.time, dur: op.dur, h: LIFT };
    }
  },
  push(ctx, op, e) {
    const along = op.dir === 'stroke' ? alongStroke(e.r.footprint, e.r) : null;
    for (const v of live(e.victims)) {
      const from = op.dir === 'fromCaster' ? e.r : e.centre;
      shove(ctx, v, along?.x ?? v.x - from.x, along?.z ?? v.z - from.z, op.dist * e.size);
    }
  },
  pull(ctx, op, e) {
    const shape = op.reach ? grow(e.shape, op.reach * e.size) : e.shape;
    for (const v of ctx.state.actors) {
      if (v.side !== e.r.side && standing(v) && contains(shape, v.x, v.z, v.r)) pullTo(ctx, v, e.centre, op.dist * e.size);
    }
  },
  store(ctx, op, e) {
    for (const v of live(e.victims)) {
      v.sim.storeMult = op.mult;
      addStatus(ctx, v, 'stasis', { dur: op.dur, owner: e.r.owner });
    }
  },
  drainWard(ctx, op, e) {
    for (const v of live(e.victims)) {
      const charge = v.ward.v;
      if (charge <= 0) continue;
      breakWard(ctx, v);
      if (op.toOwner) blow(ctx, e.r, v, { cls: 'tick', damage: charge, through: true });
    }
  },
  drainMana(ctx, op, e) {
    for (const v of live(e.victims)) v.mana = Math.max(0, v.mana - op.amount);
  },
  area(ctx, op, e) {
    const shape = grow(e.shape, op.r * e.size);
    for (const v of ctx.state.actors) {
      if (v.side === e.r.side || !standing(v) || e.victims.includes(v) || !contains(shape, v.x, v.z, v.r)) continue;
      blow(ctx, e.r, v, { cls: 'tick', damage: op.damage * e.size, prime: { id: op.status, stacks: 1 } });
    }
  },
  burst(ctx, op, e) {
    const { r } = e;
    if (op.damage === 'remainingBurn') {
      const { tick } = ctx.data.statuses.burn;
      for (const v of live(e.victims)) {
        const burn = has(v, 'burn');
        if (!burn) continue;
        const left = Math.ceil((burn.until - ctx.time) / tick.every - DT) * tick.damage * burn.stacks;
        removeStatus(ctx, v, 'burn', 'reacted');
        blow(ctx, r, v, { cls: 'tick', damage: left });
      }
      return;
    }
    // Confluence's fifths are the strike itself; these are the bolts that follow one.
    if (op.on !== 'random' || !e.first) return;
    for (let i = 1; i <= op.count; i++) {
      ctx.later(i * op.gap, () => {
        const left = live(e.victims);
        if (left.length) blow(ctx, r, ctx.rng.pick(left), { damage: op.damage * e.size, tags: ['ritual', 'bolt'] });
      });
    }
  },
  healParty(ctx, op, e) {
    const dead = e.victims.filter((v) => !v.alive).length;
    if (!dead) return;
    const from = e.victims.find((v) => !v.alive);
    healParty(ctx, e.r.side, op.amount * dead, from, 'reap', e.r.owner, e.r.cataclysm);
  },
  transferLife(ctx, op, e) {
    const party = ctx.state.actors.filter((a) => a.side === e.r.side && standing(a));
    const share = (e.dealt * op.frac) / (party.length || 1);
    if (share <= 0) return;
    const from = e.victims[0];
    for (const ally of party) {
      send(ctx, 'mote', { from: { x: from.x, y: from.y + 1, z: from.z }, to: ally.id, kind: 'reap', amount: share });
      blow(ctx, e.r, ally, { cls: 'tick', element: null, heal: share });
    }
  },
  revive(ctx, op, e) {
    for (const a of e.allies) if (a.down) ctx.revive(a, op.frac, e.r.owner);
  },
  heal(ctx, op, e) {
    const { echoHeal } = ctx.tune.ritual;
    const amount = (op.base + op.perStrike * countOf(e.r, 'strike')) * e.area * (e.repeat ? echoHeal : 1);
    for (const a of live(e.allies)) blow(ctx, e.r, a, { cls: 'tick', element: null, heal: amount });
  },
  commitWard(ctx, op, e) {
    for (const a of live(e.allies)) {
      if (!a.ward.max || ctx.time < a.ward.lockUntil) continue;
      a.ward.v = a.ward.max;
      send(ctx, 'ward.full', { actor: a.id, v: a.ward.v, max: a.ward.max });
    }
  },
};

export function applyEffects(ctx, effects, e) {
  for (const op of effects) OPS[op.op](ctx, op, e);
}
