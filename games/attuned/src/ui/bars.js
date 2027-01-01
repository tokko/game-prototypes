// What floats over the world: enemy bars, reaction names, a foretold cataclysm, the aim hint.
import { css, el, show, text } from './dom.js';
import { createPips } from './pips.js';
import { hintFor } from './wheel.js';

const BARS = 14;
const NEAR = 30;          // metres within which an enemy shows its bars (VISUAL.md 9.1)
const NAMES = 6;
const SHARED = 0.3;       // victims of one reaction within this share one name
const FIRST = 1.5;
const LATER = 0.7;

export function createLabels(parent, { render, data, sim }) {
  const spot = { px: 0, py: 0, visible: false };
  const layer = el('div', 'world', parent);

  const bars = Array.from({ length: BARS }, () => {
    const node = el('div', 'ebar', layer);
    const pips = createPips(node, data);
    const ward = el('div', 'ward', node);
    const wardFill = el('i', null, ward);
    const health = el('i', null, el('div', 'health', node));
    const poise = el('div', 'poise', node);
    return { node, pips, ward, wardFill, health, poise, poiseFill: el('i', null, poise) };
  });
  const names = Array.from({ length: NAMES }, () => ({ node: el('div', 'reaction', layer), until: 0 }));
  const foretold = el('div', 'foretold', layer);
  const hint = el('div', 'cursorhint', layer);
  const shownAt = new Map();
  const queued = [];          // [node, transform or null], written only when every point is projected
  let next = 0;

  // Projecting may read the layout: reads first, then writes, or the browser lays out once per label.
  function place(node, x, y, z) {
    const at = render.project(x, y, z, spot);
    queued.push([node, at?.visible ? `translate(${Math.round(at.px)}px, ${Math.round(at.py)}px) translate(-50%, -100%)` : null]);
  }

  function write() {
    for (const [node, transform] of queued) {
      show(node, !!transform);
      if (transform) css(node, 'transform', transform);
    }
    queued.length = 0;
  }

  function enemies({ s }) {
    const me = s.actors.find((a) => a.id === s.controlled);
    const far = (a) => (me ? Math.hypot(a.x - me.x, a.z - me.z) : 0);
    const seen = s.actors
      .filter((a) => a.side === 'ashen' && a.alive && !a.hidden && (far(a) < NEAR || a.hp < a.hpMax))
      .sort((a, b) => far(a) - far(b));
    bars.forEach((bar, i) => {
      const actor = seen[i];
      if (!actor) return show(bar.node, false);
      return place(bar.node, actor.x, actor.y + actor.h + 0.35, actor.z);
    });
    return (time) => seen.slice(0, BARS).forEach((actor, i) => fill(bars[i], actor, time));
  }

  function fill(bar, actor, time) {
    show(bar.ward, actor.ward.max > 0);
    if (actor.ward.max > 0) {
      css(bar.wardFill, 'width', `${(100 * actor.ward.v) / actor.ward.max}%`);
      css(bar.wardFill, 'background-color', data.palette.elements[actor.ward.element]?.signal ?? data.palette.hud.parchment);
    }
    css(bar.health, 'width', `${(100 * Math.max(0, actor.hp)) / actor.hpMax}%`);
    const cracked = actor.statuses.some((x) => x.id === 'cracked');
    show(bar.poise, cracked);
    if (cracked) css(bar.poiseFill, 'width', `${100 * Math.max(0, 1 - actor.poise / actor.poiseMax)}%`);
    bar.pips.update(actor.statuses, time);
  }

  function cursorHint(ctx) {
    const { s, ui } = ctx;
    const me = s.actors.find((a) => a.id === s.controlled);
    const wolf = me?.kind === 'wolf' && ui.layout === 'desktop';
    const reaction = wolf ? hintFor({ s, sim, data }, me, ui.hoverId, me.element) : null;
    text(hint, reaction ? data.reactions[reaction].name : '');
    if (reaction) place(hint, ui.aim.x, ui.aim.y + 0.4, ui.aim.z);
    else show(hint, false);
  }

  function warning({ s }) {
    const ritual = s.rituals.find((r) => r.side === 'ashen' && r.cataclysm
      && (r.phase === 'drawing' || r.phase === 'gathering'));
    text(foretold, ritual ? data.cataclysms[ritual.cataclysm]?.name ?? '' : '');
    if (!ritual) return show(foretold, false);
    const at = ritual.footprint?.centre ?? ritual;
    return place(foretold, at.x, ritual.y + 2.5, at.z);
  }

  return {
    update(ctx) {
      const fillBars = enemies(ctx);
      warning(ctx);
      cursorHint(ctx);
      for (const name of names) {
        const life = name.until - ctx.s.time;
        if (life <= 0 || !name.at) {
          show(name.node, false);
          continue;
        }
        place(name.node, name.at.x, name.at.y + 0.4 * (1 - life / name.dur), name.at.z);
      }
      write();
      fillBars(ctx.s.time);
    },
    /** The name once at the first victim; large the first time it is ever seen. */
    reaction(event) {
      if (event.echo || event.time - (shownAt.get(event.id) ?? -1) < SHARED) return;
      shownAt.set(event.id, event.time);
      const name = names[next++ % NAMES];
      name.dur = event.first ? FIRST : LATER;
      name.until = event.time + name.dur;
      // Names that are still up at the same place push this one higher.
      const under = names.filter((n) => n !== name && n.at && n.until > event.time && Math.hypot(n.at.x - event.x, n.at.z - event.z) < 4);
      name.at = { x: event.x, y: Math.max(event.y + 0.6, ...under.map((n) => n.at.y + 0.9)), z: event.z };
      text(name.node, data.reactions[event.id].name);
      name.node.classList.toggle('first', !!event.first);
      const colour = (key) => data.palette.elements[key]?.signal
        ?? data.statuses[key]?.colour ?? data.palette.impact;
      css(name.node, '--prime', colour(event.prime));
      css(name.node, '--trigger', colour(event.trigger));
    },
    clear() {
      names.forEach((n) => { n.until = 0; });
      shownAt.clear();
    },
  };
}
