// The phone arrangement, its own design (VISUAL.md 12). Places are in hud-phone.css, for 844 x 390.
import { isPlanted, spellOf } from '../input/spells.js';
import { createAtt } from './att.js';
import { createCapacitor } from './capacitor.js';
import { cls, control, css, el, show, text } from './dom.js';
import { glyph, setGlyph } from './glyphs.js';
import { createLoupe } from './loupe.js';
import { createPause } from './pause.js';
import { createParty } from './portraits.js';
import { createRitual } from './ritual.js';
import { createSpellButton, slotModel } from './slots.js';
import { createTarget } from './target.js';
import { createToast } from './toast.js';

const SLOTS = [1, 2, 3, 4];
const CASTERS = ['1', '2', '3', '4', 'att'];
const COMPACT = 340;          // px of safe height under which the right cluster closes up

export function buildPhone(hud, deps) {
  const layout = 'phone';
  const { input, data } = deps;
  const anchor = (name) => el('div', `anchor ${name}`, hud);
  const [left, top, right, bottom, cluster, pad] = ['tl', 'tc', 'tr', 'bc', 'br', 'bl'].map(anchor);

  const stick = el('div', 'stick', hud);
  const knob = el('i', 'knob', stick);
  const party = createParty(left, { ...deps, layout });
  const target = createTarget(top, deps);
  const pause = createPause(top, { layout });
  const toast = createToast(bottom, { input, layout });
  const ritual = createRitual(top, deps, bottom);

  const icon = (slot, className, parent, name, label) => {
    const node = control(input, slot, `round ${className}`, parent);
    const mark = glyph('mark', node, name);
    return { node, mark, label: label ? el('span', 'label', node, label) : null };
  };
  const map = icon('menu:map', 'map', right, 'map', 'MAP');
  const menu = icon('menu:pause', 'map menu-button', right, 'map', 'MENU');
  const hold = icon('pause', 'halt', right, 'pause');

  const capacitor = createCapacitor(bottom, { layout, data });
  const coin = el('img', 'coin', capacitor.node);
  coin.src = deps.assets.image('art/icons/hernshaw-5.webp');
  const cadence = el('div', 'pipsrow', bottom);
  const pips = data.actors.wolf.elements.map((element) => {
    const pip = el('i', null, cadence);
    pip.style.setProperty('--signal', data.palette.elements[element].signal);
    return pip;
  });

  const attack = icon('basic', 'attack', cluster, 'claw');
  const resume = icon('pause', 'resume', cluster, 'play', 'RESUME');
  const slots = SLOTS.map((n) => createSpellButton(deps, n, `thumb s${n}`, cluster));
  const ward = icon('ward', 'ward', cluster, 'ward');
  const flicks = el('div', 'flicks', hud);
  const att = createAtt(cluster, flicks, deps);
  const call = icon('call', 'call', cluster, 'chevrons', 'CALL');
  const stance = icon('stance', 'stance', cluster, 'blade', 'STN');
  const cancel = icon('cancel', 'cancel', cluster, 'cross');
  const loupe = createLoupe(hud, deps);
  el('div', 'turn', hud, 'Turn the phone');

  /** A spell that lasts as long as the thumb does, and is in the air. */
  const holding = ({ ui, actor }) => CASTERS.some((name) => {
    const spell = ui.pressed[name] && spellOf(data, actor, name === 'att' ? 'sig' : Number(name));
    return spell?.input === 'hold' && actor.act?.spell === spell.id;
  });

  function steer({ ui }) {
    const at = ui.stick;
    cls(stick, 'active', !!at);
    css(stick, 'left', at ? `${at.cx}px` : '');
    css(stick, 'top', at ? `${at.cy}px` : '');
    css(knob, 'transform', at ? `translate(${at.dx}px, ${at.dy}px)` : '');
  }

  return {
    party, capacitor, toast, call: call.node,
    /** Short screens close up the right cluster, so that nothing overlaps. */
    resize() {
      const high = bottom.getBoundingClientRect().top - top.getBoundingClientRect().top;
      cls(hud, 'compact', high < COMPACT);
    },
    update(ctx) {
      const { s, ui, actor } = ctx;
      const planted = isPlanted(s, actor);
      const held = s.paused;
      party.update(ctx);
      cls(hud, 'held', held);
      cls(hud, 'planted', planted);
      target.update(ctx, planted ? 'ritualist' : null);
      pause.update(ctx);
      toast.update(ctx);
      ritual.update(ctx, actor);
      let cost = 0;
      slots.forEach((button, i) => {
        const model = slotModel(ctx, actor, i + 1);
        button.update(ui, model, data.palette.identity[actor.kind]);
        if (model && (ui.pressed[i + 1] || model.armed)) cost = model.cost;
      });
      att.update(ctx, actor, planted);
      capacitor.update(ctx, actor, cost);
      show(coin, actor.kind === 'heron');
      cls(coin, 'death', actor.coin === 'death');
      show(cadence, !held && !planted && actor.kind === 'wolf' && !s.interact);
      pips.forEach((pip, i) => cls(pip, 'lit', i < actor.cadence.steps));
      steer(ctx);
      loupe.update(ctx);
      show(stick, !held && !planted);
      show(attack.node, !held && !planted);
      show(resume.node, held);
      show(ward.node, !held);
      show(stance.node, !held);
      setGlyph(stance.mark, planted ? 'ring' : 'blade');
      text(stance.label, planted ? 'leave' : 'STN');
      const planting = actor.ritual ? s.rituals.find((r) => r.id === actor.ritual) : null;
      const filled = planting?.phase === 'planting' ? Math.min(1, (s.time - planting.t0) / data.tuning.ritual.plant) : 0;
      css(stance.node, '--planting', `${filled * 360}deg`);
      show(call.node, !planted);
      show(map.node, !held && !planted);
      show(menu.node, held);
      setGlyph(hold.mark, held ? 'play' : 'pause');
      // Only a spell or a wall being aimed can be cancelled: not the wheel, the stick or the ward.
      show(cancel.node, !!ui.aiming && !held && !planted);
      cls(cluster, 'holding', holding(ctx));
      for (const [name, part] of [['basic', attack], ['ward', ward], ['call', call], ['stance', stance]]) {
        cls(part.node, 'pressed', !!ui.pressed[name]);
      }
    },
  };
}
