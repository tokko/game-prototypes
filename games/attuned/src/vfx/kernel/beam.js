// Straight beams between two points: hairlines, tethers and the wide beam with rings.
import { gridGeometry, Instances, moduleMesh, rgb, show } from './shared.js';

const STYLE = Object.freeze({ light: 0, hair: 1, water: 2, dark: 3 });

const vertex = /* glsl */ `
attribute vec4 i0; // start, birth
attribute vec4 i1; // end, end of life
attribute vec4 i2; // colour, add
attribute vec4 i3; // core colour, opacity
attribute vec4 i4; // half width at the start and at the end, style, sag
varying vec4 vLine;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vMore;
varying vec3 vAt;
void main() {
  float t = position.x;
  vec3 along = i1.xyz - i0.xyz;
  vec3 mid = mix(i0.xyz, i1.xyz, t);
  mid.y -= i4.w * 4.0 * t * (1.0 - t);
  vec3 slope = normalize(along - vec3(0.0, i4.w * 4.0 * (1.0 - 2.0 * t), 0.0));
  vec3 side = normalize(cross(slope, cameraPosition - mid) + vec3(1e-6));
  float half_ = mix(i4.x, i4.y, t);
  // A hairline never gets thinner than a pixel and a half.
  float least = distance(cameraPosition, mid) * 0.0011;
  vAt = mid + side * (position.y * 2.0 - 1.0) * max(half_, least);
  vLine = vec4(t * length(along), position.y * 2.0 - 1.0, length(along), half_);
  vA = i2;
  vB = i3;
  vMore = vec4(i4.z, uNow - i0.w, i1.w - uNow, 0.0);
  gl_Position = vMore.y < 0.0 || vMore.z <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
varying vec4 vLine;
flat varying vec4 vA;
flat varying vec4 vB;
flat varying vec4 vMore;
varying vec3 vAt;
void main() {
  float v = abs(vLine.y);
  float run = texture2D(uStrokes, vec2(vLine.x * 0.18 - vMore.y * 2.4, vLine.y * 0.12)).r;
  vec3 color = vA.rgb;
  float add = vA.w;
  float cover = 1.0 - smoothstep(0.75, 1.0, v + (1.0 - run) * 0.25);
  if (vMore.x < 0.5) {
    float core = 1.0 - smoothstep(0.22, 0.34, v);
    color = mix(color, vB.rgb, core);
    cover = max(cover * 0.8, core);
  } else if (vMore.x < 1.5) {
    cover = 1.0 - smoothstep(0.5, 1.0, v);
    color = mix(vB.rgb, color, smoothstep(0.1, 0.5, v));
  } else if (vMore.x < 2.5) {
    float foam = step(0.74, v + (run - 0.5) * 0.4);
    color = mix(color, vB.rgb, foam);
  } else {
    // Long brush marks of night run along it, and its edge burns unevenly.
    float night = texture2D(uStrokes, vec2(vLine.x * 0.09 - vMore.y * 1.1, vLine.y * 0.22)).r;
    color = mix(color, color * 0.07, smoothstep(0.42, 0.62, night) * (1.0 - v * v));
    color = mix(color, vB.rgb, smoothstep(0.6, 0.84, v + (run - 0.5) * 0.3));
    cover = 1.0 - smoothstep(0.86, 1.0, v + (1.0 - run) * 0.12);
  }
  paint(color, cover * vB.w * min(1.0, vMore.z * 20.0) * attunedDepth(), add, vAt);
}
`;

export function createBeams({ render, shared, capacity, limits, clock }) {
  const geometry = gridGeometry(16, 1);
  const pool = new Instances(geometry, capacity, 5);
  const mesh = moduleMesh(render, geometry, shared.material({ vertex, fragment }), 50);
  const beams = Array.from({ length: capacity }, (_, index) => ({ index, until: 0, serial: 0 }));
  let highest = 0;

  function write(beam, o) {
    const k = beam.index * pool.stride;
    const a = rgb(o.hex ?? '#ffffff');
    const b = rgb(o.core ?? '#ffffff');
    const bright = o.bright ?? 1;
    pool.data.set([
      o.ax, o.ay, o.az, beam.birth, o.bx, o.by, o.bz, beam.until,
      a[0] * bright, a[1] * bright, a[2] * bright, o.add ?? 0,
      b[0] * (o.white ?? 1), b[1] * (o.white ?? 1), b[2] * (o.white ?? 1), o.alpha ?? 1,
      o.width ?? 0.05, o.widthEnd ?? o.width ?? 0.05, STYLE[o.style ?? 'light'], o.sag ?? 0,
    ], k);
    pool.touch(beam.index);
  }

  return {
    capacity,

    /**
     * A beam from (ax, ay, az) to (bx, by, bz). Options: width and widthEnd (half, m), hex, core,
     * bright, white (brightness of the core), alpha, add, style (light, hair, water, dark), sag, life.
     * Without `life` it stays until `end`.
     */
    take(o) {
      let beam = beams.find((b) => b.index < limits.beams && b.until <= clock.now);
      beam ??= beams.reduce((x, y) => (y.index >= limits.beams || x.birth < y.birth ? x : y));
      beam.birth = clock.now;
      beam.until = o.life ? clock.now + o.life : 1e6;
      const mine = ++beam.serial;
      write(beam, o);
      highest = Math.max(highest, beam.index + 1);
      return {
        set(next) { if (beam.serial === mine && beam.until > clock.now) write(beam, next); },
        end() {
          if (beam.serial !== mine) return;
          beam.until = 0;
          pool.data[beam.index * pool.stride + 7] = 0;
          pool.touch(beam.index);
        },
      };
    },

    update() {
      while (highest > 0 && beams[highest - 1].until <= clock.now) highest--;
      pool.flush();
      show(mesh, highest);
    },

    clear() {
      for (const beam of beams) beam.until = 0;
      highest = 0;
    },

    live: () => beams.reduce((n, b) => n + (b.until > clock.now ? 1 : 0), 0),
  };
}
