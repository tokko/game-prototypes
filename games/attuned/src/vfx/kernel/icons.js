// Signs in the world: discs with a spell's picture or an element's glyph, numbered discs, corner
// brackets around a body, and chevrons on the ground. They are rewritten every frame by markers.js.
import * as THREE from 'three';
import { gridGeometry, Instances, moduleMesh, rgb, show } from './shared.js';

const COLUMNS = 8;
const ROWS = 6;
const CAPACITY = 64;
const INK = '#1B1526';
const KIND = Object.freeze({ disc: 0, bracket: 1, number: 2, chevron: 3 });

const vertex = /* glsl */ `
attribute vec4 i0; // place, kind
attribute vec4 i1; // half width, half height (m, or pixels for a number), cell, turn
attribute vec4 i2; // colour, opacity
varying vec2 vCorner;
flat varying vec2 vHalf;
flat varying vec4 vPaint;
flat varying vec2 vSign;
varying vec3 vAt;
uniform float uPixel;
void main() {
  vCorner = position.xy * 2.0 - 1.0;
  vHalf = i1.xy;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (i0.w == 1.0) up = vec3(0.0, 1.0, 0.0);
  if (i0.w == 2.0) vHalf *= distance(cameraPosition, i0.xyz) * uPixel;
  if (i0.w == 3.0) {
    right = vec3(cos(i1.w), 0.0, -sin(i1.w));
    up = vec3(sin(i1.w), 0.0, cos(i1.w));
  }
  vAt = i0.xyz + right * vCorner.x * vHalf.x + up * vCorner.y * vHalf.y;
  vPaint = i2;
  vSign = vec2(i0.w, i1.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const fragment = /* glsl */ `
uniform sampler2D uSigns;
varying vec2 vCorner;
flat varying vec2 vHalf;
flat varying vec4 vPaint;
flat varying vec2 vSign;
varying vec3 vAt;
void main() {
  vec3 color = vPaint.rgb;
  float cover;
  if (vSign.x == 1.0) {
    vec2 q = (1.0 - abs(vCorner)) * vHalf;
    vec2 px = fwidth(vCorner * vHalf);
    vec2 thick = max(vec2(0.025), px * 1.6);
    float arm = min(vHalf.x, vHalf.y) * 0.5;
    cover = step(q.x, thick.x) * step(q.y, arm) + step(q.y, thick.y) * step(q.x, arm);
  } else if (vSign.x == 3.0) {
    vec2 p = vCorner * vHalf;
    float d = abs(p.y + abs(p.x) * 0.8 - vHalf.y * 0.4);
    cover = (1.0 - smoothstep(0.04, 0.06, d)) * step(abs(p.x), vHalf.x * 0.8);
  } else {
    float d = length(vCorner);
    float px = fwidth(d);
    cover = 1.0 - smoothstep(1.0 - px, 1.0, d);
    vec2 at = vec2(mod(vSign.y, COLUMNS), floor(vSign.y / COLUMNS)) + vec2(vCorner.x, -vCorner.y) * 0.46 + 0.5;
    vec4 tex = texture2D(uSigns, at / vec2(COLUMNS, ROWS));
    if (vSign.x == 2.0) color = mix(color, vec3(0.011, 0.007, 0.019), tex.a);
    else color = mix(tex.rgb, color, smoothstep(0.86 - px, 0.86, d));
  }
  paint(color, clamp(cover, 0.0, 1.0) * vPaint.w, 0.0, vAt);
}
`;

// Glyphs of VISUAL 11.4 on a grid of 24, one weight.
const GLYPH = {
  frost(g) {
    for (let i = 0; i < 6; i++) {
      g.save();
      g.translate(12, 12);
      g.rotate((i * Math.PI) / 3);
      stroke(g, [[0, 0], [0, -10]]);
      stroke(g, [[-3, -8.5], [0, -5.5], [3, -8.5]]);
      g.restore();
    }
  },
  fire(g) {
    g.beginPath();
    g.moveTo(12, 2);
    g.bezierCurveTo(20, 10, 20, 22, 12, 22);
    g.bezierCurveTo(4, 22, 4, 13, 9, 9);
    g.moveTo(12, 21);
    g.bezierCurveTo(8, 18, 12, 14, 12.5, 11);
    g.stroke();
  },
  storm(g) {
    stroke(g, [[14, 2], [8, 11], [14, 12], [8, 22]]);
    stroke(g, [[14, 12], [19, 17]]);
  },
  stone(g) {
    stroke(g, [[12, 2], [22, 9.5], [18, 21.5], [6, 21.5], [2, 9.5], [12, 2]]);
    stroke(g, [[3.5, 14], [20.5, 14]]);
  },
  void(g) {
    g.beginPath();
    g.arc(12, 12, 9.5, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(14, 13.5, 4, 0, 7);
    g.fill();
  },
  tide(g) {
    g.beginPath();
    g.moveTo(2, 13);
    g.bezierCurveTo(4, 2, 18, 0, 20, 9);
    g.bezierCurveTo(16, 5, 11, 9, 15, 13);
    g.stroke();
    stroke(g, [[2, 17], [22, 17]]);
    stroke(g, [[5, 21.5], [19, 21.5]]);
  },
  lifedeath(g) {
    g.beginPath();
    g.arc(12, 12, 9.5, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(12, 12, 9.5, -Math.PI / 2, Math.PI / 2);
    g.arc(12, 16.75, 4.75, Math.PI / 2, -Math.PI / 2, true);
    g.arc(12, 7.25, 4.75, Math.PI / 2, -Math.PI / 2);
    g.fill();
  },
  move: (g) => { stroke(g, [[7, 22], [7, 3], [19, 7], [7, 11]]); },
  hold: (g) => { stroke(g, [[7, 4], [7, 20]]); stroke(g, [[17, 4], [17, 20]]); },
};

function stroke(g, points) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}

export async function createIcons({ render, shared, assets, data, low }) {
  const size = low ? 64 : 96;
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * size;
  canvas.height = ROWS * size;
  const g = canvas.getContext('2d');
  const cells = new Map();
  const cell = (name, draw) => {
    const n = cells.size;
    cells.set(name, n);
    g.save();
    g.beginPath();
    g.rect((n % COLUMNS) * size, Math.floor(n / COLUMNS) * size, size, size);
    g.clip();
    g.translate((n % COLUMNS) * size, Math.floor(n / COLUMNS) * size);
    g.scale(size / 24, size / 24);
    draw();
    g.restore();
  };
  const icons = Object.values(data.spells).filter((s) => s.icon && !s.base);
  const pictures = await Promise.all(icons.map((s) => assets.texture(`art/icons/${s.icon}.webp`)));
  icons.forEach((s, i) => cell(s.id, () => g.drawImage(pictures[i].image, 0, 0, 24, 24)));
  for (const [name, draw] of Object.entries(GLYPH)) {
    const colour = data.elements[name]?.signal ?? '#E8DCC0';
    cell(name, () => {
      g.fillStyle = INK;
      g.fillRect(0, 0, 24, 24);
      g.translate(4.8, 4.8);
      g.scale(0.6, 0.6);
      g.strokeStyle = g.fillStyle = colour;
      g.lineWidth = 2.4;
      g.lineJoin = g.lineCap = 'round';
      draw(g);
    });
  }
  for (const n of [1, 2, 3]) {
    cell(`n${n}`, () => {
      g.fillStyle = '#ffffff';
      g.font = 'bold 19px Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(n), 12, 13);
    });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;

  const geometry = gridGeometry(1, 1);
  const pool = new Instances(geometry, CAPACITY, 3);
  const pixel = { value: 0.001 };
  const material = shared.material({
    vertex, fragment, uniforms: { uSigns: { value: texture }, uPixel: pixel },
    defines: { COLUMNS: COLUMNS.toFixed(1), ROWS: ROWS.toFixed(1) },
  });
  // Signs belong to the player's view of the fight and are not hidden by what stands before them.
  material.depthTest = false;
  const mesh = moduleMesh(render, geometry, material, 90);
  let used = 0;

  function put(kind, x, y, z, w, h, name, turn, hex, alpha) {
    if (used >= CAPACITY) return;
    const k = used * pool.stride;
    const c = rgb(hex);
    pool.data.set([x, y, z, KIND[kind], w, h, cells.get(name) ?? 0, turn, c[0], c[1], c[2], alpha], k);
    pool.touch(used++);
  }

  return {
    /** A disc of radius r with a spell's picture or a glyph, rimmed in `hex`. */
    disc: (x, y, z, r, name, hex, alpha = 1) => put('disc', x, y, z, r, r, name, 0, hex, alpha),
    /** Corner brackets around a body of half width w and height h that stands at (x, y, z). */
    bracket: (x, y, z, w, h, hex, alpha = 0.7) => put('bracket', x, y + h / 2, z, w, h / 2, '', 0, hex, alpha),
    /** A disc of 18 px on the screen with the numeral 1, 2 or 3. */
    number: (x, y, z, n, hex, alpha = 1) => put('number', x, y, z, 9, 9, `n${n}`, 0, hex, alpha),
    chevron: (x, y, z, yaw, size, hex, alpha = 0.7) => put('chevron', x, y, z, size, size, '', yaw, hex, alpha),

    update() {
      const height = render.renderer.domElement.clientHeight || 1080;
      pixel.value = (2 * Math.tan((render.camera.fov * Math.PI) / 360)) / height;
      pool.flush();
      show(mesh, used);
      used = 0;
    },
  };
}
