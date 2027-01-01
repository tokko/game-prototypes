// The valley from above, painted in code from the world itself (VISUAL.md 14). North is up.
import { WORLD } from '../core/constants.js';
import { LAYOUTS } from '../world/layout/index.js';
import { createWorldQuery } from '../world/query.js';
import { el } from './dom.js';
import { paintGround } from './mapground.js';

const SIZE = 720;
const K = SIZE / (WORLD.half * 2);
const at = (v) => (v + WORLD.half) * K;
const title = (id) => id.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

export function createMap(parent, { data }) {
  const canvas = el('canvas', 'map', parent);
  canvas.width = canvas.height = SIZE;
  let ground = null;
  let k = 1;                // marks and names grow when the sheet is shown small, so they stay legible
  const { world, palette } = data;

  function dot(g, x, z, r, fill) {
    g.fillStyle = fill;
    g.strokeStyle = palette.hud.ink;
    g.lineWidth = 3 * k;
    g.beginPath();
    g.arc(at(x), at(z), r * k, 0, Math.PI * 2);
    g.stroke();
    g.fill();
  }

  function label(g, x, z, words, colour) {
    g.font = `${16 * k}px ${SERIF}`;
    g.textAlign = 'center';
    g.lineWidth = 4 * k;
    g.strokeStyle = palette.hud.ink;
    const y = Math.max(16 * k, at(z) - 10 * k);
    g.strokeText(words, at(x), y);
    g.fillStyle = colour;
    g.fillText(words, at(x), y);
  }

  return {
    draw(s) {
      ground ??= paintGround(createWorldQuery(LAYOUTS), LAYOUTS, data, SIZE);
      k = Math.max(1, (0.62 * SIZE) / (canvas.clientWidth || SIZE));
      const g = canvas.getContext('2d');
      g.drawImage(ground, 0, 0);
      const skip = new Set(['left_tooth', 'right_tooth', 'abbey_tower']);
      for (const [id, place] of Object.entries(world.landmarks)) {
        if (!skip.has(id)) label(g, place.x, place.z, title(id), palette.hud.parchment);
      }
      for (const stone of s.waystones) dot(g, stone.x, stone.z, 6, stone.lit ? palette.life : palette.death);
      for (const anchor of s.anchors) {
        g.save();
        g.translate(at(anchor.x), at(anchor.z));
        g.rotate(Math.PI / 4);
        g.fillStyle = anchor.broken ? palette.death : palette.ashen.tell;
        g.strokeStyle = palette.hud.parchment;
        g.lineWidth = 2 * k;
        g.fillRect(-7 * k, -7 * k, 14 * k, 14 * k);
        g.strokeRect(-7 * k, -7 * k, 14 * k, 14 * k);
        g.restore();
      }
      if (s.quest?.target) {
        g.strokeStyle = palette.life;
        g.lineWidth = 3 * k;
        g.beginPath();
        g.arc(at(s.quest.target.x), at(s.quest.target.z), 13 * k, 0, Math.PI * 2);
        g.stroke();
      }
      for (const actor of s.actors) {
        if (actor.side !== 'party') continue;
        dot(g, actor.x, actor.z, actor.id === s.controlled ? 7 : 4, palette.identity[actor.kind]);
      }
    },
  };
}
