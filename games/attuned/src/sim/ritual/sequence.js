// Rituals (DESIGN.md "Strategic casting", TECH.md 14.4): planting, inscribing, drawing, gathering,
// the strike, the dwelling circle and leaving, with what breaks them. One machine for both sides.
//
// dev ritual args: { actor?, cataclysm?, form?, sigils?: [{ type, element?, side? }], n?,
//   at?: { x, z }, size?: metres across the line, from?: phase to start in,
//   draw?: false (leave the line to `stroke`), crack?: bool, end?: 'done' | 'leave' | 'broken' }
import { DT } from '../../core/constants.js';
import { centre, contains, grow } from '../../core/shapes.js';
import { data } from '../../data/index.js';
import { standing } from '../targeting.js';
import { addStatus } from '../statuses.js';
import { pullTo } from '../reactions.js';
import { casterKind, combine } from './combine.js';
import { cutAtInk, lengthOf, readForm } from './stroke.js';
import { footprint } from './footprint.js';
import { areaOf, damageOf, land } from './strike.js';
import { devSigils, scriptedLine } from './scripted.js';
import { blow, countOf } from './effects.js';

const rules = data.tuning.ritual;
const OPEN = ['planting', 'inscribing', 'drawing', 'gathering'];
const DRAWING = ['inscribing', 'drawing'];
const SLOT = { strike: 1, bind: 2, dwell: 3, echo: 4 };
const DEEP = 0.3;

let rituals;
let pending;
let nextId;
let last;
let seen;

/** `emit(event)` of the context; tick and time are filled in here as well. */
const emit = (ctx, type, fields) => ctx.emit({ type, tick: Math.round(ctx.time / DT), time: ctx.time, ...fields });
const eventBase = (r) => ({ id: r.id, actor: r.owner, side: r.side, x: r.x, y: r.y, z: r.z, yaw: r.yaw });
const actorOf = (id) => last.actors.find((a) => a.id === id);
const refuse = (ctx, actor, slot, reason) => emit(ctx, 'cast.refused', { actor: actor.id, slot, reason });

/** Keeps the whole stroke, so a change of ink cuts the same points the preview cuts. */
export function readLine(r, drawn) {
  const line = Float32Array.from(cutAtInk(Float32Array.from(drawn), r.ink.max));
  const form = r.wanted ?? readForm(line, line.length / 2);
  return {
    line,
    form,
    footprint: footprint(form, form === 'pillar' ? line.subarray(0, 2) : line, r.sigils.length, countOf(r, 'echo'), r),
    // Single precision can put a full line a hair over.
    used: Math.min(r.ink.max, lengthOf(line)),
  };
}

function gatherTime(r) {
  return r.side === 'ashen' ? rules.ashen.gather : rules.gatherBase + rules.gatherPer * Math.max(0, r.sigils.length - 1);
}

function setPhase(ctx, r, phase, seconds) {
  r.phase = phase;
  r.t0 = ctx.time;
  r.until = ctx.time + seconds;
}

function setLine(r, drawn) {
  r.drawn = drawn;
  const made = readLine(r, drawn);
  r.line = made.line;
  r.lineCount = made.line.length / 2;
  r.ink.used = made.used;
  return made;
}

function clearLine(r) {
  r.drawn = null;
  r.line = null;
  r.lineCount = 0;
  r.ink.used = 0;
}

/** Everything that follows from the sigils there are now. */
function recount(r) {
  r.ink.max = rules.inkPerSigil * r.sigils.length;
  const made = combine(r.sigils, casterKind(actorOf(r.owner).kind));
  Object.assign(r, { cataclysm: made.cataclysm, dominant: made.dominant, undertone: made.undertone, counts: made.counts });
  if (r.drawn) {
    const line = setLine(r, r.drawn);
    if (r.footprint) r.footprint = line.footprint;
  }
}

function inscribe(ctx, r, request, free = false) {
  if (r.sigils.length >= rules.maxSigils) return;
  const owner = actorOf(r.owner);
  if (!free && !r.scripted && !ctx.state.freeCasts) {
    if (owner.side === 'party' && owner.mana < rules.inscribeMana) return refuse(ctx, owner, SLOT[request.type], 'mana');
    owner.mana = Math.max(0, owner.mana - rules.inscribeMana);
  }
  const element = casterKind(owner.kind) === 'any' ? request.element ?? owner.element : owner.element;
  const side = owner.kind === 'heron' ? request.side ?? owner.coin ?? 'life' : null;
  r.sigils.push({ type: request.type, element, side, t0: ctx.time, free });
  recount(r);
  emit(ctx, 'ritual.sigil', {
    id: r.id, actor: r.owner, index: r.sigils.length - 1, sigil: request.type, element,
    side: side ?? undefined, name: data.cataclysms[r.cataclysm]?.name ?? '', free: free || undefined,
  });
}

/** Five steps of Cadence: the first sigil is there already. */
function cadence(ctx, r) {
  const owner = actorOf(r.owner);
  if (r.scripted || !owner.cadence || owner.cadence.steps < data.tuning.cadence.max) return;
  inscribe(ctx, r, { type: 'strike' }, true);
  owner.cadence = { steps: 0, until: 0 };
  emit(ctx, 'cadence.fade', { actor: owner.id, steps: 0 });
}

function fix(ctx, r) {
  if (!r.sigils.length || !r.lineCount) return;
  const made = readLine(r, r.drawn);
  r.form = made.form;
  r.footprint = made.footprint;
  emit(ctx, 'ritual.form', { id: r.id, form: r.form });
  const strikeAt = ctx.time + gatherTime(r);
  r.strikeAt = strikeAt;
  r.breathed = false;
  setPhase(ctx, r, 'gathering', gatherTime(r));
  emit(ctx, 'ritual.gather', {
    id: r.id, actor: r.owner, cataclysm: r.cataclysm, dominant: r.dominant, undertone: r.undertone,
    counts: r.counts, footprint: r.footprint, strikeAt,
  });
}

function release(ctx, r) {
  setPhase(ctx, r, 'striking', 0);
  r.strikes = [];
  r.struck = {};
  for (let repeat = 0; repeat <= countOf(r, 'echo'); repeat++) {
    for (const step of r.footprint.steps) {
      // An echo reaches further; a wave's sweep is longer already.
      const shape = repeat && r.form !== 'wave' ? grow(step.shape, rules.echoReach * repeat) : step.shape;
      r.strikes.push({ at: ctx.time + repeat * rules.echoGap + step.at, done: false, shape, repeat });
    }
  }
  r.until = r.strikes[r.strikes.length - 1].at + rules.strikeTail;
  r.freeAt = r.strikes[0].at + rules.strikeTail;
  const owner = actorOf(r.owner);
  if (!ctx.state.freeCasts && owner) owner.ritualReadyAt = r.strikes[0].at + rules.cooldown;
  // The memory of the cast: a ritual does not turn Hernshaw's coin nor take its bonus.
  const memory = ctx.newCast?.(-r.id, owner, null);
  if (memory) Object.assign(memory, { turned: true, show: null });
  if (r.form !== 'vortex' || !ctx.spawnZone) return;
  for (const a of ctx.state.actors) {
    const { shape } = r.footprint;
    if (a.side !== r.side && standing(a) && contains(shape, a.x, a.z, a.r)) pullTo(ctx, a, shape, shape.r);
  }
}

function strike(ctx, r, index) {
  const s = r.strikes[index];
  s.done = true;
  const c = centre(s.shape);
  const tell = (victims) => emit(ctx, 'ritual.strike', {
    id: r.id, actor: r.owner, cataclysm: r.cataclysm, index, shape: s.shape,
    x: c.x, y: ctx.world.groundY(c.x, c.z), z: c.z, scale: areaOf(r), victims,
  });
  if (ctx.spawnZone) return land(ctx, r, index, tell);
  // The stand-in simulation has no zones or reactions: the blow alone.
  const victims = last.actors.filter((a) => a.side !== r.side && standing(a) && data.cataclysms[r.cataclysm].harms &&
    contains(s.shape, a.x, a.z, a.r));
  tell(victims.map((a) => a.id));
  for (const v of victims) blow(ctx, r, v, { damage: damageOf(r), prime: data.cataclysms[r.cataclysm].primes[0] ?? null });
}

const remove = (r) => rituals.splice(rituals.indexOf(r), 1);

/** The Ashen's circle bursts when it is broken: those of theirs around it are thrown down. */
function backlash(ctx, r) {
  if (r.side !== 'ashen' || !ctx.spawnZone) return;
  for (const a of ctx.state.actors) {
    if (a.side === 'ashen' && standing(a) && Math.hypot(a.x - r.x, a.z - r.z) <= rules.backlash.r) {
      addStatus(ctx, a, 'knockdown', { dur: rules.backlash.knockdown, owner: r.owner });
    }
  }
}

function breakRitual(ctx, r, why) {
  emit(ctx, 'ritual.broken', { id: r.id, actor: r.owner, why });
  remove(r);
  backlash(ctx, r);
}

function leave(ctx, r) {
  if (r.phase === 'leaving' || r.phase === 'striking') return;
  setPhase(ctx, r, 'leaving', rules.leave);
  emit(ctx, 'ritual.leave', eventBase(r));
}

/** Knocks out the last sigil; without any a gathering ritual is over. */
function crack(ctx, r) {
  r.sigils.pop();
  emit(ctx, 'ritual.crack', { id: r.id, actor: r.owner, index: r.sigils.length });
  recount(r);
  if (r.sigils.length) return;
  if (r.phase === 'gathering') breakRitual(ctx, r, 'sigil');
  else {
    clearLine(r);
    if (r.phase === 'drawing') setPhase(ctx, r, 'inscribing', 0);
  }
}

/** Why this one cannot plant now, or null. */
function refusal(ctx, owner) {
  if (!ctx.state.freeCasts && ctx.time < (owner.ritualReadyAt ?? 0)) return 'cooldown';
  if (owner.swimming || ctx.world.waterDepth(owner.x, owner.z) > DEEP) return 'blocked';
  const held = owner.statuses.some((s) => data.statuses[s.id].blocks.includes('stance'));
  const busy = owner.act?.kind === 'stagger' || owner.act?.kind === 'mobility';
  return held || owner.hold || busy ? 'busy' : null;
}

/** An Ashen's ritual needs nobody: its sigils and its line, on whoever of the party is nearest. */
function script(r, owner) {
  const near = last.actors.filter((a) => a.side === 'party' && standing(a))
    .sort((a, b) => Math.hypot(a.x - owner.x, a.z - owner.z) - Math.hypot(b.x - owner.x, b.z - owner.z))[0];
  Object.assign(r, {
    scripted: true, wanted: 'field', at: near ? { x: near.x, z: near.z } : null,
    queue: ['strike', 'bind', 'strike', 'dwell', 'echo'].slice(0, rules.ashen.sigils).map((type) => ({ type })),
  });
}

function plant(ctx, owner, args = {}) {
  const r = {
    id: nextId++, owner: owner.id, side: owner.side, x: owner.x, y: owner.y, z: owner.z, yaw: owner.yaw,
    phase: 'planting', t0: ctx.time, until: ctx.time + (owner.side === 'ashen' ? rules.ashen.plant : rules.plant),
    sigils: [], cataclysm: null, dominant: null, undertone: null, counts: {}, ink: { used: 0, max: 0 },
    drawn: null, line: null, lineCount: 0, form: null, footprint: null, strikes: [],
    queue: [], scripted: !!args.dev, wanted: args.form ?? null, at: args.at ?? null, size: args.size ?? null,
    end: args.end ?? null, wantsCrack: !!args.crack, inscribedAt: 0, drawFrom: null,
  };
  rituals.push(r);
  emit(ctx, 'ritual.plant', eventBase(r));
  return r;
}

function ready(ctx, r) {
  emit(ctx, 'ritual.ready', eventBase(r));
  setPhase(ctx, r, 'inscribing', 0);
  r.inscribedAt = ctx.time;
  cadence(ctx, r);
}

/** Runs a dev ritual forward to the phase it should start in. */
function skipTo(ctx, r, from) {
  if (!from || from === 'planting') return;
  ready(ctx, r);
  if (from === 'inscribing') return;
  for (const request of r.queue.splice(0)) inscribe(ctx, r, request);
  setPhase(ctx, r, 'drawing', 1);
  if (from === 'drawing') return;
  setLine(r, scriptedLine(r));
  fix(ctx, r);
  if (from === 'gathering') return;
  release(ctx, r);
}

/** Points no further from the caster than a ritual reaches. */
function within(r, points) {
  const out = Array.from(points);
  for (let i = 0; i + 1 < out.length; i += 2) {
    const d = Math.hypot(out[i] - r.x, out[i + 1] - r.z);
    if (d <= rules.reach) continue;
    out[i] = r.x + ((out[i] - r.x) * rules.reach) / d;
    out[i + 1] = r.z + ((out[i + 1] - r.z) * rules.reach) / d;
  }
  return out;
}

function handle(ctx, request) {
  const owner = actorOf(request.actor ?? last.controlled);
  if (!owner) return;
  const r = rituals.find((x) => x.owner === owner.id && !x.done && !x.freed);
  if (request.dev) {
    const args = request.dev;
    if (r) remove(r);
    const made = plant(ctx, owner, { ...args, dev: args.draw !== false });
    made.queue = devSigils(args, owner).slice(0, rules.maxSigils);
    skipTo(ctx, made, args.from);
  } else if (request.stance) {
    if (r) return leave(ctx, r);
    if (!standing(owner)) return;
    const reason = refusal(ctx, owner);
    if (reason) return refuse(ctx, owner, 'stance', reason);
    // A cast under way is given up for the circle.
    if (owner.act) ctx.finishCast?.(owner, 'broken');
    const made = plant(ctx, owner);
    if (owner.side === 'ashen') script(made, owner);
  } else if (request.sigil) {
    if (r && DRAWING.includes(r.phase) && r.sigils.length + r.queue.length < rules.maxSigils) {
      r.queue.push({ type: request.sigil });
    }
  } else if (request.stroke && r && r.sigils.length && DRAWING.includes(r.phase)) {
    const { phase, points = [] } = request.stroke;
    if (phase === 'cancel') return clearLine(r);
    if (r.phase !== 'drawing') setPhase(ctx, r, 'drawing', 0);
    const before = phase === 'start' ? [] : r.drawn ?? [];
    setLine(r, [...before, ...within(r, points)]);
    if (phase === 'end') fix(ctx, r);
  }
}

/** What cuts a caster off before the release, or null. */
function broken(owner) {
  if (!owner || !owner.alive || owner.down) return 'down';
  if (owner.sim?.steady) return null;
  if (owner.act?.kind === 'stagger') return 'stagger';
  if (owner.swimming) return 'water';
  return owner.statuses.some((s) => data.statuses[s.id].blocks.includes('cast')) ? 'status' : null;
}

/** A scripted ritual draws its own line: a dev one over a second, an Ashen's at its own pace. */
function draw(ctx, r) {
  const full = scriptedLine(r);
  if (r.drawFrom === null) {
    r.drawFrom = ctx.time;
    r.drawFor = r.side === 'ashen' ? lengthOf(full) / rules.ashen.drawSpeed : 1;
    setPhase(ctx, r, 'drawing', r.drawFor);
  }
  const share = Math.min(1, (ctx.time - r.drawFrom + DT) / r.drawFor);
  setLine(r, full.slice(0, Math.max(1, Math.round((full.length / 2) * share)) * 2));
  if (share >= 1) fix(ctx, r);
}

function advance(ctx, r) {
  if (OPEN.includes(r.phase)) {
    const why = broken(actorOf(r.owner)) ??
      (r.end === 'broken' && (r.phase === 'gathering' || r.phase === 'inscribing') ? 'dev' : null);
    if (why) return breakRitual(ctx, r, why);
  }
  if (r.phase === 'planting' && ctx.time >= r.until) ready(ctx, r);
  else if (DRAWING.includes(r.phase)) {
    const each = r.side === 'ashen' ? rules.ashen.inscribe : rules.inscribe;
    if (r.queue.length) {
      if (ctx.time >= r.inscribedAt + each - DT / 2) {
        r.inscribedAt = ctx.time;
        inscribe(ctx, r, r.queue.shift());
      }
    } else if (r.scripted && r.sigils.length) draw(ctx, r);
    if (r.wantsCrack && r.sigils.length >= 2) {
      r.wantsCrack = false;
      crack(ctx, r);
    }
  } else if (r.phase === 'gathering') {
    if (!r.breathed && ctx.time >= r.strikeAt - rules.breath - DT / 2) {
      r.breathed = true;
      emit(ctx, 'ritual.breath', { id: r.id, strikeAt: r.strikeAt });
    }
    if (ctx.time >= r.strikeAt - DT / 2) release(ctx, r);
  }
  if (r.phase === 'striking') {
    r.strikes.forEach((s, i) => {
      if (!s.done && ctx.time >= s.at - DT / 2) strike(ctx, r, i);
    });
    r.freed = ctx.time >= r.freeAt - DT / 2;
    if (ctx.time >= r.until) {
      const dwell = countOf(r, 'dwell');
      emit(ctx, 'ritual.done', { id: r.id, actor: r.owner });
      r.done = true;
      setPhase(ctx, r, 'dwelling', dwell ? rules.dwellPer * dwell : 0);
    }
  } else if (r.phase === 'dwelling' && ctx.time >= r.until) {
    leave(ctx, r);
  } else if (r.phase === 'leaving' && ctx.time >= r.until) {
    remove(r);
  }
  if (r.end === 'leave' && r.phase === 'inscribing') leave(ctx, r);
}

/** Heavy damage past the ward knocks out the last sigil; each blow counts once. */
function wounds(ctx) {
  for (const e of ctx.state.events) {
    if (e.type !== 'hit' || seen.has(e) || e.damage - (e.absorbed ?? 0) < data.tuning.combat.heavyHit) continue;
    seen.add(e);
    const r = rituals.find((x) => x.owner === e.victim && OPEN.includes(x.phase));
    if (r?.sigils.length && !actorOf(r.owner)?.sim?.steady) crack(ctx, r);
  }
}

export const system = {
  name: 'ritual',
  after: 'zones',
  init() {
    rituals = [];
    pending = [];
    nextId = 1;
    last = null;
    seen = new WeakSet();
  },
  command(ctx, c) {
    if (c.type === 'dev' && c.op === 'ritual') pending.push({ actor: c.actor ?? c.args?.actor, dev: c.args ?? {} });
    else if (c.type === 'stance') pending.push({ actor: c.actor, stance: true });
    else if (c.type === 'inscribe') pending.push({ actor: c.actor, sigil: c.sigil });
    else if (c.type === 'stroke') pending.push({ actor: c.actor, stroke: c });
    else return false;
    return true;
  },
  update(ctx) {
    if (!last) return;
    for (const r of [...rituals]) advance(ctx, r);
  },
  publish(ctx, snapshot) {
    last = snapshot;
    wounds(ctx);
    for (const request of pending.splice(0)) handle(ctx, request);
    snapshot.rituals.length = 0;
    snapshot.rituals.push(...rituals);
    for (const actor of snapshot.actors) {
      // The caster is planted until the strike has landed, then free while the rest plays out.
      const r = rituals.find((x) => x.owner === actor.id && !x.done && !x.freed);
      actor.ritual = r?.id ?? 0;
      actor.stance = r ? 'strategic' : 'tactical';
    }
    for (const r of rituals) {
      if (r.side === 'ashen' && r.phase === 'gathering') {
        snapshot.threats.push({
          id: -r.id, kind: 'footprint', shape: r.footprint.shape, t0: r.t0, until: r.strikeAt, actorId: r.owner, heavy: true,
        });
      }
    }
  },
};
