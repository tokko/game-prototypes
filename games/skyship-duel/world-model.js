export const ALTITUDE_MIN = 100;
export const ALTITUDE_MAX = 740;
export const WIND_LEVELS = { sheltered: 340, upper: 535 };
export const ARENA = { xMin: -1050, xMax: 1050, zMin: -1550, zMax: 920 };
export const TERRAIN_CLEARANCE = 27;
export const SHOT = { range: 510, aimAzimuth: 8, aimElevation: 6.5, spreadSigma: 2, guns: 12, reload: 9.2, stagger: .075 };
export const DECK_GUN = { x: 5.8, y: 3.3, z: 6, range: 165, hp: 24 };
export const ENGINE_ORDERS = ['fast', 'normal', 'slow', 'drift', 'reverse'];
export const START = {
  player: { x: -145, y: 390, z: 320, heading: 350 },
  rival: { x: 140, y: 422, z: 75, heading: 195 },
};

const gaussian = (x, z, cx, cz, sx, sz) =>
  Math.exp(-(((x - cx) / sx) ** 2 + ((z - cz) / sz) ** 2));

export function riverX(z) {
  const bend = 205 * Math.exp(-(((z + 760) / 505) ** 2));
  return -352 + bend + 58 * Math.sin(z / 250) + 43 * Math.sin(z / 620 + 0.8);
}

function lattice(x, z) {
  let value = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801);
  value = Math.imul(value ^ (value >>> 16), 2246822519);
  return ((value ^ (value >>> 13)) >>> 0) / 4294967295;
}

function noise(x, z, scale) {
  const px = x / scale;
  const pz = z / scale;
  const ix = Math.floor(px);
  const iz = Math.floor(pz);
  const dx = px - ix;
  const dz = pz - iz;
  const u = dx * dx * (3 - 2 * dx);
  const v = dz * dz * (3 - 2 * dz);
  const a = lattice(ix, iz) * (1 - u) + lattice(ix + 1, iz) * u;
  const b = lattice(ix, iz + 1) * (1 - u) + lattice(ix + 1, iz + 1) * u;
  return a * (1 - v) + b * v;
}

export function terrainHeight(x, z) {
  const westWall = 420 * gaussian(x, z, -990, -590, 360, 1180);
  const eastWall = 580 * gaussian(x, z, 830, -1010, 420, 1280);
  const shoulder = 548 * gaussian(x, z, 345, -680, 250, 510);
  const nearCrag = 260 * gaussian(x, z, 660, -245, 225, 625);
  const peaks = 430 * gaussian(x, z, 2100, -2200, 1050, 1550)
    + 570 * gaussian(x, z, -1960, -1920, 780, 1050)
    + 670 * gaussian(x, z, 55, -3220, 1200, 650);
  const height = westWall + eastWall + shoulder + nearCrag + peaks;
  const roughness = (noise(x, z, 178) - 0.5) * 150
    + (noise(x * 1.45 + z * .34, z, 58) - 0.5) * 86
    + (noise(x * 1.7, z, 19) - 0.5) * 28;
  const bank = smoothstep(12, 79, Math.abs(x - riverX(z)));
  const valley = smoothstep(50, 360, height);
  const riverBed = 26 + 5 * Math.sin(z / 690);
  return riverBed + bank * (9 + height * .82 + roughness * (.28 + valley * .72));
}

function smoothstep(start, end, value) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function weatherAt(x, y, z, time) {
  const high = smoothstep(380, 520, y);
  const ridge = Math.max(gaussian(x, z, 145, -625, 290, 490), .68 * gaussian(x, z, 180, -115, 330, 455));
  const squall = gaussian(x, z, 565 + Math.sin(time * .017) * 105, -355, 365, 355);
  const gust = Math.sin(time * .56 + x * .009 + z * .006);
  const vx = -4.8 + high * 21.5 + gust * (0.8 + squall * 3.2);
  const vz = -4.4 + high * 8.4 + Math.cos(time * .37 + z * .008) * (0.5 + squall * 1.4);
  const vy = ridge * (3.5 + 5 * high) + squall * gust * 3.2;
  const turbulence = Math.min(1, 0.07 + .22 * high + .28 * ridge + .55 * squall + Math.abs(gust) * .06);
  return { vx, vy, vz, speed: Math.hypot(vx, vz), heading: (Math.atan2(vx, -vz) * 180 / Math.PI + 360) % 360, turbulence };
}

export function cloudDensity(x, y, z, time) {
  const ledge = gaussian(x, z, 535 + Math.sin(time * .017) * 85, -405, 360, 270);
  const saddle = gaussian(x, z, 165, -1010, 230, 250);
  const bank = ledge * Math.exp(-(((y - 395) / 92) ** 2))
    + saddle * Math.exp(-(((y - 515) / 88) ** 2));
  return Math.min(1, bank);
}
