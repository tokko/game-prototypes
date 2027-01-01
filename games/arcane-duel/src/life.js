import {
  clearAction,
  emit,
  opponentOf,
  createIntent,
  hasOpportunity,
  setAction,
  zonePoint,
} from './contracts.js';
import { MIN_FIGHTER_DISTANCE, WALK_SPEED } from './melee.js';

const clamp01 = (value) => Math.max(0, Math.min(1, value));

function limbFunction(fighter, zone) {
  return fighter.limbs[zone]?.function ?? 1;
}

function hasDisabledLeg(fighter) {
  return limbFunction(fighter, 'leftLeg') < 0.2 || limbFunction(fighter, 'rightLeg') < 0.2;
}

function hasDisabledArm(fighter) {
  return limbFunction(fighter, 'leftArm') < 0.2 || limbFunction(fighter, 'rightArm') < 0.2;
}

function recalculateCapacity(fighter, time) {
  const circulation = 0.2 + fighter.blood * 0.8;
  const painControl = 1 - fighter.pain * 0.32;
  const leftArm = limbFunction(fighter, 'leftArm');
  const rightArm = limbFunction(fighter, 'rightArm');
  const legs = (limbFunction(fighter, 'leftLeg') + limbFunction(fighter, 'rightLeg')) * 0.5;

  const frost = fighter.frostUntil > time ? .55 : 1;
  fighter.capacity.move = clamp01(legs * circulation * painControl * frost);
  fighter.capacity.attack = clamp01(rightArm * circulation * painControl);
  fighter.capacity.guard = clamp01((leftArm + rightArm) * 0.5 * circulation * (1 - fighter.pain * 0.25));
  fighter.capacity.cast = clamp01(leftArm * circulation * painControl);
}

function updateReaction(world, fighter, kind, zone) {
  fighter.reaction = { kind, until: world.time + 0.45, zone };
}

function addWound(fighter, impact, severity) {
  const rates = {
    cut: 0.006 + severity * 0.035,
    pierce: 0.004 + severity * 0.03,
    blunt: 0.001 + severity * 0.012,
    arcane: 0.001 + severity * 0.009,
  };
  const bleedRate = rates[impact.kind] ?? 0.003;

  fighter.wounds.push({
    zone: impact.zone,
    kind: impact.kind,
    severity,
    bleedRate,
  });
  fighter.bleedRate = Math.min(0.09, fighter.bleedRate + bleedRate);
  return bleedRate;
}

function woundZone(fighter, impact, severity, world) {
  const part = fighter.limbs[impact.zone];
  if (!part) return false;

  const functionLoss = severity * (impact.kind === 'blunt' ? 0.48 : 0.72);
  const previousFunction = part.function;
  part.function = clamp01(previousFunction - functionLoss);

  const canSever = impact.canSever
    && impact.kind === 'cut'
    && severity >= 0.3
    && (impact.sourceId !== 'enemy' || previousFunction < .75 || severity >= .70)
    && ['head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'].includes(impact.zone);
  if (canSever && !part.severed) {
    part.severed = true;
    part.function = 0;
    emit(world, 'sever', {
      fighterId: fighter.id,
      sourceId: impact.sourceId,
      targetId: fighter.id,
      zone: impact.zone,
      point: impact.point,
      kind: impact.kind,
      energy: impact.energy,
    });
    if (impact.zone === 'head') {
      fighter.fatalAt = fighter.fatalAt ?? world.time + 0.5;
      fighter.deathCause = 'decapitation';
    }
    return true;
  }

  return false;
}

function applyImpact(world, impact) {
  const fighter = world.fighters[impact.targetId];
  const attacker = world.fighters[impact.sourceId];
  if (!fighter || fighter.status === 'dead' || fighter.status === 'incapacitated') return;

  const severity = clamp01(Math.max(0, impact.energy) / 1.6);
  if (severity <= 0) return;

  addWound(fighter, impact, severity);
  fighter.pain = clamp01(fighter.pain + severity * (impact.kind === 'blunt' ? 0.48 : 0.36));
  const severed = woundZone(fighter, impact, severity, world);
  updateReaction(world, fighter, severed ? 'sever' : 'hit', impact.zone);

  if (impact.zone === 'throat' && impact.kind === 'pierce' && severity >= 0.45) {
    fighter.fatalAt = fighter.fatalAt ?? world.time + 1.6;
    fighter.deathCause = fighter.deathCause ?? 'throat';
  }

  recalculateCapacity(fighter, world.time);
  if (fighter.capacity.attack < 0.08 && fighter.action.phase !== 'idle') clearAction(fighter);
  if (fighter.capacity.move < 0.08 && fighter.status === 'active') {
    fighter.status = 'incapacitated';
    clearAction(fighter);
  }

  emit(world, 'hit', {
    fighterId: fighter.id,
    sourceId: attacker?.id ?? impact.sourceId,
    targetId: fighter.id,
    zone: impact.zone,
    point: impact.point,
    kind: impact.kind,
    energy: impact.energy,
    severity,
    rune: impact.rune,
    bleedRate: fighter.bleedRate,
  });
}

function chooseTargetZone(world, enemy, hero) {
  if (limbFunction(hero, 'rightArm') > 0.55 && world.time % 8 < 3) return 'rightArm';
  if (limbFunction(hero, 'leftLeg') > 0.45 && world.time % 11 > 7) return 'leftLeg';
  return world.time % 6 < 2.4 ? 'throat' : 'torso';
}

function enemyShouldSurrender(enemy) {
  return enemy.status === 'active'
    && enemy.blood < 0.72
    && enemy.blood > 0.17
    && (enemy.pain > 0.45 || hasDisabledArm(enemy) || hasDisabledLeg(enemy));
}

function aimAtHero(hero, zone) {
  const offsets = {
    throat: 1.48,
    head: 1.7,
    torso: 1.05,
    leftArm: 1.15,
    rightArm: 1.15,
    leftLeg: 0.35,
    rightLeg: 0.35,
  };
  return { x: hero.position.x, y: offsets[zone] ?? 1.05, z: hero.position.z };
}

/** Enemy tactical intent is recomputed at a readable cadence and returns one-frame command edges. */
export function chooseEnemyIntent(world) {
  const enemy = world.fighters.enemy;
  const hero = world.fighters.hero;
  const guardLine = world.time % 2.7 < 0.9 ? 'left' : world.time % 2.7 < 1.8 ? 'high' : 'right';
  const intent = createIntent({ guardLine });
  if (world.phase !== 'duel' || enemy.status !== 'active' || hero.status === 'dead') return intent;

  if (enemyShouldSurrender(enemy) && enemy.action.phase !== 'committed') {
    enemy.status = 'surrendered';
    enemy.yieldedAt = world.time;
    enemy.wardActive = false;
    enemy.opportunity = { kind: null, until: 0 };
    clearAction(enemy);
    world.ai.mode = 'surrender';
    emit(world, 'surrender', { fighterId: enemy.id, targetId: enemy.id });
    return intent;
  }

  const dx = hero.position.x - enemy.position.x;
  const dz = hero.position.z - enemy.position.z;
  const distance = Math.max(.01, Math.hypot(dx, dz));
  const forwardX = dx / distance;
  const forwardZ = dz / distance;
  const retreating = enemy.blood < 0.65 || enemy.pain > 0.62;
  if (enemy.action.phase !== 'idle') {
    world.ai.mode = 'exchange';
    intent.guardLine = enemy.action.line;
    return intent;
  }
  if (world.ai.exchangePending) {
    world.ai.exchangePending = false;
    world.ai.nextDecisionAt = world.time + 1.35;
  }
  if (hasOpportunity(world, hero) || enemy.parryExposedUntil > world.realTime) {
    world.ai.mode = 'exposed';
    return intent;
  }
  if (world.time < world.ai.nextDecisionAt) {
    const backingOut = world.ai.exchanges > 0;
    const radial = distance < (backingOut ? 3.15 : 2.55) ? -.46 : distance > 4.1 && !retreating ? .24 : 0;
    const orbit = world.ai.exchanges % 2 === 0 ? .39 : -.39;
    intent.move = { x: forwardX * radial - forwardZ * orbit, z: forwardZ * radial + forwardX * orbit };
    world.ai.mode = backingOut ? 'reset' : 'measure';
    return intent;
  }
  const opening = world.ai.openingAttacks < 2;
  const hasSword = enemy.limbs.rightArm.function >= .2;
  const cast = enemy.capacity.cast > .2 && (!hasSword || retreating || (!opening && world.ai.exchanges % 3 === 2 && distance > 3.15));
  if (cast && distance > 2.55) {
    intent.command = 'cast';
    intent.runeInputs = ['spark'];
    intent.aim = aimAtHero(hero, 'torso');
  } else if (retreating || !hasSword) {
    world.ai.mode = 'retreat';
    if (distance < 4.2) intent.move = { x: -forwardX * .52, z: -forwardZ * .52 };
    return intent;
  } else if (distance > 2.10) {
    world.ai.mode = 'approach';
    intent.move = { x: forwardX * .72, z: forwardZ * .72 };
    return intent;
  } else if (opening) {
    intent.guardLine = world.ai.openingAttacks++ === 0 ? 'high' : 'left';
    intent.command = 'attack';
  } else {
    intent.guardLine = ['left', 'right', 'high'][world.ai.exchanges % 3];
    intent.command = world.ai.exchanges % 2 === 0 ? 'thrust' : 'attack';
    intent.targetZone = chooseTargetZone(world, enemy, hero);
  }
  world.ai.exchanges += 1;
  world.ai.exchangePending = true;
  world.ai.mode = 'exchange';
  return intent;
}

/** Resolve the full frame's surviving impacts before updating either fighter's terminal state. */
export function resolveImpacts(world, impacts) {
  for (const impact of impacts) {
    applyImpact(world, impact);
    const victim = world.fighters[impact.targetId];
    if (victim?.status === 'active' && impact.rune === 'force') {
      victim.parryExposedUntil = Math.max(victim.parryExposedUntil || 0, world.realTime + 1.15);
      updateReaction(world, victim, 'stagger', impact.zone);
    }
    if (victim?.status === 'active' && impact.rune === 'frost') {
      victim.frostUntil = world.time + 1.3;
    }
    if (impact.interrupt) {
      const target = world.fighters[impact.targetId];
      if (target?.status === 'active' && ['windup', 'recovery'].includes(target.action.phase)) {
        clearAction(target);
        emit(world, 'hit', {
          sourceId: impact.sourceId,
          targetId: target.id,
          point: impact.point,
          zone: impact.zone,
          kind: 'interrupt',
          energy: impact.energy,
        });
      }
    }
  }
  for (const fighter of Object.values(world.fighters)) recalculateCapacity(fighter, world.time);
}

function updateFighter(world, fighter, dt) {
  if (fighter.status === 'dead') return;

  fighter.blood = clamp01(fighter.blood - fighter.bleedRate * dt);
  fighter.pain = clamp01(fighter.pain - 0.008 * dt);
  if (fighter.reaction.until <= world.time) fighter.reaction = { kind: null, until: 0, zone: null };

  if (fighter.fatalAt !== null && world.time >= fighter.fatalAt) {
    fighter.status = 'dead';
    fighter.wardActive = false;
    clearAction(fighter);
  } else if (fighter.blood <= 0.16) {
    fighter.status = 'incapacitated';
    fighter.wardActive = false;
    clearAction(fighter);
    updateReaction(world, fighter, 'incapacitated', null);
  }

  recalculateCapacity(fighter, world.time);
}

/** Bleeding and condition continue during the duel's settling phase. */
export function update(world, dt) {
  for (const fighter of Object.values(world.fighters)) updateFighter(world, fighter, dt);

  const enemy = world.fighters.enemy;
  if (world.phase === 'duel' && enemyShouldSurrender(enemy) && enemy.action.phase !== 'committed') {
    enemy.status = 'surrendered';
    enemy.yieldedAt = world.time;
    enemy.wardActive = false;
    enemy.opportunity = { kind: null, until: 0 };
    clearAction(enemy);
    world.ai.mode = 'surrender';
    emit(world, 'surrender', { fighterId: enemy.id, targetId: enemy.id });
  }
}

function threatsRemain(world) {
  if (world.projectiles.length > 0) return true;
  return Object.values(world.fighters).some((fighter) => {
    if (fighter.status !== 'dead' && fighter.fatalAt !== null && fighter.fatalAt > world.time) return true;
    if (fighter.status !== 'active' && fighter.status !== 'surrendered') return false;
    return fighter.action.phase === 'windup' || fighter.action.phase === 'committed';
  });
}

function deriveOutcome(world) {
  const hero = world.fighters.hero;
  const enemy = world.fighters.enemy;
  const heroDead = hero.status === 'dead';
  const enemyDead = enemy.status === 'dead';

  if (heroDead && enemyDead) return { kind: 'double-death', winnerId: null, message: 'Both fighters fall.' };
  if (heroDead || hero.status === 'incapacitated') {
    return { kind: 'defeat', winnerId: enemyDead || enemy.status === 'incapacitated' ? null : 'enemy', message: 'You can no longer fight.' };
  }
  if (enemyDead) {
    if (world.resolution?.kind === 'execute' && enemy.deathCause === 'execution') {
      return { kind: 'execution', winnerId: 'hero', message: 'The surrendered opponent is executed.' };
    }
    return { kind: 'victory', winnerId: 'hero', message: 'The opponent can no longer fight.' };
  }
  if (enemy.status === 'incapacitated') return { kind: 'victory', winnerId: 'hero', message: 'The opponent can no longer fight.' };
  if (enemy.status === 'surrendered' && world.resolution?.kind === 'accept') {
    return { kind: 'surrender', winnerId: 'hero', message: 'The opponent surrenders.' };
  }
  return { kind: 'victory', winnerId: 'hero', message: 'The duel is over.' };
}

/** Player can accept or execute a surrender. End only after already committed danger resolves. */
export function finish(world, intents) {
  const enemy = world.fighters.enemy;
  const hero = world.fighters.hero;
  const heroIntent = intents.hero;

  if (!world.resolution && enemy.status === 'surrendered') {
    if (heroIntent.command === 'accept') {
      world.resolution = { kind: 'accept', requestedAt: world.time };
      world.phase = 'settling';
    } else if (heroIntent.command === 'execute' && hero.status === 'active' && hero.limbs.rightArm.function >= .2
      && ['idle', 'recovery'].includes(hero.action.phase)) {
      world.resolution = { kind: 'execute', requestedAt: world.time };
      const gap = Math.hypot(hero.position.x - enemy.position.x, hero.position.z - enemy.position.z);
      const approach = Math.max(0, gap - MIN_FIGHTER_DISTANCE) / (WALK_SPEED * Math.max(.08, hero.capacity.move));
      const strikeStart = Math.max(approach, (enemy.yieldedAt ?? world.time) + .65 - world.time);
      const hitAt = strikeStart + .51;
      setAction(hero, 'execution', 'windup', hitAt + .82, {
        approach, strikeStart, hitAt, commitAt: strikeStart + .34, recoveryAt: hitAt + .20,
      });
      world.phase = 'settling';
    }
  }

  if (world.resolution?.kind === 'execute' && enemy.deathCause !== 'execution') {
    const action = hero.action;
    if (hero.status !== 'active' || enemy.status !== 'surrendered') {
      clearAction(hero);
      world.resolution.kind = 'combat';
    } else if (action.kind !== 'execution' || hero.limbs.rightArm.function < .2) {
      clearAction(hero);
      world.resolution = null;
      world.phase = 'duel';
    } else if (action.elapsed >= action.hitAt) {
      action.hitDone = true;
      enemy.status = 'dead';
      enemy.deathCause = 'execution';
      enemy.wardActive = false;
      clearAction(enemy);
      emit(world, 'execute', { fighterId: 'hero', sourceId: 'hero', targetId: 'enemy', point: zonePoint(enemy, 'throat') });
    }
  }
  const action = hero.action;
  if (action.kind === 'execution') {
    if (action.elapsed >= action.duration) clearAction(hero);
    else action.phase = action.elapsed >= action.recoveryAt ? 'recovery' : action.elapsed >= action.commitAt ? 'committed' : 'windup';
  }

  if (!world.resolution && Object.values(world.fighters).some((fighter) =>
    fighter.status === 'dead' || fighter.status === 'incapacitated'
  )) {
    world.resolution = { kind: 'combat', requestedAt: world.time };
    world.phase = 'settling';
  }

  if (world.phase === 'settling' && hero.action.kind !== 'execution' && !threatsRemain(world)) {
    world.outcome = deriveOutcome(world);
    world.phase = 'ended';
    emit(world, 'outcome', { kind: world.outcome.kind, winnerId: world.outcome.winnerId, message: world.outcome.message });
  }
}

