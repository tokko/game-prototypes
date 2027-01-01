// The building blocks of every sound (VISUAL.md 13): enveloped oscillators and filtered noise.
// A voice `v` is { ctx, t, out, send, buffers, rand, end, sources }; times in a spec are seconds after v.t.

export function random(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** White, pink and brown noise, made once per context. */
export function makeNoise(ctx, seconds = 3) {
  const rand = random(7);
  const length = Math.round(ctx.sampleRate * seconds);
  const make = (fill) => {
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    fill(buffer.getChannelData(0));
    return buffer;
  };
  return {
    white: make((d) => { for (let i = 0; i < length; i++) d[i] = rand() * 2 - 1; }),
    pink: make((d) => {
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const w = rand() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      }
    }),
    brown: make((d) => {
      let last = 0;
      for (let i = 0; i < length; i++) {
        last = (last + 0.02 * (rand() * 2 - 1)) / 1.02;
        d[i] = last * 3.5;
      }
    }),
  };
}

/** Rise over `a`, stay for `hold`, fall away over `d`. A long `a` with a tiny `d` is a swell cut off. */
function envelope(v, { at = 0, a = 0.004, hold = 0, d = 0.2, g = 0.2 }) {
  const t0 = v.t + at;
  const node = v.ctx.createGain();
  const top = t0 + Math.max(a, 0.002);
  const off = top + hold;
  const end = off + Math.max(d, 0.01);
  node.gain.value = 0;
  node.gain.setValueAtTime(0, t0);
  node.gain.linearRampToValueAtTime(g, top);
  node.gain.setValueAtTime(g, off);
  node.gain.exponentialRampToValueAtTime(0.0001, end);
  node.gain.setValueAtTime(0, end + 0.001);
  return { node, t0, end: end + 0.01 };
}

function sweep(param, from, to, t0, seconds) {
  param.setValueAtTime(from, t0);
  if (to && to !== from) param.exponentialRampToValueAtTime(to, t0 + seconds);
}

function run(v, source, t0, end, offset) {
  if (offset === undefined) source.start(t0);
  else source.start(t0, offset);
  source.stop(end);
  v.sources.push(source);
  v.end = Math.max(v.end, end);
}

/** An LFO that moves `param` by plus and minus `depth`. */
function wobble(v, param, rate, depth, t0, end, type = 'sine') {
  const lfo = v.ctx.createOscillator();
  const amount = v.ctx.createGain();
  lfo.type = type;
  lfo.frequency.value = rate;
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  run(v, lfo, t0, end);
}

function filterNode(v, { type = 'bandpass', f = 1000, to, q = 1, glide }, t0, seconds) {
  const node = v.ctx.createBiquadFilter();
  node.type = type;
  node.Q.value = q;
  node.frequency.value = f;
  sweep(node.frequency, f, to, t0, glide ?? seconds);
  return node;
}

/** Tremolo or flutter: `rate` Hz, `depth` 0..1. */
function flutter(v, node, { flutter: rate, depth = 0.6 }, t0, end) {
  if (!rate) return node;
  const gain = v.ctx.createGain();
  gain.gain.value = 1 - depth / 2;
  wobble(v, gain.gain, rate, depth / 2, t0, end);
  node.connect(gain);
  return gain;
}

/** tone(v, { f, to, glide, type, vib, cut, ...envelope, flutter, depth }) */
export function tone(v, spec) {
  const { node, t0, end } = envelope(v, spec);
  const osc = v.ctx.createOscillator();
  osc.type = spec.type ?? 'sine';
  osc.frequency.value = spec.f;
  sweep(osc.frequency, spec.f, spec.to, t0, spec.glide ?? end - t0);
  if (spec.vib) wobble(v, osc.frequency, spec.vib[0], spec.vib[1], t0, end);
  let head = osc;
  if (spec.cut) head = head.connect(filterNode(v, { type: 'lowpass', f: spec.cut, to: spec.cutTo, q: spec.q ?? 0.7 }, t0, end - t0));
  flutter(v, head, spec, t0, end).connect(node).connect(v.out);
  run(v, osc, t0, end);
}

/** noise(v, { color, type, f, to, q, glide, swell: [rate, depth], ...envelope, flutter, depth }) */
export function noise(v, spec) {
  const { node, t0, end } = envelope(v, spec);
  const source = v.ctx.createBufferSource();
  source.buffer = v.buffers[spec.color ?? 'white'];
  source.loop = true;
  const filter = filterNode(v, spec, t0, end - t0);
  if (spec.swell) wobble(v, filter.frequency, spec.swell[0], spec.swell[1], t0, end);
  source.connect(filter);
  flutter(v, filter, spec, t0, end).connect(node).connect(v.out);
  run(v, source, t0, end, v.rand() * 2);
}

/** A struck bell by frequency modulation (ratio 1 to 3.5). */
export function bell(v, spec) {
  const { node, t0, end } = envelope(v, { a: 0.006, d: 1.2, ...spec });
  const carrier = v.ctx.createOscillator();
  const mod = v.ctx.createOscillator();
  const index = v.ctx.createGain();
  carrier.frequency.value = spec.f;
  sweep(carrier.frequency, spec.f, spec.to, t0 + (spec.bend ?? 0), spec.glide ?? 0.15);
  mod.frequency.value = spec.f * (spec.ratio ?? 3.5);
  const depth = spec.f * (spec.index ?? 0.9);
  index.gain.setValueAtTime(depth, t0);
  index.gain.exponentialRampToValueAtTime(depth * 0.05, end);
  mod.connect(index).connect(carrier.frequency);
  carrier.connect(node).connect(v.out);
  run(v, carrier, t0, end);
  run(v, mod, t0, end);
}

/** `n` short grains of noise scattered over `span`, their filter between `lo` and `hi`. */
export function grains(v, { n, at = 0, span, lo, hi, g, d = [0.02, 0.06], color = 'white', type = 'bandpass', q = 3 }) {
  for (let i = 0; i < n; i++) {
    noise(v, {
      color, type, q, f: lo * (hi / lo) ** v.rand(), at: at + (span * (i + v.rand() * 0.8)) / n,
      d: d[0] + (d[1] - d[0]) * v.rand(), g: g * (0.55 + 0.45 * v.rand()), a: 0.002,
    });
  }
}

/** Water drops: sine blips gliding up in 30 ms. */
export function drops(v, { n, at = 0, span, g = 0.06, f = 600 }) {
  for (let i = 0; i < n; i++) {
    const base = f * (0.8 + v.rand() * 0.6);
    tone(v, { f: base, to: base * 2, glide: 0.03, at: at + v.rand() * span, a: 0.004, d: 0.05, g });
  }
}

/** Plays a part of another recipe into the same voice, `at` seconds in. */
export function later(v, at, play) {
  v.t += at;
  play(v);
  v.t -= at;
}
