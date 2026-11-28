export const FIXED_DT = 1 / 60;

const NIGHT_LENGTH = 55;
const DUSK_LENGTH = 4;
const PLAYER_SPEED = 4.5;
const PLAYER_MAX_HP = 6;
const PLAYER_MAX_MANA = 12;
const BOLT_COST = 2;
const BOLT_COOLDOWN = 0.55;
const BOLT_RANGE = 14;
const BOLT_SPEED = 16;
const BOLT_SPAWN_AHEAD = 0.6;
const BOLT_HIT_RADIUS = 0.45;
const BOLT_DAMAGE = 2;
const BOLT_SUBSTEP = 0.1;
// Fixed camera ground sweep: a point at height y projects to the ground at (x - K*y, z - K*y).
const CANOPY_SWEEP = 0.7071;
const WALL_COST_PER_UNIT = 0.42;
const WALL_MAX_POINTS = 64;
const WALL_WIDTH = 0.8;
const WALL_HEIGHT = 2.4;
const WALL_MAX_LENGTH = 12;
const DEMON_SPEED = 1.45;
const DEMON_MAX_HP = 3;
const DEMON_ATTACK_RANGE = 1.25;
const DEMON_ATTACK_INTERVAL = 1.2;
const PLAYER_ATTACK_RANGE = 2.05;
const PLAYER_ATTACK_INTERVAL = 0.62;
const WALL_ATTACK_INTERVAL = 1.4;
const SOUL_PICKUP_RANGE = 1.55;
const SPAWN_INTERVAL = 5.5;
const MAX_DEMONS = 3;
const NAV_CELL_SIZE = 0.35;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lerp = (a, b, t) => a + (b - a) * t;

function finitePoint(point) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.z);
}

function closestPointOnSegment(point, start, end) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : clamp(((point.x - start.x) * dx + (point.z - start.z) * dz) / lengthSq, 0, 1);
  return { x: start.x + dx * t, z: start.z + dz * t };
}

function segmentIntersectsRect(segment, rect, padding = 0) {
  const halfZ = segment.length / 2;
  const steps = Math.max(2, Math.ceil(segment.length / 0.18));
  const sin = Math.sin(segment.yaw);
  const cos = Math.cos(segment.yaw);
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    const along = (t - 0.5) * 2 * halfZ;
    const x = segment.x + sin * along;
    const z = segment.z + cos * along;
    if (x >= rect.minX - padding && x <= rect.maxX + padding && z >= rect.minZ - padding && z <= rect.maxZ + padding) return true;
  }
  return false;
}

function deepCopy(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createSimulation({ seed = 1 } = {}) {
  let randomState = (Number.isInteger(seed) ? seed : 1) >>> 0;
  if (randomState === 0) randomState = 1;
  const random = () => {
    randomState = (randomState * 1664525 + 1013904223) >>> 0;
    return randomState / 4294967296;
  };

  const layout = {
    seed,
    bounds: { minX: -5, maxX: 5, minZ: -4.5, maxZ: 4.5 },
    playerSpawn: { x: -2.8, z: 3.4 },
    portal: { id: 'portal-main', x: 1.4, z: -3.4, yaw: 0 },
    cliffs: [
      { id: 'rear-left-main', minX: -5, maxX: -2.2, minZ: -4.5, maxZ: -0.5, height: 3.6 },
      { id: 'rear-left-step', minX: -5, maxX: -3.2, minZ: -0.5, maxZ: 1.3, height: 2.8 },
      { id: 'front-right-low', minX: 2.2, maxX: 5, minZ: 1.6, maxZ: 4.5, height: 1.0 },
      { id: 'right-shoulder', minX: 3.6, maxX: 5, minZ: -1.4, maxZ: 1.6, height: 2.8 },
    ],
    path: [
      { x: -2.8, z: 3.4 }, { x: -1.8, z: 2.4 }, { x: -0.3, z: 1.8 },
      { x: 1.1, z: 1.0 }, { x: 1.5, z: -0.5 }, { x: 1.4, z: -2 },
      { x: 1.4, z: -3.4 },
    ],
    scenery: [],
  };

  const nav = {
    dirty: true,
    playerKey: '',
    columns: Math.ceil((layout.bounds.maxX - layout.bounds.minX) / NAV_CELL_SIZE),
    rows: Math.ceil((layout.bounds.maxZ - layout.bounds.minZ) / NAV_CELL_SIZE),
    distances: null,
  };

  const state = {
    tick: 0,
    time: 0,
    phase: 'dusk',
    phaseProgress: 0,
    secondsToDawn: DUSK_LENGTH + NIGHT_LENGTH,
    outcome: 'playing',
    player: {
      id: 'player', x: layout.playerSpawn.x, z: layout.playerSpawn.z, yaw: Math.PI / 4,
      hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP, mana: 0, maxMana: PLAYER_MAX_MANA,
      preparedSpell: null, action: 'idle', actionT: 0, moving: false,
      swordCooldown: 0, hurtCooldown: 0,
      spellCooldown: 0,
    },
    demons: [],
    souls: [],
    bolts: [],
    walls: [],
    portal: { active: false, spawnProgress: 0 },
    stats: { kills: 0, soulsCollected: 0, manaCollected: 0 },
    spawnElapsed: 0,
    nextDemonId: 1,
    nextSoulId: 1,
    nextWallId: 1,
    nextBoltId: 1,
    nextEventId: 1,
  };

  const pushEvent = (events, type, x = 0, z = 0, entityId = null, value = 0) => {
    events.push({ id: state.nextEventId++, type, x, z, entityId, value });
  };

  const inBounds = point => finitePoint(point)
    && point.x >= layout.bounds.minX + 0.35 && point.x <= layout.bounds.maxX - 0.35
    && point.z >= layout.bounds.minZ + 0.35 && point.z <= layout.bounds.maxZ - 0.35;

  function navigationCell(point) {
    const column = Math.floor((point.x - layout.bounds.minX) / NAV_CELL_SIZE);
    const row = Math.floor((point.z - layout.bounds.minZ) / NAV_CELL_SIZE);
    if (column < 0 || column >= nav.columns || row < 0 || row >= nav.rows) return -1;
    return row * nav.columns + column;
  }

  function navigationPoint(index) {
    const column = index % nav.columns;
    const row = Math.floor(index / nav.columns);
    return {
      x: layout.bounds.minX + (column + 0.5) * NAV_CELL_SIZE,
      z: layout.bounds.minZ + (row + 0.5) * NAV_CELL_SIZE,
    };
  }

  function rebuildNavigation() {
    const start = navigationCell(state.player);
    const key = `${start}`;
    if (!nav.dirty && nav.playerKey === key) return;
    nav.playerKey = key;
    nav.dirty = false;
    nav.distances = new Int16Array(nav.columns * nav.rows);
    nav.distances.fill(-1);
    // The start cell is the player's own, so it seeds the search even when hugging a trunk or cliff.
    if (start < 0) return;
    const queue = new Int32Array(nav.distances.length);
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    nav.distances[start] = 0;
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (head < tail) {
      const index = queue[head++];
      const column = index % nav.columns;
      const row = Math.floor(index / nav.columns);
      for (const [dx, dz] of directions) {
        const nextColumn = column + dx;
        const nextRow = row + dz;
        if (nextColumn < 0 || nextColumn >= nav.columns || nextRow < 0 || nextRow >= nav.rows) continue;
        const next = nextRow * nav.columns + nextColumn;
        if (nav.distances[next] >= 0 || collides(navigationPoint(next), 0.48)) continue;
        nav.distances[next] = nav.distances[index] + 1;
        queue[tail++] = next;
      }
    }
  }

  function navigationTarget(point) {
    const cell = navigationCell(point);
    if (cell < 0 || !nav.distances) return null;
    if (nav.distances[cell] === 0) return state.player;
    // A demon brushing a trunk or wall can sit in a cell whose centre is blocked; step to its best open neighbour.
    const here = nav.distances[cell] < 0 ? Infinity : nav.distances[cell];
    const column = cell % nav.columns;
    const row = Math.floor(cell / nav.columns);
    let best = -1;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nextColumn = column + dx;
      const nextRow = row + dz;
      if (nextColumn < 0 || nextColumn >= nav.columns || nextRow < 0 || nextRow >= nav.rows) continue;
      const next = nextRow * nav.columns + nextColumn;
      if (nav.distances[next] >= 0 && nav.distances[next] < here && (best < 0 || nav.distances[next] < nav.distances[best])) best = next;
    }
    if (best >= 0) return navigationPoint(best);
    return here === Infinity ? null : state.player;
  }

  const sceneryBlocks = (point, pad = 0) => layout.scenery.some(item => distance(point, item) < item.radius + pad);

  // Zero-radius solid test shared by line of sight and bolts: cliffs, live ice, obstacle scenery.
  function pointBlocked(point) {
    if (layout.cliffs.some(cliff => point.x > cliff.minX && point.x < cliff.maxX && point.z > cliff.minZ && point.z < cliff.maxZ)) return true;
    if (state.walls.some(wall => wall.melt < 1 && distance(point, closestPointOnSegment(point,
      { x: wall.x - Math.sin(wall.yaw) * wall.length / 2, z: wall.z - Math.cos(wall.yaw) * wall.length / 2 },
      { x: wall.x + Math.sin(wall.yaw) * wall.length / 2, z: wall.z + Math.cos(wall.yaw) * wall.length / 2 })) < wall.width / 2)) return true;
    return sceneryBlocks(point);
  }

  function lineBlocked(start, end) {
    const steps = Math.max(2, Math.ceil(distance(start, end) / 0.2));
    for (let index = 1; index < steps; index++) {
      const t = index / steps;
      if (pointBlocked({ x: lerp(start.x, end.x, t), z: lerp(start.z, end.z, t) })) return true;
    }
    return false;
  }

  function collides(point, radius = 0.4, ignoreEntityId = null) {
    if (!inBounds(point)) return true;
    if (layout.cliffs.some(cliff => point.x + radius > cliff.minX && point.x - radius < cliff.maxX
      && point.z + radius > cliff.minZ && point.z - radius < cliff.maxZ)) return true;
    if (sceneryBlocks(point, radius)) return true;
    if (state.walls.some(wall => wall.melt < 1 && wall.id !== ignoreEntityId
      && distance(point, closestPointOnSegment(point,
        { x: wall.x - Math.sin(wall.yaw) * wall.length / 2, z: wall.z - Math.cos(wall.yaw) * wall.length / 2 },
        { x: wall.x + Math.sin(wall.yaw) * wall.length / 2, z: wall.z + Math.cos(wall.yaw) * wall.length / 2 })) < wall.width / 2 + radius)) return true;
    return false;
  }

  function moveEntity(entity, dx, dz, radius, ignoreEntityId = null) {
    const length = Math.hypot(dx, dz);
    if (length === 0) return false;
    const steps = Math.max(1, Math.ceil(length / 0.2));
    let moved = false;
    for (let index = 0; index < steps; index++) {
      const x = entity.x + dx / steps;
      const z = entity.z + dz / steps;
      const next = { x, z };
      if (!collides(next, radius, ignoreEntityId)) {
        entity.x = x;
        entity.z = z;
        moved = true;
      } else {
        let slid = false;
        for (const [slideX, slideZ] of [[x, entity.z + dz / steps], [entity.x + dx / steps, z]]) {
          if (!collides({ x: slideX, z: slideZ }, radius, ignoreEntityId)) {
            entity.x = slideX;
            entity.z = slideZ;
            moved = true;
            slid = true;
            break;
          }
        }
        if (!slid) break;
      }
    }
    return moved;
  }

  function previewWall(points) {
    const empty = { valid: false, reason: '', cost: 0, segments: [] };
    if (!Array.isArray(points) || points.length < 2 || points.length > WALL_MAX_POINTS || points.some(point => !finitePoint(point))) {
      return { ...empty, reason: 'Draw a wall line with two or more points.' };
    }
    const sampled = [points[0]];
    let totalLength = 0;
    for (let index = 1; index < points.length; index++) {
      const from = points[index - 1];
      const to = points[index];
      const length = distance(from, to);
      totalLength += length;
      const count = Math.max(1, Math.ceil(length / 0.8));
      for (let step = 1; step <= count; step++) sampled.push({ x: lerp(from.x, to.x, step / count), z: lerp(from.z, to.z, step / count) });
    }
    const segments = [];
    for (let index = 1; index < sampled.length; index++) {
      const from = sampled[index - 1];
      const to = sampled[index];
      const length = distance(from, to);
      if (length < 0.08) continue;
      const segment = {
        id: `wall-preview-${index - 1}`,
        x: (from.x + to.x) / 2,
        z: (from.z + to.z) / 2,
        yaw: Math.atan2(to.x - from.x, to.z - from.z),
        length,
        width: WALL_WIDTH,
        height: WALL_HEIGHT,
      };
      segments.push(segment);
    }
    if (segments.length === 0) return { ...empty, reason: 'Draw a longer wall.' };
    const cost = Math.ceil(totalLength * WALL_COST_PER_UNIT);
    let reason = totalLength < 1.5 ? 'Draw a longer wall.' : totalLength > WALL_MAX_LENGTH ? 'Wall stroke is too long.' : '';
    if (!reason && sampled.some(point => !inBounds(point))) reason = 'Wall must stay inside the valley.';
    else if (!reason && segments.some(segment => layout.cliffs.some(cliff => segmentIntersectsRect(segment, cliff, -0.03)))) reason = 'Wall cannot cross the cliff.';
    else if (!reason && segments.some(segment => layout.scenery.some(item => distance(item, closestPointOnSegment(item,
      { x: segment.x - Math.sin(segment.yaw) * segment.length / 2, z: segment.z - Math.cos(segment.yaw) * segment.length / 2 },
      { x: segment.x + Math.sin(segment.yaw) * segment.length / 2, z: segment.z + Math.cos(segment.yaw) * segment.length / 2 })) < item.radius + segment.width / 2 - 0.03))) reason = 'Wall cannot overlap a tree or rock.';
    else if (!reason && sampled.some(point => distance(point, state.player) < 0.85)) reason = 'Move clear of the wall line.';
    else if (!reason && sampled.some(point => distance(point, state.player) > 13)) reason = 'Wall is out of reach.';
    else if (!reason && segments.some(segment => state.demons.some(demon => demon.action !== 'dead'
      && distance(demon, closestPointOnSegment(demon,
        { x: segment.x - Math.sin(segment.yaw) * segment.length / 2, z: segment.z - Math.cos(segment.yaw) * segment.length / 2 },
        { x: segment.x + Math.sin(segment.yaw) * segment.length / 2, z: segment.z + Math.cos(segment.yaw) * segment.length / 2 })) < 0.75))) reason = 'A demon is in the wall line.';
    else if (!reason && segments.some(segment => state.walls.some(wall => wall.melt < 1 && segmentIntersectsRect(segment, {
      minX: wall.x - wall.length / 2, maxX: wall.x + wall.length / 2,
      minZ: wall.z - wall.length / 2, maxZ: wall.z + wall.length / 2,
    }, wall.width)))) reason = 'Wall cannot overlap another ice wall.';
    else if (!reason && state.player.mana < cost) reason = `Need ${cost} mana.`;
    return { valid: reason === '', reason, cost, segments };
  }

  function aimAt(point) {
    if (finitePoint(point) && inBounds(point)) state.player.yaw = Math.atan2(point.x - state.player.x, point.z - state.player.z);
  }

  function nearestDemon(point, radius) {
    let target = null;
    let nearest = radius;
    for (const demon of state.demons) {
      if (demon.action === 'dead') continue;
      const gap = distance(point, demon);
      if (gap < nearest) { nearest = gap; target = demon; }
    }
    return target;
  }

  function hitDemon(demon, damage, events, type = 'hit') {
    demon.hp = Math.max(0, demon.hp - damage);
    demon.action = demon.hp <= 0 ? 'dead' : 'hurt';
    demon.actionT = 0;
    pushEvent(events, type, demon.x, demon.z, demon.id, damage);
    if (demon.hp <= 0) {
      state.stats.kills++;
      state.souls.push({ id: `soul-${state.nextSoulId++}`, x: demon.x, z: demon.z, value: 3 });
      pushEvent(events, 'demonKilled', demon.x, demon.z, demon.id, 0);
    }
  }

  function spawnDemon(events) {
    const lateral = (random() - 0.5) * 2.2;
    state.demons.push({
      id: `beast-${state.nextDemonId++}`,
      x: layout.portal.x + lateral,
      z: layout.portal.z + (random() - 0.5) * 1.2,
      yaw: Math.PI,
      hp: DEMON_MAX_HP,
      maxHp: DEMON_MAX_HP,
      action: 'run',
      actionT: 0,
      moving: true,
      attackCooldown: 0.35 + random() * 0.4,
      wallCooldown: 0,
      strafeSign: random() < 0.5 ? -1 : 1,
    });
    pushEvent(events, 'cast', layout.portal.x, layout.portal.z, 'portal', 0);
  }

  function processCommands(commands, events) {
    for (const command of commands) {
      if (!command || typeof command.type !== 'string') continue;
      const player = state.player;
      if (command.type === 'move') {
        let x = Number.isFinite(command.x) ? command.x : 0;
        let z = Number.isFinite(command.z) ? command.z : 0;
        const length = Math.hypot(x, z);
        if (length > 1) { x /= length; z /= length; }
        player.moving = state.outcome === 'playing' && moveEntity(player, x * PLAYER_SPEED * FIXED_DT, z * PLAYER_SPEED * FIXED_DT, 0.42);
        if (player.moving) player.yaw = Math.atan2(x, z);
        if (!['sword', 'cast', 'hurt', 'dead'].includes(player.action)) player.action = player.moving ? 'run' : 'idle';
      } else if (command.type === 'aim') {
        aimAt(command);
      } else if (command.type === 'compose') {
        const elements = command.elements;
        if (Array.isArray(elements) && elements.length === 2 && new Set(elements).size === 2
          && elements.includes('water') && elements.includes('cold') && state.outcome === 'playing') {
          player.preparedSpell = 'ice';
        } else {
          pushEvent(events, 'rejected', player.x, player.z, player.id, 0);
        }
      } else if (command.type === 'clearSpell') {
        player.preparedSpell = null;
      } else if (command.type === 'sword') {
        if (state.outcome !== 'playing' || player.swordCooldown > 0) continue;
        player.swordCooldown = PLAYER_ATTACK_INTERVAL;
        player.action = 'sword';
        player.actionT = 0;
        pushEvent(events, 'sword', player.x, player.z, player.id, 0);
        const target = nearestDemon(player, PLAYER_ATTACK_RANGE);
        if (target && !lineBlocked(player, target)) hitDemon(target, 2, events, 'hit');
      } else if (command.type === 'bolt') {
        if (state.outcome !== 'playing' || player.preparedSpell !== 'ice' || player.mana < BOLT_COST
          || player.spellCooldown > 0 || !finitePoint(command.target)) {
          pushEvent(events, 'rejected', player.x, player.z, player.id, 0);
          continue;
        }
        const targetPoint = { x: command.target.x, z: command.target.z };
        if (!inBounds(targetPoint) || distance(player, targetPoint) > BOLT_RANGE) {
          pushEvent(events, 'rejected', player.x, player.z, player.id, 0);
          continue;
        }
        player.mana -= BOLT_COST;
        player.spellCooldown = BOLT_COOLDOWN;
        aimAt(targetPoint);
        const aimGap = distance(player, targetPoint);
        const dx = aimGap > 1e-6 ? (targetPoint.x - player.x) / aimGap : Math.sin(player.yaw);
        const dz = aimGap > 1e-6 ? (targetPoint.z - player.z) / aimGap : Math.cos(player.yaw);
        const bolt = {
          id: `bolt-${state.nextBoltId++}`,
          x: player.x + dx * BOLT_SPAWN_AHEAD, z: player.z + dz * BOLT_SPAWN_AHEAD,
          yaw: Math.atan2(dx, dz), dx, dz, travelled: BOLT_SPAWN_AHEAD, targetId: null,
        };
        const target = nearestDemon(targetPoint, 1.15);
        bolt.targetId = target && !lineBlocked(player, target) ? target.id : null;
        state.bolts.push(bolt);
        player.action = 'cast';
        player.actionT = 0;
        pushEvent(events, 'cast', player.x, player.z, bolt.id, BOLT_COST);
      } else if (command.type === 'wall') {
        if (state.outcome !== 'playing' || player.preparedSpell !== 'ice') {
          pushEvent(events, 'rejected', player.x, player.z, player.id, 0);
          continue;
        }
        const preview = previewWall(command.points);
        if (!preview.valid) {
          pushEvent(events, 'rejected', player.x, player.z, player.id, 0);
          continue;
        }
        player.mana -= preview.cost;
        for (const segment of preview.segments) {
          const wall = { ...segment, id: `wall-${state.nextWallId++}`, hp: 8, maxHp: 8, melt: 0, meltRate: 1 / 42 };
          state.walls.push(wall);
          nav.dirty = true;
          pushEvent(events, 'wallBuilt', wall.x, wall.z, wall.id, 0);
        }
        player.action = 'cast';
        player.actionT = 0;
        pushEvent(events, 'cast', player.x, player.z, player.id, preview.cost);
      }
    }
  }

  function nearestWall(demon) {
    let target = null;
    let gap = Infinity;
    for (const wall of state.walls) {
      if (wall.melt >= 1) continue;
      const start = { x: wall.x - Math.sin(wall.yaw) * wall.length / 2, z: wall.z - Math.cos(wall.yaw) * wall.length / 2 };
      const end = { x: wall.x + Math.sin(wall.yaw) * wall.length / 2, z: wall.z + Math.cos(wall.yaw) * wall.length / 2 };
      const closest = closestPointOnSegment(demon, start, end);
      const current = distance(demon, closest);
      if (current < gap) { gap = current; target = wall; }
    }
    return gap < 1.8 ? target : null;
  }

  function moveDemonToward(demon, target, dt) {
    const dx = target.x - demon.x;
    const dz = target.z - demon.z;
    const length = Math.hypot(dx, dz) || 1;
    const speed = DEMON_SPEED * (demon.action === 'hurt' ? 0.35 : 1);
    let moved = moveEntity(demon, dx / length * speed * dt, dz / length * speed * dt, 0.43);
    if (!moved) {
      for (const sign of [demon.strafeSign, -demon.strafeSign]) {
        moved = moveEntity(demon, (-dz / length * sign + dx / length * 0.32) * speed * dt,
          (dx / length * sign + dz / length * 0.32) * speed * dt, 0.43);
        if (moved) break;
      }
    }
    if (moved) demon.yaw = Math.atan2(dx, dz);
    demon.moving = moved;
    return moved;
  }

  function updateEnemies(events) {
    rebuildNavigation();
    for (const demon of state.demons) {
      if (demon.action === 'dead') continue;
      demon.actionT += FIXED_DT;
      demon.attackCooldown = Math.max(0, demon.attackCooldown - FIXED_DT);
      demon.wallCooldown = Math.max(0, demon.wallCooldown - FIXED_DT);
      const setAction = action => {
        if (demon.action === action) return;
        demon.action = action;
        demon.actionT = 0;
      };
      if (demon.action === 'hurt' && demon.actionT > 0.25) setAction('run');
      const playerGap = distance(demon, state.player);
      const target = navigationTarget(demon);
      const wall = target ? null : nearestWall(demon);
      const canHitPlayer = playerGap < DEMON_ATTACK_RANGE && !lineBlocked(demon, state.player);
      if (wall && distance(demon, wall) < 1.4) {
        demon.moving = false;
        setAction('attack');
        if (demon.wallCooldown === 0) {
          demon.wallCooldown = WALL_ATTACK_INTERVAL;
          demon.actionT = 0;
          pushEvent(events, 'bite', demon.x, demon.z, demon.id, 1);
          wall.hp -= 1;
          pushEvent(events, 'wallHit', wall.x, wall.z, wall.id, 1);
          if (wall.hp <= 0) {
            wall.melt = 1;
            nav.dirty = true;
            pushEvent(events, 'wallBroken', wall.x, wall.z, wall.id, 0);
          }
        }
      } else if (canHitPlayer) {
        demon.moving = false;
        setAction('attack');
        if (demon.attackCooldown === 0 && state.player.hurtCooldown === 0 && state.outcome === 'playing') {
          demon.attackCooldown = DEMON_ATTACK_INTERVAL;
          demon.actionT = 0;
          pushEvent(events, 'bite', demon.x, demon.z, demon.id, 1);
          state.player.hp = Math.max(0, state.player.hp - 1);
          state.player.hurtCooldown = 0.65;
          state.player.action = state.player.hp === 0 ? 'dead' : 'hurt';
          state.player.actionT = 0;
          pushEvent(events, 'hit', state.player.x, state.player.z, state.player.id, 1);
          if (state.player.hp === 0) {
            state.outcome = 'dead';
            state.portal.active = false;
            pushEvent(events, 'playerDied', state.player.x, state.player.z, state.player.id, 0);
          }
        }
      } else {
        setAction('run');
        if (target) moveDemonToward(demon, target, FIXED_DT);
        else if (wall) moveDemonToward(demon, wall, FIXED_DT);
      }
    }
  }

  function updateBolts(events) {
    const flying = [];
    for (const bolt of state.bolts) {
      const homing = bolt.targetId && state.demons.find(demon => demon.id === bolt.targetId && demon.action !== 'dead');
      const homingGap = homing ? distance(bolt, homing) : 0;
      if (homingGap > 1e-6) {
        bolt.dx = (homing.x - bolt.x) / homingGap;
        bolt.dz = (homing.z - bolt.z) / homingGap;
      }
      bolt.yaw = Math.atan2(bolt.dx, bolt.dz);
      const steps = Math.ceil(BOLT_SPEED * FIXED_DT / BOLT_SUBSTEP);
      const size = BOLT_SPEED * FIXED_DT / steps;
      let ended = false;
      for (let index = 0; index < steps && !ended; index++) {
        const next = { x: bolt.x + bolt.dx * size, z: bolt.z + bolt.dz * size };
        if (next.x < layout.bounds.minX || next.x > layout.bounds.maxX || next.z < layout.bounds.minZ || next.z > layout.bounds.maxZ || pointBlocked(next)) {
          pushEvent(events, 'boltImpact', bolt.x, bolt.z, bolt.id, 0);
          ended = true;
          break;
        }
        bolt.x = next.x;
        bolt.z = next.z;
        bolt.travelled += size;
        const victim = nearestDemon(bolt, BOLT_HIT_RADIUS);
        if (victim) {
          pushEvent(events, 'boltImpact', bolt.x, bolt.z, bolt.id, BOLT_DAMAGE);
          hitDemon(victim, BOLT_DAMAGE, events);
          ended = true;
        } else if (bolt.travelled >= BOLT_RANGE) {
          pushEvent(events, 'boltImpact', bolt.x, bolt.z, bolt.id, 0);
          ended = true;
        }
      }
      if (!ended) flying.push(bolt);
    }
    state.bolts = flying;
  }

  function updatePhase(events) {
    const duskEnd = DUSK_LENGTH;
    const nightEnd = DUSK_LENGTH + NIGHT_LENGTH;
    state.secondsToDawn = Math.max(0, nightEnd - state.time);
    if (state.time < duskEnd) {
      state.phase = 'dusk';
      state.phaseProgress = state.time / duskEnd;
      return;
    }
    if (state.time < nightEnd) {
      if (!state.portal.active) {
        state.portal.active = true;
        pushEvent(events, 'sunfall', layout.portal.x, layout.portal.z, layout.portal.id, 0);
      }
      state.phase = 'night';
      state.phaseProgress = (state.time - duskEnd) / NIGHT_LENGTH;
      state.portal.spawnProgress = state.spawnElapsed / SPAWN_INTERVAL;
      state.spawnElapsed = Math.min(SPAWN_INTERVAL, state.spawnElapsed + FIXED_DT);
      if (state.spawnElapsed >= SPAWN_INTERVAL && state.demons.filter(demon => demon.action !== 'dead').length < MAX_DEMONS) {
        state.spawnElapsed -= SPAWN_INTERVAL;
        spawnDemon(events);
      }
      return;
    }
    if (state.phase !== 'dawn') {
      state.phase = 'dawn';
      state.portal.active = false;
      state.phaseProgress = 0;
      pushEvent(events, 'dawn', 0, 0, null, 0);
      for (const demon of state.demons) pushEvent(events, 'demonBurned', demon.x, demon.z, demon.id, 0);
      state.demons = [];
      for (const soul of state.souls) pushEvent(events, 'soulBurned', soul.x, soul.z, soul.id, 0);
      state.souls = [];
      if (state.outcome === 'playing') {
        state.outcome = 'survived';
        pushEvent(events, 'survived', state.player.x, state.player.z, state.player.id, 0);
      }
    }
    state.phaseProgress = clamp((state.time - nightEnd) / 42, 0, 1);
    for (const wall of state.walls) {
      const previousMelt = wall.melt;
      wall.melt = clamp(wall.melt + wall.meltRate * FIXED_DT, 0, 1);
      if (previousMelt < 1 && wall.melt >= 1) nav.dirty = true;
    }
    state.walls = state.walls.filter(wall => wall.melt < 1);
  }

  function updateSoulPickups(events) {
    for (const soul of state.souls) {
      if (distance(state.player, soul) > SOUL_PICKUP_RANGE) continue;
      const gained = Math.min(soul.value, state.player.maxMana - state.player.mana);
      if (gained <= 0) continue;
      state.player.mana += gained;
      state.stats.soulsCollected++;
      state.stats.manaCollected += gained;
      pushEvent(events, 'soulCollected', soul.x, soul.z, soul.id, gained);
      soul.value = 0;
    }
    state.souls = state.souls.filter(soul => soul.value > 0);
  }

  function makeSnapshot() {
    const snapshot = {
      tick: state.tick,
      time: state.time,
      phase: state.phase,
      phaseProgress: clamp(state.phaseProgress, 0, 1),
      secondsToDawn: state.secondsToDawn,
      outcome: state.outcome,
      player: {
        id: state.player.id, x: state.player.x, z: state.player.z, yaw: state.player.yaw,
        hp: state.player.hp, maxHp: state.player.maxHp, mana: state.player.mana, maxMana: state.player.maxMana,
        preparedSpell: state.player.preparedSpell, action: state.player.action,
        actionT: state.player.actionT, moving: state.player.moving,
      },
      demons: state.demons.map(({ id, x, z, yaw, hp, maxHp, action, actionT, moving }) => ({ id, x, z, yaw, hp, maxHp, action, actionT, moving })),
      souls: state.souls.map(({ id, x, z, value }) => ({ id, x, z, value })),
      bolts: state.bolts.map(({ id, x, z, yaw }) => ({ id, x, z, yaw })),
      walls: state.walls.map(({ id, x, z, yaw, length, width, height, hp, maxHp, melt }) => ({ id, x, z, yaw, length, width, height, hp, maxHp, melt })),
      portal: { active: state.portal.active, spawnProgress: state.portal.spawnProgress },
      stats: { ...state.stats },
    };
    return snapshot;
  }

  // Sparse seeded pines and rocks. Static, so the navigation grid is baked with them once (nav.dirty).
  function placeScenery() {
    const roadDistance = point => Math.min(...layout.path.slice(1).map((end, index) =>
      distance(point, closestPointOnSegment(point, layout.path[index], end))));
    const cliffDistance = point => Math.min(...layout.cliffs.map(cliff =>
      Math.hypot(Math.max(cliff.minX - point.x, 0, point.x - cliff.maxX), Math.max(cliff.minZ - point.z, 0, point.z - cliff.maxZ))));
    const { bounds, portal, playerSpawn } = layout;
    // Pines keep the middle of the pass open: off the road by 2.2 and out of the funnel between the rear-left mass and the near-right corner.
    const inCentre = item => roadDistance(item) < 2.2 || item.z > -1
      || (item.x > -2 - item.radius - 0.3 && item.x < 2.2 + item.radius + 0.3 && item.z > -0.5 - item.radius - 0.3 && item.z < 1.6 + item.radius + 0.3);
    const atEdge = item => cliffDistance(item) - item.radius < 1.3
      || Math.min(item.x - bounds.minX, bounds.maxX - item.x, item.z - bounds.minZ, bounds.maxZ - item.z) - item.radius < 0.8;
    const fits = (item, gap = 0.6) => {
      if (item.x < bounds.minX + item.radius + 0.2 || item.x > bounds.maxX - item.radius - 0.2
        || item.z < bounds.minZ + item.radius + 0.2 || item.z > bounds.maxZ - item.radius - 0.2) return false;
      if (cliffDistance(item) < item.radius + 0.3 || roadDistance(item) < 0.9 + item.radius) return false;
      if (distance(item, playerSpawn) < 1.2 + item.radius || distance(item, portal) < 1.75 + item.radius) return false;
      if (layout.scenery.some(other => distance(item, other) < item.radius + other.radius + gap)) return false;
      if (item.kind === 'pine') {
        if (inCentre(item)) return false;
        for (let y = 0; y <= item.height; y += 0.1) {
          // Trunk below 0.3H, then a crown disc of radius 0.24H at each height, all projected by the camera sweep.
          const reach = y >= 0.3 * item.height ? 0.24 * item.height : 0;
          const ground = { x: item.x - CANOPY_SWEEP * y, z: item.z - CANOPY_SWEEP * y };
          if (roadDistance(ground) <= 0.9 + reach || distance(ground, portal) <= 1.75 + reach) return false;
        }
      }
      return true;
    };
    // 4-6 pines in clusters of 2-3 (first of each cluster at a pass edge), then 3-5 stand-alone rocks.
    const groups = [];
    for (let warmup = 0; warmup < 3; warmup++) random(); // the LCG's first draws barely differ between small seeds
    for (let left = 4 + Math.floor(random() * 3); left > 0;) {
      let size = left <= 3 ? left : 2 + Math.floor(random() * 2);
      if (left - size === 1) size--;
      groups.push({ kind: 'pine', size });
      left -= size;
    }
    for (let count = 3 + Math.floor(random() * 3); count > 0; count--) groups.push({ kind: 'rock', size: 1 });
    for (const { kind, size, retry } of groups) {
      const pine = kind === 'pine';
      let anchor = null;
      let placed = 0;
      for (let member = 0; member < size; member++) {
        for (let attempt = 0; attempt < 1500; attempt++) {
          const height = pine ? 3.2 + random() * 1.2 : 0.5 + random() * 0.4;
          const radius = pine ? 0.3 + (height - 3.2) / 1.2 * 0.1 : 0.3 + random() * 0.15;
          const item = {
            id: `scenery-${layout.scenery.length}`, kind,
            x: anchor ? anchor.x + (random() - 0.5) * 3 : lerp(bounds.minX, bounds.maxX, random()),
            z: anchor ? anchor.z + (random() - 0.5) * 3 : lerp(bounds.minZ, bounds.maxZ, random()),
            scale: pine ? height / 2.2 : radius / 0.35, yaw: random() * Math.PI * 2, radius, height,
            resource: pine ? 'wood' : 'stone', amount: pine ? 2 + Math.floor(random() * 3) : 1 + Math.floor(random() * 3),
          };
          if (!fits(item, !pine ? 0.4 : 0.1) || (pine && !anchor && !atEdge(item))) continue;
          layout.scenery.push(item);
          nav.dirty = true;
          rebuildNavigation();
          if (nav.distances[navigationCell(portal)] >= 0) { anchor = anchor || item; placed++; break; }
          layout.scenery.pop();
        }
        if (!anchor) break;
      }
      // A cluster that ran out of room retries its missing trees once as stand-alone edge pines.
      if (pine && !retry && placed < size) groups.push({ kind, size: size - placed, retry: true });
    }
    nav.dirty = true;
  }

  placeScenery();

  return {
    getLayout() { return deepCopy(layout); },
    getSnapshot() { return makeSnapshot(); },
    previewWall(points) { return deepCopy(previewWall(points)); },
    step(commands = []) {
      const events = [];
      if (state.outcome === 'dead') return { snapshot: makeSnapshot(), events };
      state.tick++;
      state.time += FIXED_DT;
      state.player.actionT += FIXED_DT;
      state.player.swordCooldown = Math.max(0, state.player.swordCooldown - FIXED_DT);
      state.player.hurtCooldown = Math.max(0, state.player.hurtCooldown - FIXED_DT);
      state.player.spellCooldown = Math.max(0, state.player.spellCooldown - FIXED_DT);
      if (state.player.action === 'sword' && state.player.actionT > 0.4) state.player.action = 'idle';
      if (state.player.action === 'cast' && state.player.actionT > 0.35) state.player.action = 'idle';
      if (state.player.action === 'hurt' && state.player.actionT > 0.3) state.player.action = 'idle';
      processCommands(commands, events);
      updatePhase(events);
      updateEnemies(events);
      updateBolts(events);
      updateSoulPickups(events);
      if (state.outcome !== 'dead' && state.phase !== 'dawn') {
        state.souls = state.souls.filter(soul => inBounds(soul));
      }
      return { snapshot: makeSnapshot(), events };
    },
  };
}
