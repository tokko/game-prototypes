// The moor (VISUAL.md 13.4): wind through grass that swells slowly, and now and then a far bird.
import { random } from './synth.js';

export function createWind(ctx, buffers, out) {
  const gain = (value, to) => {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const band = (type, f, q, to) => {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = f;
    node.Q.value = q;
    node.connect(to);
    return node;
  };
  const lfo = (rate, depth, param) => {
    const osc = ctx.createOscillator();
    osc.frequency.value = rate;
    osc.connect(gain(depth, param));
    osc.start();
  };
  const layer = (color, offset, filterNode, level, to) => {
    const source = ctx.createBufferSource();
    source.buffer = buffers[color];
    source.loop = true;
    source.connect(filterNode).connect(gain(level, to));
    source.start(0, offset);
  };

  const body = gain(0.032, out);
  lfo(0.07, 0.012, body.gain);
  lfo(0.13, 0.007, body.gain);
  const low = band('lowpass', 900, 0.4, body);
  lfo(0.09, 350, low.frequency);
  layer('pink', 0, band('highpass', 280, 0.4, low), 1, low);
  // The grass: a thin higher rustle that rises with the gusts.
  const grass = gain(0.0036, out);
  lfo(0.07, 0.0024, grass.gain);
  layer('pink', 1.3, band('bandpass', 2300, 0.8, grass), 1, grass);
}

/** Says when the next bird calls. */
export function birds(seed = 5) {
  const rand = random(seed);
  let wait = 6 + rand() * 10;
  return (dt) => {
    wait -= dt;
    if (wait > 0) return null;
    wait = 15 + rand() * 25;
    return { pan: rand() * 1.4 - 0.7, level: 0.6 + rand() * 0.4 };
  };
}
