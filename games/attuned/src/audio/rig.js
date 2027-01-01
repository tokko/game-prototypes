// The mix (VISUAL.md 13.1): buses for ambience, world and HUD, a duck over the first two, one reverb,
// the valley echo, and a compressor with a soft ceiling so that the total can never clip.
import { makeNoise, random } from './synth.js';

export const CEILING = 0.8;
const LEVEL = { master: 0.8, world: 1, hud: 1.4, ambience: 1 };

function softCurve() {
  const curve = new Float32Array(1025);
  const knee = 0.5;
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 512) - 1;
    const over = Math.abs(x) - knee;
    const y = over <= 0 ? Math.abs(x) : knee + (CEILING - knee) * Math.tanh(over / (CEILING - knee));
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

function impulse(ctx, seconds = 2.2) {
  const rand = random(23);
  const buffer = ctx.createBuffer(2, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (rand() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  return buffer;
}

export function createRig(ctx, { limit = 48 } = {}) {
  const gain = (value, to) => {
    const node = ctx.createGain();
    node.gain.value = value;
    if (to) node.connect(to);
    return node;
  };
  const filter = (type, f, to) => {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = f;
    node.Q.value = 0.5;
    node.connect(to);
    return node;
  };

  const master = gain(LEVEL.master, ctx.destination);
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = softCurve();
  ceiling.oversample = '2x';
  ceiling.connect(master);
  const press = ctx.createDynamicsCompressor();
  press.threshold.value = -16;
  press.knee.value = 10;
  press.ratio.value = 6;
  press.attack.value = 0.004;
  press.release.value = 0.25;
  press.connect(ceiling);
  // Takes the edge off everything: nothing above this is needed for any recipe.
  const soften = filter('lowpass', 10000, press);
  const sum = gain(1.2, soften);

  const duckNode = gain(1, sum);
  const world = gain(LEVEL.world, duckNode);
  const ambienceFilter = filter('lowpass', 8000, duckNode);
  const ambience = gain(LEVEL.ambience, ambienceFilter);
  const hud = gain(LEVEL.hud, sum);

  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx);
  verb.connect(gain(0.5, duckNode));
  const reverb = gain(1, verb);

  // The valley answers a cataclysm three times, each time duller.
  const echo = gain(1);
  for (const [delay, cut, level] of [[0.35, 4000, 0.34], [0.8, 2000, 0.22], [1.4, 1000, 0.14]]) {
    const line = ctx.createDelay(2);
    line.delayTime.value = delay;
    echo.connect(line);
    line.connect(filter('lowpass', cut, gain(level, duckNode)));
  }

  const buses = { world, ambience, hud };
  const buffers = makeNoise(ctx);
  const rand = random(101);
  let live = [];

  /** A voice, or null when the limit is reached and nothing less important is playing. */
  function voice({ bus = 'world', level = 1, pan = 0, send = 0.12, at = 0, priority = 1, long = false } = {}) {
    const t = ctx.currentTime + at;
    live = live.filter((v) => v.end > ctx.currentTime || v.long);
    if (live.length >= limit) {
      let low = 0;
      for (let i = 1; i < live.length; i++) if (live[i].priority < live[low].priority) low = i;
      if (live[low].priority >= priority) return null;
      release(live[low], 0.02);
      live.splice(low, 1);
    }
    const out = gain(level);
    let tail = out;
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      out.connect(panner);
      tail = panner;
    }
    tail.connect(buses[bus]);
    if (send > 0) tail.connect(gain(send, reverb));
    const v = { ctx, t, out, tail, level, echo, buffers, rand, end: t, sources: [], priority, long };
    live.push(v);
    return v;
  }

  /** Fades a voice out and stops its sources. */
  function release(v, seconds = 0.2) {
    const t = ctx.currentTime;
    v.out.gain.cancelScheduledValues(t);
    v.out.gain.setValueAtTime(v.out.gain.value, t);
    v.out.gain.linearRampToValueAtTime(0, t + seconds);
    for (const source of v.sources) {
      try {
        source.stop(t + seconds + 0.02);
      } catch {
        // Already stopped.
      }
    }
    v.long = false;
    v.end = t + seconds;
  }

  /** The world and the ambience drop by `db` for `seconds`, then come back. */
  function duck(db, seconds, back = 0.25) {
    const t = ctx.currentTime;
    const p = duckNode.gain;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(10 ** (-db / 20), t + 0.02);
    p.setValueAtTime(10 ** (-db / 20), t + 0.02 + seconds);
    p.linearRampToValueAtTime(1, t + 0.02 + seconds + back);
  }

  function level(name, value) {
    const node = name === 'master' ? master : name === 'music' ? null : buses[name];
    if (node) node.gain.setTargetAtTime(Math.max(0, Math.min(1, value)) * (name === 'master' ? 1 : LEVEL[name]), ctx.currentTime, 0.03);
  }

  return {
    ctx, voice, release, duck, level,
    muffle(f, seconds = 0.4) { ambienceFilter.frequency.setTargetAtTime(f, ctx.currentTime, seconds / 3); },
    voices() {
      live = live.filter((v) => v.end > ctx.currentTime || v.long);
      return live.length;
    },
  };
}
