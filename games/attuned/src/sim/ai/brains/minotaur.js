// Borran: the Bulwark against heavy blows and toward shooters, and the front of the fight.
import { contains } from '../../../core/shapes.js';
import { byId, distance, yawTo } from '../../targeting.js';
import { cast, companion, free, paced, pacing, party, ready, roleOf, share, wolfOf } from './common.js';

const GUARD = 'sig';
const LEAD = 0.9;
const ARC = 2.6;
// He lets them come in before he roars, so that the roar catches them together.
const GATHER = 2;

const shoots = (ctx, f) => roleOf(ctx, f) !== 'melee';

/** The Bulwark around `victim`, facing `from`, which has to stay outside the arc. */
function wall(ctx, a, victim, from) {
  const yaw = yawTo(victim, from);
  const back = Math.max(0, ARC + 0.5 - distance(victim, from));
  const at = { x: victim.x - Math.sin(yaw) * back, z: victim.z - Math.cos(yaw) * back };
  const commands = cast(ctx, a, GUARD, at, { yaw });
  return commands && (a.ward.committing ? [{ type: 'ward', on: false }, ...commands] : commands);
}

/** A human reaction: nothing is answered before a third of a second has passed. */
function guard({ ctx, a }) {
  if (!ready(ctx, a, GUARD)) return null;
  const [react] = ctx.data.actors[a.kind].ai.react;
  const friends = party(ctx);
  const tells = [...ctx.state.tells.values()].sort((p, q) => q.heavy - p.heavy || p.until - q.until);
  for (const tell of tells) {
    const from = byId(ctx, tell.actorId);
    if (from?.side !== 'ashen' || (!tell.heavy && !shoots(ctx, from))) continue;
    if (ctx.time - tell.t0 < react || tell.until - ctx.time > LEAD || a.sim.brain.guarded === tell.id) continue;
    const victim = friends.filter((p) => contains(tell.shape, p.x, p.z, p.r))
      .sort((p, q) => share(p) - share(q))[0];
    if (!victim) continue;
    const commands = wall(ctx, a, victim, from);
    if (!commands) continue;
    a.sim.brain.guarded = tell.id;
    return commands;
  }
  for (const p of ctx.state.projectiles) {
    if (p.side !== 'ashen' || a.sim.brain.guarded === p.id) continue;
    const speed = Math.hypot(p.vx, p.vz) || 1;
    const victim = friends.find((f) => {
      const ahead = ((f.x - p.x) * p.vx + (f.z - p.z) * p.vz) / speed;
      const across = Math.abs((f.x - p.x) * p.vz - (f.z - p.z) * p.vx) / speed;
      return ahead > 2.8 && ahead < 14 && across < f.r + p.r + 0.3;
    });
    if (!victim) continue;
    const commands = wall(ctx, a, victim, p);
    if (!commands) continue;
    a.sim.brain.guarded = p.id;
    return commands;
  }
  return null;
}

/** Whoever threatens the others most: brutes, then those going for the soft ones, then the nearest. */
function focus({ ctx, a, foes }) {
  const wolf = wolfOf(ctx);
  const score = (f) => (f.kind === 'brute' ? 8 : 0) + (roleOf(ctx, f) === 'melee' ? 6 : 0) +
    (f.sim.brain.target && f.sim.brain.target !== a.id ? 2 : 0) - distance(a, f) * 0.6 -
    (wolf ? distance(wolf, f) * 0.25 : 0);
  return foes.reduce((best, f) => (!best || score(f) > score(best) ? f : best), null);
}

function spell({ ctx, a, foe, foes, held }) {
  if (!foe || pacing(ctx, a)) return null;
  const gathered = ctx.time - a.sim.brain.since >= GATHER;
  const open = foes.filter((f) => free(ctx, f));
  const close = (r) => open.filter((f) => distance(a, f) <= r + f.r);
  const taunt = close(ctx.data.spells.kiln_roar.args.r - 2);
  const onOthers = foes.some((f) => f.sim.brain.target && f.sim.brain.target !== a.id && distance(a, f) < 8);
  if (gathered && taunt.length && (taunt.length > 1 || onOthers)) {
    const roar = cast(ctx, a, 2, a);
    if (roar) return paced(ctx, a, 0.8, roar);
  }
  const far = open.filter((f) => shoots(ctx, f) && distance(a, f) > 4.5 && distance(a, f) < 12);
  if (far.length && !held) {
    const charge = cast(ctx, a, 4, far.find((f) => f.ritual) ?? far[0]);
    if (charge) return paced(ctx, a, 1.2, charge);
  }
  const maul = close(ctx.data.spells.magma_maul.range)[0];
  if (maul) {
    const blow = cast(ctx, a, 1, maul);
    if (blow) return paced(ctx, a, 0.8, blow);
  }
  const lob = open.filter((f) => distance(a, f) > 3.5 && distance(a, f) < 16)
    .sort((p, q) => open.filter((o) => distance(o, q) < 3).length - open.filter((o) => distance(o, p) < 3).length)[0];
  return lob ? paced(ctx, a, 1.2, cast(ctx, a, 3, lob)) : null;
}

/** In front: against his man, on the far side from the wolf. */
function stand({ ctx, a, foe }) {
  if (!foe) return null;
  const wolf = wolfOf(ctx);
  const back = wolf && wolf !== a ? wolf : a;
  const d = Math.max(0.1, distance(foe, back));
  const gap = a.r + foe.r + 0.7;
  return { x: foe.x + ((back.x - foe.x) / d) * gap, z: foe.z + ((back.z - foe.z) / d) * gap };
}

export const minotaur = companion({ guard, focus, spell, stand });
