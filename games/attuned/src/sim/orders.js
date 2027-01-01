// Up to three orders per character (TECH 15), given while paused or running.
import { send } from './state.js';
import { byId, distance, standing } from './targeting.js';
import { spellFor } from './actors.js';
import { endHeld, refusal, requestCast } from './casts.js';
import { startShift } from './resources.js';
import { blocked } from './statuses.js';
import { setWard, wardRefusal } from './wards.js';

const ARRIVED = 0.3;
/** Own steps that bring a walker no nearer by this much are standing still. */
const HEADWAY = 0.1;

const event = (ctx, type, a, order, why) =>
  send(ctx, type, why ? { actor: a.id, index: 0, order, why } : { actor: a.id, index: 0, order });

export function addOrder(ctx, a, order, replace) {
  if (!a || a.side !== 'party') return;
  if (replace) clearOrders(ctx, a);
  if (a.orders.length >= ctx.tune.pause.maxOrders) return;
  a.orders.push({ ...order });
  send(ctx, 'order.add', { actor: a.id, index: a.orders.length - 1, order });
}

export function clearOrders(ctx, a, index) {
  const at = index === undefined ? a.orders.map((_, i) => i).reverse() : [index];
  for (const i of at) {
    const [order] = a.orders.splice(i, 1);
    if (order) send(ctx, 'order.drop', { actor: a.id, index: i, order, why: 'cleared' });
  }
  a.sim.goal = null;
  a.sim.input = { x: 0, z: 0 };
  Object.assign(a.sim, { running: null, waiting: null, stood: null });
}

function finish(ctx, a, why) {
  const order = a.orders.shift();
  Object.assign(a.sim, { running: null, waiting: null, stood: null });
  a.sim.input = { x: 0, z: 0 };
  event(ctx, why ? 'order.drop' : 'order.done', a, order, why);
}

/** Steps towards a point; true once there. */
function walkTo(a, x, z, near) {
  const d = Math.hypot(x - a.x, z - a.z);
  if (d <= near) {
    a.sim.input = { x: 0, z: 0 };
    return true;
  }
  a.sim.input = { x: (x - a.x) / d, z: (z - a.z) / d };
  return false;
}

/** How long a queued hold spell is held, since no finger is on it. */
function heldDone(ctx, a, spell, running, order) {
  const t = ctx.time - running.since;
  if (spell.id === 'eclipse') return t >= spell.cast + ctx.tune.hold.eclipseQueued;
  if (spell.id === 'stillpoint') return t >= spell.cast + ctx.tune.hold.stillpointQueued;
  if (spell.id === 'riptide') return !order.ride;
  const ally = byId(ctx, a.act?.targetId);
  return !ally || ally.mana >= ally.manaMax || t >= spell.cast + ctx.tune.hold.pourMax;
}

/** An order that cannot run waits a second and is then dropped. */
function wait(ctx, a, order, why) {
  a.sim.waiting ??= ctx.time;
  if (ctx.time - a.sim.waiting >= ctx.tune.pause.orderWait) finish(ctx, a, why);
}

/**
 * A walk that gets nowhere waits and is dropped. Measured against where he last got on, so that a
 * target that backs off does not count against him.
 */
function headway(ctx, a, order, to) {
  const from = a.sim.stood;
  if (from && distance(from, to) - distance(a, to) < HEADWAY) return wait(ctx, a, order, 'blocked');
  Object.assign(a.sim, { stood: { x: a.x, z: a.z }, waiting: null });
}

function castOrder(ctx, a, order) {
  let running = a.sim.running;
  if (running) {
    const spell = ctx.data.spells[running.spell];
    if (spell.input === 'hold' && !running.ended && heldDone(ctx, a, spell, running, order)) {
      running.ended = true;
      endHeld(ctx, a, running.slot);
    }
    if (a.act?.serial !== running.serial || a.act.phase === 'recover') finish(ctx, a);
    return;
  }
  const slot = order.slot ?? 'sig';
  const wanted = order.spell ? ctx.data.spells[order.spell] : null;
  if (wanted && a.kind === 'wolf' && wanted.element !== a.element) return startShift(ctx, a, wanted.element);
  const spell = ctx.data.spells[spellFor(ctx, a, slot)];
  const target = byId(ctx, order.targetId);
  if (order.targetId && (!target || !standing(target))) return wait(ctx, a, order, 'target');
  const aim = { slot, x: target?.x ?? order.x ?? a.x, z: target?.z ?? order.z ?? a.z, target: order.targetId ?? 0, yaw: order.yaw };
  // The ward a companion was charging on his own gives way to what he is now told to cast.
  if (a.id !== ctx.state.controlled) setWard(ctx, a, false);
  const reason = refusal(ctx, a, spell) ?? ctx.kinds[spell.kind].plan(ctx, a, spell, aim).reason;
  if (reason) return wait(ctx, a, order, reason);
  a.sim.waiting = null;
  requestCast(ctx, a, aim);
  if (!a.act) return finish(ctx, a);
  a.sim.running = { spell: spell.id, serial: a.act.serial, slot, since: ctx.time, ended: false };
}

function attack(ctx, a, order) {
  const target = byId(ctx, order.targetId);
  if (!target || !standing(target)) {
    a.sim.basicOn = false;
    return finish(ctx, a);
  }
  const spell = ctx.data.spells[ctx.data.actors[a.kind].basic];
  const near = distance(a, target) <= spell.range * 0.8 + target.r;
  walkTo(a, target.x, target.z, near ? Infinity : 0);
  a.targetId = target.id;
  a.sim.basicOn = near;
  a.sim.aim = { x: target.x, y: target.y, z: target.z, target: target.id };
  // Time in which he may not move at all does not count against him.
  if (near || blocked(ctx, a, 'move')) Object.assign(a.sim, { stood: null, waiting: null });
  else headway(ctx, a, order, target);
}

const RUN = {
  move(ctx, a, order) {
    if (walkTo(a, order.x, order.z, ARRIVED)) return finish(ctx, a);
    headway(ctx, a, order, order);
  },
  hold(ctx, a) {
    a.sim.input = { x: 0, z: 0 };
  },
  attack,
  cast: castOrder,
  shift(ctx, a, order) {
    startShift(ctx, a, order.element);
    finish(ctx, a);
  },
  ward(ctx, a, order) {
    if (a.ward.v >= a.ward.max - 1e-6 || a.mana <= 0) {
      setWard(ctx, a, false);
      return finish(ctx, a);
    }
    // A broken ward is waited for; anything else that bars it drops the order in time.
    if (ctx.time < a.ward.lockUntil) return;
    const why = wardRefusal(ctx, a);
    if (why) return wait(ctx, a, order, why);
    a.sim.waiting = null;
    setWard(ctx, a, true);
  },
};

export function runOrders(ctx) {
  for (const a of ctx.state.actors) {
    if (a.side === 'party' && a.orders.length && standing(a)) RUN[a.orders[0].kind](ctx, a, a.orders[0]);
  }
}
