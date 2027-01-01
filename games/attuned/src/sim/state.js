// The mutable state of one simulation and the context that modules, kinds and systems work through.

export const EPS = 1e-9;

export function createContext({ world, data, seed }) {
  const state = {
    seed, tick: 0, time: 0, paused: false, rng: null, nextId: 1,
    events: [], hits: [], delayed: [], casts: new Map(), tells: new Map(), echoes: [], effects: [], charged: new Set(),
    actors: [], projectiles: [], zones: [], beams: [], bulwarks: [], solids: [], anchors: [], waystones: [],
    discovered: new Set(), controlled: 0, mode: null, aiOn: true, freeCasts: false,
    waystone: null, region: 'lingmoor', downSince: 0, lastFightAt: -100, calmSince: 0, encounterSystem: false,
  };
  return {
    state, world, data, tune: data.tuning,
    get rng() { return state.rng.combat; },
    get time() { return state.time; },
    /** `event` is complete but for tick and time, which are filled in when missing. */
    emit(event) {
      event.tick ??= state.tick;
      event.time ??= state.time;
      state.events.push(event);
    },
    hit(h) { state.hits.push(h); },
  };
}

export function send(ctx, type, fields) {
  const { state } = ctx;
  state.events.push({ type, tick: state.tick, time: state.time, ...fields });
}

/** Runs `fn` after `seconds` of simulated time; at once when `seconds` is 0. */
export function later(ctx, seconds, fn) {
  if (seconds <= 0) fn();
  else ctx.state.delayed.push({ at: ctx.state.time + seconds, fn });
}

export function runDelayed(ctx) {
  const { state } = ctx;
  if (!state.delayed.length) return;
  const now = state.time + EPS;
  const due = state.delayed.filter((d) => d.at <= now);
  if (!due.length) return;
  state.delayed = state.delayed.filter((d) => d.at > now);
  for (const d of due) d.fn();
}

export const newId = (ctx) => ctx.state.nextId++;
