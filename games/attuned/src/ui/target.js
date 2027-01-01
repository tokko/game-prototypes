// The one under the aim: name, ward, health, poise, primes; a Ritualist also shows its seats.
import { cls, css, el, show, text } from './dom.js';
import { glyph, setGlyph } from './glyphs.js';
import { createPips } from './pips.js';

export function createTarget(parent, { data }) {
  const node = el('div', 'target', parent);
  const head = el('div', 'head', node);
  const element = glyph('element', head);
  const name = el('span', 'name', head);
  const pips = createPips(head, data);
  const ward = el('div', 'ward', node);
  const wardFill = el('i', null, ward);
  const health = el('i', null, el('div', 'health', node));
  const poise = el('div', 'poise', node);
  const poiseFill = el('i', null, poise);
  const rite = el('div', 'rite', node);
  const seats = Array.from({ length: data.tuning.ritual.maxSigils }, () => glyph('seat', rite));
  const foretold = el('span', 'foretold', rite);
  let last = 0;

  function pick({ s, ui }) {
    const foe = (id) => s.actors.find((a) => a.id === id && a.side === 'ashen' && a.alive && !a.hidden);
    const me = s.actors.find((a) => a.id === s.controlled);
    return foe(ui.aim.targetId) ?? foe(ui.hoverId) ?? foe(me?.targetId) ?? foe(last) ?? null;
  }

  return {
    node,
    /** `only` limits it to one kind, as in the overhead view. */
    update(ctx, only = null) {
      const found = pick(ctx);
      last = found?.id ?? 0;
      const actor = only && found?.kind !== only
        ? ctx.s.actors.find((a) => a.kind === only && a.side === 'ashen' && a.alive) ?? null : found;
      show(node, !!actor);
      if (!actor) return;
      const { s } = ctx;
      text(name, actor.name);
      const casts = data.actors[actor.kind].elements.length > 0;
      show(element, casts);
      if (casts) {
        setGlyph(element, actor.element);
        css(element, 'color', data.palette.elements[actor.element].signal);
      }
      show(ward, actor.ward.max > 0);
      if (actor.ward.max > 0) {
        css(wardFill, 'width', `${(100 * actor.ward.v) / actor.ward.max}%`);
        css(wardFill, 'background-color', data.palette.elements[actor.ward.element]?.signal ?? data.palette.hud.parchment);
      }
      css(health, 'width', `${(100 * Math.max(0, actor.hp)) / actor.hpMax}%`);
      const cracked = actor.statuses.some((x) => x.id === 'cracked');
      show(poise, cracked);
      if (cracked) css(poiseFill, 'width', `${100 * Math.max(0, 1 - actor.poise / actor.poiseMax)}%`);
      pips.update(actor.statuses, s.time);
      const ritual = actor.ritual ? s.rituals.find((r) => r.id === actor.ritual) : null;
      show(rite, actor.kind === 'ritualist');
      cls(node, 'ritualist', actor.kind === 'ritualist');
      if (actor.kind !== 'ritualist') return;
      seats.forEach((seat, i) => {
        const sigil = ritual?.sigils[i];
        cls(seat, 'filled', !!sigil);
        if (!sigil) return;
        setGlyph(seat, sigil.type);
        css(seat, 'color', data.palette.elements[sigil.element].signal);
      });
      text(foretold, data.cataclysms[ritual?.cataclysm]?.name ?? '');
    },
  };
}
