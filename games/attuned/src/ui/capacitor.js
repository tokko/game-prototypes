// Ward, health and mana of the controlled character in one instrument (VISUAL.md 11.3 and 12.2).
// A ward cell and a mana column are the same width: two mana cells fuse into one ward cell.
import { createCells, createMana } from './cells.js';
import { cls, css, el, replay, show, svg, text } from './dom.js';

const FLYERS = 3;
// From the ward row down to the clasp round the two mana rows; the rule is engraved on the stem.
const BRACKET = 'M19 4H8V12M8 28V36H14M19 29H14V43H19';

export function createCapacitor(parent, { layout, data }) {
  const desktop = layout === 'desktop';
  const pitch = desktop ? 17 : 12;
  const node = el('div', 'capacitor', parent);
  let bracket = null;
  if (desktop) {
    bracket = svg('svg', { viewBox: '0 0 20 44', class: 'bracket' }, node);
    svg('path', { d: BRACKET }, bracket);
    svg('text', { x: 9, y: 24 }, bracket).textContent = '2 : 1';
  }
  const ward = createCells(node, 'ward');
  const ghost = el('i', 'chip', ward.node);
  const broken = el('div', 'broken', ward.node);
  const closing = el('i', null, broken);
  const health = el('div', 'health', node);
  const healthFill = el('i', null, health);
  const healthNumber = el('span', 'num', node);
  const mana = createMana(node);
  const cost = el('i', 'cost', mana.node);
  const flyers = Array.from({ length: FLYERS }, () => el('i', 'flyer', node));
  let flyer = 0;
  let wardCells = 0;
  let pouredUntil = 0;

  function fly(manaEnd, wardEnd) {
    const next = flyers[flyer++ % FLYERS];
    next.style.setProperty('--x0', `${manaEnd}px`);
    next.style.setProperty('--x1', `${wardEnd}px`);
    replay(next, 'fly');
  }

  return {
    node,
    /** `spellCost` is what the armed or pressed spell would take. */
    update({ s }, actor, spellCost) {
      const cells = Math.ceil(actor.ward.max / 5);
      const filled = actor.ward.v / 5;
      ward.set(cells, filled, pitch);
      css(ward.node, 'color', data.palette.elements[actor.ward.element]?.signal ?? data.palette.hud.parchment);
      cls(ward.fill, 'striped', !!actor.ward.element);
      css(ward.fill, '--slant', `${data.actors.wolf.elements.indexOf(actor.ward.element) * 36}deg`);

      css(healthFill, 'width', `${(100 * Math.max(0, actor.hp)) / actor.hpMax}%`);
      text(healthNumber, String(Math.ceil(Math.max(0, actor.hp))));

      mana.set(actor.mana, actor.manaMax, pitch);
      const last = Math.ceil(Math.floor(actor.mana / 5) / 2);
      const take = Math.min(last, Math.ceil((spellCost ?? 0) / 10));
      show(cost, take > 0);
      css(cost, 'left', `${(last - take) * pitch}px`);
      css(cost, 'width', `${take * pitch}px`);
      cls(mana.node, 'poured', s.time < pouredUntil);

      const lock = actor.ward.lockUntil - s.time;
      show(broken, lock > 0);
      css(broken, 'width', `${cells * pitch}px`);
      if (lock > 0) css(closing, 'width', `${100 * (1 - Math.min(1, lock / data.tuning.ward.lockAfterBreak))}%`);

      const whole = Math.floor(filled);
      if (actor.ward.committing && whole > wardCells) fly(last * pitch, (whole - 1) * pitch);
      wardCells = whole;
    },
    /** Points the ward has just lost: the cells break off its end. */
    chip(amount) {
      css(ghost, 'left', `${ward.fill.offsetWidth}px`);
      css(ghost, 'width', `${(amount / 5) * pitch}px`);
      replay(ghost, 'break');
    },
    shortMana() {
      replay(mana.node, 'short');
      if (bracket) replay(bracket, 'flash');
    },
    drained: () => replay(mana.node, 'drain'),
    poured(until) {
      pouredUntil = until;
    },
  };
}
