// Mirrorpool (TECH 16): what an ally casts from the pool the reflection casts again, at half.
import { EPS, newId, send } from './state.js';
import { byId, standing } from './targeting.js';

const AFTER_HIT = 0.45;
const AT_LATEST = 1.2;

/** Called at the release of every cast. */
export function armEcho(ctx, a, spell, act) {
  if (a.side !== 'party' || spell.kind === 'basic' || spell.echo === 'none') return;
  const pool = ctx.state.zones.find((z) => z.kind === 'mirrorpool' && z.side === a.side && !z.echoed.has(a.id) &&
    Math.hypot(a.x - z.shape.x, a.z - z.shape.z) <= z.shape.r);
  if (!pool) return;
  pool.echoed.add(a.id);
  ctx.state.echoes.push({
    actor: a.id, spell: spell.id, act, at: ctx.time + AT_LATEST, met: false, from: { x: a.x, y: a.y, z: a.z },
  });
}

/** The first hit of a cast brings its echo forward. */
export function noteHit(ctx, cast) {
  for (const echo of ctx.state.echoes) {
    if (echo.met || echo.act.serial !== cast) continue;
    echo.met = true;
    echo.at = Math.min(echo.at, ctx.time + AFTER_HIT);
  }
}

export function updateEchoes(ctx) {
  const due = ctx.state.echoes.filter((e) => ctx.time >= e.at - EPS);
  if (!due.length) return;
  ctx.state.echoes = ctx.state.echoes.filter((e) => !due.includes(e));
  for (const echo of due) cast(ctx, echo);
}

function cast(ctx, echo) {
  const a = byId(ctx, echo.actor);
  if (!a || !standing(a)) return;
  const spell = ctx.data.spells[echo.spell];
  const power = ctx.data.spells.mirrorpool.args.echoPower;
  const serial = newId(ctx);
  const act = {
    ...echo.act, serial, from: echo.from, scale: echo.act.scale * power, echo: true, sheath: null, again: true,
    ended: true, cancel: false, k: 0,
  };
  ctx.newCast(serial, a, spell).echo = true;
  send(ctx, 'spell.arrive', {
    actor: a.id, spell: spell.id, cast: serial, part: 'echo', x: echo.from.x, y: echo.from.y, z: echo.from.z,
    element: act.element ?? null,
  });
  const kind = ctx.kinds[spell.kind];
  (kind.echo ?? kind.begin)(ctx, a, spell, act);
}
