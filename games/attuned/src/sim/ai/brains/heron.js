// Hernshaw: the fallen first, then whoever is below half, and otherwise both sides of her coin.
import { byId, distance } from '../../targeting.js';
import { cast, companion, free, paced, pacing, party, ready, roleOf, share, spellAt, wolfOf } from './common.js';
import { standOff } from './ranged.js';

const [PINIONS, REEDBED, STILLPOINT, MOULT, CROSSING] = [1, 2, 3, 4, 'sig'];
const TOP_UP = 0.85;

const fallen = (ctx) => ctx.state.actors.find((p) => p.side === 'party' && p.down);
const risable = (ctx, a) => ctx.time - a.sim.revivedAt >= ctx.data.spells.crossing.args.reviveCd && ready(ctx, a, CROSSING);
const weakest = (list) => list.reduce((best, p) => (!best || share(p) < share(best) ? p : best), null);

/** The point among `list` with the most of the list around it. */
const thickest = (list, r) => list.map((p) => ({ p, n: list.filter((o) => distance(o, p) <= r).length }))
  .sort((u, v) => v.n - u.n)[0];

function raise(s) {
  const { ctx, a } = s;
  const down = fallen(ctx);
  if (!down || !risable(ctx, a)) return null;
  return distance(a, down) <= spellAt(ctx, a, CROSSING).range ? cast(ctx, a, CROSSING, down) : null;
}

/** The fallen and the badly hurt do not wait their turn. */
function guard(s) {
  const { ctx, a } = s;
  if (a.act) return null;
  const up = raise(s);
  if (up) return up;
  const hurt = weakest(party(ctx));
  if (!hurt || share(hurt) >= ctx.data.actors.heron.ai.healBelow) return null;
  // Stillpoint is held where nothing is coming for her, for the greater mending.
  const calm = !s.foes.some((f) => roleOf(ctx, f) === 'melee' && distance(a, f) < 5);
  return cast(ctx, a, MOULT, hurt) ?? cast(ctx, a, STILLPOINT, hurt, { hold: calm }) ??
    cast(ctx, a, PINIONS, hurt) ?? cast(ctx, a, REEDBED, hurt);
}

function focus({ ctx, a, leader, foes }) {
  const aimed = leader !== a && byId(ctx, leader.sim.aim?.target);
  const open = foes.filter((f) => free(ctx, f));
  return weakest(open) ?? (aimed && foes.includes(aimed) ? aimed : foes[0]);
}

function mend(s) {
  const { ctx, a } = s;
  const friends = party(ctx).filter((p) => share(p) < TOP_UP);
  if (!friends.length) return null;
  const hurt = weakest(friends);
  const bed = thickest(friends, spellAt(ctx, a, REEDBED).args.r);
  if (bed.n > 1) {
    const reeds = cast(ctx, a, REEDBED, bed.p);
    if (reeds) return reeds;
  }
  // The feathers fly on past a friend: not while the wolf's prime stands close behind him.
  const spends = s.foes.some((f) => !free(ctx, f) && distance(f, hurt) < 6);
  return (spends ? null : cast(ctx, a, PINIONS, hurt)) ?? (share(hurt) < 0.65 ? cast(ctx, a, MOULT, hurt) : null);
}

function wither(s) {
  const { ctx, a, foes } = s;
  const open = foes.filter((f) => free(ctx, f));
  if (!open.length) return null;
  const dying = weakest(open);
  if (share(dying) < 0.4) {
    const still = cast(ctx, a, STILLPOINT, dying, { hold: true });
    if (still) return still;
  }
  const bed = thickest(open, spellAt(ctx, a, REEDBED).args.r);
  if (bed.n > 1 || bed.p.kind === 'brute') {
    const reeds = cast(ctx, a, REEDBED, bed.p);
    if (reeds) return reeds;
  }
  // Withered, whatever the wolf hits next reacts: his target, unless another is nearly gone.
  const { range } = spellAt(ctx, a, PINIONS);
  const his = open.find((f) => f.id === wolfOf(ctx)?.sim.aim?.target);
  const target = [share(dying) < 0.4 ? dying : his, dying, ...open].find((f) => f && distance(a, f) <= range);
  return target ? cast(ctx, a, PINIONS, target) : null;
}

function spell(s) {
  const { ctx, a, foes, held } = s;
  if (pacing(ctx, a)) return null;
  // A blade at her throat: over and past it.
  const blade = foes.find((f) => roleOf(ctx, f) === 'melee' && distance(a, f) < 2.8);
  if (blade && !held && !fallen(ctx)) {
    const d = Math.max(0.1, distance(a, blade));
    const away = { x: a.x + ((a.x - blade.x) / d) * 2 - (a.z - blade.z) / d * 8, z: a.z + ((a.z - blade.z) / d) * 2 + (a.x - blade.x) / d * 8 };
    const glide = cast(ctx, a, CROSSING, away);
    if (glide) return paced(ctx, a, 0.8, glide);
  }
  // The side her coin shows is the stronger one.
  const first = a.coin === 'life' ? mend(s) ?? wither(s) : wither(s) ?? mend(s);
  return paced(ctx, a, 1.1, first);
}

function stand(s) {
  const { ctx, a } = s;
  const down = fallen(ctx);
  if (down && risable(ctx, a)) return down;
  const hurt = weakest(party(ctx));
  if (hurt && share(hurt) < 0.5 && distance(a, hurt) > spellAt(ctx, a, MOULT).range - 1) return hurt;
  return standOff(s, ctx.data.actors.heron.ai.keep, 1);
}

export const heron = companion({ guard, focus, spell, stand });
