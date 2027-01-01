// The five elements of the wolf, Borran's forge fire, Ysra's tide, Hernshaw's bell and the Ashen's
// iron (VISUAL.md 13.2). Each has cast, release, impact and shift; `p.w` is the weight 0, 1 or 2.
import { bell, drops, grains, noise, tone } from './synth.js';

export const NOTES = { stone: 73.42, fire: 87.31, storm: 392, frost: 880, void: 65.41, tide: 82.41, life: 880, death: 293.66 };

const size = (p) => [0.7, 1, 1.4][p.w ?? 1];
const loud = (p) => [0.6, 0.8, 1][p.w ?? 1];

function glass(v, f, g, d, at = 0) {
  [1, 2.76, 5.4, 8.9].forEach((ratio, i) => {
    if (f * ratio > 8000) return;
    tone(v, { f: f * ratio, type: i === 0 ? 'triangle' : 'sine', at, a: 0.003, d: d / (1 + i * 0.7), g: g / (1 + i * 1.3) });
  });
}

const frost = {
  cast(v, p) {
    grains(v, { n: 6, span: 0.14, lo: 4000, hi: 7500, g: 0.07 * loud(p), d: [0.02, 0.04] });
    tone(v, { f: NOTES.frost, type: 'triangle', a: 0.12, d: 0.08, g: 0.045 });
  },
  release(v, p) {
    glass(v, p.w === 2 ? NOTES.frost / 2 : NOTES.frost * 1.5, 0.12 * loud(p), 0.22 * size(p));
    noise(v, { f: 3000, to: 7000, q: 1.5, a: 0.01, d: 0.16 * size(p), g: 0.1 * loud(p) });
  },
  impact(v, p) {
    glass(v, p.w === 2 ? NOTES.frost / 2 : NOTES.frost, 0.17 * loud(p), 0.7 * size(p));
    glass(v, NOTES.frost * 1.4983, 0.07 * loud(p), 0.5 * size(p), 0.03);
    grains(v, { n: 5 + 5 * (p.w ?? 1), span: 0.18 * size(p), lo: 4000, hi: 8000, g: 0.11 * loud(p) });
    if (p.w === 2) noise(v, { f: 2200, q: 0.8, d: 0.25, g: 0.16 });
  },
  shift(v) {
    [880, 1318.5, 1760].forEach((f, i) => glass(v, f, 0.13, 0.9, i * 0.17));
    grains(v, { n: 24, span: 0.65, lo: 4000, hi: 8500, g: 0.1 });
    noise(v, { f: 1500, to: 5000, q: 2, a: 0.45, d: 0.3, g: 0.07 });
  },
};

const fire = {
  cast(v, p) {
    noise(v, { color: 'brown', type: 'lowpass', f: 350, to: 1400, a: 0.16, d: 0.12, g: 0.22 * loud(p), flutter: 11 });
    grains(v, { n: 4, span: 0.2, lo: 1200, hi: 3500, g: 0.05 });
  },
  release(v, p) {
    noise(v, { color: 'brown', type: 'bandpass', f: 320, to: 1200, q: 0.7, a: 0.03, d: 0.25 * size(p), g: 0.55 * loud(p), flutter: 12 });
    tone(v, { f: 130, to: 70, a: 0.03, d: 0.18 * size(p), g: 0.16 * loud(p) });
    grains(v, { n: 5, span: 0.25, lo: 900, hi: 3800, g: 0.07 });
  },
  impact(v, p) {
    tone(v, { f: 120, to: 55, a: 0.02, d: 0.3 * size(p), g: 0.4 * loud(p) });
    tone(v, { f: NOTES.fire * 2, to: NOTES.fire, type: 'triangle', a: 0.03, d: 0.35 * size(p), g: 0.09 * loud(p) });
    noise(v, { color: 'brown', type: 'lowpass', f: 1800, to: 250, a: 0.025, d: 0.5 * size(p), g: 0.6 * loud(p), flutter: 9 });
    grains(v, { n: 6 + 5 * (p.w ?? 1), span: 0.4 * size(p), lo: 900, hi: 4200, g: 0.11 * loud(p), d: [0.008, 0.035] });
  },
  shift(v) {
    noise(v, { color: 'brown', type: 'lowpass', f: 180, to: 1600, a: 0.5, d: 0.25, g: 0.55, flutter: 13 });
    tone(v, { f: 110, to: 52, at: 0.5, a: 0.03, d: 0.5, g: 0.4 });
    tone(v, { f: NOTES.fire * 2, type: 'triangle', at: 0.15, a: 0.3, d: 0.5, g: 0.1 });
    grains(v, { n: 20, span: 0.8, at: 0.1, lo: 900, hi: 4000, g: 0.1, d: [0.008, 0.035] });
  },
};

function crack(v, at, g) {
  noise(v, { type: 'highpass', f: 2500, q: 0.5, at, a: 0.002, d: 0.012, g });
}

const storm = {
  cast(v, p) {
    for (let i = 0; i < 3; i++) crack(v, i * 0.035 + v.rand() * 0.02, 0.09 * loud(p));
    tone(v, { f: 100, type: 'square', cut: 900, a: 0.04, d: 0.1, g: 0.05 });
  },
  release(v, p) {
    crack(v, 0, 0.3 * loud(p));
    tone(v, { f: 200, to: 2000, glide: 0.06, type: 'sawtooth', cut: 3000, a: 0.002, d: 0.09 * size(p), g: 0.1 * loud(p) });
    tone(v, { f: 100, type: 'square', cut: 1200, a: 0.002, d: 0.16 * size(p), g: 0.07 * loud(p) });
  },
  impact(v, p) {
    crack(v, 0, 0.36 * loud(p));
    crack(v, 0.04 + v.rand() * 0.03, 0.18 * loud(p));
    tone(v, { f: 2000, to: 200, glide: 0.06, type: 'sawtooth', cut: 3000, a: 0.002, d: 0.08, g: 0.1 * loud(p) });
    tone(v, { f: 100, type: 'square', cut: 800, a: 0.002, d: 0.18, g: 0.07 * loud(p) });
    const roll = [0.5, 1.2, 2.4][p.w ?? 1];
    noise(v, { color: 'brown', type: 'lowpass', f: 420, to: 140, at: 0.02, a: 0.01, d: roll, g: 0.4 * loud(p) });
    if (p.w) noise(v, { color: 'brown', type: 'lowpass', f: 300, at: 0.19, a: 0.005, d: roll * 0.5, g: 0.2 });
  },
  shift(v) {
    for (let i = 0; i < 9; i++) crack(v, i * 0.065 + v.rand() * 0.03, 0.08 + i * 0.022);
    tone(v, { f: 200, to: 2000, glide: 0.5, type: 'sawtooth', cut: 2400, a: 0.4, d: 0.12, g: 0.05 });
    tone(v, { f: NOTES.storm * 2, at: 0.6, a: 0.002, d: 0.5, g: 0.13 });
    tone(v, { f: NOTES.storm * 4, at: 0.6, a: 0.002, d: 0.25, g: 0.05 });
    noise(v, { color: 'brown', type: 'lowpass', f: 380, to: 120, at: 0.6, a: 0.01, d: 1.4, g: 0.4 });
  },
};

const heave = (v, at = 0, g = 0.25) => noise(v, { color: 'brown', type: 'lowpass', f: 140, at, a: 0.05, d: 0.04, g });
const crunch = (v, at, n, g) => grains(v, { n, at, span: 0.2, color: 'brown', lo: 200, hi: 800, q: 1.5, g, d: [0.02, 0.07] });

function thump(v, at, f, g, d = 0.15) {
  tone(v, { f: f * 1.4, to: f * 0.8, at, a: 0.005, d: d * 1.6, g });
  tone(v, { f: f * 2, to: f, at, type: 'triangle', a: 0.005, d, g: g * 0.5 });
}

const stone = {
  cast(v, p) {
    heave(v, 0, 0.25 * loud(p));
    crunch(v, 0.03, 4, 0.18 * loud(p));
  },
  release(v, p) {
    heave(v, 0, 0.3 * loud(p));
    thump(v, 0.06, 62, 0.3 * loud(p), 0.12 * size(p));
    crunch(v, 0.07, 5, 0.25 * loud(p));
  },
  impact(v, p) {
    heave(v, 0, 0.3 * loud(p));
    thump(v, 0.05, 50, 0.46 * loud(p), 0.16 * size(p));
    crunch(v, 0.05, 6 + 4 * (p.w ?? 1), 0.38 * loud(p));
    grains(v, { n: 5 * size(p), at: 0.18, span: 0.35 * size(p), color: 'brown', lo: 500, hi: 1500, q: 4, g: 0.2, d: [0.015, 0.04] });
  },
  shift(v) {
    noise(v, { color: 'brown', type: 'bandpass', f: 180, to: 420, q: 1.2, a: 0.4, d: 0.4, g: 0.55, flutter: 7 });
    [[0.3, 73.4], [0.48, 61], [0.66, 50]].forEach(([at, f]) => thump(v, at, f, 0.32, 0.2));
    tone(v, { f: NOTES.stone * 2, type: 'triangle', at: 0.62, a: 0.03, d: 0.9, g: 0.18 });
    crunch(v, 0.62, 12, 0.3);
  },
};

const swell = (v, f, to, g, a) => tone(v, { f, to, a, d: 0.02, g });
const chime = (v, at, g = 0.05) => {
  tone(v, { f: 1046.5, at, a: 0.004, d: 0.35, g });
  tone(v, { f: 987.8, at: at + 0.14, a: 0.01, d: 0.6, g: g * 0.8 });
};

const voidness = {
  cast(v) {
    swell(v, 80, 110, 0.2, 0.22);
    swell(v, NOTES.void * 16, NOTES.void * 16, 0.025, 0.24);
  },
  release(v, p) {
    swell(v, 130, 200, 0.16 * loud(p), 0.07);
    tone(v, { f: 160, to: 40, at: 0.08, a: 0.01, d: 0.22 * size(p), g: 0.26 * loud(p) });
    chime(v, 0.08, 0.04);
  },
  impact(v, p) {
    tone(v, { f: 80, to: 30, at: 0.06, a: 0.015, d: 0.55 * size(p), g: 0.48 * loud(p) });
    tone(v, { f: NOTES.void * 2, to: NOTES.void, type: 'triangle', at: 0.06, a: 0.02, d: 0.7 * size(p), g: 0.16 * loud(p) });
    chime(v, 0.1, 0.06 * loud(p));
  },
  shift(v) {
    swell(v, 65.4, 130.8, 0.34, 0.55);
    swell(v, 196, 392, 0.07, 0.55);
    tone(v, { f: 80, to: 32, at: 0.66, a: 0.02, d: 0.8, g: 0.42 });
    chime(v, 0.68, 0.09);
  },
};

const surf = (v, o) => noise(v, { color: 'pink', type: 'lowpass', q: 1.4, ...o });
function bowl(v, at, g, d) {
  tone(v, { f: NOTES.tide * 2, at, a: 0.02, d, g });
  tone(v, { f: NOTES.tide * 2 * 2.4, at, a: 0.02, d: d * 0.7, g: g * 0.45 });
}

const tide = {
  cast(v, p) {
    surf(v, { f: 400, to: 1800, a: 0.18, d: 0.15, g: 0.24 * loud(p) });
    drops(v, { n: 3, span: 0.25 });
  },
  release(v, p) {
    surf(v, { f: 600, to: 2500, a: 0.1, d: 0.3 * size(p), g: 0.36 * loud(p), swell: [1.2, 300] });
    drops(v, { n: 4, at: 0.08, span: 0.3 * size(p) });
  },
  impact(v, p) {
    surf(v, { f: 2500, to: 400, a: 0.09, d: 0.55 * size(p), g: 0.44 * loud(p) });
    bowl(v, 0.03, 0.17 * loud(p), 0.9 * size(p));
    drops(v, { n: 4 + 3 * (p.w ?? 1), at: 0.12, span: 0.5 * size(p), g: 0.07 });
  },
  shift(v) {
    surf(v, { f: 400, to: 2200, a: 0.55, d: 0.6, g: 0.4 });
    bowl(v, 0.45, 0.2, 1.4);
    drops(v, { n: 9, at: 0.4, span: 0.7 });
  },
};

const feather = (v, at, g) => noise(v, { f: 2000 + v.rand() * 2000, q: 1.6, at, a: 0.012, d: 0.07, g, flutter: 25, depth: 0.9 });

/** One bell for both faces of the coin: Life resolves up a fifth, Death down a fifth. */
export function coinBell(v, side, at, g, d = 1.1) {
  const death = side === 'death';
  const f = death ? NOTES.death : NOTES.life;
  bell(v, { f, at, d, g, index: 0.7 });
  bell(v, { f: death ? f / 1.4983 : f * 1.4983, at: at + 0.16, d: d * 0.8, g: g * 0.6, index: 0.5 });
}

const lifedeath = {
  cast(v, p) {
    feather(v, 0, 0.12 * loud(p));
    feather(v, 0.07, 0.08);
    bell(v, { f: p.side === 'death' ? NOTES.death : NOTES.life, at: 0.05, a: 0.05, d: 0.35, g: 0.04, index: 0.4 });
  },
  release(v, p) {
    for (let i = 0; i < 3; i++) feather(v, i * 0.045, 0.14 * loud(p));
    bell(v, { f: p.side === 'death' ? NOTES.death : NOTES.life, d: 0.5 * size(p), g: 0.08 * loud(p), index: 0.6 });
  },
  impact(v, p) {
    coinBell(v, p.side, 0, 0.14 * loud(p), 0.8 * size(p));
    if (p.side === 'death') grains(v, { n: 8, span: 0.3, lo: 3200, hi: 900, g: 0.08, d: [0.015, 0.04] });
    else feather(v, 0.02, 0.08);
    if (p.w === 2) bell(v, { f: (p.side === 'death' ? NOTES.death : NOTES.life) * 2, d: 0.7, g: 0.05 });
  },
};

const knock = (v, at, f, g) => {
  tone(v, { f, to: f * 0.6, type: 'triangle', at, a: 0.003, d: 0.1, g });
  noise(v, { color: 'brown', type: 'bandpass', f: 600, q: 1, at, a: 0.002, d: 0.07, g });
};

const iron = {
  cast(v) {
    noise(v, { color: 'pink', f: 500, to: 1200, a: 0.14, d: 0.08, g: 0.09 });
  },
  release(v, p) {
    noise(v, { color: 'pink', f: 700, to: 2000, q: 1.2, a: 0.04, d: 0.12 * size(p), g: 0.18 * loud(p) });
  },
  impact(v, p) {
    knock(v, 0, 190 / size(p), 0.3 * loud(p));
    tone(v, { f: 610, at: 0.005, a: 0.002, d: 0.14 * size(p), g: 0.04 * loud(p) });
    if (p.w === 2) thump(v, 0, 55, 0.35, 0.2);
  },
};

/** Forge, not bonfire: two detuned squares through a resonant filter. */
export function forgeRing(v, at, g, d = 0.7) {
  for (const f of [174.6, 177.3]) tone(v, { f: f * 2, type: 'square', at, a: 0.003, d, g, cut: 1500, q: 7 });
  tone(v, { f: 174.6 * 5.4, at, a: 0.002, d: d * 0.4, g: g * 0.7 });
}

/** Borran burns an octave lower, with a ring of metal. */
const forge = {
  cast(v, p) {
    noise(v, { color: 'brown', type: 'lowpass', f: 200, to: 800, a: 0.2, d: 0.12, g: 0.34 * loud(p), flutter: 8 });
  },
  release(v, p) {
    noise(v, { color: 'brown', type: 'bandpass', f: 180, to: 700, q: 0.7, a: 0.04, d: 0.3 * size(p), g: 0.55 * loud(p), flutter: 9 });
    tone(v, { f: 80, to: 40, a: 0.03, d: 0.25 * size(p), g: 0.22 * loud(p) });
    forgeRing(v, 0.02, 0.035 * loud(p), 0.4);
  },
  impact(v, p) {
    tone(v, { f: 80, to: 36, a: 0.015, d: 0.4 * size(p), g: 0.44 * loud(p) });
    noise(v, { color: 'brown', type: 'lowpass', f: 900, to: 150, a: 0.02, d: 0.55 * size(p), g: 0.55 * loud(p), flutter: 8 });
    forgeRing(v, 0, 0.06 * loud(p), 0.5 * size(p));
    grains(v, { n: 7, span: 0.35 * size(p), lo: 700, hi: 2600, g: 0.1, d: [0.01, 0.04] });
  },
};

export const ELEMENTS = { frost, fire, storm, stone, void: voidness, tide, lifedeath, iron, forge };
/** The five the wolf can turn into. */
export const SHIFTS = ['frost', 'fire', 'storm', 'stone', 'void'];
export { bowl, chime, feather, glass, knock, surf, thump };
