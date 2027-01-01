// What rituals do to the sky, the light of the whole world and the air. Several may ask at once: the
// strongest gets it, and when the last one lets go everything returns to the evening.
const DEG = Math.PI / 180;

export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** 0 before `a`, 1 after `b`. */
export const ramp = (t, a, b) => ease((t - a) / (b - a));

export function createSkyRig(fx) {
  const { sky, light, camera } = fx.render;
  let best = null;
  let touched = false;
  const up = { x: 0, y: 1, z: 0 };
  const below = { x: 0, y: -1, z: 0 };
  const from = { x: 0, y: 0, z: 0 };

  function direction(mood) {
    if (mood.dir === 'up') return up;
    if (mood.dir === 'below') return below;
    if (mood.dir !== 'back') return null;
    from.x = mood.ahead.x * 0.85;
    from.y = 0.5;
    from.z = mood.ahead.z * 0.85;
    return from;
  }

  return {
    /**
     * For this frame: { k (0 to 1, how much of it), dark, tint, tintK, light, power, lightK, dir ('up',
     * 'below', 'back'), weight (in place of k when several ask), ahead {x, z}, swirl {x, z, turn, eye}, window {dir, radius}, bodies [..], fog [..] }.
     */
    offer(mood) { if (!best || (mood.weight ?? mood.k) > (best.weight ?? best.k)) best = mood; },

    /** A direction on the dome above a place, `elevation` degrees high as seen from the camera. */
    above(x, z, elevation, out = {}) {
      const dx = x - camera.position.x;
      const dz = z - camera.position.z;
      const d = Math.hypot(dx, dz) || 1;
      const flat = Math.cos(elevation * DEG);
      out.x = (dx / d) * flat;
      out.y = Math.sin(elevation * DEG);
      out.z = (dz / d) * flat;
      return out;
    },

    update() {
      if (!best && !touched) return;
      const m = best;
      const k = m?.k ?? 0;
      sky.darken((m?.dark ?? 0) * k);
      sky.tint(m?.tint ?? '#ffffff', (m?.tintK ?? 0) * k);
      light.override({ color: m?.light ?? '#ffffff', dir: m ? direction(m) : null, intensity: m?.power ?? 1, k: (m?.light ? m.lightK ?? 0.8 : 0) * k });
      if (m?.swirl) {
        m.swirl.turn = m.swirl.speed * k;
        sky.swirl(m.swirl);
      } else sky.swirl(null);
      sky.window(m?.window ? { ...m.window, k } : null);
      for (const slot of [0, 1]) {
        const body = m?.bodies?.[slot];
        sky.body(slot, body ? { ...body, k: (body.k ?? 1) * k } : null);
        const fog = m?.fog?.[slot];
        sky.fogVolume(slot, fog && fog.density > 0.001 ? fog : null);
      }
      touched = !!m;
      best = null;
    },

    clear() {
      best = null;
      touched = true;
      this.update();
    },
  };
}
