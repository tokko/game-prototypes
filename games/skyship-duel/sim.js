import {
  ALTITUDE_MAX, ALTITUDE_MIN, ARENA, DECK_GUN, ENGINE_ORDERS, SHOT, START, TERRAIN_CLEARANCE,
  cloudDensity, terrainHeight, weatherAt,
} from './world-model.js';

const RAD = Math.PI / 180;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const lerp = (from, to, amount) => from + (to - from) * amount;
const wrapHeading = value => (value % 360 + 360) % 360;
const headingVector = heading => ({ x: Math.sin(heading * RAD), z: -Math.cos(heading * RAD) });
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

const ENGINE_SPEED = { fast: 27, normal: 18, slow: 9, drift: 0, reverse: -7 };
const HULL = { maxHp: 100, vertical: 9.5 };

function makeShip(start, player = false) {
  return {
    x: start.x, y: start.y, z: start.z, heading: start.heading, pitch: 0, roll: 0,
    vx: 0, vy: 0, vz: 0, yawRate: 0, thrust: 0, hp: HULL.maxHp, maxHp: HULL.maxHp, reload: player ? 0 : 1.2,
    damage: null, cannonHits: 0, scrapeCooldown: 0,
    defenses: [-1, 1].map(side => ({ side, hp: DECK_GUN.hp, reload: 0, aim: null })),
    ...(player ? { engine: 'normal', orderedHeading: start.heading, orderedAltitude: start.y } : {}),
  };
}

function makeAircraft() {
  return { mode: 'ready', units: [] };
}

function resetState() {
  const player = makeShip(START.player, true);
  const rival = makeShip(START.rival);
  rival.kind = 'enemy';
  rival.orderedAltitude = 360;
  return {
    time: 0, phase: 'ready', player, rival, loss: null, battery: 'auto',
    wind: weatherAt(player.x, player.y, player.z, 0),
    orderedWind: weatherAt(player.x, player.orderedAltitude, player.z, 0),
    shot: { side: 'starboard', guns: SHOT.guns, maxGuns: SHOT.guns, chance: 0, range: Infinity, canFire: true, reason: 'Out of range' },
    aircraft: makeAircraft(), rivalVisible: true, events: [], notice: 'Set your course, then begin the duel.',
  };
}

function lineClear(a, b) {
  const horizontal = Math.hypot(b.x - a.x, b.z - a.z);
  const count = Math.max(3, Math.ceil(horizontal / 36));
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const x = lerp(a.x, b.x, t);
    const z = lerp(a.z, b.z, t);
    const y = lerp(a.y, b.y, t);
    if (terrainHeight(x, z) + 11 > y) return false;
  }
  return true;
}

function lineCloud(a, b, time) {
  let total = 0;
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    total += cloudDensity(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), time);
  }
  return Math.min(1, total / 2.2);
}

function normalCdf(value) {
  return .5 * (1 + Math.tanh(.797885 * (value + .044715 * value ** 3)));
}

function chanceWithin(halfSize, offset, sigma) {
  return normalCdf((halfSize - offset) / sigma) - normalCdf((-halfSize - offset) / sigma);
}

function shotSolution(source, target, time, selectedSide = null) {
  const separationX = target.x - source.x;
  const separationY = target.y - source.y;
  const separationZ = target.z - source.z;
  const range = Math.hypot(separationX, separationY, separationZ);
  const travel = range / 330;
  const dx = separationX + (target.vx - source.vx) * travel;
  const dy = separationY + (target.vy - source.vy) * travel;
  const dz = separationZ + (target.vz - source.vz) * travel;
  // Undo the presentation's YXZ rotation to measure bearing from the moving gun deck.
  const heading = source.heading * RAD;
  const yawX = Math.cos(heading) * dx + Math.sin(heading) * dz;
  const yawZ = -Math.sin(heading) * dx + Math.cos(heading) * dz;
  const pitchY = Math.cos(source.pitch) * dy + Math.sin(source.pitch) * yawZ;
  const localZ = -Math.sin(source.pitch) * dy + Math.cos(source.pitch) * yawZ;
  const localX = Math.cos(source.roll) * yawX + Math.sin(source.roll) * pitchY;
  const localY = -Math.sin(source.roll) * yawX + Math.cos(source.roll) * pitchY;
  const bearingSide = localX >= 0 ? 'starboard' : 'port';
  const side = selectedSide ?? bearingSide;
  const sameSide = side === bearingSide;
  const azimuth = Math.atan2(localZ, Math.abs(localX)) / RAD;
  const elevation = Math.atan2(localY, Math.hypot(localX, localZ)) / RAD;
  const bearingOK = Math.abs(azimuth) <= SHOT.aimAzimuth;
  const heightOK = Math.abs(elevation) <= SHOT.aimElevation;
  const inRange = range > 35 && range <= SHOT.range;
  const clear = lineClear(source, target);
  const cloud = lineCloud(source, target, time);
  const wind = weatherAt(source.x, source.y, source.z, time);
  const spread = {
    azimuth: 1.1 + wind.turbulence * 4.3 + Math.abs(source.yawRate) * .19,
    elevation: .95 + wind.turbulence * 3.5 + Math.abs(source.vy) * .12 + Math.abs(source.yawRate) * .085,
  };
  const targetBow = headingVector(target.heading);
  const broadsideExposure = Math.abs(separationX * targetBow.z - separationZ * targetBow.x) / Math.max(1, Math.hypot(separationX, separationZ));
  const hullWidth = Math.atan2(7 + broadsideExposure * 27, range) / RAD;
  const hullHeight = Math.atan2(9.5, range) / RAD;
  const chance = sameSide && inRange && clear && target.hp > 0 ? .96 * chanceWithin(hullWidth, azimuth, spread.azimuth)
    * chanceWithin(hullHeight, elevation, spread.elevation) * (1 - cloud * .74) : 0;
  const yawCorrection = azimuth * (side === 'starboard' ? 1 : -1);
  return {
    side,
    guns: SHOT.guns,
    maxGuns: SHOT.guns,
    chance, spread, yawCorrection, elevation,
    range,
    canFire: source.reload <= 0,
    aligned: sameSide && inRange && clear && cloud < .74 && bearingOK && heightOK,
    reason: !sameSide ? 'Rival on opposite side' : !clear ? 'Blocked by terrain' : range > SHOT.range ? 'Out of range'
      : range <= 35 ? 'Too close' : !bearingOK ? 'Turn onto target' : !heightOK ? 'Match target height' : '',
  };
}

export function createSimulation() {
  const state = resetState();
  let rivalFireTimer = 1.8;
  let rivalAircraftTimer = 27;

  function playerSolution() {
    const selectedSide = state.battery !== 'auto' ? state.battery : state.rivalVisible ? null : state.shot.side;
    return shotSolution(state.player, state.rival, state.time, selectedSide);
  }

  function refreshPlayerShot() {
    state.shot = playerSolution();
    state.shot.canFire &&= state.phase === 'running' || state.phase === 'ready';
    if (!state.rivalVisible) {
      state.shot.chance = 0;
      state.shot.reason = 'No contact';
    }
  }

  function engage() {
    if (state.phase === 'ready') {
      state.phase = 'running';
      state.notice = 'Bring the gun deck level with the rival.';
    }
  }

  function issueAircraft(mode) {
    if (!['scout', 'attack', 'defend', 'recall'].includes(mode)) return;
    if (mode === 'recall' && !state.aircraft.units.some(unit => unit.team === 'player')) {
      state.notice = 'No aircraft are away.';
      return;
    }
    if (mode !== 'recall') {
      const playerUnits = state.aircraft.units.filter(unit => unit.team === 'player');
      const kind = mode === 'scout' ? 'gyrocopter' : 'biplane';
      const count = mode === 'scout' ? 1 : 2;
      for (let index = 0; index < count; index++) {
        const id = `player-${kind}-${index + 1}`;
        if (playerUnits.some(unit => unit.id === id)) continue;
        playerUnits.push({
          id, team: 'player', kind,
          x: state.player.x + index * 9, y: state.player.y + 17 + index * 2,
          z: state.player.z - 28 - index * 12, heading: state.player.heading,
        });
      }
      state.aircraft.units = [...state.aircraft.units.filter(unit => unit.team !== 'player'), ...playerUnits];
    }
    state.aircraft.mode = mode;
    const labels = { scout: 'Scout flight away.', attack: 'Biplanes attacking.', defend: 'Biplanes defending the ship.', recall: 'Aircraft returning to the flight deck.' };
    state.notice = labels[mode];
    engage();
  }

  function command(order) {
    if (!order || typeof order.type !== 'string') return;
    if (order.type === 'restart') {
      Object.assign(state, resetState());
      rivalFireTimer = 1.8;
      rivalAircraftTimer = 27;
      return;
    }
    if (order.type === 'start') {
      engage();
      return;
    }
    if (state.phase !== 'ready' && state.phase !== 'running') return;
    if (order.type === 'battery') {
      if (['auto', 'port', 'starboard'].includes(order.value)) {
        state.battery = order.value;
        refreshPlayerShot();
      }
      return;
    }
    if (order.type === 'engine' && ENGINE_ORDERS.includes(order.value)) {
      state.player.engine = order.value;
      state.notice = `${order.value[0].toUpperCase()}${order.value.slice(1)} power ordered.`;
      engage();
      return;
    }
    if (order.type === 'heading' && Number.isFinite(order.value)) {
      state.player.orderedHeading = wrapHeading(order.value);
      state.notice = `New heading ${Math.round(state.player.orderedHeading)}°. `;
      engage();
      return;
    }
    if (order.type === 'altitude' && Number.isFinite(order.value)) {
      state.player.orderedAltitude = clamp(order.value, ALTITUDE_MIN, ALTITUDE_MAX);
      const orderName = state.player.orderedAltitude > state.player.y ? 'Climb' : state.player.orderedAltitude < state.player.y ? 'Descent' : 'Hold';
      state.notice = `${orderName} ordered to ${Math.round(state.player.orderedAltitude)} m.`;
      engage();
      return;
    }
    if (order.type === 'aircraft') {
      issueAircraft(order.value);
      return;
    }
    if (order.type === 'fire') {
      if (state.player.reload > 0) {
        state.notice = `Guns reloading ${state.player.reload.toFixed(1)} s.`;
        return;
      }
      engage();
      const shot = playerSolution();
      state.player.reload = SHOT.reload;
      state.shot.canFire = false;
      let hits = 0;
      for (let gun = 0; gun < shot.guns; gun++) if (Math.random() < shot.chance) hits++;
      state.events.push({ type: 'broadside', actor: 'player', side: shot.side, guns: shot.guns, hits, x: state.player.x, y: state.player.y, z: state.player.z, heading: state.player.heading });
      state.notice = hits > 0 ? `Broadside lands ${hits} ${hits === 1 ? 'hit' : 'hits'}.` : 'Broadside missed.';
      if (hits > 0) damageShip('rival', hits * 2.8, 'cannon', state.player, hits);
    }
  }

  function gunPosition(ship, side) {
    const angle = ship.heading * RAD;
    return {
      x: ship.x + side * DECK_GUN.x * Math.cos(angle) - DECK_GUN.z * Math.sin(angle),
      y: ship.y + DECK_GUN.y,
      z: ship.z + side * DECK_GUN.x * Math.sin(angle) + DECK_GUN.z * Math.cos(angle),
    };
  }

  function incomingSide(ship, source) {
    const angle = ship.heading * RAD;
    return (source.x - ship.x) * Math.cos(angle) + (source.z - ship.z) * Math.sin(angle) >= 0 ? 1 : -1;
  }

  function damageShip(actor, amount, cause, source, hits = 0) {
    if (state.phase !== 'running') return;
    const ship = state[actor];
    const damage = Math.min(ship.hp, amount);
    ship.hp -= damage;
    ship.cannonHits += hits;
    ship.damage = { amount: damage, cause, time: state.time };
    const event = { type: 'impact', actor, x: ship.x, y: ship.y, z: ship.z, sourceX: source.x, sourceZ: source.z, hits, cause };
    state.events.push(event);
    if (cause !== 'terrain') {
      const gun = ship.defenses.find(defense => defense.side === incomingSide(ship, source));
      const wasActive = gun.hp > 0;
      gun.hp = Math.max(0, gun.hp - (cause === 'cannon' ? hits * 2.65 : 9));
      if (wasActive && gun.hp === 0) {
        state.events.push({ type: 'defense-disabled', actor, side: gun.side, ...gunPosition(ship, gun.side) });
      }
    }
    if (ship.hp === 0) {
      state.phase = 'falling';
      state.loss = { actor, cause, age: 0, cookoff: ship.cannonHits >= 23, cookedOff: false, crashed: false, afterCrash: 0 };
      state.shot.canFire = false;
      if (actor === 'rival') state.rivalVisible = true;
      ship.vy = Math.min(ship.vy, -6);
      const subject = actor === 'player' ? 'Our ship' : 'Rival';
      state.notice = `${subject} has lost lift. Falling.`;
    }
  }

  function advanceLoss(dt) {
    state.time += dt;
    const loss = state.loss;
    const ship = state[loss.actor];
    loss.age += dt;
    if (!loss.crashed) {
      ship.vx *= Math.exp(-dt * .27);
      ship.vz *= Math.exp(-dt * .27);
      ship.vy = Math.max(-76, ship.vy - 18 * dt);
      ship.x += ship.vx * dt;
      ship.z += ship.vz * dt;
      ship.y += ship.vy * dt;
      ship.pitch = lerp(ship.pitch, -.44, dt * .72);
      ship.roll += dt * (loss.actor === 'player' ? -.31 : .31);
      const floor = terrainHeight(ship.x, ship.z) + 7;
      const onGround = ship.y <= floor;
      if (loss.cookoff && !loss.cookedOff && (loss.age >= 2.1 || onGround)) {
        loss.cookedOff = true;
        state.events.push({ type: 'cookoff', actor: loss.actor, x: ship.x, y: Math.max(floor, ship.y) + 6, z: ship.z });
        state.notice = `${loss.actor === 'player' ? 'Our' : 'Rival'} gun deck has cooked off.`;
      }
      if (onGround) {
        loss.crashed = true;
        ship.y = floor;
        ship.vx = ship.vy = ship.vz = 0;
        state.events.push({ type: 'crash', actor: loss.actor, x: ship.x, y: ship.y, z: ship.z });
        state.notice = `${loss.actor === 'player' ? 'Our ship' : 'Rival'} struck the terrain.`;
      }
    } else {
      loss.afterCrash += dt;
      if (loss.afterCrash >= 1.8) state.phase = loss.actor === 'player' ? 'defeat' : 'victory';
    }
  }

  function steerShip(ship, targetHeading, targetAltitude, engine, weather, dt) {
    const headingDelta = ((targetHeading - ship.heading + 540) % 360) - 180;
    const speed = Math.hypot(ship.vx - weather.vx, ship.vz - weather.vz);
    const rudderRate = clamp(6.4 + Math.abs(ship.thrust) * .24, 6.4, 13);
    ship.yawRate = lerp(ship.yawRate, clamp(headingDelta * .66, -rudderRate, rudderRate), .86 * dt);
    ship.heading = wrapHeading(ship.heading + ship.yawRate * dt);
    const forward = headingVector(ship.heading);
    ship.thrust = lerp(ship.thrust, ENGINE_SPEED[engine], .33 * dt);
    const targetVx = forward.x * ship.thrust + weather.vx;
    const targetVz = forward.z * ship.thrust + weather.vz;
    const acceleration = engine === 'drift' ? .14 : .21;
    ship.vx = lerp(ship.vx, targetVx, clamp(acceleration * dt, 0, 1));
    ship.vz = lerp(ship.vz, targetVz, clamp(acceleration * dt, 0, 1));
    const altitudeError = targetAltitude - ship.y;
    const verticalTarget = clamp(altitudeError * .37, -HULL.vertical, HULL.vertical) + weather.vy * .62;
    ship.vy = lerp(ship.vy, verticalTarget, clamp(.64 * dt, 0, 1));
    const nx = clamp(ship.x + ship.vx * dt, ARENA.xMin, ARENA.xMax);
    const nz = clamp(ship.z + ship.vz * dt, ARENA.zMin, ARENA.zMax);
    const nextAltitude = ship.y + ship.vy * dt;
    const terrain = terrainHeight(nx, nz) + TERRAIN_CLEARANCE;
    const collision = nextAltitude < terrain;
    ship.scrapeCooldown = Math.max(0, ship.scrapeCooldown - dt);
    if (!collision) {
      ship.x = clamp(nx, ARENA.xMin, ARENA.xMax);
      ship.z = clamp(nz, ARENA.zMin, ARENA.zMax);
    } else {
      ship.vx *= -.19;
      ship.vz *= -.19;
      ship.vy = Math.max(ship.vy, 0);
      if (ship.scrapeCooldown === 0 && (speed > 5 || verticalTarget < -3)) {
        ship.scrapeCooldown = 1.1;
        const actor = ship === state.player ? 'player' : 'rival';
        damageShip(actor, clamp(speed * .25, 2.5, 9), 'terrain', { x: nx, z: nz });
        if (state.phase === 'running' && actor === 'player') state.notice = 'Terrain strike. Climb or turn away from the slope.';
      }
    }
    ship.y = clamp(collision ? ship.y : nextAltitude, ALTITUDE_MIN, ALTITUDE_MAX);
    const bankIntent = ship.yawRate / 13;
    ship.roll = lerp(ship.roll, -bankIntent * .095 - weather.turbulence * .024, clamp(dt * 1.1, 0, 1));
    ship.pitch = lerp(ship.pitch, clamp(ship.vy / 22, -.34, .34) + weather.vy * .008, clamp(dt * 1.5, 0, 1));
  }

  function chooseRivalOrders(dt) {
    const rival = state.rival;
    const player = state.player;
    const dx = player.x - rival.x;
    const dz = player.z - rival.z;
    const range = Math.hypot(dx, dz);
    const leadSeconds = range / 330;
    const leadX = dx + (player.vx - rival.vx) * leadSeconds;
    const leadZ = dz + (player.vz - rival.vz) * leadSeconds;
    const bearing = wrapHeading(Math.atan2(leadX, -leadZ) / RAD);
    const orbitSide = Math.floor(state.time / 56) % 2 === 0 ? 1 : -1;
    const broadsideHeading = bearing + orbitSide * 90;
    const closeIn = clamp((range - 235) / 300, -.42, .79);
    const towardPlayer = ((bearing - broadsideHeading + 540) % 360) - 180;
    const targetHeading = wrapHeading(broadsideHeading + towardPlayer * closeIn);
    const ahead = headingVector(targetHeading);
    const terrainAhead = terrainHeight(rival.x + ahead.x * 95, rival.z + ahead.z * 95) + TERRAIN_CLEARANCE + 35;
    const firingAltitude = player.y + player.vy * leadSeconds + (range > SHOT.range ? 23 : 0);
    const targetAltitude = clamp(Math.max(terrainAhead, firingAltitude), ALTITUDE_MIN + 24, ALTITUDE_MAX - 12);
    const weather = weatherAt(rival.x, rival.y, rival.z, state.time);
    steerShip(rival, targetHeading, targetAltitude, range > 565 ? 'fast' : 'normal', weather, dt);
  }

  function updateAircraft(dt) {
    const wings = state.aircraft.units;
    const player = state.player;
    const rival = state.rival;
    rivalAircraftTimer -= dt;
    if (rivalAircraftTimer <= 0 && !wings.some(unit => unit.team === 'rival')) {
      rivalAircraftTimer = 32;
      wings.push(...[0, 1].map(index => ({
        id: `rival-biplane-${index + 1}`, team: 'rival', kind: 'biplane',
        x: rival.x + index * 8, y: rival.y + 19, z: rival.z - 22 - index * 12, heading: rival.heading,
      })));
      state.notice = 'Enemy biplanes away. Defend the ship or press the attack.';
    }
    const removed = new Set();
    for (let i = 0; i < wings.length; i++) {
      const unit = wings[i];
      if (removed.has(unit)) continue;
      const friendly = unit.team === 'player';
      const home = friendly ? player : rival;
      const recalling = friendly && state.aircraft.mode === 'recall';
      const scouting = friendly && unit.kind === 'gyrocopter' && state.aircraft.mode === 'scout';
      const attacking = !friendly || (unit.kind === 'biplane' && state.aircraft.mode === 'attack');
      const defending = friendly && unit.kind === 'biplane' && state.aircraft.mode === 'defend';
      const target = attacking ? (friendly ? rival : player) : home;
      const angle = state.time * (scouting ? .22 : .57) + i * Math.PI;
      const orbitRadius = attacking ? 55 : 72;
      let aimX = target.x + Math.cos(angle) * orbitRadius;
      let aimZ = target.z + Math.sin(angle) * orbitRadius;
      let aimY = target.y + 28 + Math.sin(angle * 2) * 13;
      let hostile = null;
      if (recalling) {
        aimX = home.x;
        aimZ = home.z;
        aimY = home.y + 18;
      } else if (scouting) {
        aimX = rival.x + Math.cos(angle) * 80;
        aimZ = rival.z + Math.sin(angle) * 80;
        aimY = rival.y + 105;
      } else if (defending) {
        hostile = wings.find(other => other.team === 'rival' && !removed.has(other) && distance(other, player) < 260);
        if (hostile) {
          aimX = hostile.x;
          aimZ = hostile.z;
          aimY = hostile.y;
        }
      }
      aimX = clamp(aimX, ARENA.xMin, ARENA.xMax);
      aimZ = clamp(aimZ, ARENA.zMin, ARENA.zMax);
      const targetFloor = terrainHeight(aimX, aimZ) + 22;
      aimY = Math.max(aimY, targetFloor);
      const dx = aimX - unit.x;
      const dy = aimY - unit.y;
      const dz = aimZ - unit.z;
      const gap = Math.hypot(dx, dy, dz);
      if (recalling && gap < 24) {
        removed.add(unit);
        continue;
      }
      const speed = unit.kind === 'gyrocopter' ? 49 : 72;
      const travel = Math.min(1, speed * dt / Math.max(.01, gap));
      unit.x += dx * travel;
      unit.y += dy * travel;
      unit.z += dz * travel;
      unit.y = Math.max(unit.y, terrainHeight(unit.x, unit.z) + 18);
      unit.heading = wrapHeading(Math.atan2(dx, -dz) / RAD);
      unit.fireCooldown = Math.max(0, (unit.fireCooldown ?? 0) - dt);
      if (unit.fireCooldown > 0) continue;
      if (hostile && distance(hostile, unit) < 34 && lineClear(unit, hostile)) {
        removed.add(hostile);
        unit.fireCooldown = 1.6;
        state.events.push({ type: 'aircraft-fire', x: unit.x, y: unit.y, z: unit.z });
        state.events.push({ ...hostile, type: 'aircraft-down' });
      } else if (attacking && distance(unit, target) < 90 && lineClear(unit, target)) {
        unit.fireCooldown = 1.8;
        state.events.push({ type: 'aircraft-fire', x: unit.x, y: unit.y, z: unit.z });
        damageShip(friendly ? 'rival' : 'player', 1.35, 'aircraft', unit);
        if (state.phase === 'falling') break;
      }
    }
    state.aircraft.units = wings.filter(unit => !removed.has(unit));
    if (state.aircraft.mode === 'recall' && !state.aircraft.units.some(unit => unit.team === 'player')) {
      state.aircraft.mode = 'ready';
      state.notice = 'Aircraft recovered.';
    }
  }

  function updateDeckGuns(dt) {
    const wings = state.aircraft.units;
    for (const actor of ['player', 'rival']) {
      const ship = state[actor];
      for (const defense of ship.defenses) {
        defense.reload = Math.max(0, defense.reload - dt);
        if (defense.hp <= 0) { defense.aim = null; continue; }
        const origin = gunPosition(ship, defense.side);
        let target = null;
        let nearest = DECK_GUN.range;
        for (const unit of wings) {
          if (unit.team === actor || incomingSide(ship, unit) !== defense.side) continue;
          const gap = distance(origin, unit);
          if (gap < nearest && lineClear(origin, unit)) { target = unit; nearest = gap; }
        }
        defense.aim = target;
        if (!target || defense.reload > 0) continue;
        defense.reload = .95;
        target.deckHits = (target.deckHits ?? 0) + 1;
        state.events.push({ type: 'deck-fire', actor, ...origin, targetX: target.x, targetY: target.y, targetZ: target.z });
        if (target.deckHits >= 3) {
          wings.splice(wings.indexOf(target), 1);
          state.events.push({ ...target, type: 'aircraft-down' });
          defense.aim = null;
          if (actor === 'player') state.notice = 'Deck gun shot down an enemy aircraft.';
        }
      }
    }
  }

  function fireRival(dt) {
    const shot = shotSolution(state.rival, state.player, state.time);
    state.rival.reload = Math.max(0, state.rival.reload - dt);
    rivalFireTimer -= dt;
    if (state.rival.reload > 0 || rivalFireTimer > 0 || !shot.aligned || shot.chance < .25 || !state.player.hp) return;
    rivalFireTimer = 1.3;
    state.rival.reload = SHOT.reload + 1.3;
    let hits = 0;
    for (let gun = 0; gun < shot.guns; gun++) if (Math.random() < shot.chance) hits++;
    state.events.push({ type: 'broadside', actor: 'rival', side: shot.side, guns: shot.guns, hits, x: state.rival.x, y: state.rival.y, z: state.rival.z, heading: state.rival.heading });
    state.notice = hits ? `Enemy broadside finds ${hits} hits. Return fire when ready.` : 'Enemy broadside splashes wide.';
    if (hits > 0) damageShip('player', hits * 2.3, 'cannon', state.rival, hits);
  }

  function step(dt) {
    dt = clamp(dt, 0, .05);
    if (!Number.isFinite(dt) || dt === 0) return;
    if (state.phase === 'falling') { advanceLoss(dt); return; }
    if (state.phase !== 'running') {
      state.wind = weatherAt(state.player.x, state.player.y, state.player.z, state.time);
      state.orderedWind = weatherAt(state.player.x, state.player.orderedAltitude, state.player.z, state.time);
      refreshPlayerShot();
      return;
    }
    state.time += dt;
    const playerWeather = weatherAt(state.player.x, state.player.y, state.player.z, state.time);
    steerShip(state.player, state.player.orderedHeading, state.player.orderedAltitude, state.player.engine, playerWeather, dt);
    if (state.phase === 'falling') return;
    chooseRivalOrders(dt);
    if (state.phase === 'falling') return;
    const wasReloading = state.player.reload > 0;
    state.player.reload = Math.max(0, state.player.reload - dt);
    if (wasReloading && state.player.reload === 0) state.events.push({ type: 'reload-ready' });
    updateDeckGuns(dt);
    updateAircraft(dt);
    if (state.phase === 'falling') return;
    fireRival(dt);
    if (state.phase === 'falling') return;
    const concealment = lineCloud(state.player, state.rival, state.time);
    const scoutContact = state.aircraft.mode === 'scout' && state.aircraft.units.some(unit =>
      unit.team === 'player' && unit.kind === 'gyrocopter' && distance(unit, state.rival) < 280
      && lineClear(unit, state.rival) && lineCloud(unit, state.rival, state.time) < .58);
    state.rivalVisible = (concealment < .58 && lineClear(state.player, state.rival)) || scoutContact;
    state.wind = weatherAt(state.player.x, state.player.y, state.player.z, state.time);
    state.orderedWind = weatherAt(state.player.x, state.player.orderedAltitude, state.player.z, state.time);
    refreshPlayerShot();
  }

  return { state, command, step };
}
