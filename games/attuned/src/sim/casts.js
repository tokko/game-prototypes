// Casting: what may be cast, the tell, the release, channels, the recovery and the buffer.
import { wrapAngle } from '../core/math.js';
import { EPS, later, newId, send } from './state.js';
import { along, aimWithin, byId, facing, standing } from './targeting.js';
import { dropAgain, openAgain, spellFor } from './actors.js';
import { blocked, has } from './statuses.js';

const AFTER = 0.15;
const RECOVER = 'recover';

export const isDash = (spell) => spell.kind.startsWith('dash');
const costOf = (spell, again) => (again ? spell.args.againMana ?? 0 : spell.mana);
const usesAgain = (ctx, a, spell) => !!openAgain(ctx, a, spell);

/** From 60% of the way another attunement's mobility spell may take over, speed and direction kept. */
const takesOver = (ctx, a, spell) => a.act.kind === 'mobility' && a.act.k >= ctx.tune.combat.mobilityCancelFrom &&
  isDash(spell) && spell.element !== ctx.data.spells[a.act.spell].element;

export function refusal(ctx, a, spell) {
  if (!spell) return 'locked';
  const basic = spell.kind === 'basic';
  if (!standing(a) || a.ritual || a.hold?.role === 'held') return 'busy';
  if (a.hold && !basic) return 'busy';
  if (a.act) {
    const { kind, phase } = a.act;
    if (kind === 'stagger' || phase === 'tell' || phase === 'hold') return 'busy';
    if (phase === 'run' && !takesOver(ctx, a, spell)) return 'busy';
  }
  if (blocked(ctx, a, basic ? 'basic' : 'cast')) return has(a, 'silenced') ? 'silenced' : 'busy';
  if (isDash(spell) && blocked(ctx, a, 'mobility')) return 'blocked';
  if (a.swimming && !isDash(spell)) return 'blocked';
  if (!basic && (a.ward.committing || a.sim.wardAsked)) return 'warding';
  const again = usesAgain(ctx, a, spell);
  if (!again && (a.cd[spell.id]?.readyAt ?? 0) > ctx.time + EPS) return 'cooldown';
  if (!ctx.state.freeCasts && (a.mana < costOf(spell, again) - EPS || (spell.kind === 'tether' && a.mana < 0.5))) return 'mana';
  return null;
}

export function refuse(ctx, a, slot, spell, reason) {
  if (spell?.kind === 'basic') return;
  send(ctx, 'cast.refused', spell ? { actor: a.id, slot, spell: spell.id, reason } : { actor: a.id, slot, reason });
}

/** A cast command: cast now, keep it for a fifth of a second, or say why not. */
export function requestCast(ctx, a, req) {
  if (a.kind === 'naga' && a.hold?.role === 'holder' && req.slot === 3) {
    ctx.releaseHold(a);
    return true;
  }
  if (a.kind === 'heron' && req.slot === 'sig' && a.ritual) {
    a.coin = a.coin === 'life' ? 'death' : 'life';
    send(ctx, 'coin.turn', { actor: a.id, side: a.coin });
    return true;
  }
  const spell = ctx.data.spells[spellFor(ctx, a, req.slot)] ?? null;
  const reason = refusal(ctx, a, spell);
  const shifting = turning(ctx, a) && a.shift.readyAt - ctx.time <= ctx.tune.combat.castBuffer + EPS;
  if (!reason && !shifting) return startCast(ctx, a, spell, req);
  if (shifting || (spell && soon(ctx, a, spell, reason))) {
    a.sim.buffer = { req: { ...req, yaw: req.yaw ?? null }, at: ctx.time, ended: false, cancel: false };
    return true;
  }
  refuse(ctx, a, req.slot, spell, reason);
  return false;
}

/** The new element is on its way: a cast pressed now belongs to it. */
const turning = (ctx, a) => !!a.shift && a.element !== a.shift.to && ctx.time < a.shift.readyAt;

/** Whether what stands in the way is gone within the buffer time. */
function soon(ctx, a, spell, reason) {
  const limit = ctx.time + ctx.tune.combat.castBuffer + EPS;
  if (reason === 'cooldown') return (a.cd[spell.id]?.readyAt ?? 0) <= limit;
  if (reason !== 'busy' || !a.act) return false;
  if (a.act.kind === 'stagger') return a.act.until <= limit;
  if (a.act.phase === 'tell') return a.act.releaseAt <= limit;
  if (a.act.phase === 'run') return a.act.until <= limit || isDash(spell);
  return false;
}

export function updateBuffer(ctx, a) {
  const kept = a.sim.buffer;
  if (!kept || turning(ctx, a)) return;
  const spell = ctx.data.spells[spellFor(ctx, a, kept.req.slot)] ?? null;
  const reason = refusal(ctx, a, spell);
  if (!reason) {
    a.sim.buffer = null;
    if (startCast(ctx, a, spell, kept.req) && kept.ended) endHeld(ctx, a, kept.req.slot, kept.cancel);
  } else if (ctx.time - kept.at > ctx.tune.combat.castBuffer - EPS) {
    a.sim.buffer = null;
    refuse(ctx, a, kept.req.slot, spell, reason);
  }
}

/** The finger lifts: a held spell goes on to what it does at the end. */
export function endHeld(ctx, a, slot, cancel = false) {
  if (a.sim.buffer?.req.slot === slot) Object.assign(a.sim.buffer, { ended: true, cancel });
  if (a.act && a.act.slot === slot && ctx.data.spells[a.act.spell]?.input === 'hold') {
    a.act.ended = true;
    a.act.cancel = !!cancel;
  }
}

/** The ground an Ashen tell marks, from the spell's `shape`; melee blows land on the same. */
export function tellShape(a, spell, aim, yaw) {
  const s = spell.shape;
  if (s.type === 'sector') {
    return { type: 'sector', x: a.x, z: a.z, yaw, half: (s.arcDeg * Math.PI) / 360, r: s.r, r0: 0 };
  }
  if (s.type === 'capsule') {
    const end = along(a, yaw, s.length);
    return { type: 'capsule', ax: a.x, az: a.z, bx: end.x, bz: end.z, r: s.r };
  }
  const at = s.offset === undefined ? aimWithin(a, aim, spell.range) : along(a, yaw, s.offset);
  return { type: 'disc', x: at.x, z: at.z, r: s.r };
}

/** Where and how the cast events say a cast is. */
function castEvent(ctx, a, spell, act) {
  const event = {
    actor: a.id, spell: spell.id, cast: act.serial, element: act.element ?? null, releaseAt: act.releaseAt,
    x: a.x, y: a.y + a.h * 0.6, z: a.z, tx: act.x, tz: act.z,
  };
  if (act.sheath) event.sheath = act.sheath;
  if (act.targetId) event.target = act.targetId;
  if (a.kind === 'heron' && spell.kind !== 'basic') Object.assign(event, { side: a.coin, strong: true });
  return event;
}

export function startCast(ctx, a, spell, req) {
  const state = ctx.state;
  const aim = { x: req.x, z: req.z, target: req.target ?? 0 };
  const target = byId(ctx, aim.target);
  if (target) Object.assign(aim, { x: target.x, z: target.z });
  const plan = ctx.kinds[spell.kind].plan(ctx, a, spell, aim);
  if (!plan.ok) {
    refuse(ctx, a, req.slot, spell, plan.reason);
    return false;
  }
  const carry = a.act?.kind === 'mobility' && a.act.phase === 'run' && isDash(spell);
  if (a.act) finishCast(ctx, a, 'done');
  const again = usesAgain(ctx, a, spell);
  const basic = spell.kind === 'basic';
  const serial = newId(ctx);
  const yaw = req.yaw ?? facing(a, aim);
  const element = spell.element ?? a.element ?? null;
  let sheath = null;
  if (a.afterglow && !basic) {
    if (a.afterglow.element !== element) sheath = a.afterglow.element;
    send(ctx, 'afterglow.used', { actor: a.id, element: a.afterglow.element, cast: serial });
    a.afterglow = null;
  }
  if (!state.freeCasts) {
    a.mana = Math.max(0, a.mana - costOf(spell, again));
    // Constrict and Bulwark start their cooldown themselves: at the release and at the raise.
    if (!again && spell.cd && spell.kind !== 'constrict' && spell.kind !== 'bulwark') {
      a.cd[spell.id] = { readyAt: ctx.time + spell.cd, dur: spell.cd };
    }
  }
  if (again) dropAgain(ctx, a, spell.id);
  const cadence = basic ? 1 : 1 - ctx.tune.cadence.speedPerStep * a.cadence.steps;
  const releaseAt = ctx.time + spell.cast * cadence;
  a.yaw = wrapAngle(yaw);
  a.act = {
    kind: isDash(spell) ? 'mobility' : basic ? 'basic' : 'cast', spell: spell.id, serial, phase: 'tell',
    t0: ctx.time, releaseAt, until: releaseAt + AFTER, x: aim.x, z: aim.z, targetId: aim.target, k: 0,
    element, sheath, yaw: a.yaw, slot: req.slot, ended: false, cancel: false, again, carry, scale: 1, echo: false,
  };
  ctx.newCast(serial, a, spell);
  send(ctx, 'cast.start', castEvent(ctx, a, spell, a.act));
  if (spell.tell !== undefined) {
    const tell = { id: newId(ctx), actorId: a.id, spell: spell.id, shape: tellShape(a, spell, aim, a.yaw), t0: ctx.time, until: releaseAt, heavy: !!spell.heavy };
    state.tells.set(a.id, tell);
    if (tell.shape.type === 'capsule') a.act.lane = tell.shape;
    send(ctx, 'tell.start', { id: tell.id, actor: a.id, spell: spell.id, shape: tell.shape, until: releaseAt, heavy: tell.heavy });
  }
  if (spell.cast <= 0) release(ctx, a);
  return true;
}

export function endTell(ctx, a, why) {
  const tell = ctx.state.tells.get(a.id);
  if (!tell) return;
  ctx.state.tells.delete(a.id);
  send(ctx, 'tell.end', { id: tell.id, actor: a.id, spell: tell.spell, shape: tell.shape, until: tell.until, heavy: tell.heavy, why });
}

function release(ctx, a) {
  const act = a.act;
  const spell = ctx.data.spells[act.spell];
  endTell(ctx, a, 'done');
  Object.assign(act, { phase: RECOVER, until: ctx.time + AFTER, releasedAt: ctx.time, k: 0 });
  send(ctx, 'cast.release', castEvent(ctx, a, spell, act));
  ctx.armEcho(a, spell, act);
  ctx.kinds[spell.kind].begin(ctx, a, spell, act);
}

/** Ends the current cast, channel or dash as it stands. */
export function finishCast(ctx, a, why) {
  const act = a.act;
  if (!act || act.kind === 'stagger') return;
  const spell = ctx.data.spells[act.spell];
  if (act.phase === 'run' || act.phase === 'hold') ctx.kinds[spell.kind].end?.(ctx, a, spell, act, why);
  if (a.act !== act) return;
  a.act = null;
  send(ctx, 'cast.end', { actor: a.id, spell: spell.id, cast: act.serial, why });
}

/** A held spell dragged onto Cancel before it did anything costs nothing. */
export function callOff(ctx, a, spell) {
  if (!ctx.state.freeCasts) {
    a.mana = Math.min(a.manaMax, a.mana + spell.mana);
    delete a.cd[spell.id];
  }
  finishCast(ctx, a, 'released');
}

/** A holder bites whom she holds. `act` belongs to the hold, so the bite winds up on its own. */
export function bite(ctx, a, spell) {
  const victim = byId(ctx, a.hold.otherId);
  if (!victim || blocked(ctx, a, 'basic') || (a.cd[spell.id]?.readyAt ?? 0) > ctx.time + EPS) return;
  const every = Math.max(spell.cd, spell.cast + AFTER);
  a.cd[spell.id] = { readyAt: ctx.time + every, dur: every };
  const act = {
    serial: newId(ctx), element: spell.element, sheath: null, x: victim.x, z: victim.z, targetId: victim.id,
    releaseAt: ctx.time + spell.cast, yaw: facing(a, victim), scale: 1, echo: false,
  };
  ctx.newCast(act.serial, a, spell);
  send(ctx, 'cast.start', castEvent(ctx, a, spell, act));
  a.sim.biting = { spell: spell.id, serial: act.serial };
  later(ctx, spell.cast, () => {
    if (a.sim.biting?.serial !== act.serial) return;
    const lands = a.hold?.role === 'holder' && a.hold.phase !== 'torn' && standing(a) && !blocked(ctx, a, 'basic');
    if (lands) {
      send(ctx, 'cast.release', castEvent(ctx, a, spell, act));
      ctx.kinds[spell.kind].begin(ctx, a, spell, act);
    }
    endBite(ctx, a, lands ? 'done' : 'broken');
  });
}

/** Closes the bite that is winding up: it has its own cast events beside the hold's. */
export function endBite(ctx, a, why) {
  const bitten = a.sim.biting;
  if (!bitten) return;
  a.sim.biting = null;
  send(ctx, 'cast.end', { actor: a.id, spell: bitten.spell, cast: bitten.serial, why });
}

/** Stagger, knockdown, freezing and the like cut off whatever the actor was casting. */
export function breakCast(ctx, a) {
  a.sim.buffer = null;
  if (!a.act || a.act.kind === 'stagger') return;
  endTell(ctx, a, 'broken');
  finishCast(ctx, a, 'broken');
  a.sim.dash = null;
  a.airborne = false;
}

export function updateAct(ctx, a, dt) {
  const act = a.act;
  if (!act) return;
  if (act.kind === 'stagger') {
    if (ctx.time >= act.until - EPS) a.act = null;
    else act.k = (ctx.time - act.t0) / (act.until - act.t0);
    return;
  }
  const spell = ctx.data.spells[act.spell];
  if (act.phase === 'tell') {
    act.k = Math.min(1, (ctx.time - act.t0) / Math.max(EPS, act.releaseAt - act.t0));
    if (ctx.time >= act.releaseAt - EPS) release(ctx, a);
    return;
  }
  act.k = Math.min(1, (ctx.time - act.releasedAt) / Math.max(EPS, act.until - act.releasedAt));
  if (act.phase === RECOVER) {
    if (ctx.time >= act.until - EPS) finishCast(ctx, a, 'done');
    return;
  }
  ctx.kinds[spell.kind].run?.(ctx, a, spell, act, dt);
  if (a.act === act && act.phase === 'run' && ctx.time >= act.until - EPS) finishCast(ctx, a, 'done');
}
