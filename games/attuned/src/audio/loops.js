// Sounds that last as long as a state of the snapshot does: a ward filling, Ysra pouring, the beam,
// the sigils of a circle, the drawn line and the gathering.
import { noise, tone } from './synth.js';

// Every source is built with an end; a loop outlives any state and is cut by the rig's release.
const LONG = 120;
const NOTE = { frost: 440, fire: 174.61, storm: 196, stone: 73.42, void: 65.41, tide: 164.81, lifedeath: 220 };
const hum = (v, o) => tone(v, { a: 0.25, hold: LONG, d: 0.3, ...o });
const air = (v, o) => noise(v, { a: 0.25, hold: LONG, d: 0.3, ...o });

/** The voice's only oscillator of interest: its pitch follows the state. */
function pitched(v, o, g) {
  const osc = v.ctx.createOscillator();
  const gain = v.ctx.createGain();
  osc.type = o.type ?? 'triangle';
  osc.frequency.value = o.f;
  gain.gain.value = 0;
  gain.gain.setValueAtTime(0, v.t);
  gain.gain.linearRampToValueAtTime(g, v.t + 0.25);
  osc.connect(gain).connect(v.out);
  osc.start(v.t);
  osc.stop(v.t + LONG);
  v.sources.push(osc);
  return osc;
}

export const LOOPS = {
  ward: {
    level: 1,
    start(v) { return pitched(v, { f: 220 }, 0.05); },
    set(osc, k, t) { osc.frequency.setTargetAtTime(220 * 4 ** k, t, 0.06); },
  },
  pour: {
    start(v) {
      air(v, { color: 'pink', f: 900, q: 1.2, g: 0.16, swell: [0.9, 420] });
      air(v, { color: 'white', f: 2600, q: 3, g: 0.03, flutter: 13, depth: 0.8 });
      hum(v, { f: 329.63, type: 'sine', g: 0.035, vib: [4, 3] });
    },
  },
  beam: {
    start(v) {
      hum(v, { f: 65.41, type: 'sawtooth', cut: 300, g: 0.065, vib: [0.7, 0.8] });
      hum(v, { f: 130.81, g: 0.045 });
      hum(v, { f: 1046.5, g: 0.007, vib: [3, 6] });
    },
  },
  /** One layer per sigil, in its element's note: Strike pulses, Bind holds, Dwell sits a fifth up, Echo shimmers. */
  sigil: {
    start(v, { type, element }) {
      const f = NOTE[element] ?? 146.83;
      if (type === 'strike') hum(v, { f: Math.max(f, 110), g: 0.08, flutter: 1.667, depth: 1 });
      else if (type === 'dwell') {
        hum(v, { f: f * 1.5, g: 0.04, vib: [0.4, 1] });
        hum(v, { f: f * 3, type: 'sine', g: 0.015, vib: [0.6, 3] });
      } else if (type === 'echo') hum(v, { f: Math.max(f, 130) * 4, type: 'sine', g: 0.018, flutter: 3, depth: 0.9 });
      else hum(v, { f, type: 'triangle', g: 0.07 });
    },
  },
  draw: {
    start(v, { element }) { return pitched(v, { f: Math.max(NOTE[element] ?? 147, 110) }, 0.05); },
    set(osc, k, t, { element }) { osc.frequency.setTargetAtTime(Math.max(NOTE[element] ?? 147, 110) * 2 ** (k * 1.5), t, 0.08); },
  },
  // Stacked octaves, climbing; the drum over it is scheduled by the engine.
  gather: {
    start(v) { return [73.42, 146.83, 293.66].map((f, i) => pitched(v, { f, type: i ? 'triangle' : 'sawtooth' }, [0.03, 0.05, 0.025][i])); },
    set(oscs, k, t) { oscs.forEach((osc, i) => osc.frequency.setTargetAtTime([73.42, 146.83, 293.66][i] * 2 ** k, t, 0.1)); },
  },
};

/** The loops a snapshot calls for: id -> { kind, args, k, at }. */
export function loopsFor(s, { spells, controlled }) {
  const wanted = new Map();
  if (s.paused) return wanted;
  for (const a of s.actors) {
    if (!a.alive || a.down) continue;
    const at = { x: a.x, z: a.z };
    if (a.ward?.committing && a.side === 'party') {
      const k = a.ward.max ? a.ward.v / a.ward.max : 0;
      if (k < 0.999) wanted.set(`ward:${a.id}`, { kind: 'ward', k, at, level: a.id === controlled ? 1 : 0.35 });
    }
    if (a.act?.phase === 'hold') {
      const id = spells[a.act.spell]?.base ?? a.act.spell;
      const kind = id === 'pour' ? 'pour' : id === 'eclipse' ? 'beam' : null;
      if (kind) wanted.set(`${kind}:${a.id}`, { kind, at, level: 1 });
    }
  }
  for (const r of s.rituals) {
    const at = { x: r.x, z: r.z };
    if (r.phase === 'leaving' || r.phase === 'striking' || r.phase === 'dwelling') continue;
    r.sigils.forEach((sigil, i) => wanted.set(`sigil:${r.id}:${i}`, { kind: 'sigil', args: sigil, at, level: 1 }));
    const element = r.dominant ?? r.sigils[0]?.element;
    if (r.phase === 'drawing' && r.lineCount > 0) {
      wanted.set(`draw:${r.id}`, { kind: 'draw', args: { element }, k: r.ink.max ? Math.min(1, r.ink.used / r.ink.max) : 0, at, level: 1 });
    }
    if (r.phase === 'gathering') {
      const k = Math.max(0, Math.min(1, (s.time - r.t0) / Math.max(0.1, r.until - r.t0)));
      wanted.set(`gather:${r.id}`, { kind: 'gather', k, at, level: 1 });
    }
  }
  return wanted;
}
