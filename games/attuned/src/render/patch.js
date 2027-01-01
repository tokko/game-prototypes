// The terrain patches: the triangles that world/query.js interpolates over, and which patch is drawn
// how far away. No Three.js, so that the tests can compare both.
import { WORLD } from '../core/constants.js';

export const CHUNKS = 16;
export const CHUNK_CELLS = 32;
export const CHUNK = (WORLD.half * 2) / CHUNKS;

// Step in height samples and whether the patch needs a hem: far off all neighbours have the same step.
export const PATCHES = [[1, true], [2, true], [4, true], [4, false]];

/** Which of PATCHES a chunk gets at distance `d`. `near`: distances where the steps change. */
export const patchAt = (d, near) => (d < near[0] ? 0 : d < near[1] ? 1 : d < near[1] + CHUNK * 1.5 ? 2 : 3);

/**
 * Vertices are (column, skirt, row) in samples of the height grid; `skirt` is 1 on the hem that
 * hangs below the border and hides the seams between patches of different steps.
 */
export function buildPatch(step, hem = true) {
  const n = CHUNK_CELLS / step;
  const row = n + 1;
  const vertices = [];
  const index = [];
  for (let iz = 0; iz <= n; iz++) for (let ix = 0; ix <= n; ix++) vertices.push(ix * step, 0, iz * step);
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const a = iz * row + ix;
      index.push(a, a + row, a + 1, a + row + 1, a + 1, a + row);
    }
  }
  const surface = index.length;
  if (!hem) return { vertices: new Float32Array(vertices), index: new Uint16Array(index), surface };
  const border = [];
  for (let i = 0; i < n; i++) border.push(i);
  for (let i = 0; i < n; i++) border.push(i * row + n);
  for (let i = n; i > 0; i--) border.push(n * row + i);
  for (let i = n; i > 0; i--) border.push(i * row);
  const first = vertices.length / 3;
  for (const v of border) vertices.push(vertices[v * 3], 1, vertices[v * 3 + 2]);
  for (let i = 0; i < border.length; i++) {
    const j = (i + 1) % border.length;
    index.push(border[i], border[j], first + i, border[j], first + j, first + i);
  }
  return { vertices: new Float32Array(vertices), index: new Uint16Array(index), surface };
}
