// Eclipse: a held beam that grows wider and worse.
import { clamp, lerp } from '../../core/math.js';
import { EPS } from '../state.js';
import { callOff } from '../casts.js';
import { along, capsule, enemiesOf, facing, inShape } from '../targeting.js';
import { chest, marked, preview, strike, touch } from './common.js';

export const kind = 'beam';

/** Where a beam from `a` along `yaw` ends: its reach, or the first solid. */
function reach(ctx, a, spell, yaw) {
  const far = along(a, yaw, spell.range);
  const y = chest(a);
  const wall = ctx.world.segmentHit(a.x, y, a.z, far.x, y, far.z, 0);
  return wall ? along(a, yaw, spell.range * wall.t) : far;
}

export function plan(ctx, a, spell, aim) {
  const shape = capsule(a, reach(ctx, a, spell, facing(a, aim)), spell.args.wMax / 2);
  return preview(a, spell, { shape, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  if (act.cancel) return callOff(ctx, a, spell);
  act.phase = 'hold';
  act.until = ctx.time + spell.args.dur;
  const to = reach(ctx, a, spell, act.yaw);
  act.beam = ctx.spawnBeam({ spell: spell.id, cast: act.serial, owner: a.id, from: { x: a.x, y: chest(a), z: a.z }, to: { ...to, y: chest(a) } });
  act.next = ctx.time;
}

export function run(ctx, a, spell, act, dt) {
  const { dur, minDur, every, damageMax, w, wMax } = spell.args;
  const held = ctx.time - act.releasedAt;
  if ((act.ended && held >= minDur - EPS) || held >= dur - EPS) return ctx.finishCast(a, 'done');
  if (!ctx.state.freeCasts) {
    if (a.mana < spell.manaPerS * dt) return ctx.finishCast(a, 'dry');
    a.mana -= spell.manaPerS * dt;
  }
  const t = clamp(held / dur, 0, 1);
  a.yaw = facing(a, act);
  const to = reach(ctx, a, spell, a.yaw);
  Object.assign(act.beam, { ax: a.x, ay: chest(a), az: a.z, bx: to.x, by: chest(a), bz: to.z, ramp: t });
  if (ctx.time < act.next - EPS) return;
  act.next += every;
  const shape = capsule(a, to, lerp(w, wMax, t) / 2);
  const blow = { damage: lerp(spell.damage, damageMax, t) * every * act.scale, from: { x: a.x, z: a.z } };
  strike(ctx, a, spell, act, inShape(enemiesOf(ctx, a.side), shape), blow);
  touch(ctx, a, spell, act, shape);
}


export function end(ctx, a, spell, act) {
  ctx.endBeam(act.beam);
}
