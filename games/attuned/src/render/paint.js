// makePaint: MeshStandardMaterial with its lighting replaced by the painted bands. makeFx: a shader
// for light and smoke with the shared fog and depth chunks.
import * as THREE from 'three';
import { BRUSH, SHADE, WIND } from './chunks/shade.js';
import { DEPTH, FOG } from './chunks/fog.js';

const VERTEX_PARS = /* glsl */ `
varying vec3 vPaintAt;         // in the world
varying vec3 vPaintBody;       // where the brush sticks: the world, or the body of whoever moves
varying vec3 vPaintFace;
#ifdef PAINT_UV
varying vec2 vPaintUv;
#endif
${WIND}
`;

const VERTEX_WIND = /* glsl */ `
#ifdef PAINT_WIND
  {
    vec3 swayed = transformed;
#ifdef USE_INSTANCING
    vec3 foot = instanceMatrix[3].xyz;
    vec3 side = vec3(length(instanceMatrix[0].xyz));
#else
    vec3 foot = modelMatrix[3].xyz;
    vec3 side = vec3(1.0);
#endif
    float lift = max(position.y, 0.0);
    vec2 push = windOffset(foot.xz, fract(foot.x * 0.37 + foot.z * 0.73)) * lift * lift * PAINT_WIND;
#ifdef USE_INSTANCING
    transformed += (vec4(push.x, 0.0, push.y, 0.0) * instanceMatrix).xyz / (side * side);
#else
    transformed += (vec4(push.x, 0.0, push.y, 0.0) * modelMatrix).xyz;
#endif
  }
#endif
`;

const VERTEX_END = /* glsl */ `
#ifdef PAINT_UV
  vPaintUv = uv;
#endif
  {
    vec4 at = vec4(transformed, 1.0);
    vec3 face = objectNormal;
#ifdef USE_INSTANCING
    at = instanceMatrix * at;
    face = mat3(instanceMatrix) * face;
#endif
    vPaintAt = (modelMatrix * at).xyz;
#ifdef PAINT_MOVES
    vPaintBody = position;
    vPaintFace = normal;
#else
    vPaintBody = vPaintAt;
    vPaintFace = mat3(modelMatrix) * face;
#endif
  }
`;

const FRAGMENT_PARS = /* glsl */ `
varying vec3 vPaintAt;
varying vec3 vPaintBody;
varying vec3 vPaintFace;
uniform float uPaintId;
uniform vec3 uEyeLine;
uniform float uTime;
uniform float uWetness;
uniform float uSunward;
#ifdef PAINT_UV
varying vec2 vPaintUv;         // three has its own only where there is a plain map
#define PAINT_AT vPaintUv
#else
#define PAINT_AT vMapUv
#endif
#ifdef PAINT_TRIPLANAR
uniform sampler2D uPaintMap;
uniform float uPaintTile;
#endif
#ifdef PAINT_ORM
uniform sampler2D uOrm;
#endif
#ifdef PAINT_GLOW
uniform vec3 uGlow;
#endif
${FOG}
${SHADE}
${BRUSH}
`;

// What is between the camera and the one it follows breaks up into brush marks. Leaves leave a clear tunnel,
// wide enough for those beside him; stone and figures of the party keep a part of themselves.
const FRAGMENT_FADE = /* glsl */ `
  {
    vec3 sight = uEyeLine - cameraPosition;
    vec3 from = vPaintAt - cameraPosition;
    float along = dot(from, sight) / dot(sight, sight);
    float off = length(from - sight * along);
    float keep = 1.0;
    if (uPaintId > 0.75) {
#ifdef PAINT_FOLIAGE
      // Plants at his feet stay: only what hangs or stands higher is in the way.
      float high = smoothstep(-1.1, -0.3, vPaintAt.y - uEyeLine.y);
      float reach = mix(0.9, 3.2, high);
      float least = 0.3 * (1.0 - high);
      if (along > 0.0 && along < 0.95) keep = mix(least, 1.0, smoothstep(reach * 0.75, reach, off));
      keep = min(keep, mix(least, 1.0, smoothstep(3.0, 5.0, length(from))));
#else
      float reach = mix(0.9, 2.0, smoothstep(-0.4, 0.6, vPaintAt.y - uEyeLine.y));
      if (along > 0.0 && along < 0.85) keep = 0.3 + 0.7 * smoothstep(reach * 0.5, reach, off);
      keep = min(keep, 0.25 + 0.75 * smoothstep(2.5, 5.0, length(from)));
#endif
    } else if (along > 0.0 && along < 0.8) keep = 0.42 + 0.58 * smoothstep(0.45, 0.9, off);
    if (keep < 1.0 && texture2D(uBrush, gl_FragCoord.xy / 180.0).g > keep) discard;
  }
`;

const FRAGMENT_ALBEDO = /* glsl */ `
#ifdef PAINT_TRIPLANAR
  vec3 paintAlbedo = albedoOn(uPaintMap, vPaintBody, normalize(vPaintFace), uPaintTile);
  diffuseColor.rgb *= paintAlbedo;
#endif
`;

const FRAGMENT_LIGHT = /* glsl */ `
#ifdef PAINT_FOLIAGE
  normal = normalize(vNormal);
#endif
#ifdef PAINT_BRUSH_OWN
  vec3 paintN = normalize(paintNormal);
#else
  vec3 paintN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
#endif
  vec3 paintV = normalize(cameraPosition - vPaintAt);
  float paintFar = distance(cameraPosition, vPaintAt);
#ifdef PAINT_BRUSH_OWN
  vec3 brush = paintBrush;
#else
  vec3 paintFace = normalize(vPaintFace);
#ifdef PAINT_MOVES
  vec3 brush = brushOn(vPaintBody, paintFace, 0.8);
#else
  vec3 brush = brushOn(vPaintBody, paintFace, 0.4);
#endif
#endif
  float ao = 1.0;
#ifdef PAINT_ORM
  vec3 orm = texture2D(uOrm, PAINT_AT).rgb;
  ao = orm.r;
#endif
#ifdef PAINT_SNOW
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.79, 0.77, 0.85), smoothstep(0.62, 0.7, paintN.y + (brush.r - 0.5) * 0.35));
#endif
#ifdef PAINT_TERRAIN
  float shadow = groundSun(vPaintAt.xz);
#else
  float above = max(vPaintAt.y - texture2D(uGroundMap, valleyUv(vPaintAt.xz)).r, 0.0);
#if defined(PAINT_FOLIAGE)
  float shadow = bakedSun(vPaintAt.xz, above, 2.5);
#elif defined(PAINT_CHARACTER)
  float shadow = bakedSun(vPaintAt.xz, above, 6.0);
#else
  float shadow = bakedSun(vPaintAt.xz, above, 0.0);
#endif
#endif
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if (receiveShadow) {
    DirectionalLightShadow sunCast = directionalLightShadows[0];
    shadow *= getShadow(directionalShadowMap[0], sunCast.shadowMapSize, sunCast.shadowIntensity, sunCast.shadowBias, sunCast.shadowRadius, vDirectionalShadowCoord[0]);
  }
#endif
  shadow = mix(shadow, 1.0, uLightDir.w);
  float lit = (dot(paintN, uLightDir.xyz) * 0.5 + 0.5) * shadow;
  float tone = lit + (brush.r - 0.5) * 0.2;
  float bandEdge = clamp(fwidth(tone) * 0.7, 0.0175, 0.12);
  vec3 paintBase = diffuseColor.rgb * (1.0 + (brush.g - 0.5) * 0.16);
  vec3 tint = bandTint(tone, bandEdge);
  tint *= mix(1.0, ao, 1.0 - smoothstep(0.25, 0.35, tone));
  vec3 outgoingLight = paintBase * (tint + ambientTint(paintN.y) * ao + pointTint(vPaintAt, paintN));
#ifndef PAINT_TERRAIN
  float rim = pow(1.0 - clamp(dot(paintN, paintV), 0.0, 1.0), 3.0 - uSunward);
#ifdef PAINT_CHARACTER
  // Against the sun a figure is a dark shape with a burning edge.
  outgoingLight *= 1.0 - 0.5 * uSunward * (1.0 - rim);
  outgoingLight += mix(uRimColor, uSunColor, max(smoothstep(0.45, 0.6, tone), uSunward)) * rim * mix(0.3, 0.8, uSunward)
    * (0.4 + 0.6 * step(0.35, brush.r)) * (0.25 + paintBase);
#ifndef PAINT_CONTOUR
  outgoingLight = mix(outgoingLight, vec3(0.011, 0.0075, 0.019), pow(1.0 - clamp(dot(paintN, paintV), 0.0, 1.0), 4.0) * 0.5 * (1.0 - lit));
#endif
#elif !defined(PAINT_FOLIAGE)
  outgoingLight += mix(uRimColor, uSunColor, smoothstep(0.45, 0.6, tone)) * rim * 0.12 * paintBase * 4.0;
#endif
#endif
#ifdef PAINT_BRUSH_OWN
  outgoingLight = mix(outgoingLight, uFogFar * (0.75 + 0.7 * smoothstep(0.35, 0.75, paintBrush.r)), puddle * 0.9);
#endif
#ifdef PAINT_WET
  {
    float shine = pow(max(dot(paintN, normalize(uSunDir + paintV)), 0.0), 64.0);
    outgoingLight += uSunColor * step(0.9, shine + (brush.r - 0.5) * 0.5) * shadow * 0.8;
  }
#endif
#ifndef PAINT_CHARACTER
#ifdef PAINT_LANDMARK
  outgoingLight = worldGrade(outgoingLight, 0.0);
#else
  outgoingLight = worldGrade(outgoingLight, drained(vPaintAt.xz));
#endif
#endif
#ifdef PAINT_GLOW
  outgoingLight += uGlow * PAINT_GLOW;
#endif
  outgoingLight += totalEmissiveRadiance;
  vec3 paintClear = outgoingLight;
  outgoingLight = attunedFog(outgoingLight, vPaintAt);
#ifdef PAINT_LANDMARK
  // What the player steers by shows through the haze, but not through a fog bank.
  outgoingLight = mix(outgoingLight, attunedFogBalls(paintClear, -paintV, paintFar, 0.5), 0.5);
#endif
`;

const FRAGMENT_END = /* glsl */ `
#ifdef OPAQUE
#ifdef PAINT_LOW
  gl_FragColor.a = 1.0;            // straight to the canvas, which the page shows through where alpha is less
#else
  gl_FragColor.a = uPaintId;
#endif
#endif
`;

const between = (text, from, to, by) => {
  const a = text.indexOf(from);
  const b = text.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`paint: ${from} not found in the standard shader`);
  return text.slice(0, a) + by + text.slice(b);
};

/** Does this object hang below a root that counts as a character? */
function isCharacter(object) {
  for (let o = object; o; o = o.parent) if (o.userData.share === 'characters') return true;
  return false;
}

export function createPaint({ PAINT, tier }) {
  const materials = new Set();
  let low = tier.post === 'none';
  let contour = tier.post === 'full';

  function keep(material) {
    materials.add(material);
    material.addEventListener('dispose', () => materials.delete(material));
    return material;
  }

  function tierDefines(material) {
    const names = material.isShaderMaterial ? [['ATTUNED_HARDWARE_DEPTH', low]] : [['PAINT_LOW', low], ['PAINT_CONTOUR', contour]];
    for (const [name, on] of names) {
      if (on) material.defines[name] = '';
      else delete material.defines[name];
    }
  }

  function makePaint({
    map = null, orm = null, normal = null, alphaTest = false, fur = false, wet = false, wind = false, snow = false,
    terrain = false, triplanar = false, vertexColor = false, rigid = false, twoSided = false, glow = null, patch = null,
  } = {}) {
    if (glow?.channel && !orm && !map) throw new Error('makePaint: glow.channel names a channel of orm or map, and there is neither');
    const material = new THREE.MeshStandardMaterial({
      map: triplanar ? null : map,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      vertexColors: vertexColor,
      roughness: 1,
      metalness: 0,
      alphaTest: alphaTest ? 0.5 : 0,
      side: twoSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    const flags = {
      PAINT_ORM: orm && '', PAINT_UV: orm && (triplanar || !map) && '', PAINT_FUR: fur && '', PAINT_WET: wet && '', PAINT_SNOW: snow && '', PAINT_TERRAIN: terrain && '',
      PAINT_WIND: wind && (wind === true ? '0.12' : wind.toFixed(3)),
      PAINT_TRIPLANAR: triplanar && '', PAINT_RIGID: rigid && '', PAINT_FOLIAGE: twoSided && alphaTest && !fur && '',
      PAINT_GLOW: glow && (glow.channel ? `${orm ? 'orm' : triplanar ? 'paintAlbedo' : 'sampledDiffuseColor'}.${glow.channel}` : '1.0'),
    };
    for (const [name, v] of Object.entries(flags)) if (v !== false && v !== null) material.defines[name] = v;
    tierDefines(material);
    const own = {
      uPaintId: { value: fur ? 0.5 : 1 },
      ...(triplanar && { uPaintMap: { value: map }, uPaintTile: { value: triplanar === true ? 0.25 : triplanar } }),
      ...(orm && { uOrm: { value: orm } }),
      ...(glow && { uGlow: { value: new THREE.Color(glow.hex) } }),
    };
    material.userData.paint = own;
    const key = `${Object.entries(flags).filter(([, v]) => v !== false && v !== null).join('|')}#${patch?.key ?? ''}`;
    material.customProgramCacheKey = () => key;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, PAINT, own, patch?.uniforms);
      const skinned = /* glsl */ `
#if defined(USE_SKINNING) || defined(PAINT_FUR)
#define PAINT_CHARACTER
#endif
#if defined(PAINT_CHARACTER) || defined(PAINT_RIGID)
#define PAINT_MOVES
#endif
`;
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${skinned}${VERTEX_PARS}\n${patch?.vertexPars ?? ''}\nvoid main() {`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${patch?.vertex ?? ''}\n${VERTEX_WIND}`)
        .replace('#include <fog_vertex>', VERTEX_END);
      let fragment = shader.fragmentShader
        .replace('void main() {', `${skinned}${FRAGMENT_PARS}\n${patch?.fragmentPars ?? ''}\nvoid main() {\n${terrain ? '' : FRAGMENT_FADE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_ALBEDO}\n${patch?.fragment ?? ''}`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${FRAGMENT_END}`);
      fragment = between(fragment, '#include <lights_physical_fragment>', '#include <opaque_fragment>', FRAGMENT_LIGHT);
      shader.fragmentShader = fragment;
    };
    material.onBeforeRender = (renderer, scene, camera, geometry, object) => {
      if (object.isSkinnedMesh) return;
      const id = isCharacter(object) ? 0.5 : 1;
      if (own.uPaintId.value === id) return;
      own.uPaintId.value = id;
      material.uniformsNeedUpdate = true;
    };
    return keep(material);
  }

  function makeFx({ vertex, fragment, uniforms = {}, blend = 'alpha', defines = {} }) {
    const shared = {};
    for (const name of ['uFogNear', 'uFogFar', 'uFogDensity', 'uSunDir', 'uSunColor', 'uFogBall', 'uFogBallShape', 'uFogBallColor',
      'uBrush', 'uSceneDepth', 'uSceneSize']) shared[name] = PAINT[name];
    const pre = blend === 'add' ? '#define ATTUNED_ADD\n' : '';
    // Shaders that write light forget the output colour space more often than not; on High it is linear anyway.
    const out = fragment.includes('colorspace_fragment') ? fragment
      : fragment.replace(/\}\s*$/, '#include <colorspace_fragment>\n}\n');
    const material = new THREE.ShaderMaterial({
      vertexShader: `#define ATTUNED_VERTEX\n${pre}${FOG}${DEPTH}\n${vertex}`,
      fragmentShader: `${pre}${FOG}${DEPTH}\n${out}`,
      uniforms: { ...shared, ...uniforms },
      defines: { ...defines },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    tierDefines(material);
    return keep(material);
  }

  return {
    makePaint,
    makeFx,
    setTier(next) {
      low = next.post === 'none';
      contour = next.post === 'full';
      for (const material of materials) {
        tierDefines(material);
        material.needsUpdate = true;
      }
    },
  };
}
