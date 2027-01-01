// The layouts of all regions. A region whose file does not exist yet is left out.
import { world as DATA } from '../../data/world.js';
import { loadOptional } from '../../modules.js';
import { BIRCHES } from './birches.js';

const REGIONS = Object.keys(DATA.regions);
const found = await Promise.all(REGIONS.map((id) => loadOptional(new URL(`./${id}.js`, import.meta.url).href)));

/** Ground and solids that belong to no single region. */
const common = {
  id: 'common',
  flatten: DATA.waystones.map((w) => ({ x: w.x, z: w.z, r: 3 })),
  colliders: BIRCHES.map((t) => ({ type: 'circle', x: t.x, z: t.z, r: t.r + 0.05, h: t.h })),
  landmarks: {},
};

export const LAYOUTS = Object.freeze([common, ...found.filter(Boolean).map((m) => m.LAYOUT)]);
