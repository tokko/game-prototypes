// The bolts of Arc and Ball Lightning are beams of the snapshot. A reaction is announced in the same
// tick as the beam that carried it, so it can start at that link, and draw it in place of the spell.
const drawn = new Set();
let frame = -1;

/** The beam that brought this hit to its victim, or null: other blows have none. */
export function linkOf(fx, e) {
  const { beams } = fx.s;
  for (let i = beams.length - 1; i >= 0; i--) if (beams[i].cast === e.cast && beams[i].targetId === e.victim) return beams[i];
  return null;
}

/** Where a link starts: the caster's hand for the first one of a chain, else the last victim. */
export function linkStart(fx, beam, out) {
  const owner = fx.actor(beam.owner);
  if (fx.data.spells[beam.spell]?.kind === 'chain' && owner && Math.hypot(beam.ax - owner.x, beam.az - owner.z) < 0.6 && fx.socket(beam.owner, 'Cast_R', out)) return true;
  out.x = beam.ax;
  out.y = beam.ay;
  out.z = beam.az;
  return false;
}

/** The reaction draws this link itself: its spell leaves it out. */
export function claim(fx, beam) {
  if (frame !== fx.now) drawn.clear();
  frame = fx.now;
  drawn.add(beam.id);
}

export const claimed = (fx, beam) => frame === fx.now && drawn.has(beam.id);
