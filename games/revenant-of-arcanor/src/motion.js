import { Quaternion } from 'three';
import { motionClips } from '../assets/animations/quaternius.js';

const pivots = [
  'hips', 'spine', 'head',
  'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg',
  'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm',
  'leftHand', 'rightHand',
];
const frameSize = pivots.length * 4;
const orientation = new Float32Array(4);

function decode(data) {
  const bytes = atob(data);
  const rotations = new Float32Array(bytes.length / 2);
  for (let i = 0; i < rotations.length; i++) {
    const word = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8);
    rotations[i] = (word << 16 >> 16) / 32767;
  }
  return rotations;
}

const clips = new Map(Object.entries(motionClips).map(([state, clip]) => [state, {
  duration: clip.duration,
  rotations: decode(clip.data),
  loop: state === 'idle' || state === 'walk',
}]));

export function applyMotion(rig, state, time, { progress } = {}) {
  const clip = clips.get(state) ?? clips.get('idle');
  const elapsed = Number.isFinite(time) ? time / clip.duration : 0;
  const phase = clip.loop
    ? elapsed - Math.floor(elapsed)
    : Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : elapsed));
  const lastFrame = clip.rotations.length / frameSize - 1;
  const frame = phase * lastFrame;
  const first = Math.floor(frame);
  const next = Math.min(first + 1, lastFrame);

  for (let joint = 0; joint < pivots.length; joint++) {
    const pivot = rig[pivots[joint]];
    if (!pivot) continue;
    Quaternion.slerpFlat(
      orientation, 0,
      clip.rotations, first * frameSize + joint * 4,
      clip.rotations, next * frameSize + joint * 4,
      frame - first,
    );
    pivot.quaternion.fromArray(orientation).normalize();
  }
}
