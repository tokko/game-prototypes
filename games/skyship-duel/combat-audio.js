import { SHOT } from './world-model.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const TAU = 2 * Math.PI;

function noiseGenerator(seed) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return (seed >>> 0) / 2147483648 - 1;
  };
}

function makeReport(context, seed, duration, weight) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
  const samples = buffer.getChannelData(0);
  const noise = noiseGenerator(seed);
  const filterStep = cutoff => 1 - Math.exp(-TAU * cutoff / rate);
  const lowStep = filterStep(140 * weight);
  const bodyStep = filterStep(850 * weight);
  const edgeStep = filterStep(3100 * weight);
  let low = 0;
  let body = 0;
  let edge = 0;
  let phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const air = noise();
    low += (air - low) * lowStep;
    body += (air - body) * bodyStep;
    edge += (air - edge) * edgeStep;
    phase += TAU * weight * (44 + 63 * Math.exp(-t * 34)) / rate;
    const crack = (.57 * (air - edge) + .36 * (edge - body)) * Math.exp(-t * 98 * weight);
    const punch = (.43 * Math.sin(phase) + .11 * Math.sin(phase * 1.83)) * Math.exp(-t * 24 * weight);
    const powder = (1.9 * low + .66 * (body - low)) * Math.exp(-t * 11 * weight);
    const grit = .25 * (edge - body) * Math.exp(-t * 16 * weight);
    const envelope = Math.min(1, t * 1800) * Math.min(1, (duration - t) * 38);
    samples[i] = Math.tanh((crack + punch + powder + grit) * 1.35) * envelope;
  }
  return buffer;
}

function makeValleyTail(context) {
  const rate = context.sampleRate;
  const impulse = context.createBuffer(2, Math.ceil(rate * 1.55), rate);
  for (let channel = 0; channel < 2; channel++) {
    const noise = noiseGenerator(6247 + channel * 139);
    const samples = impulse.getChannelData(channel);
    let filtered = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      filtered += (noise() - filtered) * .13;
      const first = (t - .105 - channel * .024) / .047;
      const second = (t - .224 - (1 - channel) * .037) / .068;
      const reflections = .45 * Math.exp(-(first ** 2)) + .27 * Math.exp(-(second ** 2));
      const diffuse = .16 * Math.min(1, Math.max(0, (t - .055) * 12)) * Math.exp(-t * 3.3);
      samples[i] = filtered * (reflections + diffuse) * Math.min(1, t * 28);
    }
  }
  return impulse;
}

function makeReadyBell(context) {
  const rate = context.sampleRate;
  const tone = context.createBuffer(1, Math.ceil(rate * .24), rate);
  const samples = tone.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    samples[i] = (Math.sin(TAU * 790 * t) * .55 + Math.sin(TAU * 1687 * t) * .26 * Math.exp(-t * 35))
      * Math.min(1, t * 500) * Math.exp(-t * 22);
  }
  return tone;
}

export function createCombatAudio() {
  let context;
  let master;
  let valley;
  let cannons;
  let impact;
  let aircraft;
  let readyBell;
  const playing = new Set();

  function unlock() {
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        context = new AudioContext();
      } catch {
        return;
      }
      master = context.createDynamicsCompressor();
      master.threshold.value = -18;
      master.knee.value = 18;
      master.ratio.value = 4;
      master.attack.value = .003;
      master.release.value = .16;
      const output = context.createGain();
      output.gain.value = .78;
      master.connect(output).connect(context.destination);

      valley = context.createConvolver();
      valley.buffer = makeValleyTail(context);
      const echoGain = context.createGain();
      echoGain.gain.value = .32;
      valley.connect(echoGain).connect(master);
      cannons = Array.from({ length: 6 }, (_, i) => makeReport(context, 14339 + 177 * i, .62, .89 + i * .038));
      impact = makeReport(context, 8111, .42, .64);
      aircraft = makeReport(context, 35611, .16, 2.8);
      readyBell = makeReadyBell(context);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  function bus(cutoff, echoAmount) {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.connect(master);
    const send = context.createGain();
    send.gain.value = echoAmount;
    filter.connect(send).connect(valley);
    return { input: filter, remaining: 0 };
  }

  function voice(destination, buffer, when, volume, pitch, pan) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const level = context.createGain();
    level.gain.value = volume;
    source.connect(level);
    if (context.createStereoPanner) {
      const stereo = context.createStereoPanner();
      stereo.pan.value = pan;
      level.connect(stereo).connect(destination.input);
    } else {
      level.connect(destination.input);
    }
    playing.add(source);
    destination.remaining++;
    source.onended = () => {
      playing.delete(source);
      if (--destination.remaining === 0) destination.input.disconnect();
    };
    source.start(when);
  }

  function play(events, player, camera) {
    if (!context || context.state === 'closed' || !events.length) return;
    const cameraRight = camera.matrixWorld.elements;
    const ear = camera.position;
    const stereoAt = (x, z) => clamp(((x - ear.x) * cameraRight[0] + (z - ear.z) * cameraRight[2]) / 260, -.76, .76);
    const now = context.currentTime + .012;
    let impactTime = now + .035;
    for (const event of events) {
      if (event.type === 'reload-ready') {
        const bell = bus(5400, .08);
        voice(bell, readyBell, now, .27, 1, 0);
        voice(bell, readyBell, now + .105, .33, 1.26, 0);
        continue;
      }
      const distance = Math.hypot(event.x - player.x, event.y - player.y, event.z - player.z);
      if (event.type === 'broadside') {
        const local = event.actor === 'player';
        const count = clamp(event.guns, 1, SHOT.guns);
        const muzzleSide = event.side === 'port' ? -1 : 1;
        const heading = event.heading * Math.PI / 180;
        const report = bus(local ? 10600 : 3400 / (1 + distance / 450), local ? .78 : .97);
        const start = now + (local ? 0 : Math.min(.18, distance / 2500));
        const volume = (local ? .86 : .74 / (1 + distance / 190)) / Math.sqrt(1 + (count - 1) * .19);
        for (let gun = 0; gun < count; gun++) {
          const along = -23 + gun * (47 / Math.max(1, count - 1));
          const x = event.x + muzzleSide * Math.cos(heading) * 10 - along * Math.sin(heading);
          const z = event.z + muzzleSide * Math.sin(heading) * 10 + along * Math.cos(heading);
          const pan = stereoAt(x, z) + (local ? muzzleSide * .16 + (gun / Math.max(1, count - 1) - .5) * .28 : 0);
          voice(report, cannons[gun % cannons.length], start + gun * SHOT.stagger,
            volume * (1 - (gun % 4) * .045), .97 + (gun % 5) * .023, clamp(pan, -.92, .92));
        }
        impactTime = start + .1 + (count - 1) * SHOT.stagger * .45;
      } else if (event.type === 'impact') {
        const hit = bus(1200 / (1 + distance / 300), .31);
        voice(hit, impact, impactTime, .29 / (1 + distance / 120), .74, stereoAt(event.x, event.z));
        impactTime = now + .035;
      } else if (event.type === 'cookoff' || event.type === 'crash') {
        const explosion = bus(event.type === 'cookoff' ? 5800 : 910, 1.1);
        const pan = stereoAt(event.x, event.z);
        const strength = .94 / (1 + distance / 285);
        voice(explosion, cannons[3], now, strength, .61, pan);
        if (event.type === 'cookoff') voice(explosion, cannons[1], now + .15, strength * .71, .46, pan);
      } else if (event.type === 'aircraft-fire' || event.type === 'deck-fire') {
        const pass = bus(3800 / (1 + distance / 450), .25);
        const pan = stereoAt(event.x, event.z);
        const level = (event.type === 'deck-fire' ? .15 : .19) / (1 + distance / 150);
        voice(pass, aircraft, now, level, 1.04, pan);
        voice(pass, aircraft, now + .058, level * .65, 1.2, pan);
      }
    }
  }

  function reset() {
    for (const source of playing) source.stop();
    playing.clear();
  }

  return { unlock, play, reset };
}
