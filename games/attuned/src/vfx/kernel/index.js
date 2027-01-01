// The VFX kernel: thirteen modules with fixed pools (TECH 13.1), and the signs of icons.js. Recipes get this object as `fx`,
// with the helpers of vfx/index.js added to it.
import { TIERS } from '../../core/tiers.js';
import { makeRng } from '../../core/rng.js';
import { createAtlas } from './atlas.js';
import { createBeams } from './beam.js';
import { createBolts } from './bolt.js';
import { createBudget } from './budget.js';
import { createDecals } from './decal.js';
import { createHandles } from './handles.js';
import { createIcons } from './icons.js';
import { createLight } from './light.js';
import { createRibbons } from './ribbon.js';
import { createRings } from './ring.js';
import { createScreen } from './screen.js';
import { createShared, rgb } from './shared.js';
import { createShells } from './shell.js';
import { createSolids } from './solids.js';
import { createSprites } from './sprites.js';
import { createWalls } from './wall.js';

// What TECH 13.1 gives for High and Low; Medium lies between. `share` is how much of a count is left.
const OWN = {
  high: { share: 1, rings: 96, chunks: 600, growth: 400, shells: 24, walls: 12, beams: 8 },
  medium: { share: 0.7, rings: 64, chunks: 360, growth: 300, shells: 20, walls: 8, beams: 8 },
  low: { share: 0.42, rings: 40, chunks: 180, growth: 200, shells: 14, walls: 6, beams: 6 },
};

function limitsOf(name) {
  const { particles, cards, ribbons, overdraw, decals, pointLights } = TIERS[name];
  return { ...OWN[name], low: name === 'low', particles, cards, ribbons, bolts: ribbons, looks: decals.looks, overdraw, light: pointLights > 1 };
}

export async function createKernel({ render, assets, world, data }) {
  // The pools are as large as High needs, and the tier says how much of them may be used. So it can
  // change while the game runs; only the sharpness of meshes and textures stays what it was.
  let tier = render.quality.tier;
  const most = limitsOf('high');
  const limits = limitsOf(tier);
  const { low } = limits;
  const clock = { now: 0 };
  const seen = new Set();
  const log = (text) => {
    if (seen.has(text)) return;
    seen.add(text);
    console.log(`vfx: ${text}`);
  };
  const [atlas, strokes] = await Promise.all([
    createAtlas(assets, low), assets.texture('art/brush-strokes.webp', { srgb: false, repeat: true }),
  ]);
  const shared = createShared({ render, world, strokes });
  const rng = makeRng(1);
  const budget = createBudget({ camera: render.camera, limits, quality: render.quality });
  const common = { render, shared, world, budget, limits, rng, clock, low, log };
  const icons = await createIcons({ ...common, assets, data });

  const decal = createDecals({ ...common, looks: most.looks });
  const ring = createRings({ ...common, capacity: most.rings });
  const shell = createShells({ ...common, capacity: most.shells });
  const wall = createWalls({ ...common, capacity: most.walls });
  const cards = createSprites({ ...common, atlas, kind: 'cards', capacity: most.cards, order: 36 });
  const ribbon = createRibbons({ ...common, capacity: most.ribbons });
  const beam = createBeams({ ...common, capacity: most.beams });
  const particles = createSprites({ ...common, atlas, kind: 'particles', capacity: most.particles, order: 60 });
  const bolt = createBolts({ ...common, capacity: most.bolts });
  const solids = createSolids(common);
  const light = createLight({ render, limits, clock });
  const screen = createScreen({ render });
  const handles = createHandles({ clock, log });
  const drawn = [icons, decal, ring, wall, cards, ribbon, beam, particles, bolt, shell];
  // Shells and walls belong to handles, which end them.
  const all = [decal, ring, cards, ribbon, beam, particles, bolt, solids];

  return {
    rng, budget, log, rgb,
    decal, ring, shell, wall, cards, ribbon, beam, particles, bolt, solids, icons, light, screen, handles,
    get now() { return clock.now; },
    get tier() { return TIERS[tier]; },
    get low() { return limits.low; },

    /** Moves the effect clock and returns the seconds since the last frame, negative after a restart. */
    begin(now) {
      if (tier !== render.quality.tier) {
        tier = render.quality.tier;
        Object.assign(limits, limitsOf(tier));
      }
      const dt = now - clock.now;
      clock.now = now;
      shared.uniforms.uNow.value = now;
      if (dt < -0.5) {
        handles.clear();
        for (const module of all) module.clear();
      }
      budget.begin(now);
      return dt;
    },

    finish(dt) {
      cards.weigh();
      solids.update(dt);
      for (const module of drawn) module.update();
      light.update();
    },

    stats() {
      return {
        particles: particles.live(), cards: cards.live(), ribbons: ribbon.live(), bolts: bolt.live(), rings: ring.live(),
        decals: {
          tells: decal.live('tell'), zones: decal.live('zone'), previews: decal.live('preview'), looks: decal.live('look'),
        },
        solids: solids.live(), shells: shell.live(), walls: wall.live(), beams: beam.live(),
        handles: handles.live(), waiting: handles.waiting(), overdraw: budget.overdraw,
      };
    },
  };
}
