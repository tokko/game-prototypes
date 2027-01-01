// The dev operations of ARCHITECTURE.md 6 (scenes and tests). `ritual` belongs to the ritual system.
import { byId } from './targeting.js';
import { makeActor, setElement } from './actors.js';
import { addStatus, clearStatuses } from './statuses.js';

function place(ctx, a, x, z) {
  const y = ctx.world.groundY(x, z);
  Object.assign(a, { x, z, y, px: x, py: y, pz: z });
}

const OPS = {
  spawn(ctx, args) {
    ctx.state.actors.push(makeActor(ctx, args.kind, args.x, args.z, args));
  },
  remove(ctx, args) {
    for (const a of ctx.state.actors.filter((x) => x.id === args.actor || x.side === args.side)) ctx.removeActor(a);
  },
  set(ctx, args, a) {
    if (args.clear) clearStatuses(ctx, a, 'dev');
    for (const key of ['hp', 'mana', 'yaw', 'coin', 'down']) if (args[key] !== undefined) a[key] = args[key];
    if (args.ward !== undefined) a.ward.v = Math.min(args.ward, a.ward.max);
    if (args.element) setElement(a, args.element);
    if (args.x !== undefined) place(ctx, a, args.x, args.z);
    if (args.yaw !== undefined) a.pyaw = args.yaw;
    if (args.afterglow) a.afterglow = { element: args.afterglow, until: ctx.time + ctx.tune.afterglow.dur };
    if (args.cadence !== undefined) a.cadence = { steps: args.cadence, until: ctx.time + ctx.tune.cadence.fade };
  },
  prime(ctx, args, a) {
    addStatus(ctx, a, args.status, { stacks: args.stacks, dur: args.dur, owner: args.owner ?? ctx.state.controlled });
  },
  teleport(ctx, args, a) {
    place(ctx, a, args.x, args.z);
    a.airborne = false;
    Object.assign(a.sim, { dash: null, goal: null, path: null, lift: null, vel: { x: 0, z: 0 }, push: { x: 0, z: 0 } });
    if (args.yaw !== undefined) a.yaw = a.pyaw = a.moveYaw = args.yaw;
  },
  shift(ctx, args, a) {
    setElement(a, args.element);
  },
  cooldowns(ctx, args) {
    ctx.state.freeCasts = !!args.off;
    if (args.off) for (const a of ctx.state.actors) a.cd = {};
  },
  anchor(ctx, args) {
    ctx.breakAnchor(args.id, args.broken ?? true);
  },
  mode(ctx, args) {
    ctx.state.mode = args.mode ?? null;
  },
  ai(ctx, args) {
    ctx.state.aiOn = !!args.on;
    if (args.on) return;
    // Nobody keeps doing what his brain last told him to.
    for (const a of ctx.state.actors) {
      if (a.id !== ctx.state.controlled) Object.assign(a.sim, { input: { x: 0, z: 0 }, basicOn: false });
    }
  },
  immortal(ctx, args) {
    for (const a of ctx.state.actors) {
      if (!(args.actor === undefined ? a.side === 'ashen' : a.id === args.actor)) continue;
      a.sim.immortal = args.on ?? true;
      a.sim.steady = a.sim.immortal && !!args.steady;
    }
  },
};

const NEEDS_ACTOR = ['set', 'prime', 'teleport', 'shift'];

export function devOp(ctx, c) {
  const args = c.args ?? {};
  const a = byId(ctx, args.actor ?? c.actor ?? ctx.state.controlled);
  if (NEEDS_ACTOR.includes(c.op) && !a) return;
  OPS[c.op]?.(ctx, args, a);
}
