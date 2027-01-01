// Lingmoor up close: the Wether Gate in single stones, the camp below it, boulders and thorn trees.
import * as THREE from 'three';
import { fromGate, GATE, GATE_WALLS, PROPS } from '../layout/lingmoor.js';
import { createBuilder, propsKit } from './kit.js';

const STONES = ['#F0D6E0', '#D2BCCE', '#E8CDCF', '#BEAAC0', '#FFE2DC', '#D8C2D4'];
const COURSE = 0.62;

/** Courses of blocks from `from` to `to` metres right of the passage, up to `top(x)`. */
function courses(b, { from, to, top, depth, base }) {
  const { rng } = b;
  const span = to - from;
  const rows = Math.ceil(Math.max(top(from), top((from + to) / 2), top(to)) / COURSE) + 1;
  for (let row = -1; row < rows; row++) {
    const y = row * COURSE;
    const n = Math.max(1, Math.round(span / 0.95 + (row % 2) * 0.5));
    let x = from;
    for (let i = 0; i < n; i++) {
      const w = i === n - 1 ? to - x : Math.min(to - x, (span / n) * (0.8 + 0.4 * rng.next()));
      if (w <= 0.05) break;
      const middle = x + w / 2;
      x += w;
      if (y > top(middle)) continue;
      const loose = y + COURSE > top(middle);
      const spot = fromGate(middle, rng.range(-0.05, 0.05));
      b.block(w - 0.05, COURSE - 0.035, depth + rng.range(-0.1, 0.08), {
        ...spot, y: base + y, yaw: GATE.yaw + rng.range(-0.02, 0.02) * (loose ? 5 : 1), roll: loose ? rng.range(-0.05, 0.05) : 0,
      }, {
        surface: y < 0.7 && rng.next() < 0.6 ? 'stoneMoss' : rng.pick(['stone', 'stone', 'stoneWorn']),
        tint: rng.pick(STONES),
        rough: loose ? 0.1 : 0.045,
      });
    }
  }
}

function gate(b, world) {
  const base = Math.min(world.groundY(GATE.x, GATE.z), ...GATE_WALLS.map(([from, to]) => {
    const p = fromGate((from + to) / 2, 0);
    return world.groundY(p.x, p.z);
  })) + 0.05;
  const { half, pier, depth, height } = GATE;
  const { rng } = b;
  const spring = 3.9;                      // where the arch begins
  const edge = half + pier;
  const crest = (x) => 7.6 + 1.4 * Math.max(0, Math.sin(x * 1.7 + 0.9)) - (Math.abs(x) > half + 0.8 ? 0.5 : 0);
  courses(b, { from: half, to: edge, top: () => height - 0.3, depth, base });
  courses(b, { from: -edge, to: -half, top: () => height - 1.1, depth, base });
  // The arch: wedges round a slightly pointed curve.
  const n = 15;
  const rise = 3.15;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * ((i + 0.5) / n);
    const x = Math.cos(a) * half;
    const y = spring + Math.sin(a) * rise;
    const angle = Math.atan2(Math.sin(a) * rise, Math.cos(a) * half) - Math.PI / 2;
    const spot = fromGate(x, 0);
    b.block(0.72, 0.74, depth + 0.16 + rng.range(-0.05, 0.05), { ...spot, y: base + y, yaw: GATE.yaw, roll: -angle }, {
      surface: 'stoneWorn', tint: rng.pick(STONES), rough: 0.035, wedge: 0.09,
    });
  }
  // Wall above the arch, broken at the top.
  for (let y = spring; y < height; y += COURSE) {
    for (let x = -half + 0.45; x < half; x += 0.9) {
      const inside = (x / (half + 0.7)) ** 2 + (Math.max(0, y - spring) / (rise + 0.62)) ** 2 < 1;
      if (inside || y > crest(x)) continue;
      b.block(0.87, COURSE - 0.03, depth - 0.1 + rng.range(-0.08, 0.08), { ...fromGate(x + rng.range(-0.04, 0.04), 0), y: base + y, yaw: GATE.yaw }, {
        tint: rng.pick(STONES), rough: 0.05, surface: rng.pick(['stone', 'stoneWorn']),
      });
    }
  }
  // Two merlons that still stand.
  for (const [x, h] of [[half + 0.45, 1.0], [half + 1.35, 0.7], [-half - 0.5, 0.75], [0.9, 0.6]]) {
    const top = Math.abs(x) > half ? (x > 0 ? height - 0.1 : height - 0.9) : crest(x) + 0.35;
    b.block(0.8, h, depth * 0.8, { ...fromGate(x, 0), y: base + top, yaw: GATE.yaw + 0.05 }, { tint: rng.pick(STONES), rough: 0.09 });
  }
  for (const [from, to, h] of GATE_WALLS) {
    const p = fromGate((from + to) / 2, 0);
    const step = (h > 3 ? 1.1 : 0.55);
    courses(b, { from, to, depth: 1.2, base: world.groundY(p.x, p.z) - 0.1, top: (x) => h - 0.35 - step * ((Math.sin(x * 5.1) + 1) / 2) });
  }
  // What has fallen lies at its foot.
  for (let i = 0; i < 46; i++) {
    const side = rng.next() < 0.6 ? 1 : -1;
    const spot = fromGate(side * rng.range(3, 14), rng.range(-1, 1) * rng.range(1.2, 4.2));
    const s = rng.range(0.25, 0.7);
    b.block(s * 1.4, s * 0.8, s, { ...spot, y: world.groundY(spot.x, spot.z) - 0.12, yaw: rng.range(0, 6), roll: rng.range(-0.3, 0.3), tilt: rng.range(-0.3, 0.3) }, {
      tint: rng.pick(STONES), rough: 0.08, surface: rng.next() < 0.4 ? 'stoneMoss' : 'stone',
    });
  }
  return base;
}

export async function buildRegion({ render, assets, world }) {
  const kit = await propsKit({ render, assets });
  const group = new THREE.Group();
  group.name = 'lingmoor';
  const low = assets.tier === 'low';
  const stones = createBuilder(kit.nodes);
  const cloth = createBuilder(kit.nodes);
  const moor = createBuilder(kit.nodes);
  const lamps = createBuilder(kit.nodes);

  const base = gate(stones, world);
  // A pole and a banner before each pier.
  for (const [right, lift] of [[GATE.half + 0.85, 1.7], [-GATE.half - 0.8, 1.1]]) {
    const spot = fromGate(right, -GATE.depth / 2 - 0.5);
    stones.block(2.7, 0.12, 0.12, { ...spot, y: base + lift + 5.95, yaw: GATE.yaw }, { surface: 'wood', rough: 0.01 });
    cloth.piece('banner', { ...spot, y: base + lift, yaw: GATE.yaw + Math.PI, scale: [0.62, 0.98, 1] });
  }

  const tones = ['#FFF0EA', '#E8D8DA', '#FAE6DC', '#DACAD0'];
  PROPS.forEach(({ piece, x, z, yaw, scale, sink }, i) => {
    const y = world.groundY(x, z) - sink - (piece === 'tent' ? 0.05 : 0);
    const rock = piece.startsWith('rock');
    const name = (low && (rock || piece === 'dead_tree')) ? `${piece}_lod1` : piece;
    const into = rock || piece === 'dead_tree' ? moor : piece === 'tent' ? cloth : stones;
    into.piece(name, { x, y, z, yaw, scale }, rock ? tones[i % tones.length] : piece === 'dead_tree' ? '#FFC8A8' : '#ffffff', rock);
    if (piece === 'waystone') lamps.piece('waystone_glow', { x, y, z, yaw, scale });
  });

  const lampMaterial = render.makePaint({ map: kit.atlas, vertexColor: true, glow: { hex: '#1A1712' } });
  const lamp = lamps.mesh(lampMaterial, 'lingmoor-waystone');
  group.add(stones.mesh(kit.stone, 'lingmoor-stones'), cloth.mesh(kit.cloth, 'lingmoor-cloth'), moor.mesh(kit.stone, 'lingmoor-moor'), lamp);
  const { uGlow } = lampMaterial.userData.paint;
  const lit = new THREE.Color('#F2C76A').multiplyScalar(1.6);
  const unlit = new THREE.Color('#1A1712');
  return {
    group,
    update(s, dt) {
      const on = s.waystones.find((w) => w.id === 'way_lingmoor')?.lit;
      uGlow.value.lerp(on ? lit : unlit, 1 - Math.exp(-2.5 * dt));
    },
  };
}
