import {
  ARENA_RADIUS,
  LINES,
  ZONES,
  canStartAction,
  clearAction,
  emit,
  faceOpponent,
  grantOpportunity,
  hasOpportunity,
  opponentOf,
  queueImpact,
  setAction,
  zonePoint,
} from './contracts.js';

const MELEE_KINDS = new Set(['slash', 'thrust', 'riposte']);
const ACTION_TIMING = {
  slash: { commitAt: .34, hitAt: .49, recoveryAt: .75, duration: 1.2, reach: 1.9, energy: 0.8 },
  thrust: { commitAt: .40, hitAt: .55, recoveryAt: .80, duration: 1.28, reach: 2.15, energy: 1.05 },
  riposte: { commitAt: .085, hitAt: .18, recoveryAt: .34, duration: .61, reach: 2.25, energy: 1.35 },
};
export const WALK_SPEED = 2.1;
export const MIN_FIGHTER_DISTANCE = 1.25;
const ARENA_EDGE = ARENA_RADIUS - 0.55;

function horizontalDistance(a, b) {
  return Math.hypot(b.position.x - a.position.x, b.position.z - a.position.z);
}

export function inSlashRange(fighter, target) {
  return horizontalDistance(fighter, target) <= ACTION_TIMING.slash.reach + target.radius;
}

function validLine(line) {
  return LINES.includes(line) ? line : 'high';
}

function validZone(zone) {
  return ZONES.includes(zone) ? zone : 'torso';
}

function hasFunctionalArm(fighter, side) {
  const arm = fighter.limbs[`${side}Arm`];
  return !arm?.severed && (arm?.function ?? 1) >= 0.2;
}

function getTiming(kind, fighter, pressingOpening) {
  const base = ACTION_TIMING[kind];
  const attackScale = Math.max(0.4, fighter.capacity.attack) * (pressingOpening && kind !== 'riposte' ? 1.5 : 1);
  const tell = fighter.id === 'enemy' ? .42 : 0;
  return {
    ...base,
    commitAt: base.commitAt / attackScale + tell,
    hitAt: base.hitAt / attackScale + tell,
    recoveryAt: base.recoveryAt / attackScale + tell,
    duration: base.duration / attackScale + tell,
  };
}

function startMeleeAction(world, fighter, kind, intent) {
  if (!hasFunctionalArm(fighter, 'right')) return false;
  const target = opponentOf(world, fighter.id);
  const pressingOpening = fighter.id === 'hero' && target.parryExposedUntil > world.realTime;
  const timing = getTiming(kind, fighter, pressingOpening);

  if (kind === 'riposte' && horizontalDistance(fighter, target) > timing.reach) return false;

  fighter.wardActive = false;
  setAction(fighter, kind, 'windup', timing.duration, {
    line: validLine(intent.guardLine),
    zone: validZone(intent.targetZone),
    commitAt: timing.commitAt,
    hitAt: timing.hitAt,
    recoveryAt: timing.recoveryAt,
    reach: timing.reach,
    energy: timing.energy,
  });
  emit(world, 'attack', { fighterId: fighter.id, kind, zone: fighter.action.zone, line: fighter.action.line, pressingOpening });
  return true;
}

function advanceMeleeAction(world, fighter) {
  const action = fighter.action;
  if (action.phase === 'idle') return;

  if (MELEE_KINDS.has(action.kind)) {
    if (!action.hitDone && action.elapsed >= action.hitAt) {
      action.hitDone = true;
      const target = opponentOf(world, fighter.id);
      if (hasFunctionalArm(fighter, 'right') && target.status === 'active') {
        if (horizontalDistance(fighter, target) <= action.reach + target.radius) resolveMeleeHit(world, fighter);
        else emit(world, 'miss', { fighterId: fighter.id, targetId: target.id, kind: action.kind });
      }
    }

    action.phase = action.elapsed >= action.recoveryAt
      ? 'recovery'
      : action.elapsed >= action.commitAt ? 'committed' : 'windup';
    if (action.elapsed >= action.duration) {
      clearAction(fighter);
    }
    return;
  }
}

function resolveMeleeHit(world, fighter) {
  const action = fighter.action;
  const target = opponentOf(world, fighter.id);
  const impactEnergy = action.energy * fighter.capacity.attack;
  const impact = {
    sourceId: fighter.id,
    targetId: target.id,
    source: 'melee',
    kind: action.kind === 'thrust' || action.kind === 'riposte' ? 'pierce' : 'cut',
    line: action.line,
    zone: action.zone,
    energy: impactEnergy,
    canParry: true,
    canBlock: true,
    canSever: action.kind === 'slash',
    point: zonePoint(target, action.zone),
  };
  queueImpact(world, impact);
  emit(world, 'attack', { fighterId: fighter.id, targetId: target.id, kind: action.kind, point: impact.point });
}

function moveFighter(world, fighter, intent, dt) {
  if (fighter.status !== 'active') {
    fighter.velocity.x = 0;
    fighter.velocity.z = 0;
    return;
  }

  const inputLength = Math.hypot(intent.move.x || 0, intent.move.z || 0);
  const scale = inputLength > 1 ? 1 / inputLength : 1;
  const phaseScale = fighter.action.kind === 'execution' ? 1 : fighter.action.phase === 'committed' ? .22
    : fighter.action.phase === 'windup' ? .55
      : fighter.action.phase === 'recovery' ? .65
        : intent.comboHeld || fighter.heldSpell || intent.wardHeld || intent.blockHeld ? .72 : 1;
  const speed = WALK_SPEED * Math.max(0, fighter.capacity.move) * phaseScale;
  fighter.velocity.x = (intent.move.x || 0) * scale * speed;
  fighter.velocity.z = (intent.move.z || 0) * scale * speed;
  fighter.position.x += fighter.velocity.x * dt;
  fighter.position.z += fighter.velocity.z * dt;

  const radius = Math.hypot(fighter.position.x, fighter.position.z);
  if (radius > ARENA_EDGE) {
    const boundaryScale = ARENA_EDGE / radius;
    fighter.position.x *= boundaryScale;
    fighter.position.z *= boundaryScale;
    fighter.velocity.x = 0;
    fighter.velocity.z = 0;
  }
}

function separateFighters(world) {
  const hero = world.fighters.hero;
  const enemy = world.fighters.enemy;
  const dx = enemy.position.x - hero.position.x;
  const dz = enemy.position.z - hero.position.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= MIN_FIGHTER_DISTANCE) return;

  const nx = distance > 0.001 ? dx / distance : 0;
  const nz = distance > 0.001 ? dz / distance : 1;
  const correction = (MIN_FIGHTER_DISTANCE - distance) * 0.5;
  hero.position.x -= nx * correction;
  hero.position.z -= nz * correction;
  enemy.position.x += nx * correction;
  enemy.position.z += nz * correction;
}

function handleCommand(world, fighter, intent) {
  const riposte = (intent.command === 'attack' || intent.command === 'riposte')
    && hasOpportunity(world, fighter) && fighter.opportunity.kind === 'riposte';
  if (riposte) {
    if (['idle', 'recovery'].includes(fighter.action.phase)) {
      if (startMeleeAction(world, fighter, 'riposte', intent)) fighter.opportunity = { kind: null, until: 0 };
      else emit(world, 'miss', { fighterId: fighter.id, kind: 'riposte' });
    }
    return;
  }
  if (!canStartAction(fighter)) return;
  if (intent.command === 'attack') {
    startMeleeAction(world, fighter, 'slash', intent);
    return;
  }
  if (intent.command === 'thrust') {
    startMeleeAction(world, fighter, 'thrust', intent);
    return;
  }
}

function updateGuardState(world, fighter) {
  const committedAction = fighter.action.phase === 'windup' || fighter.action.phase === 'committed';
  const parryExposed = (fighter.parryExposedUntil || 0) > world.realTime;
  fighter.guardActive = fighter.status === 'active'
    && fighter.capacity.guard > 0
    && !committedAction
    && !parryExposed;
}

export function update(world, intents, dt) {
  for (const id of ['hero', 'enemy']) {
    const fighter = world.fighters[id];
    const intent = intents[id];
    fighter.guardLine = validLine(intent.guardLine);
    fighter.blockHeld = Boolean(intent.blockHeld);

    if (fighter.action.kind === 'execution') {
      const target = opponentOf(world, id);
      const gap = horizontalDistance(fighter, target);
      const advance = target.status === 'surrendered' && fighter.action.elapsed < fighter.action.approach && gap > MIN_FIGHTER_DISTANCE;
      const scale = advance ? Math.min(1, (gap - MIN_FIGHTER_DISTANCE) / Math.max(.001, dt * WALK_SPEED)) / gap : 0;
      moveFighter(world, fighter, { move: { x: (target.position.x - fighter.position.x) * scale, z: (target.position.z - fighter.position.z) * scale } }, dt);
    } else {
      moveFighter(world, fighter, intent, dt);
    }
    faceOpponent(world, fighter);

    if (fighter.action.phase !== 'idle' && fighter.status === 'active') {
      fighter.action.elapsed += dt;
      advanceMeleeAction(world, fighter);
    }
    handleCommand(world, fighter, intent);
    updateGuardState(world, fighter);
  }

  separateFighters(world);

}

export function defend(world, impact) {
  const fighter = world.fighters[impact.targetId];
  if (!fighter || fighter.status !== 'active' || !impact.canParry && !impact.canBlock) return impact;
  if (!fighter.guardActive
    || fighter.action.phase === 'windup'
    || fighter.action.phase === 'committed'
    || (fighter.parryExposedUntil || 0) > world.realTime
    || fighter.capacity.guard <= 0) return impact;

  if (fighter.blockHeld && impact.source === 'melee' && impact.canBlock
    && (hasFunctionalArm(fighter, 'right') || (fighter.id === 'enemy' && hasFunctionalArm(fighter, 'left')))) {
    emit(world, 'block', {
      fighterId: fighter.id,
      sourceId: impact.sourceId,
      targetId: fighter.id,
      point: impact.point,
      zone: impact.zone,
      kind: impact.kind,
      energy: impact.energy,
    });
    return null;
  }

  if (impact.canParry && impact.line === fighter.guardLine && hasFunctionalArm(fighter, 'right')) {
    emit(world, 'parry', {
      fighterId: fighter.id,
      sourceId: impact.sourceId,
      targetId: fighter.id,
      point: impact.point,
      zone: impact.zone,
      kind: impact.kind,
      energy: impact.energy,
    });
    grantOpportunity(world, fighter.id, 'riposte');
    const attacker = world.fighters[impact.sourceId];
    if (attacker?.status === 'active') {
      attacker.parryExposedUntil = Math.max(attacker.parryExposedUntil || 0, fighter.opportunity.until);
      attacker.guardActive = false;
    }
    return null;
  }

  return impact;
}
