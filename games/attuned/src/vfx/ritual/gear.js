// What the ritual's own modules share: the effect shaders' common parts, pools whose items are
// redrawn by their owner, and the parts of GLSL that several of them use.
import { createShared, Instances, moduleMesh, rgb, show } from '../kernel/shared.js';

export { rgb };

export const NOISE = /* glsl */ `
/** Cracked ground: x = distance to the nearest crack (0 on it), y = a number for the cell. */
vec2 cells(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float best = 9.0;
  float next = 9.0;
  float id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = vec2(hash2(i + g), hash2(i + g + 17.3)) * 0.84 + 0.08;
    float d = length(g + o - f);
    if (d < best) { next = best; best = d; id = hash2(i + g + 5.1); }
    else if (d < next) next = d;
  }
  return vec2(next - best, id);
}
float brush(vec2 uv) { return texture2D(uStrokes, uv).r; }
`;

export async function createGear({ render, world, assets }) {
  const strokes = await assets.texture('art/brush-strokes.webp', { srgb: false, repeat: true });
  return { render, world, ...createShared({ render, world, strokes }) };
}

/**
 * A pool of instances. `write(data, k, o)` fills the record of an item from its options; the record's
 * float `alpha` decides whether it is drawn, so a free one is switched off there.
 */
export function createPool({ render, geometry, material, capacity, vec4s, order, alpha, write }) {
  const pool = new Instances(geometry, capacity, vec4s);
  const mesh = moduleMesh(render, geometry, material, order);
  const items = Array.from({ length: capacity }, (_, index) => ({ index, used: false, serial: 0 }));
  let highest = 0;

  function hide(index) {
    pool.data[index * pool.stride + alpha] = 0;
    pool.touch(index);
  }

  return {
    /** An item with `set(o)` and `end()`, or null when all are taken. */
    take() {
      const item = items.find((i) => !i.used);
      if (!item) return null;
      item.used = true;
      const mine = ++item.serial;
      highest = Math.max(highest, item.index + 1);
      hide(item.index);
      return {
        index: item.index,
        set(o) {
          if (item.serial !== mine || !item.used) return;
          write(pool.data, item.index * pool.stride, o, item.index);
          pool.touch(item.index);
        },
        end() {
          if (item.serial !== mine || !item.used) return;
          item.used = false;
          hide(item.index);
        },
      };
    },
    update() {
      while (highest > 0 && !items[highest - 1].used) highest--;
      pool.flush();
      show(mesh, highest);
    },
    clear() {
      for (const item of items) {
        item.used = false;
        item.serial++;
      }
      highest = 0;
    },
  };
}

/** Writes a colour and a fourth value. */
export function paintInto(data, k, hex, bright, fourth) {
  const c = rgb(hex);
  data[k] = c[0] * bright;
  data[k + 1] = c[1] * bright;
  data[k + 2] = c[2] * bright;
  data[k + 3] = fourth;
}
