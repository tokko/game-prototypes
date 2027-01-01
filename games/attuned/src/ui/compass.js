// The strip of bearings with landmarks, threads and waystones, and the quest under it (VISUAL.md 11.5).
import { angleDelta } from '../core/math.js';
import { cls, css, el, show, text } from './dom.js';
import { glyph } from './glyphs.js';

const WIDTH = 300;
const HALF = Math.PI / 2;          // bearings visible to each side
const GAP = 16;                    // px between two marks
const CARDINALS = [['N', Math.PI], ['E', HALF], ['S', 0], ['W', -HALF]];

export function createCompass(parent, { data }) {
  const node = el('div', 'compass', parent);
  const strip = el('div', 'strip', node);
  const letters = CARDINALS.map(([letter, yaw]) => ({ node: el('span', 'cardinal', strip, letter), yaw }));
  const mark = (name, className, at) => ({ node: glyph(`mark ${className}`, strip, name), at });
  const landmarks = Object.values(data.world.landmarks).map((at) => mark('wave', 'landmark', at));
  const threads = data.world.anchors.map((at) => ({ ...mark('thread', 'anchor', at), id: at.id }));
  const stones = data.world.waystones.map((at) => mark('waystone', 'waystone', at));
  const goal = mark('flag', 'goal', null);
  const quest = el('div', 'quest', node);

  return {
    update({ s }, yaw) {
      const me = s.actors.find((a) => a.id === s.controlled);
      if (!me) return;
      const taken = [];
      // What matters most is placed first; whatever would sit on top of it is left out.
      const put = (item, bearing) => {
        const delta = angleDelta(yaw, bearing);
        const x = Math.round(WIDTH / 2 - (delta / HALF) * (WIDTH / 2 - 8));
        const free = Math.abs(delta) <= HALF && taken.every((other) => Math.abs(other - x) >= GAP);
        show(item.node, free);
        if (!free) return;
        taken.push(x);
        css(item.node, 'left', `${x}px`);
      };
      const to = (at) => Math.atan2(at.x - me.x, at.z - me.z);
      letters.forEach((l) => put(l, l.yaw));
      if (s.quest?.target) put(goal, to(s.quest.target));      // no quest until the story is in
      else show(goal.node, false);
      for (const thread of threads) {
        cls(thread.node, 'broken', s.anchors.find((a) => a.id === thread.id)?.broken);
        put(thread, to(thread.at));
      }
      [...stones, ...landmarks].forEach((m) => put(m, to(m.at)));
      text(quest, s.quest?.text ?? '');
    },
  };
}
