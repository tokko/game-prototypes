// Short words: the prompt line, news of the valley, and the way back after a defeat.
import { isPlanted } from '../input/spells.js';
import { cls, control, el, show, text } from './dom.js';
import { glyph } from './glyphs.js';

const HOLD = 3;       // seconds a piece of news stays

export function createToast(parent, { input, layout }) {
  const desktop = layout === 'desktop';
  const news = el('div', 'news', parent);
  let until = 0;
  // Born hidden: it fades out when a reason goes, never at the start.
  const prompt = desktop ? el('div', 'prompt gone', parent) : control(input, 'interact', 'prompt gone', parent);
  const key = desktop ? el('kbd', null, prompt, 'G') : glyph('mark', prompt, 'waystone');
  const verb = el('span', null, prompt);
  const fallen = el('div', 'fallen', parent);
  el('p', null, fallen, 'The threads hold you no longer.');
  control(input, 'restart', 'button', fallen).textContent = 'Rise at the last waystone';

  return {
    say(line, now) {
      text(news, line);
      until = now + HOLD;
    },
    update({ s, ui }) {
      show(news, ui.now < until);
      const actor = s.actors.find((a) => a.id === s.controlled);
      const planted = isPlanted(s, actor);
      const near = s.interact?.text ?? '';
      // In the circle the desktop line tells the keys; the phone has no room there for a button.
      const line = planted ? (desktop ? '1 to 4 inscribe. Drag to draw. Tab to leave.' : '') : near;
      cls(prompt, 'planted', planted);
      cls(prompt, 'gone', !line);
      show(key, !planted);
      if (line) text(verb, line);
      show(fallen, s.mode === 'defeat');
    },
  };
}
