// Reading the valley's ground in shaders.
import { WORLD } from '../../core/constants.js';

/** Exact heights: the same samples and the same triangles as world.groundY. */
export const HEIGHTS = /* glsl */ `
uniform highp sampler2D uHeights;
const float CELL = ${((WORLD.half * 2) / 512).toFixed(8)};
float heightAt(vec2 xz) {
  vec2 g = clamp((xz + ${WORLD.half.toFixed(1)}) / CELL, vec2(0.0), vec2(511.999));
  ivec2 i = ivec2(g);
  vec2 f = g - vec2(i);
  float b = texelFetch(uHeights, i + ivec2(1, 0), 0).r;
  float c = texelFetch(uHeights, i + ivec2(0, 1), 0).r;
  bool near = f.x + f.y <= 1.0;
  float a = texelFetch(uHeights, near ? i : i + ivec2(1, 1), 0).r;
  return near ? a + (b - a) * f.x + (c - a) * f.y : a + (c - a) * (1.0 - f.x) + (b - a) * (1.0 - f.y);
}
`;

/** The colour of the ground, layer by layer, in strokes that keep their size on the screen. */
export const GROUND_PARS = /* glsl */ `
uniform mediump sampler2DArray uLayers;
uniform sampler2D uSurface;
uniform sampler2D uSplatA;
uniform sampler2D uSplatB;
uniform vec3 uHeather;
uniform vec3 uHeatherLight;
uniform vec3 uTrail;
uniform vec3 uPeat;

struct Strokes { vec2 a; vec2 b; float mixB; };

/** Two octaves of the same picture; the coarser one takes over with distance. */
Strokes strokesAt(vec2 xz, float far) {
  float o = max(log2(max(far, 1.0) / 13.0), 0.0);
  float k = floor(o);
  Strokes s;
  float turn = k * 2.1;
  s.a = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * xz * exp2(-k);
  turn += 2.1;
  s.b = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * xz * exp2(-k - 1.0);
  s.mixB = smoothstep(0.35, 1.0, o - k);
  return s;
}
vec3 groundLayer(float layer, Strokes s, vec4 da, vec4 db) {
  vec3 a = textureGrad(uLayers, vec3(s.a * 0.2, layer), da.xy * 0.2, da.zw * 0.2).rgb;
  vec3 b = textureGrad(uLayers, vec3(s.b * 0.2, layer), db.xy * 0.2, db.zw * 0.2).rgb;
  return mix(a, b, s.mixB);
}
`;

export const GROUND_COLOR = /* glsl */ `
  vec2 groundUv = valleyUv(vPaintAt.xz);
  float groundFar = distance(cameraPosition, vPaintAt);
  vec4 surface = texture2D(uSurface, groundUv);
  vec4 splatA = texture2D(uSplatA, groundUv);
  vec4 splatB = texture2D(uSplatB, groundUv);
  vec3 paintNormal = vec3(surface.x * 2.0 - 1.0, 0.0, surface.y * 2.0 - 1.0);
  paintNormal.y = sqrt(max(1.0 - dot(paintNormal.xz, paintNormal.xz), 0.05));

  Strokes strokes = strokesAt(vPaintAt.xz, groundFar);
  float shrink = exp2(-floor(max(log2(max(groundFar, 1.0) / 13.0), 0.0)));
  vec4 da = vec4(dFdx(vPaintAt.xz), dFdy(vPaintAt.xz)) * shrink;
  vec4 db = da * 0.5;
  vec3 paintBrush = mix(textureGrad(uBrush, strokes.a * 0.3, da.xy * 0.3, da.zw * 0.3).rgb,
    textureGrad(uBrush, strokes.b * 0.3, db.xy * 0.3, db.zw * 0.3).rgb, strokes.mixB);
  vec3 broad = texture2D(uBrush, vPaintAt.xz * 0.021).rgb;

  // The two strongest of seven layers; the brush decides who wins at the border.
  float weight[7];
  weight[0] = 0.35;
  weight[1] = splatA.g; weight[2] = splatA.b; weight[3] = splatA.a;
  weight[4] = splatB.r; weight[5] = splatB.g * 1.5; weight[6] = splatB.b * 1.7;
  float first = 0.0; float second = 0.0; int i1 = 0; int i2 = 0;
  for (int i = 0; i < 7; i++) {
    if (weight[i] > first) { second = first; i2 = i1; first = weight[i]; i1 = i; }
    else if (weight[i] > second) { second = weight[i]; i2 = i; }
  }
  vec3 ground = groundLayer(float(i1), strokes, da, db);
  float share = smoothstep(-0.16, 0.16, first - second + (paintBrush.g - 0.5) * 0.3);
  if (share < 0.99 && second > 0.02) ground = mix(groundLayer(float(i2), strokes, da, db), ground, share);

  // Broad dark and light passages, so that a hillside is not one colour.
  ground *= mix(vec3(0.78, 0.74, 0.86), vec3(1.16, 1.1, 0.98), smoothstep(0.32, 0.68, mix(broad.r, 0.5, smoothstep(80.0, 200.0, groundFar)) * 0.6 + paintBrush.g * 0.4));
  ground = mix(ground, uTrail * (0.75 + 0.5 * paintBrush.r), surface.z * smoothstep(0.1, 0.5, surface.z + (paintBrush.g - 0.5) * 0.6) * 0.85);
  float pool = max(splatB.a * 2.0 - 1.0, 0.0);
  ground = mix(ground, uPeat * (0.6 + 0.8 * paintBrush.r), min(splatB.a * 2.0, 1.0) * 0.8);
  float bloom = smoothstep(0.32, 0.5, splatA.r + (paintBrush.g - 0.5) * 0.5);
  ground = mix(ground, mix(uHeather, uHeatherLight, smoothstep(0.52, 0.8, paintBrush.r)) * (0.4 + 0.5 * paintBrush.g), bloom * 0.32);
  // Water stands in the peat; paint.js gives it the colour of the low sky.
  float puddle = smoothstep(0.42, 0.52, pool + (paintBrush.g - 0.5) * 0.3);
  diffuseColor.rgb = ground * (1.0 - 0.45 * smoothstep(0.05, 0.35, pool));
`;
