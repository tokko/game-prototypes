// "PAUSED" over the held world, and on the phone three hints the first time (VISUAL.md 11.8, 12.5).
import { el, show } from './dom.js';

const HINTS = ['tap ground: move', 'tap enemy: attack', 'spell, then target'];
const SEEN = 'attuned.hints.v1';

export function createPause(parent, { layout }) {
  const node = el('div', 'paused', parent);
  el('span', null, node, 'PAUSED');
  let hints = null;
  if (layout === 'phone') {
    hints = el('div', 'hints', parent);
    HINTS.forEach((line) => el('p', null, hints, line));
  }
  let first = localStorage.getItem(SEEN) !== '1';
  let was = false;

  return {
    update({ s }) {
      const held = s.paused;
      show(node, held);
      if (hints) show(hints, held && first);
      // Remembered when the first pause ends, so that the lines stay up as long as that one does.
      if (was && !held && first) {
        first = false;
        localStorage.setItem(SEEN, '1');
      }
      was = held;
    },
  };
}
