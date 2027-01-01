/** Quiet, entirely synthesized sound for the mill. Audio is opened by a user gesture. */
export function createAudio() {
  let context = null, master = null, ambience = null, drawBus = null, noise = null;
  let muted = false, disposed = false, slow = false, listener = null, creakIn = 5;
  let stride = 0, rejectAt = -Infinity;
  let randomState = 0x4d696c6c;
  const live = new Set();
  function random() {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  }
  function connectFilter(input, type, frequency, q = 0.7) {
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    input.connect(filter);
    return filter;
  }
  function makeGain(value) {
    const gain = context.createGain();
    gain.gain.value = value;
    return gain;
  }
  function smooth(param, value, seconds = 0.08) {
    if (context) param.setTargetAtTime(value, context.currentTime, seconds);
  }
  function unlock() {
    if (disposed) return;
    if (!context) {
      const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContextClass) return;
      try {
        context = new AudioContextClass();
        master = makeGain(muted ? 0 : 0.65);
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -17;
        compressor.knee.value = 18;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.008;
        compressor.release.value = 0.18;
        master.connect(compressor).connect(context.destination);
        const length = context.sampleRate * 3;
        noise = context.createBuffer(1, length, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < length; i++) samples[i] = random() * 2 - 1;
        ambience = makeGain(0.65);
        ambience.connect(master);
        // Two differently filtered streams form the distant wash and the nearer ripples.
        const wash = context.createBufferSource();
        wash.buffer = noise; wash.loop = true;
        const low = connectFilter(wash, 'lowpass', 260);
        const washGain = makeGain(0.17);
        low.connect(washGain).connect(ambience);
        wash.start();
        const ripple = context.createBufferSource();
        ripple.buffer = noise; ripple.loop = true;
        const band = connectFilter(ripple, 'bandpass', 1150, 0.45);
        const rippleGain = makeGain(0.035);
        band.connect(rippleGain).connect(ambience);
        ripple.start(0, 1.1);
        // A slow modulation keeps the wash moving without a conspicuous loop.
        const tide = context.createOscillator();
        tide.frequency.value = 0.13;
        const tideDepth = makeGain(0.035);
        tide.connect(tideDepth).connect(washGain.gain);
        tide.start();
        drawBus = makeGain(0);
        const tension = context.createBufferSource();
        tension.buffer = noise; tension.loop = true;
        const scrape = connectFilter(tension, 'bandpass', 1450, 1.3);
        scrape.connect(drawBus).connect(master);
        tension.start(0, 0.7);
      } catch {
        if (context) { try { context.close(); } catch {} }
        context = null;
        return;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }
  function outputAt(pos, volume) {
    let pan = 0, distance = 0;
    if (pos && listener) {
      const dx = pos.x - listener.x, dz = pos.z - listener.z;
      distance = Math.hypot(dx, dz, (pos.y || 0) - (listener.y || 0));
      const yaw = listener.yaw || 0;
      pan = Math.max(-1, Math.min(1, (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(1, distance)));
    }
    const gain = makeGain(volume / (1 + distance * 0.075));
    const panner = context.createStereoPanner ? context.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan * 0.8;
      gain.connect(panner).connect(master);
    } else gain.connect(master);
    return { gain, panner };
  }
  // Each voice owns its nodes and disconnects them after its finite envelope.
  function voice(kind, pos, volume, duration, frequency, endFrequency, filterHz, delay = 0) {
    if (!context || disposed || muted || context.state !== 'running') return;
    const t = context.currentTime + delay;
    const src = kind === 'noise' ? context.createBufferSource() : context.createOscillator();
    if (kind === 'noise') {
      src.buffer = noise; src.loop = true;
    } else {
      src.type = kind;
      src.frequency.setValueAtTime(frequency, t);
      src.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), t + duration);
    }
    const out = outputAt(pos, 1);
    const env = makeGain(0.0001);
    const attack = Math.min(0.012, duration * 0.12);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    let filter = null;
    if (filterHz) {
      filter = context.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = filterHz; filter.Q.value = 0.75;
      src.connect(filter).connect(env);
    } else src.connect(env);
    env.connect(out.gain);
    const nodes = [src, filter, env, out.gain, out.panner].filter(Boolean);
    live.add(src);
    src.onended = () => {
      live.delete(src);
      for (const n of nodes) n.disconnect();
    };
    if (kind === 'noise') src.start(t, random() * 2);
    else src.start(t);
    src.stop(t + duration + 0.015);
  }
  function creak(pos, strength = 1) {
    voice('triangle', pos, 0.045 * strength, 0.55, 112 + random() * 24, 78);
    voice('noise', pos, 0.035 * strength, 0.43, 0, 0, 480 + random() * 180);
  }
  function update(snapshot, dt = 0, mode = 'playing') {
    if (disposed) return;
    listener = snapshot?.player || listener;
    slow = mode === 'replay' || !!mode?.slowMotion;
    if (!context) return;
    const active = mode === 'playing' || mode === 'won' || mode === 'lost' || typeof mode === 'object';
    smooth(ambience.gain, slow ? 0.34 : active ? 0.65 : 0.08, 0.3);
    const draw = listener?.weapon === 'bow' ? (listener.draw || 0) : 0;
    smooth(drawBus.gain, slow || !active ? 0 : Math.max(0, draw - 0.08) * 0.035, 0.07);
    if (context.state !== 'running' || muted || slow || !active) return;
    const elapsed = Math.max(0, Math.min(dt, 0.1));
    if ((mode === 'playing' || typeof mode === 'object') && listener?.speed > 0.15) {
      stride += listener.speed * elapsed;
      const step = listener.crouched ? 0.52 : 0.77;
      if (stride >= step) {
        stride %= step;
        const level = listener.crouched ? 0.028 : 0.065;
        voice('sine', null, level, 0.12, 125, 58);
        voice('noise', null, level * 0.6, 0.13, 0, 0, 820);
      }
    } else stride = 0;
    creakIn -= elapsed;
    if (creakIn <= 0) {
      creak({ x: -4, y: 3, z: -2 }, 0.65);
      creakIn = 5 + random() * 8;
    }
  }
  function shot(weapon, pos) {
    if (weapon === 'crossbow') {
      voice('square', pos, 0.045, 0.055, 420, 120);
      voice('noise', pos, 0.15, 0.11, 0, 0, 2600);
      voice('triangle', pos, 0.13, 0.19, 170, 55);
      voice('sine', pos, 0.045, 0.11, 720, 540, 0, 0.022);
    } else {
      voice('noise', pos, 0.115, 0.075, 0, 0, 1950);
      voice('triangle', pos, 0.09, 0.18, 245, 105);
      voice('sine', pos, 0.045, 0.24, 510, 325, 0, 0.012);
    }
  }
  function impact(weapon, part, pos) {
    if (part === 'world') {
      voice('noise', pos, 0.13, 0.1, 0, 0, 1650);
      voice('triangle', pos, 0.11, 0.16, 230, 82);
      voice('sine', pos, 0.025, 0.18, 490, 260);
    } else {
      voice('noise', pos, 0.12, 0.12, 0, 0, part === 'head' ? 2100 : 780);
      voice('sine', pos, weapon === 'crossbow' ? 0.19 : 0.15, 0.18, 125, 42);
      voice('triangle', pos, 0.04, 0.09, 320, 110);
    }
  }
  function ring(pos) {
    // Inharmonic bronze modes decay at different rates.
    for (const [hz, level, duration] of [[196, 0.14, 2.4], [392, 0.1, 2], [523, 0.065, 1.5], [746, 0.05, 1.15], [1050, 0.025, 0.75]]) {
      voice('sine', pos, level, duration, hz, hz * 0.997);
    }
    voice('noise', pos, 0.08, 0.06, 0, 0, 2200);
  }
  function handleEvents(events) {
    if (!events) return;
    for (const event of events) {
      const pos = event.pos || event.point || null;
      switch (event.type) {
        case 'shot': shot(event.weapon, pos); break;
        case 'impact': impact(event.weapon, event.part, pos); break;
        case 'knife':
          voice('noise', pos, 0.09, 0.18, 0, 0, 2900);
          voice('triangle', pos, 0.045, 0.12, 350, 130, 0, 0.07);
          break;
        case 'reload':
          voice('noise', pos, 0.075, 0.12, 0, 0, 1250);
          voice('triangle', pos, 0.06, 0.18, 240, 110);
          voice('noise', pos, 0.07, 0.08, 0, 0, 2100, 0.65);
          voice('triangle', pos, 0.07, 0.12, 330, 125, 0, 1.65);
          break;
        case 'hush':
          voice('noise', pos, 0.07, 0.32, 0, 0, 520);
          voice('sine', pos, 0.04, 0.24, 180, 95);
          break;
        case 'blink':
          voice('noise', pos, 0.09, 0.22, 0, 0, 950);
          voice('sine', pos, 0.07, 0.19, 160, 65);
          break;
        case 'flash':
          voice('noise', pos, 0.15, 0.23, 0, 0, 3100);
          voice('triangle', pos, 0.08, 0.17, 510, 160);
          break;
        case 'alert':
          voice('triangle', pos, 0.055, 0.23, 340, 280);
          voice('sine', pos, 0.035, 0.2, 510, 410, 0, 0.13);
          break;
        case 'hurt':
          voice('sine', pos, 0.14, 0.25, 115, 40);
          voice('noise', pos, 0.09, 0.16, 0, 0, 650);
          break;
        case 'bell': ring(pos); break;
        case 'seal':
          voice('sine', pos, 0.055, 0.3, 780, 760);
          voice('triangle', pos, 0.025, 0.2, 1190, 1130);
          break;
        case 'reject':
          if (context && context.currentTime - rejectAt > 0.35) {
            rejectAt = context.currentTime;
            voice('triangle', null, 0.025, 0.1, 165, 120);
          }
          break;
        case 'end': break;
        default: break;
      }
    }
  }
  function setMuted(value) {
    muted = !!value;
    if (context && master) smooth(master.gain, muted ? 0 : 0.65, 0.035);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const src of live) { try { src.stop(); } catch {} }
    live.clear();
    if (context) { context.close().catch(() => {}); context = null; }
    master = ambience = drawBus = noise = null;
  }
  return { unlock, update, handleEvents, setMuted, dispose };
}
