// Resolve opportunities created by the current action, then by each response.
// The caller supplies only the initiating actor's events, not the phase log.
export function openings({ events, units, actor, damage, condition, shove, distance, copyPos, interrupted, living, choice = 'auto', canReach }) {
  const offered = [];
  const offeredIds = new Set();
  const queue = [];
  const find = id => units.find(unit => unit.id === id);
  const same = (a, b) => a && b && a.x === b.x && a.z === b.z;
  const reach = (a, b) => distance(a, b) === 1 && (!canReach || canReach(a, b));

  function enqueue(source, fresh) {
    if (!source) return;
    const targets = new Set();
    for (const event of fresh) {
      if (event.actorId !== source.id || !event.targetId || event.active === false) continue;
      const displaced = (event.kind === 'move' && event.forced && !same(event.from, event.to)) ||
        (event.kind === 'exchange' && !same(event.from, event.to));
      const staggered = event.kind === 'condition' && event.newly !== false && ['offBalance', 'stunned'].includes(event.condition);
      if (displaced || staggered) targets.add(event.targetId);
    }
    // Break events name the defender. Require an actual hit by this source so
    // a counter, expired cast or unrelated break cannot create an offer.
    for (const event of fresh) {
      if (event.kind !== 'break' || !event.actorId) continue;
      const brokenBySource = fresh.some(hit => hit.actorId === source.id && hit.targetId === event.actorId &&
        (hit.kind === 'damage' || hit.kind === 'condition' || hit.kind === 'move' || hit.kind === 'exchange'));
      if (brokenBySource) targets.add(event.actorId);
    }
    for (const id of targets) {
      const target = find(id);
      if (target && target.id !== source.id && target.side !== source.side && !target.mindSeized) {
        queue.push({ source, target });
      }
    }
  }

  function available(unit, source, target) {
    return unit.id !== source.id && unit.side === source.side && living(unit) && !unit.reacted &&
      !unit.reserveReaction && !unit.recovering && !unit.retreat && !interrupted(unit) && reach(unit, target);
  }

  function protectedTarget(target) {
    if (target.mindSeized || target.unkillable || target.id==='nilia') return true;
    if (target.riposte && !target.reacted && !interrupted(target)) return true;
    return units.some(unit => unit.side === target.side && unit.keeper && living(unit) && !interrupted(unit) &&
      !unit.recovering && distance(unit, target) <= 3);
  }

  function respond(unit, target) {
    unit.reacted = true;
    events.push({ kind: 'status', actorId: unit.id, targetId: target.id, actionId: 'opening-reaction',
      text: unit.name + ' exploits the opening.' });
    if (unit.id === 'silas') {
      const start = events.length;
      const direction = { x: Math.sign(target.x - unit.x), z: Math.sign(target.z - unit.z) };
      shove(events, unit, target, direction, 'aetherbite', 1);
      const pinned = events.slice(start).some(event => event.kind === 'impact' && event.actorId === unit.id &&
        same(event.at, target) && !/ward/i.test(event.text || ''));
      if (living(unit) && living(target) && pinned && reach(unit, target) && !protectedTarget(target)) {
        events.push({ kind: 'status', actorId: unit.id, targetId: target.id, actionId: 'opening-finish',
          text: unit.name + ' follows through on the pinned foe.' });
        // This finishing attempt is part of the strike; its events do not
        // create further offers.
        damage(events, unit.id, target, target.hp, 'longsword');
      }
    } else {
      const attack = unit.id === 'nilia' ? 'thrust' : unit.id === 'sylvara' || unit.id === 'mercurial' ? 'dagger' :
        unit.id === 'lirien' ? 'hammer-sweep' : 'reaction';
      const amount = unit.id === 'lirien' ? 2 : unit.id === 'mercurial' ? 2 : unit.id.startsWith('mook') ? 1 : 3;
      damage(events, unit.id, target, amount, attack);
      if (unit.id === 'lirien' && living(target)) condition(events, unit.id, target, 'offBalance');
    }
  }

  const first = typeof actor === 'string' ? find(actor) : actor;
  enqueue(first, events.slice());
  // Every response spends a reaction before producing events, so the number
  // of responses is bounded by the number of combatants.
  for (let index = 0; index < queue.length; index += 1) {
    const { source, target } = queue[index];
    while (living(target)) {
      const candidates = units.filter(unit => available(unit, source, target));
      const unit=candidates[0];
      if(unit&&!offeredIds.has(unit.id)){offeredIds.add(unit.id);offered.push(unit.id);}
      if (!candidates.length || (choice === 'pass' && source.side === 'party')) break;
      const responder = candidates[0];
      const start = events.length;
      respond(responder, target);
      // Exclude the finishing strike from the secondary opening window.
      const fresh = events.slice(start);
      const finish = fresh.findIndex(event => event.actionId === 'opening-finish');
      enqueue(responder, finish < 0 ? fresh : fresh.slice(0, finish));
    }
  }
  return offered;
}
