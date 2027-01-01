// PAINT: the one set of uniforms that every material shares by reference. One write a frame
// changes the whole picture.
import * as THREE from 'three';
import { SUN_DIR } from '../core/constants.js';

const value = (v) => ({ value: v });
export const linear = (hex) => new THREE.Color(hex);

/** A tint of VISUAL.md 2.3: the hex colour at full brightness, times `share`. */
function multiplier(hex, share) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const top = Math.max(r, g, b);
  return new THREE.Color(r / top * share, g / top * share, b / top * share);
}

export function createUniforms({ data }) {
  const { palette } = data;
  const vec4s = (n) => value(Array.from({ length: n }, () => new THREE.Vector4()));
  const colours = (n) => value(Array.from({ length: n }, () => new THREE.Color(0)));
  const blank = new THREE.DataTexture(new Uint8Array([255, 128, 128, 255]), 1, 1);
  blank.needsUpdate = true;
  const PAINT = {
    uTime: value(0),
    uSunDir: value(new THREE.Vector3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z)),
    uLightDir: value(new THREE.Vector4(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z, 0)),   // the sun, unless a ritual lends its light; w lifts the shadows
    uSunColor: value(linear(palette.sky.sunGlow)),
    uBandShadow: value(multiplier(palette.shading.shadow, 0.62)),
    uBandHalf: value(multiplier(palette.shading.half, 0.86)),
    uBandLight: value(multiplier(palette.shading.light, 1.15)),
    uAmbientSky: value(linear(palette.shading.ambientSky)),
    uAmbientGround: value(linear(palette.shading.ambientGround)),
    uRimColor: value(linear(palette.shading.rim)),
    uSunward: value(0),                         // 1 while the camera looks into the sun
    uFogNear: value(linear(palette.fog.near)),
    uFogFar: value(linear(palette.fog.far)),
    uFogDensity: value(1),
    uFogBall: vec4s(2),
    uFogBallShape: vec4s(2),
    uFogBallColor: colours(2),
    uAnchors: vec4s(4),
    uSkyTint: value(new THREE.Vector4(1, 1, 1, 0)),
    uRitualLight: value(new THREE.Vector4(0, 0, 0, 0)),
    uPointAt: vec4s(2),
    uPointColor: colours(2),
    uGusts: vec4s(4),
    uGreyWorld: value(0),
    uBrush: value(blank),
    uSunMap: value(blank),
    uGroundMap: value(blank),
    uWind: value(new THREE.Vector3(1, 0, 0.6)),
    uWetness: value(0),
    uEyeLine: value(new THREE.Vector3()),        // what the camera looks at
    uSceneDepth: value(blank),
    uSceneSize: value(new THREE.Vector4(1, 1, 0.3, 1600)),
  };
  PAINT.uPointAt.value.forEach((p) => { p.w = 1; });
  return PAINT;
}
