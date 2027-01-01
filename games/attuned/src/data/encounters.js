// Created by P01, owned by P10 from wave 4. Positions are world x, z.
// Only the rows of Lingmoor are run (sim/encounters.js).
const foe = (kind, x, z, element) => (element ? { kind, x, z, element } : { kind, x, z });
const encounter = (id, region, x, z, r, kind, waves, more) => Object.freeze({
  id, region, x, z, r, kind, waves, ...more,
});

export const encounters = Object.freeze({
  slice_gate: encounter('slice_gate', 'lingmoor', -80, 100, 24, 'camp', [[
    foe('reaver', -83, 103), foe('reaver', -76, 102), foe('bowman', -86, 93), foe('hexer', -74, 94, 'frost'),
  ]], { tough: 2 }),
  // The second fight of Lingmoor, down the birch road: heavier, with a rite to break.
  moor_road: encounter('moor_road', 'lingmoor', -116, 64, 24, 'camp', [[
    foe('brute', -113, 67), foe('reaver', -109, 64), foe('hexer', -120, 69, 'storm'), foe('ritualist', -122, 57, 'fire'),
  ]], { tough: 4 }),
  anchor_birch: encounter('anchor_birch', 'silverholt', -152, -57, 28, 'anchor', [[
    foe('reaver', -146, -50), foe('reaver', -158, -48), foe('bowman', -165, -62), foe('hexer', -148, -68, 'fire'),
  ]], { anchor: 'anchor_birch' }),
  anchor_abbey: encounter('anchor_abbey', 'vespermere', 45, -40, 26, 'anchor', [[
    foe('reaver', 38, -34), foe('bowman', 52, -32), foe('hexer', 40, -48, 'storm'), foe('brute', 46, -33),
  ]], { anchor: 'anchor_abbey' }),
  anchor_harkstones: encounter('anchor_harkstones', 'harkridge', 170, 0, 26, 'anchor', [[
    foe('brute', 162, 4), foe('bowman', 176, -10), foe('bowman', 178, 9), foe('hexer', 172, -4, 'frost'),
  ]], { anchor: 'anchor_harkstones' }),
  anchor_sear: encounter('anchor_sear', 'sear', 130, 170, 28, 'anchor', [[
    foe('reaver', 122, 164), foe('reaver', 124, 178), foe('brute', 128, 168), foe('ritualist', 140, 172, 'fire'),
  ]], { anchor: 'anchor_sear' }),
  magister: encounter('magister', 'marrowhold', 15, -228, 20, 'boss', [[foe('magister', 15, -236)]]),
});
