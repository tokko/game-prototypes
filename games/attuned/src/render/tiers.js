// What each tier means inside the renderer, and the controller that gives way when frames get slow.
import { TIERS } from '../core/tiers.js';

const own = {
  high: {
    layers: 1024, sunmap: 2048, bend: 256, simpleSky: false, filter: 3, contour: true, bloom: 2, mirrors: 4, budgetMs: 1000 / 60,
    terrain: [90, 200], plants: 110, reeds: 330, birchNear: 90,
    // Rings of grass: radius, tufts per 8 m cell, segments of a blade.
    grass: [{ from: 0, to: 20, tufts: 1500, segments: 2 }, { from: 20, to: 40, tufts: 800, segments: 1 }, { from: 40, to: 62, tufts: 420, segments: 1 }],
  },
  medium: {
    layers: 1024, sunmap: 1024, bend: 256, simpleSky: false, filter: 2, contour: false, bloom: 4, mirrors: 4, budgetMs: 1000 / 60,
    terrain: [70, 170], plants: 90, reeds: 260, birchNear: 70,
    grass: [{ from: 0, to: 16, tufts: 1200, segments: 2 }, { from: 16, to: 46, tufts: 500, segments: 1 }],
  },
  low: {
    layers: 512, sunmap: 1024, bend: 128, simpleSky: true, filter: 0, contour: false, bloom: 0, mirrors: 0, budgetMs: 1000 / 30,
    terrain: [24, 60], plants: 60, reeds: 60, birchNear: 35,
    grass: [{ from: 0, to: 26, tufts: 520, segments: 1 }],
  },
};

export const renderTier = (name) => ({ ...TIERS[name], ...own[name] });

const LOOK = 1.5;                 // seconds between two decisions
const PATIENCE = 8;               // seconds of spare time before a step back up

/** What a tier gives up under load, first to last (VISUAL.md 15); only what it has. */
const YIELDS = [
  () => ({ scale: 0.92 }),
  () => ({ scale: 0.85 }),
  () => ({ scale: 0.78 }),
  () => ({ scale: 0.7 }),
  (tier) => tier.filter > 2 && { filter: 2 },
  (tier) => tier.filter > 0 && { filter: 0 },
  (tier) => tier.contour && { contour: false },
  () => ({ shadow: 0.5 }),
  () => ({ density: 0.5 }),
  () => ({ density: 0.25 }),
  (tier) => tier.bloom > 0 && { bloom: false },
  (tier) => tier.post !== 'none' && { lens: false },
  (tier) => tier.mirrors > 0 && { mirrors: false },
  (tier) => !tier.simpleSky && { clouds: false },
];

/** The looks of a tier from everything (0) to the least. `scale`, `shadow` and `density` are shares. */
export function looksOf(tier) {
  const looks = [{
    scale: 1, filter: tier.filter, contour: tier.contour, shadow: 1, density: 1, bloom: tier.bloom > 0, lens: true, mirrors: tier.mirrors > 0, clouds: true,
  }];
  for (const give of YIELDS) {
    const change = give(tier);
    if (change) looks.push({ ...looks.at(-1), ...change });
  }
  return looks;
}

/** Watches the 90th percentile of the frame times and calls `apply(look)` for one step down or up. */
export function createController({ apply }) {
  const times = new Float32Array(90);
  const sorted = new Float32Array(90);
  let looks = [];
  let budgetMs = 0;
  let count = 0;
  let since = 0;
  let calm = 0;
  let step = 0;
  return {
    /** A new tier starts with everything it has. */
    reset(tier) {
      looks = looksOf(tier);
      ({ budgetMs } = tier);
      count = since = calm = step = 0;
    },
    sample(ms, hold) {
      times[count++ % times.length] = ms;
      since += ms / 1000;
      if (since < LOOK || count < times.length) return;
      sorted.set(times);
      sorted.sort();
      const slow = sorted[81];
      calm = slow < budgetMs * 0.7 ? calm + since : 0;
      since = 0;
      if (hold) return;
      if (slow > budgetMs * 1.1 && step < looks.length - 1) apply(looks[++step]);
      else if (calm > PATIENCE && step > 0) {
        calm = 0;
        apply(looks[--step]);
      }
    },
  };
}

/**
 * The look at the first frames after the start: `sample(ms)` answers null while it still counts, then once
 * whether the tier is too much for this machine.
 */
export function createTrial({ frames = 60, limitMs = 20 } = {}) {
  const times = [];
  return {
    sample(ms) {
      times.push(ms);
      if (times.length < frames) return null;
      return times.sort((a, b) => a - b)[frames / 2] > limitMs;
    },
  };
}
