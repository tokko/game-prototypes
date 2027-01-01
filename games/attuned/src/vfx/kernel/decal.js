// Paint on the ground: grid patches draped over the height field, shaped by signed distance. The
// game's decals (tells, zones, previews) have their own slots and are never evicted; the ones for
// looks replace the oldest.
import { gridGeometry, Instances, moduleMesh, rgb, show } from './shared.js';
import { createMasks, MASK } from './masks.js';
import { CLAMP, createPolygons } from './polygon.js';

const VEC4S = 8;
const STRIDE = VEC4S * 4;
const SMALL = 6;
const EDGE = 0.12;
// Shapes with several parts take one item each.
const SLOTS = { tell: 8, zone: 16, preview: 2 };
const PARTS = 6;
const STYLE = Object.freeze({
  tell: 0, preview: 1, dashes: 2, mask: 3, ice: 4, water: 5, burning: 6, ground: 7, strokes: 8, glow: 9,
});
const TICKS = Object.freeze({ none: 0, cross: 1, inward: 2, spokes: 3, arrow: 4, plates: 5 });

const vertex = /* glsl */ `
attribute vec4 i0; // middle x, z, half width, half length
attribute vec4 i1; // direction of the length, birth, end
attribute vec4 i2; // shape and three measures
attribute vec4 i3; // style, seed, share, opacity
attribute vec4 i4; // colour, -
attribute vec4 i5; // second colour, add
attribute vec4 i6; // where the shape starts (local), reach, lowest y
attribute vec4 i7; // seconds to grow, seconds to fade, two values of the style
varying vec2 vLocal;
varying vec3 vAt;
flat varying vec4 vShape;
flat varying vec4 vStyle;
flat varying vec3 vA;
flat varying vec4 vB;
flat varying vec3 vFrom;
flat varying vec4 vMore;
flat varying vec2 vTime;
void main() {
  vLocal = (position.xy * 2.0 - 1.0) * i0.zw;
  vec2 xz = i0.xy + vec2(i1.y, -i1.x) * vLocal.x + i1.xy * vLocal.y;
  vAt = vec3(xz.x, max(groundAt(xz), i6.w) + 0.015, xz.y);
  vShape = i2;
  vStyle = i3;
  vA = i4.rgb;
  vB = i5;
  vFrom = i6.xyz;
  vMore = i7;
  vTime = vec2(uNow - i1.z, i1.w - uNow);
  gl_Position = vTime.x < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2D uMasks;
uniform sampler2DArray uLayers;
varying vec2 vLocal;
varying vec3 vAt;
flat varying vec4 vShape;
flat varying vec4 vStyle;
flat varying vec3 vA;
flat varying vec4 vB;
flat varying vec3 vFrom;
flat varying vec4 vMore;
flat varying vec2 vTime;

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  return length(p - a - ab * clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0));
}

/** Metres to the edge of the shape, negative inside; the same measure as core/shapes.js. */
float edgeOf(vec2 p) {
  float d = length(p);
  if (vShape.x < 0.5) return d - vShape.y;
  if (vShape.x < 1.5) return max(d - vShape.y, vShape.z - d);
  if (vShape.x < 2.5) {
    float s = sin(vShape.z);
    float c = cos(vShape.z);
    vec2 q = vec2(abs(p.x), p.y);
    vec2 side = vec2(s, c);
    float edge = segment(q, side * vShape.w, side * vShape.y);
    float off = abs(atan(p.x, p.y));
    if (off <= vShape.z) {
      edge = min(edge, abs(vShape.y - d));
      if (vShape.w > 0.0) edge = min(edge, abs(d - vShape.w));
      if (d <= vShape.y && d >= vShape.w) return -edge;
    }
    return edge;
  }
  if (vShape.x < 3.5) return segment(p, vec2(0.0, -vShape.y), vec2(0.0, vShape.y)) - vShape.z;
  vec2 uv = p / vShape.z * 0.5 + 0.5;
  return (texture(uLayers, vec3(uv, vShape.y)).r - 0.5) * ${(CLAMP * 2).toFixed(1)};
}

vec4 hexagon(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 cell = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - cell.xy * s, p - (cell.zw + 0.5) * s);
  vec4 near = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, cell.xy) : vec4(h.zw, cell.zw + 0.5);
  vec2 q = abs(near.xy);
  return vec4(max(dot(q, s * 0.5), q.x), near.zw, near.x);
}

float line(float d, float half_, float px) { return 1.0 - smoothstep(half_ - px * 0.5, half_ + px * 0.5, abs(d)); }

void main() {
  float style = vStyle.x;
  float d = edgeOf(vLocal);
  float px = max(fwidth(d), 1e-4);
  float inside = 1.0 - smoothstep(-px * 0.5, px * 0.5, d);
  float age = vTime.x;
  float grown = vMore.x > 0.0 ? clamp(age / vMore.x, 0.0, 1.0) : 1.0;
  float gone = vMore.y > 0.0 ? clamp(1.0 - vTime.y / vMore.y, 0.0, 1.0) : 0.0;
  float wide = texture2D(uStrokes, vAt.xz * 0.21 + vStyle.y).r;
  float fine = texture2D(uStrokes, vAt.xz * 0.63 + vStyle.y * 3.0).g;
  float reach = length(vLocal - vFrom.xy) / max(vFrom.z, 0.01);
  vec3 color = vA;
  float cover = 0.0;
  float add = vB.w;
  float worn = gone;

  if (style < 0.5) {
    float k = clamp(age / max(age + vTime.y, 0.01), 0.0, 1.0);
    float ragged = k + (wide - 0.5) * 0.05 * step(k, 0.98);
    float filled = step(reach, ragged);
    cover = inside * filled * mix(0.35, 0.6, k) * (0.86 + 0.28 * wide);
    float front = (1.0 - smoothstep(1.0, 2.0, abs(reach - k) / max(fwidth(reach), 1e-5))) * inside * step(k, 0.985);
    color = mix(color, vB.rgb, front);
    cover = max(cover, front);
    float rim = smoothstep(-4.0 * px, -3.0 * px, d) * (1.0 - smoothstep(0.0, px, d));
    if (vMore.z > 0.5) rim = max(rim, smoothstep(-10.5 * px, -9.5 * px, d) * (1.0 - smoothstep(-7.5 * px, -6.5 * px, d)));
    color = mix(color, vA * 1.25, rim * (1.0 - front));
    cover = max(cover, rim);
    worn = 0.0;
  } else if (style < 1.5) {
    // The line lies wholly inside, its soft edge too: an aim never promises more than the spell reaches.
    float broad = max(0.02, px * 0.75);
    float rim = line(d + broad + px * 0.5, broad, px);
    inside = 1.0 - smoothstep(-px, 0.0, d);
    float mark = 0.0;
    float angle = atan(vLocal.x, vLocal.y);
    float ticks = vMore.w;
    if (vMore.z == 1.0) mark = line(mod(vLocal.y + vShape.y, ticks) - ticks * 0.5, 0.02, px) * step(-0.28, d);
    else if (vMore.z == 2.0) mark = line((fract(angle / 6.28319 * ticks) - 0.5) * 6.28319 / ticks * length(vLocal), 0.025, px) * step(-0.6, d);
    else if (vMore.z == 3.0) mark = line((fract((angle + vShape.z) / (2.0 * vShape.z) * ticks) - 0.5) * 2.0 * vShape.z / ticks * length(vLocal), 0.015, px) * step(vShape.y * 0.55, length(vLocal));
    else if (vMore.z == 4.0) mark = line(abs(vLocal.x) + (vLocal.y - vShape.y) - vShape.z * 0.7, 0.03, px) + line(vLocal.x, 0.015, px) * step(0.5, fract(vLocal.y * 1.2));
    else if (vMore.z == 5.0) {
      vec4 hex = hexagon(vLocal / ticks);
      mark = line((hex.x - 0.5) * ticks, 0.012, px) * 0.6;
    }
    cover = max(inside * 0.12, clamp(max(rim, mark * inside), 0.0, 1.0) * 0.7);
    worn = 0.0;
  } else if (style < 2.5) {
    float metres = (atan(vLocal.x, vLocal.y) + 3.14159) * vShape.y;
    cover = line(length(vLocal) - vShape.y, max(0.02, px * 0.75), px) * step(fract(metres / 0.6), 0.5) * 0.6;
    worn = 0.0;
  } else if (style < 3.5) {
    vec2 uv = clamp(vLocal / vShape.y * 0.5 + 0.5, 0.004, 0.996);
    float id = vMore.z;
    vec4 m = texture2D(uMasks, vec2((uv.x + floor(id * 0.25)) * 0.5, uv.y));
    float channel = mod(id, 4.0);
    float v = channel < 0.5 ? m.r : channel < 1.5 ? m.g : channel < 2.5 ? m.b : m.a;
    float start = mix(1.02, 0.05, grown);
    cover = smoothstep(start - 0.04, start + 0.04, v);
    if (vMore.w > 0.0) {
      // Hot veins that cool: the second colour glows where the strokes leave a gap.
      float heat = clamp(1.0 - age / vMore.w, 0.0, 1.0);
      float vein = smoothstep(0.58, 0.66, texture2D(uStrokes, vAt.xz * 0.33 + vStyle.y).b * (0.55 + 0.45 * v));
      color = mix(color, vB.rgb * (0.4 + 1.6 * heat), vein * step(0.02, heat) * smoothstep(0.0, 0.35, heat + 0.2 * fine));
    } else {
      color = mix(vB.rgb, vA, smoothstep(0.25, 0.85, v + (wide - 0.5) * 0.4));
    }
  } else if (style < 4.5) {
    float ahead = reach - grown * 1.02;
    vec4 hex = hexagon(vAt.xz / 0.62 + vStyle.y * 7.0);
    float tone = hash2(hex.yz + vStyle.y);
    color = tone < 0.3 ? mix(vA, vB.rgb, 0.55) : tone < 0.75 ? mix(vA, vec3(0.8, 0.93, 1.0), 0.25) : vec3(0.78, 0.92, 1.0);
    vec3 eye = normalize(cameraPosition - vAt);
    float gloss = smoothstep(0.62, 0.72, texture2D(uStrokes, vAt.xz * vec2(0.5, 0.12) + eye.xz * 0.6).r);
    color = mix(color, vec3(1.0, 0.86, 0.78), gloss * 0.55);
    float crack = smoothstep(0.44, 0.475, hex.x) * step(0.28, wide);
    color = mix(color, vec3(1.25), crack);
    float rim = smoothstep(-0.075, -0.045, d + (fine - 0.5) * 0.05);
    color = mix(color, vec3(1.35), rim);
    cover = inside * step(ahead, 0.0) * mix(0.86, 1.0, max(rim, crack));
    color = mix(color, vec3(1.6), smoothstep(-0.05, 0.0, ahead) * step(grown, 0.99));
  } else if (style < 5.5) {
    float flow = texture2D(uStrokes, vAt.xz * vec2(0.17, 0.45) + vec2(floor(uNow * 12.0) * 0.004, vStyle.y)).r;
    color = mix(vA, vB.rgb, step(0.62, flow) * 0.7);
    color = mix(color, vec3(0.72, 0.84, 0.78), step(0.86, flow));
    float lap = sin(uNow * 2.1 + wide * 9.0) * 0.02;
    float foam = smoothstep(-0.09 - 0.07 * fine, -0.04, d + lap);
    foam = max(foam, line(d + 0.26 + 0.12 * wide + lap, 0.018, px) * step(0.45, fine));
    color = mix(color, vec3(0.86, 0.95, 0.88), foam);
    if (vMore.z > 0.5) {
      float flash = step(0.5, hash1(floor(uNow * 15.0) + vStyle.y));
      color = mix(color, vec3(2.0, 1.7, 0.35), smoothstep(-0.22, -0.05, d) * (0.45 + 0.55 * flash) * step(0.35, wide));
    }
    cover = inside * mix(0.84, 1.0, foam) * step(reach, grown * 1.05);
  } else if (style < 6.5) {
    float ragged = d + (wide - 0.35) * 0.3;
    float scorched = 1.0 - smoothstep(-0.03, 0.03, ragged);
    color = mix(vec3(0.012, 0.008, 0.012), vec3(0.05, 0.03, 0.035), step(0.55, fine));
    float pulse = 0.6 + 0.4 * sin(floor(uNow * 12.0) * 0.9 + wide * 12.0);
    float ember = smoothstep(0.64, 0.72, texture2D(uStrokes, vAt.xz * 0.3 + vStyle.y).b * (0.6 + 0.4 * wide));
    color = mix(color, vA * 1.7 * pulse, ember * (1.0 - 0.7 * gone));
    float rim = smoothstep(-0.26, -0.06, ragged) * scorched;
    color = mix(color, mix(vB.rgb, vA * 1.8, step(0.5, fine)) * (0.7 + 0.5 * pulse), rim * (1.0 - gone));
    cover = scorched * 0.88 * step(reach, grown * 1.05);
  } else if (style < 7.5) {
    color = mix(vA, vB.rgb, smoothstep(0.55, 0.65, wide) * 0.45) * (0.85 + 0.3 * fine);
    float rim = smoothstep(-vMore.z - 0.03 * fine, -vMore.z * 0.6, d);
    color = mix(color, vB.rgb * 1.2, vMore.z > 0.0 ? rim : 0.0);
    cover = inside * mix(vMore.w, 1.0, vMore.z > 0.0 ? rim : 0.0) * step(reach, grown * 1.05);
  } else if (style < 8.5) {
    // Loose strokes with no outline: they run outwards in a sector and lengthwise in the rest, and
    // get fewer over the last metres (the edge) before the shape ends.
    vec2 run = abs(vShape.x - 2.0) < 0.5 ? vec2(atan(vLocal.x, vLocal.y) * vShape.y * 0.6, length(vLocal)) : vLocal;
    run *= vec2(0.24, 0.1) / vMore.z;
    float stroke = texture2D(uStrokes, vec2(run.x + run.y, run.x - run.y) * 0.707 + vStyle.y).r;
    float need = mix(1.0, 1.0 - vMore.w, clamp(-d / vMore.z, 0.0, 1.0));
    cover = smoothstep(need - 0.05, need + 0.03, stroke) * step(d, 0.0) * step(reach, grown * 1.05);
    color = mix(vB.rgb, vA, smoothstep(need, 0.9, stroke)) * (0.85 + 0.3 * fine);
  } else {
    float k = clamp(-d / max(vFrom.z, 0.01), 0.0, 1.0);
    cover = k * k * (0.7 + 0.6 * wide) * (1.0 - gone);
    worn = 0.0;
  }
  if (worn > 0.0) {
    float cut = worn * 1.12;
    cover *= smoothstep(cut - 0.14, cut + 0.01, wide * 0.65 + fine * 0.35);
  }
  paint(color, cover * vStyle.w * lying(), add, vAt);
}
`;

/** Finds slots, writes records and packs them for the draw calls: patches up to 6 m and above. */
export function createDecals({ render, shared, looks, limits, low, rng, clock, log }) {
  const masks = createMasks(low);
  const polygons = createPolygons({ render });
  const material = shared.material({
    vertex, fragment, ground: true, offset: -2,
    uniforms: { uMasks: { value: masks }, uLayers: { value: polygons.texture } },
  });
  const count = looks + (SLOTS.tell + SLOTS.zone + SLOTS.preview) * PARTS;
  const batch = (cells, order) => {
    const geometry = gridGeometry(cells, cells);
    const pool = new Instances(geometry, count, VEC4S);
    return { pool, n: 0, mesh: moduleMesh(render, geometry, material, order) };
  };
  const cells = low ? [9, 28] : [11, 47];
  const batches = {
    look: [batch(cells[0], 11), batch(cells[1], 10)],
    game: [batch(cells[0], 13), batch(cells[1], 12)],
  };
  const slot = (kind) => ({
    kind, live: false, birth: 0, until: 0, serial: 0, parts: 0, layer: -1,
    records: new Float32Array(STRIDE * (kind === 'look' ? 1 : PARTS)),
  });
  const pools = {
    look: Array.from({ length: looks }, () => slot('look')),
    zone: Array.from({ length: SLOTS.zone }, () => slot('zone')),
    preview: Array.from({ length: SLOTS.preview }, () => slot('preview')),
    tell: Array.from({ length: SLOTS.tell }, () => slot('tell')),
  };
  const origin = { x: 0, z: 0 };

  /** Writes place and measures of one simple shape into a record. */
  function place(s, record, k, shape, o) {
    let x;
    let z;
    let yaw = o.yaw ?? 0;
    let hx;
    let hz;
    let type = 0;
    let a = 0;
    let b = 0;
    let c = 0;
    const from = origin;
    from.x = o.from?.x;
    from.z = o.from?.z;
    switch (shape.type) {
      case 'disc':
        ({ x, z } = shape);
        a = shape.r;
        hx = hz = a;
        break;
      case 'ring':
        ({ x, z } = shape);
        type = 1;
        a = shape.r;
        b = shape.r0;
        hx = hz = a;
        break;
      case 'sector':
        ({ x, z, yaw } = shape);
        type = 2;
        a = shape.r;
        b = Math.min(shape.half, 3.14159);
        c = shape.r0 ?? 0;
        hx = hz = a;
        break;
      case 'capsule': {
        const dx = shape.bx - shape.ax;
        const dz = shape.bz - shape.az;
        x = (shape.ax + shape.bx) / 2;
        z = (shape.az + shape.bz) / 2;
        yaw = dx || dz ? Math.atan2(dx, dz) : 0;
        type = 3;
        a = Math.hypot(dx, dz) / 2;
        b = shape.r;
        hx = b;
        hz = a + b;
        from.x ??= shape.ax;
        from.z ??= shape.az;
        break;
      }
      default: {
        const m = polygons.measure(shape);
        s.layer = m.layer;
        ({ x, z } = m);
        yaw = 0;
        type = 4;
        a = m.layer;
        b = m.half;
        hx = hz = m.half - EDGE;
      }
    }
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const ox = (from.x ?? x) - x;
    const oz = (from.z ?? z) - z;
    record[k] = x;
    record[k + 1] = z;
    record[k + 2] = hx + EDGE;
    record[k + 3] = hz + EDGE;
    record[k + 4] = sin;
    record[k + 5] = cos;
    record[k + 8] = type;
    record[k + 9] = a;
    record[k + 10] = b;
    record[k + 11] = c;
    record[k + 24] = ox * cos - oz * sin;
    record[k + 25] = ox * sin + oz * cos;
    record[k + 26] = o.reach ?? (type === 3 && ox * ox + oz * oz > a * a * 0.8 ? a * 2 + b : type === 4 ? b : Math.hypot(ox, oz) + (type === 3 ? a + b : a));
  }

  function write(s, o) {
    const parts = o.shape.type === 'multi' && s.kind === 'preview' ? o.shape.items : null;
    s.parts = parts ? Math.min(PARTS, parts.length) : 1;
    const b = rgb(o.to ?? o.hex ?? '#ffffff');
    const bright = o.bright ?? 1;
    const dim = o.dim ?? 1;
    const { records } = s;
    for (let i = 0; i < s.parts; i++) {
      const a = rgb(parts?.[i].hex ?? o.hex ?? '#ffffff');
      const k = i * STRIDE;
      place(s, records, k, parts ? parts[i] : o.shape, o);
      records[k + 6] = s.birth;
      records[k + 7] = s.until;
      records[k + 12] = STYLE[o.style ?? 'ground'];
      records[k + 13] = s.seed;
      records[k + 14] = 0;
      records[k + 15] = o.alpha ?? 1;
      records[k + 16] = a[0] * bright;
      records[k + 17] = a[1] * bright;
      records[k + 18] = a[2] * bright;
      records[k + 20] = b[0] * dim;
      records[k + 21] = b[1] * dim;
      records[k + 22] = b[2] * dim;
      records[k + 23] = o.add ?? 0;
      records[k + 27] = o.floor ?? -1000;
      records[k + 28] = o.grow ?? 0;
      records[k + 29] = o.fade ?? 0;
      records[k + 30] = o.mask ? MASK[o.mask] : o.ticks ? TICKS[o.ticks] : o.edge ?? 0;
      records[k + 31] = o.heat ?? o.every ?? o.fill ?? 0;
    }
  }

  function open(kind, o, birth, until) {
    const list = pools[kind];
    const limit = kind === 'look' ? limits.looks : list.length;
    let s = list.find((d, i) => i < limit && !d.live);
    if (!s) {
      s = list.reduce((x, y, i) => (i >= limit || x.birth <= y.birth ? x : y));
      if (kind !== 'look') log(`more than ${list.length} decals of kind ${kind}: the oldest gives way`);
    }
    if (s.layer >= 0) polygons.free(s.layer);
    s.layer = -1;
    s.live = true;
    s.serial++;
    s.birth = birth;
    s.until = until;
    s.seed = rng.next();
    write(s, o);
    return s;
  }

  function close(s) {
    s.live = false;
    if (s.layer >= 0) polygons.free(s.layer);
    s.layer = -1;
  }

  const update = () => {
    for (const layer of [batches.look, batches.game]) layer[0].n = layer[1].n = 0;
    for (const kind of ['look', 'zone', 'preview', 'tell']) {
      const layer = kind === 'look' ? batches.look : batches.game;
      for (const s of pools[kind]) {
        if (!s.live) continue;
        if (clock.now >= s.until) {
          close(s);
          continue;
        }
        for (let i = 0; i < s.parts; i++) {
          const k = i * STRIDE;
          const to = layer[Math.max(s.records[k + 2], s.records[k + 3]) * 2 <= SMALL + EDGE * 2 ? 0 : 1];
          const at = to.n * STRIDE;
          const { data } = to.pool;
          for (let n = 0; n < STRIDE; n++) data[at + n] = s.records[k + n];
          to.pool.touch(to.n++);
        }
      }
    }
    for (const layer of [batches.look, batches.game]) {
      for (const b of layer) {
        b.pool.flush();
        show(b.mesh, b.n);
      }
    }
  };

  const live = (kind) => pools[kind].reduce((n, s) => n + (s.live ? 1 : 0), 0);

  return {
    /**
     * A decal of the game: kind `tell`, `zone` or `preview`, a Shape, from `t0` until its owner ends
     * it. Options: style, hex, to, alpha, bright, dim, from { x, z } (where a fill starts), reach,
     * grow and fade seconds, floor (lowest y, for ice and foam on water), ticks and every, edge
     * and fill of the styles `ground` and `strokes`.
     */
    hold(kind, o) {
      const s = open(kind, o, o.t0 ?? clock.now, o.until ?? 1e6);
      const mine = s.serial;
      const ours = () => s.live && s.serial === mine;
      return {
        alive: ours,
        set(next) {
          if (!ours()) return;
          if (next.until !== undefined) s.until = next.until;
          if (s.layer >= 0) polygons.free(s.layer);
          write(s, next);
        },
        end() { if (ours()) close(s); },
      };
    },

    /** A decal for looks: { shape or x, z, r }, style or mask, life, grow, fade, heat, yaw, colours. */
    look(o) {
      const shape = o.shape ?? { type: 'disc', x: o.x, z: o.z, r: o.r };
      const life = o.life ?? 3;
      return open('look', {
        ...o, shape, style: o.style ?? (o.mask ? 'mask' : 'ground'), yaw: o.yaw ?? rng.next() * 6.2832,
        fade: o.fade ?? life * 0.4,
      }, clock.now + (o.delay ?? 0), clock.now + (o.delay ?? 0) + life);
    },

    clear() { for (const kind in pools) pools[kind].forEach(close); },

    update,
    live,
  };
}
