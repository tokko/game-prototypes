// The air over each region, the drained rings around the anchors and what rituals do to the light.
// Everything is blended here on the CPU and written into PAINT and the sky.
import * as THREE from 'three';
import { SUN_DIR } from '../core/constants.js';
import { clamp, lerp } from '../core/math.js';
import { regionWeights, REGION_IDS } from '../world/height.js';
import { linear } from './uniforms.js';

const DRAINED = 60;               // metres round an anchor that still holds
const RETURN = 30;                // metres per second at which colour comes back

export function createMood({ PAINT, skyUniforms, data }) {
  const moods = REGION_IDS.map((id) => {
    const { fog, sky, wind } = data.world.regions[id];
    return {
      near: linear(fog.near), far: linear(fog.far), density: fog.density, wind,
      stops: [sky.zenith, sky.upper, sky.mid, sky.horizon].map(linear),
    };
  });
  const weights = new Float64Array(REGION_IDS.length);
  const day = Object.fromEntries(['uBandShadow', 'uBandHalf', 'uBandLight', 'uAmbientSky', 'uAmbientGround', 'uRimColor', 'uSunColor']
    .map((name) => [name, PAINT[name].value.clone()]));
  const lent = { color: new THREE.Color(1, 1, 1), dir: null, intensity: 1, k: 0 };
  const direction = new THREE.Vector3();
  const borrowed = new THREE.Color();

  function blendColour(target, pick) {
    target.setRGB(0, 0, 0);
    moods.forEach((mood, i) => {
      if (weights[i] === 0) return;
      const c = pick(mood);
      target.r += c.r * weights[i];
      target.g += c.g * weights[i];
      target.b += c.b * weights[i];
    });
  }

  function light() {
    const { color, intensity, k } = lent;
    const dark = 1 - 0.75 * skyUniforms.uSkyDark.value;
    for (const [name, base] of Object.entries(day)) {
      const own = name === 'uBandShadow' ? 0.3 : name.startsWith('uAmbient') || name === 'uRimColor' ? 0.4 : 1;
      const share = name === 'uBandLight' ? 1.15 : name === 'uBandHalf' ? 0.6 : name === 'uSunColor' ? 1 : 0;
      const target = PAINT[name].value.copy(base).multiplyScalar(lerp(1, dark, own));
      if (k > 0 && share) target.lerp(borrowed.copy(color).multiplyScalar(share * intensity), k);
    }
    const { value } = PAINT.uLightDir;
    direction.set(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z);
    if (lent.dir && k > 0) {
      const { x, y, z } = lent.dir;
      direction.multiplyScalar(1 - k).add({ x: x * k, y: y * k, z: z * k }).normalize();
    }
    value.set(direction.x, direction.y, direction.z, lent.dir ? k * 0.85 : 0);
  }

  return {
    /** The light of a ritual: `k` 0 to 1 takes over from the evening sun. */
    override({ color = '#ffffff', dir = null, intensity = 1, k = 0 } = {}) {
      lent.color.set(color);
      Object.assign(lent, { dir, intensity, k: clamp(k, 0, 1) });
    },
    update(s, eye) {
      regionWeights(clamp(eye.x, -249, 249), clamp(eye.z, -249, 249), weights);
      blendColour(PAINT.uFogNear.value, (m) => m.near);
      blendColour(PAINT.uFogFar.value, (m) => m.far);
      skyUniforms.uSkyStops.value.forEach((stop, i) => blendColour(stop, (m) => m.stops[i]));
      let density = 0;
      const wind = PAINT.uWind.value.set(0, 0, 0);
      moods.forEach((m, i) => {
        density += m.density * weights[i];
        wind.x += m.wind.x * weights[i];
        wind.y += m.wind.z * weights[i];
        wind.z += m.wind.strength * weights[i];
      });
      const length = Math.hypot(wind.x, wind.y) || 1;
      wind.x /= length;
      wind.y /= length;
      PAINT.uFogDensity.value = density;
      s.anchors.forEach((anchor, i) => {
        const ring = PAINT.uAnchors.value[i];
        if (!ring) return;
        // Once it breaks, colour comes back from the middle outwards: w above 1 is the radius of that ring.
        const back = anchor.broken ? Math.max(0, s.time - (anchor.brokenAt ?? 0)) * RETURN : 0;
        ring.set(anchor.x, anchor.z, DRAINED, back > DRAINED ? 0 : 1 + back / DRAINED);
      });
      light();
    },
  };
}
