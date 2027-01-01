// Painted masks for residue on the ground, four to a cell in the channels of one texture. A mask is
// brightest where the figure begins, so that a rising threshold makes it grow outwards.
import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';

const NAMES = ['blot', 'tree', 'fern', 'cracks', 'splash', 'star', 'rays', 'petals'];
export const MASK = Object.freeze(Object.fromEntries(NAMES.map((name, i) => [name, i])));

const TURN = Math.PI * 2;
const level = (d) => Math.round(255 * Math.max(0.12, 1 - 0.85 * Math.min(1, d)));

function line(g, ax, ay, bx, by, width) {
  g.lineWidth = width;
  g.strokeStyle = `rgb(${level(Math.hypot(bx, by))},0,0)`;
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo(bx, by);
  g.stroke();
}

function grow(g, rng, x, y, angle, step, width, left, wander, fork) {
  for (let i = 0; i < left; i++) {
    const a = angle + (rng.next() - 0.5) * wander;
    const nx = x + Math.cos(a) * step;
    const ny = y + Math.sin(a) * step;
    if (Math.hypot(nx, ny) > 0.97) return;
    line(g, x, y, nx, ny, width);
    x = nx;
    y = ny;
    width *= 0.86;
    if (rng.next() < fork) {
      grow(g, rng, x, y, angle + (rng.next() < 0.5 ? -1 : 1) * rng.range(0.5, 0.95), step * 0.8, width * 0.7, left - i - 2, wander, fork * 0.8);
    }
  }
}

function spike(g, angle, from, to, width) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const shade = g.createLinearGradient(c * from, s * from, c * to, s * to);
  shade.addColorStop(0, `rgb(${level(from)},0,0)`);
  shade.addColorStop(1, `rgb(${level(to)},0,0)`);
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(c * from - s * width, s * from + c * width);
  g.lineTo(c * to, s * to);
  g.lineTo(c * from + s * width, s * from - c * width);
  g.fill();
}

// Each painter works in a disc of radius 1.
const PAINT = {
  blot(g, rng) {
    // Broad strokes laid across each other, so that the rim is torn and not combed.
    for (let i = 0; i < 260; i++) {
      const a = rng.next() * TURN;
      const reach = 0.72 + 0.12 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7);
      const d = Math.sqrt(rng.next()) * reach;
      const bend = a + 1.57 + rng.range(-0.9, 0.9);
      const long = rng.range(0.08, 0.2);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      line(g, x - Math.cos(bend) * long, y - Math.sin(bend) * long, x + Math.cos(bend) * long, y + Math.sin(bend) * long, rng.range(0.05, 0.12));
    }
  },
  tree(g, rng) {
    for (let i = 0; i < 6; i++) grow(g, rng, 0, 0, (i / 6) * TURN + rng.range(-0.3, 0.3), 0.085, 0.042, 13, 1.3, 0.4);
  },
  fern(g, rng) {
    for (let arm = 0; arm < 12; arm++) {
      const a = (arm / 12) * TURN + rng.range(-0.08, 0.08);
      const reach = arm % 2 ? rng.range(0.45, 0.62) : rng.range(0.85, 0.97);
      spike(g, a, 0, reach, 0.024);
      for (let d = 0.12; d < reach - 0.08; d += 0.055) {
        const barb = (reach - d) * rng.range(0.28, 0.42);
        for (const side of [-1, 1]) {
          const b = a + side * 1.05;
          const x = Math.cos(a) * d;
          const y = Math.sin(a) * d;
          line(g, x, y, x + Math.cos(b) * barb, y + Math.sin(b) * barb, 0.013);
          for (let e = 0.35; e < 1; e += 0.3) {
            const px = x + Math.cos(b) * barb * e;
            const py = y + Math.sin(b) * barb * e;
            line(g, px, py, px + Math.cos(a) * barb * 0.3, py + Math.sin(a) * barb * 0.3, 0.009);
          }
        }
      }
    }
  },
  cracks(g, rng) {
    for (let i = 0; i < 9; i++) grow(g, rng, 0, 0, (i / 9) * TURN + rng.range(-0.25, 0.25), 0.13, 0.05, 8, 0.9, 0.28);
    for (const d of [0.33, 0.62]) {
      for (let i = 0; i < 9; i++) {
        if (rng.next() < 0.35) continue;
        const a = (i / 9) * TURN + rng.range(-0.2, 0.2);
        const b = a + TURN / 9;
        const e = d * rng.range(0.85, 1.2);
        line(g, Math.cos(a) * d, Math.sin(a) * d, Math.cos(b) * e, Math.sin(b) * e, 0.02);
      }
    }
  },
  splash(g, rng) {
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TURN;
      const d = 0.6 + rng.range(-0.07, 0.07);
      line(g, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a + 0.2) * (d + rng.range(-0.05, 0.08)), Math.sin(a + 0.2) * (d + 0.02), rng.range(0.03, 0.075));
      if (i % 3) continue;
      const far = rng.range(0.74, 0.95);
      g.fillStyle = `rgb(${level(far)},0,0)`;
      g.beginPath();
      g.arc(Math.cos(a) * far, Math.sin(a) * far, rng.range(0.012, 0.035), 0, TURN);
      g.fill();
    }
  },
  star(g, rng) {
    for (let i = 0; i < 6; i++) spike(g, (i / 6) * TURN + 0.3, 0, rng.range(0.85, 0.97), 0.075);
    for (let i = 0; i < 6; i++) spike(g, ((i + 0.5) / 6) * TURN + 0.3, 0, rng.range(0.4, 0.55), 0.05);
    for (let i = 0; i < 22; i++) {
      const a = rng.next() * TURN;
      const d = rng.range(0.35, 0.8);
      spike(g, a, d, d + rng.range(0.06, 0.16), 0.014);
    }
  },
  rays(g, rng) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TURN + rng.range(-0.06, 0.06);
      spike(g, a, rng.range(0.12, 0.45), rng.range(0.6, 0.97), rng.range(0.012, 0.04));
    }
  },
  petals(g, rng) {
    for (let i = 0; i < 70; i++) {
      const d = Math.sqrt(rng.next()) * 0.9;
      const a = rng.next() * TURN;
      g.fillStyle = `rgb(${level(d)},0,0)`;
      g.beginPath();
      g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 0.06, 0.022, rng.next() * TURN, 0, TURN);
      g.fill();
    }
  },
};

export function createMasks(low) {
  const size = low ? 256 : 512;
  const pixels = new Uint8Array(size * 2 * size * 4);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const rng = makeRng(11);
  NAMES.forEach((name, n) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, size, size);
    g.setTransform(size * 0.49, 0, 0, size * 0.49, size / 2, size / 2);
    // Where strokes cross, the one nearer to the root stays.
    g.globalCompositeOperation = 'lighten';
    g.lineCap = 'round';
    PAINT[name](g, rng);
    const from = g.getImageData(0, 0, size, size).data;
    const column = n >> 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) pixels[(y * size * 2 + column * size + x) * 4 + (n & 3)] = from[(y * size + x) * 4];
    }
  });
  const texture = new THREE.DataTexture(pixels, size * 2, size);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
