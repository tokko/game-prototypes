// The fights of the map: their foes stand ready from the start, each fight is announced when it
// begins and when its last foe has fallen, and a won fight stays won until the session ends.
import { send } from './state.js';
import { makeActor } from './actors.js';
import { standing } from './targeting.js';

/** The other regions keep their rows for later; only these are played. */
const PLAYED = ['lingmoor'];

function spawn(ctx, row) {
  const ids = row.waves[0].map((f) => {
    const a = makeActor(ctx, f.kind, f.x, f.z, { element: f.element });
    // A harder fight breeds harder foes.
    a.hp = a.hpMax *= row.tough ?? 1;
    ctx.state.actors.push(a);
    return a.id;
  });
  return { id: row.id, ids, started: false };
}

function update(ctx) {
  const { fights } = ctx.state;
  for (let i = fights.length - 1; i >= 0; i--) {
    const fight = fights[i];
    const foes = ctx.state.actors.filter((a) => fight.ids.includes(a.id));
    const up = foes.filter(standing);
    if (!fight.started && up.some((a) => a.engaged)) {
      fight.started = true;
      send(ctx, 'encounter.start', { id: fight.id });
    }
    if (up.length) continue;
    // Swept away without a fight (developer commands) is not won.
    if (fight.started) {
      ctx.state.cleared.add(fight.id);
      send(ctx, 'encounter.clear', { id: fight.id });
    }
    fights.splice(i, 1);
  }
}

export const system = {
  name: 'encounters',
  after: 'zones',
  init(ctx) {
    ctx.state.cleared ??= new Set();
    ctx.state.footprints = [];
    ctx.state.march = null;
    ctx.state.trail = [];
    ctx.state.fights = Object.values(ctx.data.encounters)
      .filter((row) => PLAYED.includes(row.region) && !ctx.state.cleared.has(row.id))
      .map((row) => spawn(ctx, row));
  },
  update,
  /** The ground of the enemy rites that are gathering, for the companions to step off. */
  publish(ctx, snapshot) {
    ctx.state.footprints = snapshot.rituals.filter((r) => r.side === 'ashen' && r.phase === 'gathering')
      .map((r) => r.footprint.shape);
  },
};
