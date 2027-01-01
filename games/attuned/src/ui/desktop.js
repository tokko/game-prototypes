// The desktop arrangement (VISUAL.md 11.2). Places are in hud-desktop.css, in 1920 x 1080 pixels.
import { isPlanted } from '../input/spells.js';
import { createCapacitor } from './capacitor.js';
import { createCompass } from './compass.js';
import { cls, control, el, show } from './dom.js';
import { glyph, setGlyph } from './glyphs.js';
import { createPause } from './pause.js';
import { createParty } from './portraits.js';
import { createRitual } from './ritual.js';
import { createSpellButton, slotModel } from './slots.js';
import { createTarget } from './target.js';
import { createToast } from './toast.js';
import { createWheel } from './wheel.js';

const SLOTS = [1, 2, 3, 4];

export function buildDesktop(hud, deps) {
  const layout = 'desktop';
  const { input, data, render } = deps;
  const anchor = (name) => el('div', `anchor ${name}`, hud);
  const [left, top, right, bottom] = ['tl', 'tc', 'tr', 'bc'].map(anchor);

  const party = createParty(left, { ...deps, layout });
  const target = createTarget(top, deps);
  const pause = createPause(top, { layout });
  const compass = createCompass(right, deps);
  const toast = createToast(bottom, { input, layout });
  const ritual = createRitual(bottom, deps);

  const block = el('div', 'block', bottom);
  el('i', 'panel', block);
  const wheel = createWheel(block, deps);
  const capacitor = createCapacitor(block, { layout, data });
  let hovered = null;
  const slots = SLOTS.map((n) => {
    const button = createSpellButton(deps, n, `slot s${n}`, block, String(n));
    button.node.addEventListener('pointerenter', () => { hovered = n; });
    button.node.addEventListener('pointerleave', () => { hovered = null; });
    return button;
  });
  const call = control(input, 'call', 'round call', block);
  glyph('mark', call, 'chevrons');
  const stance = control(input, 'stance', 'round stance', block);
  const stanceMark = glyph('mark', stance, 'blade');

  return {
    party, capacitor, toast, call,
    update(ctx) {
      const { s, ui, actor } = ctx;
      const planted = isPlanted(s, actor);
      party.update(ctx);
      target.update(ctx, planted ? 'ritualist' : null);
      pause.update(ctx);
      compass.update(ctx, render.cam.yaw);
      toast.update(ctx);
      ritual.update(ctx, actor);
      wheel.update(ctx, actor);
      let cost = 0;
      slots.forEach((button, i) => {
        const model = slotModel(ctx, actor, i + 1);
        button.update(ui, model, data.palette.identity[actor.kind]);
        if (model && (ui.pressed[i + 1] || model.armed || hovered === i + 1)) cost = model.cost;
      });
      capacitor.update(ctx, actor, cost);
      setGlyph(stanceMark, actor.stance === 'strategic' ? 'ring' : 'blade');
      cls(call, 'pressed', !!ui.pressed.call);
      cls(stance, 'pressed', !!ui.pressed.stance);
      show(call, s.actors.some((a) => a.kind === 'minotaur' && a.side === 'party' && a.alive && !a.down));
    },
  };
}
