// Simple brains for the first slice: Reaver, Bowman, Hexer, and companions that follow, fight
// what is near and look after themselves. A brain returns commands for its own actor.
import { along, byId, distance, nearest, standing, yawTo } from '../targeting.js';
import { has } from '../statuses.js';
import { refusal } from '../casts.js';
import { spellFor } from '../actors.js';

const ALLY_CALL = 14;
const AIM_LINE = 1.2;
const FORMATION = [[-2.8, -2.1], [2.8, -2.1], [0, -3.5]];
const HEAL_BELOW = 0.6;
const SLOT_REACH = 8;
const CAST_GAP = 2;
const POUR_BELOW = 0.3;
const stop = { type: 'move', x: 0, z: 0 };

export function walk(a, x, z) {
  const d = Math.hypot(x - a.x, z - a.z);
  return d < 0.1 ? stop : { type: 'move', x: (x - a.x) / d, z: (z - a.z) / d };
}

const away = (a, from, side = 0) => walk(a, a.x + (a.x - from.x) + (a.z - from.z) * side, a.z + (a.z - from.z) - (a.x - from.x) * side);

export const sees = (ctx, a, o) => !ctx.world.segmentHit(a.x, a.y + 1.4, a.z, o.x, o.y + 1.2, o.z, 0);

export const ready = (ctx, a, slot) => !refusal(ctx, a, ctx.data.spells[spellFor(ctx, a, slot)]);

/** Wakes on sight and calls those nearby; gives up when the party is far from where it lives. */
function engage(ctx, a, party) {
  const rules = ctx.data.actors[a.kind].ai;
  if (a.engaged) {
    const leash = ctx.tune.combat.leashReturn;
    if (party.every((p) => Math.hypot(p.x - a.sim.home.x, p.z - a.sim.home.z) > leash)) {
      a.engaged = false;
      a.sim.brain.slot = 0;
    }
    return a.engaged;
  }
  const seen = party.find((p) => !p.hidden && distance(a, p) <= rules.sight && sees(ctx, a, p));
  if (!seen) return false;
  ctx.alert(a, seen);
  for (const ally of ctx.state.actors) {
    if (ally.side === a.side && standing(ally) && distance(a, ally) <= ALLY_CALL) ctx.alert(ally, seen);
  }
  return true;
}

/** Who it goes for: who taunted it, or the nearest it can see; the hidden are looked for where last seen. */
function quarry(ctx, a, party) {
  const taunter = has(a, 'taunted') && byId(ctx, a.sim.tauntBy);
  const open = party.filter((p) => !p.hidden);
  const target = taunter && standing(taunter) ? taunter : nearest(open.length ? open : party, a);
  if (!target) return null;
  a.sim.brain.target = target.id;
  if (!target.hidden || !a.sim.brain.seen) a.sim.brain.seen = { x: target.x, z: target.z };
  return target;
}

const isMelee = (ctx, a) => ctx.data.actors[a.kind].ai.role === 'melee';

/**
 * Fairness (TECH 18): at most two attackers of a kind on the player and three on the whole party.
 * A melee attacker keeps its place while it is close; a ranged one counts while it winds up. The
 * rest circle.
 */
function mayAttack(ctx, a, target) {
  const melee = isMelee(ctx, a);
  const others = melee
    ? ctx.state.actors.filter((o) => o.side === a.side && o !== a && standing(o) && o.sim.brain.slot && isMelee(ctx, o))
      .map((o) => o.sim.brain.slot)
    : [...ctx.state.tells.values()].map((tell) => byId(ctx, tell.actorId))
      .filter((o) => o && o !== a && o.side === a.side && !isMelee(ctx, o)).map((o) => o.act?.targetId || o.sim.brain.target);
  const may = others.length < 3 && (target.id !== ctx.state.controlled || others.filter((id) => id === target.id).length < 2);
  a.sim.brain.slot = melee && may && distance(a, target) < SLOT_REACH ? target.id : 0;
  return may;
}

const castAt = (slot, target, at) => ({ type: 'cast', slot, x: at.x, z: at.z, target: target?.id ?? 0 });

/** The shared start of an Ashen decision: go home, or whom to go for. */
export function ashen(ctx, a) {
  const party = ctx.state.actors.filter((p) => p.side === 'party' && standing(p));
  if (!party.length || !engage(ctx, a, party)) {
    const home = a.sim.home;
    return { idle: [Math.hypot(home.x - a.x, home.z - a.z) > 1 ? walk(a, home.x, home.z) : stop] };
  }
  const target = quarry(ctx, a, party);
  const spot = target.hidden ? a.sim.brain.seen : target;
  // The blinded cannot aim, and nothing new is aimed at someone out of sight.
  const mayAim = !target.hidden && !has(a, 'blinded') && mayAttack(ctx, a, target);
  return { target, spot, d: distance(a, spot), mayAim };
}

const reaver = {
  think(ctx, a) {
    const s = ashen(ctx, a);
    if (s.idle) return s.idle;
    const { prefer, max } = ctx.data.actors[a.kind].ai;
    if (s.d <= max && s.mayAim && ready(ctx, a, 1)) return [stop, castAt(1, s.target, s.spot)];
    if (!s.mayAim && s.d < max + 1.5) return [away(a, s.spot, a.id % 2 ? 2 : -2)];
    return [s.d > prefer ? walk(a, s.spot.x, s.spot.z) : stop];
  },
};

const bowman = {
  think(ctx, a) {
    const s = ashen(ctx, a);
    if (s.idle) return s.idle;
    const { min, prefer, max } = ctx.data.actors[a.kind].ai;
    const clear = sees(ctx, a, s.target);
    if (s.d <= max && clear && s.mayAim && ready(ctx, a, 1)) return [stop, castAt(1, s.target, s.spot)];
    if (s.d < min) return [away(a, s.spot)];
    return [s.d > prefer || !clear ? walk(a, s.spot.x, s.spot.z) : stop];
  },
};

const hexer = {
  think(ctx, a) {
    const s = ashen(ctx, a);
    if (s.idle) return s.idle;
    const { min, prefer, max, wardAt, dashAt } = ctx.data.actors[a.kind].ai;
    const low = a.ward.v < a.ward.max * wardAt;
    if (s.d < dashAt && ready(ctx, a, 3)) {
      const off = along(a, yawTo(s.spot, a), ctx.data.spells.hexer_dash.range);
      return [{ type: 'ward', on: false }, castAt(3, null, off)];
    }
    if (a.ward.committing) {
      if (a.ward.v >= a.ward.max || a.mana < 5 || s.d < dashAt) return [{ type: 'ward', on: false }];
      return [stop];
    }
    if (s.mayAim && s.d <= max && sees(ctx, a, s.target)) {
      const hex = ctx.data.spells.hexer_hex;
      if (s.d <= hex.range && ready(ctx, a, 2)) return [stop, castAt(2, s.target, s.spot)];
      if (ready(ctx, a, 1)) return [stop, castAt(1, s.target, s.spot)];
    }
    if (low && a.mana >= a.manaMax * 0.25 && ctx.time >= a.ward.lockUntil && s.d >= min && !a.act) {
      return [stop, { type: 'ward', on: true }];
    }
    if (s.d < min) return [away(a, s.spot)];
    return [s.d > prefer ? walk(a, s.spot.x, s.spot.z) : stop];
  },
};

/** The place a companion keeps behind and beside whoever the player leads. */
function station(ctx, a, leader) {
  const others = ctx.state.actors.filter((p) => p.side === 'party' && p.id !== leader.id);
  const [side, back] = FORMATION[others.indexOf(a) % FORMATION.length];
  return {
    x: leader.x - Math.cos(leader.yaw) * side + Math.sin(leader.yaw) * back,
    z: leader.z + Math.sin(leader.yaw) * side + Math.cos(leader.yaw) * back,
  };
}

/** A companion in the way of the player's aim steps to the side. */
function clearOfAim(a, leader) {
  const aim = leader.sim.aim;
  if (!aim) return null;
  const dx = aim.x - leader.x;
  const dz = aim.z - leader.z;
  const length = Math.hypot(dx, dz);
  if (length < 1) return null;
  const ahead = ((a.x - leader.x) * dx + (a.z - leader.z) * dz) / length;
  const across = ((a.x - leader.x) * dz - (a.z - leader.z) * dx) / length;
  if (ahead <= 0.5 || ahead >= length || Math.abs(across) >= AIM_LINE) return null;
  const sign = across >= 0 ? 1 : -1;
  return walk(a, a.x + (dz / length) * sign * 2, a.z - (dx / length) * sign * 2);
}

/** A companion looks after itself: it raises its ward between blows, and Hernshaw mends the hurt. */
function defend(ctx, a, foes) {
  if (a.kind === 'heron' && !a.act) {
    const hurt = ctx.state.actors.filter((p) => p.side === 'party' && standing(p) && p.hp < p.hpMax * HEAL_BELOW)
      .sort((p, q) => p.hp / p.hpMax - q.hp / q.hpMax)[0];
    const slot = hurt && [3, 1, 4].find((n) => ready(ctx, a, n) && distance(a, hurt) <= spellAt(ctx, a, n).range);
    if (slot) return use(ctx, a, slot, hurt);
  }
  const { ward } = a;
  const calm = !foes.some((f) => distance(a, f) < ward.max / 12);
  if (ward.committing) return ward.v >= ward.max || a.mana < 5 || !calm ? [{ type: 'ward', on: false }] : [];
  const worth = foes.length && ward.v < ward.max / 2 && a.mana > a.manaMax / 3 && ctx.time >= ward.lockUntil;
  return worth && calm && !a.act ? [{ type: 'ward', on: true }] : [];
}

const spellAt = (ctx, a, slot) => ctx.data.spells[spellFor(ctx, a, slot)];

/** Held spells are let go at once, but for Pour, which runs until the ally is full. */
function use(ctx, a, slot, target) {
  const spell = spellAt(ctx, a, slot);
  const cast = castAt(slot, target, target);
  return spell.input === 'hold' && spell.kind !== 'tether' ? [cast, { type: 'castEnd', slot }] : [cast];
}

/** Now and then a companion throws what is ready at whom it is hitting; the player's primes are left alone. */
function skill(ctx, a, foe) {
  if (a.act || a.ward.committing || ctx.time < (a.sim.brain.next ?? 0)) return [];
  if (foe.statuses.some((s) => ctx.data.statuses[s.id].prime && s.owner === ctx.state.controlled)) return [];
  const slots = [1, 2, 3, 4].filter((n) => ready(ctx, a, n) &&
    ctx.kinds[spellAt(ctx, a, n).kind].plan(ctx, a, spellAt(ctx, a, n), { x: foe.x, z: foe.z, target: foe.id }).ok);
  if (!slots.length) return [];
  a.sim.brain.next = ctx.time + CAST_GAP;
  return use(ctx, a, ctx.state.rng.ai.pick(slots), foe);
}

/** The naga feeds whoever of the others is short of mana. */
function feed(ctx, a) {
  if (a.kind !== 'naga') return null;
  if (a.act?.spell === 'pour') {
    const to = byId(ctx, a.act.targetId);
    return !to || to.mana >= to.manaMax || a.mana < 5 ? [{ type: 'castEnd', slot: 'sig' }] : [];
  }
  const dry = !a.act && a.mana > a.manaMax / 2 && ready(ctx, a, 'sig') &&
    ctx.state.actors.find((p) => p !== a && p.side === 'party' && standing(p) && p.mana < p.manaMax * POUR_BELOW);
  return dry && distance(a, dry) <= spellAt(ctx, a, 'sig').range ? use(ctx, a, 'sig', dry) : null;
}

const companion = {
  think(ctx, a) {
    const leader = byId(ctx, ctx.state.controlled);
    if (!leader || a.orders.length || a.hold) return [];
    const pouring = feed(ctx, a);
    if (pouring) return [stop, ...pouring];
    if (a.act?.phase === 'hold') return [];
    const foes = ctx.state.actors.filter((f) => f.side === 'ashen' && f.engaged && standing(f));
    const range = ctx.data.spells[ctx.data.actors[a.kind].basic].range;
    const foe = nearest(foes, a, 16);
    const out = [];
    let at = station(ctx, a, leader);
    if (!foes.length && distance(a, leader) > ctx.tune.move.companionTeleport) {
      const back = along(leader, leader.yaw, -5);
      if (ctx.canStand(back.x, back.z, a)) {
        Object.assign(a, { x: back.x, z: back.z, px: back.x, pz: back.z, y: ctx.world.groundY(back.x, back.z) });
      }
    }
    if (foe) {
      const near = distance(a, foe) <= Math.min(range * 0.8, 12) + foe.r;
      if (!near && distance(foe, leader) < 14) at = foe;
      else if (near) at = a;
      out.push({ type: 'aim', x: foe.x, y: foe.y + foe.h * 0.6, z: foe.z, target: foe.id });
      out.push({ type: 'basic', on: near }, ...skill(ctx, a, foe));
    } else if (a.sim.basicOn) out.push({ type: 'basic', on: false });
    const off = clearOfAim(a, leader);
    const gap = distance(a, at);
    a.sim.brain.moving = gap > (a.sim.brain.moving ? 0.6 : 1.5);
    out.push(off ?? (a.sim.brain.moving ? walk(a, at.x, at.z) : stop));
    out.push(...defend(ctx, a, foes));
    return out;
  },
};

export const brains = { reaver, bowman, hexer, companion };
