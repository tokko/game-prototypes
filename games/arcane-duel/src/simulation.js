import { createIntent, hasOpportunity } from './contracts.js';

/**
 * Run one frame with the three explicitly supplied gameplay domains.
 * Both fighters' attacks are collected before wounds or terminal outcomes resolve.
 * Domain modules export the named functions recorded in reference/domain-interfaces.md.
 */
export function stepWorld(world, heroIntent, realDelta, domains) {
  if (world.phase === 'ended') return world;
  const realDt = Math.max(0, Math.min(Number.isFinite(realDelta) ? realDelta : 0, 1 / 30));
  world.realTime += realDt;
  world.timeScale = hasOpportunity(world, world.fighters.hero) ? 0.28 : 1;
  world.dt = realDt * world.timeScale;
  world.time += world.dt;
  world.frame += 1;
  world.events = [];
  world.impacts = [];

  const intents = {
    hero: createIntent(heroIntent),
    enemy: createIntent(domains.life.chooseEnemyIntent(world, world.dt)),
  };
  // A finishing duel keeps already committed motion, projectiles and bleeding alive.
  if (world.phase === 'settling') {
    for (const id of ['hero', 'enemy']) intents[id] = createIntent();
  }

  domains.melee.update(world, intents, world.dt);
  domains.magic.update(world, intents, world.dt);

  const penetrating = [];
  for (const impact of world.impacts) {
    const throughWard = domains.magic.defend(world, impact);
    if (!throughWard) continue;
    const throughGuard = domains.melee.defend(world, throughWard);
    if (throughGuard) penetrating.push(throughGuard);
  }
  domains.life.resolveImpacts(world, penetrating);
  domains.life.update(world, world.dt);
  domains.life.finish(world, intents);
  return world;
}
