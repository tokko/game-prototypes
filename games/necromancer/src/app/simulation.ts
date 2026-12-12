import {
  COMMAND_RANGE, TICK_RATE,
  type Actor, type ActorAction, type ActorEffect, type ActorId, type BattleDomain, type BattlePresentation, type CommandOpportunity,
  type CommittedCue, type EffectCue, type MagicDomain, type MagicPresentation, type MeleeDomain, type MeleePresentation,
  type Movement, type PlayerInput, type Point, type RenderFrame, type Scenario, type Terrain, type TerrainEffect, type WorldView,
} from '../contracts';
import { createBattlefield, isTerrainEffect } from './battlefield';
import { resolveEffects } from './resolve';

export const STEP_SECONDS = 1 / TICK_RATE;
const WIZARD_SPEED = 5.3;

const clampUnit = (value: number) => Math.max(-1, Math.min(1, value));
const horizontalDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export function createSimulation(scenario: Scenario, battle: BattleDomain, melee: MeleeDomain, magic: MagicDomain) {
  const actors = new Map(scenario.actors.map((actor) => [actor.id, actor]));
  const battlefield = createBattlefield(scenario.terrain);
  let tick = 0;
  let player = scenario.player;
  let battleFrame: BattlePresentation = { companies: scenario.companies, actions: [] };
  let meleeFrame: MeleePresentation = { actions: [], stamina: 100, maxStamina: 100 };
  let magicFrame: MagicPresentation = { rituals: [], spirits: [] };
  let actions: readonly ActorAction[] = [];
  let cues: readonly CommittedCue[] = [];
  let outcome: RenderFrame['outcome'] = 'ongoing';
  let orderMessageUntil = 0;
  let spellMessageUntil = 0;

  function snapshot(): WorldView {
    const currentActors = [...actors.values()];
    return { tick, dt: STEP_SECONDS, player, ...battlefield.snapshot(tick, currentActors), actors: currentActors, companies: battleFrame.companies, actions };
  }

  function commandOpportunity(world: WorldView): CommandOpportunity | undefined {
    const offered = battle.command(world);
    const wizard = actors.get(player.actorId);
    const company = world.companies.find((current) => current.id === offered?.companyId);
    if (!offered || wizard?.life !== 'alive' || company?.team !== wizard.team) return;

    let nearest: Actor | undefined;
    let distance = COMMAND_RANGE;
    for (const memberId of company.memberIds) {
      const member = actors.get(memberId);
      if (member?.life !== 'alive') continue;
      const range = Math.hypot(player.pose.x - member.pose.x, player.pose.y - member.pose.y, player.pose.z - member.pose.z);
      if (range > distance || (nearest && range === distance && member.id > nearest.id)) continue;
      nearest = member;
      distance = range;
    }
    if (nearest) return { ...offered, distance, recipientId: nearest.id };
  }

  function frame(): RenderFrame {
    const world = snapshot();
    return { ...world, command: commandOpportunity(world), battle: battleFrame, melee: meleeFrame, magic: magicFrame, cues, outcome };
  }

  function publishCues(newCues: readonly EffectCue[]) {
    cues = [...cues.filter((cue) => tick - cue.tick < TICK_RATE * 4), ...newCues.map((cue, index) => ({ ...cue, id: `${tick}:${index}` }))];
  }

  function applyMovement(movements: readonly Movement[], force: boolean, terrain: Terrain) {
    const combined = new Map<ActorId, Movement>();
    for (const movement of movements) {
      const previous = combined.get(movement.actorId);
      combined.set(movement.actorId, {
        actorId: movement.actorId,
        dx: (previous?.dx ?? 0) + movement.dx,
        dz: (previous?.dz ?? 0) + movement.dz,
        yaw: movement.yaw ?? previous?.yaw,
      });
    }

    for (const movement of combined.values()) {
      const actor = actors.get(movement.actorId);
      if (!actor || actor.life === 'dead') continue;
      let multiplier = 1;
      if (!force) {
        for (const status of actor.statuses) {
          if (status.kind === 'rooted' || status.kind === 'staggered') multiplier = 0;
          if (status.kind === 'hastened') multiplier *= 1 + (status.strength ?? 0.25);
          if (status.kind === 'slowed') multiplier *= 1 - (status.strength ?? 0.3);
        }
        multiplier = Math.max(0, Math.min(2, multiplier));
      }
      const dx = movement.dx * multiplier;
      const dz = movement.dz * multiplier;
      let position: Point = actor.pose;
      if (dx || dz) {
        const clear = (candidate: Point) => {
          for (const other of actors.values()) {
            if (other.id === actor.id || other.life !== 'alive') continue;
            const after = horizontalDistance(candidate, other.pose);
            if (after < actor.radius + other.radius && after < horizontalDistance(actor.pose, other.pose)) return false;
          }
          return true;
        };
        for (const [x, z] of [[dx, dz], [dx, 0], [0, dz]]) {
          const candidate = terrain.moveCircle(actor.pose, x, z, actor.radius);
          if (clear(candidate) && (candidate.x !== actor.pose.x || candidate.z !== actor.pose.z)) {
            position = candidate;
            break;
          }
        }
      }
      actors.set(actor.id, { ...actor, pose: { ...position, yaw: movement.yaw ?? actor.pose.yaw } });
    }
    player = { ...player, pose: actors.get(player.actorId)!.pose };
  }

  function step(input: PlayerInput) {
    tick++;
    const lifecycleCues: EffectCue[] = [];
    for (const actor of actors.values()) {
      if (actor.life !== 'alive' || !actor.raised || actor.raised.expiresAt > tick) continue;
      actors.set(actor.id, { ...actor, life: 'dead', vitality: 0, statuses: [], corpseState: 'spent' });
      lifecycleCues.push({ kind: 'grave-muster-fade', tick, sourceId: actor.raised.casterId, targetId: actor.id, origin: actor.pose, spell: 'grave-muster' });
    }
    if (outcome !== 'ongoing') {
      if (input.camera) player = { ...player, camera: input.camera };
      publishCues(lifecycleCues);
      return;
    }

    for (const actor of actors.values()) {
      const statuses = actor.statuses.filter((status) => status.expiresAt > tick);
      if (actor.life === 'reanimated' && !statuses.some((status) => status.kind === 'reanimated')) {
        actors.set(actor.id, { ...actor, life: 'dead', vitality: 0, statuses: [] });
      } else if (statuses.length !== actor.statuses.length) {
        actors.set(actor.id, { ...actor, statuses });
      }
    }
    const clearance = battlefield.clearNewWalls(tick, [...actors.values()]);
    if (clearance?.movements.length) applyMovement(clearance.movements, true, clearance.terrain);
    const terrainCues = battlefield.advance(tick, [...actors.values()]);

    player = { ...player, camera: input.camera ?? player.camera };
    const movements: Movement[] = [];
    if (player.camera === 'first-person') {
      const yaw = player.pose.yaw + input.lookYaw;
      const pitch = Math.max(-1.43, Math.min(1.43, player.pitch + input.lookPitch));
      player = { ...player, pitch };
      const moveX = clampUnit(input.moveX);
      const moveZ = clampUnit(input.moveZ);
      const distance = WIZARD_SPEED * STEP_SECONDS / Math.max(1, Math.hypot(moveX, moveZ));
      movements.push({ actorId: player.actorId, dx: (Math.cos(yaw) * moveX + Math.sin(yaw) * moveZ) * distance, dz: (Math.cos(yaw) * moveZ - Math.sin(yaw) * moveX) * distance, yaw });
    }
    const previous = snapshot();
    movements.push(...(battle.movement?.(previous) ?? []), ...(melee.movement?.(previous) ?? []), ...(magic.movement?.(previous) ?? []));
    applyMovement(movements, false, previous.terrain);

    const moved = snapshot();
    const command = commandOpportunity(moved);
    const world = { ...moved, command };
    const { minX, maxX, minZ, maxZ } = world.terrain.bounds;
    const commands = input.commands?.filter((intent) => {
      if (command?.companyId !== intent.companyId || !command.orders.includes(intent.order)) return false;
      if (intent.order !== 'bombard' && intent.order !== 'salvo') return true;
      const aim = intent.aim;
      return aim !== undefined && aim.x >= minX && aim.x <= maxX && aim.z >= minZ && aim.z <= maxZ && Number.isFinite(aim.y);
    }) ?? [];
    const battleStep = battle.step(world, commands);
    const meleeStep = melee.step(world, input.melee ?? [], battleStep.meleeIntents);
    const magicStep = magic.step(world, input.spells ?? []);
    const actorEffects: ActorEffect[] = [];
    const terrainEffects: TerrainEffect[] = [];
    for (const effect of [...battleStep.effects, ...meleeStep.effects, ...magicStep.effects]) {
      if (isTerrainEffect(effect)) terrainEffects.push(effect);
      else actorEffects.push(effect);
    }
    terrainCues.push(...battlefield.apply(terrainEffects, tick, world.actors));
    const committedTerrain = terrainEffects.length ? battlefield.snapshot(tick, []).terrain : world.terrain;
    const { resolution, cues: resolvedCues, displacements } = resolveEffects(actors, actorEffects,
      [...battleStep.defenses, ...meleeStep.defenses, ...magicStep.defenses], tick, committedTerrain);
    if (displacements.length) applyMovement(displacements, true, committedTerrain);

    const resolved = { ...snapshot(), companies: battleStep.presentation.companies };
    const nextBattleFrame = battle.afterResolve?.(resolved, resolution) ?? battleStep.presentation;
    const orderMessage = nextBattleFrame.message ?? battleStep.presentation.message
      ?? (input.commands?.length && commands.length === 0 ? 'Order could not be issued' : undefined);
    if (orderMessage) orderMessageUntil = tick + 2 * TICK_RATE;
    battleFrame = { ...nextBattleFrame, message: orderMessage ?? (tick < orderMessageUntil ? battleFrame.message : undefined) };
    meleeFrame = melee.afterResolve?.(resolved, resolution) ?? meleeStep.presentation;
    const nextMagicFrame = magic.afterResolve?.(resolved, resolution) ?? magicStep.presentation;
    const spellMessage = nextMagicFrame.message ?? magicStep.presentation.message;
    if (spellMessage) spellMessageUntil = tick + 2 * TICK_RATE;
    magicFrame = { ...nextMagicFrame, message: spellMessage ?? (tick < spellMessageUntil ? magicFrame.message : undefined) };
    const combinedActions = new Map(battleFrame.actions.map((action) => [action.actorId, action]));
    for (const action of meleeFrame.actions) {
      if (action.phase !== 'idle' || !combinedActions.has(action.actorId)) combinedActions.set(action.actorId, action);
    }
    for (const actor of actors.values()) {
      if (actor.life === 'dead') combinedActions.delete(actor.id);
      else if (actor.life === 'reanimated') combinedActions.set(actor.id, { actorId: actor.id, phase: 'reanimated' });
      else if (actor.statuses.some((status) => status.kind === 'staggered')) combinedActions.set(actor.id, { actorId: actor.id, phase: 'staggered' });
    }
    actions = [...combinedActions.values()];
    const meleeCues = meleeStep.cues?.filter((cue) => cue.kind !== 'melee-hit') ?? [];
    publishCues([...(battleStep.cues ?? []), ...meleeCues, ...(magicStep.cues ?? []), ...resolvedCues, ...terrainCues, ...lifecycleCues]);

    function formed(team: Actor['team']): boolean {
      return battleFrame.companies.some((company) => company.team === team && !company.broken && company.memberIds.some((id) => actors.get(id)?.life === 'alive'));
    }
    if (actors.get(player.actorId)?.life === 'dead' || !formed('blue')) outcome = 'defeat';
    else if (!formed('red')) outcome = 'victory';
  }

  return { frame, step };
}
