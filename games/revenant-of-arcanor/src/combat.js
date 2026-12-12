const makeLayout = () => {
  const tiles = [];
  const shadowTiles = new Set(['3,0', '4,0', '4,1', '5,1', '2,5', '3,5', '5,8']);
  for (let z = 0; z <= 11; z += 1) {
    for (let x = 0; x <= 7; x += 1) {
      let tile;
      if (z >= 4) tile = { x, z, y: 0, kind: 'terrace' };
      else if ((z === 2 || z === 3) && x >= 6) {
        tile = { x, z, y: z === 3 ? 0.4 : 0.8, kind: 'stair' };
      } else if (z <= 1 && x >= 1) tile = { x, z, y: 1.2, kind: 'bridge' };
      if (!tile) continue;
      if (shadowTiles.has(`${x},${z}`)) tile.shadow = true;
      tiles.push(Object.freeze(tile));
    }
  }
  return Object.freeze({ tiles: Object.freeze(tiles) });
};

export const layout = makeLayout();

const START_UNITS = [
  { id: 'silas', name: 'Silas', side: 'party', x: 3, z: 9, hp: 10, maxHp: 10, move: 4, main: true, quick: true },
  { id: 'nilia', name: 'Nilia', side: 'party', x: 6, z: 9, hp: 10, maxHp: 10, move: 4, main: true, quick: true },
  { id: 'sylvara', name: 'Sylvara', side: 'party', x: 4, z: 0, hp: 9, maxHp: 9, move: 4, main: true, quick: true },
  { id: 'lirien', name: 'Lirien', side: 'enemy', x: 4, z: 8, hp: 7, maxHp: 10, move: 4, main: false, quick: false, mindSeized: true },
  { id: 'vask', name: 'Ilyan Vask', side: 'enemy', x: 5, z: 5, hp: 12, maxHp: 12, move: 3, main: true, quick: true },
  { id: 'mook1', name: 'Sorcerer', side: 'enemy', x: 3, z: 6, hp: 5, maxHp: 5, move: 3, main: true, quick: true },
  { id: 'mook2', name: 'Sorcerer', side: 'enemy', x: 6, z: 5, hp: 5, maxHp: 5, move: 3, main: true, quick: true },
  { id: 'mercurial', name: 'Mercurial', side: 'enemy', x: 6, z: 1, hp: 10, maxHp: 10, move: 4, main: true, quick: true, unkillable: true },
];

const START_TILE_KEYS = new Set(layout.tiles.map(({ x, z }) => `${x},${z}`));
const DIRECTIONS = [
  { x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 },
];
const coordKey = ({ x, z }) => `${x},${z}`;
const sameTile = (a, b) => a.x === b.x && a.z === b.z;
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
const copyPos = ({ x, z }) => ({ x, z });
const living = (unit) => unit && unit.hp > 0;
const unitAt = (units, pos, exceptId) => units.find((unit) => unit.id !== exceptId && living(unit) && sameTile(unit, pos));
const getTile = (pos) => layout.tiles.find((tile) => tile.x === pos.x && tile.z === pos.z);
const cardinal = (direction) => {
  if (!direction || !Number.isFinite(direction.x) || !Number.isFinite(direction.z)) return null;
  const x = Math.sign(direction.x);
  const z = Math.sign(direction.z);
  if (Math.abs(direction.x) >= Math.abs(direction.z)) return x ? { x, z: 0 } : null;
  return z ? { x: 0, z } : null;
};

const ACTIONS = {
  silas: [
    { id: 'move', name: 'Move', slot: 'move', description: 'Move up to four connected tiles.' },
    { id: 'longsword', name: 'First Blade', slot: 'main', description: 'Strike an adjacent foe; the edge melts armour and contact shock disrupts their next action.' },
    { id: 'gravity-tilt', name: 'Gravity Tilt', slot: 'main', description: 'Tilt a short strip and shove everyone in it off balance.' },
    { id: 'reciprocal-pull', name: 'Reciprocal Pull', slot: 'main', modes: [{ id: 'enemy', name: 'Pull foe to Silas' }, { id: 'self', name: 'Draw Silas to foe' }], description: 'Pull a foe to Silas, or lighten Silas and draw him to a foe.' },
    { id: 'prepared-dart', name: 'Prepared Dart', slot: 'main', description: 'Guide a prepared spell dart to a foe at range.' },
    { id: 'blindness', name: 'Blindness', slot: 'quick', description: 'Briefly spoil a nearby foe’s sight and aim.' },
  ],
  nilia: [
    { id: 'move', name: 'Move', slot: 'move', description: 'Move up to four connected tiles.' },
    { id: 'poleaxe-hook', name: 'Poleaxe Hook', slot: 'main', description: 'Hook and redirect a nearby foe one tile.' },
    { id: 'angled-ward', name: 'Angled Ward', slot: 'quick', description: 'Raise a two-panel ward that intercepts one crossing reaction.' },
  ],
  sylvara: [
    { id: 'move', name: 'Move', slot: 'move', description: 'Move up to four connected tiles.' },
    { id: 'shadowstep', name: 'Shadowstep', slot: 'move', description: 'Step between shadowed tiles, ignoring intervening threats.' },
    { id: 'dagger', name: 'Dagger', slot: 'main', description: 'Strike an adjacent foe.' },
    { id: 'rope-dart', name: 'Rope Dart', slot: 'main', description: 'Snap the rope dart at a foe within three tiles.' },
  ],
  lirien: [
    { id: 'move', name: 'Move', slot: 'move', description: 'Move up to four connected tiles.' },
    { id: 'hammer-sweep', name: 'Meteor Hammer Sweep', slot: 'main', description: 'Sweep the rope and weight through a short forward arc.' },
  ],
};

function shortestPath(from, to, occupied, maxSteps = Infinity) {
  const queue = [{ pos: copyPos(from), path: [] }];
  const visited = new Set([coordKey(from)]);
  while (queue.length) {
    const current = queue.shift();
    if (sameTile(current.pos, to)) return current.path;
    if (current.path.length >= maxSteps) continue;
    for (const dir of DIRECTIONS) {
      const next = { x: current.pos.x + dir.x, z: current.pos.z + dir.z };
      const key = coordKey(next);
      if (!START_TILE_KEYS.has(key) || visited.has(key) || occupied.has(key)) continue;
      visited.add(key);
      queue.push({ pos: next, path: [...current.path, next] });
    }
  }
  return null;
}

function panelSegments(owner, direction) {
  const d = direction;
  const center = { x: owner.x + d.x * 0.5, z: owner.z + d.z * 0.5 };
  if (d.x) {
    return [-0.5, 0].map((offset) => ({
      from: { x: center.x, z: owner.z + offset },
      to: { x: center.x, z: owner.z + offset + 0.5 },
    }));
  }
  return [-0.5, 0].map((offset) => ({
    from: { x: owner.x + offset, z: center.z },
    to: { x: owner.x + offset + 0.5, z: center.z },
  }));
}

function segmentsCross(a, b, c, d) {
  const orient = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const o1 = orient(a, b, c); const o2 = orient(a, b, d);
  const o3 = orient(c, d, a); const o4 = orient(c, d, b);
  return o1 * o2 <= 0 && o3 * o4 <= 0;
}

function rayBlockedByWard(source, target, wards) {
  for (const ward of wards) {
    if (!ward.active) continue;
    for (const panel of ward.panels) {
      if (segmentsCross(source, target, panel.from, panel.to)) return ward;
    }
  }
  return null;
}

export function createCombat() {
  let units = START_UNITS.map((unit) => ({ ...unit, moved: false, stunned: false, blinded: false, offBalance: false, reacted: false, acted: false }));
  let round = 1;
  let phase = 'party';
  let outcome = null;
  let wards = [];
  let message = 'Lirien is held in Vask’s grasp. Sylvara keeps Mercurial occupied above.';

  const findUnit = (id) => units.find((unit) => unit.id === id);
  const occupancy = (exceptId) => new Set(units.filter((unit) => living(unit) && unit.id !== exceptId).map(coordKey));
  const publicUnit = (unit) => ({
    id: unit.id, name: unit.name, side: unit.side, x: unit.x, z: unit.z,
    hp: unit.hp, maxHp: unit.maxHp, move: unit.move, main: unit.main, quick: unit.quick,
    alive: living(unit), ...(unit.mindSeized ? { mindSeized: true } : {}),
    ...(unit.stunned ? { stunned: true } : {}), ...(unit.blinded ? { blinded: true } : {}),
    ...(unit.offBalance ? { offBalance: true } : {}), ...(unit.escaped ? { escaped: true } : {}),
  });
  const snapshot = () => ({
    round, phase, outcome,
    units: units.map(publicUnit),
    wards: wards.filter((ward) => ward.active).map((ward) => ({ ...ward, direction: { ...ward.direction }, panels: ward.panels.map((panel) => ({ from: { ...panel.from }, to: { ...panel.to } })) })),
    message,
  });

  const available = (actor, action) => {
    if (!living(actor) || actor.side !== 'party' || phase !== 'party' || outcome) return false;
    if (action.slot === 'move') return !actor.moved;
    return actor[action.slot];
  };

  const getAction = (actor, id) => (ACTIONS[actor.id] || []).find((action) => action.id === id);
  const targetUnit = (target) => target && units.find((unit) => living(unit) && unit.x === target.x && unit.z === target.z);

  function preview(actorId, actionId, target = {}) {
    const actor = findUnit(actorId);
    const action = actor && getAction(actor, actionId);
    const result = { ok: false, message: 'That action is unavailable.', actionId, actorId, target: target ? { ...target } : {}, tiles: [], reactions: [], effects: [] };
    if (!action || !available(actor, action)) return result;
    result.message = 'Ready.';
    const pos = { x: target.x, z: target.z };
    const addTile = (at, kind) => { if (START_TILE_KEYS.has(coordKey(at))) result.tiles.push({ x: at.x, z: at.z, kind }); };
    const hostile = (unit) => unit && unit.side !== actor.side;
    const requireTarget = (range, condition = hostile) => {
      const unit = targetUnit(pos);
      if (!unit || !condition(unit) || distance(actor, unit) > range) return null;
      return unit;
    };

    if (actionId === 'move' || actionId === 'shadowstep') {
      if (!getTile(pos) || unitAt(units, pos, actorId)) { result.message = 'That tile is occupied or outside the terrace.'; return result; }
      if (actionId === 'shadowstep') {
        if (!getTile(actor)?.shadow || !getTile(pos)?.shadow || distance(actor, pos) > 5) { result.message = 'Shadowstep needs a shadow at both ends, within five tiles.'; return result; }
        addTile(actor, 'path'); addTile(pos, 'target');
        result.path = [copyPos(actor), copyPos(pos)];
      } else {
        const path = shortestPath(actor, pos, occupancy(actorId), actor.move);
        if (!path || !path.length) { result.message = 'No clear route within movement range.'; return result; }
        result.path = [copyPos(actor), ...path.map(copyPos)];
        for (const tile of path) addTile(tile, 'path');
        addTile(pos, 'target');
        previewReactions(actor, path, result);
      }
      result.ok = true;
      result.message = result.reactions.length ? `${result.reactions.length} enemy reaction${result.reactions.length === 1 ? '' : 's'} on this route.` : 'Clear route.';
      return result;
    }

    if (actionId === 'angled-ward') {
      const direction = cardinal(target.direction);
      if (!direction) { result.message = 'Choose a cardinal direction for the ward.'; return result; }
      const front = { x: actor.x + direction.x, z: actor.z + direction.z };
      if (!getTile(front)) { result.message = 'There is no room to raise the ward there.'; return result; }
      addTile(front, 'ward');
      result.direction = direction;
      result.ok = true;
      result.message = 'A reaction crossing the angled ward will be intercepted.';
      return result;
    }

    if (actionId === 'longsword' || actionId === 'dagger') {
      if (!requireTarget(1)) { result.message = 'Choose an adjacent enemy.'; return result; }
      addTile(pos, 'target'); result.ok = true; return result;
    }
    if (actionId === 'poleaxe-hook') {
      if (!requireTarget(2)) { result.message = 'Choose a nearby enemy within two tiles.'; return result; }
      const enemy = targetUnit(pos); const dir = cardinal({ x: enemy.x - actor.x, z: enemy.z - actor.z });
      const forced = { x: enemy.x + dir.x, z: enemy.z + dir.z };
      addTile(pos, 'target'); if (getTile(forced) && !unitAt(units, forced, enemy.id)) addTile(forced, 'path');
      result.ok = true; return result;
    }
    if (actionId === 'prepared-dart' || actionId === 'blindness' || actionId === 'rope-dart') {
      const range = actionId === 'prepared-dart' ? 5 : actionId === 'blindness' ? 4 : 3;
      if (!requireTarget(range)) { result.message = `Choose an enemy within ${range} tiles.`; return result; }
      addTile(pos, 'target'); result.ok = true; return result;
    }
    if (actionId === 'reciprocal-pull') {
      const enemy = requireTarget(5);
      if (!enemy) { result.message = 'Choose an enemy within five tiles.'; return result; }
      addTile(pos, 'target');
      if (target.direction === 'self') {
        const candidates = DIRECTIONS.map((dir) => ({ x: enemy.x - dir.x, z: enemy.z - dir.z })).filter((tile) => getTile(tile) && !unitAt(units, tile, actorId));
        result.landing = candidates.sort((a, b) => distance(actor, a) - distance(actor, b) || a.z - b.z || a.x - b.x)[0];
        if (!result.landing) { result.message = 'There is no footing beside that foe.'; return result; }
        addTile(result.landing, 'path');
        const path = shortestPath(actor, result.landing, occupancy(actorId), 5);
        result.path = path ? [copyPos(actor), ...path.map(copyPos)] : [];
        previewReactions(actor, path || [], result);
      } else {
        const dir = cardinal({ x: actor.x - enemy.x, z: actor.z - enemy.z });
        const landing = { x: actor.x - dir.x, z: actor.z - dir.z };
        if (!getTile(landing) || unitAt(units, landing, enemy.id)) { result.message = 'There is no clear landing beside Silas.'; return result; }
        result.landing = landing; addTile(landing, 'path');
      }
      result.ok = true;
      if (result.reactions.length) result.message = `${result.reactions.length} enemy reaction${result.reactions.length === 1 ? '' : 's'} on the pull route.`;
      return result;
    }
    if (actionId === 'gravity-tilt' || actionId === 'hammer-sweep') {
      const direction = cardinal(target.direction);
      if (!direction) { result.message = 'Choose a cardinal direction.'; return result; }
      const radius = actionId === 'gravity-tilt' ? 2 : 3;
      const affected = [];
      for (let step = 1; step <= radius; step += 1) {
        const tile = { x: actor.x + direction.x * step, z: actor.z + direction.z * step };
        if (!getTile(tile)) break;
        affected.push(tile); addTile(tile, actionId === 'hammer-sweep' ? 'target' : 'danger');
        if (actionId === 'hammer-sweep') {
          const side = { x: -direction.z, z: direction.x };
          for (const offset of [-1, 1]) {
            const arc = { x: tile.x + side.x * offset, z: tile.z + side.z * offset };
            if (getTile(arc)) { affected.push(arc); addTile(arc, 'target'); }
          }
        }
      }
      result.direction = direction;
      result.affected = affected;
      result.ok = true;
      return result;
    }
    result.message = 'Unknown action.';
    return result;
  }

  function previewReactions(actor, route, result) {
    let previous = copyPos(actor);
    for (const tile of route) {
      for (const enemy of units) {
        const range = enemy.id === 'mercurial' ? 1 : 3;
        if (!living(enemy) || enemy.side === actor.side || enemy.reacted || distance(enemy, previous) <= range || distance(enemy, tile) > range) continue;
        const ward = rayBlockedByWard(enemy, tile, wards);
        const reaction = { actorId: enemy.id, targetId: actor.id, at: copyPos(tile), warded: Boolean(ward), ...(ward ? { wardId: ward.id } : {}) };
        if (!result.reactions.some((entry) => entry.actorId === reaction.actorId)) result.reactions.push(reaction);
        result.tiles.push({ x: tile.x, z: tile.z, kind: 'danger' });
      }
      previous = tile;
    }
  }

  function evaluateOutcome(events) {
    const vask = findUnit('vask');
    if (outcome || (vask && vask.hp > 0)) return;
    const fallen = ['lirien', 'sylvara'].find((id) => !living(findUnit(id)));
    outcome = fallen ? 'defeat' : 'victory';
    const mercurial = findUnit('mercurial');
    mercurial.escaped = true;
    mercurial.side = 'enemy';
    message = fallen ? `${findUnit(fallen).name} fell before Vask was defeated.` : 'Vask defeated. Mercurial escapes into the city.';
    events.push({ kind: 'status', actorId: 'mercurial', text: 'Mercurial escaped' });
    events.push({ kind: 'outcome', outcome });
  }

  function evaluateCriticalLoss(events) {
    if (outcome) return;
    const fallen = ['lirien', 'sylvara'].find((id) => !living(findUnit(id)));
    if (!fallen) return;
    outcome = 'defeat';
    message = `${findUnit(fallen).name} fell. The encounter is lost.`;
    events.push({ kind: 'outcome', outcome });
  }

  function damage(events, actorId, target, amount, actionId, hitAt = null) {
    if (!living(target)) return;
    const from = actorId ? copyPos(findUnit(actorId)) : copyPos(target);
    const actual = target.id === 'mercurial' ? 0 : Math.min(amount, target.hp);
    if (actual > 0) {
      target.hp -= actual;
      const impact = hitAt ? copyPos(hitAt) : copyPos(target);
      events.push({ kind: 'damage', actorId, targetId: target.id, amount: actual, from, to: impact, ...(actionId === 'reaction' ? { at: impact } : {}), actionId });
      if (target.hp <= 0) events.push({ kind: 'defeat', actorId, targetId: target.id });
    } else if (target.id === 'mercurial') {
      events.push({ kind: 'status', actorId, targetId: target.id, text: 'Mercurial slips the killing blow', actionId });
    }
  }

  function condition(events, actorId, target, name, duration = 1) {
    target[name] = true;
    events.push({ kind: 'condition', actorId, targetId: target.id, condition: name, duration });
  }

  function moveUnit(events, actorId, unit, to, actionId, forced = false, path = null) {
    const from = copyPos(unit);
    unit.x = to.x; unit.z = to.z;
    events.push({ kind: 'move', actorId, targetId: forced ? unit.id : undefined, from, to: copyPos(to), ...(path ? { path: path.map(copyPos) } : {}), ...(forced ? { forced: true } : {}), ...(actionId ? { actionId } : {}) });
  }

  function reactions(events, actor, route, actionId) {
    let previous = copyPos(actor);
    for (const tile of route) {
      for (const enemy of units) {
        if (!living(enemy) || enemy.side === 'party' || enemy.reacted) continue;
        const range = enemy.id === 'mercurial' ? 1 : 3;
        if (distance(enemy, previous) <= range || distance(enemy, tile) > range) continue;
        enemy.reacted = true;
        const ward = rayBlockedByWard(enemy, tile, wards);
        if (ward) {
          ward.active = false;
          events.push({ kind: 'ward-intercept', actorId: enemy.id, targetId: actor.id, wardId: ward.id, at: copyPos(tile), actionId });
        } else {
          damage(events, enemy.id, actor, enemy.id === 'vask' ? 2 : 1, 'reaction', tile);
          if (living(actor)) condition(events, enemy.id, actor, 'offBalance', 1);
        }
        if (!living(actor)) break;
      }
      previous = tile;
      if (!living(actor)) break;
    }
  }

  function perform(actorId, actionId, target = {}) {
    const check = preview(actorId, actionId, target);
    const events = [];
    if (!check.ok) return { events, snapshot: snapshot(), preview: check };
    const actor = findUnit(actorId);
    const action = getAction(actor, actionId);
    if (action.slot === 'move') {
      actor.moved = true;
      if (actionId === 'move') {
        const route = check.path.slice(1);
        reactions(events, actor, route, actionId);
        if (living(actor)) moveUnit(events, actorId, actor, target, actionId, false, check.path);
      } else moveUnit(events, actorId, actor, target, actionId, false, check.path);
      message = `${actor.name} ${actionId === 'shadowstep' ? 'shadowsteps' : 'moves'}.`;
    } else if (action.slot === 'main' || action.slot === 'quick') {
      actor[action.slot] = false;
      if (actionId === 'angled-ward') {
        const panels = panelSegments(actor, check.direction);
        wards = wards.filter((ward) => ward.ownerId !== actorId);
        wards.push({ id: 'nilia-ward', ownerId: actorId, x: actor.x, z: actor.z, direction: check.direction, panels, hp: 1, active: true });
        events.push({ kind: 'ward', actorId, wardId: 'nilia-ward', at: copyPos(actor), direction: check.direction, panels });
        message = 'Nilia sets her angled ward.';
      } else if (actionId === 'longsword' || actionId === 'dagger') {
        const foe = targetUnit(target);
        damage(events, actorId, foe, actionId === 'longsword' ? 3 : 2, actionId);
        if (actionId === 'longsword' && living(foe)) condition(events, actorId, foe, 'stunned', 1);
        evaluateOutcome(events); message = `${actor.name} strikes with ${action.name}.`;
      } else if (actionId === 'poleaxe-hook') {
        const foe = targetUnit(target); damage(events, actorId, foe, 1, actionId);
        if (living(foe)) {
          const dir = cardinal({ x: foe.x - actor.x, z: foe.z - actor.z });
          const to = { x: foe.x + dir.x, z: foe.z + dir.z };
          if (getTile(to) && !unitAt(units, to, foe.id)) moveUnit(events, actorId, foe, to, actionId, true);
          condition(events, actorId, foe, 'offBalance', 1);
        }
        evaluateOutcome(events); message = 'Nilia’s poleaxe hook redirects the foe.';
      } else if (actionId === 'prepared-dart' || actionId === 'rope-dart') {
        const foe = targetUnit(target); damage(events, actorId, foe, actionId === 'prepared-dart' ? 3 : 2, actionId);
        evaluateOutcome(events); message = `${actor.name} sends the ${action.name.toLowerCase()}.`;
      } else if (actionId === 'blindness') {
        const foe = targetUnit(target); condition(events, actorId, foe, 'blinded', 1);
        events.push({ kind: 'status', actorId, targetId: foe.id, text: 'Aim spoiled', actionId }); message = 'Silas blinds the foe for an exchange.';
      } else if (actionId === 'reciprocal-pull') {
        const foe = targetUnit(target);
        if (target.direction === 'self') {
          const route = check.path.slice(1);
          reactions(events, actor, route, actionId);
          if (living(actor)) {
            const from = copyPos(actor); moveUnit(events, actorId, actor, check.landing, actionId, false, [from, ...route]);
            damage(events, actorId, foe, 1, actionId);
            if (living(foe)) condition(events, actorId, foe, 'offBalance', 1);
            events.push({ kind: 'condition', actorId, targetId: actor.id, condition: 'airborne', duration: 1 });
          }
        } else {
          moveUnit(events, actorId, foe, check.landing, actionId, true);
          damage(events, actorId, foe, 1, actionId);
        }
        evaluateOutcome(events); message = 'The reciprocal pull shifts footing and momentum.';
      } else if (actionId === 'gravity-tilt' || actionId === 'hammer-sweep') {
        const affectedIds = [...new Set(check.affected.map((tile) => unitAt(units, tile)?.id).filter(Boolean))];
        for (const affectedId of affectedIds) {
          const affected = findUnit(affectedId);
          if (!living(affected) || (actionId === 'hammer-sweep' && affected.side !== 'enemy')) continue;
          if (actionId === 'gravity-tilt') {
            damage(events, actorId, affected, 1, actionId);
            if (living(affected)) {
              const to = { x: affected.x + check.direction.x, z: affected.z + check.direction.z };
              if (getTile(to) && !unitAt(units, to, affected.id)) moveUnit(events, actorId, affected, to, actionId, true);
              condition(events, actorId, affected, 'offBalance', 1);
            }
          } else {
            damage(events, actorId, affected, 2, actionId);
            if (living(affected)) condition(events, actorId, affected, 'offBalance', 1);
          }
        }
        evaluateOutcome(events); message = actionId === 'gravity-tilt' ? 'Silas tilts gravity across the strip.' : 'Lirien sweeps the meteor hammer through its arc.';
      }
    }
    if (units.filter((unit) => unit.side === 'party' && living(unit)).length === 0 && !outcome) {
      outcome = 'defeat'; message = 'The party has fallen.'; events.push({ kind: 'outcome', outcome });
    }
    evaluateCriticalLoss(events);
    return { events, snapshot: snapshot(), preview: check };
  }

  function enemyTurn(events, enemy) {
    if (!living(enemy) || enemy.escaped) return;
    if (enemy.stunned) { enemy.stunned = false; events.push({ kind: 'status', actorId: enemy.id, text: 'Staggered and loses the exchange' }); return; }
    if (enemy.offBalance) { enemy.offBalance = false; events.push({ kind: 'status', actorId: enemy.id, text: 'Off balance and loses the exchange' }); return; }
    if (enemy.id === 'mercurial') {
      const sylvara = findUnit('sylvara');
      if (living(sylvara) && distance(enemy, sylvara) <= 1) damage(events, enemy.id, sylvara, 1, 'duel');
      else if (living(sylvara)) {
        const path = pathToAdjacent(enemy, sylvara, enemy.move);
        if (path?.length) moveUnit(events, enemy.id, enemy, path[path.length - 1], 'duel-advance', false, [copyPos(enemy), ...path]);
      }
      enemy.acted = true; return;
    }
    if (enemy.id === 'vask' && round < 3) {
      const lirien = findUnit('lirien');
      lirien.mindSeized = true;
      events.push({ kind: 'status', actorId: enemy.id, targetId: lirien.id, text: 'Vask holds Lirien’s mind' });
    }
    const targets = units.filter((unit) => living(unit) && unit.side === 'party');
    if (!targets.length) return;
    const target = targets.sort((a, b) => distance(enemy, a) - distance(enemy, b) || a.id.localeCompare(b.id))[0];
    const maxRange = enemy.id === 'vask' ? 4 : 3;
    if (distance(enemy, target) <= maxRange) {
      if (!enemy.blinded) damage(events, enemy.id, target, enemy.id === 'vask' ? 2 : 1, 'enemy-attack');
      else events.push({ kind: 'status', actorId: enemy.id, targetId: target.id, text: 'Blindness spoils the attack', actionId: 'enemy-attack' });
    } else {
      const path = pathToAdjacent(enemy, target, enemy.move);
      if (path?.length) moveUnit(events, enemy.id, enemy, path[path.length - 1], 'enemy-advance', false, [copyPos(enemy), ...path]);
    }
    enemy.acted = true;
  }

  function pathToAdjacent(actor, target, maxSteps) {
    const occupied = occupancy(actor.id);
    const goals = DIRECTIONS.map((direction) => ({ x: target.x + direction.x, z: target.z + direction.z }))
      .filter((pos) => getTile(pos) && !occupied.has(coordKey(pos)));
    const routes = goals.map((goal) => shortestPath(actor, goal, occupied, maxSteps)).filter((path) => path && path.length > 0);
    routes.sort((a, b) => a.length - b.length || a[a.length - 1].z - b[b.length - 1].z || a[a.length - 1].x - b[b.length - 1].x);
    return routes[0] || null;
  }

  function endPhase() {
    const events = [];
    if (outcome) return { events, snapshot: snapshot() };
    if (phase === 'party') {
      phase = 'enemy'; message = 'The enemy phase begins.';
      for (const enemy of units) {
        if (enemy.side === 'enemy') enemyTurn(events, enemy);
        evaluateCriticalLoss(events);
        if (outcome) break;
      }
      if (!units.some((unit) => unit.side === 'party' && living(unit))) {
        outcome = 'defeat'; message = 'The party has fallen.'; events.push({ kind: 'outcome', outcome });
      } else if (!outcome) {
        round += 1; phase = 'party';
        for (const unit of units) {
          unit.moved = false; unit.acted = false; unit.reacted = false; unit.stunned = false;
          unit.main = living(unit) && unit.side === 'party';
          unit.quick = living(unit) && unit.side === 'party';
          unit.move = living(unit) && unit.side === 'party' ? 4 : 3;
          unit.offBalance = false; unit.blinded = false;
        }
        if (round === 3) {
          const lirien = findUnit('lirien');
          lirien.side = 'party'; lirien.mindSeized = false;
          lirien.main = true; lirien.quick = true; lirien.move = 4; lirien.moved = false;
          events.push({ kind: 'status', actorId: 'lirien', text: 'Lirien breaks free', position: copyPos(lirien), hp: lirien.hp });
          events.push({ kind: 'condition', actorId: 'vask', targetId: 'lirien', condition: 'mindSeized', active: false });
          message = 'Lirien breaks free. She keeps her position and wounds.';
        } else message = `Round ${round} · Party phase`;
      }
    } else {
      phase = 'party'; message = `Round ${round} · Party phase`;
    }
    return { events, snapshot: snapshot() };
  }

  return {
    snapshot,
    restart() {
      units = START_UNITS.map((unit) => ({ ...unit, moved: false, stunned: false, blinded: false, offBalance: false, reacted: false, acted: false }));
      round = 1; phase = 'party'; outcome = null; wards = [];
      message = 'Lirien is held in Vask’s grasp. Sylvara keeps Mercurial occupied above.';
      return snapshot();
    },
    actions(actorId) {
      const actor = findUnit(actorId);
      return actor ? (ACTIONS[actor.id] || []).filter((action) => available(actor, action)).map((action) => ({
        ...action,
        targeting: ['gravity-tilt', 'hammer-sweep', 'angled-ward'].includes(action.id) ? 'direction' : ['move', 'shadowstep'].includes(action.id) ? 'tile' : 'unit',
      })) : [];
    },
    preview,
    perform,
    endPhase,
  };
}
