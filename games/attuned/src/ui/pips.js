// Status pips: the same picture over a health bar and under a portrait (VISUAL.md 7b.1).
import { attr, cls, css, el, show, svg, text } from './dom.js';
import { GLYPHS, glyph, setGlyph } from './glyphs.js';

const SHOWN = 3;
const RIM = 2 * Math.PI * 7.25;
const LOOKS = { chill: 'frost', burn: 'fire', charge: 'storm' };     // the rest are drawn under their own name

const hasPip = (id) => !!GLYPHS[LOOKS[id] ?? id];

export function createPips(parent, data) {
  const row = el('div', 'pips', parent);
  const slots = Array.from({ length: SHOWN }, () => {
    const node = el('i', 'pip', row);
    const face = svg('svg', { viewBox: '0 0 16 16', class: 'rim' }, node);
    const rim = svg('circle', { cx: 8, cy: 8, r: 7.25 }, face);
    return { node, rim, mark: glyph('mark', node), stacks: el('b', null, node) };
  });
  const more = el('b', 'more', row, '+');

  return {
    node: row,
    /** The newest stands on the left. */
    update(statuses, time) {
      const known = statuses.filter((s) => hasPip(s.id)).sort((a, b) => b.t0 - a.t0);
      slots.forEach((slot, i) => {
        const status = known[i];
        show(slot.node, !!status);
        if (!status) return;
        const def = data.statuses[status.id];
        const life = status.until - status.t0;
        const left = Math.max(0, status.until - time);
        setGlyph(slot.mark, LOOKS[status.id] ?? status.id);
        css(slot.node, 'color', def.colour);
        attr(slot.rim, 'stroke-dasharray', `${(life > 0 ? Math.min(1, left / life) : 1) * RIM} ${RIM}`);
        text(slot.stacks, status.stacks > 1 ? String(status.stacks) : '');
        cls(slot.node, 'blink', left < 1);
      });
      show(more, known.length > SHOWN);
    },
  };
}
