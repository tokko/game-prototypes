import { createGuards, stepAI } from './ai.js';
import { getBlinkTarget } from './blink.js';
import {
  DT, advanceGuardWounds, advanceProjectiles, aim, coolWeapons, distance, eye, guardAttack, heightPoint,
  rearReach, takedownTarget, updateDraw, weaponEdge,
} from './combat.js';
import { canStand, dropOff, inShade, move, traceWorld } from './geometry.js';
import { layout } from './layout.js';

const PLAYER_RADIUS = 0.30;
const STANDING_HEIGHT = 1.73;
const CROUCH_HEIGHT = 1.15;
const GUARD_CONTACT_HEIGHT = 0.78;
const DROP_STEP_TICKS = 10;
const DROP_GRAVITY = 14;
const HUSH_TICKS = 420;
const FLASH_DISTANCE = 4.8;
const FLASH_STUN = 4.2;
const SEAL_REACH = 1.52;
const RECOVERY_REACH = 1.25;
const IMPACT_RECOVERY_TICKS = 24;
const BODY_RECOVERY_TICKS = 30;
const EXIT_REACH = 1.45;

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const bodyHeight = (player) => player.crouched ? CROUCH_HEIGHT : STANDING_HEIGHT;
const feet = ({ x, y, z }) => ({ x, y, z });

function blinkTarget(state) {
  return state.drop ? null : getBlinkTarget(state, PLAYER_RADIUS, bodyHeight(state.player));
}

function immutableCopy(value) {
  const copy = structuredClone(value);
  function freeze(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    for (const child of Object.values(obj)) freeze(child);
    return Object.freeze(obj);
  }
  return freeze(copy);
}

function snapshotFor(state) {
  return immutableCopy({
    tick: state.tick,
    phase: state.phase,
    reason: state.reason,
    bellRung: state.bellRung,
    player: state.player,
    guards: state.guards.map(({
      id, role, x, y, z, yaw, hp, alive, mode, awareness, speed, distance, stun, bellProgress,
      deathTick, hit, attackProgress, attackKind,
      lungs = 0, collapseTick = null, collapseSpeed = null, legWounds = 0, armWounds = 0,
      staggerUntil = 0, sense = null, seesPlayer = false,
    }) => ({
      id, role, x, y, z, yaw, hp, alive, mode, awareness, speed, distance, stun, bellProgress,
      deathTick, hit, attackProgress, attackKind,
      lungs, collapseTick, collapseSpeed, legWounds, armWounds, staggerUntil, sense, seesPlayer,
    })),
    projectiles: state.projectiles.map(({ id, weapon, ownerId, pos, vel }) => ({ id, weapon, ownerId, pos, vel })),
    impacts: state.impacts,
    prompt: sealInteraction(state)?.prompt ?? '',
    takedownId: state.drop ? null : takedownTarget(state)?.id ?? null,
    blinkTarget: blinkTarget(state),
  });
}

function occupied(state, p, from = null) {
  for (const guard of state.guards) {
    if (!guard.alive || Math.abs(guard.y - p.y) >= GUARD_CONTACT_HEIGHT) continue;
    const gap = Math.hypot(guard.x - p.x, guard.z - p.z);
    if (gap >= 0.57) continue;
    if (!from || Math.abs(guard.y - from.y) >= GUARD_CONTACT_HEIGHT
      || gap < Math.hypot(guard.x - from.x, guard.z - from.z)) return true;
  }
  return false;
}

function sealInteraction(state) {
  const { player } = state;
  if (state.phase !== 'playing' || player.seal || state.drop) return null;
  const courier = state.guards.find(({ role }) => role === 'courier');
  if (!courier || distance(player, courier) > SEAL_REACH) return null;
  if (courier.alive) {
    if (courier.awareness >= 0.75 || !rearReach(player, courier, SEAL_REACH, state.tick)) return null;
    return { prompt: 'Take the seal', pos: heightPoint(courier, 1.02), targetId: courier.id };
  }
  const pos = heightPoint(courier, 0.26);
  if (traceWorld(eye(player), pos, state.tick)) return null;
  return { prompt: 'Recover the seal', pos, targetId: courier.id };
}

function recoverAmmunition(state, events) {
  const { player, guards, tick, impacts } = state;
  const source = eye(player);
  const hand = heightPoint(player, player.crouched ? 0.64 : 0.93);
  state.impacts = impacts.filter((impact) => {
    if (impact.ownerId !== 'player' || impact.recoverable !== true || impact.recovered
      || tick - impact.tick < IMPACT_RECOVERY_TICKS) return true;

    let pos;
    if (impact.targetId === null) {
      // Check the exposed shaft just before the surface so the impact's own collider doesn't occlude it.
      pos = {
        x: impact.point.x - impact.dir.x * 0.02,
        y: impact.point.y - impact.dir.y * 0.02,
        z: impact.point.z - impact.dir.z * 0.02,
      };
    } else {
      const body = guards.find(({ id }) => id === impact.targetId);
      if (!body || body.alive || tick - body.deathTick < BODY_RECOVERY_TICKS) return true;
      pos = heightPoint(body, 0.26);
    }
    if (distance(hand, pos) > RECOVERY_REACH || traceWorld(source, pos, tick)) return true;

    if (impact.weapon === 'bow') player.arrows++;
    else if (impact.weapon === 'crossbow') player.bolts++;
    else return true;
    events.push({ type: 'recover', id: impact.id, weapon: impact.weapon, pos });

    // Keep the newest physical hit available to pose the dead guard in snapshots and replay.
    if (impact.targetId !== null && impacts.findLast((hit) => hit.targetId === impact.targetId) === impact) {
      impact.recovered = true;
      return true;
    }
    return false;
  });
}

function advanceDrop(state, noises) {
  const { player, drop } = state;
  const old = feet(player);
  const elapsed = state.tick - drop.tick;
  if (elapsed < DROP_STEP_TICKS) {
    const t = elapsed / DROP_STEP_TICKS;
    player.x = drop.from.x + (drop.edge.x - drop.from.x) * t;
    player.y = drop.from.y + (drop.edge.y - drop.from.y) * t;
    player.z = drop.from.z + (drop.edge.z - drop.from.z) * t;
  } else {
    const time = (elapsed - DROP_STEP_TICKS) * DT;
    player.x = drop.edge.x;
    player.y = Math.max(drop.landing.y, drop.edge.y - 0.5 * DROP_GRAVITY * time * time);
    player.z = drop.edge.z;
    if (player.y === drop.landing.y) {
      Object.assign(player, drop.landing);
      state.drop = null;
      if (!player.hush) noises.push({ pos: heightPoint(player, 0.12), radius: 4.2, kind: 'footstep' });
    }
  }
  player.speed = Math.hypot(player.x - old.x, player.z - old.z) / DT;
  player.shaded = inShade(player);
}

function movePlayer(state, command, noises) {
  if (state.drop) return advanceDrop(state, noises);
  const player = state.player;
  const forward = clamp(command.forward || 0, -1, 1);
  const right = clamp(command.right || 0, -1, 1);
  const magnitude = Math.max(1, Math.hypot(forward, right));
  const sprint = Boolean(command.sprint) && !player.crouched && !player.aimed && !state.drawing;
  let speed = 3.25;
  if (sprint) speed = 5.55;
  if (player.aimed) speed = 2.15;
  if (state.drawing) speed = 1.86;
  if (player.crouched) speed = 1.57;
  const ahead = aim(player.yaw);
  const side = aim(player.yaw + Math.PI / 2);
  const inputX = (forward * ahead.x + right * side.x) * speed / magnitude;
  const inputZ = (forward * ahead.z + right * side.z) * speed / magnitude;
  const ticksToSpeed = 1 - Math.exp(-19 * DT);
  state.motion.x += (inputX - state.motion.x) * ticksToSpeed;
  state.motion.z += (inputZ - state.motion.z) * ticksToSpeed;
  const old = feet(player);
  const delta = { x: state.motion.x * DT, y: 0, z: state.motion.z * DT };
  const next = move(old, delta, PLAYER_RADIUS, bodyHeight(player), state.tick);
  const blocked = Math.hypot(old.x + delta.x - next.x, old.z + delta.z - next.z) > 1e-5;
  if (blocked && (forward || right) && !state.knifeContactTick) {
    const intent = { x: inputX * DT, y: 0, z: inputZ * DT };
    const drop = dropOff(old, intent, PLAYER_RADIUS, bodyHeight(player), state.tick);
    if (drop && !occupied(state, drop.landing)) {
      state.drop = { ...drop, from: old, tick: state.tick };
      state.motion = { x: 0, z: 0 };
      state.footfall = 0;
      player.speed = 0;
      return;
    }
  }
  if (!occupied(state, next, old)) Object.assign(player, next);
  const travel = Math.hypot(player.x - old.x, player.z - old.z);
  player.speed = travel / DT;
  player.shaded = inShade(player);

  state.footfall += travel;
  const stride = sprint ? 1.42 : player.crouched ? 0.85 : 1.14;
  if (state.footfall >= stride) {
    state.footfall = 0;
    if (!player.hush) {
      const radius = sprint ? 9 : player.crouched ? 1.4 : 4.2;
      noises.push({ pos: heightPoint(player, 0.12), radius, kind: 'footstep' });
    }
  }
}

function handleEdge(state, events, noises, edge) {
  const player = state.player;
  const reject = (reason) => events.push({ type: 'reject', action: edge, reason });
  switch (edge) {
    case 'crouch':
      if (state.drop) return;
      if (player.crouched && !canStand(player, PLAYER_RADIUS, STANDING_HEIGHT, state.tick)) {
        return reject('Too low to stand here.');
      }
      player.crouched = !player.crouched;
      player.eyeHeight = player.crouched ? 1.04 : 1.62;
      return;
    case 'interact': {
      if (state.drop) return;
      const interaction = sealInteraction(state);
      if (!interaction) {
        if (!player.seal) reject('Get behind the courier or reach the body.');
        return;
      }
      player.seal = true;
      events.push({ type: 'seal', pos: interaction.pos, targetId: interaction.targetId });
      return;
    }
    case 'hush':
      if (!player.cinders) return reject('No cinder left.');
      if (player.hush > 0) return reject('Hush is already active.');
      player.cinders--;
      state.hushTick = state.tick + HUSH_TICKS;
      player.hush = HUSH_TICKS * DT;
      events.push({ type: 'hush', pos: feet(player) });
      return;
    case 'blink': {
      if (!player.cinders) return reject('No cinder left.');
      if (state.drop) return reject('Land before blinking.');
      const target = blinkTarget(state);
      if (!target) return reject('Aim at a clear landing.');
      const from = feet(player);
      Object.assign(player, target);
      player.cinders--;
      player.speed = 0;
      player.shaded = inShade(player);
      state.motion = { x: 0, z: 0 };
      state.footfall = 0;
      events.push({ type: 'blink', from, pos: target });
      return;
    }
    case 'flash': {
      if (player.cinders < 2) return reject('Flash needs two cinders.');
      const pos = eye(player);
      const targets = state.guards.filter((guard) => {
        const head = heightPoint(guard, 1.55);
        return guard.alive && distance(pos, head) <= FLASH_DISTANCE && !traceWorld(pos, head, state.tick);
      });
      if (!targets.length) return reject('Get closer to a guard in sight.');
      player.cinders -= 2;
      for (const guard of targets) {
        guard.stun = FLASH_STUN;
        guard.speed = 0;
        guard.bellProgress = 0;
      }
      noises.push({ pos, radius: 16, kind: 'flash' });
      events.push({ type: 'flash', pos });
      return;
    }
    default:
      if (edge === 'knife' && state.drop) return;
      weaponEdge(state, events, noises, edge);
  }
}

export function createSimulation() {
  const state = {
    tick: 0,
    phase: 'playing',
    reason: '',
    bellRung: false,
    player: {
      ...layout.spawn,
      eyeHeight: 1.62,
      speed: 0,
      crouched: false,
      aimed: false,
      weapon: 'bow',
      draw: 0,
      arrows: 18,
      bolts: 8,
      loaded: true,
      reload: 0,
      cooldown: 0,
      hp: 100,
      cinders: 2,
      hush: 0,
      seal: false,
      shaded: inShade(layout.spawn),
    },
    guards: createGuards(),
    projectiles: [],
    impacts: [],
    drop: null,
    motion: { x: 0, z: 0 },
    footfall: 0,
    missileId: 0,
    drawing: false,
    reloadTick: 0,
    knifeContactTick: 0,
    knifeReadyTick: 0,
    knifeTargetId: null,
    readyTick: 0,
    hushTick: 0,
  };
  let snapshot = snapshotFor(state);

  function step(command = {}) {
    if (state.phase !== 'playing') return { snapshot, events: [] };
    const events = [];
    const noises = [];
    const player = state.player;
    state.tick++;
    advanceGuardWounds(state, events);
    player.yaw = (player.yaw + (command.lookX || 0)) % (Math.PI * 2);
    player.pitch = clamp(player.pitch + (command.lookY || 0), -1.43, 1.43);
    player.aimed = Boolean(command.aim);
    player.hush = Math.max(0, state.hushTick - state.tick) * DT;
    movePlayer(state, command, noises);
    coolWeapons(state, events, noises);
    for (const edge of command.edges ?? []) handleEdge(state, events, noises, edge);
    updateDraw(state, command.fire);
    advanceProjectiles(state, events, noises);
    if (state.phase === 'playing') {
      stepAI(state, events, noises, (guard, kind) => guardAttack(state, events, noises, guard, kind));
      if (state.phase === 'playing') recoverAmmunition(state, events);
    }
    if (state.phase === 'playing' && player.seal && distance(player, layout.exit) <= EXIT_REACH) {
      state.phase = 'won';
      state.reason = 'You brought the seal through the spillway.';
    }
    if (state.phase !== 'playing') events.push({ type: 'end', phase: state.phase, reason: state.reason });
    snapshot = snapshotFor(state);
    return { snapshot, events: immutableCopy(events.map((event) => ({ tick: state.tick, ...event }))) };
  }

  return { getSnapshot: () => snapshot, step };
}
