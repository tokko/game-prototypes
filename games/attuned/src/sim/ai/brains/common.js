// What the three companions share: the spells they may cast and the order in which one decision is
// taken. A role says what it casts and where it would rather stand; walk.js gets it there.
import { spellFor } from '../../actors.js';
import { byId, distance, standing } from '../../targeting.js';
import { ready, sees } from '../slice.js';
import { ahead, around, catchUp, dodge, outOfTheWay, party, station, step, trail } from './walk.js';

export { party, ready };

const SIGHT = 30;
// How long a walk the player ordered is respected once there is nothing to fight, and how far he may go.
const STAY = 6;
const LEASH = 20;

export const spellAt = (ctx, a, slot) => ctx.data.spells[spellFor(ctx, a, slot)];
export const wolfOf = (ctx) => ctx.state.actors.find((p) => p.kind === 'wolf');
export const roleOf = (ctx, o) => ctx.data.actors[o.kind].ai.role;
export const share = (o) => o.hp / o.hpMax;

/** Untouched by the wolf: a companion's hit would eat the prime he has just laid. */
export function free(ctx, foe) {
  const wolf = wolfOf(ctx)?.id;
  return !foe.statuses.some((s) => ctx.data.statuses[s.id].prime && s.owner === wolf);
}

/** Cast commands for a slot at a body or a point, or null where the spell would be refused. */
export function cast(ctx, a, slot, at, { hold = false, yaw } = {}) {
  if (!ready(ctx, a, slot)) return null;
  const spell = spellAt(ctx, a, slot);
  const aim = { x: at.x, z: at.z, target: at.id ?? 0 };
  if (yaw !== undefined) aim.yaw = yaw;
  if (!ctx.kinds[spell.kind].plan(ctx, a, spell, aim).ok) return null;
  const out = [{ type: 'cast', slot, ...aim }];
  if (spell.input === 'hold' && spell.kind !== 'tether' && !hold) out.push({ type: 'castEnd', slot });
  return out;
}

/** The ward between blows: charged while there is something to fight and nobody close enough to hit. */
function wardUp(ctx, a, foes) {
  const { ward } = a;
  const calm = !foes.some((f) => roleOf(ctx, f) === 'melee' && distance(a, f) < 4) && !dodge(ctx, a);
  if (ward.committing) return ward.v >= ward.max || a.mana < 5 || !calm ? [{ type: 'ward', on: false }] : [];
  const worth = foes.length && ward.v < ward.max / 2 && a.mana > a.manaMax * 0.6 && ctx.time >= ward.lockUntil;
  return worth && calm && !a.act && !a.hold ? [{ type: 'ward', on: true }] : [];
}

/** The spot he was ordered to: kept through a fight, and a while after, unless the leader leaves. */
function postOf(ctx, a, leader, foes) {
  const { post } = a.sim.brain;
  if (!post) return null;
  if (foes.length) post.t = ctx.time;
  if (ctx.time - post.t <= STAY && distance(leader, post) <= LEASH) return post;
  a.sim.brain.post = null;
  return null;
}

/**
 * `role`: `guard(s)` may answer a threat at once; `hold(s)` runs while she holds somebody;
 * `focus(s)` picks whom to go for; `spell(s)` returns cast commands; `stand(s)` a place.
 */
export const companion = (role) => ({
  think(ctx, a) {
    const leader = byId(ctx, ctx.state.controlled);
    // Orders of the player come first; one to hold a place still lets him fight from it.
    const held = a.orders[0]?.kind === 'hold';
    if (!leader) return [];
    const order = a.orders[0];
    if (order?.kind === 'move') a.sim.brain.post = { x: order.x, z: order.z, t: ctx.time };
    const foes = ctx.state.actors.filter((f) => f.side === 'ashen' && f.engaged && standing(f) && distance(a, f) <= SIGHT);
    const s = { ctx, a, leader, foes, held };
    a.sim.brain.since = foes.length ? a.sim.brain.since ?? ctx.time : null;
    // An order to attack leaves the Bulwark his to raise; every other order is all he does.
    if (order && !held) return order.kind === 'attack' && a.kind === 'minotaur' ? role.guard(s) ?? [] : [];
    if (a.hold?.role === 'holder') return role.hold(s);
    if (a.hold) return [];
    const out = [];
    const urgent = role.guard?.(s);
    if (a.act?.phase === 'hold') return urgent ?? [];
    catchUp(ctx, a, leader);

    const foe = foes.length ? role.focus(s) : null;
    const reach = ctx.data.spells[ctx.data.actors[a.kind].basic].range;
    const near = !!foe && distance(a, foe) <= reach * 0.85 + foe.r && sees(ctx, a, foe);
    if (foe) {
      out.push({ type: 'aim', x: foe.x, y: foe.y + foe.h * 0.6, z: foe.z, target: foe.id }, { type: 'basic', on: near });
    } else if (a.sim.basicOn) out.push({ type: 'basic', on: false });

    const danger = dodge(ctx, a);
    let casts = urgent;
    if (!casts && !danger && !a.act && !a.ward.committing) casts = role.spell({ ...s, foe });

    // With the leader standing and nothing to fight, whoever cannot get to her place stays where she is.
    const { brain } = a.sim;
    brain.hurry = !foes.length && distance(a, leader) > (brain.hurry ? 6 : 8);
    const still = !foes.length && !(leader.speed > 0.3) && distance(a, leader) < 7;
    brain.waited = still ? brain.waited ?? ctx.time : null;
    // Nobody takes her place on the march before the leader has set out.
    ctx.state.setOut ||= leader.speed > 0.3 || foes.length > 0;
    let goal = danger;
    if (!goal && !held && ctx.state.setOut && !(still && ctx.time - brain.waited > 3)) {
      const post = postOf(ctx, a, leader, foes);
      goal = post ?? role.stand?.({ ...s, foe }) ?? station(ctx, a, leader);
      if (!foes.length) goal = !post && ahead(ctx, a, leader, goal) ? null : around(ctx, a, leader, goal);
      if (!post) goal = outOfTheWay(ctx, a, leader) ?? goal;
    }
    if (!foes.length) trail(ctx, leader);
    if (!held || danger) out.push(step(ctx, a, goal));
    if (casts) {
      // The ward being charged gives way to the spell.
      if (a.ward.committing) out.push({ type: 'ward', on: false });
      out.push(...casts);
    } else out.push(...wardUp(ctx, a, foes));
    return out;
  },
});

/** Not again for `gap` seconds: spells come one after another, not in a heap. */
export function paced(ctx, a, gap, commands) {
  if (commands) a.sim.brain.next = ctx.time + gap;
  return commands;
}

export const pacing = (ctx, a) => ctx.time < (a.sim.brain.next ?? 0);

