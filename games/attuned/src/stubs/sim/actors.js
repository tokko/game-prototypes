// Actors of the stub simulation: the view objects themselves, plus what the stub needs to
// know about them. Hits, statuses, wards and a plain reaction matcher live here.
import { DT } from '../../core/constants.js';
import { wrapAngle } from '../../core/math.js';
import { contains } from '../../core/shapes.js';

export function makeActor(S, kind, x, z, { yaw = 0, element, hp } = {}) {
  const a = S.data.actors[kind];
  const y = S.world.groundY(x, z);
  const own = element ?? (kind === 'wolf' ? 'frost' : a.elements[0] ?? null);
  return {
    id: S.nextId++, kind, side: a.side, name: a.name, phase: 1,
    x, y, z, px: x, py: y, pz: z, yaw, pyaw: yaw, moveYaw: yaw, speed: 0, airborne: false, water: 0,
    r: a.r, h: a.h, alive: true, down: false, hp: hp ?? a.hp, hpMax: hp ?? a.hp, mana: a.mana, manaMax: a.mana,
    poise: 0, poiseMax: a.poise, element: own, shift: null, afterglow: null, cadence: { steps: 0, until: 0 },
    coin: kind === 'heron' ? S.data.tuning.coin.start : null,
    ward: { v: 0, max: a.ward, element: own, committing: false, lockUntil: 0, leaking: false },
    act: null, hold: null, ritual: 0, stance: 'tactical', statuses: [], cd: {}, again: null, orders: [],
    targetId: 0, engaged: false, ai: false, immuneUntil: 0, hidden: false, swimming: false, ritualReadyAt: 0,
    // Only the stub reads these.
    input: { x: 0, z: 0 }, goal: null, basicOn: false, push: { x: 0, z: 0 }, path: null, immortal: false,
    steady: false, serial: 0, reactedAt: -1, diedAt: 0,
  };
}

export const byId = (S, id) => S.actors.find((a) => a.id === id);
export const blocked = (S, a, what) => a.statuses.some((s) => S.data.statuses[s.id].blocks.includes(what));
export const standing = (a) => a.alive && !a.down;

export function addStatus(S, victim, id, { stacks = 1, dur, owner = 0 } = {}) {
  const def = S.data.statuses[id];
  if (victim.steady && def.side === 'foe' && def.blocks.length) return;
  const until = S.time + (dur ?? (def.dur || 3600));
  let status = victim.statuses.find((s) => s.id === id);
  let type = 'status.add';
  if (status) {
    status.stacks = Math.min(def.maxStacks, status.stacks + stacks);
    status.until = Math.max(status.until, until);
    type = 'status.stack';
  } else {
    status = { id, stacks: Math.min(def.maxStacks, stacks), t0: S.time, until, owner };
    victim.statuses.push(status);
  }
  S.emit(type, { victim: victim.id, status: id, stacks: status.stacks, until: status.until, owner: status.owner });
  if (def.becomes && status.stacks >= def.maxStacks) {
    removeStatus(S, victim, id, 'became');
    addStatus(S, victim, def.becomes, { owner });
  }
}

export function removeStatus(S, victim, id, why) {
  const at = victim.statuses.findIndex((s) => s.id === id);
  if (at < 0) return;
  const [status] = victim.statuses.splice(at, 1);
  S.emit('status.end', { victim: victim.id, status: id, stacks: status.stacks, until: S.time, owner: status.owner, why });
}

/** The reaction a hit of `element` with `tags` would set off on the victim, or null. */
export function matchReaction(S, victim, element, tags = []) {
  const { reactions, statuses } = S.data;
  const has = (id) => victim.statuses.find((s) => s.id === id);
  const impact = tags.includes('impact');
  if (element === 'frost' && has('slagged')) return { reaction: reactions.quench, status: has('slagged') };
  if (has('frozen') && (impact || element === 'stone')) return { reaction: reactions.shatter, status: has('frozen') };
  const find = (a, b) => Object.values(reactions).find((r) => !r.ordered
    && [r.pair, ...(r.alt ?? [])].some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
  const primes = victim.statuses.filter((s) => statuses[s.id].prime).sort((a, b) => b.t0 - a.t0);
  for (const status of primes) {
    const prime = statuses[status.id].prime;
    const reaction = find(prime, element) ?? (impact ? find(prime, 'impact') : undefined);
    if (reaction) return { reaction, status };
  }
  return null;
}

function react(S, src, victim, h, found) {
  const { reaction, status } = found;
  victim.reactedAt = S.time;
  S.emit('reaction', {
    id: reaction.id, victim: victim.id, src: h.src, cast: h.cast, prime: status.id, trigger: h.element ?? 'impact',
    x: h.x, y: h.y, z: h.z, power: reaction.mult, first: !S.seen.has(reaction.id), targets: [victim.id], echo: false,
  });
  S.seen.add(reaction.id);
  if (!reaction.keep) removeStatus(S, victim, status.id, 'reaction');
  for (const effect of reaction.effects) {
    if (effect.op === 'unprime') effect.status.forEach((id) => removeStatus(S, victim, id, 'reaction'));
    else if (effect.op === 'prime' && S.data.statuses[effect.status]) addStatus(S, victim, effect.status, { dur: effect.dur, owner: h.src });
    else if (effect.op === 'zone') {
      S.spawnZone({ kind: effect.surface, spell: reaction.id, cast: h.cast, owner: h.src, x: victim.x, z: victim.z, r: effect.r, dur: effect.dur });
    } else if (effect.op === 'burst' && typeof effect.damage === 'number') {
      for (const other of S.actors) {
        if (other === victim || !standing(other) || other.side !== victim.side) continue;
        if (Math.hypot(other.x - victim.x, other.z - victim.z) > effect.r) continue;
        hit(S, { ...h, victim: other.id, damage: effect.damage, prime: null, cls: 'tick', tags: [], push: null });
      }
    }
  }
  if (reaction.wolfPair && src?.kind === 'wolf' && status.owner === src.id) {
    src.cadence.steps = Math.min(S.data.tuning.cadence.max, src.cadence.steps + 1);
    src.cadence.until = S.time + S.data.tuning.cadence.fade;
    S.emit('cadence.step', { actor: src.id, steps: src.cadence.steps });
    gainMana(S, src, S.data.tuning.cadence.mana, 'cadence');
  }
}

export function gainMana(S, actor, amount, why, from) {
  const got = Math.min(amount, actor.manaMax - actor.mana);
  if (got <= 0) return;
  actor.mana += got;
  S.emit('mana.gain', { actor: actor.id, amount: got, why, from });
}

export function breakWard(S, a) {
  a.ward.v = 0;
  a.ward.committing = false;
  a.ward.lockUntil = S.time + S.data.tuning.ward.lockAfterBreak;
  S.emit('ward.break', { actor: a.id, element: a.ward.element, x: a.x, y: a.y + a.h / 2, z: a.z });
}

function fall(S, victim, h) {
  victim.hp = 0;
  victim.act = null;
  victim.path = null;
  victim.basicOn = false;
  victim.airborne = false;
  victim.ward.v = 0;
  victim.diedAt = S.time;
  S.endTell(victim.id);
  if (victim.side === 'party') {
    victim.down = true;
    S.emit('down', { actor: victim.id, by: h.src });
    return;
  }
  victim.alive = false;
  const way = victim.statuses.some((s) => s.id === 'frozen') ? 'shatter'
    : victim.statuses.some((s) => s.id === 'wither') ? 'wither' : 'plain';
  S.emit('death', { victim: victim.id, src: h.src, spell: h.spell, way, x: victim.x, y: victim.y, z: victim.z });
}

export function heal(S, src, victim, amount, spell) {
  if (!standing(victim) || amount <= 0) return;
  const strong = src?.coin === 'life' || undefined;
  const gained = Math.min(victim.hpMax - victim.hp, amount * (strong ? S.data.tuning.coin.strong : 1));
  victim.hp += gained;
  S.emit('heal', { src: src?.id ?? 0, victim: victim.id, spell, amount: gained, x: victim.x, y: victim.y + victim.h * 0.6, z: victim.z, strong });
}

/** Applies one Hit of ARCHITECTURE.md 5.4, much simplified. */
export function hit(S, h) {
  const src = byId(S, h.src);
  const victim = byId(S, h.victim);
  if (!victim || !standing(victim)) return;
  if (src && src.side === victim.side) {
    heal(S, src, victim, h.heal ?? 0, h.spell);
    if (h.heal && src.kind === 'heron') addStatus(S, victim, 'mend', { owner: src.id });
    return;
  }
  if (S.time < victim.immuneUntil) return;
  const found = h.cls === 'spell' && S.time - victim.reactedAt >= S.data.tuning.reaction.lock
    ? matchReaction(S, victim, h.element, h.tags) : null;
  let damage = h.damage * (found?.reaction.mult ?? 1);
  if (victim.statuses.some((s) => s.id === 'cracked')) damage *= S.data.statuses.cracked.armour;
  if (victim.statuses.some((s) => s.id === 'slagged')) damage *= S.data.statuses.slagged.armour;

  let absorbed = 0;
  const ward = victim.ward;
  if (ward.v > 0 && damage > 0) {
    const stripped = victim.side === 'ashen' && S.data.elements[ward.element]?.strippedBy === h.element;
    const cost = stripped ? S.data.tuning.ward.stripMult : 1;
    absorbed = Math.min(damage, ward.v / cost);
    ward.v -= absorbed * cost;
    S.emit('ward.hit', { actor: victim.id, src: h.src, amount: absorbed, v: ward.v, element: h.element, stripped, x: h.x, y: h.y, z: h.z });
    if (ward.v <= 0.001) breakWard(S, victim);
  }
  const through = damage - absorbed;
  victim.hp = Math.max(victim.immortal ? 1 : 0, victim.hp - through);

  const from = src ?? victim;
  const dx = victim.x - from.x;
  const dz = victim.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  if (h.push && !victim.steady) {
    victim.push.x += (dx / len) * (h.push.x ?? 0);
    victim.push.z += (dz / len) * (h.push.x ?? 0);
  }
  S.emit('hit', {
    src: h.src, victim: victim.id, spell: h.spell, cast: h.cast, cls: h.cls, element: h.element, sheath: h.sheath,
    tags: h.tags ?? [], damage: through, absorbed, x: h.x, y: h.y, z: h.z, dirX: dx / len, dirZ: dz / len,
    heavy: damage >= S.data.tuning.combat.heavyHit, echo: false,
  });
  if (found) react(S, src, victim, h, found);
  else if (h.prime && victim.alive && (through > 0 || S.data.statuses[h.prime.id].throughWard)) {
    addStatus(S, victim, h.prime.id, { stacks: h.prime.stacks, dur: h.prime.dur, owner: h.src });
  }
  if (victim.hp <= 0) fall(S, victim, h);
}

export function updateShift(S, a) {
  const shift = a.shift;
  const at = S.data.tuning.shift;
  if (shift) {
    const passed = (mark) => S.time - DT < shift.t0 + mark && S.time >= shift.t0 + mark;
    const fields = { actor: a.id, from: shift.from, to: shift.to, dur: at.end };
    if (passed(at.ready)) {
      a.element = shift.to;
      a.ward.element = shift.to;
      a.afterglow = { element: shift.from, until: S.time + S.data.tuning.afterglow.dur };
      S.emit('shift.ready', fields);
    }
    if (passed(at.ready + DT)) S.emit('shift.front', fields);
    if (S.time >= shift.until) {
      a.shift = null;
      S.emit('shift.end', fields);
    }
  }
  if (a.afterglow && S.time >= a.afterglow.until) {
    S.emit('afterglow.end', { actor: a.id, element: a.afterglow.element });
    a.afterglow = null;
  }
}

export function updateStatuses(S, a) {
  for (const status of [...a.statuses]) {
    const def = S.data.statuses[status.id];
    if (S.time >= status.until) {
      removeStatus(S, a, status.id, 'expired');
      continue;
    }
    if (def.tick && S.tick % Math.round(def.tick.every / DT) === 0 && standing(a)) {
      a.hp = Math.max(a.immortal ? 1 : 0, a.hp - def.tick.damage * status.stacks);
      a.hp = Math.min(a.hpMax, a.hp + def.tick.heal);
      if (a.hp <= 0) fall(S, a, { src: status.owner, spell: status.id });
    }
  }
}

/** `flow` speeds mana up; a Mirrorpool underfoot has its own, larger factor. */
function manaFactor(S, a) {
  const pool = S.data.spells.mirrorpool.args;
  if (S.zones.some((z) => z.kind === pool.zone && z.side === a.side && contains(z.shape, a.x, a.z, a.r))) return pool.manaRegen;
  return a.statuses.some((s) => s.id === 'flow') ? S.data.statuses.flow.manaRegen : 1;
}

export function updateResources(S, a) {
  const def = S.data.actors[a.kind];
  const ward = a.ward;
  if (ward.lockUntil && S.time >= ward.lockUntil) {
    ward.lockUntil = 0;
    S.emit('ward.unlock', { actor: a.id, element: ward.element, x: a.x, y: a.y + a.h / 2, z: a.z });
  }
  if (ward.committing) {
    const perPoint = S.data.tuning.ward.manaPerPoint;
    const gain = Math.min((def.commit / perPoint) * DT, ward.max - ward.v, a.mana / perPoint);
    if (gain > 0) {
      ward.v += gain;
      a.mana -= gain * perPoint;
      if (ward.v >= ward.max - 0.001) S.emit('ward.full', { actor: a.id, v: ward.v, max: ward.max });
    }
  } else if (standing(a) && !a.act) {
    a.mana = Math.min(a.manaMax, a.mana + def.manaPerS * manaFactor(S, a) * DT);
  }
  if (a.cadence.steps && S.time >= a.cadence.until) {
    a.cadence.steps = 0;
    S.emit('cadence.fade', { actor: a.id, steps: 0 });
  }
}

export function updateMovement(S, a) {
  let vx = 0;
  let vz = 0;
  const speed = S.data.actors[a.kind].run
    * a.statuses.reduce((k, s) => k * (1 - S.data.statuses[s.id].slow * s.stacks), 1);
  if (standing(a) && !a.path && !a.ritual && !blocked(S, a, 'move') && a.act?.phase !== 'tell') {
    if (a.input.x || a.input.z) {
      vx = a.input.x * speed;
      vz = a.input.z * speed;
      a.goal = null;
    } else if (a.goal) {
      const dx = a.goal.x - a.x;
      const dz = a.goal.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.15) a.goal = null;
      else {
        vx = (dx / d) * Math.min(speed, d / DT);
        vz = (dz / d) * Math.min(speed, d / DT);
      }
    }
  }
  a.speed = Math.hypot(vx, vz);
  if (a.speed > 0.05) {
    a.moveYaw = Math.atan2(vx, vz);
    a.yaw = wrapAngle(a.yaw + Math.max(-0.25, Math.min(0.25, wrapAngle(a.moveYaw - a.yaw))));
  }
  if (a.path) return;
  const nx = a.x + (vx + a.push.x) * DT;
  const nz = a.z + (vz + a.push.z) * DT;
  const friction = Math.max(0, 1 - S.data.tuning.combat.friction * DT);
  a.push.x *= friction;
  a.push.z *= friction;
  if (nx !== a.x || nz !== a.z) {
    const out = S.world.resolveCircle(nx, nz, a.r, a.y);
    a.x = out.x;
    a.z = out.z;
  }
  a.y = S.world.groundY(a.x, a.z);
  a.water = S.world.waterDepth(a.x, a.z);
  a.swimming = a.kind !== 'naga' && a.water > S.data.tuning.move.maxWade;
}
