// The commands of ARCHITECTURE.md 6. Systems get each one first; dev commands are in dev.js.
import { send } from './state.js';
import { byId, standing, yawTo } from './targeting.js';
import { endHeld, requestCast } from './casts.js';
import { startShift } from './resources.js';
import { setWard } from './wards.js';
import { addOrder, clearOrders } from './orders.js';
import { devOp } from './dev.js';

const actorOf = (ctx, c) => byId(ctx, c.actor ?? ctx.state.controlled);

/** A direct movement or cast command of the player takes over from queued orders. */
function takeOver(ctx, c, a) {
  if (a.orders.length && !c.byAi) clearOrders(ctx, a);
}

export function select(ctx, id, why) {
  const { state } = ctx;
  const a = byId(ctx, id);
  if (!a || a.side !== 'party' || !standing(a) || id === state.controlled) return;
  const from = state.controlled;
  const before = byId(ctx, from);
  if (before) Object.assign(before.sim, { input: { x: 0, z: 0 }, basicOn: false });
  state.controlled = id;
  // A held ward is let go with the character.
  if (before?.sim.wardKey) {
    before.sim.wardKey = false;
    setWard(ctx, before, false);
  }
  a.sim.goal = null;
  a.sim.input = { x: 0, z: 0 };
  send(ctx, 'control', { actor: id, from, why });
}

const RUN = {
  move(ctx, c, a) {
    if (c.x || c.z) takeOver(ctx, c, a);
    else if (a.orders.length) return;
    a.sim.input = { x: c.x, z: c.z };
  },
  aim(ctx, c, a) {
    a.sim.aim = { x: c.x, y: c.y, z: c.z, target: c.target ?? 0 };
    if (a.act?.phase === 'hold') Object.assign(a.act, { x: c.x, z: c.z, targetId: c.target || a.act.targetId });
  },
  cast(ctx, c, a) {
    takeOver(ctx, c, a);
    requestCast(ctx, a, { slot: c.slot, x: c.x, z: c.z, yaw: c.yaw, target: c.target ?? 0 });
  },
  castEnd(ctx, c, a) {
    endHeld(ctx, a, c.slot, c.cancel);
  },
  basic(ctx, c, a) {
    if (c.on) takeOver(ctx, c, a);
    a.sim.basicOn = c.on;
  },
  callBulwark(ctx, c) {
    const borran = ctx.state.actors.find((x) => x.kind === 'minotaur');
    if (!borran) return;
    // The ward his own brain is charging gives way; the player's own key on him does not.
    if (borran.id !== ctx.state.controlled) setWard(ctx, borran, false);
    requestCast(ctx, borran, { slot: 'sig', x: c.x, z: c.z, yaw: c.yaw ?? yawTo(borran, c), target: 0 });
  },
  shift(ctx, c, a) {
    startShift(ctx, a, c.element);
  },
  ward(ctx, c, a) {
    // The player's key stays down until it is lifted; a brain says what it wants each time.
    a.sim.wardKey = c.on && !c.byAi;
    setWard(ctx, a, c.on);
  },
  select(ctx, c) {
    select(ctx, c.actor, 'select');
  },
  pause(ctx, c) {
    const on = c.on ?? !ctx.state.paused;
    if (on === ctx.state.paused) return;
    ctx.state.paused = on;
    send(ctx, on ? 'pause' : 'resume', {});
  },
  order(ctx, c, a) {
    addOrder(ctx, a, c.order, c.replace);
  },
  orderClear(ctx, c, a) {
    clearOrders(ctx, a, c.index);
  },
  restart(ctx) {
    ctx.restart();
  },
  dev: (ctx, c) => devOp(ctx, c),
  interact(ctx) {
    ctx.rest();
  },
  stance() {},
  inscribe() {},
  stroke() {},
};

export function applyCommand(ctx, c) {
  if (c.type === 'dev' && !ctx.dev) return;
  for (const system of ctx.systems) if (system.command?.(ctx, c)) return;
  const a = actorOf(ctx, c);
  if (!a && c.type !== 'dev' && c.type !== 'pause' && c.type !== 'restart') return;
  RUN[c.type]?.(ctx, c, a);
}
