// The four sigils and the seven elements as one small texture: red is the stroke, green its glow.
import * as THREE from 'three';

const COLUMNS = 4;
const ROWS = 3;
export const SIGIL = Object.freeze({ strike: 0, bind: 1, dwell: 2, echo: 3 });
export const CORE = Object.freeze({ frost: 4, fire: 5, storm: 6, stone: 7, void: 8, tide: 9, lifedeath: 10 });

const line = (g, points) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const arc = (g, x, y, r, from = 0, to = 7) => {
  g.beginPath();
  g.arc(x, y, r, from, to);
  g.stroke();
};

// On a grid of 24, drawn as the caster sees them.
const DRAW = [
  (g) => {
    g.beginPath();
    g.moveTo(4, 5);
    g.lineTo(20, 5);
    g.lineTo(12, 21);
    g.closePath();
    g.stroke();
    line(g, [[12, 8], [12, 15]]);
  },
  (g) => { arc(g, 8.5, 12, 5.2); arc(g, 15.5, 12, 5.2); },
  (g) => {
    line(g, [[3.5, 10], [20.5, 10]]);
    g.beginPath();
    g.arc(12, 16.5, 2, 0, 7);
    g.fill();
  },
  (g) => { for (const r of [4, 8, 12]) arc(g, 12, 19, r, Math.PI * 1.12, Math.PI * 1.88); },
  (g) => {
    for (let i = 0; i < 6; i++) {
      g.save();
      g.translate(12, 12);
      g.rotate((i * Math.PI) / 3);
      line(g, [[0, 0], [0, -10]]);
      line(g, [[-3, -8.5], [0, -5.5], [3, -8.5]]);
      g.restore();
    }
  },
  (g) => {
    g.beginPath();
    g.moveTo(12, 2);
    g.bezierCurveTo(20, 10, 20, 22, 12, 22);
    g.bezierCurveTo(4, 22, 4, 13, 9, 9);
    g.moveTo(12, 21);
    g.bezierCurveTo(8, 18, 12, 14, 12.5, 11);
    g.stroke();
  },
  (g) => { line(g, [[14, 2], [8, 11], [14, 12], [8, 22]]); line(g, [[14, 12], [19, 17]]); },
  (g) => { line(g, [[12, 2], [22, 9.5], [18, 21.5], [6, 21.5], [2, 9.5], [12, 2]]); line(g, [[3.5, 14], [20.5, 14]]); },
  (g) => {
    arc(g, 12, 12, 9.5);
    g.beginPath();
    g.arc(14, 13.5, 4, 0, 7);
    g.fill();
  },
  (g) => {
    g.beginPath();
    g.moveTo(2, 13);
    g.bezierCurveTo(4, 2, 18, 0, 20, 9);
    g.bezierCurveTo(16, 5, 11, 9, 15, 13);
    g.stroke();
    line(g, [[2, 17], [22, 17]]);
    line(g, [[5, 21.5], [19, 21.5]]);
  },
  (g) => {
    arc(g, 12, 12, 9.5);
    g.beginPath();
    g.arc(12, 12, 9.5, -Math.PI / 2, Math.PI / 2);
    g.arc(12, 16.75, 4.75, Math.PI / 2, -Math.PI / 2, true);
    g.arc(12, 7.25, 4.75, Math.PI / 2, -Math.PI / 2);
    g.fill();
  },
];

export function createGlyphs(low) {
  const size = low ? 96 : 160;
  const sheet = (blur) => {
    const canvas = document.createElement('canvas');
    canvas.width = COLUMNS * size;
    canvas.height = ROWS * size;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineJoin = g.lineCap = 'round';
    DRAW.forEach((draw, n) => {
      g.save();
      g.translate((n % COLUMNS) * size, Math.floor(n / COLUMNS) * size);
      g.beginPath();
      g.rect(0, 0, size, size);
      g.clip();
      g.scale(size / 24, size / 24);
      g.translate(3, 3);
      g.scale(0.75, 0.75);
      if (blur) g.filter = `blur(${size / 22}px)`;
      g.lineWidth = blur ? 4.5 : 2.1;
      draw(g);
      g.restore();
    });
    return g.getImageData(0, 0, canvas.width, canvas.height).data;
  };
  const sharp = sheet(false);
  const soft = sheet(true);
  const pixels = new Uint8Array(sharp.length);
  for (let i = 0; i < sharp.length; i += 4) {
    pixels[i] = sharp[i];
    pixels[i + 1] = soft[i];
    pixels[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(pixels, COLUMNS * size, ROWS * size);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { texture, columns: COLUMNS, rows: ROWS };
}
