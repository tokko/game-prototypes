// Metres, Y up. Increasing Z runs deeper into the route.
// Each cross-section describes the centre, floor, half-width and ceiling height.
const sections = [
  [-5, -0.5, 0, 3.8, 5.2], [0, 0, 0, 3.7, 5.5],
  [5, 0.8, -0.25, 2.8, 3.6], [9, 1.65, -0.45, 1.2, 2.2],
  [11, 1.9, -0.45, 0.57, 1.31], [14, 2.5, -0.55, 0.54, 1.25],
  [16, 2.15, -0.5, 0.60, 1.37], [18, 1.1, -0.55, 1.75, 2.7],
  [22, -0.3, -0.55, 3.8, 6], [24, -0.5, -0.55, 4.7, 9.5],
  [29, -0.5, -11.8, 4.9, 19.5], [32, -0.4, -11.8, 2.5, 5],
  [34, 0.8, -11.85, 2, 3.6], [37, 1.5, -12, 8.3, 10.1],
  [40, 1, -12, 10.5, 13.5], [43, 0.7, -12, 6.7, 9.2],
  [45, 0.4, -12, 3, 7.3], [47, 0.4, -8, 3.1, 4.7],
  [50, 0, -8, 4.5, 5.3], [54, -0.7, -8.1, 5.4, 6.4],
  [56, -1.6, -9.1, 5.7, 6.1], [59, -1.45, -11.1, 3.9, 4.8],
  [61, -2.2, -13.1, 2.6, 4.08], [64, -1.7, -13.1, 2.1, 3.5],
  [66, -0.3, -12.7, 2.1, 3.8], [68, 0.8, -11.65, 3.1, 4.6],
  [70, 1.6, -9.8, 5.9, 9.5], [73, 1.9, -8.1, 10.2, 17.5],
  [79, 3, -8.05, 12.2, 21.3], [84, 1.7, -7.9, 7.6, 16.3],
  [88, 0, -7.8, 0.1, 1.8],
];

export const rope = { from: 24, to: 29 };
export const ladder = { from: 45, to: 47 };
export const pool = { entry: 55.8, exit: 72, surface: -7.72, gate: 59.15 };
export const squeeze = { from: 10.5, to: 16.7 };
export const end = 81;
export const start = 1;
const mirrorPool = { entry: 8.3, exit: 17.4, surface: -1.02, gate: 10.4 };
const claySqueeze = { from: 59.6, to: 66.7 };
export const passages = {
  mirror: {
    name: 'Mirror Cut', from: 5.3, to: 20.25, side: 'right', pool: mirrorPool,
    sections: [
      [5.3, .81, -.25, 1.1, 2.6], [7, -.85, -.39, 1.62, 2.7], [8.4, -2.95, -1.68, 1.58, 2.6],
      [10, -3.8, -2.55, 1.34, 2.65], [12, -3.31, -3.3, 1.08, 1.95], [15.1, -3.1, -3.4, 1.06, 1.87],
      [17.4, -2.7, -1.73, 1.36, 2.62], [18.7, -1.47, -.68, 1.3, 2.65], [20.25, .26, -.55, 1.15, 2.5],
    ],
  },
  bell: {
    name: 'Bell Pocket', from: 7.6, to: 14.8, side: 'left', deadEnd: true,
    sections: [
      [7.6, 1.39, -.36, 1.07, 2.2], [9.5, 3.8, -.23, 1.06, 2.06], [11.4, 5.03, -.06, 1.22, 2.78],
      [13.2, 5.15, .12, 1.43, 3.4], [14.5, 5.73, .13, .8, 2.42], [15, 5.81, .14, .03, .04],
    ],
  },
  clay: {
    name: 'Clay Traverse', from: 52.3, to: 75.1, side: 'left', squeeze: claySqueeze,
    sections: [
      [52.3, -.43, -8.06, 2.12, 3.3], [54.5, 3.6, -7.84, 1.86, 3.1], [57, 6.01, -7.33, 1.35, 2.45],
      [59.3, 6.7, -6.99, 1.16, 1.87], [61.1, 6.39, -7.01, .79, 1.34], [64.3, 6.1, -7.14, .71, 1.34],
      [66.1, 7.05, -7.14, .72, 1.36], [68.5, 7.79, -7.35, 1.42, 2.9], [70.6, 8.6, -7.73, 1.81, 3.65],
      [72.8, 6.3, -7.93, 1.75, 4], [75.1, 2.18, -8.08, 1.8, 4],
    ],
  },
};

const mix = (a, b, t) => a + (b - a) * t;
export function sectionAt(z, path = 'main') {
  const rows = passages[path]?.sections ?? sections;
  const index = rows.findIndex(row => row[0] >= z);
  const b = rows[index === -1 ? rows.length - 1 : index];
  const a = rows[Math.max(0, (index === -1 ? rows.length - 1 : index) - 1)];
  const t = a === b ? 0 : Math.min(1, (z - a[0]) / (b[0] - a[0]));
  const ease = t * t * (3 - 2 * t);
  const geared = path === 'main' && (a[0] === rope.from || a[0] === ladder.from);
  return {
    x: mix(a[1], b[1], ease),
    floor: mix(a[2], b[2], geared ? t : ease),
    width: mix(a[3], b[3], ease),
    height: mix(a[4], b[4], ease),
  };
}

export function blankRun() {
  return { path: 'main', z: start, offset: 0, crouched: false, attached: false, deployed: false,
    swimY: pool.surface + 0.28, air: 24, failed: false, finished: false };
}

function waterAt(run) {
  return run.path === 'main' ? pool : passages[run.path]?.pool;
}

function squeezeAt(run) {
  return run.path === 'main' ? squeeze : passages[run.path]?.squeeze;
}

export function junctionAt(run) {
  if (run.path !== 'main') return null;
  for (const [path, passage] of Object.entries(passages)) {
    if (Math.abs(run.z - passage.from) < .68) return { path, z: passage.from, side: passage.side };
    if (!passage.deadEnd && Math.abs(run.z - passage.to) < .68) return { path, z: passage.to, reverse: true };
  }
  return null;
}

export function modeAt(run) {
  if (run.path === 'main' && run.z >= rope.from && run.z < rope.to && run.attached) return 'rappel';
  if (run.path === 'main' && run.z >= ladder.from && run.z < ladder.to && run.deployed) return 'ladder';
  const water = waterAt(run);
  if (water && run.z >= water.entry && run.z < water.exit) return run.swimY < water.surface - 0.055 ? 'dive' : 'swim';
  return run.crouched ? 'squeeze' : 'walk';
}

export function actionAt(run) {
  if (run.failed) return 'Retry from the pool';
  if (run.finished) return 'Explore again';
  const junction = junctionAt(run);
  if (junction) return `Enter ${passages[junction.path].name}`;
  if (run.path === 'main' && Math.abs(run.z - rope.from) < 1.55 && !run.attached) return 'Clip to rope';
  if (run.path === 'main' && Math.abs(run.z - ladder.from) < 1.45 && !run.deployed) return 'Extend ladder';
  if (modeAt(run) === 'swim') return 'Dive';
  if (modeAt(run) === 'dive') return 'Swim up';
  if (modeAt(run) === 'rappel' || modeAt(run) === 'ladder') return '';
  const crawl = squeezeAt(run);
  if (run.crouched && crawl && run.z > crawl.from && run.z < crawl.to) return '';
  if (run.crouched) return 'Stand';
  return crawl && run.z >= crawl.from - 2.8 && run.z < crawl.to + .9 ? 'Crouch' : '';
}

export function step(run, input, dt) {
  const action = actionAt(run);
  if (input.action) {
    if (run.finished) return blankRun();
    if (run.failed) {
      const water = waterAt(run);
      return { ...run, z: water.entry - .8, offset: 0, swimY: water.surface + .28, air: 24, failed: false };
    }
    const junction = junctionAt(run);
    if (junction) {
      const path = junction.path;
      const z = junction.z + (junction.reverse ? -.04 : .04);
      return { ...run, path, z, offset: 0, swimY: (passages[path].pool ?? pool).surface + .28, crouched: false };
    }
    if (action === 'Clip to rope') run = { ...run, attached: true, crouched: false };
    if (action === 'Extend ladder') run = { ...run, deployed: true, crouched: false };
    if (action === 'Stand' || action === 'Crouch') run = { ...run, crouched: !run.crouched };
  }
  if (run.failed || run.finished) return run;
  const mode = modeAt(run);
  const gear = mode === 'rappel' || mode === 'ladder';
  const wet = mode === 'swim' || mode === 'dive';
  const water = waterAt(run);
  const crawl = squeezeAt(run);
  const passage = passages[run.path];
  const pace = { walk: 3.2, squeeze: 1.18, rappel: 1.26, ladder: 0.89, swim: 2.05, dive: 2.32 }[mode];
  const dz = gear ? input.forward : input.forward * Math.cos(input.yaw) + input.right * Math.sin(input.yaw);
  const dx = gear ? 0 : input.forward * Math.sin(input.yaw) - input.right * Math.cos(input.yaw);
  const slope = passage ? (sectionAt(run.z + .08, run.path).x - sectionAt(run.z - .08, run.path).x) / .16 : 0;
  const along = passage ? (dz + slope * dx) / (1 + slope * slope) : dz;
  let z = Math.max(start, Math.min(end, run.z + pace * along * dt));
  if (passage && (z <= passage.from || (z >= passage.to && !passage.deadEnd))) {
    const lip = z <= passage.from ? passage.from : passage.to;
    return { ...run, path: 'main', z: lip, offset: 0, crouched: false };
  }
  if (passage?.deadEnd) z = Math.min(z, passage.to - .8);
  if (crawl && !run.crouched && run.z < crawl.from && z >= crawl.from) z = crawl.from - .001;
  if (crawl && !run.crouched && run.z >= crawl.to && z < crawl.to) z = crawl.to;
  if (run.path === 'main' && !run.attached && z >= rope.from) z = rope.from - .001;
  if (run.path === 'main' && !run.deployed && z >= ladder.from) z = ladder.from - .001;
  if (mode === 'swim' && z > water.gate && run.z <= water.gate && !(input.action && action === 'Dive') && input.pitch > -.18) z = water.gate;
  const shape = sectionAt(z, run.path);
  const limit = Math.max(0.13, shape.width * 0.62 - 0.21);
  let offset = Math.max(-limit, Math.min(limit, run.offset + (dx - slope * along) * pace * dt));
  if (gear) offset *= Math.max(0, 1 - dt * 8);
  let swimY = run.swimY;
  let air = run.air;
  if (wet) {
    const rise = input.action ? (mode === 'dive' ? 0.75 : -0.8) : 0;
    const lift = Math.abs(input.pitch) >= .17 ? Math.sin(input.pitch) * input.forward * 2.5 * dt : 0;
    swimY += rise + lift;
    swimY = Math.min(water.surface + .28, shape.floor + shape.height - .34, Math.max(shape.floor + .65, swimY));
    if (z >= water.exit) swimY = water.surface + .28;
    air = swimY < water.surface - .055 ? Math.max(0, air - dt) : Math.min(24, air + dt * 8);
  } else {
    swimY = (water?.surface ?? pool.surface) + .28;
    air = 24;
  }
  return { ...run, z, offset, swimY, air, failed: air === 0, finished: z === end };
}
