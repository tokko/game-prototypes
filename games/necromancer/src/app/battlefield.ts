import type { Actor, BattlefieldTerrain, EarthWallSegment, Effect, EffectCue, FogCloud, Movement, Point, Terrain, TerrainEffect, WallSegment } from '../contracts';

const SECTION_LENGTH = 1.65;
const SECTION_VITALITY = 60;

export function insideWall(x: number, z: number, wall: WallSegment, radius: number): boolean {
  const dx = wall.to.x - wall.from.x;
  const dz = wall.to.z - wall.from.z;
  const lengthSquared = dx * dx + dz * dz;
  const progress = lengthSquared > 0 ? Math.max(0, Math.min(1, ((x - wall.from.x) * dx + (z - wall.from.z) * dz) / lengthSquared)) : 0;
  return Math.hypot(x - wall.from.x - dx * progress, z - wall.from.z - dz * progress) <= wall.width / 2 + radius;
}

function insideEarthWall(x: number, z: number, wall: WallSegment, radius: number): boolean {
  const dx = wall.to.x - wall.from.x;
  const dz = wall.to.z - wall.from.z;
  const length = Math.hypot(dx, dz);
  const offsetX = x - wall.from.x;
  const offsetZ = z - wall.from.z;
  const along = (offsetX * dx + offsetZ * dz) / length;
  const across = (offsetX * dz - offsetZ * dx) / length;
  return Math.hypot(Math.max(-along, 0, along - length), Math.max(0, Math.abs(across) - wall.width / 2)) <= radius;
}

export function sweepCircle(
  from: Point, dx: number, dz: number, radius: number, heightAt: Terrain['heightAt'], walkable: Terrain['walkable'],
): Point {
  const slices = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
  const stepX = dx / slices;
  const stepZ = dz / slices;
  let { x, z } = from;
  for (let slice = 0; slice < slices; slice++) {
    if (walkable(x + stepX, z + stepZ, radius)) {
      x += stepX;
      z += stepZ;
    } else if (walkable(x + stepX, z, radius)) {
      x += stepX;
    } else if (walkable(x, z + stepZ, radius)) {
      z += stepZ;
    } else {
      break;
    }
  }
  return { x, y: heightAt(x, z), z };
}

export function isTerrainEffect(effect: Effect): effect is TerrainEffect {
  return effect.kind === 'place-fog-cloud' || effect.kind === 'raise-earth-wall' || effect.kind === 'damage-earth-wall';
}

export function createBattlefield(base: Terrain) {
  let earthWalls: readonly EarthWallSegment[] = [];
  let fogClouds: readonly FogCloud[] = [];

  const ground = (x: number, z: number): Point => ({ x, y: base.heightAt(x, z), z });
  const along = (from: Point, to: Point, t: number) => ground(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t);
  const overlapsActor = (wall: WallSegment, actors: readonly Actor[]) => actors.some((actor) =>
    actor.life !== 'dead' && insideEarthWall(actor.pose.x, actor.pose.z, wall, actor.radius));

  function canRaiseEarthWall(from: Point, to: Point, width: number, actors: readonly Actor[], walls: readonly EarthWallSegment[]): boolean {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const { minX, maxX, minZ, maxZ } = base.bounds;
    const inBounds = (point: Point) => point.x >= minX && point.x <= maxX && point.z >= minZ && point.z <= maxZ;
    if (!(width > 0) || !(length >= 0.5) || !inBounds(from) || !inBounds(to)) return false;
    const wall = { from, to, width, height: 0 };
    if (overlapsActor(wall, actors)) return false;
    const steps = Math.ceil(length / 0.2);
    for (let index = 0; index <= steps; index++) {
      const { x, z } = along(from, to, index / steps);
      if (!base.walkable(x, z, width / 2) || walls.some((existing) => insideEarthWall(x, z, existing, width / 2))) return false;
    }
    return true;
  }

  function snapshot(tick: number, actors: readonly Actor[]) {
    const walls = earthWalls;
    const clouds = fogClouds;
    const solidWalls = walls.filter((wall) => tick >= wall.solidAt && tick < wall.expiresAt);
    const walkable: Terrain['walkable'] = (x, z, radius = 0) =>
      base.walkable(x, z, radius) && !solidWalls.some((wall) => insideEarthWall(x, z, wall, radius));

    function trace(from: Point, to: Point): { point: Point; wall?: EarthWallSegment } | undefined {
      const permanentHit = base.raycast(from, to);
      if (solidWalls.length) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dz = to.z - from.z;
        const distance = Math.hypot(dx, dy, dz);
        const slices = Math.max(1, Math.ceil(distance / 0.16));
        const permanentT = permanentHit && distance ? ((permanentHit.x - from.x) * dx + (permanentHit.y - from.y) * dy + (permanentHit.z - from.z) * dz) / distance ** 2 : Infinity;
        for (let index = 0; index <= slices && index / slices < permanentT; index++) {
          const t = index / slices;
          const x = from.x + dx * t;
          const y = from.y + dy * t;
          const z = from.z + dz * t;
          const floor = base.heightAt(x, z);
          const wall = solidWalls.find((candidate) => y >= floor && y <= floor + candidate.height && insideEarthWall(x, z, candidate, 0));
          if (wall) return { wall, point: { x, y, z } };
        }
      }
      if (permanentHit) return { point: permanentHit };
    }

    const terrain: BattlefieldTerrain = {
      ...base,
      earthWalls: walls,
      walkable,
      moveCircle: (from, dx, dz, radius) => solidWalls.length
        ? sweepCircle(from, dx, dz, radius, base.heightAt, walkable)
        : base.moveCircle(from, dx, dz, radius),
      raycast: (from, to) => trace(from, to)?.point,
      lineOfSight: (from, to) => !trace(from, to),
      earthWallHit(from, to) {
        if (!solidWalls.length) return;
        const hit = trace(from, to);
        if (hit?.wall) return { wall: hit.wall, point: hit.point };
      },
      fogBlocksSight(from, to) {
        const dx = to.x - from.x;
        const dz = to.z - from.z;
        const length = Math.hypot(dx, dz);
        if (length < 2) return false;
        return clouds.some((cloud) => {
          const x = cloud.center.x - from.x;
          const z = cloud.center.z - from.z;
          const across = (x * dz - z * dx) / length;
          if (Math.abs(across) >= cloud.radius) return false;
          const along = (x * dx + z * dz) / length;
          const half = Math.sqrt(cloud.radius ** 2 - across ** 2);
          const entry = Math.max(0, along - half);
          const exit = Math.min(length, along + half);
          if (exit - entry < 2) return false;
          const t = (entry + exit) / (2 * length);
          const height = from.y + (to.y - from.y) * t;
          return height <= base.heightAt(from.x + dx * t, from.z + dz * t) + 3.8;
        });
      },
    };
    return { terrain, fogClouds: clouds, canRaiseEarthWall: (from: Point, to: Point, width: number) => canRaiseEarthWall(from, to, width, actors, walls) };
  }

  function wallBreak(wall: EarthWallSegment, tick: number, sourceId = wall.sourceId, contact = along(wall.from, wall.to, 0.5)): EffectCue {
    return { kind: 'earth-wall-break', tick, sourceId, origin: contact, contact, spell: 'earth-wall' };
  }

  function clearNewWalls(tick: number, actors: readonly Actor[]): { movements: readonly Movement[]; terrain: Terrain } | undefined {
    const rising = earthWalls.filter((wall) => wall.solidAt === tick && wall.expiresAt > tick);
    if (!rising.length) return;
    // Test the escape path against cover that was solid before this rise.
    const terrain = snapshot(tick - 1, actors).terrain;
    const occupants = actors.filter((actor) => actor.life !== 'dead');
    const positions = new Map<string, Point>(occupants.map((actor) => [actor.id, actor.pose]));
    const movements: Movement[] = [];

    for (const actor of occupants) {
      const wall = rising.find((section) => insideEarthWall(actor.pose.x, actor.pose.z, section, actor.radius));
      if (!wall) continue;
      const alongX = wall.to.x - wall.from.x;
      const alongZ = wall.to.z - wall.from.z;
      const length = Math.hypot(alongX, alongZ);
      const normalX = -alongZ / length;
      const normalZ = alongX / length;
      const distance = (actor.pose.x - wall.from.x) * normalX + (actor.pose.z - wall.from.z) * normalZ;
      const closerSide = distance < 0 ? -1 : 1;

      for (const side of [closerSide, -closerSide]) {
        const nudge = side * (wall.width / 2 + actor.radius + 0.08) - distance;
        const dx = nudge * normalX;
        const dz = nudge * normalZ;
        const landing = terrain.moveCircle(actor.pose, dx, dz, actor.radius);
        if (Math.hypot(landing.x - actor.pose.x - dx, landing.z - actor.pose.z - dz) > 0.01
          || rising.some((section) => insideEarthWall(landing.x, landing.z, section, actor.radius))) continue;
        const sweep = { from: actor.pose, to: landing, width: 2 * actor.radius, height: 0 };
        const occupied = occupants.some((other) => {
          const position = positions.get(other.id)!;
          return other.id !== actor.id && insideWall(position.x, position.z, sweep, other.radius);
        });
        if (occupied) continue;
        movements.push({ actorId: actor.id, dx, dz });
        positions.set(actor.id, landing);
        break;
      }
    }
    return { movements, terrain };
  }

  function advance(tick: number, actors: readonly Actor[]): EffectCue[] {
    const cues: EffectCue[] = [];
    fogClouds = fogClouds.filter((cloud) => cloud.expiresAt > tick);
    earthWalls = earthWalls.filter((wall) => {
      if (wall.expiresAt <= tick || (wall.solidAt === tick && overlapsActor(wall, actors))) {
        cues.push(wallBreak(wall, tick));
        return false;
      }
      return true;
    });
    return cues;
  }

  function apply(effects: readonly TerrainEffect[], tick: number, actors: readonly Actor[]): EffectCue[] {
    const cues: EffectCue[] = [];
    for (const effect of effects) {
      if (effect.kind === 'place-fog-cloud') {
        const { minX, maxX, minZ, maxZ } = base.bounds;
        const { x, z } = effect.center;
        if (!(x >= minX && x <= maxX && z >= minZ && z <= maxZ && effect.radius > 0 && effect.expiresAt > tick)
          || fogClouds.some((cloud) => cloud.id === effect.id)) continue;
        const center = ground(x, z);
        fogClouds = [...fogClouds, { id: effect.id, sourceId: effect.sourceId, center, radius: effect.radius, startedAt: tick, expiresAt: effect.expiresAt }];
        cues.push({ kind: 'fog-cloud', tick, sourceId: effect.sourceId, origin: center, radius: effect.radius, spell: 'fog-cloud' });
      } else if (effect.kind === 'raise-earth-wall') {
        const solidAt = Math.max(tick + 1, effect.solidAt);
        if (!(effect.expiresAt > solidAt && effect.height > 0) || earthWalls.some((wall) => wall.wallId === effect.id)
          || !canRaiseEarthWall(effect.from, effect.to, effect.width, actors, earthWalls)) continue;
        const sectionCount = Math.ceil(Math.hypot(effect.to.x - effect.from.x, effect.to.z - effect.from.z) / SECTION_LENGTH);
        const sections = Array.from({ length: sectionCount }, (_, index): EarthWallSegment => ({
          id: `${effect.id}:${index}`, wallId: effect.id, sourceId: effect.sourceId,
          from: along(effect.from, effect.to, index / sectionCount), to: along(effect.from, effect.to, (index + 1) / sectionCount),
          width: effect.width, height: effect.height, startedAt: tick, solidAt, expiresAt: effect.expiresAt,
          vitality: SECTION_VITALITY, maxVitality: SECTION_VITALITY,
        }));
        earthWalls = [...earthWalls, ...sections];
        cues.push({ kind: 'earth-wall-rise', tick, sourceId: effect.sourceId, origin: sections[0].from, target: sections.at(-1)!.to, spell: 'earth-wall' });
      } else {
        const wall = earthWalls.find((section) => section.id === effect.targetId && section.solidAt <= tick);
        if (!wall || !(effect.damage > 0)) continue;
        const vitality = wall.vitality - effect.damage;
        if (vitality > 0) {
          earthWalls = earthWalls.map((section) => section === wall ? { ...section, vitality } : section);
        } else {
          earthWalls = earthWalls.filter((section) => section !== wall);
          cues.push(wallBreak(wall, tick, effect.sourceId, effect.contact));
        }
      }
    }
    return cues;
  }

  return { snapshot, clearNewWalls, advance, apply };
}
