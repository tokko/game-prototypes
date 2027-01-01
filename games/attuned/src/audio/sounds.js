// Every other named sound: the companions' own spells and marks, wards and Bulwark, reactions, healing,
// rituals, Stillpoint, footsteps and the HUD. `play(v, p)`; `bus`, `priority` and `send` are the voice's.
import { bowl, chime, coinBell, ELEMENTS, feather, forgeRing, glass, knock, NOTES, surf, thump } from './elements.js';
import { bell, drops, grains, later, noise, tone } from './synth.js';

const sound = (play, options = {}) => ({ play, ...options });
const hud = (play, options = {}) => sound(play, { bus: 'hud', send: 0.05, priority: 4, ...options });
const party = (play, options = {}) => sound(play, { priority: 3, ...options });

// D minor pentatonic, the notes a Cadence climbs.
export const SCALE = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46];

// --- Borran, Ysra, Hernshaw: one sound of their own for each spell ---

const magmaMaul = party((v) => {
  noise(v, { color: 'pink', f: 250, to: 900, q: 1, a: 0.16, d: 0.06, g: 0.25 });
  thump(v, 0.18, 52, 0.4, 0.22);
  forgeRing(v, 0.18, 0.085, 0.8);
  grains(v, { n: 9, at: 0.2, span: 0.3, lo: 900, hi: 3000, g: 0.1, d: [0.01, 0.04] });
});

const kilnRoar = party((v) => {
  for (const [f, g] of [[82, 0.22], [87, 0.16], [124, 0.08]]) {
    tone(v, { f, to: f * 0.72, type: 'sawtooth', cut: 900, cutTo: 420, q: 3, a: 0.09, hold: 0.3, d: 0.4, g, flutter: 24, depth: 0.5 });
  }
  noise(v, { color: 'brown', type: 'bandpass', f: 520, to: 340, q: 2, a: 0.08, hold: 0.25, d: 0.45, g: 0.55 });
  noise(v, { color: 'brown', type: 'lowpass', f: 300, to: 1500, at: 0.1, a: 0.3, d: 0.5, g: 0.35, flutter: 10 });
}, { send: 0.3 });

const slagBarrage = party((v) => {
  for (let i = 0; i < 5; i++) {
    const at = i * 0.12;
    tone(v, { f: 150 - i * 8, to: 60, at, a: 0.005, d: 0.12, g: 0.24 });
    noise(v, { color: 'brown', f: 500, to: 1300, q: 1.2, at, a: 0.01, d: 0.1, g: 0.3 });
    grains(v, { n: 2, at: at + 0.02, span: 0.08, lo: 1200, hi: 3200, g: 0.07, d: [0.008, 0.02] });
  }
});

const hornCharge = party((v) => {
  [0, 0.11, 0.21, 0.3, 0.38, 0.46].forEach((at, i) => {
    thump(v, at, 60 - i, 0.22 + i * 0.025, 0.09);
    noise(v, { color: 'brown', f: 420, q: 1, at, a: 0.003, d: 0.05, g: 0.28 });
  });
  noise(v, { color: 'brown', type: 'lowpass', f: 250, to: 1400, a: 0.5, d: 0.25, g: 0.4, flutter: 12 });
  forgeRing(v, 0.5, 0.05, 0.5);
});

const tidehook = party((v) => {
  surf(v, { type: 'bandpass', f: 500, to: 2300, a: 0.14, d: 0.12, g: 0.4 });
  for (let i = 0; i < 6; i++) tone(v, { f: 1180 + v.rand() * 500, type: 'triangle', at: 0.05 + i * 0.035, a: 0.002, d: 0.06, g: 0.04 });
  drops(v, { n: 4, at: 0.2, span: 0.25 });
});

const riptide = party((v) => {
  surf(v, { f: 350, to: 2400, a: 0.4, hold: 0.25, d: 0.8, g: 0.5, swell: [1.1, 260] });
  noise(v, { color: 'brown', type: 'lowpass', f: 220, a: 0.3, hold: 0.3, d: 0.7, g: 0.4 });
  bowl(v, 0.35, 0.13, 1.4);
  drops(v, { n: 10, at: 0.5, span: 0.9 });
}, { send: 0.3 });

const constrict = party((v) => {
  surf(v, { f: 300, to: 1200, a: 0.12, d: 0.1, g: 0.3 });
  tone(v, { f: 150, to: 95, type: 'sawtooth', cut: 500, q: 5, a: 0.08, hold: 0.1, d: 0.25, g: 0.1, flutter: 17, depth: 0.8 });
  grains(v, { n: 7, span: 0.4, color: 'brown', lo: 300, hi: 900, q: 6, g: 0.25, d: [0.02, 0.05] });
});

const mirrorpool = party((v) => {
  bowl(v, 0, 0.18, 1.8);
  bell(v, { f: 659.3, at: 0.15, a: 0.15, d: 1.4, g: 0.045, ratio: 2, index: 0.5 });
  bell(v, { f: 987.8, at: 0.4, a: 0.2, d: 1.2, g: 0.03, ratio: 2, index: 0.4 });
  surf(v, { f: 900, to: 400, a: 0.3, d: 0.9, g: 0.2 });
  drops(v, { n: 7, at: 0.2, span: 1.2, g: 0.06 });
}, { send: 0.45 });

const pinions = party((v, p) => {
  for (let i = 0; i < 9; i++) feather(v, i * 0.028 + v.rand() * 0.012, 0.13);
  coinBell(v, p.side, 0.04, 0.07, 0.6);
});

const reedbed = party((v, p) => {
  noise(v, { color: 'pink', f: 1400, to: 2100, q: 2.5, a: 0.45, d: 1, g: 0.2, flutter: 6, depth: 0.5 });
  const f = p.side === 'death' ? NOTES.death : SCALE[5];
  tone(v, { f, a: 0.25, hold: 0.2, d: 0.6, g: 0.07, vib: [5, f * 0.008] });
  noise(v, { f, q: 14, a: 0.22, hold: 0.2, d: 0.55, g: 0.2 });
}, { send: 0.3 });

/** The held cut lands: one keen slice, then the bell of the side it took. */
const stillpoint = party((v, p) => {
  noise(v, { f: 5200, to: 1600, q: 2.2, a: 0.004, d: 0.16, g: 0.3 });
  tone(v, { f: 90, to: 45, a: 0.005, d: 0.3, g: 0.35 });
  coinBell(v, p.side, 0.02, 0.2, 1.6);
}, { send: 0.35 });

const moult = party((v, p) => {
  for (let i = 0; i < 7; i++) feather(v, i * 0.07, 0.14 - i * 0.012);
  coinBell(v, p.side, 0.2, 0.13, 1.4);
}, { send: 0.3 });

const crossing = party((v, p) => {
  noise(v, { color: 'pink', f: 500, to: 1900, q: 1.1, a: 0.3, d: 0.35, g: 0.34 });
  for (let i = 0; i < 4; i++) feather(v, 0.06 + i * 0.12, 0.1);
  coinBell(v, p.side, 0.1, 0.08, 1);
  coinBell(v, p.side, 0.45, 0.055, 1);
}, { send: 0.3 });

export const SPELLS = {
  magma_maul: magmaMaul, kiln_roar: kilnRoar, slag_barrage: slagBarrage, horn_charge: hornCharge,
  tidehook, riptide, constrict, mirrorpool, pinions, reedbed, stillpoint, moult, crossing,
};

// --- Character marks: no voices, only breath ---

const breathy = (v, o) => noise(v, { color: 'pink', q: 2, ...o });

const marks = {
  wolf: party((v) => {
    tone(v, { f: 92, to: 74, type: 'sawtooth', cut: 420, q: 3, a: 0.06, hold: 0.08, d: 0.2, g: 0.14, flutter: 28, depth: 0.8 });
    breathy(v, { f: 380, a: 0.06, d: 0.25, g: 0.16 });
  }),
  minotaur: party((v) => {
    for (const at of [0, 0.15]) noise(v, { color: 'brown', f: 430, to: 250, q: 2.2, at, a: 0.012, d: 0.13, g: 0.65, flutter: 40, depth: 0.7 });
    tone(v, { f: 68, to: 52, type: 'sawtooth', cut: 300, a: 0.02, d: 0.28, g: 0.11 });
  }),
  naga: party((v) => {
    breathy(v, { f: 1500, to: 900, a: 0.12, d: 0.3, g: 0.22 });
    drops(v, { n: 2, at: 0.15, span: 0.2, g: 0.05 });
  }),
  heron: party((v) => {
    tone(v, { f: 210, to: 185, type: 'sawtooth', cut: 1300, q: 5, a: 0.008, d: 0.12, g: 0.09, flutter: 34, depth: 0.9 });
    noise(v, { f: 800, q: 3, a: 0.008, d: 0.12, g: 0.2, flutter: 34, depth: 0.9 });
  }),
};

// --- Wards, Bulwark, healing, falling ---

const wards = {
  'ward:hit': sound((v) => {
    glass(v, 1318.5, 0.09, 0.22);
    noise(v, { f: 2600, q: 2, d: 0.06, g: 0.11 });
    tone(v, { f: 330, to: 262, a: 0.002, d: 0.12, g: 0.1 });
  }, { priority: 5 }),
  'ward:break': sound((v) => {
    [880, 1244.5, 1661].forEach((f, i) => glass(v, f, 0.09, 0.45, i * 0.018));
    grains(v, { n: 16, span: 0.35, lo: 2500, hi: 7000, g: 0.12 });
    tone(v, { f: 880, to: 196, a: 0.01, d: 0.6, g: 0.12, type: 'triangle' });
    thump(v, 0, 65, 0.25);
  }, { priority: 6, send: 0.25 }),
  'ward:full': hud((v) => {
    bell(v, { f: 587.33, d: 0.4, g: 0.08, ratio: 2, index: 0.4 });
    bell(v, { f: 880, at: 0.11, d: 0.6, g: 0.08, ratio: 2, index: 0.4 });
  }, { priority: 5 }),
  'ward:unlock': hud((v) => bell(v, { f: 880, a: 0.08, d: 0.5, g: 0.05, ratio: 2, index: 0.3 }), { priority: 5 }),
  'bulwark:raise': sound((v) => {
    thump(v, 0, 55, 0.35, 0.2);
    forgeRing(v, 0.01, 0.06, 0.7);
    noise(v, { color: 'brown', type: 'lowpass', f: 250, to: 900, a: 0.12, d: 0.4, g: 0.35, flutter: 9 });
  }, { priority: 5 }),
  // One plate after another rings up the scale; a perfect catch adds a bright ring.
  'bulwark:absorb': sound((v, p) => {
    const f = SCALE[(p.plate ?? 0) % 7] / 2;
    bell(v, { f, d: 0.6, g: 0.17, ratio: 1.41, index: 1.3 });
    knock(v, 0, f, 0.22);
    thump(v, 0, 50, 0.22);
    if (p.perfect) {
      bell(v, { f: f * 4, at: 0.02, d: 1, g: 0.08, ratio: 2, index: 0.5 });
      bell(v, { f: f * 6, at: 0.07, d: 0.8, g: 0.05, ratio: 2, index: 0.4 });
    }
  }, { priority: 5, send: 0.2 }),
  'bulwark:end': sound((v) => {
    tone(v, { f: 175, to: 87, type: 'triangle', a: 0.03, d: 0.35, g: 0.1 });
    noise(v, { color: 'brown', type: 'lowpass', f: 700, to: 150, a: 0.02, d: 0.3, g: 0.2 });
  }, { priority: 2 }),
  'ward:still': sound((v) => {
    tone(v, { f: 440, to: 330, a: 0.02, d: 0.14, g: 0.05, type: 'triangle' });
  }, { priority: 2 }),
};

const life = {
  'heal': sound((v, p) => {
    const g = [0.05, 0.075, 0.1][p.w ?? 1];
    bell(v, { f: SCALE[3], a: 0.04, d: 0.7, g, index: 0.4 });
    bell(v, { f: SCALE[5], at: 0.09, a: 0.04, d: 0.7, g: g * 0.8, index: 0.35 });
    if (p.w) bell(v, { f: 880, at: 0.18, a: 0.04, d: 0.8, g: g * 0.6, index: 0.3 });
  }, { priority: 3, send: 0.3 }),
  'revive': sound((v) => {
    [293.66, 440, 587.33, 698.46, 880].forEach((f, i) => bell(v, { f, at: i * 0.13, a: 0.02, d: 1.4, g: 0.09, index: 0.5 }));
    noise(v, { color: 'pink', f: 600, to: 3200, q: 1.5, a: 0.6, d: 0.6, g: 0.16 });
    for (let i = 0; i < 6; i++) feather(v, 0.1 + i * 0.09, 0.07);
  }, { priority: 6, send: 0.45 }),
  'down': sound((v) => {
    [293.66, 261.63, 196].forEach((f, i) => tone(v, { f, type: 'triangle', at: i * 0.22, a: 0.03, d: 0.5, g: 0.12 }));
    thump(v, 0, 48, 0.35, 0.25);
  }, { priority: 6, send: 0.3 }),
  'rise': sound((v) => {
    tone(v, { f: 196, to: 392, type: 'triangle', a: 0.18, d: 0.35, g: 0.1 });
    breathy(v, { f: 900, a: 0.15, d: 0.25, g: 0.12 });
  }, { priority: 4 }),
  'coin': hud((v, p) => {
    coinBell(v, p.side, 0, 0.055, 0.6);
    tone(v, { f: 3500, a: 0.002, d: 0.06, g: 0.04 });
  }, { priority: 3 }),
  'mote': sound((v) => bell(v, { f: NOTES.life, d: 0.6, g: 0.05 }), { priority: 1, send: 0.35 }),
};

// --- Blows, deaths, tells, steps ---

const combat = {
  'tell': sound((v, p) => {
    const f = p.heavy ? 110 : 233;
    tone(v, { f, to: f * 1.5, type: 'triangle', a: p.heavy ? 0.22 : 0.14, d: 0.07, g: p.heavy ? 0.2 : 0.1 });
    noise(v, { color: 'brown', f: p.heavy ? 300 : 700, q: 2, a: 0.16, d: 0.05, g: p.heavy ? 0.35 : 0.18, flutter: 18 });
  }, { priority: 7, send: 0.1 }),
  'stagger': sound((v) => {
    knock(v, 0, 130, 0.25);
    grains(v, { n: 4, span: 0.15, color: 'brown', lo: 250, hi: 700, g: 0.2 });
  }, { priority: 2 }),
  'knockdown': sound((v) => {
    thump(v, 0, 52, 0.4, 0.2);
    noise(v, { color: 'brown', type: 'lowpass', f: 700, to: 150, a: 0.01, d: 0.3, g: 0.4 });
  }, { priority: 3 }),
  'death:plain': sound((v) => {
    noise(v, { color: 'pink', f: 1200, to: 220, q: 0.9, a: 0.04, d: 0.6, g: 0.3 });
    thump(v, 0.25, 55, 0.22);
    grains(v, { n: 10, at: 0.05, span: 0.5, lo: 2500, hi: 600, g: 0.07 });
  }, { priority: 2 }),
  'death:shatter': sound((v) => {
    [880, 1318.5, 1760].forEach((f, i) => glass(v, f, 0.08, 0.6, i * 0.03));
    grains(v, { n: 22, span: 0.6, lo: 2500, hi: 7500, g: 0.11 });
    thump(v, 0, 60, 0.28);
  }, { priority: 3 }),
  'death:wither': sound((v) => {
    grains(v, { n: 22, span: 0.7, lo: 3500, hi: 500, g: 0.11 });
    coinBell(v, 'death', 0.15, 0.1, 1.4);
  }, { priority: 3, send: 0.3 }),
  'step': sound((v, p) => {
    const heavy = p.kind === 'minotaur';
    if (p.kind === 'naga') {
      noise(v, { color: 'pink', f: 900 + v.rand() * 300, q: 1, a: 0.06, d: 0.14, g: 0.045 });
      return;
    }
    noise(v, { color: 'pink', f: (heavy ? 500 : 1600) + v.rand() * 500, q: 0.8, a: 0.012, d: 0.08, g: heavy ? 0.08 : 0.045 });
    if (heavy) thump(v, 0, 58, 0.09, 0.07);
  }, { priority: 0, send: 0.02 }),
  'hold:strike': sound((v) => {
    surf(v, { f: 300, to: 2400, a: 0.08, d: 0.06, g: 0.4 });
    knock(v, 0.1, 150, 0.3);
  }, { priority: 3 }),
  'hold:squeeze': sound((v, p) => {
    tone(v, { f: 130 + (p.n ?? 0) * 14, to: 90, type: 'sawtooth', cut: 500, q: 5, a: 0.05, d: 0.2, g: 0.12, flutter: 20, depth: 0.8 });
    grains(v, { n: 5, span: 0.18, color: 'brown', lo: 300, hi: 900, q: 6, g: 0.3 });
    drops(v, { n: 1, span: 0.1 });
  }, { priority: 3 }),
  'hold:release': sound((v) => {
    surf(v, { f: 1600, to: 300, a: 0.04, d: 0.35, g: 0.3 });
    drops(v, { n: 5, span: 0.35 });
  }, { priority: 2 }),
};

// --- Reactions: the two elements' notes together (VISUAL.md 7b.2) ---

const voiceOf = { frost: 880, fire: 174.61, storm: 392, stone: 146.83, void: 130.81, tide: 164.81, lifedeath: 440 };

const reaction = sound((v, p) => {
  for (const element of p.pair) {
    if (element === 'impact' || !voiceOf[element]) {
      thump(v, 0, 55, 0.35, 0.2);
      grains(v, { n: 6, span: 0.2, color: 'brown', lo: 250, hi: 800, g: 0.3 });
      continue;
    }
    bell(v, { f: voiceOf[element], a: 0.004, d: 1.1, g: 0.12, ratio: 2, index: 0.8 });
    later(v, 0.03, () => ELEMENTS[element].impact(v, { w: 0, side: 'death' }));
  }
  noise(v, { color: 'pink', f: 500, to: 3500, q: 1, a: 0.09, d: 0.2, g: 0.14 });
}, { priority: 4, send: 0.3 });

// --- Rituals ---

const rituals = {
  'ritual:plant': sound((v) => {
    thump(v, 0, 45, 0.45, 0.5);
    noise(v, { color: 'brown', type: 'lowpass', f: 300, a: 0.01, d: 0.6, g: 0.35 });
    noise(v, { color: 'pink', f: 700, to: 2200, q: 5, at: 0.1, a: 0.3, d: 0.7, g: 0.3, flutter: 13 });
  }, { priority: 5, send: 0.35 }),
  'ritual:ready': sound((v) => {
    bell(v, { f: 146.83, d: 1.4, g: 0.13, ratio: 2, index: 0.6 });
    bell(v, { f: 220, at: 0.12, d: 1.2, g: 0.08, ratio: 2, index: 0.5 });
  }, { priority: 5, send: 0.35 }),
  'ritual:sigil': sound((v, p) => {
    const f = voiceOf[p.element] ?? SCALE[0];
    bell(v, { f, d: 1, g: 0.11, ratio: 2, index: 0.9 });
    thump(v, 0, 55, 0.3, 0.2);
    later(v, 0.04, () => ELEMENTS[p.element]?.release(v, { w: 1, side: p.side }));
  }, { priority: 5, send: 0.35 }),
  'ritual:crack': sound((v) => {
    grains(v, { n: 10, span: 0.3, lo: 800, hi: 3500, g: 0.16, d: [0.008, 0.03] });
    tone(v, { f: 300, to: 110, type: 'triangle', a: 0.005, d: 0.3, g: 0.14 });
  }, { priority: 5 }),
  'ritual:form': hud((v) => {
    noise(v, { f: 2800, q: 3, d: 0.03, g: 0.18 });
    bell(v, { f: SCALE[0], at: 0.02, d: 0.9, g: 0.09, ratio: 2, index: 0.5 });
    bell(v, { f: SCALE[3], at: 0.02, d: 0.9, g: 0.07, ratio: 2, index: 0.4 });
  }, { priority: 6 }),
  // The held breath is silence; this is the intake just before it.
  'ritual:inhale': sound((v) => {
    noise(v, { color: 'pink', f: 400, to: 2600, q: 1.5, a: 0.05, d: 0.01, g: 0.12 });
  }, { bus: 'hud', priority: 8, send: 0 }),
  'ritual:strike': sound((v, p) => {
    tone(v, { f: 62, to: 30, a: 0.008, d: 1.5, g: 0.6 });
    tone(v, { f: 100, to: 42, type: 'triangle', a: 0.008, d: 0.8, g: 0.25 });
    noise(v, { color: 'brown', type: 'lowpass', f: 1600, to: 120, a: 0.01, d: 1.8, g: 0.55 });
    for (const element of p.elements ?? []) later(v, 0.04, () => ELEMENTS[element]?.impact(v, { w: 2, side: 'death' }));
    v.tail.connect(v.echo);
  }, { priority: 9, send: 0.4 }),
  'ritual:done': sound((v, p) => {
    const notes = (p.elements?.length ? p.elements : ['stone']).map((element) => (voiceOf[element] ?? 293.66));
    [146.83, ...notes].forEach((f, i) => tone(v, { f, type: 'triangle', at: i * 0.05, a: 0.4, hold: 0.4, d: 1.6, g: 0.055 }));
  }, { priority: 4, send: 0.45 }),
  'ritual:broken': sound((v) => {
    grains(v, { n: 14, span: 0.4, lo: 2000, hi: 6000, g: 0.11 });
    tone(v, { f: 220, to: 55, type: 'triangle', a: 0.01, d: 0.8, g: 0.22 });
    chime(v, 0.1);
  }, { priority: 6 }),
  // Stillpoint is drawn: one long in-breath while the world goes quiet.
  'stillpoint:draw': party((v) => {
    noise(v, { color: 'pink', f: 500, to: 1500, q: 2, a: 0.45, d: 0.35, g: 0.14 });
    tone(v, { f: NOTES.death, to: NOTES.death * 1.06, a: 0.6, d: 0.5, g: 0.05 });
  }, { priority: 6 }),
};

// --- HUD and the world's signals ---

const signals = {
  'ui:press': hud((v) => {
    tone(v, { f: 587.33, to: 440, type: 'triangle', a: 0.003, d: 0.06, g: 0.09 });
    noise(v, { f: 2200, q: 2, d: 0.018, g: 0.06 });
  }),
  'ui:back': hud((v) => tone(v, { f: 392, to: 293.66, type: 'triangle', a: 0.003, d: 0.08, g: 0.09 })),
  'ui:refused': hud((v) => {
    tone(v, { f: 147, to: 110, type: 'triangle', a: 0.006, d: 0.12, g: 0.13 });
  }, { priority: 3 }),
  'ui:order': hud((v) => {
    tone(v, { f: 440, type: 'triangle', a: 0.003, d: 0.07, g: 0.08 });
    tone(v, { f: 659.25, type: 'triangle', at: 0.07, a: 0.003, d: 0.1, g: 0.07 });
  }),
  'ui:pause': hud((v) => {
    tone(v, { f: 392, type: 'triangle', a: 0.02, d: 0.25, g: 0.08 });
    tone(v, { f: 261.63, type: 'triangle', at: 0.1, a: 0.02, d: 0.35, g: 0.08 });
  }),
  'ui:resume': hud((v) => {
    tone(v, { f: 261.63, type: 'triangle', a: 0.02, d: 0.18, g: 0.08 });
    tone(v, { f: 392, type: 'triangle', at: 0.09, a: 0.02, d: 0.25, g: 0.08 });
  }),
  'cadence': hud((v, p) => {
    const steps = Math.max(1, Math.min(5, p.steps));
    bell(v, { f: SCALE[steps - 1], d: 0.5, g: 0.07, ratio: 2, index: 0.5 });
    if (steps === 5) {
      [SCALE[0], SCALE[3], SCALE[5]].forEach((f) => tone(v, { f, type: 'triangle', a: 0.05, hold: 0.6, d: 0.6, g: 0.045 }));
    }
  }),
  'shift:ready': hud((v) => bell(v, { f: 880, a: 0.02, d: 0.3, g: 0.03, ratio: 2, index: 0.3 }), { priority: 1 }),
  'waystone': sound((v) => {
    [146.83, 220, 293.66, 440].forEach((f, i) => bell(v, { f, at: i * 0.16, d: 2, g: 0.09, ratio: 2, index: 0.5 }));
  }, { priority: 6, send: 0.5 }),
  'encounter:start': sound((v) => {
    [0, 0.34, 0.52].forEach((at, i) => thump(v, at, 55, 0.25 + i * 0.07, 0.25));
    tone(v, { f: 73.42, type: 'sawtooth', cut: 380, a: 0.5, d: 0.8, g: 0.12 });
  }, { priority: 5, send: 0.35 }),
  'encounter:clear': sound((v) => {
    [293.66, 440, 587.33].forEach((f, i) => bell(v, { f, at: i * 0.2, d: 1.8, g: 0.09, ratio: 2, index: 0.4 }));
  }, { priority: 5, send: 0.45 }),
  'quest': hud((v) => {
    bell(v, { f: 440, d: 0.7, g: 0.06, ratio: 2, index: 0.4 });
    bell(v, { f: 587.33, at: 0.15, d: 0.9, g: 0.06, ratio: 2, index: 0.4 });
  }),
  'anchor:break': sound((v) => {
    ELEMENTS.stone.impact(v, { w: 2 });
    grains(v, { n: 16, span: 0.5, lo: 2000, hi: 6500, g: 0.1 });
    [146.83, 220, 349.23].forEach((f) => tone(v, { f, type: 'triangle', at: 0.5, a: 0.7, d: 1.6, g: 0.06 }));
  }, { priority: 7, send: 0.5 }),
  // Two falling glides far off, now and then.
  'bird': sound((v) => {
    tone(v, { f: 1480, to: 1760, a: 0.06, d: 0.16, g: 0.022 });
    tone(v, { f: 1568, to: 1175, at: 0.34, a: 0.06, d: 0.3, g: 0.022 });
  }, { bus: 'ambience', priority: 0, send: 0.7 }),
};

/** An element's cast, release, impact or shift as a named sound. */
const elemental = (element, part) => sound((v, p) => ELEMENTS[element][part](v, p), {
  priority: part === 'shift' ? 5 : 2,
  send: element === 'tide' ? 0.35 : element === 'frost' ? 0.06 : element === 'lifedeath' ? 0.25 : 0.14,
});

export const SOUNDS = {
  ...Object.fromEntries(Object.entries(ELEMENTS).flatMap(([element, parts]) => Object.keys(parts)
    .map((part) => [`${part}:${element}`, elemental(element, part)]))),
  ...Object.fromEntries(Object.entries(SPELLS).map(([id, s]) => [`spell:${id}`, s])),
  ...Object.fromEntries(Object.entries(marks).map(([kind, s]) => [`mark:${kind}`, s])),
  ...wards, ...life, ...combat, reaction, ...rituals, ...signals,
};

// Evens out what the renders of tests/audio/offline.mjs showed to be too faint against the rest.
const GAIN = {
  'mark:heron': 3, 'mark:naga': 2.4, 'mark:minotaur': 2, step: 2.5, 'release:storm': 2, 'cast:storm': 1.4,
  'impact:storm': 1.4, 'release:frost': 1.4, 'impact:frost': 1.4, 'release:lifedeath': 1.4, 'impact:lifedeath': 1.4,
  'release:iron': 1.8, 'cast:iron': 1.4, 'ward:hit': 1.6,
};
for (const [name, gain] of Object.entries(GAIN)) SOUNDS[name].gain = gain;
