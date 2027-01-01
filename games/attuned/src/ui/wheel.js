// The attunement wheel of the desktop, and the medallion a companion has in its place (VISUAL.md 11.4).
import { attr, cls, control, css, el, replay, show, svg, text } from './dom.js';
import { GLYPHS, glyph, setGlyph } from './glyphs.js';

export const ANGLES = { frost: 162, fire: 90, storm: 18, stone: 306, void: 234 };
export const KEYS = { frost: 'Q', fire: 'E', storm: 'R', stone: 'T', void: 'F' };
const INNER = 28;
const OUTER = 74;
// The capacitor stands right of the wheel: the labels on that side go over and under it instead.
const AWAY = { storm: [132, -30], stone: [142, 178] };
const COMPANION = { minotaur: 'borran', naga: 'ysra', heron: 'hernshaw' };

export const polar = (r, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return [+(r * Math.cos(a)).toFixed(2), +(-r * Math.sin(a)).toFixed(2)];
};

/** A petal: the ring sector from angle `a` to `b` (counter-clockwise, 0 is east). */
export function petal(r0, r1, a, b) {
  return `M${polar(r1, a)}A${r1} ${r1} 0 0 0 ${polar(r1, b)}L${polar(r0, b)}A${r0} ${r0} 0 0 1 ${polar(r0, a)}Z`;
}

export const arc = (r, a, b) => `M${polar(r, a)}A${r} ${r} 0 0 0 ${polar(r, b)}`;

export function drawGlyph(parent, name, x, y, size, className) {
  const at = svg('g', { class: className, transform: `translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})` }, parent);
  at.innerHTML = GLYPHS[name];
  return at;
}

export const spellsOf = (data, element) => {
  const at = data.actors.wolf.elements.indexOf(element) * 4;
  return data.actors.wolf.spells.slice(at, at + 4).map((id) => data.spells[id]);
};

export const cooling = (actor, spell, time) => Math.max(0, (actor.cd[spell.id]?.readyAt ?? 0) - time);

/** Which reaction a first spell of `element` would set off on the Ashen under the aim, or null. */
export function hintFor({ s, sim, data }, actor, targetId, element) {
  if (s.actors.find((a) => a.id === targetId)?.side !== 'ashen') return null;
  // Only the attunement he wears counts its Afterglow: after a shift it would be another one.
  const sheath = element === actor.element ? actor.afterglow?.element ?? null : null;
  return sim.predictReaction(targetId, element, spellsOf(data, element)[0].tags, sheath);
}

export function createWheel(parent, { input, data, assets }) {
  const node = el('div', 'wheel', parent);
  el('i', 'disc', node);
  const face = svg('svg', { viewBox: '-90 -90 180 180' }, node);
  const petals = data.actors.wolf.elements.map((element) => {
    const a = ANGLES[element];
    const tones = data.palette.elements[element];
    const group = svg('g', { class: `petal ${element}` }, face);
    group.style.setProperty('--signal', tones.signal);
    group.style.setProperty('--dark', tones.dark);
    group.style.setProperty('--pale', tones.pale);
    const shape = petal(INNER, OUTER, a - 34, a + 34);
    svg('path', { d: shape, class: 'back' }, group);
    const front = svg('path', { d: shape, class: 'front' }, group);
    front.setAttribute('role', 'button');
    input.bindButton(front, `shift:${element}`);
    drawGlyph(group, element, ...polar(49, a), 22, 'mark');
    svg('text', { x: polar(65, a)[0], y: polar(65, a)[1] + 4 }, group).textContent = KEYS[element];
    const pips = [-21, -7, 7].map((off) => {
      const [cx, cy] = polar(OUTER, a + off);
      return svg('circle', { cx, cy, r: 3.2, class: 'ready' }, group);
    });
    svg('path', { d: arc(OUTER, a + 15, a + 29), class: 'track' }, group);
    const mobile = svg('path', { d: arc(OUTER, a + 15, a + 29), class: 'mobile', pathLength: 100 }, group);
    const notch = svg('path', { d: petal(OUTER + 2, OUTER + 10, a - 5, a + 5), class: 'notch' }, group);
    const [px, py] = polar(100, a);
    const [hx, hy] = AWAY[element] ?? [90 + px, 90 + py];
    const hint = el('span', `hint ${hx < 90 ? 'left' : 'right'}`, node);
    hint.style.left = `${hx}px`;
    hint.style.top = `${hy}px`;
    return { element, group, pips, mobile, notch, hint };
  });

  const core = svg('g', { class: 'core' }, face);
  svg('circle', { r: 26 }, core);
  const coreGlyph = svg('g', { class: 'mark', transform: 'translate(-18 -18) scale(1.5)' }, core);
  const after = svg('circle', { r: 29.5, class: 'afterglow', pathLength: 100, transform: 'rotate(-90)' }, face);
  const diamonds = data.actors.wolf.elements.map((element, i) => {
    const [x, y] = polar(86, 130 - i * 20);
    const d = svg('path', { d: `M${x} ${y - 5}l5 5-5 5-5-5z`, class: 'cadence' }, face);
    d.style.setProperty('--signal', data.palette.elements[element].signal);
    return d;
  });

  const medallion = control(input, 'sig', 'medallion', node);
  const coin = el('img', 'coin', medallion);
  const locked = glyph('locked', medallion);
  const badge = el('div', 'badge', medallion);
  const icon = el('img', null, badge);
  const sweep = svg('svg', { viewBox: '0 0 64 64', class: 'sweep' }, badge);
  const pie = svg('circle', { cx: 32, cy: 32, r: 23, pathLength: 100 }, sweep);
  const seconds = el('span', 'secs', badge);
  el('span', 'key', badge, 'Q');
  let shown = '';
  let companion = '';

  function attunement(ctx, actor) {
    const { s, ui } = ctx;
    for (const p of petals) {
      const active = actor.element === p.element;
      cls(p.group, 'active', active);
      const spells = spellsOf(data, p.element);
      p.pips.forEach((pip, i) => cls(pip, 'lit', !cooling(actor, spells[i], s.time)));
      const left = cooling(actor, spells[3], s.time);
      attr(p.mobile, 'stroke-dasharray', `${left ? (1 - left / spells[3].cd) * 100 : 100} 100`);
      const reaction = hintFor(ctx, actor, ui.hoverId, p.element);
      cls(p.group, 'reacting', !!reaction);
      show(p.hint, !!reaction);
      if (reaction) text(p.hint, data.reactions[reaction].name);
    }
    if (actor.element !== shown) {
      shown = actor.element;
      coreGlyph.innerHTML = GLYPHS[shown];
      css(core, '--signal', data.palette.elements[shown].signal);
      replay(core, 'flip');
    }
    const glow = actor.afterglow;
    const k = glow ? Math.max(0, Math.min(1, (glow.until - s.time) / data.tuning.afterglow.dur)) : 0;
    show(after, k > 0);
    if (k > 0) {
      css(after, 'stroke', data.palette.elements[glow.element].signal);
      attr(after, 'stroke-dasharray', `${k * 100} 100`);
    }
    const { steps } = actor.cadence;
    diamonds.forEach((d, i) => cls(d, 'lit', i < steps));
    cls(node, 'pulse', steps >= data.tuning.cadence.max);
  }

  function signature({ s, ui }, actor) {
    const def = data.actors[actor.kind];
    const spell = data.spells[def.spells[4]];
    if (actor.kind !== companion) {
      companion = actor.kind;
      coin.src = assets.image(`art/icons/${COMPANION[companion]}-5.webp`);
      icon.src = assets.image(`art/icons/${spell.icon}.webp`);
      setGlyph(locked, def.elements[0]);
      css(locked, 'color', data.palette.elements[def.elements[0]].signal);
    }
    const heron = actor.kind === 'heron';
    cls(medallion, 'heron', heron);
    cls(medallion, 'death', heron && actor.coin === 'death');
    const left = cooling(actor, spell, s.time);
    const k = left ? Math.min(1, left / spell.cd) : 0;
    attr(pie, 'stroke-dasharray', `${k * 100} 100`);
    attr(pie, 'stroke-dashoffset', `${-(1 - k) * 100}`);
    text(seconds, left > 1 ? String(Math.ceil(left)) : '');
    cls(medallion, 'pressed', !!ui.pressed.sig);
    cls(medallion, 'armed', ui.orderCursor?.slot === 'sig');
  }

  return {
    node,
    update(ctx, actor) {
      const wolf = actor.kind === 'wolf';
      cls(node, 'companion', !wolf);
      show(face, wolf);
      show(medallion, !wolf);
      petals.forEach((p) => wolf || show(p.hint, false));
      if (wolf) attunement(ctx, actor);
      else signature(ctx, actor);
    },
  };
}
