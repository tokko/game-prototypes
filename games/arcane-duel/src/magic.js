import {
  canRaiseWard,
  canStartAction,
  clearAction,
  emit,
  grantOpportunity,
  hasOpportunity,
  opponentOf,
  queueImpact,
  setAction,
  zonePoint,
} from './contracts.js';

const ACTIONS = new Set(['cantrip', 'counter', 'cast', 'pistol', 'reload']);
const MANA_REGEN = 7;
const WARD_COST_PER_ENERGY = 12;

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function subtract(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function scale(vector, amount) {
  return { x: vector.x * amount, y: vector.y * amount, z: vector.z * amount };
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function magnitude(vector) {
  return Math.sqrt(dot(vector, vector));
}

function normalize(vector) {
  const length = magnitude(vector);
  return length > 0.0001 ? scale(vector, 1 / length) : { x: 0, y: 0, z: 1 };
}

function distance(a, b) {
  return magnitude(subtract(a, b));
}

function aimedPoint(world, fighter, intent) {
  if (intent.aim && Number.isFinite(intent.aim.x) && Number.isFinite(intent.aim.y) && Number.isFinite(intent.aim.z)) {
    return intent.aim;
  }
  const opponent = opponentOf(world, fighter.id);
  return { ...opponent.position, y: 1.25 };
}

function projectileOrigin(fighter) {
  return {
    x: fighter.position.x + Math.sin(fighter.facing) * 0.35,
    y: 1.2,
    z: fighter.position.z + Math.cos(fighter.facing) * 0.35,
  };
}

function launch(world, fighter, intent, kind, options = {}) {
  const origin = options.origin ?? projectileOrigin(fighter);
  const target = aimedPoint(world, fighter, intent);
  const direction = normalize(subtract(target, origin));
  const projectile = {
    id: world.nextId++,
    ownerId: fighter.id,
    kind,
    position: origin,
    previousPosition: { ...origin },
    velocity: scale(direction, options.speed ?? 15),
    radius: options.radius ?? 0.14,
    energy: options.energy ?? 1,
    zone: intent.targetZone || 'torso',
    expiresAt: world.time + (options.lifetime ?? 2.2),
    interceptable: options.interceptable ?? true,
    damageKind: options.damageKind ?? 'arcane',
    source: options.source ?? kind,
    canSever: options.canSever ?? false,
    rune: options.rune,
  };
  world.projectiles.push(projectile);
  emit(world, 'cast', {
    fighterId: fighter.id,
    sourceId: fighter.id,
    targetId: opponentOf(world, fighter.id).id,
    point: origin,
    kind,
    energy: projectile.energy,
  });
  return projectile;
}

function recipe(runes) {
  const key = runes.join('+');
  if (key === 'spark+force' || key === 'force+spark') {
    return { kind: 'spell', energy: 1.2, speed: 13, radius: 0.22, cost: 18 };
  }
  if (key === 'spark+frost' || key === 'frost+spark') {
    return { kind: 'spell', energy: 1.45, speed: 10, radius: 0.19, cost: 20 };
  }
  if (key.includes('force') && key.includes('frost')) {
    return { kind: 'spell', energy: 1.8, speed: 9, radius: 0.3, cost: 28 };
  }
  if (key.split('+').length >= 3) {
    return { kind: 'spell', energy: 2.1, speed: 11, radius: 0.3, cost: 32 };
  }
  if (key === 'force') return { kind: 'spell', energy: 1.1, speed: 12, radius: 0.2, cost: 14 };
  if (key === 'frost') return { kind: 'spell', energy: 1.15, speed: 10, radius: 0.2, cost: 14 };
  return { kind: 'spell', energy: 0.9, speed: 18, radius: 0.12, cost: 10 };
}

function payMana(fighter, amount) {
  if (fighter.mana < amount) return false;
  fighter.mana -= amount;
  return true;
}

function canCast(fighter) {
  return fighter.status === 'active' && fighter.capacity.cast > 0;
}

function canUsePistol(fighter) {
  return fighter.status === 'active' && (fighter.limbs.leftArm?.function ?? 1) >= .2;
}

function startAction(fighter, kind, phase, duration, details = {}) {
  setAction(fighter, kind, phase, duration, details);
}

function consumeOpportunity(fighter) {
  fighter.opportunity.kind = null;
  fighter.opportunity.until = 0;
}

function startCantrip(world, fighter, intent) {
  if (!canCast(fighter) || !canStartAction(fighter) || world.time < fighter.cooldowns.cantrip || !payMana(fighter, 3)) return;
  fighter.wardActive = false;
  fighter.cooldowns.cantrip = world.time + 0.38;
  startAction(fighter, 'cantrip', 'recovery', 0.22);
  const rune = intent.runeInputs[0] || 'spark';
  const cantrip = rune === 'force'
    ? { speed: 14, energy: 0.16, radius: 0.18 }
    : rune === 'frost'
      ? { speed: 17, energy: 0.14, radius: 0.16 }
      : { speed: 24, energy: 0.12, radius: 0.12 };
  const projectile = launch(world, fighter, intent, 'cantrip', {
    ...cantrip,
    lifetime: 0.6,
    source: 'cantrip',
    interceptable: false,
    rune,
  });
  projectile.zone = 'torso';
}

function startCounter(world, fighter, intent) {
  if (!canCast(fighter) || !canStartAction(fighter) || world.time < fighter.cooldowns.counter || !payMana(fighter, 8)) return;
  fighter.cooldowns.counter = world.time + 0.28;
  startAction(fighter, 'counter', 'windup', 0.16, { aim: aimedPoint(world, fighter, intent) });
  emit(world, 'cast', { fighterId: fighter.id, kind: 'counter', point: projectileOrigin(fighter) });
}

function beginCast(world, fighter, intent) {
  if (!canCast(fighter)) return;
  const runes = intent.runeInputs.filter(rune => ['spark', 'force', 'frost'].includes(rune));
  if (runes.length) fighter.combo.push(...runes);
  if (fighter.combo.length && (intent.comboHeld || !fighter.heldSpell)) {
    fighter.heldSpell = { runes: fighter.combo.slice(0, 3), ...recipe(fighter.combo.slice(0, 3)) };
  }
  if (!canCast(fighter) || intent.comboHeld || intent.command !== 'cast' || !fighter.heldSpell || !canStartAction(fighter)) return;
  const spell = fighter.heldSpell;
  if (!payMana(fighter, spell.cost)) return;
  fighter.heldSpell = null;
  fighter.combo = [];
  const opponent = opponentOf(world, fighter.id);
  if (fighter.id === 'enemy' && intent.runeInputs.length) {
    startAction(fighter, 'cast', 'windup', 0.2, {
      spell,
      aim: intent.aim || { ...opponent.position, y: 1.25 },
      zone: intent.targetZone || 'torso',
    });
    return;
  }
  startAction(fighter, 'cast', 'windup', 0.2, {
    spell,
    aim: aimedPoint(world, fighter, intent),
    zone: intent.targetZone || 'torso',
  });
}

function startPistol(world, fighter, intent) {
  if (!canUsePistol(fighter) || !canStartAction(fighter) || world.time < fighter.cooldowns.pistol || !fighter.pistolLoaded) return;
  fighter.wardActive = false;
  startAction(fighter, 'pistol', 'windup', .32, {
    aim: aimedPoint(world, fighter, intent),
    zone: intent.targetZone || 'torso',
    triggered: intent.command === 'pistol',
  });
}

function startReload(fighter) {
  if (!canUsePistol(fighter) || !canStartAction(fighter) || fighter.pistolLoaded) return;
  startAction(fighter, 'reload', 'committed', 1.65);
}

function startCounterFollowup(world, fighter, intent) {
  if (!canCast(fighter) || !hasOpportunity(world, fighter) || fighter.opportunity.kind !== 'counter') return;
  if (!canStartAction(fighter) && fighter.action.phase !== 'recovery') return;
  if (fighter.action.phase === 'recovery') clearAction(fighter);
  consumeOpportunity(fighter);
  const target = aimedPoint(world, fighter, intent);
  startAction(fighter, 'cast', 'windup', 0.1, {
    spell: { kind: 'spell', energy: 1.6, speed: 18, radius: 0.2, cost: 0 },
    aim: target,
    zone: intent.targetZone || 'torso',
  });
  emit(world, 'attack', { fighterId: fighter.id, kind: 'counterattack', point: target });
}

function fireAction(world, fighter) {
  const opponent = opponentOf(world, fighter.id);
  const intent = { aim: fighter.action.aim, targetZone: fighter.action.zone || 'torso' };
  if (fighter.action.kind === 'counter') {
    launch(world, fighter, intent, 'counter', {
      speed: 26,
      radius: 0.1,
      energy: 0,
      lifetime: 1.4,
      interceptable: false,
      source: 'counter',
    });
    return;
  }
  if (fighter.action.kind === 'pistol') {
    const facing = fighter.facing;
    const origin = {
      x: fighter.position.x + Math.cos(facing) * .27 + Math.sin(facing) * .67,
      y: fighter.position.y + 1.28,
      z: fighter.position.z - Math.sin(facing) * .27 + Math.cos(facing) * .67,
    };
    launch(world, fighter, intent, 'pistol', {
      speed: 42,
      radius: 0.1,
      energy: 2.2,
      lifetime: 1.2,
      source: 'pistol',
      damageKind: 'pierce',
      canSever: true,
      origin,
    });
    emit(world, 'pistol', { fighterId: fighter.id, targetId: opponent.id, point: origin, kind: 'fire' });
    return;
  }
  if (fighter.action.kind === 'cast') {
    const spell = fighter.action.spell || recipe(['spark']);
    launch(world, fighter, intent, 'spell', spell);
  }
}

function segmentIntersects(a0, a1, b0, b1, radius) {
  const start = subtract(a0, b0);
  const travel = subtract(subtract(a1, a0), subtract(b1, b0));
  const denominator = dot(travel, travel);
  const t = denominator > 0.000001 ? Math.max(0, Math.min(1, -dot(start, travel) / denominator)) : 0;
  return magnitude(add(start, scale(travel, t))) <= radius;
}

function projectileHitsFighter(projectile, fighter) {
  const pistol = projectile.kind === 'pistol';
  const center = pistol ? zonePoint(fighter, projectile.zone) : { ...fighter.position, y: 1.15 };
  const segment = subtract(projectile.position, projectile.previousPosition);
  const lengthSquared = dot(segment, segment);
  const offset = subtract(center, projectile.previousPosition);
  const t = lengthSquared > 0.000001 ? Math.max(0, Math.min(1, dot(offset, segment) / lengthSquared)) : 0;
  const closest = add(projectile.previousPosition, scale(segment, t));
  const radius = pistol ? (projectile.zone === 'torso' ? fighter.radius : .20) : fighter.radius + .34;
  return distance(closest, center) <= radius + projectile.radius;
}

function resolveInterceptions(world) {
  for (let i = 0; i < world.projectiles.length; i += 1) {
    const counter = world.projectiles[i];
    if (counter.kind !== 'counter' || counter.intercepted || counter.expiresAt <= world.time) continue;
    for (let j = 0; j < world.projectiles.length; j += 1) {
      const incoming = world.projectiles[j];
      if (incoming.intercepted || incoming.expiresAt <= world.time || !incoming.interceptable || incoming.ownerId === counter.ownerId) continue;
      if (!segmentIntersects(counter.previousPosition, counter.position, incoming.previousPosition, incoming.position, counter.radius + incoming.radius)) continue;
      counter.intercepted = true;
      incoming.intercepted = true;
      const point = scale(add(counter.position, incoming.position), 0.5);
      emit(world, 'intercept', {
        fighterId: counter.ownerId,
        sourceId: counter.ownerId,
        targetId: incoming.ownerId,
        point,
        kind: 'counter',
        energy: incoming.energy,
      });
      if (counter.ownerId === 'hero') grantOpportunity(world, 'hero', 'counter');
      break;
    }
  }
}

function updateProjectiles(world, dt) {
  for (const projectile of world.projectiles) {
    projectile.previousPosition = { ...projectile.position };
    projectile.position = add(projectile.position, scale(projectile.velocity, dt));
  }
  resolveInterceptions(world);
  for (const projectile of world.projectiles) {
    if (projectile.intercepted || projectile.expiresAt <= world.time) continue;
    const target = opponentOf(world, projectile.ownerId);
    if (!projectileHitsFighter(projectile, target)) continue;
    if (projectile.kind === 'counter') continue;
    const impactKind = projectile.damageKind || 'arcane';
    queueImpact(world, {
      sourceId: projectile.ownerId,
      targetId: target.id,
      source: projectile.source || projectile.kind,
      kind: impactKind,
      zone: projectile.zone,
      energy: projectile.energy,
      canBlock: projectile.kind === 'pistol' || projectile.kind === 'spell',
      canParry: projectile.kind !== 'pistol',
      canSever: projectile.canSever,
      interrupt: projectile.rune === 'spark',
      rune: projectile.rune,
      point: projectile.position,
    });
    projectile.intercepted = true;
  }
  world.projectiles = world.projectiles.filter(projectile => !projectile.intercepted && projectile.expiresAt > world.time);
}

function updateAction(world, fighter, intent) {
  const action = fighter.action;
  if (fighter.status === 'dead') {
    fighter.wardActive = false;
    clearAction(fighter);
    return;
  }
  if (!ACTIONS.has(action.kind)) return;
  if (action.kind === 'pistol' && action.phase === 'windup') {
    if (!canUsePistol(fighter)) {
      clearAction(fighter);
      return;
    }
    if (intent.command === 'pistol' || intent.pistolHeld) {
      action.aim = aimedPoint(world, fighter, intent);
      action.zone = intent.targetZone || 'torso';
    }
    if (intent.command === 'pistol') action.triggered = true;
    if (!action.triggered) {
      if (!intent.pistolHeld) clearAction(fighter);
      return;
    }
  }
  if (action.phase === 'windup' && action.elapsed >= action.duration) {
    action.phase = 'committed';
    action.elapsed = 0;
    if (action.kind === 'counter') {
      fireAction(world, fighter);
      action.phase = 'recovery';
      action.elapsed = 0;
      action.duration = 0.24;
    } else if (action.kind === 'pistol') {
      fighter.pistolLoaded = false;
      fighter.cooldowns.pistol = world.time + .35;
      action.duration = .16;
      fireAction(world, fighter);
    } else if (action.kind === 'cast' && action.spell) {
      fireAction(world, fighter);
    }
    return;
  }
  if (action.phase === 'committed' && action.elapsed >= action.duration) {
    action.phase = 'recovery';
    action.elapsed = 0;
    action.duration = action.kind === 'reload' ? 0.16 : 0.24;
    if (action.kind === 'reload') {
      fighter.pistolLoaded = true;
      emit(world, 'reload', { fighterId: fighter.id, kind: 'complete' });
    }
    return;
  }
  if (action.phase === 'recovery' && action.elapsed >= action.duration) clearAction(fighter);
}

function handleCommand(world, fighter, intent) {
  if (intent.command === 'riposte') {
    startCounterFollowup(world, fighter, intent);
    return;
  }
  if (intent.command === 'cantrip' || (intent.runeInputs.length && !intent.comboHeld && intent.command !== 'cast')) {
    startCantrip(world, fighter, intent);
    return;
  }
  if (intent.command === 'counter') startCounter(world, fighter, intent);
  if (intent.command === 'pistol' || intent.pistolHeld) startPistol(world, fighter, intent);
  if (intent.command === 'reload') startReload(fighter);
  if (intent.runeInputs.length || intent.command === 'cast') beginCast(world, fighter, intent);
}

export function update(world, intents, dt) {
  for (const fighter of Object.values(world.fighters)) {
    const intent = intents[fighter.id];
    if (!intent) continue;
    updateAction(world, fighter, intent);
    if (!fighter.wardActive && fighter.status === 'active') fighter.mana = Math.min(fighter.maxMana, fighter.mana + MANA_REGEN * dt);

    if (intent.wardHeld && canRaiseWard(fighter)) {
      if (fighter.action.phase === 'recovery') clearAction(fighter);
      fighter.wardActive = true;
    } else if (!intent.wardHeld || fighter.action.phase === 'committed') {
      fighter.wardActive = false;
    }
    handleCommand(world, fighter, intent);
    if (fighter.action.phase === 'windup' || fighter.action.phase === 'committed') fighter.wardActive = false;
  }
  updateProjectiles(world, dt);
}

export function defend(world, impact) {
  const defender = world.fighters[impact.targetId];
  if (!defender?.wardActive || defender.mana <= 0) return impact;
  const absorbed = Math.min(impact.energy, defender.mana / WARD_COST_PER_ENERGY);
  if (absorbed <= 0) return impact;
  defender.mana = Math.max(0, defender.mana - absorbed * WARD_COST_PER_ENERGY);
  const remainder = impact.energy - absorbed;
  emit(world, 'ward-hit', {
    fighterId: defender.id,
    sourceId: impact.sourceId,
    targetId: defender.id,
    point: impact.point,
    kind: impact.kind,
    energy: absorbed,
    manaSpent: absorbed * WARD_COST_PER_ENERGY,
  });
  if (defender.mana <= 0.001) {
    defender.mana = 0;
    defender.wardActive = false;
    emit(world, 'ward-break', { fighterId: defender.id, point: impact.point, kind: impact.kind });
  }
  if (remainder <= 0.001) return null;
  return { ...impact, energy: remainder };
}
