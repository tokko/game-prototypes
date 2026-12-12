import {
  COMMAND_RANGE,
  type Actor,
  type ActorAction,
  type BattleDomain,
  type BattlePresentation,
  type CommandOpportunity,
  type Company,
  type Defense,
  type Effect,
  type EffectCue,
  type Impact,
  type Point,
  type Scenario,
  type SoldierMeleeIntent,
  type StandingOrder,
  type UnitIntent,
  type UnitOrder,
  type WorldView,
} from '../contracts';

const STEP_METRES = 3.048;
const ARTILLERY_DAMAGE = 32;
const INFANTRY_ORDERS: UnitOrder[] = ['tighten', 'spread', 'line', 'column', 'volley', 'fire-at-will', 'hold', 'advance', 'retreat', 'charge'];
const ARTILLERY_ORDERS: UnitOrder[] = ['hold', 'bombard', 'salvo'];
const CAVALRY_ORDERS: UnitOrder[] = ['tighten', 'spread', 'line', 'column', 'hold', 'follow', 'advance', 'retreat', 'charge', 'rally', 'wheel'];

interface UnitState {
  formation: Company['formation'];
  spacing: Company['spacing'];
  order: StandingOrder;
  cohesion: number;
  casualties: number;
  broken: boolean;
  recovering: boolean;
  cooldown: number;
  volley: boolean;
  target?: Point;
  chargeTicks: number;
  recoveryTicks: number;
  anchor: Point;
  yaw: number;
  offsets: Map<string, { across: number; forward: number }>;
}

const distanceSq = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
const distance = (a: Point, b: Point) => Math.sqrt(distanceSq(a, b));
const alive = (actor: Actor) => actor.life === 'alive' && actor.vitality > 0;
const combatReady = (world: WorldView, actor: Actor) => alive(actor) && (!actor.raised || actor.raised.expiresAt > world.tick);
const stable = (a: string, b: string) => a.localeCompare(b);
const point = (x: number, y: number, z: number): Point => ({ x, y, z });

function phaseOffset(id: string, cycle: number): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  return (hash >>> 0) % cycle;
}

function orderList(company: Company): readonly UnitOrder[] {
  return company.kind === 'artillery' ? ARTILLERY_ORDERS : company.kind === 'cavalry' ? CAVALRY_ORDERS : INFANTRY_ORDERS;
}

function nearestEnemy(world: WorldView, actor: Actor, maxRange = 52): Actor | undefined {
  return world.actors.filter(other => combatReady(world, other) && other.team !== actor.team && distanceSq(actor.pose, other.pose) <= maxRange * maxRange)
    .sort((a, b) => distanceSq(actor.pose, a.pose) - distanceSq(actor.pose, b.pose) || stable(a.id, b.id))[0];
}

function closeThreat(world: WorldView, actor: Actor): Actor | undefined {
  const reach = actor.role === 'cavalry' ? 2.05 : 1.52;
  return world.actors.filter(other => combatReady(world, other) && other.team !== actor.team
    && Math.hypot(other.pose.x - actor.pose.x, other.pose.z - actor.pose.z) <= reach + other.radius
    && world.terrain.lineOfSight(point(actor.pose.x, actor.pose.y + 1.05, actor.pose.z), point(other.pose.x, other.pose.y + Math.min(1.05, other.radius + 0.48), other.pose.z)))
    .sort((a, b) => distanceSq(actor.pose, a.pose) - distanceSq(actor.pose, b.pose) || stable(a.id, b.id))[0];
}

function preferredTarget(world: WorldView, source: Actor, ownCompany: Company, memberIndex: number, maxRange: number): Actor | undefined {
  const formations = world.companies.filter(company => company.team !== ownCompany.team && company.kind === 'infantry')
    .map(company => ({ company, members: company.memberIds.map(id => world.actors.find(actor => actor.id === id)).filter((actor): actor is Actor => Boolean(actor && combatReady(world, actor))) }))
    .filter(entry => entry.members.length)
    .sort((a, b) => {
      const meanRange = (actors: Actor[]) => actors.reduce((sum, actor) => sum + distanceSq(source.pose, actor.pose), 0) / actors.length;
      return meanRange(a.members) - meanRange(b.members) || stable(a.company.id, b.company.id);
    });
  const zombies = world.actors.filter(actor => actor.role === 'zombie' && actor.raised && actor.team !== ownCompany.team && combatReady(world, actor));
  const roster = [...(formations[0]?.members ?? []), ...zombies].sort((a, b) => stable(a.id, b.id));
  // Rotate target assignments so independent zombies are not starved by a full enemy line.
  const preferred = roster.length ? roster[(memberIndex + Math.floor(world.tick / 90)) % roster.length] : undefined;
  const sourceEye = point(source.pose.x, source.pose.y + 1.35, source.pose.z);
  const canAcquire = (target: Actor) => !world.terrain.fogBlocksSight(sourceEye, point(target.pose.x, target.pose.y + 1.15, target.pose.z));
  if (preferred && distanceSq(source.pose, preferred.pose) <= maxRange * maxRange && canAcquire(preferred)) return preferred;
  return world.actors.filter(actor => combatReady(world, actor) && actor.team !== source.team && distanceSq(source.pose, actor.pose) <= maxRange * maxRange && canAcquire(actor))
    .sort((a, b) => distanceSq(source.pose, a.pose) - distanceSq(source.pose, b.pose) || stable(a.id, b.id))[0];
}

function toward(from: Point, to: Point, amount: number): { dx: number; dz: number; yaw: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return { dx: 0, dz: 0, yaw: 0 };
  return { dx: dx / length * amount, dz: dz / length * amount, yaw: Math.atan2(dx, dz) };
}

/** Owns company orders and morale while poses, vitality and death stay with the app. */
export function createBattle(scenario: Scenario): BattleDomain {
  const companies = new Map<Company['id'], UnitState>();
  for (const company of scenario.companies) companies.set(company.id, {
    formation: company.formation,
    spacing: company.spacing,
    order: company.order,
    cohesion: company.cohesion,
    casualties: 0,
    broken: company.broken,
    recovering: Boolean(company.recovering),
    // Opening deployment gives the player time to read the line before its first smoke volley.
    cooldown: company.kind === 'artillery' ? 105 + phaseOffset(company.id, 36) : company.kind === 'infantry' ? 48 + phaseOffset(company.id, 36) : 0,
    volley: false,
    chargeTicks: 0,
    recoveryTicks: 0,
    anchor: { ...company.anchor },
    yaw: company.anchor.yaw,
    offsets: new Map(company.memberIds.flatMap(id => {
      const actor = scenario.actors.find(candidate => candidate.id === id);
      if (!actor) return [];
      const dx = actor.pose.x - company.anchor.x, dz = actor.pose.z - company.anchor.z;
      return [[id, { across: Math.cos(company.anchor.yaw) * dx - Math.sin(company.anchor.yaw) * dz, forward: Math.sin(company.anchor.yaw) * dx + Math.cos(company.anchor.yaw) * dz }] as const];
    })),
  });

  const presentation = (world: WorldView, actions: ActorAction[], message?: string): BattlePresentation => ({
    companies: world.companies.map(base => {
      const state = companies.get(base.id);
      if (!state) return base;
      const members = base.memberIds.map(id => world.actors.find(actor => actor.id === id)).filter((actor): actor is Actor => Boolean(actor && alive(actor)));
      const freeMovement = state.order === 'charge' || state.order === 'follow' || state.recovering;
      let x = state.anchor.x, z = state.anchor.z, yaw = state.yaw;
      if (members.length) {
        x = 0; z = 0;
        for (const member of members) {
          const offset = freeMovement ? undefined : state.offsets.get(member.id);
          x += (member.pose.x - (offset ? Math.cos(state.yaw) * offset.across + Math.sin(state.yaw) * offset.forward : 0)) / members.length;
          z += (member.pose.z - (offset ? -Math.sin(state.yaw) * offset.across + Math.cos(state.yaw) * offset.forward : 0)) / members.length;
        }
        if (freeMovement) {
          const sin = members.reduce((sum, member) => sum + Math.sin(member.pose.yaw), 0);
          const cos = members.reduce((sum, member) => sum + Math.cos(member.pose.yaw), 0);
          if (Math.hypot(sin, cos) > 1e-6) yaw = Math.atan2(sin, cos);
        }
      }
      return { ...base, anchor: { x, y: world.terrain.heightAt(x, z), z, yaw }, formation: state.formation, spacing: state.spacing, order: state.order, cohesion: state.cohesion, broken: state.broken, recovering: state.recovering };
    }),
    actions,
    message,
  });

  const command = (world: WorldView): CommandOpportunity | undefined => {
    const candidates: { company: Company; recipient: Actor; range: number }[] = [];
    for (const company of world.companies) {
      if (company.team !== 'blue') continue;
      const members = company.memberIds.map(id => world.actors.find(actor => actor.id === id)).filter((actor): actor is Actor => Boolean(actor && alive(actor)));
      const recipient = members.map(actor => ({ actor, range: distance(world.player.pose, actor.pose) }))
        .filter(entry => entry.range <= COMMAND_RANGE)
        .sort((a, b) => a.range - b.range || stable(a.actor.id, b.actor.id))[0];
      if (recipient) candidates.push({ company, recipient: recipient.actor, range: recipient.range });
    }
    candidates.sort((a, b) => a.range - b.range || stable(a.company.id, b.company.id));
    const selected = candidates[0];
    return selected && { companyId: selected.company.id, recipientId: selected.recipient.id, distance: selected.range, orders: orderList(selected.company) };
  };

  const movement = (world: WorldView) => {
    const moves = [];
    for (const base of world.companies.slice().sort((a, b) => stable(a.id, b.id))) {
      const state = companies.get(base.id);
      if (!state || state.broken || state.recovering) continue;
      const members = base.memberIds.map(id => world.actors.find(actor => actor.id === id)).filter((actor): actor is Actor => Boolean(actor && alive(actor)));
      if (!members.length) continue;
      const charging = state.order === 'charge';
      let destination = state.anchor;
      if (state.order === 'follow') destination = world.player.pose;
      if (charging) {
        const center = members.reduce((sum, actor) => point(sum.x + actor.pose.x / members.length, 0, sum.z + actor.pose.z / members.length), point(0, 0, 0));
        const target = nearestEnemy(world, { ...members[0], pose: { ...center, yaw: 0 } }, 120);
        if (target) destination = target.pose;
      }
      const speed = charging && base.kind === 'cavalry' ? 5.8 : base.kind === 'cavalry' ? 4.2 : 1.45;
      for (const actor of members) {
        const offset = state.offsets.get(actor.id) ?? { across: 0, forward: 0 };
        let target = charging ? destination : point(destination.x + Math.cos(state.yaw) * offset.across + Math.sin(state.yaw) * offset.forward, destination.y, destination.z - Math.sin(state.yaw) * offset.across + Math.cos(state.yaw) * offset.forward);
        // When crossing the broken wall, steer through a walkable gap before resuming the target.
        if (charging && (actor.pose.z < 8 && target.z > 8 || actor.pose.z > 2 && target.z < 2)) {
          const gaps = [-33, 1.25, 36].filter(x => world.terrain.walkable(x, 3, actor.radius));
          const gap = gaps.sort((a, b) => Math.abs(a - actor.pose.x) + Math.abs(a - target.x) - Math.abs(b - actor.pose.x) - Math.abs(b - target.x))[0];
          if (gap !== undefined) target = point(gap, actor.pose.y, target.z > 8 ? 8 : 2);
        }
        const remaining = Math.hypot(target.x - actor.pose.x, target.z - actor.pose.z);
        if (remaining < 0.005) {
          const threat = closeThreat(world, actor);
          if (threat) moves.push({ actorId: actor.id, dx: 0, dz: 0, yaw: toward(actor.pose, threat.pose, 0).yaw });
          continue;
        }
        const step = toward(actor.pose, target, Math.min(speed * world.dt, remaining));
        const proposed = world.terrain.moveCircle(actor.pose, step.dx, step.dz, actor.radius);
        if (Math.hypot(proposed.x - actor.pose.x, proposed.z - actor.pose.z) > 0.001) moves.push({ actorId: actor.id, dx: proposed.x - actor.pose.x, dz: proposed.z - actor.pose.z, yaw: charging || state.order === 'follow' ? step.yaw : state.yaw });
      }
    }
    return moves;
  };

  const step: BattleDomain['step'] = (world, intents) => {
    const effects: Effect[] = [];
    const cues: EffectCue[] = [];
    const meleeIntents: SoldierMeleeIntent[] = [];
    const actions: ActorAction[] = [];
    let message: string | undefined;
    const opportunity = command(world);
    // App supplies only commands that were validated against committed poses; enforce the selected recipient too.
    for (const intent of intents) {
      const base = world.companies.find(company => company.id === intent.companyId);
      const state = companies.get(intent.companyId);
      if (!base || !state || base.team !== 'blue' || !opportunity || opportunity.companyId !== intent.companyId || !opportunity.orders.includes(intent.order)) continue;
      applyOrder(base, state, intent);
      message = `${base.name}: ${intent.order.replaceAll('-', ' ')}`;
      cues.push({ kind: 'order', tick: world.tick, origin: opportunity.recipientId ? world.actors.find(actor => actor.id === opportunity.recipientId)?.pose ?? base.anchor : base.anchor, sourceId: opportunity.recipientId });
    }

    for (const base of world.companies.slice().sort((a, b) => stable(a.id, b.id))) {
      const state = companies.get(base.id);
      if (!state) continue;
      const members = base.memberIds.map(id => world.actors.find(actor => actor.id === id)).filter((actor): actor is Actor => Boolean(actor && alive(actor)));
      if (!members.length) continue;
      const enemies = world.actors.filter(actor => combatReady(world, actor) && actor.team !== base.team).sort((a, b) => stable(a.id, b.id));
      const casualties = base.memberIds.length - members.length;
      const newCasualties = Math.max(0, casualties - state.casualties);
      state.casualties = casualties;
      const disruptedRatio = members.filter(actor => actor.statuses.some(status => status.kind === 'staggered' || status.kind === 'slowed' || status.kind === 'weakened')).length / members.length;
      state.cohesion = Math.max(0, state.cohesion - newCasualties / Math.max(1, base.memberIds.length) * 0.75 - disruptedRatio * 0.006);
      state.broken = state.cohesion < 0.22;
      if (state.broken) {
        state.order = 'rally';
        state.recovering = true;
      }
      if (base.kind === 'cavalry' && base.team === 'red' && state.order === 'hold' && !state.recovering && world.tick === 240) { state.order = 'charge'; state.chargeTicks = 360; }
      if (state.recovering) {
        for (const member of members) actions.push({ actorId: member.id, phase: 'recovery' });
        if (state.recoveryTicks > 0) state.recoveryTicks--;
        state.cohesion = Math.min(1, state.cohesion + (disruptedRatio < 0.1 ? 0.004 : 0.001));
        if (state.cohesion >= 0.34 && state.recoveryTicks === 0) { state.recovering = false; state.broken = false; state.order = 'hold'; state.anchor = { ...members[0].pose }; state.offsets = new Map(members.map(member => [member.id, { across: Math.cos(state.yaw) * (member.pose.x - state.anchor.x) - Math.sin(state.yaw) * (member.pose.z - state.anchor.z), forward: Math.sin(state.yaw) * (member.pose.x - state.anchor.x) + Math.cos(state.yaw) * (member.pose.z - state.anchor.z) }])); }
        continue;
      }
      if (state.cooldown > 0) state.cooldown--;
      if (state.chargeTicks > 0) state.chargeTicks--;

      if (base.kind === 'cavalry' && state.order === 'charge' && (state.chargeTicks === 0 || members.some(member => enemies.some(enemy => distance(member.pose, enemy.pose) < 1.7)))) {
        state.recovering = true; state.recoveryTicks = 90; state.order = 'rally';
        for (const member of members) actions.push({ actorId: member.id, phase: 'recovery' });
      }

      if (base.kind === 'artillery') {
        const gun = members[0];
        const muzzle = point(gun.pose.x, gun.pose.y + 1.5, gun.pose.z);
        if (base.team === 'red' && !state.target) {
          const opponent = enemies.filter(enemy => !world.terrain.fogBlocksSight(muzzle, point(enemy.pose.x, enemy.pose.y + 1.2, enemy.pose.z)))
            .sort((a, b) => distanceSq(gun.pose, a.pose) - distanceSq(gun.pose, b.pose) || stable(a.id, b.id))[0];
          if (opponent) { state.target = opponent.pose; state.order = 'bombard'; }
        }
        if (state.target && (state.order === 'bombard' || state.volley) && state.cooldown === 0) {
          const wallHit = world.terrain.earthWallHit(muzzle, state.target);
          const victim = wallHit ? undefined : enemies.filter(enemy => distanceSq(enemy.pose, state.target!) < 100
            && world.terrain.lineOfSight(muzzle, point(enemy.pose.x, enemy.pose.y + 1.2, enemy.pose.z)))
            .sort((a, b) => distanceSq(a.pose, state.target!) - distanceSq(b.pose, state.target!) || stable(a.id, b.id))[0];
          if (wallHit) effects.push({ kind: 'damage-earth-wall', targetId: wallHit.wall.id, sourceId: gun.id, damage: ARTILLERY_DAMAGE, contact: wallHit.point });
          if (victim) effects.push(makeShot(world, gun, victim, base.id, 'artillery', ARTILLERY_DAMAGE));
          cues.push({ kind: 'cannon', tick: world.tick, origin: gun.pose, target: wallHit?.point ?? victim?.pose ?? state.target, sourceId: gun.id, targetId: victim?.id });
          state.cooldown = 150;
          state.volley = false;
        }
        continue;
      }

      for (let soldierIndex = 0; soldierIndex < members.length; soldierIndex++) {
        const soldier = members[soldierIndex];
        const target = preferredTarget(world, soldier, base, soldierIndex, base.kind === 'cavalry' ? 6 : 42);
        const threat = closeThreat(world, soldier);
        if (threat) {
          const cadence = base.team === 'red' ? 45 : 50;
          meleeIntents.push({ actorId: soldier.id, targetId: threat.id, action: (world.tick + phaseOffset(soldier.id, cadence)) % cadence === 0 ? 'attack' : 'guard', direction: 'thrust' });
        }
        const moving = state.order === 'charge' || state.order === 'follow' || Math.hypot(soldier.pose.x - (state.anchor.x + Math.cos(state.yaw) * (state.offsets.get(soldier.id)?.across ?? 0) + Math.sin(state.yaw) * (state.offsets.get(soldier.id)?.forward ?? 0)), soldier.pose.z - (state.anchor.z - Math.sin(state.yaw) * (state.offsets.get(soldier.id)?.across ?? 0) + Math.cos(state.yaw) * (state.offsets.get(soldier.id)?.forward ?? 0))) > 0.12;
        const hostileFire = state.order === 'fire-at-will' || (base.team === 'red' && state.order === 'hold');
        actions.push({ actorId: soldier.id, phase: state.recovering ? 'recovery' : state.order === 'charge' ? 'charging' : moving ? 'moving' : base.kind === 'infantry' && (hostileFire || state.volley) && target ? (state.cooldown === 0 ? 'firing' : state.cooldown < 25 ? 'aiming' : 'reloading') : 'idle', targetId: target?.id });
        if (base.kind === 'infantry' && state.cooldown === 0 && target && (hostileFire || state.volley)) {
          const muzzle = point(soldier.pose.x, soldier.pose.y + 1.35, soldier.pose.z);
          const targetBody = point(target.pose.x, target.pose.y + 1.15, target.pose.z);
          if (world.terrain.lineOfSight(muzzle, targetBody)) {
            effects.push(makeShot(world, soldier, target, base.id, 'musket', 11));
            cues.push({ kind: 'musket', tick: world.tick, origin: muzzle, target: targetBody, sourceId: soldier.id, targetId: target.id });
          }
        }
      }
      if (base.kind === 'infantry' && (state.order === 'fire-at-will' || state.volley || (base.team === 'red' && state.order === 'hold')) && state.cooldown === 0) {
        state.cooldown = state.volley ? 72 : 105;
        state.volley = false;
      }

    }
    return { effects, defenses: [] as readonly Defense[], cues, presentation: presentation(world, actions, message), meleeIntents };
  };

  function applyOrder(base: Company, state: UnitState, intent: UnitIntent): void {
    switch (intent.order) {
      case 'tighten': case 'spread': case 'line': case 'column': {
        if (intent.order === 'tighten' || intent.order === 'spread') state.spacing = intent.order === 'tighten' ? 'tight' : 'spread';
        else state.formation = intent.order;
        const ids = base.memberIds;
        const files = state.formation === 'line' ? Math.ceil((ids.length - 1) / 2) : Math.min(3, ids.length);
        const spacing = base.kind === 'cavalry' ? (state.spacing === 'tight' ? 2.7 : 3.5) : (state.spacing === 'tight' ? 1.9 : 2.6);
        state.offsets = new Map(ids.map((id, i) => [id, { across: (i % files - (files - 1) / 2) * spacing, forward: -Math.floor(i / files) * spacing }]));
        break;
      }
      case 'volley': state.volley = true; state.cooldown = 0; break;
      case 'fire-at-will': state.order = 'fire-at-will'; state.volley = false; break;
      case 'hold': state.order = 'hold'; state.volley = false; break;
      case 'bombard': state.order = 'bombard'; state.volley = false; if (intent.aim) state.target = intent.aim; break;
      case 'salvo': state.order = 'hold'; state.volley = true; if (intent.aim) state.target = intent.aim; break;
      case 'charge': state.order = 'charge'; state.broken = false; state.recovering = false; state.chargeTicks = 360; break;
      case 'follow': state.order = 'follow'; break;
      case 'rally': state.order = 'rally'; state.recovering = true; state.recoveryTicks = 90; break;
      case 'wheel': state.yaw += Math.PI / 4; break;
      case 'advance':
      case 'retreat': {
        const sign = intent.order === 'advance' ? 1 : -1;
        const anchor = state.anchor;
        state.anchor = point(anchor.x + Math.sin(state.yaw) * STEP_METRES * sign, anchor.y, anchor.z + Math.cos(state.yaw) * STEP_METRES * sign);
        break;
      }
    }
  }

  function makeShot(world: WorldView, source: Actor, target: Actor, companyId: string, kind: Impact['impactKind'], damage: number): Impact {
    return {
      kind: 'impact', id: `${companyId}:${kind}:${world.tick}:${source.id}:${target.id}`, sourceId: source.id, targetId: target.id,
      impactKind: kind, damage, origin: source.pose, contact: target.pose, staggerTicks: kind === 'artillery' ? 36 : 10,
    };
  }

  return { command, movement, step };
}
