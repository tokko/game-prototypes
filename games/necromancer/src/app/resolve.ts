import { MUSTER_DECAY_GRACE_TICKS, type Actor, type ActorEffect, type ActorId, type Defense, type EffectCue, type Impact, type Movement, type Point, type Pose, type Resolution, type Status, type Terrain } from '../contracts';

const ZOMBIE_VITALITY = 64;
const ZOMBIE_RADIUS = 0.36;

export function withStatus(actor: Actor, status: Status): Actor {
  const statuses = actor.statuses.filter((existing) => existing.kind !== status.kind || existing.sourceId !== status.sourceId);
  const previous = actor.statuses.find((existing) => existing.kind === status.kind && existing.sourceId === status.sourceId);
  if (!previous || previous.expiresAt <= status.expiresAt) return { ...actor, statuses: [...statuses, status] };
  return actor;
}

function blocks(impact: Impact, defense: Defense, target: Actor): boolean {
  if (defense.targetId !== target.id || (defense.impacts && !defense.impacts.includes(impact.impactKind))) return false;
  if (defense.direction && impact.direction !== defense.direction) return false;
  if (defense.arc === undefined) return true;
  const dx = impact.origin.x - target.pose.x;
  const dz = impact.origin.z - target.pose.z;
  if (dx * dx + dz * dz < 0.0001) return true;
  const yaw = defense.yaw ?? target.pose.yaw;
  return dx * Math.sin(yaw) + dz * Math.cos(yaw) >= Math.cos(defense.arc) * Math.hypot(dx, dz);
}

const defensePriority = ['funeral-glass', 'parry', 'dodge', 'guard'] as const;

function zombieSpawn(corpse: Actor, actors: ReadonlyMap<ActorId, Actor>, terrain: Terrain): Pose | undefined {
  const { x, z, yaw } = corpse.pose;
  const offsets = [
    [0, 0], [0.85, 0], [0, 0.85], [-0.85, 0], [0, -0.85],
    [0.85, 0.85], [-0.85, 0.85], [-0.85, -0.85], [0.85, -0.85],
  ];
  for (const [dx, dz] of offsets) {
    const atX = x + dx;
    const atZ = z + dz;
    if (!terrain.walkable(atX, atZ, ZOMBIE_RADIUS)) continue;
    const blocked = [...actors.values()].some((actor) => actor.life !== 'dead'
      && Math.hypot(actor.pose.x - atX, actor.pose.z - atZ) < actor.radius + ZOMBIE_RADIUS);
    if (!blocked) return { x: atX, y: terrain.heightAt(atX, atZ), z: atZ, yaw };
  }
}

export function resolveEffects(
  actors: Map<ActorId, Actor>, effects: readonly ActorEffect[], defenses: readonly Defense[], tick: number, terrain: Terrain,
): { resolution: Resolution; cues: EffectCue[]; displacements: Movement[] } {
  const impacts: Resolution['impacts'][number][] = [];
  const casualties: ActorId[] = [];
  const cues: EffectCue[] = [];
  const displacements: Movement[] = [];
  const oldCorpses = new Set([...actors.values()].filter((actor) => actor.life === 'dead' && !actor.corpseState && actor.role !== 'zombie').map((actor) => actor.id));
  const seenImpacts = new Map<string, Set<ActorId>>();
  const availableDefenses = [...defenses]
    .sort((a, b) => defensePriority.indexOf(a.kind) - defensePriority.indexOf(b.kind))
    .map((defense) => ({ defense, uses: defense.uses ?? (defense.singleUse === false ? Infinity : 1) }));

  function changeVitality(actor: Actor, amount: number, sourceId: ActorId, origin: Point = actor.pose): number {
    if (actor.life === 'dead') return 0;
    const vitality = Math.max(0, Math.min(actor.maxVitality, actor.vitality + amount));
    if (vitality > 0) {
      actors.set(actor.id, { ...actor, vitality });
    } else {
      actors.set(actor.id, { ...actor, vitality, life: 'dead', statuses: [], corpseState: actor.raised ? 'spent' : actor.corpseState });
      if (actor.life === 'alive') {
        if (!actor.raised) casualties.push(actor.id);
        cues.push({ kind: 'death', tick, origin, target: actor.pose, sourceId, targetId: actor.id });
        if (actor.role === 'wizard') {
          const expiresAt = tick + MUSTER_DECAY_GRACE_TICKS;
          for (const other of actors.values()) {
            if (other.life === 'alive' && other.raised?.casterId === actor.id && other.raised.expiresAt > expiresAt) {
              actors.set(other.id, { ...other, raised: { ...other.raised, expiresAt } });
            }
          }
        }
      }
    }
    return vitality - actor.vitality;
  }

  for (const effect of effects) {
    const target = actors.get(effect.targetId);
    if (!target) continue;
    if (effect.kind === 'reanimate' || effect.kind === 'raise-zombie') {
      if (!oldCorpses.has(target.id) || target.life !== 'dead' || target.corpseState || effect.expiresAt <= tick) continue;
      if (effect.kind === 'reanimate') {
        const status = { kind: 'reanimated', sourceId: effect.sourceId, expiresAt: effect.expiresAt } as const;
        actors.set(target.id, withStatus({ ...target, life: 'reanimated', vitality: target.maxVitality * 0.3, corpseState: 'spent' }, status));
      } else {
        const caster = actors.get(effect.sourceId);
        const id = `zombie:${target.id}`;
        if (caster?.life !== 'alive' || caster.role !== 'wizard' || actors.has(id)) continue;
        const pose = zombieSpawn(target, actors, terrain);
        if (!pose) continue;
        const raised = { corpseId: target.id, casterId: caster.id, anchorId: effect.anchorId, anchor: effect.anchor, radius: effect.radius, expiresAt: effect.expiresAt };
        actors.set(target.id, { ...target, corpseState: 'consumed' });
        actors.set(id, { id, role: 'zombie', life: 'alive', team: caster.team, pose, radius: ZOMBIE_RADIUS, vitality: ZOMBIE_VITALITY, maxVitality: ZOMBIE_VITALITY, statuses: [], raised });
        cues.push({ kind: 'grave-muster-raise', tick, sourceId: caster.id, targetId: id, origin: target.pose, target: pose, spell: 'grave-muster' });
      }
      continue;
    }
    if (effect.kind === 'expire-zombie') {
      if (target.life === 'alive' && target.raised?.casterId === effect.sourceId && effect.expiresAt < target.raised.expiresAt) {
        actors.set(target.id, { ...target, raised: { ...target.raised, expiresAt: effect.expiresAt } });
      }
      continue;
    }
    if (effect.kind === 'impact') {
      const seenTargets = seenImpacts.get(effect.id) ?? new Set<ActorId>();
      if (seenTargets.has(target.id)) continue;
      seenTargets.add(target.id);
      seenImpacts.set(effect.id, seenTargets);
      if (target.life === 'dead') {
        impacts.push({ impact: effect, damage: 0, killed: false });
        continue;
      }

      const defenseSlot = availableDefenses.find((slot) => slot.uses > 0 && blocks(effect, slot.defense, target));
      const defense = defenseSlot?.defense;
      if (defenseSlot) defenseSlot.uses--;
      const damageStopped = defense ? Math.max(0, Math.min(1, defense.strength ?? 1)) : 0;
      if (defense?.kind === 'funeral-glass' || defense?.kind === 'parry' || effect.impactKind === 'melee' || effect.impactKind === 'cavalry') {
        const kind = defense?.kind === 'funeral-glass' ? 'ward-shatter' : defense?.kind === 'parry' ? 'parry' : 'melee-hit';
        if (damageStopped < 1 || kind !== 'melee-hit') cues.push({ kind, tick, origin: effect.origin, target: effect.contact, contact: effect.contact, sourceId: effect.sourceId, targetId: target.id });
      }
      const damage = -changeVitality(target, -Math.max(0, effect.damage) * (1 - damageStopped), effect.sourceId, effect.origin);
      let current = actors.get(target.id)!;
      impacts.push({ impact: effect, defense, damage, killed: current.life === 'dead' });
      if (damageStopped < 1 && current.life !== 'dead') {
        if (effect.staggerTicks) current = withStatus(current, { kind: 'staggered', sourceId: effect.sourceId, expiresAt: tick + effect.staggerTicks });
        for (const status of effect.statuses ?? []) current = withStatus(current, status);
        actors.set(current.id, current);
      }
      const source = actors.get(effect.sourceId);
      if (source && source.life !== 'dead') {
        if (defense?.counterStaggerTicks) {
          actors.set(source.id, withStatus(source, { kind: 'staggered', sourceId: target.id, expiresAt: tick + defense.counterStaggerTicks }));
        }
        if (effect.healSourceFraction && damage > 0) changeVitality(actors.get(source.id)!, damage * effect.healSourceFraction, source.id);
      }
    } else if (target.life !== 'dead') {
      switch (effect.kind) {
        case 'status':
          if (effect.status.expiresAt > tick) actors.set(target.id, withStatus(target, effect.status));
          break;
        case 'vitality':
          changeVitality(target, effect.amount, effect.sourceId);
          break;
        case 'displace':
          displacements.push({ actorId: target.id, dx: effect.dx, dz: effect.dz });
          break;
      }
    }
  }

  return { resolution: { impacts, casualties }, cues, displacements };
}
