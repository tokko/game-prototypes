// Constrict (TECH 10.3): strike, wind, squeeze after squeeze, release. Both sides carry a HoldView.
import { DT } from '../core/constants.js';
import { EPS, later, send } from './state.js';
import { byId, distance, pushSpeed, standing } from './targeting.js';
import { addStatus, removeStatus } from './statuses.js';

const FREE_AFTER = 0.6;
const RELEASE = { release: 0.4, dead: 0.3, shattered: 0.3, torn: 0.5 };
const THROWN = 2;

const view = (role, otherId, phase, t0, until, squeezes = 0, lastSqueeze = null) =>
  ({ role, otherId, phase, t0, until, squeezes, lastSqueeze });

function both(ctx, a, change) {
  Object.assign(a.hold, change);
  const other = byId(ctx, a.hold.otherId);
  if (other?.hold) Object.assign(other.hold, change);
}

const event = (a, more = {}) => ({ holder: a.id, victim: a.hold.otherId, ...more });

export function startStrike(ctx, a, spell, act) {
  const target = byId(ctx, act.targetId);
  const t = spell.args.strikeTime;
  a.hold = view('holder', target?.id ?? 0, 'strike', ctx.time, ctx.time + t);
  act.phase = 'hold';
  act.until = ctx.time + 3600;
  act.from = { x: a.x, z: a.z };
  act.to = { x: target?.x ?? act.x, z: target?.z ?? act.z };
  addStatus(ctx, a, 'holding', { dur: 3600, owner: a.id });
  send(ctx, 'hold.strike', event(a));
}

/** Her root runs at the locked spot, at most its range, and stops against the body. */
function lunge(ctx, a, spell, act) {
  const k = Math.min(1, (ctx.time - a.hold.t0) / spell.args.strikeTime);
  const d = distance(act.from, act.to) || 1;
  const far = Math.max(0, Math.min(spell.range, d - a.r - 0.5));
  const x = act.from.x + ((act.to.x - act.from.x) / d) * far * k;
  const z = act.from.z + ((act.to.z - act.from.z) / d) * far * k;
  if (!ctx.canStand(x, z, a)) return;
  const out = ctx.world.resolveCircle(x, z, a.r, a.y);
  a.x = out.x;
  a.z = out.z;
}

function wind(ctx, a, spell, act) {
  const victim = byId(ctx, a.hold.otherId);
  const reach = a.r + spell.args.r + (victim?.r ?? 0) + 0.2;
  if (!victim || !standing(victim) || victim.hold || distance(a, victim) > reach) return miss(ctx, a, spell, act);
  const t = spell.args.windTime;
  both(ctx, a, { phase: 'wind', t0: ctx.time, until: ctx.time + t });
  victim.hold = view('held', a.id, 'wind', ctx.time, ctx.time + t);
  victim.sim.push = { x: 0, z: 0 };
  victim.sim.lift = null;
  addStatus(ctx, victim, 'bound', { dur: 3600, owner: a.id });
  send(ctx, 'hold.wind', event(a));
  ctx.hit({
    src: a.id, victim: victim.id, spell: spell.id, cast: act.serial, cls: 'spell', element: 'tide', sheath: act.sheath,
    tags: [], damage: 0, heal: 0, poise: 0, prime: { id: 'soaked', stacks: 1 }, push: null, x: victim.x,
    y: victim.y + victim.h * 0.5, z: victim.z, echo: false, side: a.side,
  });
}

function miss(ctx, a, spell, act) {
  send(ctx, 'hold.miss', event(a));
  a.hold = null;
  removeStatus(ctx, a, 'holding', 'released');
  addStatus(ctx, a, 'exposed', { dur: spell.args.missExposed, owner: a.id });
  cool(ctx, a, spell);
  act.phase = 'recover';
  act.releasedAt = ctx.time;
  act.until = ctx.time + spell.args.missExposed;
}

const cool = (ctx, a, spell) => {
  if (!ctx.state.freeCasts) a.cd[spell.id] = { readyAt: ctx.time + spell.cd, dur: spell.cd };
};

function squeeze(ctx, a, spell, act) {
  const victim = byId(ctx, a.hold.otherId);
  const n = a.hold.squeezes + 1;
  const damage = spell.damage + (n - 1) * spell.args.damageStep;
  both(ctx, a, { squeezes: n, lastSqueeze: ctx.time });
  act.next += spell.args.every;
  send(ctx, 'hold.squeeze', event(a, { n, damage }));
  ctx.hit({
    src: a.id, victim: victim.id, spell: spell.id, cast: act.serial, cls: 'spell', element: null, sheath: null,
    tags: ['impact', 'squeeze'], damage, heal: 0, poise: spell.poise, prime: null, push: null, x: victim.x,
    y: victim.y + victim.h * 0.6, z: victim.z, echo: false, side: a.side,
  });
}

/** One tick of a hold that is running. */
export function runHold(ctx, a, spell, act) {
  const hold = a.hold;
  if (!hold) return ctx.finishCast(a, 'done');
  if (hold.phase === 'strike') {
    lunge(ctx, a, spell, act);
    if (ctx.time >= hold.until - EPS) wind(ctx, a, spell, act);
    return;
  }
  if (hold.phase === 'wind') {
    if (ctx.time < hold.until - EPS) return;
    const victim = byId(ctx, hold.otherId);
    const max = spell.args.maxHoldBy[victim.kind] ?? spell.args.maxHold;
    both(ctx, a, { phase: 'hold', t0: ctx.time, until: ctx.time + max });
    act.next = ctx.time + spell.args.every;
    return;
  }
  if (hold.phase === 'hold') {
    if (ctx.time >= act.next - EPS && ctx.time <= hold.until + EPS) squeeze(ctx, a, spell, act);
    if (ctx.time >= hold.until - EPS) return releaseHold(ctx, a);
    if (ctx.state.freeCasts) return;
    if (a.mana < spell.manaPerS * DT) return releaseHold(ctx, a, 'dry');
    a.mana -= spell.manaPerS * DT;
    return;
  }
  if (ctx.time >= hold.until - EPS) {
    a.hold = null;
    removeStatus(ctx, a, 'holding', 'released');
    ctx.finishCast(a, 'done');
  }
}

/** Frees the victim after a moment; `after` of 0 frees him at once. */
function letGo(ctx, victim, after) {
  if (!victim?.hold) return;
  const hold = victim.hold;
  later(ctx, after, () => {
    if (victim.hold !== hold) return;
    victim.hold = null;
    removeStatus(ctx, victim, 'bound', 'released');
  });
}

/**
 * Ends the hold `a` is part of. `why`: undefined (let go), 'dry', 'torn' (she is staggered), 'dead'
 * or 'shattered' (the end of the one held).
 */
export function releaseHold(ctx, a, why) {
  if (!a.hold) return;
  const holder = a.hold.role === 'holder' ? a : byId(ctx, a.hold.otherId);
  if (!holder?.hold || holder.hold.phase === 'release' || holder.hold.phase === 'torn') {
    if (why === 'dead') letGo(ctx, a, 0);
    return;
  }
  const spell = ctx.data.spells.constrict;
  const victim = byId(ctx, holder.hold.otherId);
  const striking = holder.hold.phase === 'strike';
  const torn = why === 'torn' || (why === 'dead' && a === holder);
  cool(ctx, holder, spell);
  send(ctx, torn ? 'hold.torn' : 'hold.release', event(holder, why ? { why } : {}));
  if (!striking) letGo(ctx, victim, torn || why === 'dead' || why === 'shattered' ? 0 : FREE_AFTER);
  if (torn) {
    removeStatus(ctx, holder, 'holding', 'released');
    const hold = view('holder', holder.hold.otherId, 'torn', ctx.time, ctx.time + RELEASE.torn, holder.hold.squeezes, holder.hold.lastSqueeze);
    holder.hold = hold;
    later(ctx, RELEASE.torn, () => {
      if (holder.hold === hold) holder.hold = null;
    });
    const away = victim ? Math.atan2(holder.x - victim.x, holder.z - victim.z) : holder.yaw + Math.PI;
    const push = pushSpeed(ctx, THROWN);
    holder.sim.push = { x: Math.sin(away) * push, z: Math.cos(away) * push };
    return;
  }
  Object.assign(holder.hold, { phase: 'release', t0: ctx.time, until: ctx.time + (RELEASE[why] ?? RELEASE.release) });
  if (victim?.hold) Object.assign(victim.hold, { phase: 'release', t0: ctx.time, until: holder.hold.until });
}
