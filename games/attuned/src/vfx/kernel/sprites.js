// Particles and cards: camera-facing painted sprites. The birth data is written once and the vertex
// shader moves them; a card can also be moved by its id.
import { gridGeometry, Instances, moduleMesh, rgb, show } from './shared.js';
import { ATLAS, CELL } from './atlas.js';

const VEC4S = 8;
export const ALIGN = Object.freeze({ camera: 0, velocity: 1, up: 2, flat: 3 });
const ANIM = Object.freeze({ none: 0, flame: 1, roll: 2 });

const vertex = /* glsl */ `
attribute vec4 i0; // position, birth
attribute vec4 i1; // velocity (or the goal of a pull), life
attribute vec4 i2; // size at birth, size at death, gravity, drag
attribute vec4 i3; // colour, add
attribute vec4 i4; // colour at death, share of the life it takes to appear
attribute vec4 i5; // cell, turn, spin, width / height
attribute vec4 i6; // align, animation, seed, lowest y
attribute vec4 i7; // pull arc (0 = free flight), pivot, erosion, stretch per m/s
varying vec2 vUv;
varying vec2 vCorner;
flat varying vec4 vPaint;
flat varying vec4 vState;
varying vec3 vAt;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  float age = uNow - i0.w;
  float t = age / i1.w;
  if (t < 0.0 || t >= 1.0) return;
  vec3 p;
  vec3 v;
  if (i7.x > 0.0) {
    vec3 way = i1.xyz - i0.xyz;
    vec3 side = normalize(vec3(-way.z, 0.0, way.x) + vec3(1e-4, 0.0, 0.0));
    float turn = i6.z * 6.2832;
    vec3 bow = (side * cos(turn) + vec3(0.0, abs(sin(turn)), 0.0)) * i7.x;
    float e = t * t * (1.6 - 0.6 * t);
    p = i0.xyz + way * e + bow * sin(3.14159 * e);
    v = way * 2.0 + bow * 3.14159 * cos(3.14159 * e);
  } else {
    float k = i2.w;
    p = i0.xyz + i1.xyz * (k > 0.001 ? (1.0 - exp(-k * age)) / k : age);
    p.y -= 0.5 * i2.z * age * age / (1.0 + 0.5 * k * age);
    v = i1.xyz * exp(-k * age);
    v.y -= i2.z * age / (1.0 + 0.5 * k * age);
    p.y = max(p.y, i6.w);
  }
  float size = mix(i2.x, i2.y, 1.0 - (1.0 - t) * (1.0 - t));
  float cell = i5.x;
  float mirror = i6.z > 0.5 ? -1.0 : 1.0;
  float turn = i5.y + i5.z * floor(age * 12.0) / 12.0;
  vec2 corner = vec2(position.x - 0.5, position.y - 0.5);
  vec2 local = corner;
  float sway = 0.0;
  if (i6.y == 1.0) {
    float frame = floor(uNow * 12.0 + i6.z * 37.0);
    float pick = hash1(frame + i6.z * 13.0);
    cell = pick < 0.45 ? 5.0 : pick < 0.75 ? 6.0 : 7.0;
    mirror = hash1(frame * 1.7 + i6.z) > 0.5 ? 1.0 : -1.0;
    sway = (hash1(frame * 2.3 + i6.z) - 0.5) * 0.3 * position.y;
    size *= 0.9 + 0.25 * hash1(frame * 3.1 + i6.z);
  }
  local.x += sway;
  local.y += 0.5 * i7.y;
  local.x *= i5.w;
  vec3 eye = normalize(cameraPosition - p);
  vec3 right;
  vec3 up;
  if (i6.x == 1.0) {
    float speed = length(v);
    up = speed > 0.001 ? v / speed : vec3(0.0, 1.0, 0.0);
    right = normalize(cross(up, eye) + vec3(1e-5));
    local.y *= 1.0 + i7.w * speed;
  } else {
    float c = cos(turn);
    float s = sin(turn);
    vec3 r;
    vec3 u;
    if (i6.x == 2.0) {
      u = vec3(0.0, 1.0, 0.0);
      r = normalize(cross(u, eye) + vec3(1e-5));
    } else if (i6.x == 3.0) {
      r = vec3(1.0, 0.0, 0.0);
      u = vec3(0.0, 0.0, -1.0);
    } else {
      r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    }
    right = r * c + u * s;
    up = u * c - r * s;
  }
  vAt = p + (right * local.x + up * local.y) * size;
  vec2 inCell = clamp(vec2(corner.x * mirror + 0.5, 0.5 - corner.y), 0.004, 0.996);
  vUv = (vec2(mod(cell, COLUMNS), floor(cell / COLUMNS)) + inCell) / vec2(COLUMNS, ROWS);
  vCorner = corner;
  vPaint = vec4(mix(i3.rgb, i4.rgb, t), i3.w);
  float near = smoothstep(0.8, 2.5, distance(cameraPosition, p));
  vState = vec4(t, near * (i4.w > 0.0 ? min(1.0, t / i4.w) : 1.0), i7.z, i6.z);
  // Glare hangs in the air before the ground, or a large one would end in a straight line on it.
  if (i5.x == GLOW) vAt = mix(cameraPosition, vAt, max(0.3, 1.0 - 0.7 * size / distance(cameraPosition, p)));
  if (vState.y > 0.0) gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec2 vCorner;
flat varying vec4 vPaint;
flat varying vec4 vState;
varying vec3 vAt;
void main() {
  vec4 tex = texture2D(uAtlas, vUv);
  float t = vState.x;
  float strokes = texture2D(uStrokes, vCorner * 0.45 + vState.w * vec2(3.7, 9.1)).r;
  float cut = vState.z * t * t * 1.1;
  float cover = tex.a * smoothstep(cut - 0.14, cut + 0.01, strokes) * vState.y;
  cover *= 1.0 - smoothstep(0.55 + 0.4 * vState.z, 1.0, t);
  paint(vPaint.rgb * tex.rgb, cover * attunedDepth(), vPaint.w, vAt);
}
`;

const NONE = [0, 0, 0];
const at = (range, k) => (typeof range === 'number' ? range : range[0] + (range[1] - range[0]) * k);

// Where the picture is bloomed, light spreads by itself: painted glare on top of it would bleach the colours.
const GLARE = { true: 1, false: 0.42 };

/** `kind` is the name of its limit: what the tier allows of the `capacity` the pool has. */
export function createSprites({ render, shared, atlas, capacity, kind, limits, order, budget, rng, clock }) {
  const geometry = gridGeometry(1, 1);
  const pool = new Instances(geometry, capacity, VEC4S);
  const mesh = moduleMesh(render, geometry, shared.material({
    vertex, fragment, uniforms: { uAtlas: { value: atlas } },
    defines: { COLUMNS: ATLAS.columns.toFixed(1), ROWS: ATLAS.rows.toFixed(1), GLOW: CELL.glow.toFixed(1) },
  }), order);
  const { data, stride } = pool;
  const death = new Float64Array(capacity);
  const importance = new Uint8Array(capacity);
  const serial = new Uint32Array(capacity);
  let cursor = 0;
  let highest = 0;

  function slot() {
    const limit = limits[kind];
    for (let i = 0; i < 24; i++) {
      const index = (cursor + i) % limit;
      if (death[index] > clock.now) continue;
      cursor = (index + 1) % limit;
      return index;
    }
    const index = cursor % limit;
    cursor = (index + 1) % limit;
    return index;
  }

  function write(o, x, y, z, vx, vy, vz) {
    const index = slot();
    const k = index * stride;
    const life = at(o.life ?? 0.5, rng.next());
    const delay = o.delay ? at(o.delay, rng.next()) : 0;
    const size = at(o.size ?? 0.1, rng.next());
    const from = rgb(o.hex ?? '#ffffff');
    const to = o.to ? rgb(o.to) : from;
    const cell = typeof o.cell === 'object' ? rng.pick(o.cell) : o.cell ?? 'dab';
    const glare = cell === 'glow' ? GLARE[limits.low] : 1;
    const bright = (o.bright ?? 1) * glare;
    const dim = o.dim === undefined ? bright : o.dim * glare;
    data[k] = x;
    data[k + 1] = y;
    data[k + 2] = z;
    data[k + 3] = clock.now + delay;
    data[k + 4] = vx;
    data[k + 5] = vy;
    data[k + 6] = vz;
    data[k + 7] = life;
    data[k + 8] = size;
    data[k + 9] = size * (o.end ?? 1);
    data[k + 10] = o.gravity ?? 0;
    data[k + 11] = o.drag ?? 0;
    data[k + 12] = from[0] * bright;
    data[k + 13] = from[1] * bright;
    data[k + 14] = from[2] * bright;
    data[k + 15] = o.add ?? 0;
    data[k + 16] = to[0] * dim;
    data[k + 17] = to[1] * dim;
    data[k + 18] = to[2] * dim;
    data[k + 19] = o.appear ?? 0;
    data[k + 20] = CELL[cell];
    data[k + 21] = o.turn === undefined ? rng.next() * 6.2832 : at(o.turn, rng.next());
    data[k + 22] = o.spin ? at(o.spin, rng.next()) : 0;
    data[k + 23] = o.thin ?? 1;
    data[k + 24] = ALIGN[o.align ?? 'camera'];
    data[k + 25] = ANIM[o.anim ?? 'none'];
    data[k + 26] = rng.next();
    data[k + 27] = o.floor ?? -1000;
    data[k + 28] = o.pull ? Math.max(0.001, at(o.bow ?? 0.3, rng.next())) : 0;
    data[k + 29] = o.pivot ?? 0;
    data[k + 30] = o.erode ?? 1;
    data[k + 31] = o.stretch ?? 0;
    pool.touch(index);
    death[index] = clock.now + delay + life;
    importance[index] = o.imp ?? 2;
    serial[index]++;
    if (index >= highest) highest = index + 1;
    return index;
  }

  function retire(index) {
    death[index] = 0;
    data[index * stride + 3] = -1000;
    data[index * stride + 7] = 0.001;
    pool.touch(index);
  }

  const indexOf = (id) => {
    const index = id % capacity;
    return Math.floor(id / capacity) === serial[index] % 65536 && death[index] > clock.now ? index : -1;
  };

  const module = {
    capacity,

    /** One sprite with velocity [x, y, z]. Returns an id for move, resize and kill. */
    put(o) {
      const v = o.pull ?? o.v ?? NONE;
      const index = write(o, o.x, o.y, o.z, v[0], v[1], v[2]);
      return (serial[index] % 65536) * capacity + index;
    },

    /**
     * Many at once. `n` is what High would show; the budget scales it by tier, load and importance.
     * Directions: `dir` with `cone` 0 (exactly) to 1 (all around), `radial` m/s away from the middle
     * in the plane, `up` m/s. Places: `spread` metres all around, `disc` metres in the plane,
     * `line` [x, y, z] from the start.
     */
    burst(o) {
      const n = budget.count(o.n, o.imp ?? 2);
      const [dx, dy, dz] = o.dir ?? NONE;
      const cone = o.cone ?? 1;
      const spread = o.spread ?? 0;
      let area = 0;
      for (let i = 0; i < n; i++) {
        const height = rng.next() * 2 - 1;
        const turn = rng.next() * 6.2832;
        const flat = Math.sqrt(1 - height * height);
        const ux = Math.cos(turn) * flat;
        const uz = Math.sin(turn) * flat;
        let x = dx * (1 - cone) + ux * cone;
        let y = dy * (1 - cone) + height * cone;
        let z = dz * (1 - cone) + uz * cone;
        const speed = at(o.speed ?? 0, rng.next()) / (Math.hypot(x, y, z) || 1);
        const far = spread * Math.cbrt(rng.next());
        const ring = (o.disc ?? 0) * Math.sqrt(rng.next());
        const along = o.line ? rng.next() : 0;
        const angle = rng.next() * 6.2832;
        const px = o.x + uz * far + Math.cos(angle) * ring + (o.line ? o.line[0] * along : 0);
        const py = o.y + height * far + (o.line ? o.line[1] * along : 0);
        const pz = o.z + ux * far + Math.sin(angle) * ring + (o.line ? o.line[2] * along : 0);
        if (o.pull) {
          [x, y, z] = o.pull;
        } else {
          const out = o.radial ? at(o.radial, rng.next()) : 0;
          x = x * speed + Math.cos(angle) * out;
          y = y * speed + (o.up ? at(o.up, rng.next()) : 0);
          z = z * speed + Math.sin(angle) * out;
        }
        const index = write(o, px, py, pz, x, y, z);
        const k = index * stride;
        const wide = Math.max(data[k + 8], data[k + 9]) * 0.7;
        area += wide * wide * data[k + 23] * (1 + data[k + 31] * at(o.speed ?? 0, 0.5));
      }
      if (n) budget.cloud(o.x, o.y, o.z, area, clock.now, clock.now + at(o.life ?? 0.5, 0.8));
      return n;
    },

    /** Puts a sprite somewhere else; with a direction, turns one that is aligned to its velocity. */
    move(id, x, y, z, dx, dy, dz) {
      const index = indexOf(id);
      if (index < 0) return false;
      const k = index * stride;
      data[k] = x;
      data[k + 1] = y;
      data[k + 2] = z;
      if (dx !== undefined) {
        // Fast enough to have a direction, too slow to go anywhere.
        data[k + 4] = dx * 0.002;
        data[k + 5] = dy * 0.002;
        data[k + 6] = dz * 0.002;
      }
      pool.touch(index);
      return true;
    },

    resize(id, size) {
      const index = indexOf(id);
      if (index < 0) return;
      data[index * stride + 8] = data[index * stride + 9] = size;
      pool.touch(index);
    },

    kill(id) {
      const index = indexOf(id);
      if (index >= 0) retire(index);
    },

    /** Adds the area of every live card and drops the least important ones over the budget. */
    weigh() {
      const { now } = clock;
      for (let i = 0; i < highest; i++) {
        if (death[i] > now && data[i * stride + 3] <= now) budget.add(cardArea(i), importance[i]);
      }
      for (let level = 1; level < 4 && budget.over(); level++) {
        for (let i = 0; i < highest && budget.over(); i++) {
          if (death[i] <= now || importance[i] !== level) continue;
          budget.add(-cardArea(i), level);
          retire(i);
        }
      }
    },

    update() {
      while (highest > 0 && death[highest - 1] <= clock.now) highest--;
      pool.flush();
      show(mesh, highest);
    },

    clear() {
      death.fill(0);
      cursor = highest = 0;
    },

    live() {
      let n = 0;
      for (let i = 0; i < highest; i++) if (death[i] > clock.now) n++;
      return n;
    },
  };

  function cardArea(i) {
    const k = i * stride;
    const age = clock.now - data[k + 3];
    const t = age / data[k + 7];
    const size = data[k + 8] + (data[k + 9] - data[k + 8]) * t * (2 - t);
    const s = data[k + 28] > 0 ? 0 : age;
    // Painted sprites fill about 0.6 of their square.
    return budget.area(data[k] + data[k + 4] * s, data[k + 1] + data[k + 5] * s, data[k + 2] + data[k + 6] * s,
      size * size * data[k + 23] * 0.6);
  }

  return module;
}
