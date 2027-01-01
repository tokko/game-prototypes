// Spell buttons: the four desktop slots and the round buttons under the right thumb (VISUAL.md 11.7).
import { SIGIL_SLOTS, isPlanted, spellOf } from '../input/spells.js';
import { attr, cls, control, css, el, show, svg, text } from './dom.js';
import { glyph, setGlyph } from './glyphs.js';

/** What a slot of the controlled character shows right now, or null. */
export function slotModel({ s, ui, data }, actor, slot) {
  if (slot !== 'sig' && isPlanted(s, actor)) {
    const type = SIGIL_SLOTS[slot - 1];
    const cost = data.tuning.ritual.inscribeMana;
    const colour = actor.kind === 'heron' ? data.palette[actor.coin] : data.palette.elements[actor.element]?.signal;
    return { sigil: type, colour, cost, noMana: actor.mana < cost };
  }
  const spell = spellOf(data, actor, slot);
  if (!spell) return null;
  const cd = actor.cd[spell.id];
  const left = cd ? Math.max(0, cd.readyAt - s.time) : 0;
  const again = actor.again?.spell === spell.id && actor.again.until > s.time;
  const cost = spell.mana || spell.manaPerS;
  return {
    spell,
    cost,
    rate: !spell.mana && !!spell.manaPerS,
    k: again || !left ? 0 : Math.min(1, left / cd.dur),
    seconds: again ? 0 : left,
    again,
    noMana: !again && actor.mana < cost,
    casting: actor.act?.spell === spell.id && actor.act.phase === 'tell',
    flipping: actor.kind === 'wolf' && !!actor.shift && s.time - actor.shift.t0 < data.tuning.shift.ready,
    dimmed: actor.ward.committing,
    queued: actor.orders.findIndex((o) => o.spell === spell.id) + 1,
    armed: ui.orderCursor?.actorId === actor.id && ui.orderCursor.slot === slot,
  };
}

export function createSpellButton({ input, assets }, name, className, parent, label = '') {
  const node = control(input, name, `spell ${className}`, parent);
  const art = el('img', 'art', node);
  const sigil = glyph('sigil', node);
  const sweep = svg('svg', { viewBox: '0 0 64 64', class: 'sweep' }, node);
  const pie = svg('circle', { cx: 32, cy: 32, r: 23, pathLength: 100 }, sweep);
  const seconds = el('span', 'secs', node);
  el('span', 'key', node, label);
  const cost = el('span', 'cost', node);
  el('i', 'short', node);
  glyph('again', node, 'again');
  const flag = el('span', 'flag', node);
  const arrow = el('i', 'arrow', node);
  let icon = '';

  return {
    node,
    update(ui, model, identity) {
      show(node, !!model);
      if (!model) return;
      const next = model.spell?.icon ?? '';
      if (next !== icon) {
        icon = next;
        if (icon) art.src = assets.image(`art/icons/${icon}.webp`);
      }
      show(art, !!icon);
      show(sigil, !!model.sigil);
      if (model.sigil) {
        setGlyph(sigil, model.sigil);
        css(sigil, 'color', model.colour);
      }
      text(cost, model.cost ? `${model.cost}${model.rate ? '/s' : ''}` : '');
      const k = model.k ?? 0;
      attr(pie, 'stroke-dasharray', `${k * 100} 100`);
      attr(pie, 'stroke-dashoffset', `${-(1 - k) * 100}`);
      text(seconds, model.seconds > 1 ? String(Math.ceil(model.seconds)) : '');
      cls(node, 'cooling', k > 0);
      cls(node, 'nomana', !!model.noMana);
      cls(node, 'casting', !!model.casting);
      cls(node, 'flipping', !!model.flipping);
      cls(node, 'dimmed', !!model.dimmed);
      cls(node, 'again', !!model.again);
      cls(node, 'armed', !!model.armed);
      cls(node, 'pressed', !!ui.pressed[name]);
      show(flag, model.queued > 0);
      if (model.queued > 0) {
        text(flag, String(model.queued));
        css(flag, 'background', identity);
      }
      const drag = ui.drag?.name === String(name) ? ui.drag : null;
      show(arrow, !!drag);
      if (drag) css(arrow, 'transform', `rotate(${Math.round((Math.atan2(drag.dy, drag.dx) * 180) / Math.PI)}deg)`);
    },
  };
}
