// Coordinates are in meters, with north along -Z. Yaw zero faces north.
export const TICK = 1 / 60;
export const EYE = 1.63;
export const ROLES = ['Point', 'Second', 'Third', 'Fourth', 'Fifth'];
export const BUILDING_DEPTH = 27;
const ROOMS = [
  { name: 'Entry hall', end: -8.4 },
  { name: 'Rear room', end: -12 },
  { name: 'Relay room', end: -17.8 },
  { name: 'Loading room', end: -22.4 },
  { name: 'Vault', end: -BUILDING_DEPTH },
];
export const WALLS = [
  { x: -5, z: -BUILDING_DEPTH / 2, w: .34, d: BUILDING_DEPTH, h: 3.4 },
  { x: 5, z: -BUILDING_DEPTH / 2, w: .34, d: BUILDING_DEPTH, h: 3.4 },
  { x: 0, z: -BUILDING_DEPTH, w: 10, d: .34, h: 3.4 },
  { x: -3.1, z: 0, w: 3.8, d: .34, h: 3.4 },
  { x: 3.1, z: 0, w: 3.8, d: .34, h: 3.4 },
  { x: 2.1, z: -.77, w: .26, d: 1.54, h: 3.4 },
  { x: -3.2, z: -8.4, w: 3.6, d: .3, h: 3.4 },
  { x: 3.2, z: -8.4, w: 3.6, d: .3, h: 3.4 },
  { x: -3.5, z: -3.5, w: 1.3, d: .8, h: .78 },
  { x: 3.7, z: -6.5, w: 1.5, d: .85, h: 1.08 },
  { x: -2.45, z: -6.1, w: 1.45, d: .52, h: 2.08 },
  { x: -4.45, z: -12, w: 1.1, d: .32, h: 3.4 },
  { x: 1.85, z: -12, w: 6.3, d: .32, h: 3.4 },
  { x: -1.85, z: -17.8, w: 6.3, d: .32, h: 3.4 },
  { x: 4.45, z: -17.8, w: 1.1, d: .32, h: 3.4 },
  { x: -3.2, z: -22.4, w: 3.6, d: .32, h: 3.4 },
  { x: 3.2, z: -22.4, w: 3.6, d: .32, h: 3.4 },
  { x: -.2, z: -15.85, w: 1.6, d: .83, h: 1.08 },
  { x: -3.6, z: -16.7, w: 1.48, d: .75, h: 2.42 },
  { x: -.85, z: -20, w: 1.75, d: 1.1, h: 1.35 },
  { x: 3.87, z: -20.6, w: 1.3, d: .94, h: .95 },
  { x: -3.35, z: -25.25, w: 1.7, d: 1.2, h: 1.22 },
];
export const DOOR = { x: 0, z: 0, w: 2.4, d: .18, h: 2.48 };
export const THREATS = [
  { id: 'guard', name: 'Hall guard', x: -.65, z: -6.65, beyond: -.55, cover: [-2.7, -7.4], peek: [-.85, -7.4] },
  { id: 'flank', name: 'Flanker', x: 3.62, z: -2.35, beyond: -.9, cover: [3.65, -.45], peek: [2.65, -2.15] },
  { id: 'anchor', name: 'Trip anchor', x: .96, z: -5.75, groundable: true },
  { id: 'thrower', name: 'Pulse thrower', x: 1.85, z: -10.3, beyond: -7.25, cover: [3.4, -10.65], peek: [.7, -10.65] },
  { id: 'relay', name: 'Relay anchor', x: -1.7, z: -14.55, groundable: true },
  { id: 'relayGuard', name: 'Relay guard', x: 2.25, z: -15.15, beyond: -12.4, cover: [2.8, -14.9], peek: [-.1, -14.9] },
  { id: 'loader', name: 'Loading guard', x: -2.65, z: -20.35, beyond: -18.15, cover: [-2.65, -19.05], peek: [1.25, -19.05] },
  { id: 'seal', name: 'Vault anchor', x: -.92, z: -23.85, groundable: true },
  { id: 'warden', name: 'Vault guard', x: 2.25, z: -25.45, beyond: -22.8, cover: [3, -24.95], peek: [.75, -24.95] },
];
const [guard, flank, anchor, thrower] = THREATS;
const SPAWNS = [[0, 2.15], [-.72, 3.1], [.72, 3.75], [-1.18, 4.35], [0, 4.8]];
const DEFENDERS = THREATS.filter(threat => !threat.groundable);
const ANCHORS = THREATS.filter(threat => threat.groundable);
const EMPTY = Object.freeze({});

function roomAt(z) {
  return z > 0 ? -1 : ROOMS.findIndex(room => z >= room.end);
}

function boxDistance(origin, direction, box) {
  let near = 0;
  let far = Infinity;
  for (const [axis, center, size] of [
    ['x', box.x, box.w], ['y', box.h / 2, box.h], ['z', box.z, box.d],
  ]) {
    const min = center - size / 2;
    const max = center + size / 2;
    if (Math.abs(direction[axis]) < 1e-8) {
      if (origin[axis] < min || origin[axis] > max) return Infinity;
      continue;
    }
    const a = (min - origin[axis]) / direction[axis];
    const b = (max - origin[axis]) / direction[axis];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  return near;
}

function canStand(x, z, obstacles) {
  if (Math.abs(x) > 4.65 || z > 5.2 || z < .42 - BUILDING_DEPTH) return false;
  return obstacles.every(box =>
    Math.abs(x - box.x) >= box.w / 2 + .25 || Math.abs(z - box.z) >= box.d / 2 + .25);
}

function canWalkStraight(from, to, obstacles) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / .16);
  for (let step = 1; step <= steps; step++) {
    const fraction = step / steps;
    if (!canStand(from.x + dx * fraction, from.z + dz * fraction, obstacles)) return false;
  }
  return true;
}

function canSee(origin, target, obstacles) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < .01) return true;
  const ray = { x: dx / distance, y: dy / distance, z: dz / distance };
  return obstacles.every(box => boxDistance(origin, ray, box) >= distance);
}

function forward(actor) {
  const horizontal = Math.cos(actor.pitch);
  return { x: Math.sin(actor.yaw) * horizontal, y: Math.sin(actor.pitch), z: -Math.cos(actor.yaw) * horizontal };
}

function sphereDistance(origin, ray, target, height, radius) {
  const x = target.x - origin.x;
  const y = height - origin.y;
  const z = target.z - origin.z;
  const along = x * ray.x + y * ray.y + z * ray.z;
  const radiusSquared = radius ** 2;
  const awaySquared = x * x + y * y + z * z - along * along;
  return along > 0 && awaySquared < radiusSquared
    ? Math.max(0, along - Math.sqrt(radiusSquared - awaySquared)) : Infinity;
}

export function createSimulation() {
  const canon = SPAWNS.map(() => null);
  const known = new Set();
  let attempt;

  function playableRole() {
    return canon.indexOf(null);
  }

  function retainKnowledge() {
    if (attempt) for (const id of attempt.seen) known.add(id);
  }

  function start(role) {
    if (role < 0 || role !== playableRole()) return false;
    retainKnowledge();
    attempt = {
      role, tick: 0, door: false, trace: [], phase: 'ready',
      message: '', alive: new Set(THREATS.map(threat => threat.id)),
      injuries: {},
      actors: SPAWNS.map(([x, z], id) => ({
        id, x, z, yaw: 0, pitch: 0, alive: true,
        present: true, nextShot: 0, pulse: true, injury: null, released: false,
      })),
      routes: SPAWNS.map(([x, z]) => [{ x, z }]),
      followers: SPAWNS.map(() => ({ leader: null, cursor: 0 })),
      seen: new Set(), clocks: {}, events: [], alerted: false, activeDeath: null, squadCall: '',
      defenders: Object.fromEntries(DEFENDERS.map(threat => [threat.id, {
        x: threat.x, z: threat.z, yaw: Math.PI, phase: 'cover', deadline: 0,
        target: null, acquired: 0,
      }])),
    };
    return true;
  }

  function reachableAnchor(actor, prompt = false) {
    const facing = forward(actor);
    let nearest;
    let distance = 1.65;
    for (const threat of ANCHORS) {
      if (!attempt.alive.has(threat.id)) continue;
      const current = Math.hypot(actor.x - threat.x, actor.z - threat.z);
      if (current >= distance) continue;
      if (prompt && !known.has(threat.id) && !attempt.clocks[threat.id]) {
        const ahead = facing.x * (threat.x - actor.x) + facing.z * (threat.z - actor.z);
        if (facing.y > -.42 || ahead < .24) continue;
      }
      nearest = threat;
      distance = current;
    }
    return nearest;
  }

  function getSnapshot() {
    const suggested = playableRole();
    const pending = canon.slice(0, attempt.role).findLast((death, id) =>
      death && attempt.actors[id].alive && !attempt.actors[id].released)?.threat;
    const active = attempt.actors[attempt.role];
    return {
      role: attempt.role, tick: attempt.tick, phase: attempt.phase, door: attempt.door,
      room: ROOMS[roomAt(active.z)]?.name ?? 'Entrance',
      remaining: attempt.alive.size,
      interaction: reachableAnchor(active, true)?.name,
      objective: pending
        ? pending.groundable ? `Ground the ${pending.name.toLowerCase()} to save your echo.` :
          `Stop the ${pending.name.toLowerCase()} to save your echo.`
        : !attempt.door ? 'Breach the entrance and clear the hall.' :
          attempt.alive.has(flank.id) && !attempt.alive.has(guard.id) ? 'Watch the lit alcove on your right.' :
          'Clear the building and keep your squad standing.',
      message: attempt.message, squadCall: attempt.squadCall, suggested,
      actors: attempt.actors.map(actor => ({ ...actor })),
      threats: THREATS.map(threat => ({
        id: threat.id, name: threat.name, groundable: threat.groundable,
        x: attempt.defenders[threat.id]?.x ?? threat.x,
        z: attempt.defenders[threat.id]?.z ?? threat.z,
        yaw: attempt.defenders[threat.id]?.yaw,
        alive: attempt.alive.has(threat.id), known: known.has(threat.id),
        injury: attempt.injuries[threat.id],
        armedFor: attempt.alive.has(threat.id) && attempt.clocks[threat.id] !== undefined
          ? (attempt.tick - attempt.clocks[threat.id].start) * TICK : null,
      })),
      roster: ROLES.map((name, id) => ({ id, name, unlocked: id === suggested, echo: Boolean(canon[id]) })),
    };
  }

  function tell(message) {
    attempt.message = message;
  }

  function resolve(threat, source, injury) {
    attempt.alive.delete(threat.id);
    attempt.injuries[threat.id] = injury;
    attempt.seen.add(threat.id);
    if (source.id === attempt.role) tell(injury === 'dead' ? 'Head hit.' : injury === 'down' ? 'Target down.' : 'Anchor grounded.');
  }

  function act(actor, command, obstacles) {
    actor.yaw += command.lookX ?? 0;
    actor.pitch = Math.max(-1.35, Math.min(1.35, actor.pitch + (command.lookY ?? 0)));
    const f = command.forward ?? 0;
    const s = command.strafe ?? 0;
    const speed = 3.55 * TICK / Math.max(1, Math.hypot(f, s));
    const nx = actor.x + (Math.sin(actor.yaw) * f + Math.cos(actor.yaw) * s) * speed;
    const nz = actor.z + (-Math.cos(actor.yaw) * f + Math.sin(actor.yaw) * s) * speed;
    if (canStand(nx, actor.z, obstacles)) actor.x = nx;
    if (canStand(actor.x, nz, obstacles)) actor.z = nz;

    if (command.use) {
      const nearby = reachableAnchor(actor);
      if (!attempt.door && Math.hypot(actor.x, actor.z) < 2.35) {
        attempt.door = true;
        attempt.alerted = true;
        attempt.events.push({ type: 'door' });
      } else if (nearby) {
        resolve(nearby, actor, 'grounded');
        attempt.events.push({ type: 'ground' });
      } else if (actor.id === attempt.role) {
        tell('Nothing in reach.');
      }
    }

    const pulse = command.pulse && actor.id === 2 && actor.pulse;
    if (!(command.fire || pulse) || attempt.tick < actor.nextShot) return;
    attempt.alerted = true;
    actor.nextShot = attempt.tick + (pulse ? 40 : 14);
    if (pulse) actor.pulse = false;
    const origin = { x: actor.x, y: EYE, z: actor.z };
    const ray = forward(actor);
    let distance = 30;
    let hit;
    let impact;
    for (const threat of DEFENDERS) {
      if (!attempt.alive.has(threat.id)) continue;
      const position = attempt.defenders[threat.id];
      const head = sphereDistance(origin, ray, position, 1.72, .24);
      const torso = sphereDistance(origin, ray, position, 1.24, pulse ? .52 : .39);
      const targetDistance = Math.min(head, torso);
      if (targetDistance < distance) {
        distance = targetDistance;
        hit = threat;
        impact = head < torso ? 'dead' : 'down';
      }
    }
    attempt.events.push({
      type: pulse ? 'pulse' : 'shot', actor: actor.id, from: origin,
      to: { x: origin.x + ray.x * distance, y: origin.y + ray.y * distance, z: origin.z + ray.z * distance },
    });
    if (!hit) return;
    resolve(hit, actor, impact);
    const position = attempt.defenders[hit.id];
    if (pulse) attempt.events.push({ type: 'burst', x: position.x, y: .85, z: position.z });
  }

  function lose(threat, victims, injury = 'dead') {
    for (const actor of victims) {
      actor.alive = false;
      actor.injury = injury;
    }
    attempt.seen.add(threat.id);
    if (threat.groundable || threat === thrower) {
      attempt.events.push({ type: 'burst', x: threat.groundable ? threat.x : 0, y: .32,
        z: threat.groundable ? threat.z : -7.9, hostile: true });
    }
    if (victims.some(actor => actor.id === attempt.role)) {
      attempt.activeDeath = threat;
      attempt.events.push({ type: 'loss', threat: threat.id });
    } else {
      tell(`${victims.map(actor => ROLES[actor.id]).join(' and ')} fell. Keep going.`);
    }
  }

  function settleTimeline() {
    for (let id = 0; id < attempt.role; id++) {
      const actor = attempt.actors[id];
      if (canon[id].tick !== attempt.tick || !actor.alive) continue;
      actor.released = true;
      tell(`${ROLES[id]} saved. Keep leading the squad.`);
    }
    if (attempt.activeDeath) {
      retainKnowledge();
      const saved = attempt.actors.findLast(actor => actor.released);
      if (saved) {
        canon.fill(null, saved.id);
        attempt.phase = 'rollback';
        tell(`${ROLES[attempt.role]} fell. Rewind as ${ROLES[saved.id]}.`);
        return;
      }
      const threat = attempt.activeDeath;
      canon[attempt.role] = { tick: attempt.tick, threat, trace: attempt.trace };
      const next = playableRole();
      attempt.phase = next < 0 ? 'exhausted' : 'lost';
      tell(next < 0 ? 'Every breacher has a canonical death.' :
        `${threat.name} took down ${ROLES[attempt.role]}. Rewind as ${ROLES[next]}.`);
      return;
    }
    if (attempt.alive.size > 0) return;
    if (attempt.actors.some(actor => actor.id < attempt.role && actor.alive && !actor.released)) return;
    const casualties = attempt.actors.some(actor => !actor.alive);
    attempt.phase = casualties ? 'casualties' : 'won';
    tell(casualties ? 'Building clear with casualties. Rewind to change their fate.' :
      'Building clear. Every breacher survived.');
  }

  function followRoute(actor, leader) {
    const follower = attempt.followers[actor.id];
    const trail = attempt.routes[leader.id];
    if (follower.leader !== leader.id) {
      follower.leader = leader.id;
      follower.cursor = 0;
    }
    while (follower.cursor + 1 < trail.length) {
      const point = trail[follower.cursor];
      if (Math.hypot(point.x - actor.x, point.z - actor.z) > .27) break;
      follower.cursor++;
    }
    return trail[follower.cursor];
  }

  function rescuedDestination(actor, player, obstacles, playerRoom) {
    const actorRoom = roomAt(actor.z);
    if (actorRoom > playerRoom) return;
    if (actorRoom === playerRoom) {
      const end = ROOMS[playerRoom]?.end ?? 0;
      const forward = { x: player.x, z: Math.max(end + .45, player.z - 1.65) };
      if (canWalkStraight(actor, forward, obstacles)) return forward;
    }

    // Rejoin a reachable part of the player's trail when a wall blocks the forward position.
    const distanceToPlayer = Math.hypot(player.x - actor.x, player.z - actor.z);
    if (canWalkStraight(actor, player, obstacles)) {
      return actorRoom !== playerRoom || distanceToPlayer > .85 ? player : undefined;
    }
    const trail = attempt.routes[player.id];
    for (let index = trail.length - 1; index >= 0; index--) {
      const point = trail[index];
      if (roomAt(point.z) > playerRoom || Math.hypot(point.x - actor.x, point.z - actor.z) < .24) continue;
      if (canWalkStraight(actor, point, obstacles)) return point;
    }
  }

  function advanceSquad(player) {
    const obstacles = attempt.door ? WALLS : [...WALLS, DOOR];
    const playerRoom = roomAt(player.z);
    let leader = player;
    for (const actor of attempt.actors) {
      if (!actor.alive || actor.id === player.id) continue;
      if (actor.id < player.id && !actor.released) continue;
      const ahead = actor.id < player.id;
      let destination;
      if (ahead) {
        destination = rescuedDestination(actor, player, obstacles, playerRoom);
      } else {
        if (Math.hypot(leader.x - actor.x, leader.z - actor.z) > 1.13) {
          destination = followRoute(actor, leader);
        }
      }
      const dx = (destination?.x ?? actor.x) - actor.x;
      const dz = (destination?.z ?? actor.z) - actor.z;
      const moving = Math.hypot(dx, dz) > .12;
      const watch = ahead ? 0 : (actor.id % 2 ? .82 : -.82) + .25 * Math.sin(attempt.tick * TICK * 2 + actor.id);
      const yaw = moving ? Math.atan2(dx, -dz) : player.yaw + watch;
      const change = ((yaw - actor.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      act(actor, { lookX: change, forward: moving ? .88 : 0 }, obstacles);
      if (!ahead) leader = actor;
    }
    for (const actor of attempt.actors) {
      if (!actor.alive) continue;
      const trail = attempt.routes[actor.id];
      const last = trail.at(-1);
      if (Math.hypot(actor.x - last.x, actor.z - last.z) >= .31) {
        trail.push({ x: actor.x, z: actor.z });
      }
    }
  }

  function callOut(player) {
    attempt.squadCall = '';
    const room = roomAt(player.z);
    if (room < 0) return;
    for (const actor of attempt.actors) {
      if (!actor.alive || actor.id === player.id || (actor.id < player.id && !actor.released) ||
          roomAt(actor.z) !== room) continue;
      const facing = forward(actor);
      const origin = { x: actor.x, y: EYE, z: actor.z };
      for (const threat of DEFENDERS) {
        if (!attempt.alive.has(threat.id)) continue;
        const target = attempt.defenders[threat.id];
        const dx = target.x - actor.x;
        const dz = target.z - actor.z;
        const range = Math.hypot(dx, dz);
        if (roomAt(target.z) !== room || range > 7 || facing.x * dx + facing.z * dz < .64 * range) continue;
        if (!canSee(origin, { x: target.x, y: 1.43, z: target.z }, WALLS)) continue;
        attempt.seen.add(threat.id);
        attempt.squadCall = `${ROLES[actor.id]} spotted ${threat.name.toLowerCase()}.`;
        return;
      }
    }
  }

  function hostileShot(threat, target, height) {
    const position = attempt.defenders[threat.id];
    attempt.events.push({
      type: 'shot', actor: null, hostile: true,
      from: { x: position.x, y: 1.4, z: position.z },
      to: { x: target.x, y: height, z: target.z },
    });
  }

  function timed(threat, armed, seconds) {
    if (!attempt.alive.has(threat.id)) return false;
    if (armed && attempt.clocks[threat.id] === undefined) {
      attempt.clocks[threat.id] = { start: attempt.tick, end: attempt.tick + Math.round(seconds / TICK) };
      attempt.seen.add(threat.id);
    }
    return attempt.tick >= attempt.clocks[threat.id]?.end;
  }

  function advanceAnchors() {
    for (const threat of ANCHORS) {
      if (!attempt.alive.has(threat.id)) continue;
      const alive = attempt.actors.filter(actor => actor.alive && actor.id <= attempt.role);
      const entered = alive.some(actor => !actor.released &&
        Math.hypot(actor.x - threat.x, actor.z - threat.z) < 1.19);
      if (!timed(threat, entered, .92)) continue;
      delete attempt.clocks[threat.id];
      const caught = alive.filter(actor => Math.hypot(actor.x - threat.x, actor.z - threat.z) < 3.3);
      if (!caught.length) continue;
      lose(threat, caught);
      return;
    }
  }

  function moveDefender(stance, [x, z]) {
    const dx = x - stance.x;
    const dz = z - stance.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .01) return true;
    const motion = Math.min(1, 4.9 * TICK / distance);
    if (canStand(stance.x + dx * motion, stance.z + dz * motion, WALLS)) {
      stance.x += dx * motion;
      stance.z += dz * motion;
      stance.yaw = Math.atan2(dx, -dz);
    }
    return motion === 1;
  }

  function advanceDefenders() {
    if (!attempt.alerted) return;
    const alive = attempt.actors.filter(actor => actor.alive && actor.id <= attempt.role);
    const obstacles = attempt.door ? WALLS : [...WALLS, DOOR];
    for (const threat of DEFENDERS) {
      if (!attempt.alive.has(threat.id)) continue;
      const stance = attempt.defenders[threat.id];
      if (threat === thrower && attempt.clocks[threat.id]) {
        if (!timed(threat, false, 2.25)) continue;
        lose(thrower, alive);
        return;
      }
      const roomOccupied = alive.some(actor => actor.z < threat.beyond &&
        Math.abs(actor.z - threat.z) < 8);
      if (stance.phase === 'cover') {
        if (moveDefender(stance, threat.cover)) {
          stance.phase = 'wait';
          stance.deadline = attempt.tick + (threat === flank ? 13 : 26);
        }
        continue;
      }
      if (!roomOccupied && stance.phase !== 'wait') {
        stance.phase = 'cover';
        continue;
      }
      if (stance.phase === 'wait') {
        // A defender holds until someone enters its encounter.
        if (roomOccupied && attempt.tick >= stance.deadline) stance.phase = 'peek';
        continue;
      }
      if (stance.phase === 'peek') {
        if (moveDefender(stance, threat.peek)) {
          stance.phase = 'exposed';
          stance.target = null;
          stance.deadline = attempt.tick + 77;
        }
        continue;
      }
      const eye = { x: stance.x, y: 1.55, z: stance.z };
      const target = alive.find(actor => actor.z < threat.beyond &&
        Math.abs(actor.z - threat.z) < 8 && canSee(eye, { ...actor, y: EYE - .1 }, obstacles));
      if (target) {
        stance.yaw = Math.atan2(target.x - stance.x, stance.z - target.z);
        if (stance.target !== target.id) stance.acquired = attempt.tick;
        if (attempt.tick - stance.acquired >= (threat === flank ? 26 : 40)) {
          if (threat === thrower) timed(threat, true, 2.25);
          else {
            hostileShot(threat, target, threat === flank ? EYE : 1.24);
            lose(threat, [target], threat === flank ? 'dead' : 'down');
            return;
          }
        }
      }
      stance.target = target?.id;
      if (attempt.tick >= stance.deadline) stance.phase = 'cover';
    }
  }

  function rememberSightings(actor) {
    const origin = { x: actor.x, y: EYE, z: actor.z };
    const facing = forward(actor);
    const blockers = attempt.door ? WALLS : [...WALLS, DOOR];
    for (const threat of THREATS) {
      if (attempt.seen.has(threat.id) || !attempt.alive.has(threat.id)) continue;
      const position = attempt.defenders[threat.id] ?? threat;
      const yPosition = threat.groundable ? .14 : 1.43;
      const x = position.x - origin.x;
      const y = yPosition - origin.y;
      const z = position.z - origin.z;
      const distance = Math.hypot(x, y, z);
      if ((x * facing.x + y * facing.y + z * facing.z) / distance < .9) continue;
      if (canSee(origin, { x: position.x, y: yPosition, z: position.z }, blockers)) attempt.seen.add(threat.id);
    }
  }

  function step(input = EMPTY) {
    attempt.events = [];
    if (attempt.phase !== 'ready' && attempt.phase !== 'active') return { snapshot: getSnapshot(), events: [] };
    if (attempt.phase === 'ready') {
      if (!input.forward && !input.strafe && !input.fire && !input.use && !input.pulse) {
        const actor = attempt.actors[attempt.role];
        act(actor, input, WALLS);
        return { snapshot: getSnapshot(), events: [] };
      }
      attempt.phase = 'active';
    }
    const player = attempt.actors[attempt.role];
    const command = attempt.tick === 0
      ? { ...input, lookX: (input.lookX ?? 0) + player.yaw, lookY: (input.lookY ?? 0) + player.pitch }
      : { ...input };
    if (attempt.tick === 0) player.yaw = player.pitch = 0;
    attempt.trace.push(command);
    for (const actor of attempt.actors) {
      if (!actor.alive) continue;
      const action = actor.id === attempt.role ? command : canon[actor.id]?.trace[attempt.tick];
      if (action) act(actor, action, attempt.door ? WALLS : [...WALLS, DOOR]);
    }
    advanceSquad(player);
    if (attempt.tick % 6 === 0) {
      rememberSightings(player);
      callOut(player);
    }

    advanceDefenders();
    if (!attempt.activeDeath) advanceAnchors();
    settleTimeline();
    attempt.tick++;
    return { snapshot: getSnapshot(), events: attempt.events };
  }

  start(0);
  return { start, step, getSnapshot };
}
