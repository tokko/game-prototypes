// A row of equal cells: an outline for what fits, a fill for what there is. Two nodes per row.
import { css, el } from './dom.js';

export function createCells(parent, className) {
  const node = el('div', `cells ${className}`, parent);
  const empty = el('i', 'empty', node);
  const fill = el('i', 'fill', node);
  return {
    node,
    fill,
    /** `filled` may be a fraction of a cell; `pitch` is the width of one cell with its gap. */
    set(total, filled, pitch) {
      css(node, '--pitch', `${pitch}px`);
      css(empty, 'width', `${total * pitch}px`);
      css(fill, 'width', `${filled * pitch}px`);
    },
  };
}

/** Mana: two rows that fill column by column, five a cell. */
export function createMana(parent) {
  const node = el('div', 'mana', parent);
  const rows = [createCells(node, 'top'), createCells(node, 'bottom')];
  return {
    node,
    rows,
    set(mana, manaMax, pitch) {
      const columns = Math.ceil(manaMax / 10);
      const cells = Math.floor(mana / 5 + 1e-6);
      rows[0].set(columns, Math.ceil(cells / 2), pitch);
      rows[1].set(columns, Math.floor(cells / 2), pitch);
    },
  };
}
