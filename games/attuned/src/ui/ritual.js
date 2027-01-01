// The overhead view's instrument: seats, predicted name, recognised form, ink (VISUAL.md 11.9, 12.4).
import { isPlanted, ritualOf } from '../input/spells.js';
import { cls, css, el, show, text } from './dom.js';
import { glyph, setGlyph } from './glyphs.js';

const FORMS = ['pillar', 'rift', 'wave', 'field', 'chain', 'vortex'];

/** `low` takes the form icons where the phone keeps them, apart from the rest. */
export function createRitual(parent, { data }, low = null) {
  const node = el('div', 'ritual', parent);
  el('div', 'panel', node);          // the desktop's ink tab
  const seats = el('div', 'seats', node);
  const sockets = Array.from({ length: data.tuning.ritual.maxSigils }, () => {
    const socket = el('i', 'seat', seats);
    return { node: socket, mark: glyph('sigil', socket) };
  });
  const title = el('div', 'title', node);
  const name = el('span', null, title);
  const chips = [el('i', 'chip', title), el('i', 'chip', title)];
  const forms = el('div', 'forms', low ?? node);
  const icons = FORMS.map((form) => ({ form, node: glyph('form', forms, form) }));
  const gauge = el('div', 'gauge', node);
  const ink = el('i', null, gauge);

  return {
    node,
    update({ s, ui }, actor) {
      const ritual = ritualOf(s, actor);
      const planted = isPlanted(s, actor);
      show(node, planted);
      show(forms, planted);
      if (!ritual) return;
      const colour = (sigil) => (sigil.side ? data.palette[sigil.side] : data.palette.elements[sigil.element].signal);
      sockets.forEach((socket, i) => {
        const sigil = ritual.sigils[i];
        cls(socket.node, 'filled', !!sigil);
        cls(socket.node, 'free', !!sigil?.free);
        show(socket.mark, !!sigil);
        if (!sigil) return;
        setGlyph(socket.mark, sigil.type);
        css(socket.mark, 'color', colour(sigil));
      });
      text(name, data.cataclysms[ritual.cataclysm]?.name ?? '');
      const tones = [ritual.dominant, ritual.undertone];
      chips.forEach((chip, i) => {
        show(chip, !!tones[i]);
        if (tones[i]) css(chip, 'background', data.palette.elements[tones[i]].signal);
      });
      const read = ui.stroke?.form ?? ritual.form;
      icons.forEach((icon) => cls(icon.node, 'lit', icon.form === read));
      const { used, max } = ui.stroke?.ink ?? ritual.ink;
      css(ink, 'width', `${max ? 100 * Math.max(0, 1 - used / max) : 0}%`);
    },
  };
}
