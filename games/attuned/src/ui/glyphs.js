// Every glyph, drawn in code on a 24 px grid with 2 px lines (VISUAL.md 7b.1 and 11.4).
import { el, html } from './dom.js';

const turn = (degrees, r, cx = 12, cy = 12) => {
  const a = (degrees * Math.PI) / 180;
  return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
};
const path = (d, more = '') => `<path d="${d}"${more}/>`;
const solid = ' fill="currentColor" stroke="none"';
const circle = (cx, cy, r, more = '') => `<circle cx="${cx}" cy="${cy}" r="${r}"${more}/>`;

// Six arms, one barb on each.
const star = [0, 60, 120, 180, 240, 300].map((k) => {
  const at = turn(k - 90, 5.5);
  const [x, y] = at.split(' ').map(Number);
  return `M12 12L${turn(k - 90, 10)}M${at}L${turn(k - 40, 3.6, x, y)}`;
}).join('');

const spiral = `M${Array.from({ length: 34 }, (_, i) => turn(i * 16.4, 1.5 + i * 0.25)).join('L')}`;
const ticks = [...Array(12).keys()].map((i) => `M${turn(i * 30, 7)}L${turn(i * 30, 10.5)}`).join('');
const flame = 'M12 2C13.5 7 19 9.5 19 15a7 7 0 0 1-14 0c0-3.5 2.2-5 3.500-7.500C9.500 9 10 10 11 10c1.500-2 1.500-5 1-8z';
const bolt = 'M14.500 2L7.500 12.500h5L9.500 22M12.500 12.500l5 4.500-2 4.500';
const stone = 'M12 2.500L21 10l-.6 2H3.600L3 10zM4.200 15h15.600L17.500 21.500h-11z';

export const GLYPHS = {
  frost: path(star),
  fire: path(flame) + path('M12 12.500c2 2.500 3 3.500 2 5.500a2.300 2.300 0 0 1-4.200-1.200c0-2 1.200-3 2.200-4.300z'),
  storm: path(bolt),
  stone: path(stone),
  void: circle(12, 12, 9.5) + circle(14, 10, 4, solid),
  tide: path('M4 12c0-6 6-9 11-7s4 7 0 7c-3 0-3-3-1-3.500M3 16h18M6 20h14'),
  lifedeath: path('M12 3c6 3 6 6 0 9s-6 6 0 9A9 9 0 0 1 12 3z', solid) + circle(12, 12, 9),

  strike: path('M12 22L4.500 4h15z'),
  bind: circle(8.5, 12, 5.5) + circle(15.5, 12, 5.5),
  dwell: path('M4 16h16') + circle(12, 8, 3, solid),
  echo: path('M4 19a8 8 0 0 1 16 0M7 19a5 5 0 0 1 10 0M10 19a2 2 0 0 1 4 0'),

  pillar: circle(12, 12, 4.5, solid),
  rift: path('M4 20L20 4'),
  wave: path('M3 17C6 6 18 6 21 17'),
  field: circle(12, 12, 8.5),
  chain: path('M3 17L8 6l5 12 5-12 3 7'),
  vortex: path(spiral),

  frozen: path('M12 1l9.500 5.500v11L12 23l-9.500-5.500v-11z') + path('M12 6v12M6.800 9l10.400 6M6.800 15l10.400-6'),
  cracked: path(stone) + path('M13 4l-3 5 4 3-3 4 2 5'),
  slagged: path('M12 3c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12zM6.500 16h11', ''),
  hollow: circle(12, 12, 9) + circle(12, 12, 4, solid),
  soaked: path('M12 2c2.500 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1.500-4 4-8zM3 18c3-4 6 3 9 0s6-4 9 0'),
  wither: path('M18 4C9 5 6 12 6 18l-2 3M6 18c8 0 12-6 12-14M12 14v7m-3-3l3 3 3-3'),
  mend: path('M18 6C9 7 6 14 6 20M6 20c8 0 12-6 12-14M6 8V2m-3 3l3-3 3 3'),
  flow: path('M7 21c-3-4 3-6 0-10V4M12 21c-3-4 3-6 0-10V2M17 21c-3-4 3-6 0-10V4'),
  magnetised: path('M5 3v9a7 7 0 0 0 14 0V3h-4v9a3 3 0 0 1-6 0V3zM5 7h4M15 7h4'),
  stasis: path(ticks),
  mired: path('M4 6h16L12 15zM3 20c3-4 6 3 9 0s6-4 9 0'),
  silenced: path('M20 9a9 9 0 1 0 .500 6M5 19L19 5'),
  blinded: path('M3 10c5 7 13 7 18 0M7 14.500L5 18M12 16v4M17 14.500l2 3.500'),

  flag: path('M6 22V3h12l-3 4.500 3 4.500H6'),
  brackets: path('M8 4H4v16h4M16 4h4v16h-4'),
  chevrons: path('M4 9l4-5 4 5M12 9l4-5 4 5M4 17l4-5 4 5M12 17l4-5 4 5M3 21h18'),
  ward: path('M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z') + circle(12, 11, 4),
  claw: path('M4 20C6 12 9 7 14 3M9 21c2-7 5-11 10-15M14 21c1.500-4 3.500-7 7-10'),
  blade: path('M5 19L19 3l1 4L9 19zM4 15l6 6M4 21l3-3'),
  ring: circle(12, 12, 8.5) + circle(12, 12, 3),
  map: path('M3 6l6-2 6 3 6-2v13l-6 2-6-3-6 2zM9 4v13M15 7v13'),
  pause: path('M8 4v16M16 4v16'),
  play: path('M7 4l13 8-13 8z'),
  cross: path('M5 5l14 14M19 5L5 19'),
  again: path('M19 7a8 8 0 1 0 1 7M20 2v6h-6'),
  feather: path('M20 3C9 6 6 12 6 18l-3 4M6 18c8 0 13-6 14-15M9 14h6M11 10h5'),
  thread: path('M12 2v7M9 9h6v3H9zM12 12v10M7 22h10'),
  waystone: path('M9 22L8 5l4-3 4 3-1 17zM10 9h4M11 13h2'),
};

export const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" `
  + `stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name] ?? circle(12, 12, 6)}</svg>`;

/** A node holding one glyph; `setGlyph` changes it. */
export function glyph(className, parent, name) {
  const node = el('i', `glyph ${className}`, parent);
  if (name) setGlyph(node, name);
  return node;
}

export const setGlyph = (node, name) => html(node, icon(name));
