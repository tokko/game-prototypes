/** Shared, renderer-independent state for the Arcane Duel domains. Units are metres and seconds. */
export const LINES = Object.freeze(['left', 'high', 'right']);
export const ZONES = Object.freeze(['head', 'throat', 'torso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']);
export const FIGHTER_IDS = Object.freeze(['hero', 'enemy']);
export const ARENA_RADIUS = 8;

/** All command names are input edges. wardHeld, blockHeld and comboHeld are continuous. */
export const COMMANDS = Object.freeze([
  'attack', 'thrust', 'riposte', 'cantrip', 'counter', 'cast', 'pistol', 'reload',
  'accept', 'execute',
]);

/**
 * Input uses world-space movement and an absolute world-space aim point.
 * runeInputs contains new presses this frame from the vocabulary spark, force, frost.
 * command is at most one action edge per frame. targetZone is the aimed anatomical region.
 */
export function createIntent(overrides = {}) {
  return {
    move: { x: 0, z: 0 },
    guardLine: 'high',
    blockHeld: false,
    pistolHeld: false,
    wardHeld: false,
    comboHeld: false,
    runeInputs: [],
    command: null,
    targetZone: 'torso',
    aim: null,
    ...overrides,
  };
}

const ZONE_OFFSETS = {
  head: [1.72, 0], throat: [1.54, 0], torso: [1.22, 0],
  leftArm: [1.24, .42], rightArm: [1.24, -.42],
  leftLeg: [.47, .23], rightLeg: [.47, -.23],
};

export function zonePoint(fighter, zone) {
  const [height, side] = ZONE_OFFSETS[zone] ?? ZONE_OFFSETS.torso;
  return {
    x: fighter.position.x + Math.cos(fighter.facing) * side,
    y: fighter.position.y + height,
    z: fighter.position.z - Math.sin(fighter.facing) * side,
  };
}

/** Melee owns the action clock. Magic can start its actions and cancel recovery through these helpers. */
export function idleAction() {
  return { kind: 'idle', phase: 'idle', line: 'high', zone: 'torso', elapsed: 0, duration: 0, hitDone: false };
}

export function setAction(fighter, kind, phase, duration, details = {}) {
  fighter.action = { ...idleAction(), kind, phase, duration, ...details };
}

export function clearAction(fighter) {
  fighter.action = idleAction();
}

export function canStartAction(fighter) {
  return fighter.status === 'active' && fighter.action.phase === 'idle';
}

export function canRaiseWard(fighter) {
  return fighter.status === 'active'
    && fighter.capacity.cast > 0
    && fighter.mana > 0
    && (fighter.action.phase === 'idle' || fighter.action.phase === 'recovery');
}

export function opponentOf(world, fighterId) {
  return world.fighters[fighterId === 'hero' ? 'enemy' : 'hero'];
}

function createFighter(id, z) {
  return {
    id,
    position: { x: 0, y: 0, z },
    velocity: { x: 0, z: 0 },
    facing: id === 'hero' ? Math.PI : 0,
    radius: 0.38,
    guardLine: 'high',
    guardActive: true,
    blockHeld: false,
    action: idleAction(),
    opportunity: { kind: null, until: 0 },
    mana: 100,
    maxMana: 100,
    wardActive: false,
    combo: [],
    heldSpell: null,
    pistolLoaded: true,
    cooldowns: { cantrip: 0, counter: 0, pistol: 0 },
    status: 'active',
    blood: 1,
    bleedRate: 0,
    pain: 0,
    wounds: [],
    limbs: {
      head: { function: 1, severed: false },
      leftArm: { function: 1, severed: false },
      rightArm: { function: 1, severed: false },
      leftLeg: { function: 1, severed: false },
      rightLeg: { function: 1, severed: false },
    },
    capacity: { move: 1, attack: 1, guard: 1, cast: 1 },
    fatalAt: null,
    deathCause: null,
    reaction: { kind: null, until: 0, zone: null },
  };
}

/** Create a fresh state for restart. Presentation recreates its transient effects when this object changes. */
export function createWorld() {
  return {
    time: 0,
    realTime: 0,
    dt: 0,
    timeScale: 1,
    frame: 0,
    nextId: 1,
    phase: 'duel',
    outcome: null,
    resolution: null,
    fighters: { hero: createFighter('hero', 2.8), enemy: createFighter('enemy', -2.8) },
    projectiles: [],
    impacts: [],
    events: [],
    ai: { nextDecisionAt: 2.6, openingAttacks: 0, exchanges: 0, exchangePending: false, mode: 'measure' },
  };
}

/**
 * opportunity.until uses realTime so slowdown and the prompt share one expiry.
 * All other deadlines (cooldowns, fatalAt, reaction.until, projectile.expiresAt) use world.time.
 */
export function grantOpportunity(world, fighterId, kind, realSeconds = 0.85) {
  world.fighters[fighterId].opportunity = { kind, until: world.realTime + realSeconds };
  emit(world, 'opportunity', { fighterId, kind });
}

export function hasOpportunity(world, fighter) {
  return fighter.status === 'active'
    && fighter.opportunity.kind !== null
    && fighter.opportunity.until > world.realTime;
}

/** Events last one simulation step. Presentation consumes each event once by id. */
export function emit(world, type, details = {}) {
  const event = { id: world.nextId++, type, time: world.time, ...details };
  world.events.push(event);
  return event;
}

/**
 * Impact record shared by both attack domains and injury resolution.
 * kind: cut | pierce | blunt | arcane. energy is positive comparable impact strength.
 * source: melee | cantrip | spell | pistol. line: left | high | right | null.
 * zone uses ZONES; point is the world-space contact. canSever is permission, not a guaranteed sever.
 * Defenders return a remaining impact (possibly with reduced energy), or null for full protection.
 */
export function queueImpact(world, details) {
  const impact = {
    id: world.nextId++,
    sourceId: 'hero',
    targetId: 'enemy',
    source: 'melee',
    kind: 'cut',
    line: null,
    zone: 'torso',
    energy: 1,
    canParry: false,
    canBlock: false,
    canSever: false,
    point: null,
    ...details,
  };
  world.impacts.push(impact);
  return impact;
}

/** yaw zero points +Z. Rendering can rotate a model under its root if its native forward differs. */
export function faceOpponent(world, fighter) {
  const other = opponentOf(world, fighter.id);
  fighter.facing = Math.atan2(other.position.x - fighter.position.x, other.position.z - fighter.position.z);
}
