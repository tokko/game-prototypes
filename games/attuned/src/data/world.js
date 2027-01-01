// Carrow Vale in world coordinates (x east, z south, lake surface y = 0), from VISUAL.md 3.
// Region bounds overlap on purpose; borders blend over `blend` metres.
const region = (id, name, bounds, height, palette, fog, sky, wind) => Object.freeze({
  id, name, bounds, height, palette, fog, sky, wind,
});
const box = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ });
const fog = (near, far, density = 1) => ({ near, far, density });
const sky = (zenith, upper, mid, horizon) => ({ zenith, upper, mid, horizon });
const wind = (x, z, strength) => ({ x, z, strength });
const DUSK = sky('#4B3B5C', '#5F4868', '#865973', '#EC8C74');

const regions = {
  lingmoor: region('lingmoor', 'Lingmoor', box(-230, -20, 50, 230),
    { base: 28, min: 18, max: 42, swell: 75, amp: 6 },
    { grass: '#B08C62', grassMid: '#8E6E50', grassShadow: '#4A3B38', heather: '#9A4A8A', heatherLight: '#C878B8', peat: '#3A2E2C' },
    fog('#6E5A7E', '#B4808A'), DUSK, wind(1, 0, 0.6)),
  silverholt: region('silverholt', 'Silverholt', box(-230, -60, -150, 30),
    { base: 20, min: 12, max: 30, swell: 90, amp: 3 },
    { trunk: '#E6E0D6', bark: '#2A2628', leafGold: '#C9B24A', leafRust: '#D98A3A', litter: '#4A3A30', bracken: '#7A6A3A' },
    fog('#7A6A70', '#D9A878', 1.3), DUSK, wind(1, 0, 0.3)),
  vespermere: region('vespermere', 'Vespermere', box(-75, 110, -80, 75),
    { base: 2, min: -8, max: 8, swell: 60, amp: 1 },
    { water: '#12332F', waterSky: '#7A5A86', waterHorizon: '#E89468', reed: '#B8A070', mud: '#3A3230', stone: '#9A9088', stoneShadow: '#3E3848' },
    fog('#6E5A7E', '#B4808A', 1.4), DUSK, wind(1, 0, 0.3)),
  harkridge: region('harkridge', 'Hark Ridge', box(100, 250, -180, 130),
    { base: 70, min: 30, max: 88, swell: 90, amp: 5 },
    { turf: '#7A7048', scree: '#8A8590', rockShadow: '#2F2C3A', sunlit: '#E8A06A', lichen: '#C8823A' },
    fog('#6E5A7E', '#B4808A', 0.9), sky('#4B3B5C', '#54406A', '#7A5478', '#C8786E'), wind(1, 0, 1)),
  sear: region('sear', 'The Sear', box(40, 220, 100, 230),
    { base: 40, min: 30, max: 55, swell: 70, amp: 3 },
    { char: '#1E1A1C', ash: '#8A8680', ember: '#E2451B', smoke: '#4A3E44', fireweed: '#C8508A' },
    fog('#5A4A52', '#B8644A', 1.5), sky('#3E2E44', '#5A3E4C', '#8A4E4E', '#D8724A'), wind(1, 0, 0.5)),
  pass: region('pass', 'Keening Pass', box(-70, 90, -200, -100),
    { base: 80, min: 40, max: 125, swell: 80, amp: 8 },
    { snow: '#E6E4EE', snowShadow: '#7A86B8', rock: '#3A3848', alpenglow: '#F2A090' },
    fog('#5A6088', '#B8A0B8'), sky('#3A3B69', '#4C4A78', '#80628A', '#C87A8A'), wind(1, 0.3, 0.9)),
  marrowhold: region('marrowhold', 'Marrowhold', box(-50, 80, -250, -195),
    { base: 125, min: 110, max: 130, swell: 60, amp: 2 },
    { keep: '#2A2630', thread: '#D8D2C8', snow: '#E6E4EE', rock: '#3A3848' },
    fog('#5A6088', '#B8A0B8'), sky('#3A3B69', '#4C4A78', '#80628A', '#C87A8A'), wind(1, 0.3, 0.7)),
};

const at = (x, z, more) => ({ x, z, ...more });

export const world = Object.freeze({
  blend: 40,
  regions: Object.freeze(regions),
  lake: { x: 15, z: -5, rx: 75, rz: 60, shallows: 12 },
  mountains: [
    { id: 'left_tooth', x: -60, z: -220, height: 210, r: 70 },
    { id: 'right_tooth', x: 95, z: -220, height: 190, r: 65 },
  ],
  start: { x: -180, z: 190, yaw: 2.356 },
  anchors: [
    { id: 'anchor_birch', x: -152, z: -57, region: 'silverholt' },
    { id: 'anchor_abbey', x: 45, z: -40, region: 'vespermere' },
    { id: 'anchor_harkstones', x: 170, z: 0, region: 'harkridge' },
    { id: 'anchor_sear', x: 130, z: 170, region: 'sear' },
  ],
  waystones: [
    { id: 'way_lingmoor', x: -180, z: 190 },
    { id: 'way_silverholt', x: -105, z: 5 },
    { id: 'way_vespermere', x: -10, z: 62 },
    { id: 'way_harkridge', x: 128, z: 30 },
    { id: 'way_sear', x: 62, z: 160 },
    { id: 'way_pass', x: 5, z: -112 },
  ],
  landmarks: {
    wether_gate: at(-80, 100),
    mother_birch: at(-155, -60),
    abbey: at(50, -40),
    abbey_tower: at(58, -46),
    causeway: at(-10, 50),
    harkstones: at(170, 0),
    cinder_hall: at(130, 170),
    marrowhold: at(15, -235),
    left_tooth: at(-60, -220),
    right_tooth: at(95, -220),
  },
  paths: [
    [-180, 190, -140, 160, -110, 128, -80, 100],
    [-80, 100, -45, 78, -10, 62],
    [-80, 100, -105, 55, -105, 5, -130, -35, -152, -57],
    [-10, 62, -10, 50, 15, 10, 45, -40],
    [-10, 62, 60, 70, 128, 30, 170, 0],
    [-10, 62, 62, 160, 130, 170],
    [-105, 5, -60, -75, 5, -112, -20, -140, 30, -170, 0, -195, 15, -235],
  ],
});
