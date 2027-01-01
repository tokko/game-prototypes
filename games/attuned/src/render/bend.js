// What happened to the grass near the party: a texture that covers 64 m and forgets slowly. It wraps
// round, so nothing moves when the party does; what comes into its window starts untouched.
// Red and green: which way it leans; blue: burnt or frosted; alpha: how flat it lies.
import * as THREE from 'three';
import { clamp } from '../core/math.js';

const SPAN = 64;
const KINDS = { bend: [1, 0, 0.35], flat: [0.6, 0, 1], burn: [0.3, 1, 0.75], rime: [0.2, -1, 0.2] };
const FADE = { bend: 1.6, mark: 14 };   // seconds until a push, and a burn, has healed to a third

export function createBend({ size }) {
  const lean = new Float32Array(size * size * 4);
  const bytes = new Uint8Array(size * size * 4);
  const texture = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  const uniforms = { uBend: { value: texture }, uBendAt: { value: new THREE.Vector4(0, 0, SPAN, 0) } };
  const texel = SPAN / size;
  const wrap = (i) => ((i % size) + size) % size;
  const middle = { x: 0, z: 0 };
  let alive = 0;                         // seconds for which something may still be fading
  let due = 0;
  let left = 0;                          // first column and row of the window, in texels of the world
  let top = 0;

  function clear(cell) {
    for (let k = 0; k < 4; k++) {
      lean[cell * 4 + k] = 0;
      bytes[cell * 4 + k] = k < 3 ? 128 : 0;
    }
  }
  function clearAll() {
    for (let i = 0; i < size * size; i++) clear(i);
    texture.needsUpdate = true;
  }
  clearAll();

  /** Moves the window and forgets the marks of the places it leaves. */
  function follow(x, z) {
    const [oldLeft, oldTop] = [left, top];
    left = Math.round(x / texel) - size / 2;
    top = Math.round(z / texel) - size / 2;
    if (alive <= 0 || (left === oldLeft && top === oldTop)) return;
    if (Math.abs(left - oldLeft) >= size || Math.abs(top - oldTop) >= size) {
      alive = 0;
      clearAll();
      return;
    }
    for (let i = Math.min(left, oldLeft); i < Math.max(left, oldLeft); i++) for (let k = 0; k < size; k++) clear(k * size + wrap(i));
    for (let i = Math.min(top, oldTop); i < Math.max(top, oldTop); i++) for (let k = 0; k < size; k++) clear(wrap(i) * size + k);
    texture.needsUpdate = true;
  }

  return {
    uniforms,
    stamp(x, z, r, dx, dz, kind = 'bend') {
      if (Math.max(Math.abs(x - middle.x), Math.abs(z - middle.z)) + r > SPAN / 2 - texel) return;
      const [push, mark, flat] = KINDS[kind] ?? KINDS.bend;
      const reach = Math.ceil(r / texel);
      const cx = Math.round(x / texel);
      const cz = Math.round(z / texel);
      for (let iz = -reach; iz <= reach; iz++) {
        for (let ix = -reach; ix <= reach; ix++) {
          const k = 1 - Math.hypot(ix, iz) * texel / Math.max(r, texel);
          if (k <= 0) continue;
          const soft = Math.min(1, k * 2);
          const at = (wrap(cz + iz) * size + wrap(cx + ix)) * 4;
          lean[at] += (dx * push - lean[at]) * soft;
          lean[at + 1] += (dz * push - lean[at + 1]) * soft;
          if (mark) lean[at + 2] += (mark - lean[at + 2]) * soft;
          lean[at + 3] = Math.max(lean[at + 3], flat * soft);
        }
      }
      alive = 45;
    },
    update(x, z, dt) {
      middle.x = x;
      middle.z = z;
      uniforms.uBendAt.value.set(x, z, SPAN, 0);
      follow(x, z);
      if (alive <= 0) return;
      alive -= dt;
      if (alive <= 0) return void clearAll();
      due += dt;
      if (due < 1 / 30) return;
      const quick = Math.exp(-due / FADE.bend);
      const slow = Math.exp(-due / FADE.mark);
      due = 0;
      for (let i = 0; i < lean.length; i += 4) {
        const marked = lean[i + 2] !== 0;
        lean[i] *= quick;
        lean[i + 1] *= quick;
        lean[i + 2] *= slow;
        lean[i + 3] *= marked ? slow : quick;
        bytes[i] = 128 + clamp(lean[i], -1, 1) * 127;
        bytes[i + 1] = 128 + clamp(lean[i + 1], -1, 1) * 127;
        bytes[i + 2] = 128 + clamp(lean[i + 2], -1, 1) * 127;
        bytes[i + 3] = clamp(lean[i + 3], 0, 1) * 255;
      }
      texture.needsUpdate = true;
    },
  };
}
