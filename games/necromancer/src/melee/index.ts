import type {
  Actor,
  ActorAction,
  Defense,
  Effect,
  Facing,
  MeleeDomain,
  MeleeIntent,
  MeleePresentation,
  Point,
  Resolution,
  Scenario,
  SoldierMeleeIntent,
  WorldView,
} from '../contracts';

const MAX_STAMINA = 100;
const TAU = Math.PI * 2;

type Phase = 'idle' | 'windup' | 'active' | 'recovery' | 'guard' | 'parry' | 'dodge';
interface FighterState {
  phase: Phase;
  direction: Facing;
  startedAt: number;
  until: number;
  stamina: number;
  swing: number;
  hitThisSwing: boolean;
  targetId?: string;
}

const phaseTicks: Record<Phase, number> = {
  idle: 0,
  windup: 6,
  active: 5,
  recovery: 15,
  guard: 0,
  parry: 7,
  dodge: 10,
};

const costs: Record<'attack' | 'guard' | 'parry' | 'dodge', number> = {
  attack: 24,
  guard: 8,
  parry: 14,
  dodge: 20,
};

function fighter(): FighterState {
  return { phase: 'idle', direction: 'thrust', startedAt: 0, until: 0, stamina: MAX_STAMINA, swing: 0, hitThisSwing: false };
}

function distanceSquared(a: Point, b: Point): number {
  const x = a.x - b.x;
  const z = a.z - b.z;
  return x * x + z * z;
}

function angleDelta(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return Math.abs(d);
}

function yawTo(from: Point, to: Point): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

function position(actor: Actor, at: number): Point {
  return { x: actor.pose.x, y: at, z: actor.pose.z };
}

function status(actor: Actor, kind: Actor['statuses'][number]['kind'], tick: number): boolean {
  return actor.statuses.some((entry) => entry.kind === kind && entry.expiresAt > tick);
}

function isAlive(actor: Actor): boolean {
  return actor.life === 'alive' && actor.vitality > 0;
}

function attackReach(actor: Actor): number {
  return actor.role === 'cavalry' ? 2.05 : actor.role === 'wizard' ? 1.72 : 1.52;
}

function attackArc(direction: Facing): number {
  return direction === 'thrust' ? 0.48 : direction === 'high' ? 0.9 : 1.12;
}

function pickTarget(actor: Actor, world: WorldView, facing: number, direction: Facing, requested?: string): Actor | undefined {
  const candidates = world.actors.filter((other) => {
    if (other.id === actor.id || other.team === actor.team || !isAlive(other)) return false;
    if (requested && other.id !== requested) return false;
    const d2 = distanceSquared(actor.pose, other.pose);
    const reach = attackReach(actor) + other.radius;
    if (d2 > reach * reach || angleDelta(yawTo(actor.pose, other.pose), facing) > attackArc(direction)) return false;
    const origin = position(actor, actor.pose.y + 1.05);
    const contact = position(other, other.pose.y + Math.min(1.05, other.radius + 0.48));
    return world.terrain.lineOfSight(origin, contact);
  });
  return candidates.sort((a, b) => distanceSquared(actor.pose, a.pose) - distanceSquared(actor.pose, b.pose) || a.id.localeCompare(b.id))[0];
}

function weaponDamage(actor: Actor, tick: number): number {
  const empowered = actor.statuses.find((entry) => entry.kind === 'empowered' && entry.expiresAt > tick);
  const weakened = actor.statuses.find((entry) => entry.kind === 'weakened' && entry.expiresAt > tick);
  const empowerment = Math.min(1, Math.max(0, empowered?.strength ?? (empowered ? 1 : 0)));
  const weakness = Math.min(1, Math.max(0, weakened?.strength ?? (weakened ? 1 : 0)));
  return (actor.role === 'wizard' ? 22 : 13) * (1 + 0.25 * empowerment) * (1 - 0.25 * weakness);
}

function action(actorId: string, state: FighterState, tick: number): ActorAction {
  const phase = state.phase === 'guard' || state.phase === 'parry' || state.phase === 'dodge'
    ? state.phase
    : state.phase;
  return {
    actorId,
    phase: phase === 'idle' ? 'idle' : phase,
    direction: state.direction,
    progress: phase === 'idle' || phase === 'guard' ? undefined : Math.max(0, Math.min(1, (tick - state.startedAt) / Math.max(1, phaseTicks[phase]))),
    targetId: state.targetId,
  };
}

export function createMelee(_scenario: Scenario): MeleeDomain {
  const states = new Map<string, FighterState>();
  const ensure = (id: string) => {
    let state = states.get(id);
    if (!state) {
      state = fighter();
      states.set(id, state);
    }
    return state;
  };
  let latestPresentation: MeleePresentation = { actions: [], stamina: MAX_STAMINA, maxStamina: MAX_STAMINA };

  return {
    movement(world) {
      const state = states.get(world.player.actorId);
      const player = world.actors.find((actor) => actor.id === world.player.actorId);
      if (!state || state.phase !== 'dodge' || !player || status(player, 'rooted', world.tick) || status(player, 'staggered', world.tick)) return [];
      const lateral = state.direction === 'left' ? -1 : state.direction === 'right' ? 1 : 0;
      const longitudinal = lateral === 0 ? -1 : 0;
      const yaw = player.pose.yaw;
      const dx = (lateral * Math.cos(yaw) + longitudinal * Math.sin(yaw)) * 0.09;
      const dz = (-lateral * Math.sin(yaw) + longitudinal * Math.cos(yaw)) * 0.09;
      const destination = world.terrain.moveCircle(player.pose, dx, dz, player.radius);
      return [{ actorId: player.id, dx: destination.x - player.pose.x, dz: destination.z - player.pose.z }];
    },
    step(world, intents, soldiers = []) {
      const effects: Effect[] = [];
      const defenses: Defense[] = [];
      const byId = new Map(world.actors.map((actor) => [actor.id, actor]));
      const requests = new Map<string, { intent: MeleeIntent; targetId?: string }>();
      for (const intent of intents) requests.set(world.player.actorId, { intent });
      for (const soldier of soldiers) requests.set(soldier.actorId, { intent: soldier, targetId: soldier.targetId });
      const activeIds = new Set<string>([...states.keys(), world.player.actorId, ...soldiers.map((entry) => entry.actorId)]);

      for (const id of activeIds) {
        const actor = byId.get(id);
        if (!actor || !isAlive(actor)) {
          states.delete(id);
          continue;
        }
        const state = ensure(id);
        const request = requests.get(id);
        const intent = request?.intent;
        const staggered = status(actor, 'staggered', world.tick);
        const rooted = status(actor, 'rooted', world.tick);

        if (state.phase !== 'idle' && world.tick >= state.until && state.phase !== 'guard') {
          if (state.phase === 'windup') {
            state.phase = 'active';
            state.startedAt = world.tick;
            state.until = world.tick + phaseTicks.active;
            state.hitThisSwing = false;
          } else if (state.phase === 'active') {
            state.phase = 'recovery';
            state.startedAt = world.tick;
            state.until = world.tick + phaseTicks.recovery;
          } else {
            state.phase = 'idle';
            state.targetId = undefined;
          }
        }

        if (staggered) {
          state.phase = 'idle';
          state.until = world.tick;
          state.targetId = undefined;
        }

        if (state.phase === 'idle' && state.stamina < MAX_STAMINA) {
          state.stamina = Math.min(MAX_STAMINA, state.stamina + (rooted ? 0.6 : 1.1));
        }

        if (id !== world.player.actorId && state.phase === 'guard' && intent?.action !== 'guard') {
          state.phase = 'idle';
          state.until = world.tick;
        }

        if (intent && !staggered) {
          if (intent.action === 'release-guard' && state.phase === 'guard') {
            state.phase = 'idle';
            state.until = world.tick;
          } else if (intent.action === 'guard' && state.phase === 'idle' && state.stamina >= costs.guard) {
            state.direction = intent.direction;
            state.phase = 'guard';
            state.startedAt = world.tick;
          } else if (intent.action !== 'guard' && state.phase === 'guard') {
            state.phase = 'idle';
          }

          if (intent.action === 'attack' && state.phase === 'idle' && state.stamina >= costs.attack) {
            state.stamina -= costs.attack;
            state.direction = intent.direction;
            state.phase = 'windup';
            state.startedAt = world.tick;
            state.until = world.tick + phaseTicks.windup;
            state.swing += 1;
            state.hitThisSwing = false;
            state.targetId = request?.targetId;
          } else if (intent.action === 'parry' && state.phase === 'idle' && state.stamina >= costs.parry) {
            state.stamina -= costs.parry;
            state.direction = intent.direction;
            state.phase = 'parry';
            state.startedAt = world.tick;
            state.until = world.tick + phaseTicks.parry;
          } else if (intent.action === 'dodge' && state.phase === 'idle' && state.stamina >= costs.dodge) {
            state.stamina -= costs.dodge;
            state.direction = intent.direction;
            state.phase = 'dodge';
            state.startedAt = world.tick;
            state.until = world.tick + phaseTicks.dodge;
          }
        }

        if (state.phase === 'guard' || state.phase === 'parry') {
          defenses.push({
            id: `melee-defense:${id}:${world.tick}`,
            targetId: id,
            kind: state.phase,
            direction: state.direction,
            yaw: actor.pose.yaw,
            arc: state.phase === 'parry' ? 0.62 : 0.95,
            strength: state.phase === 'parry' ? 1 : 0.58,
            impacts: ['melee', 'cavalry'],
            singleUse: state.phase === 'parry',
            uses: state.phase === 'guard' ? Math.floor(state.stamina / costs.guard) : undefined,
            counterStaggerTicks: state.phase === 'parry' ? 8 : undefined,
          });
        } else if (state.phase === 'dodge') {
          defenses.push({ id: `melee-defense:${id}:${world.tick}`, targetId: id, kind: 'dodge', strength: 1, impacts: ['melee', 'cavalry'], singleUse: true });
        }

        if (state.phase === 'active' && !state.hitThisSwing) {
          const target = pickTarget(actor, world, actor.pose.yaw, state.direction, state.targetId);
          state.hitThisSwing = true;
          if (target) {
            const origin = position(actor, actor.pose.y + 1.05);
            const contact = position(target, target.pose.y + Math.min(1.05, target.radius + 0.48));
            effects.push({
              kind: 'impact',
              id: `melee:${id}:${state.swing}`,
              sourceId: id,
              targetId: target.id,
              impactKind: 'melee',
              damage: weaponDamage(actor, world.tick),
              origin,
              contact,
              direction: state.direction,
              staggerTicks: status(target, 'weakened', world.tick) || status(target, 'slowed', world.tick) ? 20 : 12,
            });
          }
        }
      }

      const allActions = [...states.entries()].flatMap(([actorId, state]) => {
        const actor = byId.get(actorId);
        return actor && isAlive(actor) ? [action(actorId, state, world.tick)] : [];
      });
      const playerStamina = ensure(world.player.actorId).stamina;
      latestPresentation = { actions: allActions, stamina: playerStamina, maxStamina: MAX_STAMINA };
      return { effects, defenses, presentation: latestPresentation };
    },
    afterResolve(_world, resolution: Resolution) {
      for (const impact of resolution.impacts) {
        if (impact.defense?.kind !== 'guard') continue;
        const state = states.get(impact.impact.targetId);
        if (state) state.stamina = Math.max(0, state.stamina - costs.guard);
      }
      latestPresentation = {
        ...latestPresentation,
        stamina: states.get(_world.player.actorId)?.stamina ?? MAX_STAMINA,
      };
      return latestPresentation;
    },
  };
}
