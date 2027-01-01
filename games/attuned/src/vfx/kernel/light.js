// The one real light effects may use on High: the strongest request of the frame gets it. Without the
// slot (`limits.light`) the recipes' pools of light on the ground have to do.
const SLOT = 1;
// The painted light models are brighter than a physical one: this keeps bodies from bleaching.
const GAIN = 0.5;

export function createLight({ render, limits, clock }) {
  const params = { x: 0, y: 0, z: 0, hex: '#ffffff', intensity: 0, range: 8 };
  const flashes = Array.from({ length: 12 }, () => ({ until: 0 }));
  let best = 0;
  let lit = false;

  function offer(x, y, z, hex, intensity, range) {
    if (intensity <= best) return;
    best = intensity;
    Object.assign(params, { x, y, z, hex, intensity: intensity * GAIN, range });
  }

  return {
    /** For this frame only: called every frame by what burns. */
    glow: offer,

    /** A flash that fades by itself: { x, y, z, hex, intensity, range, life }. */
    flash(o) {
      let f = flashes[0];
      for (const other of flashes) if (other.until < f.until) f = other;
      Object.assign(f, o, { from: clock.now, until: clock.now + o.life });
    },

    update() {
      if (!limits.light) return;
      for (const f of flashes) {
        if (f.until <= clock.now) continue;
        const left = (f.until - clock.now) / (f.until - f.from);
        offer(f.x, f.y, f.z, f.hex, f.intensity * left * left, f.range);
      }
      if (best > 0 || lit) render.light.point(SLOT, best > 0 ? params : null);
      lit = best > 0;
      best = 0;
    },
  };
}
