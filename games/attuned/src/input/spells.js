// What a slot means for the one who is controlled. Data lookups only; the simulation decides.
const PLANTED = ['planting', 'inscribing', 'drawing', 'gathering'];
export const SIGIL_SLOTS = ['strike', 'bind', 'dwell', 'echo'];

export const controlledOf = (s) => s.actors.find((a) => a.id === s.controlled) ?? null;

export function ritualOf(s, actor) {
  return actor?.ritual ? s.rituals.find((r) => r.id === actor.ritual) ?? null : null;
}

/** Kneeling in the circle: the four slots are the four sigils. */
export function isPlanted(s, actor) {
  const ritual = ritualOf(s, actor);
  return !!ritual && PLANTED.includes(ritual.phase);
}

/** A line can be drawn: at least one sigil, and the circle is not yet released. */
export function canDraw(s, actor) {
  const ritual = ritualOf(s, actor);
  return !!ritual && (ritual.phase === 'inscribing' || ritual.phase === 'drawing') && ritual.sigils.length > 0;
}

export function spellOf(data, actor, slot) {
  if (!actor) return null;
  const def = data.actors[actor.kind];
  if (actor.kind === 'wolf') {
    if (slot === 'sig') return null;
    return data.spells[def.spells[def.elements.indexOf(actor.element) * 4 + slot - 1]] ?? null;
  }
  return data.spells[def.spells[slot === 'sig' ? 4 : slot - 1]] ?? null;
}

/** Spells that take one of the party (Moult, Pour); with the one that shelters them (Mirrorpool). */
export const takesAlly = (spell) => spell?.kind === 'heal' || spell?.kind === 'tether';
export const forParty = (spell) => takesAlly(spell) || spell?.kind === 'pool';
