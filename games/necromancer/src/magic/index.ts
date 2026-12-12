import { MUSTER_DECAY_GRACE_TICKS } from '../contracts';
import type {
  Actor,
  Defense,
  DomainStep,
  Effect,
  EffectCue,
  Impact,
  MagicDomain,
  MagicPresentation,
  Movement,
  Point,
  RitualPresentation,
  Scenario,
  Spell,
  SpellIntent,
  SpiritPresentation,
  Status,
  Siphon,
  TerrainEffect,
  WorldView,
} from '../contracts';

const SOUL_RANGE = 24;
const SPIRIT_SPEED = 9;
const SPIRIT_REACH = 1.25;
const SOUL_LIFE_TICKS = 30 * 45;
const FIREBALL_WINDUP = 18;
const FIREBALL_SPEED = 17;
const FIREBALL_RANGE = 38;
const FIREBALL_BLAST_RADIUS = 4.5;
const FOG_RADIUS = 4.5;
const FOG_RANGE = 20;
const FOG_LIFETIME = 30 * 7;
const EARTH_WALL_HALF_SPAN = 3.2;
const EARTH_WALL_WIDTH = 0.8;
const EARTH_WALL_HEIGHT = 2.2;
const EARTH_WALL_RANGE = 18;
const EARTH_WALL_SOLID_DELAY = 8;
const EARTH_WALL_LIFETIME = 30 * 8;
const SUN_CHARGE_TICKS = 30 * 7;
const SUN_RANGE = 65;
const SUN_RADIUS = 7.5;
const SUN_INNER_RADIUS = 1.5;
const RITUAL_HEAVY_STAGGER_TICKS = 15;
const MUSTER_CHARGE_TICKS = 30 * 6;
const MUSTER_SUSTAIN_RANGE = 8;
const MUSTER_CORPSE_RADIUS = 22;
const MUSTER_ZOMBIE_RADIUS = 25;
const MUSTER_ZOMBIE_CAP = 6;
const MUSTER_PULSE_TICKS = 30 * 2;
const MUSTER_RETRY_TICKS = 30 * 5;
const ZOMBIE_SPEED = 2.7;
const ZOMBIE_REACH = 1.15;
const ZOMBIE_ATTACK_TICKS = 30;
const DEATH_CLOUD_CHARGE_TICKS = 30 * 6;
const DEATH_CLOUD_RANGE = 28;
const DEATH_CLOUD_RADIUS = 6;
const DEATH_CLOUD_SPEED = 2;
const DEATH_CLOUD_LIFETIME = 30 * 20;
const DEATH_CLOUD_DAMAGE_INTERVAL = 15;
const DEATH_CLOUD_DAMAGE = 3;

type Spirit = {
  id: string;
  spell: 'collector' | 'unfaithful-shadow' | 'pallbearers';
  position: Point;
  targetId?: string;
  siphon?: Siphon;
  actionUntil: number;
  nextPulse: number;
  expiresAt: number;
};

type Ritual = {
  id: string;
  spell: 'bell-beneath' | 'black-needle';
  origin: Point;
  target: Point;
  radius: number;
  impactAt: number;
  duration: number;
  targetId?: string;
  fired: boolean;
};

type Veil = { expiresAt: number; radius: number };
type Ward = { expiresAt: number; yaw: number };
type ReanimatedDuty = { readyAt: number; expiresAt: number; acted: boolean };
type FireballCast = { origin: Point; target: Point; direction: Point; startedAt: number; launchAt: number };
type Projectile = { id: string; origin: Point; position: Point; direction: Point; distance: number };
type SunStrike = { id: string; origin: Point; target: Point; startedAt: number; readyAt: number; phase: 'charging' | 'ready' | 'committed'; committedAt?: number };
type MusterPrep = { id: string; origin: Point; target: Point; startedAt: number; readyAt: number; phase: 'charging' | 'ready' };
type MusterAnchor = { id: string; origin: Point; center: Point; startedAt: number; expiresAt: number; phase: 'active' | 'fading'; nextPulse: number };
type DeathCloudPrep = { id: string; origin: Point; target: Point; direction: Point; startedAt: number; readyAt: number; phase: 'charging' | 'ready' };
type ActiveDeathCloud = { id: string; origin: Point; start: Point; center: Point; direction: Point; radius: number; startedAt: number; expiresAt: number; nextDamageAt: number };

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const flatDistance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const sightPoint = (point: Point): Point => ({ x: point.x, y: point.y + 1.1, z: point.z });

function normalizedDirection(direction: Point): Point {
  const length = Math.hypot(direction.x, direction.y, direction.z) || 1;
  return { x: direction.x / length, y: direction.y / length, z: direction.z / length };
}

function clampPointRange(from: Point, target: Point, maxRange: number): Point {
  const length = distance(from, target);
  if (length <= maxRange || length === 0) return { ...target };
  const factor = maxRange / length;
  return { x: from.x + (target.x - from.x) * factor, y: from.y + (target.y - from.y) * factor, z: from.z + (target.z - from.z) * factor };
}

function segmentActorHit(from: Point, to: Point, actor: Actor): number | undefined {
  const center = { x: actor.pose.x, y: actor.pose.y + 0.9, z: actor.pose.z };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const lengthSq = dx * dx + dy * dy + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((center.x - from.x) * dx + (center.y - from.y) * dy + (center.z - from.z) * dz) / lengthSq));
  const closest = { x: from.x + dx * t, y: from.y + dy * t, z: from.z + dz * t };
  return distance(closest, center) <= actor.radius + 0.3 ? t : undefined;
}

function pointAt(from: Point, to: Point, maxDistance: number): Point {
  const distanceTo = flatDistance(from, to);
  if (distanceTo <= maxDistance || distanceTo === 0) return { ...to };
  const fraction = maxDistance / distanceTo;
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction, z: from.z + (to.z - from.z) * fraction };
}

function forwardPoint(world: WorldView, range: number): Point {
  const { x, y, z, yaw } = world.player.pose;
  const pitch = world.player.pitch;
  const horizontal = Math.cos(pitch) * range;
  return { x: x + Math.sin(yaw) * horizontal, y: y + Math.sin(pitch) * range, z: z + Math.cos(yaw) * horizontal };
}

function clampGroundAim(world: WorldView, from: Point, aim: Point, maxRange: number): Point {
  let dx = aim.x - from.x;
  let dz = aim.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length > maxRange) {
    dx *= maxRange / length;
    dz *= maxRange / length;
  }
  const x = Math.max(world.terrain.bounds.minX + 1, Math.min(world.terrain.bounds.maxX - 1, from.x + dx));
  const z = Math.max(world.terrain.bounds.minZ + 1, Math.min(world.terrain.bounds.maxZ - 1, from.z + dz));
  return { x, y: world.terrain.heightAt(x, z) + 0.1, z };
}

function aliveEnemies(world: WorldView): Actor[] {
  return world.actors.filter((actor) => actor.team !== 'blue' && actor.life === 'alive');
}

function status(kind: Status['kind'], sourceId: string, expiresAt: number, strength?: number): Status {
  return { kind, sourceId, expiresAt, ...(strength === undefined ? {} : { strength }) };
}

function makePresentation(
  world: WorldView,
  spirits: readonly Spirit[],
  rituals: readonly Ritual[],
  fireballCast: FireballCast | undefined,
  projectiles: readonly Projectile[],
  sunStrike: SunStrike | undefined,
  musterPrep: MusterPrep | undefined,
  muster: MusterAnchor | undefined,
  deathCloudPrep: DeathCloudPrep | undefined,
  deathCloud: ActiveDeathCloud | undefined,
  veil: Veil | undefined,
  ward: Ward | undefined,
  cooldowns: Partial<Record<Spell, number>>,
  message?: string,
): MagicPresentation {
  const spiritViews: SpiritPresentation[] = spirits.map((spirit) => {
    const target = spirit.targetId ? world.actors.find((actor) => actor.id === spirit.targetId) : undefined;
    return {
      id: spirit.id,
      spell: spirit.spell,
      position: spirit.position,
      ...(spirit.targetId ? { targetId: spirit.targetId } : {}),
      ...(target ? { target: target.pose } : {}),
      ...(spirit.siphon ? { siphon: spirit.siphon } : {}),
      ...(spirit.targetId && world.tick < spirit.actionUntil ? { returnProgress: clamp01((spirit.actionUntil - world.tick) / 18) } : {}),
    };
  });
  const ritualViews: RitualPresentation[] = rituals.map((ritual) => ({
    spell: ritual.spell,
    origin: ritual.origin,
    target: ritual.target,
    radius: ritual.radius,
    progress: clamp01((world.tick - (ritual.impactAt - ritual.duration)) / ritual.duration),
    ...(ritual.targetId ? { targetId: ritual.targetId } : {}),
  }));
  if (sunStrike) ritualViews.push({
    id: sunStrike.id,
    spell: 'sun-strike',
    origin: sunStrike.origin,
    target: sunStrike.target,
    radius: SUN_RADIUS,
    innerRadius: SUN_INNER_RADIUS,
    range: distance(sunStrike.origin, sunStrike.target),
    progress: clamp01((world.tick - sunStrike.startedAt) / SUN_CHARGE_TICKS),
    phase: sunStrike.phase,
    startedAt: sunStrike.startedAt,
  });
  if (musterPrep) ritualViews.push({
    id: musterPrep.id,
    spell: 'grave-muster',
    origin: musterPrep.origin,
    target: musterPrep.target,
    radius: MUSTER_CORPSE_RADIUS,
    range: flatDistance(musterPrep.origin, musterPrep.target),
    progress: clamp01((world.tick - musterPrep.startedAt) / MUSTER_CHARGE_TICKS),
    phase: musterPrep.phase,
    startedAt: musterPrep.startedAt,
  });
  if (deathCloudPrep) ritualViews.push({
    id: deathCloudPrep.id,
    spell: 'death-cloud',
    origin: deathCloudPrep.origin,
    target: deathCloudPrep.target,
    radius: DEATH_CLOUD_RADIUS,
    range: flatDistance(deathCloudPrep.origin, deathCloudPrep.target),
    progress: clamp01((world.tick - deathCloudPrep.startedAt) / DEATH_CLOUD_CHARGE_TICKS),
    phase: deathCloudPrep.phase,
    startedAt: deathCloudPrep.startedAt,
  });
  const raisedCount = muster ? world.actors.filter((actor) => actor.life === 'alive' && actor.role === 'zombie' && actor.raised?.anchorId === muster.id).length : 0;
  return {
    rituals: ritualViews,
    spirits: spiritViews,
    ...(fireballCast ? { fireballWindup: { origin: { x: world.player.pose.x, y: world.player.pose.y + 1.25, z: world.player.pose.z }, target: fireballCast.target, progress: clamp01((world.tick - fireballCast.startedAt) / FIREBALL_WINDUP) } } : {}),
    projectiles: projectiles.map((projectile) => ({ id: projectile.id, spell: 'fireball' as const, origin: projectile.origin, position: projectile.position, direction: projectile.direction, radius: 0.48 })),
    ...(muster ? { graveMuster: { id: muster.id, origin: muster.center, radius: MUSTER_CORPSE_RADIUS, phase: muster.phase, startedAt: muster.startedAt, expiresAt: muster.expiresAt, raisedCount, maxZombies: MUSTER_ZOMBIE_CAP } } : {}),
    ...(deathCloud ? { deathCloud: { id: deathCloud.id, origin: deathCloud.origin, center: deathCloud.center, direction: deathCloud.direction, radius: deathCloud.radius, startedAt: deathCloud.startedAt, expiresAt: deathCloud.expiresAt } } : {}),
    ...(veil && world.tick < veil.expiresAt ? { veil: { center: world.player.pose, radius: veil.radius, progress: clamp01((veil.expiresAt - world.tick) / 30) } } : {}),
    ...(ward && world.tick < ward.expiresAt ? { ward: { origin: world.player.pose, yaw: ward.yaw, progress: clamp01((ward.expiresAt - world.tick) / 12) } } : {}),
    cooldowns: Object.fromEntries(Object.entries(cooldowns).filter(([, end]) => end !== undefined && end > world.tick).map(([spell, end]) => [spell, (end as number) - world.tick])),
    ...(message ? { message } : {}),
  };
}

export function createMagic(scenario: Scenario): MagicDomain {
  const wizardId = scenario.player.actorId;
  const spirits: Spirit[] = [];
  const rituals: Ritual[] = [];
  const reanimatedDuties = new Map<string, ReanimatedDuty>();
  const projectiles: Projectile[] = [];
  const pendingMusterRaises = new Set<string>();
  const musterRetryAfter = new Map<string, number>();
  const zombieAttackAt = new Map<string, number>();
  const cooldowns: Partial<Record<Spell, number>> = {};
  let veil: Veil | undefined;
  let ward: Ward | undefined;
  let fireballCast: FireballCast | undefined;
  let sunStrike: SunStrike | undefined;
  let musterPrep: MusterPrep | undefined;
  let muster: MusterAnchor | undefined;
  let deathCloudPrep: DeathCloudPrep | undefined;
  let deathCloud: ActiveDeathCloud | undefined;
  let sequence = 0;

  const present = (world: WorldView, message?: string): MagicPresentation => makePresentation(world, spirits, rituals, fireballCast, projectiles, sunStrike, musterPrep, muster, deathCloudPrep, deathCloud, veil, ward, cooldowns, message);

  const beginMusterFade = (world: WorldView, effects: Effect[]): void => {
    if (!muster || muster.phase === 'fading') return;
    muster.phase = 'fading';
    muster.expiresAt = world.tick + MUSTER_DECAY_GRACE_TICKS;
    for (const zombie of world.actors) {
      if (zombie.life === 'alive' && zombie.role === 'zombie' && zombie.raised?.casterId === wizardId && zombie.raised.anchorId === muster.id) {
        effects.push({ kind: 'expire-zombie', sourceId: wizardId, targetId: zombie.id, expiresAt: muster.expiresAt });
      }
    }
  };

  const assignTargets = (world: WorldView): void => {
    const enemies = aliveEnemies(world).filter((actor) =>
      distance(actor.pose, world.player.pose) <= SOUL_RANGE && world.terrain.lineOfSight(sightPoint(world.player.pose), sightPoint(actor.pose)),
    ).sort((a, b) => a.id.localeCompare(b.id));
    const eligibleIds = new Set(enemies.map((actor) => actor.id));
    for (const spirit of spirits) {
      if (spirit.targetId && !eligibleIds.has(spirit.targetId)) spirit.targetId = undefined;
    }

    const ready = spirits.filter((spirit) => world.tick >= spirit.actionUntil);
    const unavailable = new Set(spirits.filter((spirit) => !ready.includes(spirit) && spirit.targetId).map((spirit) => spirit.targetId as string));
    const counts = new Map<string, number>();
    for (const spirit of ready) {
      if (spirit.targetId) counts.set(spirit.targetId, (counts.get(spirit.targetId) ?? 0) + 1);
    }
    for (const spirit of ready) {
      const current = spirit.targetId;
      const currentCount = current ? (counts.get(current) ?? 0) : 0;
      const distinct = enemies.find((enemy) => !unavailable.has(enemy.id) && (counts.get(enemy.id) ?? 0) === 0);
      if (current && currentCount === 1 && !unavailable.has(current)) continue;
      if (distinct) {
        if (current) counts.set(current, Math.max(0, (counts.get(current) ?? 1) - 1));
        spirit.targetId = distinct.id;
        counts.set(distinct.id, 1);
      } else if (!current && enemies.length) {
        const leastClaimed = [...enemies].sort((a, b) =>
          (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0)
          || flatDistance(spirit.position, a.pose) - flatDistance(spirit.position, b.pose)
          || a.id.localeCompare(b.id),
        )[0];
        spirit.targetId = leastClaimed.id;
        counts.set(leastClaimed.id, (counts.get(leastClaimed.id) ?? 0) + 1);
      }
    }
  };

  const startSpirit = (spell: Spirit['spell'], world: WorldView, siphon?: Siphon): void => {
    spirits.push({
      id: `spirit-${++sequence}`,
      spell,
      position: { x: world.player.pose.x, y: world.player.pose.y + 1.2, z: world.player.pose.z },
      ...(spell === 'collector' ? { siphon: siphon ?? 'strength' } : {}),
      actionUntil: world.tick,
      nextPulse: world.tick,
      expiresAt: world.tick + SOUL_LIFE_TICKS,
    });
    assignTargets(world);
  };

  const castRitual = (spell: Ritual['spell'], world: WorldView, intent: SpellIntent): void => {
    const origin = { x: world.player.pose.x, y: world.player.pose.y + 1.2, z: world.player.pose.z };
    const target = intent.aim ?? forwardPoint(world, spell === 'bell-beneath' ? 22 : 34);
    const targetId = spell === 'black-needle'
      ? aliveEnemies(world).filter((actor) => flatDistance(actor.pose, target) <= 4 && world.terrain.lineOfSight(sightPoint(world.player.pose), sightPoint(actor.pose)))
        .sort((a, b) => flatDistance(a.pose, target) - flatDistance(b.pose, target) || a.id.localeCompare(b.id))[0]?.id
      : undefined;
    const duration = spell === 'bell-beneath' ? 90 : 50;
    rituals.push({
      id: `ritual-${++sequence}`,
      spell,
      origin,
      target: { x: target.x, y: world.terrain.heightAt(target.x, target.z) + 0.15, z: target.z },
      radius: spell === 'bell-beneath' ? 5.5 : 0.8,
      impactAt: world.tick + duration,
      duration,
      ...(targetId ? { targetId } : {}),
      fired: false,
    });
  };

  const castFireball = (world: WorldView, intent: SpellIntent): FireballCast => {
    const origin = { x: world.player.pose.x, y: world.player.pose.y + 1.25, z: world.player.pose.z };
    const forward = normalizedDirection(intent.direction ?? forwardPoint(world, 1));
    const target = clampPointRange(origin, intent.aim ?? { x: origin.x + forward.x * FIREBALL_RANGE, y: origin.y + forward.y * FIREBALL_RANGE, z: origin.z + forward.z * FIREBALL_RANGE }, FIREBALL_RANGE);
    const direction = intent.aim ? normalizedDirection({ x: target.x - origin.x, y: target.y - origin.y, z: target.z - origin.z }) : forward;
    fireballCast = { origin, target, direction, startedAt: world.tick, launchAt: world.tick + FIREBALL_WINDUP };
    cooldowns.fireball = world.tick + 48;
    return fireballCast;
  };

  const castFogCloud = (world: WorldView, intent: SpellIntent, effects: Effect[]): void => {
    const center = clampGroundAim(world, world.player.pose, intent.aim ?? forwardPoint(world, FOG_RANGE), FOG_RANGE);
    const id = `fog-${++sequence}`;
    effects.push({ kind: 'place-fog-cloud', id, sourceId: wizardId, center, radius: FOG_RADIUS, expiresAt: world.tick + FOG_LIFETIME } as TerrainEffect);
    cooldowns['fog-cloud'] = world.tick + 30 * 10;
  };

  const castEarthWall = (world: WorldView, intent: SpellIntent, effects: Effect[]): boolean => {
    const centerPoint = clampGroundAim(world, world.player.pose, intent.aim ?? forwardPoint(world, EARTH_WALL_RANGE), EARTH_WALL_RANGE);
    const center = { x: centerPoint.x, y: world.terrain.heightAt(centerPoint.x, centerPoint.z), z: centerPoint.z };
    const supplied = intent.direction;
    const forward = supplied && Math.hypot(supplied.x, supplied.z) > 0.001
      ? normalizedDirection({ x: supplied.x, y: 0, z: supplied.z })
      : { x: Math.sin(world.player.pose.yaw), y: 0, z: Math.cos(world.player.pose.yaw) };
    const axis = supplied && Math.hypot(supplied.x, supplied.z) > 0.001
      ? { x: forward.z, y: 0, z: -forward.x }
      : { x: Math.cos(world.player.pose.yaw), y: 0, z: -Math.sin(world.player.pose.yaw) };
    const from = { x: center.x - axis.x * EARTH_WALL_HALF_SPAN, y: world.terrain.heightAt(center.x - axis.x * EARTH_WALL_HALF_SPAN, center.z - axis.z * EARTH_WALL_HALF_SPAN), z: center.z - axis.z * EARTH_WALL_HALF_SPAN };
    const to = { x: center.x + axis.x * EARTH_WALL_HALF_SPAN, y: world.terrain.heightAt(center.x + axis.x * EARTH_WALL_HALF_SPAN, center.z + axis.z * EARTH_WALL_HALF_SPAN), z: center.z + axis.z * EARTH_WALL_HALF_SPAN };
    if (!world.canRaiseEarthWall(from, to, EARTH_WALL_WIDTH)) return false;
    effects.push({ kind: 'raise-earth-wall', id: `earth-wall-${++sequence}`, sourceId: wizardId, from, to, width: EARTH_WALL_WIDTH, height: EARTH_WALL_HEIGHT, solidAt: world.tick + EARTH_WALL_SOLID_DELAY, expiresAt: world.tick + EARTH_WALL_LIFETIME } as TerrainEffect);
    cooldowns['earth-wall'] = world.tick + 30 * 12;
    return true;
  };

  const startSunStrike = (world: WorldView, intent: SpellIntent): void => {
    const origin = { x: world.player.pose.x, y: world.player.pose.y + 1.4, z: world.player.pose.z };
    const target = clampGroundAim(world, world.player.pose, intent.aim ?? forwardPoint(world, SUN_RANGE), SUN_RANGE);
    sunStrike = { id: `sun-strike-${++sequence}`, origin, target, startedAt: world.tick, readyAt: world.tick + SUN_CHARGE_TICKS, phase: 'charging' };
  };

  const startMusterPrep = (world: WorldView, intent: SpellIntent): void => {
    const origin = { x: world.player.pose.x, y: world.player.pose.y, z: world.player.pose.z };
    const target = clampGroundAim(world, origin, intent.aim ?? forwardPoint(world, MUSTER_SUSTAIN_RANGE), MUSTER_SUSTAIN_RANGE);
    musterPrep = { id: `grave-muster-${++sequence}`, origin, target, startedAt: world.tick, readyAt: world.tick + MUSTER_CHARGE_TICKS, phase: 'charging' };
  };

  const startDeathCloudPrep = (world: WorldView, intent: SpellIntent): void => {
    const origin = { x: world.player.pose.x, y: world.player.pose.y + 1.2, z: world.player.pose.z };
    const target = clampGroundAim(world, world.player.pose, intent.aim ?? forwardPoint(world, DEATH_CLOUD_RANGE), DEATH_CLOUD_RANGE);
    const direction = intent.direction && Math.hypot(intent.direction.x, intent.direction.z) > 0.001
      ? normalizedDirection({ x: intent.direction.x, y: 0, z: intent.direction.z })
      : normalizedDirection({ x: target.x - origin.x, y: 0, z: target.z - origin.z });
    deathCloudPrep = { id: `death-cloud-${++sequence}`, origin, target, direction, startedAt: world.tick, readyAt: world.tick + DEATH_CLOUD_CHARGE_TICKS, phase: 'charging' };
  };

  const invokeMuster = (world: WorldView, effects: Effect[]): boolean => {
    if (!musterPrep || musterPrep.phase !== 'ready') return false;
    beginMusterFade(world, effects);
    const prep = musterPrep;
    muster = { id: prep.id, origin: prep.origin, center: prep.target, startedAt: world.tick, expiresAt: Number.MAX_SAFE_INTEGER, phase: 'active', nextPulse: world.tick };
    musterPrep = undefined;
    cooldowns['grave-muster'] = world.tick + 30 * 4;
    return true;
  };

  const invokeDeathCloud = (world: WorldView): boolean => {
    if (!deathCloudPrep || deathCloudPrep.phase !== 'ready') return false;
    const prep = deathCloudPrep;
    deathCloud = { id: prep.id, origin: prep.origin, start: prep.target, center: prep.target, direction: prep.direction, radius: DEATH_CLOUD_RADIUS, startedAt: world.tick, expiresAt: world.tick + DEATH_CLOUD_LIFETIME, nextDamageAt: world.tick };
    deathCloudPrep = undefined;
    cooldowns['death-cloud'] = world.tick + DEATH_CLOUD_LIFETIME;
    return true;
  };

  return {
    movement(world: WorldView): readonly Movement[] {
      const wizardTeam = world.actors.find((actor) => actor.id === wizardId)?.team;
      const movements: Movement[] = [];
      for (const [corpseId, duty] of reanimatedDuties) {
        const corpse = world.actors.find((actor) => actor.id === corpseId);
        if (!corpse || corpse.life !== 'reanimated' || duty.acted || world.tick < duty.readyAt || world.tick >= duty.expiresAt) continue;
        const target = world.actors.filter((actor) => actor.life === 'alive' && actor.team !== wizardTeam
          && distance(actor.pose, corpse.pose) <= 10
          && world.terrain.lineOfSight(sightPoint(corpse.pose), sightPoint(actor.pose)))
          .sort((a, b) => flatDistance(a.pose, corpse.pose) - flatDistance(b.pose, corpse.pose) || a.id.localeCompare(b.id))[0];
        if (!target || flatDistance(corpse.pose, target.pose) <= 1.05) continue;
        const dx = target.pose.x - corpse.pose.x;
        const dz = target.pose.z - corpse.pose.z;
        const length = Math.hypot(dx, dz) || 1;
        movements.push({ actorId: corpseId, dx: dx / length * 2.7 * world.dt, dz: dz / length * 2.7 * world.dt, yaw: Math.atan2(dx, dz) });
      }
      for (const zombie of world.actors) {
        if (zombie.life !== 'alive' || zombie.role !== 'zombie' || zombie.raised?.casterId !== wizardId) continue;
        const { anchor, radius } = zombie.raised;
        const target = world.actors.filter((actor) => actor.life === 'alive' && actor.team !== zombie.team
          && flatDistance(actor.pose, anchor) <= radius
          && world.terrain.lineOfSight(sightPoint(zombie.pose), sightPoint(actor.pose)))
          .sort((a, b) => flatDistance(a.pose, zombie.pose) - flatDistance(b.pose, zombie.pose) || a.id.localeCompare(b.id))[0];
        if (!target || flatDistance(zombie.pose, target.pose) <= ZOMBIE_REACH) continue;
        const dx = target.pose.x - zombie.pose.x;
        const dz = target.pose.z - zombie.pose.z;
        const length = Math.hypot(dx, dz) || 1;
        let nextX = zombie.pose.x + dx / length * ZOMBIE_SPEED * world.dt;
        let nextZ = zombie.pose.z + dz / length * ZOMBIE_SPEED * world.dt;
        const fromAnchor = Math.hypot(nextX - anchor.x, nextZ - anchor.z);
        if (fromAnchor > radius) {
          const scale = radius / fromAnchor;
          nextX = anchor.x + (nextX - anchor.x) * scale;
          nextZ = anchor.z + (nextZ - anchor.z) * scale;
        }
        movements.push({ actorId: zombie.id, dx: nextX - zombie.pose.x, dz: nextZ - zombie.pose.z, yaw: Math.atan2(dx, dz) });
      }
      return movements;
    },
    step(world, intents): DomainStep<MagicPresentation> {
      const effects: Effect[] = [];
      const defenses: Defense[] = [];
      const cues: EffectCue[] = [];
      const corpseClaims = new Set<string>();
      pendingMusterRaises.clear();
      const player = world.actors.find((actor) => actor.id === wizardId);
      const enemies = aliveEnemies(world);
      let message: string | undefined;

      for (const [spell, endsAt] of Object.entries(cooldowns) as [Spell, number][]) {
        if (world.tick >= endsAt) delete cooldowns[spell];
      }
      if (veil && world.tick >= veil.expiresAt) veil = undefined;
      if (ward && world.tick >= ward.expiresAt) ward = undefined;
      if (musterPrep?.phase === 'charging' && world.tick >= musterPrep.readyAt) musterPrep.phase = 'ready';
      if (deathCloudPrep?.phase === 'charging' && world.tick >= deathCloudPrep.readyAt) deathCloudPrep.phase = 'ready';
      if (muster?.phase === 'active' && flatDistance(world.player.pose, muster.center) > MUSTER_SUSTAIN_RANGE) beginMusterFade(world, effects);
      if (muster?.phase === 'fading' && world.tick >= muster.expiresAt) muster = undefined;
      if (deathCloud && world.tick >= deathCloud.expiresAt) deathCloud = undefined;
      // Short musket flinches still affect movement, but only a strong disruption breaks a ritual.
      const interruption = (origin: Point) => {
        if (!player || player.life !== 'alive') return 'caster down';
        if (flatDistance(world.player.pose, origin) > 1.35) return 'left the casting circle';
        if (player.statuses.some((entry) => entry.kind === 'rooted'
          || (entry.kind === 'staggered' && entry.expiresAt - world.tick >= RITUAL_HEAVY_STAGGER_TICKS))) return 'casting disrupted by a strong hit';
      };
      const musterInterruption = musterPrep && interruption(musterPrep.origin);
      if (musterInterruption) {
        musterPrep = undefined;
        message = `Grave Muster interrupted · ${musterInterruption}`;
      }
      const cloudInterruption = deathCloudPrep && interruption(deathCloudPrep.origin);
      if (cloudInterruption) {
        deathCloudPrep = undefined;
        message = `Death Cloud interrupted · ${cloudInterruption}`;
      }
      if (deathCloud) {
        const travelled = Math.min(DEATH_CLOUD_SPEED * (world.tick - deathCloud.startedAt) * world.dt, DEATH_CLOUD_SPEED * (DEATH_CLOUD_LIFETIME * world.dt));
        // The stored center is the committed starting point; derive this tick's location from elapsed travel.
        const start = deathCloud.start;
        deathCloud.center = { x: start.x + deathCloud.direction.x * travelled, y: world.terrain.heightAt(start.x + deathCloud.direction.x * travelled, start.z + deathCloud.direction.z * travelled) + 0.1, z: start.z + deathCloud.direction.z * travelled };
      }
      if (sunStrike && sunStrike.phase !== 'committed') {
        const reason = interruption(sunStrike.origin);
        if (reason) {
          cues.push({ kind: 'sun-strike-interrupted', tick: world.tick, origin: sunStrike.origin, target: sunStrike.target, sourceId: wizardId, spell: 'sun-strike' });
          sunStrike = undefined;
          cooldowns['sun-strike'] = world.tick + 30 * 4;
          message = `Sun Strike interrupted · ${reason}`;
        } else if (sunStrike.phase === 'charging' && world.tick >= sunStrike.readyAt) {
          sunStrike.phase = 'ready';
          cues.push({ kind: 'ritual-toll', tick: world.tick, origin: sunStrike.origin, target: sunStrike.target, sourceId: wizardId, spell: 'sun-strike' });
          message = 'Sun Strike ready: invoke';
        }
      }

      for (const intent of intents) {
        if (intent.spell !== 'sun-strike' && intent.action !== 'cancel' && intent.action !== 'invoke' && (cooldowns[intent.spell] ?? 0) > world.tick) continue;
        switch (intent.spell) {
          case 'gravehand': {
            const target = enemies.filter((actor) => flatDistance(actor.pose, world.player.pose) <= 4.5 && world.terrain.lineOfSight(sightPoint(world.player.pose), sightPoint(actor.pose)))
              .sort((a, b) => flatDistance(a.pose, world.player.pose) - flatDistance(b.pose, world.player.pose) || a.id.localeCompare(b.id))[0];
            if (target) {
              effects.push({ kind: 'status', targetId: target.id, status: status('staggered', wizardId, world.tick + 13) });
              effects.push({ kind: 'status', targetId: target.id, status: status('rooted', wizardId, world.tick + 13) });
              cues.push({ kind: 'gravehand', tick: world.tick, origin: world.player.pose, target: target.pose, sourceId: wizardId, targetId: target.id, spell: intent.spell });
              message = 'Gravehand catches their step';
            } else {
              message = 'Gravehand · no enemy within reach';
            }
            cooldowns[intent.spell] = world.tick + 35;
            break;
          }
          case 'funeral-glass': {
            ward = { expiresAt: world.tick + 12, yaw: world.player.pose.yaw };
            cues.push({ kind: 'ritual-toll', tick: world.tick, origin: world.player.pose, sourceId: wizardId, spell: intent.spell });
            cooldowns[intent.spell] = world.tick + 45;
            message = 'Funeral Glass raised';
            break;
          }
          case 'last-duty': {
            const corpse = world.actors.filter((actor) => actor.life === 'dead' && !actor.corpseState && actor.role !== 'zombie' && !actor.raised
              && !corpseClaims.has(actor.id)
              && flatDistance(actor.pose, world.player.pose) <= 5.5)
              .sort((a, b) => flatDistance(a.pose, world.player.pose) - flatDistance(b.pose, world.player.pose) || a.id.localeCompare(b.id))[0];
            if (corpse) {
              corpseClaims.add(corpse.id);
              const expiresAt = world.tick + 26;
              reanimatedDuties.set(corpse.id, { readyAt: world.tick + 1, expiresAt, acted: false });
              effects.push({ kind: 'reanimate', sourceId: wizardId, targetId: corpse.id, expiresAt });
              cues.push({ kind: 'reanimation', tick: world.tick, origin: corpse.pose, target: world.player.pose, sourceId: wizardId, targetId: corpse.id, spell: intent.spell });
              message = 'Last Duty: one final action';
            } else {
              message = 'Last Duty · no usable corpse nearby';
            }
            cooldowns[intent.spell] = world.tick + 24;
            break;
          }
          case 'collector':
            startSpirit('collector', world, intent.siphon);
            cooldowns[intent.spell] = world.tick + 55;
            cues.push({ kind: 'siphon', tick: world.tick, origin: world.player.pose, sourceId: wizardId, spell: intent.spell });
            message = 'The Collector bound';
            break;
          case 'unfaithful-shadow':
            startSpirit('unfaithful-shadow', world);
            cooldowns[intent.spell] = world.tick + 55;
            message = 'Unfaithful Shadow bound';
            break;
          case 'pallbearers':
            startSpirit('pallbearers', world);
            cooldowns[intent.spell] = world.tick + 70;
            message = 'Pallbearers bound';
            break;
          case 'mourning-veil':
            veil = { expiresAt: world.tick + 180, radius: 8 };
            cooldowns[intent.spell] = world.tick + 230;
            message = 'Mourning Veil follows';
            break;
          case 'bell-beneath':
          case 'black-needle':
            castRitual(intent.spell, world, intent);
            cooldowns[intent.spell] = world.tick + (intent.spell === 'bell-beneath' ? 180 : 90);
            cues.push({ kind: 'ritual-toll', tick: world.tick, origin: world.player.pose, target: intent.aim ?? forwardPoint(world, 20), sourceId: wizardId, spell: intent.spell });
            message = intent.spell === 'bell-beneath' ? 'The Bell Beneath begins to toll' : 'Black Needle takes aim';
            break;
          case 'fireball':
            if (!fireballCast && intent.action !== 'cancel') {
              const cast = castFireball(world, intent);
              cues.push({ kind: 'ritual-toll', tick: world.tick, origin: world.player.pose, target: cast.target, sourceId: wizardId, spell: 'fireball' });
              message = 'Fireball gathers';
            }
            break;
          case 'fog-cloud':
            if (intent.action !== 'cancel') {
              castFogCloud(world, intent, effects);
              message = 'Fog Cloud placed';
            }
            break;
          case 'earth-wall':
            if (intent.action !== 'cancel') message = castEarthWall(world, intent, effects) ? 'Earth Wall raised' : 'Earth Wall cannot fit there';
            break;
          case 'sun-strike':
            if (intent.action === 'cancel') {
              if (sunStrike && sunStrike.phase !== 'committed') {
                cues.push({ kind: 'sun-strike-interrupted', tick: world.tick, origin: sunStrike.origin, target: sunStrike.target, sourceId: wizardId, spell: 'sun-strike' });
                sunStrike = undefined;
                cooldowns['sun-strike'] = world.tick + 30 * 4;
              }
            } else if (intent.action === 'invoke') {
              if (sunStrike?.phase === 'ready') {
                for (const target of world.actors.filter((actor) => actor.life === 'alive')) {
                  const targetDistance = flatDistance(target.pose, sunStrike.target);
                  if (targetDistance > SUN_RADIUS) continue;
                  if (targetDistance <= SUN_INNER_RADIUS) {
                    effects.push({ kind: 'impact', id: `${sunStrike.id}-${target.id}`, sourceId: wizardId, targetId: target.id, impactKind: 'spell', damage: target.maxVitality + 20, origin: sunStrike.target, contact: { x: target.pose.x, y: target.pose.y + 0.8, z: target.pose.z }, staggerTicks: 24 });
                  } else {
                    effects.push({ kind: 'impact', id: `${sunStrike.id}-${target.id}`, sourceId: wizardId, targetId: target.id, impactKind: 'spell', damage: 18, origin: sunStrike.target, contact: { x: target.pose.x, y: target.pose.y + 0.8, z: target.pose.z }, staggerTicks: 24, statuses: [status('slowed', wizardId, world.tick + 75, 0.25)] });
                  }
                }
                cues.push({ kind: 'sun-strike', tick: world.tick, origin: sunStrike.origin, target: sunStrike.target, sourceId: wizardId, spell: 'sun-strike' });
                sunStrike.phase = 'committed';
                sunStrike.committedAt = world.tick;
                cooldowns['sun-strike'] = world.tick + 30 * 20;
                message = 'Sun Strike invoked';
              }
            } else if (!sunStrike && (cooldowns['sun-strike'] ?? 0) <= world.tick) {
              startSunStrike(world, intent);
              message = 'Sun Strike charging · hold position';
            }
            break;
          case 'grave-muster':
            if (intent.action === 'cancel') {
              if (musterPrep) {
                musterPrep = undefined;
                message = 'Grave Muster preparation canceled';
              } else if (muster?.phase === 'active') {
                beginMusterFade(world, effects);
                message = 'Grave Muster fading';
              }
            } else if (intent.action === 'invoke') {
              if (invokeMuster(world, effects)) message = 'Grave Muster invoked';
            } else if (!musterPrep) {
              startMusterPrep(world, intent);
              message = 'Grave Muster planted · hold position';
            }
            break;
          case 'death-cloud':
            if (intent.action === 'cancel') {
              if (deathCloudPrep) {
                deathCloudPrep = undefined;
                message = 'Death Cloud preparation canceled';
              }
            } else if (intent.action === 'invoke') {
              if (invokeDeathCloud(world)) {
                cues.push({ kind: 'death-cloud-release', tick: world.tick, origin: deathCloud!.origin, target: deathCloud!.center, sourceId: wizardId, spell: 'death-cloud' });
                message = 'Death Cloud released';
              }
            } else if (!deathCloudPrep) {
              startDeathCloudPrep(world, intent);
              message = 'Death Cloud planted · hold position';
            }
            break;
        }
      }

      for (const [corpseId, duty] of reanimatedDuties) {
        if (world.tick < duty.readyAt) continue;
        const corpse = world.actors.find((actor) => actor.id === corpseId);
        if (world.tick >= duty.expiresAt || corpse?.life !== 'reanimated') {
          reanimatedDuties.delete(corpseId);
          continue;
        }
        if (duty.acted || !player) continue;
        const target = world.actors.filter((actor) => actor.life === 'alive' && actor.team !== player.team
          && flatDistance(actor.pose, corpse.pose) <= 1.15
          && world.terrain.lineOfSight(sightPoint(corpse.pose), sightPoint(actor.pose)))
          .sort((a, b) => flatDistance(a.pose, corpse.pose) - flatDistance(b.pose, corpse.pose) || a.id.localeCompare(b.id))[0];
        if (!target) continue;
        duty.acted = true;
        const contact = { x: target.pose.x, y: target.pose.y + 0.8, z: target.pose.z };
        effects.push({ kind: 'impact', id: `last-duty-${corpseId}`, sourceId: corpseId, targetId: target.id, impactKind: 'reanimated', damage: 12, origin: corpse.pose, contact, staggerTicks: 18 });
        cues.push({ kind: 'reanimation', tick: world.tick, origin: corpse.pose, target: contact, contact, sourceId: corpseId, targetId: target.id, spell: 'last-duty' });
        message = 'Last Duty strikes once';
      }

      if (muster?.phase === 'active' && world.tick >= muster.nextPulse) {
        muster.nextPulse = world.tick + MUSTER_PULSE_TICKS;
        const raisedCount = world.actors.filter((actor) => actor.life === 'alive' && actor.role === 'zombie' && actor.raised?.casterId === wizardId).length;
        if (raisedCount < MUSTER_ZOMBIE_CAP) {
          const corpses = world.actors.filter((actor) => actor.life === 'dead' && !actor.corpseState && actor.role !== 'zombie' && !actor.raised
            && !corpseClaims.has(actor.id)
            && (musterRetryAfter.get(actor.id) ?? 0) <= world.tick
            && flatDistance(actor.pose, muster!.center) <= MUSTER_CORPSE_RADIUS)
            .sort((a, b) => flatDistance(a.pose, muster!.center) - flatDistance(b.pose, muster!.center) || a.id.localeCompare(b.id));
          for (const corpse of corpses.slice(0, 1)) {
            corpseClaims.add(corpse.id);
            pendingMusterRaises.add(corpse.id);
            effects.push({ kind: 'raise-zombie', sourceId: wizardId, targetId: corpse.id, anchorId: muster.id, anchor: muster.center, radius: MUSTER_ZOMBIE_RADIUS, expiresAt: Number.MAX_SAFE_INTEGER });
          }
        }
      }

      for (const zombie of world.actors) {
        if (zombie.life !== 'alive' || zombie.role !== 'zombie' || zombie.raised?.casterId !== wizardId || world.tick < (zombieAttackAt.get(zombie.id) ?? 0)) continue;
        const target = world.actors.filter((actor) => actor.life === 'alive' && actor.team !== zombie.team
          && flatDistance(actor.pose, zombie.pose) <= ZOMBIE_REACH
          && world.terrain.lineOfSight(sightPoint(zombie.pose), sightPoint(actor.pose)))
          .sort((a, b) => flatDistance(a.pose, zombie.pose) - flatDistance(b.pose, zombie.pose) || a.id.localeCompare(b.id))[0];
        if (!target) continue;
        zombieAttackAt.set(zombie.id, world.tick + ZOMBIE_ATTACK_TICKS);
        const contact = { x: target.pose.x, y: target.pose.y + 0.8, z: target.pose.z };
        effects.push({ kind: 'impact', id: `${zombie.id}-strike-${world.tick}`, sourceId: zombie.id, targetId: target.id, impactKind: 'reanimated', damage: 8, origin: zombie.pose, contact, staggerTicks: 9 });
        cues.push({ kind: 'melee-hit', tick: world.tick, origin: zombie.pose, target: contact, contact, sourceId: zombie.id, targetId: target.id });
      }

      for (const cloud of world.fogClouds) {
        if (world.tick >= cloud.expiresAt) continue;
        for (const actor of world.actors) {
          if (actor.life === 'alive' && flatDistance(actor.pose, cloud.center) <= cloud.radius) {
            effects.push({ kind: 'status', targetId: actor.id, status: status('obscured', cloud.sourceId, world.tick + 2, 0.65) });
          }
        }
      }

      if (fireballCast && world.tick >= fireballCast.launchAt) {
        const origin = { x: world.player.pose.x, y: world.player.pose.y + 1.25, z: world.player.pose.z };
        const target = clampPointRange(origin, fireballCast.target, FIREBALL_RANGE);
        const aimed = { x: target.x - origin.x, y: target.y - origin.y, z: target.z - origin.z };
        const direction = Math.hypot(aimed.x, aimed.y, aimed.z) > 0.001 ? normalizedDirection(aimed) : fireballCast.direction;
        projectiles.push({ id: `fireball-${++sequence}`, origin, position: origin, direction, distance: 0 });
        cues.push({ kind: 'fireball-launch', tick: world.tick, origin, target, sourceId: wizardId, spell: 'fireball' });
        fireballCast = undefined;
      }
      for (let index = projectiles.length - 1; index >= 0; index--) {
        const projectile = projectiles[index];
        const travel = Math.min(FIREBALL_SPEED * world.dt, FIREBALL_RANGE - projectile.distance);
        const from = projectile.position;
        const to = { x: from.x + projectile.direction.x * travel, y: from.y + projectile.direction.y * travel, z: from.z + projectile.direction.z * travel };
        let hitT = 1.01;
        let impactPoint: Point | undefined;
        let wallImpact: ReturnType<typeof world.terrain.earthWallHit>;
        const terrainHit = world.terrain.raycast(from, to);
        if (terrainHit) {
          hitT = distance(from, terrainHit) / Math.max(0.001, distance(from, to));
          impactPoint = terrainHit;
        }
        wallImpact = world.terrain.earthWallHit(from, to);
        if (wallImpact) {
          const wallT = distance(from, wallImpact.point) / Math.max(0.001, distance(from, to));
          if (wallT <= hitT) {
            hitT = wallT;
            impactPoint = wallImpact.point;
          }
        }
        for (const actor of world.actors) {
          if (actor.life !== 'alive' || actor.id === wizardId) continue;
          const actorT = segmentActorHit(from, to, actor);
          if (actorT !== undefined && actorT < hitT) {
            hitT = actorT;
            impactPoint = { x: from.x + (to.x - from.x) * actorT, y: from.y + (to.y - from.y) * actorT, z: from.z + (to.z - from.z) * actorT };
            wallImpact = undefined;
          }
        }
        const reachedLimit = projectile.distance + travel >= FIREBALL_RANGE - 0.001;
        if (hitT <= 1 || reachedLimit) {
          const center = impactPoint ?? to;
          if (wallImpact && hitT <= 1) effects.push({ kind: 'damage-earth-wall', targetId: wallImpact.wall.id, sourceId: wizardId, damage: 60, contact: center } as TerrainEffect);
          let enemiesInBlast = 0;
          for (const target of world.actors) {
            if (target.life !== 'alive') continue;
            const separation = flatDistance(target.pose, center);
            if (separation > FIREBALL_BLAST_RADIUS) continue;
            if (target.team !== player?.team) enemiesInBlast++;
            const damage = Math.max(4, Math.round(54 * (1 - separation / FIREBALL_BLAST_RADIUS)));
            effects.push({ kind: 'impact', id: `${projectile.id}-${target.id}`, sourceId: wizardId, targetId: target.id, impactKind: 'spell', damage, origin: center, contact: { x: target.pose.x, y: target.pose.y + 0.8, z: target.pose.z }, staggerTicks: 14 });
          }
          cues.push({ kind: 'fireball-impact', tick: world.tick, origin: projectile.origin, target: center, contact: center, sourceId: wizardId, spell: 'fireball' });
          projectiles.splice(index, 1);
          message = enemiesInBlast ? `Fireball bursts · ${enemiesInBlast} enemies in blast` : 'Fireball bursts · no enemies in blast';
        } else {
          projectile.position = to;
          projectile.distance += travel;
        }
      }

      if (deathCloud) {
        const pulseDamage = world.tick >= deathCloud.nextDamageAt;
        if (pulseDamage) deathCloud.nextDamageAt = world.tick + DEATH_CLOUD_DAMAGE_INTERVAL;
        for (const target of world.actors) {
          if (target.life !== 'alive' || target.role === 'zombie' || target.raised || flatDistance(target.pose, deathCloud.center) > deathCloud.radius) continue;
          effects.push({ kind: 'status', targetId: target.id, status: status('obscured', wizardId, world.tick + 2, 0.65) });
          effects.push({ kind: 'status', targetId: target.id, status: status('slowed', wizardId, world.tick + 2, 0.2) });
          if (pulseDamage) effects.push({ kind: 'impact', id: `${deathCloud.id}-${target.id}-${world.tick}`, sourceId: wizardId, targetId: target.id, impactKind: 'spell', damage: DEATH_CLOUD_DAMAGE, origin: deathCloud.center, contact: { x: target.pose.x, y: target.pose.y + 0.8, z: target.pose.z } });
        }
      }

      if (ward && world.tick < ward.expiresAt) {
        defenses.push({ id: `glass-${world.tick}-${sequence++}`, targetId: wizardId, kind: 'funeral-glass', yaw: ward.yaw, arc: Math.PI * 0.72, strength: 0.82, singleUse: true, impacts: ['melee', 'musket', 'artillery', 'cavalry', 'spell'], counterStaggerTicks: 8 });
      }

      assignTargets(world);
      for (const spirit of spirits) {
        if (world.tick >= spirit.expiresAt) continue;
        const target = spirit.targetId ? enemies.find((actor) => actor.id === spirit.targetId) : undefined;
        const followPoint = { x: world.player.pose.x, y: world.player.pose.y + 1.3, z: world.player.pose.z };
        const destination = target ? { x: target.pose.x, y: target.pose.y + 0.8, z: target.pose.z } : followPoint;
        spirit.position = pointAt(spirit.position, destination, SPIRIT_SPEED * world.dt);
        if (!target || world.tick < spirit.actionUntil || flatDistance(spirit.position, target.pose) > SPIRIT_REACH || world.tick < spirit.nextPulse) continue;
        spirit.actionUntil = world.tick + 16;
        spirit.nextPulse = world.tick + 70;
        const source = player ?? scenario.actors.find((actor) => actor.id === wizardId);
        if (spirit.spell === 'collector') {
          const attribute = spirit.siphon ?? 'strength';
          const kind = attribute === 'strength' ? 'weakened' : attribute === 'speed' ? 'slowed' : undefined;
          if (kind) effects.push({ kind: 'status', targetId: target.id, status: status(kind, wizardId, world.tick + 75, 0.25) });
          if (attribute === 'vitality') effects.push({ kind: 'vitality', sourceId: wizardId, targetId: wizardId, amount: 6 });
          else if (source) effects.push({ kind: 'status', targetId: wizardId, status: status(attribute === 'speed' ? 'hastened' : 'empowered', wizardId, world.tick + 60, 0.2) });
          const impact: Impact = { kind: 'impact', id: `collector-${spirit.id}-${world.tick}`, sourceId: wizardId, targetId: target.id, impactKind: 'spell', damage: 3, origin: spirit.position, contact: target.pose, healSourceFraction: attribute === 'vitality' ? 0.25 : undefined };
          effects.push(impact);
          cues.push({ kind: 'siphon', tick: world.tick, origin: spirit.position, target: target.pose, sourceId: wizardId, targetId: target.id, spell: 'collector' });
        } else {
          effects.push({ kind: 'status', targetId: target.id, status: status('staggered', wizardId, world.tick + 12) });
          effects.push({ kind: 'status', targetId: target.id, status: status('weakened', wizardId, world.tick + 55, 0.2) });
          cues.push({ kind: 'gravehand', tick: world.tick, origin: spirit.position, target: target.pose, sourceId: wizardId, targetId: target.id, spell: spirit.spell });
        }
      }
      for (let index = spirits.length - 1; index >= 0; index--) if (world.tick >= spirits[index].expiresAt) spirits.splice(index, 1);

      if (veil) {
        for (const enemy of enemies) {
          if (flatDistance(enemy.pose, world.player.pose) <= veil.radius && world.terrain.lineOfSight(sightPoint(world.player.pose), sightPoint(enemy.pose))) {
            effects.push({ kind: 'status', targetId: enemy.id, status: status('obscured', wizardId, world.tick + 3, 0.5) });
            effects.push({ kind: 'status', targetId: enemy.id, status: status('slowed', wizardId, world.tick + 3, 0.15) });
          }
        }
      }

      for (const ritual of rituals) {
        if (ritual.fired || world.tick < ritual.impactAt) continue;
        ritual.fired = true;
        const victims = ritual.spell === 'bell-beneath'
          ? aliveEnemies(world).filter((actor) => flatDistance(actor.pose, ritual.target) <= ritual.radius)
          : ritual.targetId ? aliveEnemies(world).filter((actor) => actor.id === ritual.targetId) :
            aliveEnemies(world).filter((actor) => flatDistance(actor.pose, ritual.target) <= 2.2).slice(0, 1);
        const name = ritual.spell === 'bell-beneath' ? 'The Bell Beneath' : 'Black Needle';
        message = victims.length ? `${name} strikes · ${victims.length} enemies in reach` : `${name} · no enemy at impact`;
        for (const target of victims) {
          effects.push({ kind: 'impact', id: `${ritual.id}-${target.id}`, sourceId: wizardId, targetId: target.id, impactKind: 'spell', damage: ritual.spell === 'bell-beneath' ? 48 : 72, origin: ritual.origin, contact: target.pose, staggerTicks: ritual.spell === 'bell-beneath' ? 18 : 25 });
          cues.push({ kind: 'ritual-impact', tick: world.tick, origin: ritual.origin, target: target.pose, sourceId: wizardId, targetId: target.id, spell: ritual.spell });
        }
      }
      for (let index = rituals.length - 1; index >= 0; index--) if (rituals[index].fired && world.tick > rituals[index].impactAt + 18) rituals.splice(index, 1);
      if (sunStrike?.phase === 'committed' && world.tick - (sunStrike.committedAt ?? world.tick) > 24) sunStrike = undefined;

      return {
        effects,
        defenses,
        cues,
        presentation: present(world, message),
      };
    },
    afterResolve(world): MagicPresentation {
      assignTargets(world);
      for (const corpseId of pendingMusterRaises) {
        const corpse = world.actors.find((actor) => actor.id === corpseId);
        if (corpse?.corpseState !== 'consumed') musterRetryAfter.set(corpseId, world.tick + MUSTER_RETRY_TICKS);
        else musterRetryAfter.delete(corpseId);
      }
      pendingMusterRaises.clear();
      const wizard = world.actors.find((actor) => actor.id === wizardId);
      if (muster?.phase === 'active' && (!wizard || wizard.life !== 'alive')) {
        muster.phase = 'fading';
        muster.expiresAt = world.tick + MUSTER_DECAY_GRACE_TICKS;
      }
      return present(world);
    },
  };
}
