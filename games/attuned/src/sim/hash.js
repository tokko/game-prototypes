// A short digest of everything that decides what happens next: equal runs, equal hash.

function fnv(hash, text) {
  let h = hash;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const r = (v) => Math.round(v * 1e5);

export function hashState(state, snapshot) {
  let h = 2166136261;
  const add = (...values) => {
    h = fnv(h, `${values.join(',')};`);
  };
  add(state.tick, state.nextId, state.controlled, state.paused ? 1 : 0, state.rng.combat.state, state.rng.ai.state);
  for (const a of state.actors) {
    add(a.id, a.kind, r(a.x), r(a.y), r(a.z), r(a.yaw), r(a.hp), r(a.mana), r(a.ward.v), a.element, a.coin, a.down ? 1 : 0);
    for (const s of a.statuses) add(s.id, s.stacks, r(s.until));
    for (const [id, cd] of Object.entries(a.cd)) add(id, r(cd.readyAt));
    if (a.act) add(a.act.spell, a.act.phase, r(a.act.until));
  }
  for (const p of state.projectiles) add(p.id, r(p.x), r(p.y), r(p.z));
  for (const z of state.zones) add(z.id, z.kind, r(z.until));
  for (const s of state.solids) add(s.id, s.kind, r(s.until));
  for (const b of state.bulwarks) add(b.id, r(b.absorbed));
  for (const ritual of snapshot.rituals) add(ritual.id, ritual.phase, ritual.sigils?.length ?? 0);
  return h.toString(16).padStart(8, '0');
}
