// Mana, the attunement shift, Afterglow, Cadence and Hernshaw's coin.
import { DT } from '../core/constants.js';
import { EPS, send } from './state.js';
import { byId, standing } from './targeting.js';
import { gainMana, setElement, showAgain } from './actors.js';
import { blocked } from './statuses.js';

const speed = (ctx, a) => 1 - ctx.tune.cadence.speedPerStep * a.cadence.steps;
const shiftEvent = (a, shift) => ({ actor: a.id, from: shift.from, to: shift.to, dur: shift.until - shift.t0 });

/** The wolf and the Magister change attunement; a second shift waits out the minimum gap. */
export function startShift(ctx, a, element) {
  if ((a.kind !== 'wolf' && a.kind !== 'magister') || !standing(a) || !element) return;
  if (blocked(ctx, a, 'basic')) {
    send(ctx, 'cast.refused', { actor: a.id, slot: 'shift', reason: 'busy' });
    return;
  }
  const t = ctx.tune.shift;
  const scale = speed(ctx, a);
  if (a.shift && ctx.time - a.sim.shiftAt < t.minGap * scale - EPS) {
    a.sim.nextShift = element;
    return;
  }
  a.sim.nextShift = null;
  if (a.shift ? a.shift.to === element : a.element === element) return;
  if (a.shift) {
    if (a.element !== a.shift.to) becomeReady(ctx, a);
    a.shift = null;
  }
  a.sim.shiftAt = ctx.time;
  a.sim.shiftScale = scale;
  a.shift = { from: a.element, to: element, t0: ctx.time, readyAt: ctx.time + t.ready * scale, until: ctx.time + t.end * scale };
  a.sim.frontSent = false;
  send(ctx, 'shift.start', shiftEvent(a, a.shift));
}

function becomeReady(ctx, a) {
  const { from, to } = a.shift;
  setElement(a, to);
  a.afterglow = { element: from, until: ctx.time + ctx.tune.afterglow.dur };
  send(ctx, 'shift.ready', shiftEvent(a, a.shift));
}

export function updateShift(ctx, a) {
  if (a.shift) {
    const shift = a.shift;
    if (a.element !== shift.to && ctx.time >= shift.readyAt - EPS) becomeReady(ctx, a);
    else if (a.element === shift.to && !a.sim.frontSent) {
      a.sim.frontSent = true;
      send(ctx, 'shift.front', shiftEvent(a, shift));
    }
    if (ctx.time >= shift.until - EPS) {
      a.shift = null;
      send(ctx, 'shift.end', shiftEvent(a, shift));
    }
  }
  if (a.sim.nextShift && (!a.shift || ctx.time - a.sim.shiftAt >= ctx.tune.shift.minGap * a.sim.shiftScale - EPS)) {
    startShift(ctx, a, a.sim.nextShift);
  }
  if (a.afterglow && ctx.time >= a.afterglow.until - EPS) {
    send(ctx, 'afterglow.end', { actor: a.id, element: a.afterglow.element });
    a.afterglow = null;
  }
}

/**
 * A reaction counts towards Cadence when both sides of it are the wolf's: one of his ten pairs,
 * or one that uses a Soaked he owns. One step per cast for each reaction.
 */
export function countReaction(ctx, def, h, status, prime) {
  const src = byId(ctx, h.src);
  if (h.echo || src?.kind !== 'wolf') return;
  if (status && (status.owner !== src.id || status.echo)) return;
  if (!def.wolfPair && !(prime === 'tide' && status)) return;
  const memory = ctx.state.casts.get(h.cast);
  if (!memory || memory.echo || memory.reacted.has(def.id)) return;
  memory.reacted.add(def.id);
  const rules = ctx.tune.cadence;
  src.cadence.steps = Math.min(rules.max, src.cadence.steps + 1);
  src.cadence.until = ctx.time + rules.fade;
  send(ctx, 'cadence.step', { actor: src.id, steps: src.cadence.steps });
  gainMana(ctx, src, rules.mana, 'cadence');
}

export function updateResources(ctx, a) {
  if (a.cadence.steps && ctx.time >= a.cadence.until - EPS) {
    a.cadence = { steps: 0, until: 0 };
    send(ctx, 'cadence.fade', { actor: a.id, steps: 0 });
  }
  if (a.again) showAgain(ctx, a);
  if (!standing(a) || (a.act?.spell === 'pour' && a.act.phase === 'hold')) return;
  // `manaRegen` multiplies (Flow twice); in a Mirrorpool the pool's own, larger factor counts.
  const base = ctx.data.actors[a.kind].manaPerS;
  let factor = 1;
  for (const s of a.statuses) factor = Math.max(factor, ctx.data.statuses[s.id].manaRegen ?? 1);
  a.mana = Math.min(a.manaMax, a.mana + base * factor * DT);
  if (a.sim.poolRegen <= factor) return;
  // The extra of a Mirrorpool is reported, so it can be seen arriving.
  const extra = Math.min(a.manaMax - a.mana, base * (a.sim.poolRegen - factor) * DT);
  a.mana += extra;
  a.sim.poolGained += extra;
  if (ctx.state.tick % 30 === 0 && a.sim.poolGained > 0) {
    send(ctx, 'mana.gain', { actor: a.id, amount: a.sim.poolGained, why: 'regen-pool' });
    a.sim.poolGained = 0;
  }
}

/** Her coin turns once per cast, after it has touched and nothing of it is still in the air. */
export function turnCoins(ctx) {
  const { state } = ctx;
  for (const [serial, m] of state.casts) {
    if (!m.touched || m.turned || m.echo || m.basic || m.kind !== 'heron') continue;
    const a = byId(ctx, m.actor);
    if (!a || (a.act?.serial === serial && a.act.phase !== 'recover')) continue;
    if (state.projectiles.some((p) => p.cast === serial)) continue;
    m.turned = true;
    const other = a.coin === 'life' ? 'death' : 'life';
    const next = m.healed === m.harmed ? other : m.healed > m.harmed ? 'death' : 'life';
    if (next === a.coin) continue;
    a.coin = next;
    send(ctx, 'coin.turn', { actor: a.id, side: next, cast: serial });
  }
  if (state.tick % 600 === 0) {
    for (const [serial, m] of state.casts) if (state.time - m.t0 > 60) state.casts.delete(serial);
  }
}
