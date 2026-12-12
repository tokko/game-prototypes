import type { CommittedCue, Point, Pose, RenderFrame } from '../contracts';
import { assetUrl } from './assets';

const names = ['musket', 'cannon', 'whistle', 'impact'] as const;
type Sound = typeof names[number];

export function createBattleAudio(host: HTMLElement) {
  const files = names.map((name) =>
    fetch(assetUrl(`audio/${name}.mp3`))
      .then((response) => response.ok ? response.arrayBuffer() : undefined)
      .catch(() => undefined),
  );
  const buffers = new Map<Sound, AudioBuffer>();
  const playing = new Set<AudioBufferSourceNode>();
  let context: AudioContext | undefined;
  let mix: DynamicsCompressorNode | undefined;
  let lastTick = -1;

  function unlock() {
    if (!window.AudioContext) return;
    if (!context) {
      try {
        const audio = new AudioContext();
        context = audio;
        mix = audio.createDynamicsCompressor();
        mix.threshold.value = -12;
        mix.ratio.value = 6;
        mix.connect(audio.destination);
        names.forEach((name, index) => {
          void files[index].then(async (file) => {
            if (file) buffers.set(name, await audio.decodeAudioData(file));
          }).catch(() => {});
        });
      } catch {
        return;
      }
    }
    void context.resume().then(() => {
      if (context?.state !== 'running') return;
      host.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    }).catch(() => {});
  }

  host.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  function play(name: Sound, point: Point, listener: Pose, delay: number, loudness: number, range: number, rate = 1) {
    const buffer = buffers.get(name);
    if (!context || !mix || !buffer) return;
    const dx = point.x - listener.x;
    const dz = point.z - listener.z;
    const distance = Math.hypot(dx, dz);
    if (distance > range * 3) return;

    const source = context.createBufferSource();
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = loudness / (1 + (distance / range) ** 2);
    panner.pan.value = 0.85 * (-Math.cos(listener.yaw) * dx + Math.sin(listener.yaw) * dz) / Math.max(distance, 1);
    source.connect(gain).connect(panner).connect(mix);
    playing.add(source);
    source.onended = () => {
      playing.delete(source);
      source.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
    source.start(context.currentTime + delay);
  }

  return function update(frame: RenderFrame) {
    if (frame.tick === lastTick) return;
    if (frame.tick < lastTick) {
      for (const source of playing) source.stop();
    }
    const since = lastTick;
    lastTick = frame.tick;
    if (context?.state !== 'running') return;

    const listener = frame.player.pose;
    const volleys = new Map<string, CommittedCue[]>();
    for (const cue of frame.cues) {
      if (cue.tick <= since) continue;
      if (cue.kind === 'musket') {
        const company = frame.actors.find((actor) => actor.id === cue.sourceId)?.companyId;
        const key = `${cue.tick}:${company ?? cue.sourceId}`;
        const shots = volleys.get(key) ?? [];
        shots.push(cue);
        volleys.set(key, shots);
      }
      if (cue.kind !== 'cannon') continue;
      play('cannon', cue.origin, listener, 0, 0.95, 57);
      if (!cue.target) continue;

      const { origin, target } = cue;
      const dx = target.x - origin.x;
      const dz = target.z - origin.z;
      const length = Math.hypot(dx, dz);
      const approach = Math.min(1, Math.max(0.55,
        ((listener.x - origin.x) * dx + (listener.z - origin.z) * dz) / Math.max(length * length, 1),
      ));
      const nearPath = { x: origin.x + dx * approach, y: target.y, z: origin.z + dz * approach };
      const flight = Math.min(1.7, 1.18 + length / 135);
      play('whistle', nearPath, listener, flight - 1.06, 0.47, 21);
      play('impact', target, listener, flight, 0.9, 33);
    }
    for (const shots of volleys.values()) {
      const layers = Math.min(3, shots.length);
      for (let i = 0; i < layers; i++) {
        const shot = shots[Math.floor(i * shots.length / layers)];
        play('musket', shot.origin, listener, i * 0.038, 0.73 / Math.sqrt(layers), 36, 1 + i * 0.045);
      }
    }
  };
}
