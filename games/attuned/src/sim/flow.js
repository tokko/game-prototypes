// The end of a tick: who is down, who gets up, when the fight is over, anchors, waystones and the
// region the player is in.
import { EPS, send } from './state.js';
import { byId, standing } from './targeting.js';
import { clearStatuses } from './statuses.js';
import { select } from './commands.js';

const CALM = 2;
const WAYSTONE_REACH = 4;
const CORPSE = 3;

export const fighting = (ctx) => ctx.state.actors.some((a) => a.side === 'ashen' && a.engaged && standing(a));

export function alert(ctx, a, src) {
  if (a.side !== 'ashen' || a.engaged || a.kind === 'anchor' || !src || src.side === a.side) return;
  a.engaged = true;
  send(ctx, 'enemy.alert', { actor: a.id });
}

export function revive(ctx, a, frac, by) {
  Object.assign(a, { down: false, hp: a.hpMax * frac });
  clearStatuses(ctx, a, 'revived');
  send(ctx, by ? 'revive' : 'rise', by ? { actor: a.id, by } : { actor: a.id });
}

export function breakAnchor(ctx, id, broken = true) {
  const anchor = ctx.state.anchors.find((x) => x.id === id);
  if (!anchor || anchor.broken === broken) return;
  anchor.broken = broken;
  anchor.brokenAt = ctx.time;
  if (broken) send(ctx, 'anchor.break', { id, x: anchor.x, y: anchor.y, z: anchor.z });
}

/** An anchor actor has fallen: the anchor of the map that stands where it stood breaks. */
export function anchorBroken(ctx, a) {
  const nearest = [...ctx.state.anchors].sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0];
  if (nearest) breakAnchor(ctx, nearest.id);
}

export function restore(ctx) {
  for (const a of ctx.state.actors) {
    if (a.side !== 'party') continue;
    Object.assign(a, { down: false, hp: a.hpMax, mana: a.manaMax, cd: {} });
    clearStatuses(ctx, a, 'rest');
  }
}

/** Control passes to the next one standing in the order Z X C V. */
function passControl(ctx) {
  const party = ctx.state.actors.filter((a) => a.side === 'party');
  const held = byId(ctx, ctx.state.controlled);
  if (!held?.down || ctx.time - held.sim.diedAt < ctx.tune.combat.downControlDelay - EPS) return;
  const at = party.indexOf(held);
  const next = [...party.slice(at + 1), ...party.slice(0, at)].find(standing);
  if (next) select(ctx, next.id, 'down');
}

/** The fallen get up once nothing is left that fights. */
function rise(ctx) {
  const { state } = ctx;
  if (fighting(ctx)) {
    state.calmSince = ctx.time;
    return;
  }
  const party = state.actors.filter((a) => a.side === 'party');
  if (ctx.time - state.calmSince < CALM || !party.some(standing)) return;
  for (const a of party.filter((x) => x.down)) revive(ctx, a, ctx.tune.combat.reviveFrac);
}

/** The waystone the controlled character stands at. */
export function waystoneAt(ctx) {
  const a = byId(ctx, ctx.state.controlled);
  return a && standing(a) ? ctx.state.waystones.find((w) => Math.hypot(w.x - a.x, w.z - a.z) <= WAYSTONE_REACH) : null;
}

/** It becomes the restart point and, out of a fight, restores the party. */
function useWaystone(ctx, w) {
  w.lit = true;
  ctx.state.waystone = w.id;
  send(ctx, 'waystone', { id: w.id, x: w.x, y: w.y, z: w.z });
  if (!fighting(ctx)) restore(ctx);
}

/** The interact command: the same rest as at the first visit. */
export function rest(ctx) {
  const w = waystoneAt(ctx);
  if (w && !fighting(ctx)) useWaystone(ctx, w);
}

/** Coming to another waystone is enough. */
function waystones(ctx) {
  const w = waystoneAt(ctx);
  if (w && ctx.state.waystone !== w.id) useWaystone(ctx, w);
}

function region(ctx) {
  const a = byId(ctx, ctx.state.controlled);
  if (!a) return;
  const now = ctx.world.regionAt(a.x, a.z);
  if (now === ctx.state.region) return;
  const from = ctx.state.region;
  ctx.state.region = now;
  send(ctx, 'region.enter', { region: now, from });
}

export function updateFlow(ctx) {
  const { actors, tells } = ctx.state;
  // A ward does not leak while there is something to fight.
  if (tells.size || fighting(ctx)) ctx.state.lastFightAt = ctx.time;
  for (let i = actors.length - 1; i >= 0; i--) {
    const a = actors[i];
    if (a.side === 'ashen' && !a.alive && ctx.time - a.sim.diedAt >= CORPSE) {
      tells.delete(a.id);
      actors.splice(i, 1);
    }
  }
  passControl(ctx);
  rise(ctx);
  waystones(ctx);
  region(ctx);
}
