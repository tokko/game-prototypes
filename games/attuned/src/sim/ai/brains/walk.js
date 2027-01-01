// How a companion gets about: his place beside the march, out of the camera's line, round walls and
// boulders, and off the ground a blow is coming down on.
import { angleDelta, wrapAngle } from '../../../core/math.js';
import { contains } from '../../../core/shapes.js';
import { byId, distance, standing } from '../../targeting.js';
import { walk } from '../slice.js';

export const party = (ctx) => ctx.state.actors.filter((p) => p.side === 'party' && standing(p));

const stop = { type: 'move', x: 0, z: 0 };
// Metres right of the march and behind the leader: beside him, where they are in the picture and nobody
// is between him and the camera.
const FORMATION = { minotaur: [-3.1, -1], naga: [4.4, -0.2], heron: [-5.4, -0.6], wolf: [4.4, 1.2] };
// In a fight they give him the front.
const BATTLE = { minotaur: [-2.9, 0.4], naga: [2.9, 1.2], heron: [-3.9, 2.9], wolf: [3.4, 2.6] };
const LANE = 1.9;
const LANE_BACK = 11;
const APART = 0.7;
const FAR = 24;
const FEEL = 2.4;
const TURNS = [0.7, 1.4, 2.1, 2.7];

/** Nothing a body of this size would run into on the way. The ray rides above the ground by its own width. */
const clear = (ctx, a, p) => {
  const lift = a.r + 0.4;
  return !ctx.world.segmentHit(a.x, ctx.world.groundY(a.x, a.z) + lift, a.z, p.x, ctx.world.groundY(p.x, p.z) + lift, p.z, a.r);
};

/**
 * The way the party is marching, which is where the camera looks: it follows a walk forward and
 * ignores a step back, until the other way has been kept up for a while.
 */
function marchYaw(ctx, leader) {
  const march = (ctx.state.march ??= { yaw: leader.yaw, off: null, tick: -1 });
  if (march.tick === ctx.state.tick) return march.yaw;
  march.tick = ctx.state.tick;
  if (!(leader.speed > 1)) {
    march.off = null;
    return march.yaw;
  }
  const turn = angleDelta(march.yaw, leader.moveYaw);
  if (Math.abs(turn) < 1.1) {
    march.yaw = wrapAngle(march.yaw + turn * 0.12);
    march.off = null;
  } else if (ctx.time - (march.off ??= ctx.time) > 1.8) march.yaw = leader.moveYaw;
  return march.yaw;
}

/** Her place beside the leader, drawn in towards him where a wall or water takes it away. */
export function station(ctx, a, leader) {
  const yaw = marchYaw(ctx, leader);
  const [side, back] = ((a.sim.brain.since ?? null) === null ? FORMATION : BATTLE)[a.kind];
  let at = leader;
  for (const k of [1, 0.65, 0.4]) {
    at = {
      x: leader.x - (Math.cos(yaw) * side + Math.sin(yaw) * back) * k,
      z: leader.z + (Math.sin(yaw) * side - Math.cos(yaw) * back) * k,
    };
    const out = ctx.world.resolveCircle(at.x, at.z, a.r, ctx.world.groundY(at.x, at.z));
    if (Math.hypot(out.x - at.x, out.z - at.z) < 0.1 && ctx.canStand(at.x, at.z, a) &&
      clear(ctx, { x: leader.x, z: leader.z, r: a.r }, at)) break;
  }
  return at;
}

/** Ahead of her place on the march: she lets the leader come up instead of walking back to it. */
export function ahead(ctx, a, leader, place) {
  const yaw = marchYaw(ctx, leader);
  const x = a.x - place.x;
  const z = a.z - place.z;
  const along = x * Math.sin(yaw) + z * Math.cos(yaw);
  return along > 0.3 && along < 8 && Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)) < 2.5;
}

/** Where a body standing between the leader and the camera, or in his aim, should step to. */
export function outOfTheWay(ctx, a, leader) {
  const yaws = [marchYaw(ctx, leader) + Math.PI];
  const aim = leader.sim.aim;
  if (aim && leader.sim.basicOn) yaws.push(Math.atan2(aim.x - leader.x, aim.z - leader.z));
  for (const yaw of yaws) {
    const along = (a.x - leader.x) * Math.sin(yaw) + (a.z - leader.z) * Math.cos(yaw);
    const across = (a.x - leader.x) * Math.cos(yaw) - (a.z - leader.z) * Math.sin(yaw);
    if (along <= 0.3 || along >= LANE_BACK || Math.abs(across) >= LANE) continue;
    // Out on the side she is on; across to the other where a wall leaves no room.
    const near = across === 0 ? Math.sign(-FORMATION[a.kind][0]) : Math.sign(across);
    for (const sign of [near, -near]) {
      const step = sign * (LANE + 1) - across;
      const to = { x: a.x + Math.cos(yaw) * step, z: a.z - Math.sin(yaw) * step };
      if (ctx.canStand(to.x, to.z, a) && clear(ctx, a, to)) return to;
    }
  }
  return null;
}

/** The leader's last steps, to follow him round a wall. */
export function trail(ctx, leader) {
  const steps = (ctx.state.trail ??= []);
  const last = steps.at(-1);
  if (!last || Math.hypot(leader.x - last.x, leader.z - last.z) > 1.2) {
    steps.push({ x: leader.x, z: leader.z });
    if (steps.length > 40) steps.shift();
  }
  return steps;
}


export function around(ctx, a, leader, goal) {
  const steps = trail(ctx, leader);
  if (distance(a, goal) < 2 || clear(ctx, a, goal)) return goal;
  for (let i = steps.length - 1; i >= 0; i--) {
    if (clear(ctx, a, steps[i]) && Math.hypot(steps[i].x - a.x, steps[i].z - a.z) > 1) return steps[i];
  }
  return goal;
}

const open = (ctx, a, yaw, len) => {
  const x = a.x + Math.sin(yaw) * len;
  const z = a.z + Math.cos(yaw) * len;
  return ctx.canStand(x, z, a) && clear(ctx, a, { x, z });
};

/** The way to walk for a heading: round whatever stands in it, keeping to the side once chosen. */
function feel(ctx, a, yaw, len) {
  const brain = a.sim.brain;
  // A second of walking that got nowhere: off to one side for a while, then the other.
  const mark = brain.mark;
  if (!mark || ctx.time - mark.t >= 1 || ctx.time < mark.t) {
    if (mark && mark.going && Math.hypot(a.x - mark.x, a.z - mark.z) < 1.5) {
      brain.side = -(brain.side || 1);
      brain.detour = { yaw: yaw + brain.side * 1.9, until: ctx.time + 1 };
    }
    brain.mark = { x: a.x, z: a.z, t: ctx.time, going: len >= FEEL };
  }
  if (brain.detour && ctx.time < brain.detour.until) return brain.detour.yaw;
  if (open(ctx, a, yaw, len)) return yaw;
  const side = brain.side || 1;
  for (const turn of TURNS) {
    for (const way of [side, -side]) {
      if (!open(ctx, a, yaw + turn * way, len)) continue;
      brain.side = way;
      return yaw + turn * way;
    }
  }
  return yaw;
}

/** The move command towards `goal`, giving every other body of the party its room. */
export function step(ctx, a, goal) {
  const gap = goal ? Math.hypot(goal.x - a.x, goal.z - a.z) : 0;
  a.sim.brain.moving = gap > (a.sim.brain.moving ? 0.4 : 1);
  let x = 0;
  let z = 0;
  if (a.sim.brain.moving) {
    const yaw = feel(ctx, a, Math.atan2(goal.x - a.x, goal.z - a.z), Math.min(FEEL, gap));
    x = Math.sin(yaw);
    z = Math.cos(yaw);
  }
  for (const o of party(ctx)) {
    if (o === a) continue;
    const d = distance(a, o);
    const room = a.r + o.r + APART;
    if (d >= room) continue;
    const push = (1.6 * (room - d)) / room;
    x += d > 0.01 ? ((a.x - o.x) / d) * push : Math.cos(a.id) * push;
    z += d > 0.01 ? ((a.z - o.z) / d) * push : Math.sin(a.id) * push;
  }
  return Math.hypot(x, z) < 0.15 ? stop : walk(a, a.x + x, a.z + z);
}

/** The way out of a rite that is gathering or of a heavy blow being wound up. */
export function dodge(ctx, a) {
  const shapes = [...(ctx.state.footprints ?? [])];
  for (const tell of ctx.state.tells.values()) {
    if (tell.heavy && byId(ctx, tell.actorId)?.side === 'ashen' && tell.shape.type === 'disc') shapes.push(tell.shape);
  }
  for (const shape of shapes) {
    if (!contains(shape, a.x, a.z, a.r + 0.2)) continue;
    const c = centreOf(shape);
    const d = Math.hypot(a.x - c.x, a.z - c.z);
    return d > 0.1 ? { x: a.x + ((a.x - c.x) / d) * 3, z: a.z + ((a.z - c.z) / d) * 3 } : { x: a.x + 3, z: a.z };
  }
  return null;
}

function centreOf(s) {
  if (s.type === 'disc') return s;
  if (s.type === 'multi') return centreOf(s.items[s.items.length >> 1]);
  if (s.type === 'capsule') return { x: (s.ax + s.bx) / 2, z: (s.az + s.bz) / 2 };
  let x = 0;
  let z = 0;
  for (let i = 0; i < s.pts.length; i += 2) {
    x += s.pts[i];
    z += s.pts[i + 1];
  }
  return { x: (x * 2) / s.pts.length, z: (z * 2) / s.pts.length };
}

/** Behind the leader again when the way is lost for good. */
export function catchUp(ctx, a, leader) {
  if (distance(a, leader) <= FAR) return;
  const back = station(ctx, a, leader);
  if (ctx.canStand(back.x, back.z, a)) {
    Object.assign(a, { x: back.x, z: back.z, px: back.x, pz: back.z, y: ctx.world.groundY(back.x, back.z) });
  }
}
