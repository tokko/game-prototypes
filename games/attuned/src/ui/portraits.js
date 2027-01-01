// The party: portraits with their bars, pips and order slots (VISUAL.md 11.6 and 12).
import { createCells, createMana } from './cells.js';
import { attr, cls, control, css, el, show, svg, text } from './dom.js';
import { glyph, setGlyph } from './glyphs.js';
import { createPips } from './pips.js';

export const PARTY = ['wolf', 'minotaur', 'naga', 'heron'];
const KEYS = ['Z', 'X', 'C', 'V'];
const ORDERS = 3;
const PHONE_BAR = 44;
const ORDER_GLYPH = { move: 'flag', attack: 'brackets', ward: 'ward', hold: 'pause' };

const portraitPath = (data, kind) => `art/portrait-${data.actors[kind].name.toLowerCase()}.webp`;

export function createParty(parent, { input, data, assets, sim, layout }) {
  const desktop = layout === 'desktop';
  const tint = assets.image('art/portrait-varn-tint.webp');

  function member(kind, place) {
    const node = el('div', `member m${place}`, parent);
    css(node, '--identity', data.palette.identity[kind]);
    const face = control(input, `party:${place}`, 'face', node);
    const art = el('div', 'art', face);
    el('img', 'portrait', art).src = assets.image(portraitPath(data, kind));
    if (kind === 'wolf') {
      el('i', 'wash', art);
      const eyes = el('i', 'eyes', art);
      eyes.style.maskImage = eyes.style.webkitMaskImage = `url("${tint}")`;
    }
    glyph('fallen', face, 'feather');
    const sweep = svg('svg', { viewBox: '0 0 100 100', class: 'sweep' }, face);
    const arc = svg('circle', { cx: 50, cy: 50, r: 25, pathLength: 100 }, sweep);
    const out = { node, kind, place, face, arc, until: 0 };
    if (desktop) {
      el('span', 'key', node, KEYS[place]);
      out.stance = glyph('stance', node, 'blade');
    }
    if (kind === 'heron') {
      out.coin = el('img', 'coin', node);
      out.coin.src = assets.image('art/icons/hernshaw-5.webp');
    }
    const bars = el('div', 'bars', node);
    out.ward = createCells(bars, 'ward');
    out.health = el('i', null, el('div', 'health', bars));
    out.mana = createMana(bars);
    out.pips = createPips(node, data);
    out.orders = el('div', 'orders', node);
    out.slots = Array.from({ length: ORDERS }, (_, n) => {
      const slot = control(input, `order:${place}:${n}`, 'order', out.orders);
      const art = el('img', 'icon', slot);
      return { slot, art, mark: glyph('mark', slot), number: el('b', null, slot, String(n + 1)) };
    });
    out.say = el('div', 'say', node);
    return out;
  }

  const members = PARTY.map(member);

  function orderLook(slot, actor, order) {
    const spell = order?.kind === 'cast' ? data.spells[order.spell] : null;
    const wall = spell?.kind === 'bulwark';
    cls(slot.slot, 'filled', !!order);
    show(slot.art, !!spell && !wall);
    show(slot.mark, !!order && (!spell || wall));
    show(slot.number, !!order);
    if (!order) return;
    if (spell && !wall) attr(slot.art, 'src', assets.image(`art/icons/${spell.icon}.webp`));
    else setGlyph(slot.mark, wall ? 'chevrons' : order.kind === 'shift' ? order.element : ORDER_GLYPH[order.kind] ?? 'flag');
  }

  /** Hernshaw's key pulses while Crossing could raise someone. */
  function canRevive(s, heron) {
    if (!heron.alive || heron.down) return false;
    const fallen = s.actors.find((a) => a.side === 'party' && a.down);
    return !!fallen && sim.preview(heron.id, 'sig', { x: fallen.x, y: fallen.y, z: fallen.z }).ok;
  }

  function update({ s, ui }, m) {
    const actor = s.actors.find((a) => a.kind === m.kind && a.side === 'party');
    show(m.node, !!actor);
    if (!actor) return;
    const own = actor.id === s.controlled;
    cls(m.node, 'own', own);
    cls(m.node, 'down', actor.down || !actor.alive);

    const pitch = (cells, wide) => (desktop ? wide : PHONE_BAR / cells);
    const wards = Math.ceil(actor.ward.max / 5);
    m.ward.set(wards, actor.ward.v / 5, pitch(wards, 9));
    css(m.ward.node, 'color', data.palette.elements[actor.ward.element]?.signal ?? data.palette.hud.parchment);
    css(m.health, 'width', `${(100 * Math.max(0, actor.hp)) / actor.hpMax}%`);
    const columns = Math.ceil(actor.manaMax / 10);
    m.mana.set(actor.mana, actor.manaMax, pitch(columns, 7));
    m.pips.update(actor.statuses, s.time);

    if (m.kind === 'wolf') {
      const coat = data.palette.coat[actor.element];
      css(m.face, '--coat', coat.body);
      css(m.face, '--eyes', coat.eyes);
    }
    if (m.coin) {
      cls(m.coin, 'death', actor.coin === 'death');
      cls(m.node, 'revive', canRevive(s, actor));
    }

    const ritual = actor.ritual ? s.rituals.find((r) => r.id === actor.ritual) : null;
    const { plant, cooldown } = data.tuning.ritual;
    const planting = ritual?.phase === 'planting' ? Math.min(1, (s.time - ritual.t0) / plant) : 0;
    const cooling = Math.max(0, Math.min(1, (actor.ritualReadyAt - s.time) / cooldown));
    attr(m.arc, 'stroke-dasharray', `${cooling * 100} 100`);
    attr(m.arc, 'stroke-dashoffset', `${-(1 - cooling) * 100}`);
    if (m.stance) {
      setGlyph(m.stance, actor.stance === 'strategic' ? 'ring' : 'blade');
      css(m.stance, '--planting', `${planting * 360}deg`);
      cls(m.stance, 'planting', planting > 0);
    }

    const ordering = s.paused || actor.orders.length > 0;
    cls(m.node, 'ordering', ordering);
    show(m.orders, ordering);
    if (ordering) m.slots.forEach((slot, n) => orderLook(slot, actor, actor.orders[n]));
    show(m.say, ui.now < m.until);
  }

  return {
    update: (ctx) => members.forEach((m) => update(ctx, m)),
    /** One line beside a portrait. */
    say(s, actorId, line, until) {
      const actor = s.actors.find((a) => a.id === actorId);
      const found = members.find((m) => m.kind === actor?.kind);
      if (!found || !line) return;
      text(found.say, line);
      found.until = until;
    },
  };
}
