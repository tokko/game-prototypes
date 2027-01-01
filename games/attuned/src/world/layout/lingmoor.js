// Lingmoor: the Wether Gate with the first camp, boulders on the crests, three thorn trees.
import { dist2, smoothstep } from '../../core/math.js';
import { makeRng } from '../../core/rng.js';
import { yawFromBearing } from '../../core/constants.js';
import { world as DATA } from '../../data/world.js';
import { moorSwell, noise, pathPoints } from '../height.js';
import { place, solidsOf } from './pieces.js';

// The gate stands two metres beside the bend of the path, so that seen from the start the abbey's
// tower rises beside its west pier and not behind it. The path still runs through the opening.
const yaw = yawFromBearing(40);
const sin = Math.sin(yaw);
const cos = Math.cos(yaw);

/** `half` opening, `pier` width, `depth` of the walls. The passage runs along `yaw`. */
export const GATE = Object.freeze({ x: -78.6, z: 101.4, yaw, half: 2.9, pier: 1.6, depth: 1.8, height: 9 });

/** World position from metres to the right of the passage and ahead through it. */
export function fromGate(right, ahead) {
  return { x: GATE.x - cos * right + sin * ahead, z: GATE.z + sin * right + cos * ahead };
}

// Courses beside the piers: [from, to, height] in metres to the right (negative: left).
export const GATE_WALLS = Object.freeze([
  [4.5, 7, 5.6], [7, 9.4, 3.8], [9.4, 12, 2.3], [12, 14.5, 1.1],
  [-6.6, -4.5, 1.7], [-8.6, -6.6, 1.0],
]);

function gateSolids() {
  const wall = (from, to, h, depth) => ({ type: 'box', ...fromGate((from + to) / 2, 0), hx: (to - from) / 2, hz: depth / 2, yaw, h });
  const edge = GATE.half + GATE.pier;
  return [
    wall(GATE.half, edge, GATE.height, GATE.depth),
    wall(-edge, -GATE.half, GATE.height, GATE.depth),
    ...GATE_WALLS.map(([from, to, h]) => wall(from, to, h, 1.2)),
  ];
}

const CAMP = { x: -80, z: 114 };
const camp = [
  place('tent', -97, 104.5, 0.9), place('tent', -65.4, 112.5, -1.9), place('tent', -91, 123.5, 2.4, 0.85),
  place('brazier', -74.2, 107.2, 0.4, 1.15), place('brazier', -86.4, 104.6, 0, 1.15),
  place('crate', -69.6, 108.2, 0.3), place('crate', -68.9, 109.1, 1.1, 0.9), place('crate', -93.4, 101.9, 0.7),
  place('barrel', -70.6, 109.4), place('barrel', -92.6, 103.2),
  place('rubble_a', ...Object.values(fromGate(-6.4, -2.4)), yaw + 0.4, 0.55), place('rubble_c', ...Object.values(fromGate(9, -2.6)), yaw - 0.3, 0.9),
];

const thorns = [
  place('dead_tree', -128.4, 129.2, 0.7, 1.05), place('dead_tree', -166, 118, 2.2, 1.15), place('dead_tree', -58, 152, 4.1, 1.0),
];

// Boulders placed by hand: beside the first path, dark at the edge of the Roam frame.
const markers = [
  place('rock_b', -132.4, 139.4, 0.9, 1.05, 0.05), place('rock_c', -134.6, 137.6, 2.1, 0.9, 0.15),
  place('rock_a', -113.5, 146.5, 1.2, 0.95, 0.25), place('rock_c', -111.6, 148.1, 0.4, 0.7, 0.1),
  place('rock_c', -171.5, 196.5, 0.2, 1.1, 0.1), place('rock_a', -190, 181, 2.6, 1.1, 0.2),
];

const waystone = place('waystone', -183, 187.6, 2.356);

function boulders() {
  const rng = makeRng(230);
  const { bounds } = DATA.regions.lingmoor;
  const trail = DATA.paths.flatMap((p) => pathPoints(p, 4));
  const out = [];
  for (let tries = 0; out.length < 46 && tries < 6000; tries++) {
    const x = rng.range(bounds.minX, bounds.maxX);
    const z = rng.range(bounds.minZ + 14, bounds.maxZ);
    const turn = rng.range(0, Math.PI * 2);
    const size = rng.range(0.7, 1.5);
    const kind = rng.pick(['rock_a', 'rock_b', 'rock_b', 'rock_c']);
    if (moorSwell(x, z) < 0.25 || noise(x / 30, z / 30, 33) < 0.42) continue;
    if (dist2(x, z, CAMP.x, CAMP.z) < 34 * 34 || dist2(x, z, DATA.start.x, DATA.start.z) < 14 * 14) continue;
    if (trail.some((p) => dist2(x, z, p.x, p.z) < 36)) continue;
    if ([...out, ...markers, ...thorns].some((o) => dist2(x, z, o.x, o.z) < 25)) continue;
    out.push(place(kind, x, z, turn, size, 0.18 * size));
    // Every third one has a small companion.
    if (out.length % 3 === 0) out.push(place('rock_c', x + Math.sin(turn) * 2.3, z + Math.cos(turn) * 2.3, turn * 2, size * 0.55, 0.1));
  }
  return out;
}

export const PROPS = Object.freeze([...camp, ...thorns, ...markers, ...boulders(), waystone]);

export const LAYOUT = Object.freeze({
  id: 'lingmoor',
  flatten: [{ x: CAMP.x, z: CAMP.z, r: 8 }, { x: GATE.x, z: GATE.z, r: 8 }, { x: DATA.start.x, z: DATA.start.z, r: 4 }],
  colliders: [...gateSolids(), ...solidsOf(PROPS)],
  landmarks: { wether_gate: { x: GATE.x, z: GATE.z, yaw } },
  /** 0 where nothing grows, 1 on open moor. */
  scatterMask(x, z) {
    const camped = smoothstep(7, 17, Math.sqrt(dist2(x, z, CAMP.x, CAMP.z)));
    const walled = smoothstep(4, 9, Math.sqrt(dist2(x, z, GATE.x, GATE.z)));
    return Math.min(0.15 + 0.85 * camped, walled);
  },
});
