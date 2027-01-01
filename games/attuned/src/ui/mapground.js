// The map's ground: the real heights, water and regions seen from above, then brushed over, with the
// woods, walls and paths on top (VISUAL.md 14). North is up.
import { WORLD } from '../core/constants.js';
import { clamp, hash2 } from '../core/math.js';

const CELLS = 240;            // height samples across the valley
const STROKES = 100;          // brush strokes across the sheet
const SNOW_FROM = 40;         // metres: the high ground whitens

// The two colours of each region, named from its palette; the second lies in patches.
const COAT = {
  lingmoor: ['grass', 'heather'], silverholt: ['bracken', 'leafGold'], vespermere: ['mud', 'stone'],
  harkridge: ['turf', 'scree'], sear: ['smoke', 'char'], pass: ['snow', 'snowShadow'], marrowhold: ['rock', 'snow'],
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const css = (c) => `rgb(${c.map((v) => Math.round(clamp(v, 0, 255))).join(' ')})`;

/** One sample per cell: its colour, its downhill direction and whether it is water. */
function survey(world, data) {
  const { regions } = data.world;
  const coats = Object.entries(COAT).map(([id, names]) => [id, names.map((name) => rgb(regions[id].palette[name]))]);
  const water = rgb(regions.vespermere.palette.water);
  const shallow = mix(water, rgb(regions.vespermere.palette.waterSky), 0.6);
  const shore = mix(shallow, rgb(regions.vespermere.palette.reed), 0.6);
  const shadow = rgb(data.palette.shading.shadow);
  const rock = rgb(data.palette.rock.light);
  const snow = rgb(regions.pass.palette.snow);
  const step = (WORLD.half * 2) / CELLS;
  const where = (i) => -WORLD.half + (i + 0.5) * step;
  const height = (i, j) => world.groundY(where(i), where(j));
  const blend = {};

  return (i, j) => {
    const x = where(i);
    const z = where(j);
    const depth = world.waterDepth(x, z);
    if (depth > 0) {
      const colour = depth < 0.15 ? shore : mix(shallow, water, clamp(depth / 2.5, 0, 1));
      return { colour, dx: 0, dz: 0, wet: true };
    }
    const dx = (height(i + 1, j) - height(i - 1, j)) / (step * 2);
    const dz = (height(i, j + 1) - height(i, j - 1)) / (step * 2);
    const patch = hash2(Math.floor(i / 5 + hash2(j, 3)), Math.floor(j / 5 + hash2(i, 5))) > 0.68 ? 1 : 0;
    world.regionBlend(x, z, blend);
    let colour = [0, 0, 0];
    // A patch is the second colour half way, so that it reads as cover and not as paint spilt.
    for (const [id, [base, second]] of coats) {
      const tone = patch ? mix(base, second, 0.6) : base;
      colour = colour.map((v, k) => v + tone[k] * blend[id]);
    }
    colour = mix(colour, rock, clamp((Math.hypot(dx, dz) - 0.6) * 1.2, 0, 0.7));
    colour = mix(colour, snow, clamp((height(i, j) - SNOW_FROM) / 20, 0, 0.85));
    // Lit from the north-west: what rises to the south-east faces the light.
    const light = clamp((dx + dz) * 0.6, -0.45, 0.45);
    colour = light < 0 ? mix(colour, shadow, -light) : colour.map((v) => v * (1 + light));
    return { colour, dx, dz, wet: false };
  };
}

function brush(g, size, cells) {
  const spacing = size / STROKES;
  g.lineCap = 'round';
  g.lineWidth = spacing * 0.7;
  g.globalAlpha = 0.75;
  for (let j = 0; j < STROKES; j++) {
    for (let i = 0; i < STROKES; i++) {
      const x = (i + hash2(i, j)) * spacing;
      const y = (j + hash2(j, i + 7)) * spacing;
      const cell = cells[Math.min(CELLS - 1, Math.floor((y / size) * CELLS)) * CELLS
        + Math.min(CELLS - 1, Math.floor((x / size) * CELLS))];
      // Along the contour where the ground slopes, level on water, else the painter's own slant.
      const steep = Math.hypot(cell.dx, cell.dz) > 0.08;
      const angle = cell.wet ? 0 : steep ? Math.atan2(cell.dx, -cell.dz) : -0.4 + hash2(i + 3, j) * 0.3;
      const reach = spacing * (cell.wet ? 1.1 : 0.8);
      g.strokeStyle = css(cell.colour.map((v) => v * (0.86 + hash2(i + 11, j + 13) * 0.28)));
      g.beginPath();
      g.moveTo(x - Math.cos(angle) * reach, y - Math.sin(angle) * reach);
      g.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
}

/** Trees and walls, from the solids of the layouts. */
function solids(g, k, at, layouts, data) {
  const { leafGold, leafRust } = data.world.regions.silverholt.palette;
  const { stone, stoneShadow } = data.world.regions.vespermere.palette;
  layouts.flatMap((layout) => layout.colliders).forEach((c, n) => {
    if (c.type === 'box') {
      g.save();
      g.translate(at(c.x), at(c.z));
      g.rotate(c.yaw ?? 0);
      g.fillStyle = stone;
      g.strokeStyle = stoneShadow;
      g.lineWidth = 1;
      g.fillRect(-c.hx * k - 1, -c.hz * k - 1, c.hx * k * 2 + 2, c.hz * k * 2 + 2);
      g.strokeRect(-c.hx * k - 1, -c.hz * k - 1, c.hx * k * 2 + 2, c.hz * k * 2 + 2);
      g.restore();
    } else {
      // Crowns overlap into a wood: soft dabs, not one mark a trunk.
      const tree = c.h > 6;
      const r = tree ? 3 + hash2(n, 2) * 2 : Math.max(1.2, c.r * k);
      g.globalAlpha = tree ? 0.5 : 1;
      g.fillStyle = tree ? (hash2(n, 1) > 0.3 ? leafGold : leafRust) : stone;
      g.beginPath();
      g.ellipse(at(c.x), at(c.z), r, tree ? r * 1.3 : r, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
  });
}

function paths(g, at, data) {
  g.strokeStyle = data.palette.hud.parchment;
  g.globalAlpha = 0.75;
  g.lineWidth = 2;
  g.setLineDash([7, 7]);
  for (const line of data.world.paths) {
    g.beginPath();
    for (let i = 0; i < line.length; i += 2) g.lineTo(at(line[i]), at(line[i + 1]));
    g.stroke();
  }
  g.setLineDash([]);
  g.globalAlpha = 1;
}

/** A canvas of `size` px showing the whole valley. */
export function paintGround(world, layouts, data, size) {
  const sample = survey(world, data);
  const cells = [];
  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) cells.push(sample(i, j));
  }
  const flat = document.createElement('canvas');
  flat.width = flat.height = CELLS;
  const pixels = flat.getContext('2d').createImageData(CELLS, CELLS);
  cells.forEach((cell, i) => pixels.data.set([...cell.colour, 255], i * 4));
  flat.getContext('2d').putImageData(pixels, 0, 0);

  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = size;
  const g = sheet.getContext('2d');
  g.drawImage(flat, 0, 0, size, size);
  brush(g, size, cells);
  const k = size / (WORLD.half * 2);
  const at = (v) => (v + WORLD.half) * k;
  solids(g, k, at, layouts, data);
  paths(g, at, data);
  return sheet;
}
