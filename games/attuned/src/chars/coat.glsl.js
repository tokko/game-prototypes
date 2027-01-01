// GLSL of the coat, of the marks that statuses leave on a body, and of the Ashen. It runs as a patch of
// the paint material: `diffuseColor` holds the painted base colour and `totalEmissiveRadiance` takes light.
// Every pattern sits in the rest pose (`vRest`, metres), so it moves with the body.

const NOISE = /* glsl */ `
vec4 bodyHash(vec3 p) {
  uvec3 u = uvec3(ivec3(floor(p)) + 32768);
  uint n = u.x * 1597334677u ^ u.y * 3812015801u ^ u.z * 2798796415u;
  n = (n ^ (n >> 15)) * 2246822519u;
  uint m = (n ^ (n >> 13)) * 3266489917u;
  return vec4(uvec4(n, m, n ^ (m << 7), m ^ (n >> 5)) & 65535u) / 65535.0;
}
/** Cells of random shape: x distance to the border between two cells, y a random value of the cell. */
vec2 bodyCells(vec3 p) {
  vec3 base = floor(p - 0.5);
  float d1 = 9.0; float d2 = 9.0; float id = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 cell = base + vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1);
    vec4 h = bodyHash(cell);
    vec3 r = cell + 0.15 + h.xyz * 0.7 - p;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h.w; } else if (d < d2) d2 = d;
  }
  return vec2(sqrt(d2) - sqrt(d1), id);
}
vec3 bodyBrush(vec3 at, float scale) { return texture2D(uBodyBrush, vec2(at.x + at.z * 0.7, at.y + at.z * 0.3) * scale).rgb; }
`;

/** What every body can carry: the statuses of ARCHITECTURE.md 8.2 and the dissolving at the end. */
const MARKS = /* glsl */ `
uniform float uChill; uniform float uBurn; uniform float uCharge; uniform float uCracked; uniform float uHollow;
uniform float uSoaked; uniform float uWither; uniform float uSlagged; uniform float uGrey;
uniform float uMute;           // silenced: every light on the body is out, veins and eyes go dark
uniform float uGone;           // 0 whole, 1 dissolved
uniform vec3 uGoneColor;
uniform vec2 uBodySize;        // height, height of the chest
uniform vec3 uBodySun;

void bodyMarks(inout vec3 col, inout vec3 glow, vec3 at, vec3 n, vec3 v, vec3 brush) {
  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.0);
  float t = uBodyTime;
  glow *= 1.0 - uMute;
  if (uSoaked > 0.0) {
    float run = texture2D(uBodyBrush, vec2(at.x * 2.0 + at.z * 2.0, at.y * 0.35 + t * 0.12)).r;
    col *= mix(vec3(1.0), vec3(0.56, 0.62, 0.66), uSoaked);
    vec3 h = normalize(normalize((viewMatrix * vec4(uBodySun, 0.0)).xyz) + v);
    float shine = pow(max(dot(n, h), 0.0), 24.0) + pow(max(dot(n, normalize(vec3(0.2, 0.9, 0.35))), 0.0), 40.0) * 0.8;
    glow += vec3(0.8, 0.95, 0.9) * smoothstep(0.42, 0.6, shine + (run - 0.5) * 0.5) * uSoaked * 0.8;
    glow += vec3(0.05, 0.16, 0.13) * rim * uSoaked;
  }
  if (uChill > 0.0) {
    float line = uBodySize.x * (uChill * 0.78 + smoothstep(0.7, 1.0, uChill));
    float spikes = texture2D(uBodyBrush, vec2((at.x + at.z) * 1.7, at.y * 0.35)).g;
    float rime = smoothstep(0.05, -0.04, at.y - line + (0.5 - spikes) * 0.32);
    vec3 ice = mix(vec3(0.34, 0.58, 0.86), vec3(0.86, 0.96, 1.0), smoothstep(0.25, 0.7, brush.g));
    col = mix(col * mix(vec3(1.0), vec3(0.72, 0.88, 1.12), uChill), ice, rime * 0.9);
    vec4 grain = bodyHash(at * 70.0);
    glow += vec3(0.75, 0.92, 1.0) * rime * (step(0.985, grain.x) * step(0.5, fract(grain.y + t * 0.7)) * 1.4 + rim * 0.25);
  }
  if (uBurn > 0.0) {
    float lick = texture2D(uBodyBrush, vec2((at.x + at.z) * 0.9, at.y * 0.6 - t * 0.55)).r;
    col *= mix(1.0, 0.3, uBurn);
    glow += vec3(1.0, 0.33, 0.05) * uBurn * (rim * (0.9 + 1.5 * lick) + smoothstep(0.74, 0.92, lick) * 0.9);
  }
  if (uCharge > 0.0) {
    float beat = floor(t * 14.0);
    vec2 jump = bodyHash(vec3(beat, 3.0, 7.0)).xy;
    float arc = abs(texture2D(uBodyBrush, vec2(at.x + at.z, at.y) * 0.33 + jump).g - 0.5);
    float flash = step(fract(t / 0.6), 0.14);
    glow += vec3(1.0, 0.85, 0.16) * uCharge * (smoothstep(0.045, 0.012, arc) * 1.9 + rim * (0.45 + 2.6 * flash));
  }
  if (uCracked > 0.0) {
    float torso = smoothstep(0.34, 0.46, at.y / uBodySize.x) * smoothstep(0.5, 0.36, abs(at.x));
    vec2 cell = bodyCells(at * 5.5);
    float seam = smoothstep(0.085, 0.03, cell.x) * torso * uCracked;
    col = mix(col * mix(1.0, 0.72 + 0.4 * cell.y, torso * uCracked), vec3(0.03, 0.02, 0.012), smoothstep(0.17, 0.07, cell.x) * torso * uCracked * 0.8);
    glow += vec3(0.85, 0.52, 0.17) * seam * 1.3;
  }
  if (uSlagged > 0.0) {
    vec2 cell = bodyCells(at * vec3(6.0, 4.5, 6.0) + vec3(0.0, t * 0.05, 0.0));
    col = mix(col, vec3(0.075, 0.03, 0.022) * (0.5 + 1.1 * cell.y), uSlagged * 0.94);
    glow += mix(vec3(0.85, 0.09, 0.02), vec3(1.0, 0.42, 0.06), cell.y) * smoothstep(0.13, 0.02, cell.x) * uSlagged * (1.2 + 0.4 * sin(t * 2.0 + cell.y * 9.0));
  }
  // Grey is ash, not only the loss of colour: white fur has no colour to lose. On dark fur the ash is
  // paler than the coat, and its patches have a light rim, so that the first stacks show there too.
  float value = sqrt(dot(col, vec3(0.3, 0.55, 0.15)));
  float first = min(uWither * 8.0, 1.0);
  float inside = texture2D(uBodyBrush, vec2(at.x + at.z, at.y) * 0.3).r - first * 0.24 - uWither * 0.84;
  float spread = smoothstep(0.05, -0.05, inside) * first;
  float ash = max(uGrey, spread * 0.92);
  float pale = smoothstep(0.42, 0.18, value);
  col = mix(col, vec3(0.195, 0.174, 0.15) * (0.5 + 0.8 * value + 0.35 * pale * spread), ash);
  col = mix(col, vec3(0.4, 0.37, 0.34), smoothstep(0.07, 0.02, abs(inside)) * first * (0.25 + 0.6 * pale));
  glow *= 1.0 - ash * 0.7;
  if (uHollow > 0.0) {
    float d = length(at.xy - vec2(0.0, uBodySize.y));
    float hole = smoothstep(0.155, 0.145, d) * uHollow;
    col = mix(col, vec3(0.002, 0.0, 0.004), hole);
    glow = mix(glow, vec3(0.0), hole) + vec3(0.82, 0.3, 0.98) * uHollow * (smoothstep(0.022, 0.008, abs(d - 0.158)) * 2.2 + smoothstep(0.32, 0.16, d) * step(0.158, d) * 0.22);
  }
  if (uGone > 0.0) {
    float at0 = brush.r * 0.7 + brush.g * 0.3;
    if (at0 < uGone * 1.05) discard;
    glow += uGoneColor * smoothstep(0.1, 0.02, at0 - uGone * 1.05);
  }
}
`;

const COAT = /* glsl */ `
uniform sampler2D uCoatRamp;   // a row per element (frost, fire, storm, stone, void) and the neutral coat
uniform int uFrom; uniform int uTo;
uniform float uFront;          // where the new coat ends, in units of _chest
uniform int uFrontMode;        // the element that spreads
uniform float uAfterglow;      // how bright the border is
uniform float uCadence;
uniform vec2 uDrain;           // the old light on its way from the claws to the chest: place, strength
uniform float uIgnite;         // the new light in the chest
uniform float uMane;           // Fire: the mane flares up
varying vec3 vCoat;            // _chest, _manet, _maneh
#ifdef COAT_MASK
uniform sampler2D uCoatMask;   // veins, iris, fur
uniform vec3 uCoatEye;         // the left eye in the rest pose, x above 0
/** The painted veins run together around the eyes: there the eye itself is the only light. */
vec3 coatMask(vec3 at) {
  vec3 mask = texture2D(uCoatMask, vMapUv).rgb;
  mask.r *= smoothstep(0.045, 0.1, distance(vec3(abs(at.x), at.yz), uCoatEye));
  return mask;
}
#endif

vec3 coatTexel(int column, int row) { return texelFetch(uCoatRamp, ivec2(column, row), 0).rgb; }

float valueOf(vec3 c) { return pow(dot(c, vec3(0.3, 0.59, 0.11)), 0.4545); }

/**
 * The painted value from shadow to highlight, and the same for white fur: there the sun leaves no room
 * above the body colour, so the strokes are taken against what lies around them and drawn harder.
 */
vec2 paintedOf(vec3 raw) {
  float value = valueOf(raw);
  float v = clamp((value - 0.32) / 0.39, 0.0, 1.0);
  return vec2(v, clamp(mix(v, 0.7, 0.6) + (value - valueOf(texture2D(map, vMapUv, 3.5).rgb)) * 7.0, 0.0, 1.0));
}

/** One attunement: colour and own light. */
vec3 coatOf(int e, vec3 raw, vec2 painted, vec3 mask, vec3 at, vec3 n, vec3 view, vec3 brush, inout vec3 glow) {
  float t = uBodyTime;
  float limb = vCoat.x;
  float tip = vCoat.y;
  float v = e == 0 || e == 5 ? painted.y : painted.x;
  vec3 dark = coatTexel(0, e);
  vec3 body = coatTexel(1, e);
  vec3 col = v < 0.55 ? mix(dark, body, v / 0.55) : mix(body, coatTexel(2, e), (v - 0.55) / 0.45);
  vec3 edge = coatTexel(4, e);
  vec3 light = vec3(0.0);
  float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
  float end = tip > 0.0 ? 0.0 : smoothstep(0.62, 0.72, limb + (brush.r - 0.5) * 0.1);
  if (tip > 0.0) {
    vec3 mane = tip < 0.5 ? mix(coatTexel(5, e), coatTexel(6, e), tip * 2.0) : mix(coatTexel(6, e), coatTexel(7, e), tip * 2.0 - 1.0);
    float hot = smoothstep(0.45, 0.95, tip + (brush.r - 0.5) * 0.3);
    col = mix(col, mane * (0.62 + 0.75 * v), smoothstep(0.0, 0.12, tip));
    if (e == 0) light += coatTexel(7, e) * step(0.7, tip) * step(0.8, brush.g) * 0.35;
    if (e == 1) light += mix(coatTexel(6, e), coatTexel(7, e), hot) * hot * (0.55 + 0.35 * sin(t * 9.0 + at.x * 21.0 + at.y * 13.0) + 1.6 * uMane);
    if (e == 2) light += coatTexel(7, e) * hot * (0.4 + 0.6 * step(0.55, bodyHash(vec3(floor(at.xy * 9.0), floor(t * 12.0))).x));
    if (e == 4) light += coatTexel(4, e) * hot * 0.16;
  } else if (end > 0.0) {
    vec3 far = coatTexel(3, e) * (0.6 + 0.8 * v);
    if (e == 0) {
      vec4 grain = bodyHash(at * 85.0);
      light += vec3(0.8, 0.95, 1.0) * step(0.985, grain.x) * step(0.45, fract(grain.y + t * 0.4 + rim)) * end;
    } else if (e == 1) {
      vec2 cell = bodyCells(at * 13.0);
      light += edge * smoothstep(0.1, 0.02, cell.x) * smoothstep(0.35, 0.8, brush.g) * end * (0.9 + 0.4 * sin(t * 3.0 + cell.y * 12.0));
    } else if (e == 2) {
      float arc = abs(texture2D(uBodyBrush, vec2(at.x + at.z, at.y) * 0.5 + bodyHash(vec3(floor(t * 9.0), 1.0, 5.0)).xy).r - 0.5);
      light += edge * smoothstep(0.03, 0.008, arc) * end * 1.2;
    } else if (e == 3) {
      vec2 cell = bodyCells(at * 9.0);
      far *= 0.7 + 0.6 * cell.y;
      far = mix(far, dark * 0.4, smoothstep(0.16, 0.08, cell.x));
      light += edge * smoothstep(0.07, 0.025, cell.x) * end * 0.55;
    } else if (e == 4) {
      light += edge * smoothstep(0.35, 0.8, rim) * end * 0.9;
    }
    col = mix(col, far, end * 0.92);
  }
  if (e == 4) light += edge * smoothstep(0.55, 0.95, rim) * 0.35;

  vec3 veins = coatTexel(9, e);
  float pulse = e == 0 ? 0.8 : e == 1 ? 1.3 + 0.5 * sin(t * 6.283) : e == 2 ? 0.3 + 1.25 * step(0.62, fract(limb * 2.3 - floor(t / 0.3) * 0.37))
    : e == 3 ? 0.5 : e == 4 ? 0.7 + 0.7 * sin(limb * 14.0 + t * 4.0) : 0.35;
  vec3 spent = col * 0.4;
  col = mix(col, mix(veins * 0.7, spent, uMute * 0.9), mask.r);
  light += veins * mask.r * pulse;
  vec3 eyes = coatTexel(8, e);
  float gaze = e == 0 ? 1.5 : e == 1 ? 1.6 : e == 2 ? 1.2 + step(0.5, fract(sin(floor(t * 11.0)) * 43.7)) : e == 3 ? 0.8 : e == 4 ? 1.8 : 0.3;
  col = mix(col, mix(eyes, spent, uMute * 0.9), mask.g);
  light += eyes * mask.g * gaze;

  // Claws, nose, pads and teeth keep their own colour, a little towards the coat's shadow.
  float fur = max(mask.b, max(mask.r, mask.g));
  glow += light * fur;
  return mix(mix(raw, dark, 0.25), col, fur);
}

const vec3 STEP_COLORS[5] = vec3[5](vec3(0.323, 0.658, 1.0), vec3(1.0, 0.323, 0.027), vec3(1.0, 0.815, 0.068), vec3(0.815, 0.553, 0.202), vec3(0.638, 0.078, 0.791));

/** The steps of Cadence: tiers of the mane from the nape to the crown, streaks on spine and forearms. */
void cadence(inout vec3 col, inout vec3 glow, vec3 at, vec3 brush) {
  if (vCoat.y > 0.0) {
    float tier = clamp(floor(vCoat.z), 0.0, 4.0);
    float lit = clamp(uCadence - tier, 0.0, 1.0) * step(vCoat.y, (uCadence - tier) * 1.02);
    float t = smoothstep(0.18, 0.75, vCoat.y + (brush.r - 0.5) * 0.25);
    vec3 tint = STEP_COLORS[int(tier)];
    if (uTo == 0) col = mix(col, col * 0.18, lit * smoothstep(0.34, 0.2, vCoat.y) * smoothstep(0.02, 0.1, vCoat.y));
    col = mix(col, tint, lit * t);
    glow = mix(glow, tint * 1.2 * t, lit * smoothstep(0.1, 0.5, t));
  } else {
    float back = step(at.z, 0.02) * step(1.15, at.y) * step(at.y, 1.85) * step(abs(at.x), 0.2);
    float arm = step(0.46, abs(at.x));
    float across = back > 0.0 ? at.x : arm > 0.0 ? at.z + 0.03 : 9.0;
    float lane = floor(across / 0.022 + 2.5);
    if (lane >= 0.0 && lane < 5.0 && lane < uCadence) {
      float line = smoothstep(0.007, 0.003, abs(across - (lane - 2.0) * 0.022)) * smoothstep(0.25, 0.5, brush.r);
      glow += STEP_COLORS[int(lane)] * line * 1.1;
    }
  }
  if (uCadence > 4.9) {
    float run = fract(uBodyTime / 1.5) * 1.7 - 0.2;
    float d = abs(vCoat.x - run);
    glow += STEP_COLORS[int(mod(floor(uBodyTime / 0.3), 5.0))] * smoothstep(0.12, 0.0, d) * 0.5;
  }
}

/** The coat of this fragment, old and new, with the front between them. */
vec3 wolfCoat(vec3 raw, vec3 mask, vec3 at, vec3 n, vec3 view, vec3 brush, inout vec3 glow) {
  vec2 painted = paintedOf(raw);
  float limb = vCoat.x;
  // How the border runs is the element's: a hard line, tongues, lightning, plates that flip, ink.
  float rough = (brush.r - 0.5) * 0.06;
  if (uFrontMode == 1) rough = (texture2D(uBodyBrush, vec2(at.x + at.z, at.y - uBodyTime * 0.4) * 0.8).r - 0.5) * 0.14;
  else if (uFrontMode == 2) rough = (abs(fract((at.x + at.y * 1.7 + at.z) * 7.0) - 0.5) - 0.25) * 0.14;
  else if (uFrontMode == 3) rough = (bodyCells(at * 8.0).y - 0.5) * 0.2;
  else if (uFrontMode == 4) rough = (texture2D(uBodyBrush, vec2(at.x + at.z, at.y) * 0.45).g - 0.5) * 0.2;
  float ahead = limb + rough - uFront;
  float px = fwidth(limb);
  float old = smoothstep(-min(0.03, px * 3.0 + 0.004), 0.0, ahead);
  vec3 col = vec3(0.0);
  vec3 mine = vec3(0.0);
  if (old < 0.999) {
    vec3 own = vec3(0.0);
    col += coatOf(uTo, raw, painted, mask, at, n, view, brush, own) * (1.0 - old);
    mine += own * (1.0 - old);
  }
  if (old > 0.001) {
    vec3 own = vec3(0.0);
    vec3 was = coatOf(uFrom, raw, painted, mask, at, n, view, brush, own);
    if (uFrontMode == 1) {
      float charred = smoothstep(0.16, 0.0, ahead) * step(0.001, uAfterglow);
      was = mix(was, vec3(0.012, 0.007, 0.006), charred * 0.85);
      own *= 1.0 - charred;
    }
    col += was * old;
    mine += own * old;
  }
  if (uDrain.y > 0.0) {
    // The old light runs up the arms; the fur under it is the sheet's: white, crimson veins, rose eyes.
    float light = limb - uDrain.x;
    float white = smoothstep(-0.03, 0.03, light) * smoothstep(0.62, 0.4, light) * uDrain.y;
    vec3 own = vec3(0.0);
    col = mix(col, coatOf(5, raw, painted, mask, at, n, view, brush, own), white);
    mine = mix(mine, own, white) + coatTexel(4, uFrom) * smoothstep(0.07, 0.0, abs(light)) * 1.6 * uDrain.y;
  }
  float wide = max(0.034, px * 1.6);
  float border = smoothstep(wide, wide * 0.45, abs(ahead + 0.012)) * uAfterglow;
  vec3 edge = coatTexel(4, uTo);
  if (uFrontMode == 0) border *= 0.75 + 0.9 * step(0.8, bodyHash(at * 60.0 + floor(uBodyTime * 20.0)).x);
  if (uFrontMode == 4) {
    float behind = smoothstep(-0.34, -0.04, ahead) * step(ahead, 0.0) * uAfterglow;
    mine += vec3(0.9, 0.85, 1.0) * step(0.988, bodyHash(at * 55.0).x) * behind * 2.2;
    col = mix(col, vec3(0.004, 0.001, 0.008), smoothstep(0.1, 0.0, abs(ahead - 0.05)) * uAfterglow);
  }
  mine += edge * border * 2.0;
  mine += edge * uIgnite * (exp(-limb * limb * 60.0) * 0.9 + mask.r * exp(-limb * 3.5) * 1.5);
  glow += mine;
  return col;
}
`;

const GLYPH = /* glsl */ `
uniform int uGlyph;
uniform vec4 uGlyphAt;         // on the kilt in the rest pose: x, y, z, radius
varying float vGem;

float barOf(vec2 p, vec2 a, vec2 b, float w) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)) - w;
}
/** The glyphs of VISUAL.md 11.4 as distances in a disc of radius 1. */
float glyphOf(int e, vec2 p) {
  float d = 0.0;
  if (e == 0) {
    float a = atan(p.x, p.y);
    float s = floor(a / 1.0472 + 0.5) * 1.0472;
    vec2 q = vec2(p.x * cos(s) - p.y * sin(s), p.x * sin(s) + p.y * cos(s));
    q.x = abs(q.x);
    d = min(barOf(q, vec2(0.0), vec2(0.0, 0.92), 0.06), barOf(q, vec2(0.0, 0.5), vec2(0.24, 0.74), 0.055));
  } else if (e == 1) {
    vec2 q = vec2(p.x + 0.16 * sin(p.y * 3.2), p.y + 0.25);
    float drop = length(vec2(q.x * (1.0 + max(q.y, 0.0) * 1.5), q.y * 0.72)) - 0.58;
    float tongue = length(vec2(q.x * (1.0 + max(q.y + 0.2, 0.0) * 2.0), (q.y + 0.2) * 0.8)) - 0.24;
    d = max(drop, -tongue);
  } else if (e == 2) {
    d = min(barOf(p, vec2(0.22, 0.92), vec2(-0.2, 0.12), 0.09), barOf(p, vec2(-0.2, 0.12), vec2(0.2, 0.06), 0.09));
    d = min(d, barOf(p, vec2(0.2, 0.06), vec2(-0.16, -0.9), 0.08));
    d = min(d, barOf(p, vec2(0.06, -0.3), vec2(0.42, -0.62), 0.06));
  } else if (e == 3) {
    float a = atan(p.x, p.y);
    float s = floor(a / 1.2566 + 0.5) * 1.2566;
    d = max(length(p) * cos(a - s) - 0.7, 0.07 - abs(p.y + 0.05));
  } else {
    d = min(abs(length(p) - 0.78) - 0.09, length(p - vec2(0.14, -0.12)) - 0.36);
  }
  return d;
}
void wolfGear(inout vec3 col, inout vec3 glow, vec3 at, vec3 brush) {
  vec3 light = coatTexel(4, uGlyph);
  vec2 p = (at.xy - uGlyphAt.xy) / uGlyphAt.w;
  float r = length(p);
  if (r < 1.45 && abs(at.z - uGlyphAt.z) < 0.06) {
    col = mix(col, vec3(0.022, 0.018, 0.024) * (0.7 + 0.6 * brush.r), smoothstep(1.4, 1.1, r));
    float d = glyphOf(uGlyph, p);
    float w = max(fwidth(p.x), 0.02);
    glow += light * (smoothstep(w, -w, d) * 1.5 + smoothstep(0.35, 0.0, d) * 0.18);
  }
  col = mix(col, light * 0.6, vGem * 0.8);
  glow += light * vGem * (0.7 + 0.5 * brush.g);
}
`;

const ASHEN = /* glsl */ `
uniform vec3 uCast;            // the light of the caster's element, crimson for the others
uniform vec3 uCloth;           // its cloth
uniform float uTell;           // 0..1 up to the blow
varying vec2 vAshen;           // _glow, _sash

void ashenDress(inout vec3 col, inout vec3 glow, vec3 at, vec3 n, vec3 view, vec3 brush) {
  float value = pow(dot(col, vec3(0.3, 0.59, 0.11)), 0.4545);
#ifndef ASHEN_ROBE
  col = mix(col, uCloth * (0.45 + 1.1 * value), vAshen.y);
#endif
  float core = smoothstep(0.35, 0.95, vAshen.x);
  col = mix(col, uCast * 0.5, core);
  glow += uCast * core * (1.1 + 0.25 * sin(uBodyTime * 2.4 + at.y * 5.0) + 2.4 * uTell * uTell);
#ifdef ASHEN_WEAPON
  // The blow announces itself: a crimson light runs along the edge.
  float along = at.y * 1.15 + 0.3;
  float rim = 1.0 - clamp(abs(dot(n, view)), 0.0, 1.0);
  float run = smoothstep(0.22, 0.0, abs(along - uTell * 1.1)) + uTell * 0.35;
  glow += vec3(0.95, 0.06, 0.08) * run * step(0.01, uTell) * (0.35 + rim) * 1.6 * (1.0 - core);
#endif
}

#ifdef ASHEN_ROBE
uniform float uAllCoats;       // the last phase: the robe carries all five colours in wandering bands
void sornRobe(inout vec3 col, inout vec3 glow, vec3 at, vec3 n, vec3 view, vec3 brush) {
  vec3 fur = vec3(0.0, 0.0, 1.0);
  vec3 own = vec3(0.0);
  vec3 robe = wolfCoat(col, fur, at, n, view, brush, own);
  if (uAllCoats > 0.0) {
    float band = at.y * 3.2 + (brush.r - 0.5) * 0.9 + sin(at.x * 5.0 + at.z * 4.0) * 0.35 - uBodyTime * 0.35;
    vec3 lit = vec3(0.0);
    robe = mix(robe, coatOf(int(mod(floor(band), 5.0)), col, paintedOf(col), fur, at, n, view, brush, lit), uAllCoats);
    own = mix(own, lit, uAllCoats);
  }
  col = mix(col, robe, vAshen.y);
  glow += own * vAshen.y;
  ashenDress(col, glow, at, n, view, brush);
}
#endif
`;

/** Borran: what glows under black-brown hide, in scars, ribs and horns, when he draws on his fire. */
const MOLTEN = /* glsl */ `
uniform float uEmber;          // embers in hide, scars and horns
uniform float uFurnace;        // the chest from inside, between the ribs
uniform float uHornHeat;       // horns from the tips down, to white
#ifndef MOLTEN_HAIR
uniform sampler2D uEmberMap;   // what the painter lit: mouth and charms
#endif

/** 0 at the root of a horn, 1 at its tip, below 0 elsewhere. His right horn is a crescent, the left lies level. */
float hornAt(vec3 at) {
  float out_ = abs(at.x);
  if (out_ < 0.17 || at.y < (out_ < 0.34 ? 2.4 : 2.33)) return -1.0;
  if (at.x > 0.0) return (out_ - 0.17) / 0.43;
  return mix((out_ - 0.17) * 1.5, 0.5 + (at.y - 2.53) * 2.27, smoothstep(2.5, 2.58, at.y));
}

void moltenHide(inout vec3 col, inout vec3 glow, vec3 at, vec3 n, vec3 view, vec3 brush) {
  float t = uBodyTime;
  float flicker = 0.8 + 0.2 * sin(t * 7.0 + at.y * 9.0 + at.x * 5.0);
  vec3 low = vec3(0.75, 0.07, 0.012);
  vec3 high = vec3(1.0, 0.4, 0.07);
#ifdef MOLTEN_HAIR
  float spark = step(0.965, bodyHash(at * 60.0 + vec3(0.0, -floor(t * 5.0), 0.0)).x);
  glow += mix(low, high, brush.g) * uEmber * (spark * 0.9 + smoothstep(0.62, 0.85, brush.r) * 0.35 * flicker);
#else
  glow += texture2D(uEmberMap, vMapUv).rgb * (0.8 + 1.6 * uEmber);
  float horn = hornAt(at);
  if (horn >= 0.0) {
    float hot = smoothstep(1.05 - uHornHeat * 1.15, 1.25 - uHornHeat * 0.7, horn) * step(0.01, uHornHeat);
    float vein = smoothstep(0.1, 0.02, bodyCells(at * vec3(15.0, 15.0, 15.0)).x) * uEmber * smoothstep(-0.2, 0.9, horn);
    glow += mix(low, high, horn) * vein * 1.1 * flicker + mix(high, vec3(1.0, 0.86, 0.62), hot) * hot * 1.7;
    return;
  }
  float red = (col.r - max(col.g, col.b)) / (col.r + 0.03);
  if (distance(vec3(abs(at.x), at.yz), vec3(0.08, 2.355, 0.28)) < 0.035) {
    glow += high * smoothstep(0.45, 0.7, red) * (1.1 + 1.2 * uEmber);
    return;
  }
#ifdef MOLTEN_ALL
  // One mesh for hide and cloth: kilt and wraps stay dark.
  float bare = step(1.36, at.y) * step(abs(at.x), 0.66);
#else
  float bare = 1.0;
#endif
  // The painter left the hide grey in the light; his sheet is black-brown.
  col *= mix(vec3(1.0), vec3(0.74, 0.62, 0.53), (1.0 - smoothstep(0.27, 0.42, red)) * step(0.3, at.y));
  float scar = smoothstep(0.28, 0.43, red) * bare;
  float field = smoothstep(0.36, 0.7, texture2D(uBodyBrush, vec2(at.x + at.z * 0.8, at.y - t * 0.02) * 0.55).r);
  float seam = smoothstep(0.11, 0.015, bodyCells(at * 9.0).x) * field * bare * uEmber;
  col *= 1.0 - 0.45 * seam;
  glow += mix(low, high, scar) * scar * (0.18 + 1.1 * uEmber) * flicker + mix(low, high, field * uEmber) * seam * flicker;
  if (uFurnace > 0.01 && at.z > 0.0) {
    vec2 d = vec2(at.x / 0.3, (at.y - 1.83) / 0.27);
    float door = smoothstep(1.0, 0.25, length(d)) * smoothstep(0.02, 0.14, at.z) * bare;
    float rib = smoothstep(-0.15, 0.55, sin((at.y + abs(at.x) * 0.35) * 62.0 + (brush.r - 0.5) * 2.0));
    glow += mix(low, high, door) * door * (0.25 + 1.3 * rib) * uFurnace * flicker;
  }
#endif
}
`;

const PARS = /* glsl */ `
uniform float uBodyTime;
uniform sampler2D uBodyBrush;
varying vec3 vRest;
${NOISE}${MARKS}`;

const START = /* glsl */ `
{
  vec3 bodyN = normalize(vNormal);
  vec3 bodyV = normalize(vViewPosition);
  vec3 bodyB = bodyBrush(vRest, 1.1);
  vec3 bodyGlow = vec3(0.0);
  vec3 bodyColor = max(diffuseColor.rgb, 0.0);   // vertex colours run below black at the edges under MSAA
`;
const END = /* glsl */ `
  bodyMarks(bodyColor, bodyGlow, vRest, bodyN, bodyV, bodyB);
  diffuseColor.rgb = bodyColor;
  totalEmissiveRadiance += bodyGlow;
}
`;

const VARIANTS = {
  /** Any body: only the marks. `glowMap` keeps an emission texture alive. */
  body: { pars: '', step: '' },
  /** Ysra: her textures are so dark that green scales and violet cloth would both turn black in the dusk. */
  scales: {
    pars: '',
    step: `float dark = dot(bodyColor, vec3(0.3, 0.59, 0.11));
  bodyColor = max(mix(vec3(dark), bodyColor, 1.15), 0.0) * (1.2 + 0.8 * (1.0 - smoothstep(0.0, 0.1, dark)));
  float graze = 1.0 - clamp(dot(bodyN, bodyV), 0.0, 1.0);
  bodyColor += vec3(0.05, 0.03, 0.08) * graze * graze;`,
  },
  skin: {
    pars: `#define COAT_MASK\n${COAT}`, coat: true, tuck: true,
    step: 'bodyColor = wolfCoat(bodyColor, coatMask(vRest), vRest, bodyN, bodyV, bodyB, bodyGlow);',
  },
  hair: { pars: COAT, coat: true, step: 'bodyColor = wolfCoat(bodyColor, vec3(0.0, 0.0, 1.0), vRest, bodyN, bodyV, bodyB, bodyGlow);' },
  gear: { pars: `${COAT}${GLYPH}`, coat: true, gem: true, plain: true, step: 'wolfGear(bodyColor, bodyGlow, vRest, bodyB);' },
  all: {
    pars: `#define COAT_MASK\n${COAT}${GLYPH}`, coat: true, gem: true,
    step: `vec3 mask = coatMask(vRest);
  if (mask.r + mask.g + mask.b > 0.02) bodyColor = wolfCoat(bodyColor, mask, vRest, bodyN, bodyV, bodyB, bodyGlow);
  wolfGear(bodyColor, bodyGlow, vRest, bodyB);`,
  },
  robe: { pars: `#define ASHEN_ROBE\n${COAT}${ASHEN}`, coat: true, ashen: true, step: 'sornRobe(bodyColor, bodyGlow, vRest, bodyN, bodyV, bodyB);' },
  molten: { pars: MOLTEN, step: 'moltenHide(bodyColor, bodyGlow, vRest, bodyN, bodyV, bodyB);' },
  moltenHair: { pars: `#define MOLTEN_HAIR\n${MOLTEN}`, step: 'moltenHide(bodyColor, bodyGlow, vRest, bodyN, bodyV, bodyB);' },
  moltenGear: { pars: 'uniform float uEmber;\nuniform sampler2D uEmberMap;', step: 'bodyGlow += texture2D(uEmberMap, vMapUv).rgb * (0.7 + 1.6 * uEmber);' },
  moltenAll: { pars: `#define MOLTEN_ALL\n${MOLTEN}`, step: 'moltenHide(bodyColor, bodyGlow, vRest, bodyN, bodyV, bodyB);' },
  ashen: { pars: ASHEN, ashen: true, step: 'ashenDress(bodyColor, bodyGlow, vRest, bodyN, bodyV, bodyB);' },
  weapon: { pars: `#define ASHEN_WEAPON\n${ASHEN}`, ashen: true, step: 'ashenDress(bodyColor, bodyGlow, vRest, bodyN, bodyV, bodyB);' },
};

/** The four pieces of code that `makePaint` takes as a patch. */
export function patchCode(variant) {
  const { pars, step, coat, ashen, gem, plain, tuck } = VARIANTS[variant];
  const steps = coat && !plain ? `${step}\n  if (uCadence > 0.0) cadence(bodyColor, bodyGlow, vRest, bodyB);` : step;
  return {
    vertexPars: `varying vec3 vRest;
${coat ? 'attribute float _chest;\nattribute float _manet;\nattribute float _maneh;\nvarying vec3 vCoat;\nuniform float uStand;' : ''}
${tuck ? 'uniform vec3 uTuck;         // under the clothes, from and to a height: how far the body draws in' : ''}
${gem ? 'attribute float gem;\nvarying float vGem;' : ''}
${ashen ? 'attribute float _glow;\nattribute float _sash;\nvarying vec2 vAshen;' : ''}`,
    vertex: `vRest = position;
${coat ? 'vCoat = vec3(_chest, _manet, _maneh);\ntransformed += (vec3(0.0, 0.05, 0.0) + normal * 0.03) * uStand * _manet;' : ''}
${tuck ? 'transformed -= normal * uTuck.z * smoothstep(uTuck.x - 0.08, uTuck.x + 0.04, position.y) * smoothstep(uTuck.y + 0.04, uTuck.y - 0.04, position.y) * smoothstep(0.45, 0.38, abs(position.x));' : ''}
${gem ? 'vGem = gem;' : ''}
${ashen ? 'vAshen = vec2(_glow, _sash);' : ''}`,
    fragmentPars: `${PARS}\n${pars}`,
    fragment: `${START}  ${steps}\n${END}`,
  };
}
