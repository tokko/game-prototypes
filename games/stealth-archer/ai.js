import { canStand, floorAt, move, onBlinkPerch, route, traceWorld } from './geometry.js';
import { layout } from './layout.js';

const TICK = 1 / 60;
const GUARD_RADIUS = 0.30;
const GUARD_HEIGHT = 1.78;
const GUARD_EYE = 1.62;
const PLAYER_CLEARANCE = 0.57;
const CONTACT_RANGE = 0.64;
const CONTACT_HEIGHT = 0.78;
const NOTICE = 0.28;
const LOSE_CONTACT_TICKS = 69;
const REPORT_DELAY_TICKS = 105;
const WAYPOINT_RADIUS = 0.10;
const BELL_REACH = 0.52;
const BELL_PULL_SECONDS = 2.15;
const SEARCH_SECONDS = 4;
const PATROL_SPEED = { courier: 1.35, sentry: 1.18, keeper: 1.1, rover: 1.45 };
const CROSSBOW_RANGE = 18;
const MELEE_RANGE = 1.38;
const TURN = 2 * Math.PI;

const pos = ({ x, y, z }) => ({ x, y, z });
const atHeight = (p, height) => ({ x: p.x, y: p.y + height, z: p.z });
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const horizontal = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);

export function createGuards() {
  return layout.guards.map(spec => ({
    ...pos(spec), id: spec.id, role: spec.role, yaw: spec.yaw, hp: 100, alive: true,
    mode: 'patrol', awareness: 0, sense: null, seesPlayer: false, speed: 0, distance: 0, stun: 0,
    bellProgress: 0, attackProgress: 0, attackKind: null, deathTick: null, hit: null,
    lungs: 0, collapseTick: null, legWounds: 0, armWounds: 0, staggerUntil: 0,
    patrol: spec.patrol, patrolIndex: 0, waitUntil: null,
    path: [], pathGoal: null, nextRoute: 0, blockedFor: 0,
    focus: null, focusKind: null, lookUntil: 0, searchUntil: null, checkUntil: null, searchYaw: 0,
    sight: 0, evidence: 0, lastSeenTick: -Infinity, confirmedAt: null, reportTicks: 0, nextAttack: 0,
    runningAlarm: false, alarmRoute: null, nextAlarmRoute: 0,
    knownBodies: new Set(), bodyId: null, bodyWatch: 0,
  }));
}

function turn(guard, yaw, rate = 4.8) {
  const delta = ((yaw - guard.yaw + Math.PI) % TURN + TURN) % TURN - Math.PI;
  guard.yaw += Math.max(-rate * TICK, Math.min(rate * TICK, delta));
  guard.yaw = (guard.yaw % TURN + TURN) % TURN;
}

function clearPath(guard) {
  guard.path = [];
  guard.pathGoal = null;
  guard.nextRoute = 0;
  guard.blockedFor = 0;
}

function setFocus(guard, point, kind, tick) {
  const changed = !guard.focus || range(guard.focus, point) > 0.85;
  guard.focus = pos(point);
  if (changed || kind !== guard.focusKind) {
    guard.lookUntil = tick + (!guard.focusKind || kind === 'wound' ? 22 : 0);
    guard.focusKind = kind;
  }
  if (changed) {
    guard.searchUntil = null;
    guard.checkUntil = tick + 60 * 15;
    clearPath(guard);
  }
}

function changeMode(guard, mode) {
  if (guard.mode === mode) return;
  guard.mode = mode;
  clearPath(guard);
  if (mode !== 'chase') cancelAttack(guard);
}

function clearFocus(guard) {
  guard.focus = null;
  guard.focusKind = null;
  guard.searchUntil = null;
  guard.checkUntil = null;
}

function nearbyRoute(guard, goal, tick) {
  for (const radius of [0, 0.65, 1.35]) {
    const directions = radius ? 8 : 1;
    for (let i = 0; i < directions; i++) {
      const x = goal.x + radius * Math.cos(i * TURN / directions);
      const z = goal.z + radius * Math.sin(i * TURN / directions);
      const y = floorAt(x, z);
      if (y === null || Math.abs(y - goal.y) > 2.3) continue;
      const point = { x, y, z };
      if (!canStand(point, GUARD_RADIUS, GUARD_HEIGHT, tick)) continue;
      const path = route(guard, point);
      if (path.length > 0) return path;
    }
  }
  return [];
}

function nearPlayer(point, player, distance, tick) {
  return Math.abs(point.y - player.y) < CONTACT_HEIGHT &&
    horizontal(point, player) < distance &&
    !traceWorld(atHeight(point, 0.16), atHeight(player, 0.16), tick);
}

function walk(guard, goal, speed, tick, movementBlocker, approximate = false) {
  if (range(guard, goal) <= WAYPOINT_RADIUS) return true;
  const goalChanged = !guard.pathGoal || range(guard.pathGoal, goal) > 0.75;
  if (tick >= guard.nextRoute && (goalChanged || guard.blockedFor >= 0.65 || !guard.path.length)) {
    guard.pathGoal = pos(goal);
    guard.path = approximate ? nearbyRoute(guard, goal, tick) : route(guard, goal);
    guard.nextRoute = tick + (guard.path.length ? 18 : 70);
    guard.blockedFor = 0;
  }
  const followingGoal = guard.path.length > 0 && range(guard.pathGoal, goal) <= 0.75;
  while (guard.path.length && range(guard, guard.path[0]) <= WAYPOINT_RADIUS) guard.path.shift();
  if (!guard.path.length) return followingGoal || (approximate && range(guard, goal) <= 1.46);

  const target = guard.path[0];
  const remaining = horizontal(guard, target);
  if (remaining < 0.001) {
    guard.blockedFor += TICK;
    return false;
  }
  const woundSpeed = guard.lungs ? 0.42 :
    guard.legWounds === 3 ? 0.46 : guard.legWounds ? 0.70 : 1;
  const step = Math.min(remaining, speed * woundSpeed * TICK);
  const dx = (target.x - guard.x) * step / remaining;
  const dz = (target.z - guard.z) * step / remaining;
  let next = move(guard, { x: dx, y: 0, z: dz }, GUARD_RADIUS, GUARD_HEIGHT, tick);
  const separation = horizontal(guard, movementBlocker);
  if (nearPlayer(next, movementBlocker, PLAYER_CLEARANCE, tick) && horizontal(next, movementBlocker) < separation) {
    guard.blockedByPlayer = true;
    next = guard;
    // Take the tangent that makes the most forward progress around the player.
    const sideX = (guard.z - movementBlocker.z) * step / separation;
    const sideZ = (movementBlocker.x - guard.x) * step / separation;
    const preferred = dx * sideX + dz * sideZ >= 0 ? 1 : -1;
    for (const side of [preferred, -preferred]) {
      const candidate = move(guard, { x: side * sideX, y: 0, z: side * sideZ }, GUARD_RADIUS, GUARD_HEIGHT, tick);
      if (horizontal(guard, candidate) > 0.001 && horizontal(candidate, movementBlocker) >= separation) {
        next = candidate;
        break;
      }
    }
  }
  const moved = horizontal(guard, next);
  turn(guard, facing(guard, guard.blockedByPlayer && moved > 0 ? next : target));
  guard.distance += moved;
  guard.speed = moved / TICK;
  guard.blockedFor = moved < step * 0.3 ? guard.blockedFor + TICK : 0;
  Object.assign(guard, next);
  return false;
}

function patrol(guard, tick, movementBlocker) {
  const waypoint = guard.patrol[guard.patrolIndex];
  if (!waypoint) return;
  if (!walk(guard, waypoint, PATROL_SPEED[guard.role], tick, movementBlocker)) return;
  if (guard.waitUntil === null) guard.waitUntil = tick + (waypoint.wait ?? 0) * 60;
  if (tick < guard.waitUntil) return;
  guard.patrolIndex = (guard.patrolIndex + 1) % guard.patrol.length;
  guard.waitUntil = null;
  clearPath(guard);
}

function vision(guard, point, tick, distanceLimit, cone, riseLimit = Infinity) {
  const eye = atHeight(guard, GUARD_EYE);
  const distance = range(eye, point);
  if (distance > distanceLimit) return false;
  const across = horizontal(eye, point);
  if (point.y - eye.y > across * riseLimit) return false;
  const angle = facing(eye, point);
  if (across > 0.12 && Math.cos(angle - guard.yaw) < cone) return false;
  return !traceWorld(eye, point, tick);
}

function seePlayer(guard, player, tick, elevatedPerch) {
  const close = range(guard, player) < 3.2;
  const shadedRange = player.crouched ? 5.2 : 8.5;
  const clearRange = player.crouched ? 14 : guard.role === 'courier' ? 16 : 18;
  const limit = (player.shaded ? shadedRange : clearRange) * (player.hush > 0 ? 0.70 : 1);
  const confirmed = guard.confirmedAt !== null;
  const cone = close ? 0.12 : confirmed ? 0.37 : 0.64;
  const riseLimit = elevatedPerch ? (confirmed ? 2 : 1.15) : (confirmed ? 0.85 : 0.26);
  return vision(guard, atHeight(player, player.eyeHeight), tick, limit, cone, riseLimit) ||
    vision(guard, atHeight(player, player.eyeHeight * 0.7), tick, limit, cone, riseLimit);
}

function noticeBody(guard, guards, tick) {
  const body = guards.find(other => !other.alive && !guard.knownBodies.has(other.id) &&
    vision(guard, atHeight(other, 0.32), tick, 13, 0.55));
  if (!body) {
    guard.bodyId = null;
    guard.bodyWatch = 0;
    return null;
  }
  if (guard.bodyId !== body.id) {
    guard.bodyId = body.id;
    guard.bodyWatch = 0;
  }
  guard.bodyWatch += TICK;
  if (guard.bodyWatch < 0.65) return null;
  guard.knownBodies.add(body.id);
  return body;
}

function mostAudible(guard, noises, tick) {
  let heard = null;
  let strongest = 0;
  for (const noise of noises) {
    if (noise.kind === 'near-miss') {
      // The projectile sweep already verified the pass against the posed head and cover.
      if (noise.targetId === guard.id && strongest < 0.6) {
        strongest = 0.6;
        heard = { ...noise, strength: strongest };
      }
      continue;
    }
    if (guard.id === noise.sourceId) continue;
    const distance = range(guard, noise.pos);
    if (distance >= noise.radius) continue;
    const lowOrigin = atHeight(noise.pos, 0.35);
    const obstructed = traceWorld(atHeight(guard, GUARD_EYE), lowOrigin, tick);
    // Let impacts on a wall's near face be heard at their actual location.
    const audibleRange = obstructed && obstructed.t < 0.94 ? noise.radius * 0.45 : noise.radius;
    const strength = 1 - distance / audibleRange;
    if (strength > strongest) {
      strongest = strength;
      heard = { ...noise, strength };
    }
  }
  return heard;
}

function gainEvidence(guard, point, kind, amount, tick) {
  guard.evidence = Math.max(guard.evidence, amount);
  setFocus(guard, point, kind, tick);
}

function sense(guard, state, events, noises, playerOnPerch) {
  const { tick, player, guards } = state;
  const elevatedPerch = playerOnPerch && player.y - guard.y >= CONTACT_HEIGHT;
  const contact = nearPlayer(guard, player, CONTACT_RANGE, tick);
  guard.seesPlayer = contact || seePlayer(guard, player, tick, elevatedPerch);
  guard.evidence = Math.max(0, guard.evidence - TICK * 0.12);
  if (guard.seesPlayer) {
    const distance = range(guard, player);
    const motion = 0.93 + Math.min(player.speed, 5) * 0.095;
    const height = Math.max(0, player.y - guard.y);
    const elevation = elevatedPerch ? Math.max(0.54, 1 - height * 0.17) : Math.max(0.18, 1 - height * 0.39);
    const crouch = player.crouched ? 0.38 + Math.max(0, 3 - distance) * 0.12 : 1;
    const exposure = (player.shaded ? 0.34 : 1) * crouch * (player.hush > 0 ? 0.62 : 1);
    const rate = (1.13 - distance * 0.031) * exposure * motion * elevation;
    guard.sight = contact ? 1 : Math.min(1, guard.sight + rate * TICK);
    guard.lastSeenTick = tick;
    if (guard.sight >= 1 && guard.confirmedAt === null) {
      guard.confirmedAt = tick;
      events.push({ type: 'alert', tick, id: guard.id, pos: pos(guard), sense: 'sight' });
    }
    if (guard.sight >= NOTICE || guard.confirmedAt !== null) setFocus(guard, player, 'sight', tick);
  } else {
    guard.sight = Math.max(0, guard.sight - TICK * 0.55);
    if (tick - guard.lastSeenTick >= LOSE_CONTACT_TICKS) guard.confirmedAt = null;
    if (guard.focusKind === 'sight') guard.focusKind = 'search';
  }

  if (guard.confirmedAt === null && (!guard.seesPlayer || guard.sight < NOTICE)) {
    const body = noticeBody(guard, guards, tick);
    const heard = mostAudible(guard, noises, tick);
    if (guard.hit?.tick === tick) {
      const { x: dx, z: dz } = guard.hit.dir;
      const x = guard.x - dx * 2;
      const z = guard.z - dz * 2;
      gainEvidence(guard, { x, y: floorAt(x, z) ?? guard.y, z }, 'wound', 0.64, tick);
    } else if (body) {
      gainEvidence(guard, body, 'body', 0.58, tick);
    } else if (heard && guard.evidence < 0.55) {
      const strength = heard.kind === 'flash' ? 0.54 : NOTICE + heard.strength * 0.16;
      gainEvidence(guard, heard.pos, 'sound', strength, tick);
    }
  }

  guard.awareness = Math.max(guard.sight, guard.evidence);
  guard.sense = guard.seesPlayer ? 'sight' : guard.focusKind;
  guard.reportTicks = guard.seesPlayer && guard.confirmedAt !== null ? guard.reportTicks + 1 : 0;
}

function findRunner(guards, tick) {
  const current = guards.find(guard => guard.runningAlarm && guard.alive && !guard.lungs);
  if (current && !current.stun && current.staggerUntil <= tick) return current;

  let runner = null;
  let shortest = Infinity;
  for (const guard of guards) {
    if (!guard.alive || guard.stun || guard.lungs || guard.staggerUntil > tick ||
      guard.reportTicks <= REPORT_DELAY_TICKS) continue;
    if (tick >= guard.nextAlarmRoute) {
      guard.alarmRoute = route(guard, layout.bell);
      guard.nextAlarmRoute = tick + 90;
    }
    if (range(guard, layout.bell) > BELL_REACH && !guard.alarmRoute?.length) continue;
    let length = 0;
    let previous = guard;
    for (const point of guard.alarmRoute ?? []) {
      length += range(previous, point);
      previous = point;
    }
    if (length < shortest) {
      shortest = length;
      runner = guard;
    }
  }
  if (runner) {
    if (current) current.runningAlarm = false;
    runner.runningAlarm = true;
  }
  return runner;
}

function runToBell(guard, state, events, attack, movementBlocker) {
  const { tick, player } = state;
  if (range(guard, layout.bell) <= BELL_REACH &&
    !traceWorld(atHeight(guard, 1), atHeight(layout.bell, 1), tick)) {
    changeMode(guard, 'ring');
    if (horizontal(guard, layout.bell) > 0.05) turn(guard, facing(guard, layout.bell));
    guard.bellProgress = Math.min(1, guard.bellProgress + TICK / BELL_PULL_SECONDS);
    if (guard.bellProgress >= 1) {
      events.push({ type: 'bell', tick, id: guard.id, pos: pos(layout.bell) });
      state.bellRung = true;
      const report = guard.focus;
      guard.runningAlarm = false;
      if (report) {
        for (const listener of state.guards) {
          if (!listener.alive || listener.seesPlayer || listener.lungs) continue;
          gainEvidence(listener, report, 'search', 0.58, tick);
        }
      }
    }
    return;
  }
  changeMode(guard, 'alarm');
  guard.bellProgress = 0;
  const holdingStrike = guard.attackKind === 'melee' && nearPlayer(guard, player, CONTACT_RANGE, tick);
  if (!holdingStrike) walk(guard, layout.bell, 3.55, tick, movementBlocker);
  if (holdingStrike || (guard.blockedByPlayer && nearPlayer(guard, player, CONTACT_RANGE, tick))) {
    turn(guard, facing(guard, player), 6.8);
    windup(guard, 'melee', tick, attack);
  } else {
    cancelAttack(guard);
  }
}

function cancelAttack(guard) {
  guard.attackKind = null;
  guard.attackProgress = 0;
}

function fight(guard, state, attack, movementBlocker) {
  const { tick, player } = state;
  const distance = range(guard, player);
  const carriesCrossbow = guard.role === 'sentry' || guard.role === 'rover';
  const kind = distance <= MELEE_RANGE ? 'melee' :
    distance <= CROSSBOW_RANGE && carriesCrossbow ? 'crossbow' : null;
  if (guard.attackKind && guard.attackKind !== kind) cancelAttack(guard);
  if (!kind || (kind === 'melee' && tick < guard.nextAttack && distance > 1.05)) {
    walk(guard, player, 2.8, tick, movementBlocker, true);
    return;
  }
  turn(guard, facing(guard, player), 6.8);
  windup(guard, kind, tick, attack);
}

function windup(guard, kind, tick, attack) {
  if (tick < guard.nextAttack) return;
  const baseWindup = kind === 'crossbow' ? 0.93 : 0.46;
  const windup = baseWindup * (guard.armWounds === 3 ? 1.7 : guard.armWounds ? 1.3 : 1);
  guard.attackKind = kind;
  guard.attackProgress = Math.min(1, guard.attackProgress + TICK / windup);
  if (guard.attackProgress >= 1) {
    attack(guard, kind);
    guard.nextAttack = tick + (kind === 'crossbow' ? 162 : 74);
    cancelAttack(guard);
  }
}

function investigate(guard, tick, movementBlocker) {
  changeMode(guard, 'investigate');
  if (tick < guard.lookUntil && horizontal(guard, guard.focus) > 0.10) {
    turn(guard, facing(guard, guard.focus));
    return;
  }
  const urgency = guard.focusKind === 'search' ? 2.45 : guard.focusKind === 'wound' ? 1.55 : 1.6;
  const reached = guard.searchUntil !== null ||
    walk(guard, guard.focus, urgency, tick, movementBlocker, true);
  if (!reached && tick < guard.checkUntil) return;
  if (guard.searchUntil === null) {
    guard.searchUntil = tick + 60 * SEARCH_SECONDS;
    guard.searchYaw = guard.yaw;
  }
  if (tick < guard.searchUntil) {
    const arc = Math.sin((guard.searchUntil - tick) / 44) * 2.1;
    turn(guard, guard.searchYaw + arc, 3.8);
  } else {
    clearFocus(guard);
    guard.evidence = 0;
    guard.sense = guard.seesPlayer ? 'sight' : null;
    guard.awareness = Math.min(guard.awareness, 0.2);
    changeMode(guard, 'patrol');
  }
}

export function stepAI(state, events, noises, attack) {
  if (state.phase !== 'playing') return;
  const { guards, tick } = state;
  const movementBlocker = state.drop?.landing ?? state.player;
  const playerOnPerch = onBlinkPerch(state.player);
  for (const guard of guards) {
    guard.speed = 0;
    guard.blockedByPlayer = false;
    if (!guard.alive) {
      guard.bellProgress = 0;
      guard.seesPlayer = false;
      guard.sense = null;
      cancelAttack(guard);
      continue;
    }
    if (guard.stun > 0) {
      guard.stun = Math.max(0, guard.stun - TICK);
      guard.bellProgress = 0;
      guard.seesPlayer = false;
      guard.sight = 0;
      guard.confirmedAt = null;
      guard.reportTicks = 0;
      changeMode(guard, 'stunned');
      const heard = mostAudible(guard, noises, tick);
      if (heard?.kind === 'flash') gainEvidence(guard, heard.pos, 'sound', 0.54, tick);
      guard.sense = guard.focusKind;
      continue;
    }
    sense(guard, state, events, noises, playerOnPerch);
  }

  const runner = state.bellRung ? null : findRunner(guards, tick);
  for (const guard of guards) {
    if (!guard.alive || guard.stun > 0 || state.phase !== 'playing') continue;
    if (guard.staggerUntil > tick) {
      guard.bellProgress = 0;
      cancelAttack(guard);
      changeMode(guard, 'investigate');
      continue;
    }
    if (guard === runner) {
      runToBell(guard, state, events, attack, movementBlocker);
      continue;
    }
    guard.bellProgress = 0;
    if (!guard.lungs && guard.confirmedAt !== null && guard.seesPlayer) {
      changeMode(guard, 'chase');
      fight(guard, state, attack, movementBlocker);
    } else if (guard.focus) {
      investigate(guard, tick, movementBlocker);
    } else {
      changeMode(guard, 'patrol');
      patrol(guard, tick, movementBlocker);
    }
  }
}
