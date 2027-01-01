// Light of the valley (VISUAL.md 2.3): three flat bands with brushed borders, violet shade, one fixed
// sun, two point lights, the drained look around the anchors. Used by every opaque surface.
import { WORLD } from '../../core/constants.js';

/** Metres above the ground up to which render/sunmap.js tells the land's shade apart. */
export const SHADE_TOP = 12;

export const SHADE = /* glsl */ `
#ifndef ATTUNED_SHADE
#define ATTUNED_SHADE
uniform vec4 uLightDir;        // towards the light; w: how far shadows are lifted
uniform vec3 uBandShadow;
uniform vec3 uBandHalf;
uniform vec3 uBandLight;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uRimColor;
uniform vec4 uAnchors[4];      // x, z, radius, strength of the drained look; above 1 it is healing from the middle
uniform vec4 uSkyTint;         // colour, share
uniform vec4 uRitualLight;     // colour, strength: light from the sky of a cataclysm
uniform vec4 uPointAt[2];      // x, y, z, range
uniform vec3 uPointColor[2];
uniform float uGreyWorld;      // the pause look on Low
uniform sampler2D uSunMap;
uniform sampler2D uGroundMap;  // soft heights: never use it to place something

const vec2 VALLEY = vec2(${(WORLD.half * 2).toFixed(1)}, ${WORLD.half.toFixed(1)});
vec2 valleyUv(vec2 xz) { return (xz + VALLEY.y) / VALLEY.x; }

/** Light of the low sun on the ground: render/sunmap.js says how one channel holds two answers. */
float groundSun(vec2 xz) { return clamp(texture2D(uSunMap, valleyUv(xz)).r * 2.0 - 1.0, 0.0, 1.0); }

/** A point \`above\` metres over the ground: the land shades it up to some height, solids up to \`reach\`. */
float bakedSun(vec2 xz, float above, float reach) {
  float v = texture2D(uSunMap, valleyUv(xz)).r;
  float land = clamp((above - max(1.0 - v * 2.0, 0.0) * ${SHADE_TOP.toFixed(1)}) / 0.8 + 1.0, 0.0, 1.0);
  float past = v < 0.5 ? 1.0 : v * 2.0 - 1.0;
  return land * mix(past, 1.0, smoothstep(reach * 0.2, reach + 0.01, above));
}

vec3 bandTint(float t, float width) {
  vec3 tint = mix(uBandShadow, uBandHalf, smoothstep(0.30 - width, 0.30 + width, t));
  return mix(tint, uBandLight, smoothstep(0.62 - width, 0.62 + width, t));
}

vec3 ambientTint(float up) { return mix(uAmbientGround, uAmbientSky, up * 0.5 + 0.5) * 0.35; }

vec3 pointTint(vec3 at, vec3 n) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    vec3 to = uPointAt[i].xyz - at;
    float d2 = dot(to, to);
    float edge = clamp(1.0 - d2 * d2 / pow(uPointAt[i].w, 4.0), 0.0, 1.0);
    sum += uPointColor[i] * edge * edge / (1.0 + d2 * 0.35) * (0.5 * dot(n, to / sqrt(d2 + 0.0001)) + 0.5);
  }
  return sum + uRitualLight.rgb * uRitualLight.w * (0.6 + 0.4 * n.y);
}

float drained(vec2 xz) {
  float k = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 ring = uAnchors[i];
    if (ring.w <= 0.0) continue;
    float d = distance(xz, ring.xy);
    float back = (ring.w - 1.0) * ring.z;
    k = max(k, min(ring.w, 1.0) * (1.0 - smoothstep(ring.z - 15.0, ring.z, d)) * (back > 0.0 ? smoothstep(back - 3.0, back, d) : 1.0));
  }
  return k;
}

vec3 worldGrade(vec3 color, float drain) {
  float grey = dot(color, vec3(0.3, 0.55, 0.15));
  color = mix(color, vec3(grey) * 0.9, drain * 0.6);
  color = mix(color, vec3(grey) * vec3(0.82, 0.88, 1.08), uGreyWorld * 0.7);
  return mix(color, grey * uSkyTint.rgb * 1.6, uSkyTint.a * 0.5);
}
#endif
`;

/** Wind of VISUAL.md 3: a slow swell that runs east over the valley with a quick flutter on top. */
export const WIND = /* glsl */ `
#ifndef ATTUNED_WIND
#define ATTUNED_WIND
uniform vec3 uWind;            // direction x, z and strength
uniform float uTime;
uniform vec4 uGusts[4];        // shock waves: x, z, radius, strength
vec2 windOffset(vec2 at, float phase) {
  float run = dot(at, uWind.xy);
  float swell = 0.55 + 0.45 * sin(run * 0.11 - uTime * 1.3 + sin(at.y * 0.07) * 2.0);
  float flutter = sin(uTime * (3.1 + phase) + phase * 6.28 + run * 0.6) * 0.22;
  vec2 push = uWind.xy * uWind.z * (swell + flutter);
  for (int i = 0; i < 4; i++) {
    if (uGusts[i].w <= 0.0) continue;
    vec2 away = at - uGusts[i].xy;
    float d = length(away);
    push += away / max(d, 0.1) * uGusts[i].w * (1.0 - smoothstep(0.0, 3.0, abs(d - uGusts[i].z)));
  }
  return push;
}
#endif
`;

/** Brush values fixed to the space of \`at\`, from the side the surface faces. */
export const BRUSH = /* glsl */ `
#ifndef ATTUNED_BRUSH
#define ATTUNED_BRUSH
vec3 brushOn(vec3 at, vec3 n, float scale) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= w.x + w.y + w.z;
#ifdef PAINT_LOW
  vec2 uv = w.y > 0.5 ? at.xz : w.x > w.z ? at.zy : at.xy;
  return texture2D(uBrush, uv * scale).rgb;
#else
  return texture2D(uBrush, at.zy * scale).rgb * w.x + texture2D(uBrush, at.xz * scale).rgb * w.y
    + texture2D(uBrush, at.xy * scale).rgb * w.z;
#endif
}
vec3 albedoOn(sampler2D map, vec3 at, vec3 n, float scale) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= w.x + w.y + w.z;
#ifdef PAINT_LOW
  vec2 uv = w.y > 0.5 ? at.xz : w.x > w.z ? at.zy : at.xy;
  return texture2D(map, uv * scale).rgb;
#else
  return texture2D(map, at.zy * scale).rgb * w.x + texture2D(map, at.xz * scale).rgb * w.y
    + texture2D(map, at.xy * scale).rgb * w.z;
#endif
}
#endif
`;
