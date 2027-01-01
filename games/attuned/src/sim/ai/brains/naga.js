// Ysra: feeds mana, soaks groups, hooks the strays, coils round the dangerous one and breaks casts.
import { along, byId, capsule, distance, facing, inShape, standing } from '../../targeting.js';
import { cast, companion, free, paced, pacing, party, ready, roleOf, share, spellAt, wolfOf } from './common.js';
import { standOff } from './ranged.js';

const [TIDEHOOK, RIPTIDE, COIL, POOL, POUR] = [1, 2, 3, 4, 'sig'];
const DANGER = { ritualist: 5, brute: 4, hexer: 3, magister: 3, reaver: 1, bowman: 1 };
const COIL_WALK = 9;
const SOAKS_FOR = ['storm', 'frost'];

/** Nobody is about to hit her hard, and enough of her is left to stand still. */
function safe({ ctx, a, foes }, victim) {
  if (share(a) < 0.45) return false;
  const heavy = [...ctx.state.tells.values()].some((t) => t.heavy && distance(a, byId(ctx, t.actorId) ?? a) < 5 &&
    t.actorId !== victim.id);
  return !heavy && !foes.some((f) => f !== victim && f.kind === 'brute' && distance(a, f) < 4.5);
}

/** Casters before all, above all one in the middle of a rite; then the brute. */
function prey({ ctx, a, foes }) {
  if (!ready(ctx, a, COIL)) return null;
  const score = (f) => (f.ritual ? 10 : 0) + (f.act && roleOf(ctx, f) === 'caster' ? 3 : 0) + (DANGER[f.kind] ?? 1);
  return foes.filter((f) => !f.hold && distance(a, f) < COIL_WALK && score(f) >= 3 && safe({ ctx, a, foes }, f))
    .sort((p, q) => score(q) - score(p))[0] ?? null;
}

/** While she holds: bite him, and let go only to save herself. */
function hold({ ctx, a }) {
  const victim = byId(ctx, a.hold.otherId);
  if (!victim || a.hold.phase === 'torn') return [];
  if (share(a) < 0.25) return [{ type: 'cast', slot: COIL, x: a.x, z: a.z, target: 0 }];
  return [
    { type: 'aim', x: victim.x, y: victim.y + victim.h * 0.6, z: victim.z, target: victim.id },
    { type: 'basic', on: true },
  ];
}

const dry = (ctx, a) => party(ctx).filter((p) => p !== a && p.mana < p.manaMax * ctx.data.actors.naga.ai.pourBelow)
  .sort((p, q) => (q.kind === 'wolf') - (p.kind === 'wolf'))[0];

/** The Pour runs until the other is full or she runs short herself. */
function guard({ ctx, a }) {
  if (a.act?.spell !== 'pour') return null;
  const to = byId(ctx, a.act.targetId);
  return !to || !standing(to) || to.mana >= to.manaMax * 0.95 || a.mana < 20 ? [{ type: 'castEnd', slot: POUR }] : [];
}

function focus(s) {
  const { ctx, a, leader, foes } = s;
  const aimed = leader !== a && byId(ctx, leader.sim.aim?.target);
  if (aimed && foes.includes(aimed)) return aimed;
  return foes.reduce((best, f) => (!best || distance(a, f) < distance(a, best) ? f : best), null);
}

/** The lane of a Riptide that catches the most. */
function wave({ ctx, a, foes }) {
  const spell = spellAt(ctx, a, RIPTIDE);
  let best = null;
  for (const f of foes) {
    if (distance(a, f) > spell.range) continue;
    const lane = capsule(a, along(a, facing(a, f), spell.range), spell.args.w / 2);
    const caught = inShape(foes, lane).filter((v) => free(ctx, v) && !v.statuses.some((x) => x.id === 'soaked')).length;
    if (!best || caught > best.caught) best = { f, caught };
  }
  return best;
}

function spell(s) {
  const { ctx, a, foe, foes } = s;
  const thirsty = a.mana > a.manaMax * 0.4 && dry(ctx, a);
  if (thirsty) {
    const pour = cast(ctx, a, POUR, thirsty);
    if (pour) return pour;
  }
  if (!foe || pacing(ctx, a)) return null;
  const victim = prey(s);
  if (victim) {
    const coil = cast(ctx, a, COIL, victim);
    if (coil) return paced(ctx, a, 0.5, coil);
  }
  // The wolf's fire would only boil his target dry.
  const wolf = wolfOf(ctx);
  const wet = (f) => free(ctx, f) && !(wolf?.element === 'fire' && f.id === wolf.sim.aim?.target);
  const group = wave(s);
  if (group && group.caught >= 2) {
    const tide = cast(ctx, a, RIPTIDE, group.f);
    if (tide) return paced(ctx, a, 1, tide);
  }
  const stray = foes.filter((f) => wet(f) && !f.hold && distance(a, f) > 4.5 &&
    (roleOf(ctx, f) !== 'melee' || (wolf && distance(wolf, f) > 7)))
    .sort((p, q) => (DANGER[q.kind] ?? 1) - (DANGER[p.kind] ?? 1))[0] ?? (wet(foe) && distance(a, foe) > 5 ? foe : null);
  // Wet is what storm forks through and frost freezes at once: his target before any stray.
  const marked = SOAKS_FOR.includes(wolf?.element) && foes.find((f) => f.id === wolf.sim.aim?.target && wet(f) &&
    !f.statuses.some((x) => x.id === 'soaked'));
  if (marked) {
    const hook = cast(ctx, a, TIDEHOOK, marked);
    if (hook) return paced(ctx, a, 1, hook);
  }
  if (stray) {
    const hook = cast(ctx, a, TIDEHOOK, stray);
    if (hook) return paced(ctx, a, 1, hook);
  }
  const still = wolf && wolf.speed < 0.5 && distance(a, wolf) <= spellAt(ctx, a, POOL).range;
  if (still) {
    const pool = cast(ctx, a, POOL, wolf);
    if (pool) return paced(ctx, a, 1, pool);
  }
  if (group?.caught) {
    const tide = a.mana > a.manaMax * 0.5 && cast(ctx, a, RIPTIDE, group.f);
    if (tide) return paced(ctx, a, 1, tide);
  }
  return null;
}

/** She walks up to the one she means to coil, and otherwise keeps her distance. */
function stand(s) {
  const { ctx, a } = s;
  const victim = prey(s);
  if (victim && (victim.ritual || victim.kind === 'brute' || roleOf(ctx, victim) === 'caster') && a.mana > 25) return victim;
  return standOff(s, ctx.data.actors.naga.ai.keep, -1);
}

export const naga = companion({ guard, hold, focus, spell, stand });
