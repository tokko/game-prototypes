// Stand-in for src/audio: silent.
export function createAudio() {
  return { start() {}, update() {}, set() {}, stats: () => ({ voices: 0 }) };
}
