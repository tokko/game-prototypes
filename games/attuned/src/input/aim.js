// Ground points and targets under a cursor or a thumb (TECH.md 20).

const HEIGHTS = [0.25, 0.5, 0.75];
// An anchor stands 9 m tall: what one points at is mostly its lower part.
const ANCHOR_HEIGHTS = [0.05, 0.15, 0.25, 0.5, 0.75];

// Enemies are lost in a Mirrorpool's mist; the party still finds its own there.
const usable = (a, self) => a.alive && a.id !== self && !(a.hidden && a.side === 'ashen');

/** World direction of a screen vector: up is where the camera looks. */
export function screenToWorld(yaw, dx, dy) {
  const ahead = -dy;
  return { x: ahead * Math.sin(yaw) - dx * Math.cos(yaw), z: ahead * Math.cos(yaw) + dx * Math.sin(yaw) };
}

/** How far a ray passes from the nearest sampled height of a body. */
function miss(r, a) {
  let near = Infinity;
  for (const h of a.kind === 'anchor' ? ANCHOR_HEIGHTS : HEIGHTS) {
    const x = a.x - r.ox;
    const y = a.y + a.h * h - r.oy;
    const z = a.z - r.oz;
    const t = Math.max(0, x * r.dx + y * r.dy + z * r.dz);
    near = Math.min(near, Math.hypot(x - r.dx * t, y - r.dy * t, z - r.dz * t));
  }
  return near;
}

const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function createAim({ render, sim, data }) {
  const { ray: reach, phoneConeDeg, phoneDrag } = data.tuning.assist;
  const ground = { x: 0, y: 0, z: 0 };
  const ray = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 };

  function groundAt(px, py) {
    const hit = render.groundFromScreen(px, py, ground);
    return hit ? { x: hit.x, y: hit.y, z: hit.z } : null;
  }

  /** With no ground under the cursor: `distance` from `me` on the bearing of the ray through it. */
  function skyward(px, py, me, distance) {
    const r = render.rayFromScreen(px, py, ray) ?? ray;
    const flat = Math.hypot(r.dx, r.dz) || 1;
    return { x: me.x + (r.dx / flat) * distance, y: me.y, z: me.z + (r.dz / flat) * distance };
  }

  /**
   * The living body nearest to the ray under the cursor, within reach, of `side` if one is named.
   * Enemies win a near tie with the party. An anchor never takes the aim from an enemy.
   */
  function underCursor(px, py, self, side) {
    const r = render.rayFromScreen(px, py, ray) ?? ray;
    let best = null;
    let score = reach;
    let anchor = null;
    let spare = reach;
    for (const a of sim.snapshot.actors) {
      if (!usable(a, self) || (side && a.side !== side)) continue;
      const near = miss(r, a);
      if (a.kind === 'anchor') {
        if (near < spare) [anchor, spare] = [a, near];
        continue;
      }
      const weighed = a.side === 'ashen' ? near : near + 0.3;
      if (weighed < score) [best, score] = [a, weighed];
    }
    if (!anchor || best?.side === 'ashen') return best;
    return best && score <= spare ? best : anchor;
  }

  /** Best body in the cone ahead, by distance and angle; an anchor only when there is no other. */
  function assisted(me, side, range, preferred) {
    const half = (phoneConeDeg / 2) * (Math.PI / 180);
    let best = null;
    let score = Infinity;
    let anchor = null;
    let spare = Infinity;
    for (const a of sim.snapshot.actors) {
      if (!usable(a, me.id) || a.side !== side) continue;
      const distance = Math.hypot(a.x - me.x, a.z - me.z);
      if (distance > range + a.r) continue;
      if (a.id === preferred) return a;
      const angle = turnBetween(Math.atan2(a.x - me.x, a.z - me.z), me.yaw);
      if (angle > half) continue;
      const value = distance * (1 + angle / half);
      if (a.kind === 'anchor') {
        if (value < spare) [anchor, spare] = [a, value];
      } else if (value < score) [best, score] = [a, value];
    }
    return best ?? anchor;
  }

  /**
   * Whom Moult or Pour is for, anywhere around the caster: a tap goes by need, a drag to the ally
   * nearest to its direction. `keep` is the one a held spell already went to.
   */
  function friend(me, spell, pull, keep) {
    const thread = spell.kind === 'tether';
    const party = sim.snapshot.actors.filter((a) => a.side === me.side && a.alive && !a.down && !(thread && a.id === me.id));
    const kept = !pull && party.find((a) => a.id === keep);
    if (kept) return kept;
    const away = (a) => Math.hypot(a.x - me.x, a.z - me.z);
    const near = party.filter((a) => away(a) <= spell.range);
    const first = (list, order) => list.reduce((best, a) => (!best || order(a, best) < 0 ? a : best), null);
    if (pull) {
      const way = screenToWorld(render.cam.yaw, pull.dx, pull.dy);
      const off = (a) => turnBetween(Math.atan2(a.x - me.x, a.z - me.z), Math.atan2(way.x, way.z));
      return first(near.filter((a) => a.id !== me.id), (a, b) => off(a) - off(b)) ?? near[0] ?? null;
    }
    const left = (a) => (thread ? a.mana / a.manaMax : a.hp / a.hpMax);
    const afflictions = (a) => a.statuses.filter((s) => data.statuses[s.id].side === 'foe').length;
    return first(near, (a, b) => left(a) - left(b) || afflictions(b) - afflictions(a) || away(a) - away(b));
  }

  /** The point a thumb has pulled out from the caster: a full drag is the full range. */
  function dragged(me, dx, dy, range) {
    const length = Math.hypot(dx, dy) || 1;
    const reachOut = Math.min(1, length / phoneDrag) * range;
    const way = screenToWorld(render.cam.yaw, dx / length, dy / length);
    return { x: me.x + way.x * reachOut, y: me.y, z: me.z + way.z * reachOut };
  }

  const ahead = (me, distance) => ({ x: me.x + Math.sin(me.yaw) * distance, y: me.y, z: me.z + Math.cos(me.yaw) * distance });

  return { groundAt, skyward, underCursor, assisted, friend, dragged, ahead };
}
