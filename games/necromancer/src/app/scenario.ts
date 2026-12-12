import type { Actor, ActorRole, Company, CompanyKind, Footprint, Point, Pose, Scenario, Terrain, Team, WallSegment } from '../contracts';
import { insideWall, sweepCircle } from './battlefield';

function heightAt(x: number, z: number): number {
  const ridge = 5.5 * Math.exp(-(((x - 23) / 16) ** 2 + ((z - 34) / 16) ** 2));
  const westSlope = 1.8 * Math.exp(-(((x + 39) / 27) ** 2 + ((z - 27) / 23) ** 2));
  const hollow = 0.38 * Math.exp(-(((x + 2) / 19) ** 2 + (z / 9) ** 2));
  return ridge + westSlope - hollow + 0.11 * Math.sin(x * 0.16 + z * 0.09) + 0.08 * Math.cos(z * 0.31 - x * 0.17);
}

function ground(x: number, z: number): Point {
  return { x, y: heightAt(x, z), z };
}

const bounds = { minX: -48, maxX: 48, minZ: -35, maxZ: 56 };
const walls: readonly WallSegment[] = [
  { from: ground(-31, -2), to: ground(-19, 0), width: 0.68, height: 0.86 },
  { from: ground(-18, 0.15), to: ground(-1.5, 2.4), width: 0.68, height: 0.85 },
  { from: ground(4, 3.5), to: ground(15, 5.6), width: 0.72, height: 0.94 },
  { from: ground(16.6, 5.9), to: ground(26, 7.5), width: 0.72, height: 0.82 },
  { from: ground(26, 7.5), to: ground(34, 10.6), width: 0.72, height: 0.8 },
];
const chapel: Footprint = { center: ground(20, 32), width: 7.8, depth: 10.5, height: 6.4, yaw: 0.27 };
const trees = [ground(-35, 9), ground(-42, 22), ground(-26, 33), ground(9, 35), ground(34, 33), ground(36, 19), ground(-12, 43), ground(41, 44), ground(5.8, -11.4)];

function insideChapel(x: number, z: number, radius: number): boolean {
  const offsetX = x - chapel.center.x;
  const offsetZ = z - chapel.center.z;
  const localX = Math.cos(chapel.yaw) * offsetX - Math.sin(chapel.yaw) * offsetZ;
  const localZ = Math.sin(chapel.yaw) * offsetX + Math.cos(chapel.yaw) * offsetZ;
  return Math.abs(localX) <= chapel.width / 2 + radius && Math.abs(localZ) <= chapel.depth / 2 + radius;
}

function walkable(x: number, z: number, radius = 0): boolean {
  return x >= bounds.minX + radius && x <= bounds.maxX - radius && z >= bounds.minZ + radius && z <= bounds.maxZ - radius
    && !insideChapel(x, z, radius)
    && !walls.some((wall) => insideWall(x, z, wall, radius))
    && !trees.some((tree) => Math.hypot(tree.x - x, tree.z - z) < radius + 0.28);
}

function raycast(from: Point, to: Point): Point | undefined {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const slices = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.25));
  for (let index = 1; index <= slices; index++) {
    const t = index / slices;
    const x = from.x + dx * t;
    const y = from.y + dy * t;
    const z = from.z + dz * t;
    const floor = heightAt(x, z);
    if (y <= floor) return { x, y: floor, z };
    if (insideChapel(x, z, 0) && y <= chapel.center.y + chapel.height) return { x, y, z };
    if (walls.some((wall) => y <= floor + wall.height && insideWall(x, z, wall, 0))) return { x, y, z };
    if (trees.some((tree) => y < tree.y + 3.2 && Math.hypot(tree.x - x, tree.z - z) < 0.28)) return { x, y, z };
  }
}

const terrain: Terrain = {
  bounds, walls, chapel, trees, heightAt, walkable, raycast,
  moveCircle: (from, dx, dz, radius) => sweepCircle(from, dx, dz, radius, heightAt, walkable),
  lineOfSight: (from, to) => !raycast(from, to),
};

function at(x: number, z: number, yaw: number): Pose {
  return { ...ground(x, z), yaw };
}

export function createScenario(): Scenario {
  const actors: Actor[] = [];
  const companies: Company[] = [];

  function addActor(id: string, team: Team, role: ActorRole, pose: Pose, companyId?: string, life: Actor['life'] = 'alive'): Actor {
    const maxVitality = role === 'wizard' ? 120 : role === 'cavalry' ? 88 : role === 'sergeant' ? 66 : 58;
    const actor: Actor = { id, team, role, pose, companyId, life, maxVitality, vitality: life === 'alive' ? maxVitality : 0, radius: role === 'cavalry' ? 0.66 : 0.36, statuses: [] };
    actors.push(actor);
    return actor;
  }

  function addCompany(id: string, name: string, team: Team, kind: CompanyKind, anchor: Pose, count: number, files: number, leaderOffset: [number, number]) {
    const yaw = anchor.yaw;
    const localPose = (across: number, forward: number) => at(anchor.x + Math.cos(yaw) * across + Math.sin(yaw) * forward, anchor.z - Math.sin(yaw) * across + Math.cos(yaw) * forward, yaw);
    const leaderId = `${id}-leader`;
    const memberIds = [leaderId];
    const spacing = kind === 'cavalry' ? 2.7 : kind === 'artillery' ? 1.35 : 1.9;
    const role: ActorRole = kind === 'artillery' ? 'gunner' : kind;
    addActor(leaderId, team, kind === 'infantry' ? 'sergeant' : role, localPose(...leaderOffset), id);
    for (let index = 0; index < count - 1; index++) {
      const memberId = `${id}-${index + 1}`;
      memberIds.push(memberId);
      const rank = Math.floor(index / files);
      const across = (index % files - (files - 1) / 2 + (rank % 2) * 0.44) * spacing;
      addActor(memberId, team, role, localPose(across, -rank * spacing), id);
    }
    const order = team === 'blue' && kind === 'infantry' ? 'fire-at-will' : 'hold';
    companies.push({ id, name, team, kind, anchor, memberIds, leaderId, cohesion: 1, formation: 'line', spacing: 'tight', order, broken: false });
  }

  const wizard = addActor('wizard', 'blue', 'wizard', at(-1.5, -15, 0.21));
  addCompany('blue-line', 'Blue Line', 'blue', 'infantry', at(6.7, -10.1, -0.16), 17, 8, [-7.3, -2.25]);
  addCompany('blue-battery', 'Blue Battery', 'blue', 'artillery', at(-14.5, -13.2, 0.2), 4, 3, [0, -1.5]);
  addCompany('blue-horse', 'Blue Horse', 'blue', 'cavalry', at(19.4, -12.3, -0.2), 6, 5, [-3.7, -2]);
  addCompany('red-line', 'Red Line', 'red', 'infantry', at(-0.1, 15.4, Math.PI + 0.05), 21, 10, [-1, 1.6]);
  addCompany('red-battery', 'Red Battery', 'red', 'artillery', at(12.8, 24.4, Math.PI + 0.34), 4, 3, [0, -1.5]);
  addCompany('red-horse', 'Red Horse', 'red', 'cavalry', at(-20.8, 20.5, Math.PI - 0.31), 6, 5, [-3.7, -2]);
  addCompany('red-pickets', 'Red Pickets', 'red', 'infantry', at(6.9, 9.1, Math.PI + 0.41), 4, 3, [1, 1.2]);
  addActor('fallen-picket-1', 'red', 'infantry', at(-2, 4.3, 1.7), undefined, 'dead');
  addActor('fallen-picket-2', 'red', 'infantry', at(8.1, 6.2, -0.7), undefined, 'dead');

  return { terrain, actors, companies, player: { actorId: wizard.id, pose: wizard.pose, camera: 'first-person', pitch: 0.015 } };
}
