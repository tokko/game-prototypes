// The attunement button of the phone and the wheel that opens under the thumb (VISUAL.md 12.3).
import { attr, cls, control, css, el, show, svg, text } from './dom.js';
import { GLYPHS, glyph, setGlyph } from './glyphs.js';
import { ANGLES, arc, cooling, drawGlyph, hintFor, petal, polar, spellsOf } from './wheel.js';

const RADIUS = 100;
const HINT_ARC = 24;       // half the rim arc of one element, degrees
const GHOST = 40;          // the first-use marks stand this far from the button's middle
const SEEN = 'attuned.flick.v1';

export function createAtt(parent, layer, { input, data, assets }) {
  const node = control(input, 'att', 'att', parent);
  const face = svg('svg', { viewBox: '-32 -32 64 64', class: 'face' }, node);
  const core = svg('g', { class: 'core', transform: 'translate(-15 -15) scale(1.25)' }, face);
  const after = svg('circle', { r: 21, class: 'afterglow', pathLength: 100, transform: 'rotate(-90)' }, face);
  const rims = data.actors.wolf.elements.map((element) => {
    const d = svg('path', { d: arc(28, ANGLES[element] - HINT_ARC, ANGLES[element] + HINT_ARC), class: 'rimarc' }, face);
    d.style.setProperty('--signal', data.palette.elements[element].signal);
    return d;
  });
  const icon = el('img', 'art', node);
  const sweep = svg('svg', { viewBox: '0 0 64 64', class: 'sweep' }, node);
  const pie = svg('circle', { cx: 32, cy: 32, r: 23, pathLength: 100 }, sweep);
  const seconds = el('span', 'secs', node);
  // First use: the five directions, drawn over the button in the fight until the first flick.
  let ghost = null;
  if (localStorage.getItem(SEEN) !== '1') {
    ghost = svg('svg', { viewBox: '-52 -52 104 104', class: 'ghost' }, node);
    svg('circle', { r: GHOST, class: 'way' }, ghost);
    for (const element of data.actors.wolf.elements) {
      const [x, y] = polar(GHOST, ANGLES[element]);
      svg('circle', { cx: x, cy: y, r: 9, class: 'dot' }, ghost);
      drawGlyph(ghost, element, x, y, 14, 'mark').style.color = data.palette.elements[element].signal;
    }
  }
  /** One reaction by name, marked with its element when that is not the one he wears. */
  function label(parent) {
    const line = el('span', 'name', parent);
    const mark = glyph('of', line);
    const words = el('span', null, line);
    return (reaction, element, worn) => {
      const other = !!reaction && element !== worn;
      show(mark, other);
      if (other) {
        setGlyph(mark, element);
        css(mark, 'color', data.palette.elements[element].signal);
      }
      text(words, reaction ? data.reactions[reaction].name : '');
    };
  }

  const named = label(node);

  const flick = el('div', 'flick off', layer);
  const wheel = svg('svg', { viewBox: `${-RADIUS} ${-RADIUS} ${RADIUS * 2} ${RADIUS * 2}` }, flick);
  const sectors = data.actors.wolf.elements.map((element) => {
    const a = ANGLES[element];
    const group = svg('g', { class: 'sector' }, wheel);
    group.style.setProperty('--signal', data.palette.elements[element].signal);
    group.style.setProperty('--dark', data.palette.elements[element].dark);
    svg('path', { d: petal(28, RADIUS - 1, a - 35, a + 35) }, group);
    const [cx, cy] = polar(62, a);
    drawGlyph(group, element, cx, cy - 8, 22, 'mark');
    svg('text', { x: cx, y: cy + 16 }, group).textContent = data.elements[element].name;
    const pips = [-15, -5, 5, 15].map((off) => {
      const [cx, cy] = polar(91, a + off);
      return svg('circle', { cx, cy, r: 2.6 }, group);
    });
    return { element, group, pips };
  });
  const picked = label(flick);        // the open wheel hides the one beside the button

  let shown = '';

  function attunement(ctx, actor) {
    const { s, ui } = ctx;
    if (actor.element !== shown) {
      shown = actor.element;
      core.innerHTML = GLYPHS[shown];
      css(node, '--signal', data.palette.elements[shown].signal);
    }
    const found = {};
    data.actors.wolf.elements.forEach((element, i) => {
      const mobile = spellsOf(data, element)[3];
      found[element] = hintFor(ctx, actor, ui.aim.targetId, element);
      cls(rims[i], 'lit', !cooling(actor, mobile, s.time));
      cls(rims[i], 'hint', !!found[element]);
    });
    // The sector under the thumb, else what he wears, else any attunement that would react.
    const of = ui.flick?.sector
      ?? (found[actor.element] ? actor.element : data.actors.wolf.elements.find((e) => found[e]));
    named(ui.flick ? null : found[of], of, actor.element);      // the wheel covers it
    picked(found[of], of, actor.element);
    const glow = actor.afterglow;
    const k = glow ? Math.max(0, Math.min(1, (glow.until - s.time) / data.tuning.afterglow.dur)) : 0;
    show(after, k > 0);
    if (k > 0) {
      css(after, 'stroke', data.palette.elements[glow.element].signal);
      attr(after, 'stroke-dasharray', `${k * 100} 100`);
    }
  }

  function open({ s, ui }, actor) {
    show(flick, !!ui.flick);
    if (!ui.flick) return;
    // Under the thumb, but never off the screen.
    const x = Math.min(window.innerWidth - RADIUS, Math.max(RADIUS, ui.flick.x));
    const y = Math.min(window.innerHeight - RADIUS, Math.max(RADIUS, ui.flick.y));
    css(flick, 'transform', `translate(${x - RADIUS}px, ${y - RADIUS}px)`);
    for (const sector of sectors) {
      cls(sector.group, 'picked', ui.flick.sector === sector.element);
      cls(sector.group, 'current', actor.element === sector.element);
      spellsOf(data, sector.element).forEach((spell, i) => cls(sector.pips[i], 'lit', !cooling(actor, spell, s.time)));
    }
  }

  /** For a companion, and for Hernshaw's coin in the circle, this is the signature button. */
  function update(ctx, actor, planted) {
    const wolf = actor.kind === 'wolf';
    const spell = wolf ? null : data.spells[data.actors[actor.kind].spells[4]];
    const coin = actor.kind === 'heron' && planted;
    show(node, wolf || !planted || coin);
    show(face, wolf);
    show(icon, !wolf);
    cls(node, 'coin', coin);
    cls(node, 'death', coin && actor.coin === 'death');
    cls(node, 'pressed', !!ctx.ui.pressed.att);
    open(ctx, actor);
    if (ghost && ctx.ui.flick?.sector) {
      localStorage.setItem(SEEN, '1');
      ghost.remove();
      ghost = null;
    }
    if (ghost) show(ghost, wolf && !planted && !ctx.s.paused && !ctx.ui.flick);
    const left = wolf ? 0 : cooling(actor, spell, ctx.s.time);
    const k = left ? Math.min(1, left / spell.cd) : 0;
    attr(pie, 'stroke-dasharray', `${k * 100} 100`);
    attr(pie, 'stroke-dashoffset', `${-(1 - k) * 100}`);
    text(seconds, left > 1 ? String(Math.ceil(left)) : '');
    if (wolf) return attunement(ctx, actor);
    named(null);
    show(after, false);
    const path = assets.image(`art/icons/${coin ? 'hernshaw-5' : spell.icon}.webp`);
    if (icon.getAttribute('src') !== path) icon.src = path;
    return undefined;
  }

  return { node, update };
}
