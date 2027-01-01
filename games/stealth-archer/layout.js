const mills = [
  { id: 'west-mill', x: -14.35, z: -4.8, w: 6.45, d: 12.5, eaveY: 3.8, rise: 2.9 },
  { id: 'east-mill', x: 15.15, z: -3, w: 9.3, d: 14, eaveY: 4.7, rise: 3.15 },
];

const millRoofs = mills.flatMap(({ id, x, z, w, d, eaveY, rise }) => {
  const y = eaveY + 0.19;
  const ridge = y + rise;
  const shape = { z, w: w / 2, d: d + 0.5, y };
  return [
    { ...shape, id: `${id}-roof-west`, x: x - w / 4, xn: y, xp: ridge },
    { ...shape, id: `${id}-roof-east`, x: x + w / 4, xn: ridge, xp: y },
  ];
});

const millBlocks = mills.flatMap(({ id, x, z, w, d, eaveY, rise }) => {
  const chimneyX = x + w * 0.24;
  const chimneyZ = z - d * 0.25;
  const chimneyBase = eaveY + rise * (0.52 - 0.57 / w) + 0.12;
  const chimneyTop = eaveY + rise * 0.78 + 1.375;
  const ventZ = z + d * 0.15;
  const ridge = eaveY + rise;
  return [
    { id: `${id}-shell`, x, y: (eaveY - 1.85) / 2, z, w, h: eaveY + 1.85, d, kind: 'wall' },
    { id: `${id}-vent`, x, y: ridge + 0.43, z: ventZ, w: 1.08, h: 0.86, d: 1.28, kind: 'post' },
    { id: `${id}-chimney`, x: chimneyX, y: (chimneyBase + chimneyTop) / 2, z: chimneyZ, w: 0.57, h: chimneyTop - chimneyBase, d: 0.62, kind: 'wall' },
    { id: `${id}-chimney-cap`, x: chimneyX, y: eaveY + rise * 0.78 + 1.35, z: chimneyZ, w: 0.76, h: 0.17, d: 0.81, kind: 'wall' },
  ];
});

const perchRoofs = [
  { id: 'loft-west-roof', x: -3.55, z: 14.0175, w: 3.55, d: 5.035, y: 8.54 },
  { id: 'loft-east-roof', x: 3.44, z: 14.0275, w: 3.86, d: 5.055, y: 8.54 },
  { id: 'west-roof-low', x: -6.93, z: 3.65, w: 2.1, d: 1.7, y: 4.12, yn: 4.12, ys: 5.05 },
  { id: 'west-roof-landing', x: -6.93, z: 5.85, w: 2.1, d: 2.7, y: 5.05 },
  { id: 'west-roof-upper', x: -6.93, z: 9.9, w: 2.1, d: 5.4, y: 5.05, yn: 5.05, ys: 7.55 },
  { id: 'east-bank-roof', x: 8.44, z: -2.75, w: 2.90, d: 9.5, y: 3.88 },
  { id: 'south-east-roof', x: 7.44, z: 6.14, w: 2.90, d: 6.38, y: 4.06 },
  ...millRoofs,
].map(roof => ({ ...roof, kind: 'roof', blinkPerch: true, thickness: 0.20 }));

// Coordinates are metres, with the mill loft south of the canal crossing.
export const layout = {
  spawn: { x: 0, y: 5, z: 14, yaw: -0.10135, pitch: -0.22783 },
  bell: { x: 8.15, y: 0, z: -16 },
  exit: { x: -0.1, y: 0, z: -22.4 },
  wheel: { x: 2.1, y: 2.4, z: 0.5, radius: 4.6 },
  mills,
  floors: [
    { id: 'loft', x: -0.075, z: 13.5, w: 11.15, d: 7, y: 5, kind: 'loft' },
    { id: 'stair-head', x: -6.68, z: 13.15, w: 2.5, d: 2.5, y: 5, kind: 'loft' },
    { id: 'west-stair-upper', x: -6.68, z: 9.55, w: 2.5, d: 4.7, y: 2.5, yn: 2.5, ys: 5, kind: 'stair' },
    { id: 'west-landing', x: -6.4, z: 5.85, w: 3.06, d: 2.7, y: 2.5, kind: 'landing' },
    { id: 'west-stair-lower', x: -6.68, z: 2.35, w: 2.5, d: 4.3, y: 0, yn: 0, ys: 2.5, kind: 'stair' },
    { id: 'south-court', x: 1.3, z: 6.15, w: 16.8, d: 7.9, y: 0, kind: 'stone' },
    { id: 'west-bank', x: -7.6, z: -3.2, w: 6.8, d: 13.6, y: 0, kind: 'stone' },
    { id: 'east-bank', x: 8.38, z: -2.95, w: 3.4, d: 14.1, y: 0, kind: 'stone' },
    { id: 'north-court', x: -0.34, z: -6.1, w: 20.84, d: 10, y: 0, kind: 'stone' },
    { id: 'courier-bridge', x: 0, z: -13.27, w: 3.6, d: 4.5, y: 0, kind: 'bridge' },
    { id: 'east-crossing', x: 8.15, z: -13.27, w: 1.9, d: 4.5, y: 0, kind: 'bridge' },
    { id: 'north-bank', x: 0.28, z: -17.46, w: 19.6, d: 4.12, y: 0, kind: 'stone' },
    { id: 'spillway', x: 0, z: -21.2, w: 4.9, d: 4.4, y: 0, kind: 'stone' },
    ...perchRoofs,
  ],
  blocks: [
    { id: 'loft-back', x: 0, y: 6.65, z: 16.8, w: 11, h: 3.3, d: 0.4, kind: 'wall' },
    { id: 'loft-east-wall', x: 5.3, y: 6.65, z: 14.2, w: 0.4, h: 3.3, d: 5.2, kind: 'wall' },
    { id: 'loft-west-post', x: -5.25, y: 6.65, z: 10.36, w: 0.27, h: 3.3, d: 0.27, kind: 'post' },
    { id: 'loft-east-post', x: 5.25, y: 6.65, z: 10.36, w: 0.27, h: 3.3, d: 0.27, kind: 'post' },
    { id: 'loft-west-cover', x: -3.3, y: 5.68, z: 13.0, w: 1.65, h: 1.36, d: 0.98, kind: 'crate' },
    { id: 'loft-east-cover', x: 3.18, y: 5.68, z: 12.35, w: 1.5, h: 1.36, d: 1, kind: 'crate' },
    { id: 'loft-lip', x: -0.08, y: 5.095, z: 10.1, w: 11.12, h: 0.19, d: 0.18, kind: 'parapet' },
    { id: 'landing-cover', x: -7.56, y: 3.23, z: 5.72, w: 0.7, h: 1.46, d: 0.82, kind: 'crate' },
    { id: 'bay-north-screen', x: -2.72, y: 0.96, z: -10.6, w: 2.48, h: 1.92, d: 0.2, kind: 'screen' },
    { id: 'bay-east-screen', x: -1.32, y: 0.96, z: -9.93, w: 0.22, h: 1.92, d: 1.55, kind: 'screen' },
    { id: 'bay-west-screen', x: -4.23, y: 0.96, z: -8.8, w: 0.22, h: 1.92, d: 3.36, kind: 'screen' },
    { id: 'court-crates', x: -4.5, y: 0.62, z: -4, w: 1.72, h: 1.24, d: 1.13, kind: 'crate' },
    { id: 'south-east-stone', x: 5.6, y: 1.25, z: 5.2, w: 0.62, h: 2.5, d: 3.5, kind: 'wall' },
    { id: 'east-shadow-wall', x: 6.93, y: 1.48, z: -5.2, w: 0.5, h: 2.96, d: 6.5, kind: 'wall' },
    { id: 'east-bell-wall', x: 5.8, y: 1.46, z: -16.57, w: 0.55, h: 2.92, d: 2.5, kind: 'wall' },
    { id: 'bell-west-post', x: 7.03, y: 1.62, z: -16, w: 0.21, h: 3.24, d: 0.23, kind: 'post' },
    { id: 'bell-east-post', x: 9.27, y: 1.62, z: -16, w: 0.21, h: 3.24, d: 0.23, kind: 'post' },
    { id: 'bell-west-foot', x: 7.03, y: 0.14, z: -16, w: 0.36, h: 0.28, d: 0.37, kind: 'iron-foot' },
    { id: 'bell-east-foot', x: 9.27, y: 0.14, z: -16, w: 0.36, h: 0.28, d: 0.37, kind: 'iron-foot' },
    { id: 'east-bank-crates', x: 9.64, y: 0.67, z: -9.49, w: 0.8, h: 1.34, d: 1.03, kind: 'crate' },
    { id: 'bridge-west-rail', x: -1.72, y: 0.32, z: -13.27, w: 0.15, h: 0.64, d: 4.34, kind: 'parapet' },
    { id: 'bridge-east-rail', x: 1.72, y: 0.32, z: -13.27, w: 0.15, h: 0.64, d: 4.34, kind: 'parapet' },
    { id: 'spillway-west-wall', x: -2.36, y: 1.17, z: -21.55, w: 0.3, h: 2.34, d: 3.7, kind: 'wall' },
    { id: 'spillway-east-wall', x: 2.36, y: 1.17, z: -21.55, w: 0.3, h: 2.34, d: 3.7, kind: 'wall' },
    ...millBlocks,
  ],
  shade: [
    { x: -3.55, z: 14.0175, w: 3.55, d: 5.035 },
    { x: 3.44, z: 14.0275, w: 3.86, d: 5.055 },
    { x: -6.93, z: 7.7, w: 2.1, d: 9.8 },
    { x: 7.44, z: 6.14, w: 2.87, d: 6.38 },
    { x: 8.44, z: -2.75, w: 2.90, d: 9.5 },
    { x: -2.66, z: -9.91, w: 2.6, d: 1.42 },
    { x: 8.2, z: -15.75, w: 3.4, d: 5.0 },
    { x: -0.1, z: -22, w: 4.3, d: 2.04 },
  ],
  guards: [
    {
      id: 'courier', role: 'courier', x: -2.4, y: 0, z: -9.6, yaw: 0,
      patrol: [
        { x: -2.4, y: 0, z: -9.6, wait: 4 },
        { x: -2.36, y: 0, z: -8.67, wait: 0 },
        { x: 0, y: 0, z: -10.13, wait: 0 },
        { x: 0, y: 0, z: -13.95, wait: 3 },
        { x: 0.78, y: 0, z: -17.24, wait: 4 },
        { x: 0, y: 0, z: -10.13, wait: 0 },
        { x: -2.36, y: 0, z: -8.67, wait: 0 },
      ],
    },
    {
      id: 'sentry', role: 'sentry', x: -8.95, y: 0, z: -3.65, yaw: Math.PI,
      patrol: [
        { x: -8.95, y: 0, z: -3.65, wait: 2 },
        { x: -8.55, y: 0, z: -7.3, wait: 3 },
        { x: -6.1, y: 0, z: -10.03, wait: 4 },
        { x: -8.77, y: 0, z: -7.25, wait: 0 },
      ],
    },
    {
      id: 'keeper', role: 'keeper', x: 8.14, y: 0, z: -16.25, yaw: 0,
      patrol: [
        { x: 8.14, y: 0, z: -16.25, wait: 6 },
        { x: 8.17, y: 0, z: -18.11, wait: 3 },
        { x: 3.44, y: 0, z: -18.11, wait: 2 },
        { x: 8.16, y: 0, z: -18.12, wait: 0 },
      ],
    },
    {
      id: 'rover', role: 'rover', x: -8.45, y: 0, z: -0.65, yaw: -Math.PI / 2,
      patrol: [
        { x: -8.45, y: 0, z: -0.65, wait: 16 },
        { x: -6.68, y: 5, z: 12.62, wait: 0 },
        { x: 0, y: 5, z: 11.15, wait: 3 },
        { x: 2.55, y: 5, z: 14.35, wait: 2 },
        { x: -6.68, y: 5, z: 12.62, wait: 0 },
      ],
    },
  ],
};

// Route links are computed using the same body clearance and floors as walking.
export const routeNodes = [
  [-6.68, 0, -0.6], [-6.68, 2.5, 5.84], [-6.68, 5, 12.75],
  [-5.0, 5, 12.75], [-4.54, 5, 14.11], [-2.05, 5, 14.17],
  [-1, 5, 11.22], [2.03, 5, 11.37], [1.73, 5, 13.25], [4.23, 5, 14.07],
  [-8.65, 0, 1.35], [-6.77, 0, 5.22], [-2.41, 0, 5.2],
  [4.75, 0, 4], [6.72, 0, 7.5], [8.52, 0, 3.15], [8.52, 0, -1.5],
  [-8.63, 0, -5.47], [-5.42, 0, -7.25], [-4.25, 0, -6.55],
  [-3.6, 0, -8.18], [-2.36, 0, -8.48],
  [-0.5, 0, -8.49], [0, 0, -10.3], [0, 0, -16.0],
  [5.51, 0, -9.88], [8.15, 0, -9.24], [8.15, 0, -10.48],
  [8.15, 0, -16.11], [8.02, 0, -18.15], [4.55, 0, -18.28],
  [0, 0, -18.38], [0, 0, -20.6],
];
