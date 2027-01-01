// One sprite sheet for all particles and cards: the painted pictures of assets/art and a few plain
// shapes painted here. Cells are tinted, so everything but the flames is white to grey.
import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';

const COLUMNS = 5;
const ROWS = 4;
const NAMES = [
  'dab', 'spark', 'needle', 'shard', 'drop',
  'tongue', 'curl', 'split', 'plume', 'glow',
  'billow', 'puff', 'dust', 'wisp', 'flake',
  'feather', 'quill', 'reed', 'leaf', 'ring',
];
export const CELL = Object.freeze(Object.fromEntries(NAMES.map((name, i) => [name, i])));

// Where the painted pictures lie on their sheets, in halves of a 1024 sheet: x, y, w, h, turn.
const PAINTED = {
  tongue: ['flame', 152, 73, 172, 400, 0], curl: ['flame', 600, 87, 367, 390, 0],
  split: ['flame', 127, 658, 282, 354, 0], plume: ['flame', 599, 558, 319, 433, -0.54],
  billow: ['smoke', 63, 76, 356, 359, 0], puff: ['smoke', 595, 73, 373, 350, 0],
  dust: ['smoke', 47, 663, 421, 337, 0], wisp: ['smoke', 576, 726, 391, 123, 0],
  feather: ['feathers', 193, 15, 146, 474, -0.12], quill: ['feathers', 705, 15, 146, 474, -0.12],
  reed: ['feathers', 217, 525, 126, 474, -0.12], leaf: ['feathers', 646, 632, 211, 338, -0.2],
};

const grey = (v) => `rgb(${v},${v},${v})`;

function polygon(g, points, fill) {
  g.fillStyle = fill;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

// Plain shapes in a unit cell, x and y from -0.5 to 0.5, y down.
const DRAWN = {
  dab(g, rng) {
    g.lineCap = 'round';
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = grey(200 + rng.int(56));
      g.lineWidth = rng.range(0.04, 0.09);
      const y = rng.range(-0.36, 0.36);
      const w = Math.sqrt(0.145 - y * y) * rng.range(0.75, 1.02);
      g.beginPath();
      g.moveTo(-w, y + 0.06);
      g.quadraticCurveTo(0, y - 0.05, w, y);
      g.stroke();
    }
  },
  spark(g) {
    polygon(g, [[0, -0.48], [0.07, 0], [0, 0.48], [-0.07, 0]], grey(255));
  },
  needle(g) {
    polygon(g, [[0, -0.49], [0.085, 0.2], [0, 0.47], [-0.085, 0.2]], grey(150));
    polygon(g, [[0, -0.49], [0.02, 0.22], [0, 0.47], [-0.085, 0.2]], grey(255));
  },
  shard(g) {
    polygon(g, [[-0.05, -0.46], [0.3, -0.12], [0.18, 0.4], [-0.16, 0.3], [-0.32, -0.05]], grey(165));
    polygon(g, [[-0.05, -0.46], [0.04, 0.02], [-0.16, 0.3], [-0.32, -0.05]], grey(255));
    polygon(g, [[-0.05, -0.46], [0.3, -0.12], [0.04, 0.02]], grey(215));
  },
  drop(g) {
    g.fillStyle = grey(225);
    g.beginPath();
    g.moveTo(0, -0.48);
    g.bezierCurveTo(0.05, -0.1, 0.24, 0.02, 0.24, 0.22);
    g.bezierCurveTo(0.24, 0.5, -0.24, 0.5, -0.24, 0.22);
    g.bezierCurveTo(-0.24, 0.02, -0.05, -0.1, 0, -0.48);
    g.fill();
    g.fillStyle = grey(255);
    g.beginPath();
    g.ellipse(-0.08, 0.2, 0.06, 0.12, 0.3, 0, 7);
    g.fill();
  },
  glow(g) {
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, 0.49);
    for (let i = 0; i <= 8; i++) fade.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.2})`);
    g.fillStyle = fade;
    g.fillRect(-0.5, -0.5, 1, 1);
  },
  flake(g) {
    const corner = (i, r) => [Math.sin((i / 6) * Math.PI * 2) * r, Math.cos((i / 6) * Math.PI * 2) * r];
    polygon(g, [0, 1, 2, 3, 4, 5].map((i) => corner(i, 0.46)), grey(190));
    polygon(g, [corner(0, 0.46), corner(1, 0.46), corner(2, 0.46), [0, 0]], grey(255));
    polygon(g, [corner(3, 0.46), corner(4, 0.46), [0, 0]], grey(225));
  },
  ring(g) {
    g.strokeStyle = grey(255);
    g.lineWidth = 0.07;
    g.beginPath();
    g.arc(0, 0, 0.42, 0, 7);
    g.stroke();
  },
};

export async function createAtlas(assets, low) {
  const size = low ? 128 : 256;
  const sheets = {};
  await Promise.all(['flame', 'smoke', 'feathers'].map(async (name) => {
    sheets[name] = (await assets.texture(`art/vfx-${name}.webp`)).image;
  }));
  const page = () => {
    const canvas = document.createElement('canvas');
    canvas.width = COLUMNS * size;
    canvas.height = ROWS * size;
    return canvas.getContext('2d', { willReadFrequently: true });
  };
  const shapes = page();
  const rng = makeRng(7);
  NAMES.forEach((name, i) => {
    shapes.save();
    shapes.beginPath();
    shapes.rect((i % COLUMNS) * size, Math.floor(i / COLUMNS) * size, size, size);
    shapes.clip();
    shapes.translate(((i % COLUMNS) + 0.5) * size, (Math.floor(i / COLUMNS) + 0.5) * size);
    shapes.scale(size * 0.94, size * 0.94);
    const painted = PAINTED[name];
    if (painted) {
      const [sheet, x, y, w, h, turn] = painted;
      const image = sheets[sheet];
      const scale = image.width / 1024;
      const fit = 1 / (Math.abs(Math.cos(turn)) * Math.max(w, h) + Math.abs(Math.sin(turn)) * Math.min(w, h));
      shapes.rotate(turn);
      // A missing picture is one grey pixel: draw a dab instead.
      if (image.width < 64) DRAWN.dab(shapes, rng);
      else shapes.drawImage(image, x * scale, y * scale, w * scale, h * scale, (-w / 2) * fit, (-h / 2) * fit, w * fit, h * fit);
    } else {
      DRAWN[name](shapes, rng);
    }
    shapes.restore();
  });
  // Under transparent pixels lies the colour of the nearest paint, or edges filter to black.
  const under = page();
  under.filter = `blur(${size / 40}px)`;
  for (let i = 0; i < 6; i++) under.drawImage(shapes.canvas, 0, 0);
  under.filter = 'none';
  under.drawImage(shapes.canvas, 0, 0);
  const { width, height } = shapes.canvas;
  const colour = under.getImageData(0, 0, width, height).data;
  const alpha = shapes.getImageData(0, 0, width, height).data;
  const pixels = new Uint8Array(colour.length);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = colour[i];
    pixels[i + 1] = colour[i + 1];
    pixels[i + 2] = colour[i + 2];
    pixels[i + 3] = alpha[i + 3];
  }
  const texture = new THREE.DataTexture(pixels, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const ATLAS = { columns: COLUMNS, rows: ROWS };
