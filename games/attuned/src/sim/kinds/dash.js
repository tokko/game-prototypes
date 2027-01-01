// The mobility spells (dash.*): Glissade, Phoenix Rush, Boltstep, Quakestep, Riftwalk, Horn Charge,
// Riptide, Crossing and the Hexer's step. One file, since they share the flight and the landing.
import { DT } from '../../core/constants.js';
import { send } from '../state.js';
import { aimWithin, capsule, disc, enemiesOf, alliesOf, inShape, standing, pushSpeed } from '../targeting.js';
import { has } from '../statuses.js';
import { stagger } from '../hits.js';
import { callOff } from '../casts.js';
import { offerAgain, openAgain } from '../actors.js';
import { comeDown, dashType, planDash, pointOn } from '../mobility.js';
import { arrive, burst, marked, mend, preview, strike, touch } from './common.js';

export const kind = 'dash';

const PASSING = ['slide', 'flight', 'charge', 'glide', 'ride'];
const landingRadius = (spell) => spell.args.r ?? spell.args.w / 2;

export function plan(ctx, a, spell, aim) {
  const back = dashType(spell) === 'blink' && openAgain(ctx, a, spell) ? a.sim.back : null;
  const way = planDash(ctx, a, spell, aim, back);
  // A blocked move still shows where it was meant to go.
  const end = way.ok ? way.landing : aimWithin(a, back ?? aim, back ? Infinity : spell.range);
  const shape = spell.args.r ? disc(end, spell.args.r) : capsule(a, end, spell.args.w / 2);
  if (!way.ok) return preview(a, spell, { ok: false, reason: way.reason, shape });
  return preview(a, spell, { shape, landing: way.landing, path: way.path, targets: marked(inShape(enemiesOf(ctx, a.side), shape)) });
}

export function begin(ctx, a, spell, act) {
  if (act.cancel) return callOff(ctx, a, spell);
  const type = dashType(spell);
  const way = planDash(ctx, a, spell, act, act.again && type === 'blink' ? a.sim.back : null);
  if (!way.ok) return ctx.finishCast(a, 'broken');
  if (a.sim.dash) land(ctx, a, a.sim.dash, false);
  a.yaw = way.yaw;
  act.landing = way.landing;
  if (type === 'ride' && act.ended) return wave(ctx, a, spell, act, way);
  const { dur } = spell.args;
  act.phase = 'run';
  act.until = ctx.time + dur + DT;
  a.immuneUntil = ctx.time + ctx.tune.combat.mobilityImmune;
  a.sim.dash = {
    spell: spell.id, act, t0: ctx.time, dur, path: way.path, yaw: way.yaw, landing: way.landing,
    stopped: way.stopped, start: { x: a.x, z: a.z }, hit: [], carried: [],
  };
  send(ctx, 'mobility.start', event(a, a.sim.dash, way.path));
  if (type === 'blink') {
    burst(ctx, a, spell, act, disc(a, spell.args.startR));
    offerReturn(ctx, a, spell, act);
  }
}

function event(a, dash, path) {
  return { actor: a.id, spell: dash.spell, cast: dash.act.serial, path, dur: dash.dur, x: a.x, y: a.y, z: a.z };
}

/** The first blink can be taken back for a little while. */
function offerReturn(ctx, a, spell, act) {
  if (act.again) return;
  a.sim.back = { x: a.x, z: a.z };
  offerAgain(ctx, a, spell, spell.args.returnWindow, 1);
}

/** One tick of flight; movement.js calls it for whoever has a dash going. */
export function step(ctx, a) {
  const dash = a.sim.dash;
  const k = Math.min(1, (ctx.time - dash.t0) / dash.dur);
  const from = { x: a.x, z: a.z };
  const p = pointOn(dash.path, k);
  a.x = p.x;
  a.y = p.y;
  a.z = p.z;
  a.airborne = p.y > ctx.world.groundY(p.x, p.z) + ctx.world.waterDepth(p.x, p.z) + 0.05;
  pass(ctx, a, dash, from);
  if (k >= 1) land(ctx, a, dash, true);
}

/** Whoever the dash goes past, once each. */
function pass(ctx, a, dash, from) {
  const spell = ctx.data.spells[dash.spell];
  const type = dashType(spell);
  if (!PASSING.includes(type)) return;
  const shape = capsule(from, a, spell.args.w / 2);
  const fresh = (list) => inShape(list, shape).filter((v) => v !== a && !dash.hit.includes(v.id));
  for (const v of fresh(enemiesOf(ctx, a.side))) {
    dash.hit.push(v.id);
    if (spell.damage) strike(ctx, a, spell, dash.act, [v], { from: dash.start });
    if (type === 'charge' && !v.sim.steady && !v.hold && v.kind !== 'anchor') dash.carried.push(v);
  }
  if (spell.heal) {
    for (const v of fresh(alliesOf(ctx, a.side))) {
      dash.hit.push(v.id);
      mend(ctx, a, spell, dash.act, v);
    }
  }
  for (const v of dash.carried) carry(ctx, a, dash, v);
}

/** Whoever is carried rides in front of the charger, but never through what stands in the way. */
function carry(ctx, a, dash, v) {
  if (!standing(v)) return;
  for (let gap = a.r + v.r + 0.1; gap > 0; gap -= 0.15) {
    const x = a.x + Math.sin(dash.yaw) * gap;
    const z = a.z + Math.cos(dash.yaw) * gap;
    const y = ctx.world.groundY(x, z);
    if (!ctx.canStand(x, z, v) || ctx.world.segmentHit(a.x, a.y + 0.5, a.z, x, y + 0.5, z, 0)) continue;
    const out = ctx.world.resolveCircle(x, z, v.r, y);
    if (Math.hypot(out.x - x, out.z - z) > 0.01) continue;
    v.x = x;
    v.z = z;
    return;
  }
}

/** The ice, fire or water a dash leaves behind it. */
function trail(ctx, a, spell, dash) {
  const { zone, w } = spell.args;
  if (!zone) return;
  ctx.spawnZone({ kind: zone, shape: capsule(dash.start, a, w / 2), owner: a.id, spell: spell.id, cast: dash.act.serial, side: a.side });
}

/** The end of a dash: `arrived` is false when it was cut short or taken over. */
function land(ctx, a, dash, arrived) {
  const spell = ctx.data.spells[dash.spell];
  const type = dashType(spell);
  a.sim.dash = null;
  if (arrived) {
    a.x = dash.landing.x;
    a.z = dash.landing.z;
    a.y = dash.landing.y;
  }
  a.airborne = false;
  // Flame and water on the way reach the ground they cross; a dash that lays its own ice does not.
  if (PASSING.includes(type) && type !== 'slide') touch(ctx, a, spell, dash.act, capsule(dash.start, a, spell.args.w / 2));
  trail(ctx, a, spell, dash);
  if (!arrived) return;
  send(ctx, 'mobility.land', event(a, dash, dash.path));
  arrive(ctx, a, spell, dash.act, 'land', { x: a.x, y: a.y, z: a.z }, disc(a, landingRadius(spell)));
  if (type === 'strike') strikeLanding(ctx, a, spell, dash.act);
  else if (type === 'leap' || type === 'blink') burst(ctx, a, spell, dash.act, disc(a, spell.args.r));
  else if (type === 'charge') endCharge(ctx, a, spell, dash);
  else if (type === 'glide') revive(ctx, a, spell);
}

/** Boltstep: water or charge found where it lands, read before its own blow, gives another step. */
function strikeLanding(ctx, a, spell, act) {
  const { r, steps, againWindow } = spell.args;
  if (spell.args.againMana !== undefined) {
    const shape = disc(a, r);
    const found = inShape(enemiesOf(ctx, a.side), shape).some((v) => has(v, 'soaked') || has(v, 'charge')) ||
      ctx.state.projectiles.some((p) => p.owner === a.id && p.spell.endsWith('ball_lightning') && Math.hypot(p.x - a.x, p.z - a.z) <= r);
    if (!act.again) a.sim.stepsLeft = steps - 1;
    if (found && a.sim.stepsLeft > 0) {
      offerAgain(ctx, a, spell, againWindow, a.sim.stepsLeft);
      a.sim.stepsLeft -= 1;
    }
  }
  burst(ctx, a, spell, act, disc(a, r));
}

function endCharge(ctx, a, spell, dash) {
  for (const v of dash.carried) {
    if (!standing(v)) continue;
    if (dash.stopped) stagger(ctx, v, a.id);
    else {
      const push = pushSpeed(ctx, spell.args.toss);
      v.sim.push = { x: Math.sin(dash.yaw) * push, z: Math.cos(dash.yaw) * push };
    }
  }
}

function revive(ctx, a, spell) {
  const { reviveR, reviveFrac, reviveCd } = spell.args;
  if (ctx.time - a.sim.revivedAt < reviveCd) return;
  const fallen = ctx.state.actors.find((v) => v.side === a.side && v.down && Math.hypot(v.x - a.x, v.z - a.z) <= reviveR + v.r);
  if (!fallen) return;
  a.sim.revivedAt = ctx.time;
  ctx.revive(fallen, reviveFrac, a.id);
}

/** Riptide let go of: the wave rolls on alone. */
function wave(ctx, a, spell, act, way) {
  const { w, dur } = spell.args;
  const start = { x: a.x, z: a.z };
  const length = Math.hypot(way.landing.x - start.x, way.landing.z - start.z);
  const speed = length / dur;
  const dir = { x: Math.sin(way.yaw), z: Math.cos(way.yaw) };
  const point = (d) => ({ x: start.x + dir.x * d, z: start.z + dir.z * d });
  const done = new Set();
  let front = 0;
  arrive(ctx, a, spell, act, 'launch', start, capsule(start, way.landing, w / 2));
  ctx.addEffect(() => {
    const from = front;
    front = Math.min(length, front + speed * DT);
    const shape = capsule(point(Math.max(0, from - 1)), point(front), w / 2);
    for (const v of inShape(enemiesOf(ctx, a.side), shape)) {
      if (!done.has(v.id)) {
        done.add(v.id);
        strike(ctx, a, spell, act, [v]);
      }
      if (!v.sim.steady && !v.hold && v.kind !== 'anchor') v.sim.push = { x: dir.x * speed, z: dir.z * speed };
    }
    if (front < length - 1e-6) return true;
    touch(ctx, a, spell, act, capsule(start, way.landing, w / 2));
    arrive(ctx, a, spell, act, 'end', way.landing, disc(way.landing, w / 2));
    ctx.spawnZone({ kind: spell.args.zone, shape: capsule(start, way.landing, w / 2), owner: a.id, spell: spell.id, cast: act.serial, side: a.side });
    return false;
  });
}

export function end(ctx, a, spell, act, why) {
  const dash = a.sim.dash;
  if (why !== 'broken' || dash?.act !== act) return;
  const down = comeDown(ctx, a, dash.path, Math.min(1, (ctx.time - dash.t0) / dash.dur));
  a.x = down.x;
  a.z = down.z;
  land(ctx, a, dash, false);
}

/** A Mirrorpool echo of a mobility spell: the blow at its landing only, nobody moved. */
export function echo(ctx, a, spell, act) {
  const shape = disc(act.landing, landingRadius(spell));
  arrive(ctx, a, spell, act, 'echo', act.landing, shape);
  burst(ctx, a, spell, act, shape);
}
