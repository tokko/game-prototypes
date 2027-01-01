// attuned_fog: the painted fog of VISUAL.md 2.6 plus two fog volumes. Used by the world, the
// characters and every effect.
export const FOG = /* glsl */ `
#ifndef ATTUNED_FOG
#define ATTUNED_FOG
uniform vec3 uFogNear;
uniform vec3 uFogFar;
uniform float uFogDensity;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec4 uFogBall[2];      // middle x, y, z; density
uniform vec4 uFogBallShape[2]; // radius, height; the colour is in uFogBallColor
uniform vec3 uFogBallColor[2];
uniform sampler2D uBrush;

/** How much of a point is hidden, in painted steps. \`screen\` is a brush value fixed to the screen. */
float attunedFogAmount(vec3 worldPos, float dist, float screen) {
  float f = 1.0 - exp(-pow(dist * 0.0052 * uFogDensity, 1.6));
  float low = (1.0 - smoothstep(8.0, 16.0, worldPos.y)) * (1.0 - exp(-dist * 0.012)) * 0.35;
  // Never quite everything: the far shore keeps its own two or three values.
  f = min(f * (0.55 + 0.45 * exp(-max(worldPos.y - 8.0, 0.0) * 0.06)) + low, 1.0) * 0.82;
  return mix(f, clamp(floor(f * 5.0 + screen * 0.9) / 5.0, 0.0, 1.0), 0.55);
}

vec3 attunedFogColor(vec3 ray, float f) {
  return mix(uFogNear, uFogFar, smoothstep(0.2, 1.0, f))
    + uSunColor * pow(max(dot(ray, uSunDir), 0.0), 6.0) * 0.35 * f;
}

/** Optical depth of an upright ellipsoid of fog along the ray. */
float fogBall(vec4 ball, vec4 shape, vec3 ray, float dist) {
  if (ball.w <= 0.0) return 0.0;
  vec3 squash = 1.0 / vec3(shape.x, shape.y, shape.x);
  vec3 o = (cameraPosition - ball.xyz) * squash;
  vec3 d = ray * squash;
  float a = dot(d, d);
  float b = dot(o, d);
  float h = b * b - a * (dot(o, o) - 1.0);
  if (h <= 0.0) return 0.0;
  h = sqrt(h);
  float through = min((-b + h) / a, dist) - max((-b - h) / a, 0.0);
  return max(through, 0.0) * ball.w * h / a / shape.x;
}

vec3 attunedFogBalls(vec3 color, vec3 ray, float dist, float screen) {
  for (int i = 0; i < 2; i++) {
    float k = 1.0 - exp(-fogBall(uFogBall[i], uFogBallShape[i], ray, dist) * (0.75 + 0.5 * screen));
#ifdef ATTUNED_ADD
    color *= 1.0 - k;
#else
    color = mix(color, uFogBallColor[i], k);
#endif
  }
  return color;
}

vec3 attunedFog(vec3 color, vec3 worldPos) {
  vec3 ray = worldPos - cameraPosition;
  float dist = max(length(ray), 0.001);
  ray /= dist;
#ifdef ATTUNED_VERTEX
  float screen = 0.5;
#else
  float screen = texture2D(uBrush, gl_FragCoord.xy / 700.0).r;
#endif
  float f = attunedFogAmount(worldPos, dist, screen);
#ifdef ATTUNED_ADD
  color *= 1.0 - f;
#else
  color = mix(color, attunedFogColor(ray, f), f);
#endif
  return attunedFogBalls(color, ray, dist, screen);
}
#endif
`;

/** attuned_depth: 0 behind the scene, rising to 1 over 0.3 m in front of it. */
export const DEPTH = /* glsl */ `
#ifndef ATTUNED_DEPTH
#define ATTUNED_DEPTH
#if defined(ATTUNED_VERTEX) || defined(ATTUNED_HARDWARE_DEPTH)
float attunedDepth() { return 1.0; }
#else
uniform highp sampler2D uSceneDepth;
uniform vec4 uSceneSize;       // width, height in pixels; near and far plane
float attunedEye(float z) { return uSceneSize.z * uSceneSize.w / (uSceneSize.w - z * (uSceneSize.w - uSceneSize.z)); }
float attunedDepth() {
  float scene = texture2D(uSceneDepth, gl_FragCoord.xy / uSceneSize.xy).r;
  return clamp((attunedEye(scene) - attunedEye(gl_FragCoord.z)) / 0.3, 0.0, 1.0);
}
#endif
#endif
`;
