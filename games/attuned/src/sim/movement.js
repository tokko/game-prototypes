// Walking, swimming, pushes, lifts and the soft push of bodies against each other.
import { DT } from '../core/constants.js';
import { angleDelta, clamp, wrapAngle } from '../core/math.js';
import { standing, yawTo } from './targeting.js';
import { blocked, has } from './statuses.js';
import { dashStep } from './kinds/index.js';
import { deep } from './mobility.js';
import { breakCast, isDash } from './casts.js';
import { setWard } from './wards.js';

const ICE_GRIP = 0.04;
const CATCH_UP = 0.35;           // of her speed, for a companion who has fallen behind on the march

/** Metres a second this actor walks at now. A shift never slows anyone [U]. */
export function speedOf(ctx, a) {
  if (a.swimming) return ctx.tune.move.swim;
  let slow = ctx.time < a.sim.slowUntil ? a.sim.slow : 0;
  let haste = 0;
  for (const s of a.statuses) {
    const def = ctx.data.statuses[s.id];
    slow += def.slow * s.stacks;
    haste += def.haste ?? 0;
  }
  if (a.ai && a.sim.brain?.hurry) haste += CATCH_UP;
  return ctx.data.actors[a.kind].run * (1 - Math.min(0.9, slow)) * (1 + haste);
}

/** Casts that keep the caster where he stands, as does a tell that marks a line from him. */
const rooting = (ctx, a) => !!a.act?.spell && (a.act.phase === 'tell' || a.act.phase === 'hold') &&
  (!!a.act.lane || ctx.data.spells[a.act.spell].rootsCaster || ctx.data.spells[a.act.spell].kind === 'strike');

function canWalk(ctx, a) {
  if (blocked(ctx, a, 'move') || a.hold || a.ritual || a.act?.kind === 'stagger' || rooting(ctx, a)) return false;
  const stutter = ctx.data.statuses.charge.stutter;
  const charge = has(a, 'charge');
  return !charge || (ctx.time - charge.t0) % stutter.every >= stutter.dur;
}

/** Moves towards (x, z) as far as walls and ground allow; `wet` lets a push throw into water. */
export function tryStep(ctx, a, x, z, wet = false) {
  const out = ctx.world.resolveCircle(x, z, a.r, ctx.world.groundY(a.x, a.z) + 0.05);
  const fine = (px, pz) => ctx.canStand(px, pz, a) ||
    ((a.swimming || wet) && ctx.world.waterDepth(px, pz) > 0) || !ctx.canStand(a.x, a.z, a) && !a.swimming;
  if (fine(out.x, out.z)) {
    a.x = out.x;
    a.z = out.z;
  } else if (fine(out.x, a.z)) a.x = out.x;
  else if (fine(a.x, out.z)) a.z = out.z;
}

function wanted(ctx, a) {
  let { x, z } = a.sim.input;
  if (a.swimming && (a.ai || (!x && !z))) {
    const shore = ctx.world.nearestShore(a.x, a.z);
    const d = Math.hypot(shore.x - a.x, shore.z - a.z);
    if (d > 0.05) [x, z] = [(shore.x - a.x) / d, (shore.z - a.z) / d];
  }
  if (!x && !z) return { x: 0, z: 0 };
  if (!canWalk(ctx, a)) return { x: 0, z: 0 };
  const length = Math.max(1, Math.hypot(x, z));
  const speed = speedOf(ctx, a);
  return { x: (x / length) * speed, z: (z / length) * speed };
}

function walk(ctx, a) {
  const want = wanted(ctx, a);
  const vel = a.sim.vel;
  const grip = a.sim.slip ? ICE_GRIP : 1;
  vel.x += (want.x - vel.x) * grip;
  vel.z += (want.z - vel.z) * grip;
  if (Math.hypot(vel.x, vel.z) < 0.01) {
    vel.x = 0;
    vel.z = 0;
    return;
  }
  tryStep(ctx, a, a.x + vel.x * DT, a.z + vel.z * DT);
}

/** Knock and pull as a speed that friction takes away, walked in short steps so that no wall is jumped. */
function shove(ctx, a) {
  const push = a.sim.push;
  // Whoever holds or is held stays put; a hold torn from her throws her.
  if (Math.hypot(push.x, push.z) < 0.05 || (a.hold && a.hold.phase !== 'torn')) {
    push.x = 0;
    push.z = 0;
    return;
  }
  const steps = Math.ceil((Math.hypot(push.x, push.z) * DT) / ctx.tune.move.step);
  for (let i = 0; i < steps; i++) {
    tryStep(ctx, a, a.x + (push.x * DT) / steps, a.z + (push.z * DT) / steps, a.side === 'party');
  }
  const keep = Math.exp(-ctx.tune.combat.friction * DT);
  push.x *= keep;
  push.z *= keep;
}

function turn(ctx, a, moved) {
  const act = a.act;
  if (act?.spell && (act.phase === 'tell' || act.phase === 'hold')) {
    if (Math.hypot(act.x - a.x, act.z - a.z) > 0.05) a.yaw = act.phase === 'tell' ? act.yaw : yawTo(a, act);
    return;
  }
  let want = null;
  if (moved) want = a.moveYaw;
  else if (a.sim.basicOn && a.sim.aim) want = yawTo(a, a.sim.aim);
  if (want === null || a.hold) return;
  const most = ctx.data.actors[a.kind].turn * DT;
  a.yaw = wrapAngle(a.yaw + clamp(angleDelta(a.yaw, want), -most, most));
}

/** A swimmer can neither cast nor commit. */
function goUnder(ctx, a) {
  setWard(ctx, a, false);
  if (a.act?.spell && !isDash(ctx.data.spells[a.act.spell])) breakCast(ctx, a);
}

/** Water under the feet, whether he swims, and the height he is drawn at. */
function settle(ctx, a) {
  const water = ctx.world.waterDepth(a.x, a.z);
  const ground = ctx.world.groundY(a.x, a.z);
  const swimming = a.kind !== 'naga' && !a.airborne && !a.sim.dash && deep(ctx, a.x, a.z);
  if (swimming && !a.swimming) goUnder(ctx, a);
  a.swimming = swimming;
  a.water = water;
  if (a.sim.dash || a.airborne) return;
  const afloat = swimming || (a.kind === 'naga' && water > ctx.tune.move.maxWade);
  if (ctx.onIce(a.x, a.z)) a.y = ground + water;
  else a.y = afloat ? ground + water - Math.min(water, a.h * (a.kind === 'naga' ? 0.3 : 0.55)) : ground;
}

function lift(ctx, a) {
  const up = a.sim.lift;
  const k = (ctx.time - up.t0) / up.dur;
  if (k >= 1) {
    a.sim.lift = null;
    a.airborne = false;
    return;
  }
  a.airborne = true;
  a.y = ctx.world.groundY(a.x, a.z) + 4 * k * (1 - k) * up.h;
}

export function move(ctx, a) {
  const { x, z } = a;
  if (!standing(a)) {
    a.speed = 0;
    return;
  }
  if (a.sim.dash) dashStep(ctx, a);
  else {
    shove(ctx, a);
    if (a.sim.lift) lift(ctx, a);
    else if (a.airborne) a.airborne = false;
    if (!a.airborne) walk(ctx, a);
  }
  const dx = a.x - x;
  const dz = a.z - z;
  a.speed = Math.hypot(dx, dz) / DT;
  const moved = a.speed > 0.5 && !a.sim.dash && (a.sim.vel.x || a.sim.vel.z);
  if (moved) a.moveYaw = Math.atan2(a.sim.vel.x, a.sim.vel.z);
  else if (a.sim.dash) a.moveYaw = a.sim.dash.yaw;
  turn(ctx, a, moved);
  settle(ctx, a);
}

const fixed = (a) => a.sim.steady || a.hold || a.kind === 'anchor';

/** Bodies give way to each other softly; who holds or is held gives no way at all. */
export function separate(ctx) {
  const actors = ctx.state.actors.filter((a) => standing(a) && !a.airborne && !a.sim.dash);
  const share = ctx.tune.combat.softPush * DT;
  for (let i = 0; i < actors.length; i++) {
    for (let j = i + 1; j < actors.length; j++) {
      const a = actors[i];
      const b = actors[j];
      if (a.hold && a.hold.otherId === b.id) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const reach = a.r + b.r;
      if (Math.abs(dx) >= reach || Math.abs(dz) >= reach) continue;
      const d = Math.hypot(dx, dz);
      if (d >= reach) continue;
      const nx = d > 1e-6 ? dx / d : 1;
      const nz = d > 1e-6 ? dz / d : 0;
      const out = (reach - d) * share;
      const wa = fixed(a) ? 0 : fixed(b) ? 1 : 0.5;
      const wb = fixed(b) ? 0 : fixed(a) ? 1 : 0.5;
      if (wa) tryStep(ctx, a, a.x - nx * out * wa, a.z - nz * out * wa);
      if (wb) tryStep(ctx, b, b.x + nx * out * wb, b.z + nz * out * wb);
    }
  }
}
