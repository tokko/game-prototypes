// What the drawing finger hides: a loupe above it with the head of the line, and a ring that
// fills while a press is becoming a Pillar (VISUAL.md 12.4).
import { attr, css, el, show, svg, text } from './dom.js';

const SIZE = 96;
const LIFT = 85;          // its centre above the finger
const SCALE = 1.5;

export function createLoupe(parent, { data }) {
  const node = el('div', 'loupe off', parent);
  const line = svg('polyline', {}, svg('svg', { viewBox: `0 0 ${SIZE} ${SIZE}` }, node));
  const name = el('span', null, node);
  const press = el('div', 'press off', parent);
  const ring = svg('circle', { cx: 32, cy: 32, r: 27, pathLength: 100 }, svg('svg', { viewBox: '0 0 64 64' }, press));

  return {
    update({ ui }) {
      const finger = ui.finger;
      show(node, !!finger);
      show(press, !!finger && ui.stroke?.count === 1);
      if (!finger) return;
      // Near the top of the screen it moves to the side of the finger.
      const above = finger.y - LIFT - SIZE / 2 >= 0;
      const x = above ? finger.x : finger.x + (finger.x > window.innerWidth / 2 ? -LIFT : LIFT);
      const y = above ? finger.y - LIFT : Math.max(SIZE / 2, finger.y);
      css(node, 'transform', `translate(${Math.round(x - SIZE / 2)}px, ${Math.round(y - SIZE / 2)}px)`);
      const points = [];
      for (let i = 0; i < finger.trail.length; i += 2) {
        points.push(`${SIZE / 2 + (finger.trail[i] - finger.x) * SCALE},${SIZE / 2 + (finger.trail[i + 1] - finger.y) * SCALE}`);
      }
      if (points.length === 1) points.push(points[0]);      // a press: the round cap makes it a dot
      attr(line, 'points', points.join(' '));
      text(name, ui.stroke?.form ? ui.stroke.form[0].toUpperCase() + ui.stroke.form.slice(1) : '');
      css(press, 'transform', `translate(${Math.round(finger.x - 32)}px, ${Math.round(finger.y - 32)}px)`);
      const held = Math.min(1, (ui.now - finger.t0) / data.tuning.assist.pillarPress);
      attr(ring, 'stroke-dasharray', `${Math.round(held * 100)} 100`);
    },
  };
}
