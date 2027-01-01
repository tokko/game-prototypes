// Load and blended area (TECH 3.2, 13.1). A recipe asks for a count and says how important it is
// from 1 to 4; what it gets depends on the tier, on how much is already on the screen and on how much
// the renderer has had to give up.
const LEAST = 0.3;
const CLOUDS = 192;

export function createBudget({ camera, limits, quality }) {
  const clouds = new Float64Array(CLOUDS * 6);
  let cursor = 0;
  let sum = 0;
  let load = 0;
  let quiet = false;
  let perMetre = 1;

  const budget = {
    /** Set while a cataclysm plays: everything of importance 1 and 2 steps back. */
    set quiet(on) { quiet = on; },

    count(n, importance) {
      if (importance <= 1 && load > 1) return 0;
      const crowd = importance >= 4 ? 1 : Math.min(1, Math.max(0, 1.6 - load));
      const calm = quiet && importance <= 2 ? 0.4 : 1;
      return Math.ceil(n * Math.max(LEAST, limits.share * crowd) * calm * quality.density);
    },

    /** Share of the screen covered by `squareMetres` facing the camera at a place. */
    area(x, y, z, squareMetres) {
      const p = camera.position;
      const d2 = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2;
      const d = Math.sqrt(d2);
      const near = Math.min(1, Math.max(0, (d - 0.8) / 1.7));
      return Math.min(1, squareMetres * perMetre / Math.max(d2, 0.25)) * near;
    },

    add(area) { sum += area; },

    /** Remembers a burst of particles as one cloud with a total area. */
    cloud(x, y, z, squareMetres, from, until) {
      const k = cursor * 6;
      clouds[k] = x;
      clouds[k + 1] = y;
      clouds[k + 2] = z;
      clouds[k + 3] = squareMetres;
      clouds[k + 4] = from;
      clouds[k + 5] = until;
      cursor = (cursor + 1) % CLOUDS;
    },

    begin(now) {
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      perMetre = 1 / (4 * tan * tan * camera.aspect);
      load = sum / limits.overdraw;
      sum = 0;
      for (let k = 0; k < clouds.length; k += 6) {
        if (clouds[k + 5] > now && clouds[k + 4] <= now) sum += budget.area(clouds[k], clouds[k + 1], clouds[k + 2], clouds[k + 3]);
      }
    },

    over: () => sum > limits.overdraw,
    get overdraw() { return sum; },
    get load() { return load; },
  };
  return budget;
}
