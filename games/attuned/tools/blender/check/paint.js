// A stand-in for the game's paint material: three light bands, and the coat ramp driven by the exported attributes.
import * as THREE from 'three';

export const COATS = {
  frost: ['#BFD0E6', '#EEF1F5', '#FFFFFF', '#D8F0FF', '#DCE4EE', '#BFE6FF', '#A8E4FF', '#8FD8FF'],
  fire: ['#6A2412', '#C4551F', '#EBB26A', '#2B1A16', '#5A1E12', '#FFC24A', '#FF6A1A', '#FFB02E'],
  storm: ['#1F2444', '#3F4A7A', '#8E9BD0', '#2A3158', '#1F2444', '#FFF48A', '#FFF7B0', '#FFF04A'],
  stone: ['#4A4038', '#8E7E6A', '#C8B694', '#5E564E', '#4A4038', '#A89880', '#E9C57C', '#E9B44A'],
  void: ['#0E0816', '#17101F', '#34264C', '#0E0816', '#0E0816', '#34264C', '#D9B8FF', '#F3ECFF']
};
const linear = (hex) => new THREE.Color(hex);
export const coatUniforms = {
  uFrom: { value: COATS.frost.map(linear) }, uTo: { value: COATS.frost.map(linear) }, uFront: { value: 1.1 },
  uShow: { value: 0 }, uElement: { value: linear('#8FD8FF') }
};

const COAT = /* glsl */`
  float v = clamp((pow(dot(diffuseColor.rgb, vec3(0.333)), 0.4545) - 0.36) / 0.45, 0.0, 1.0);
  vec3 mask = texture2D(uCoat, vMapUv).rgb * uCoatOn + vec3(0.0, 0.0, 1.0) * uAllFur;
  #ifdef ROBE
  mask = vec3(0.0, 0.0, vSash);
  #endif
  float edge = step(vChest, uFront);
  #define PICK(i) mix(uFrom[i], uTo[i], edge)
  vec3 fur = v < 0.55 ? mix(PICK(0), PICK(1), v / 0.55) : mix(PICK(1), PICK(2), (v - 0.55) / 0.45);
  fur = mix(fur, PICK(3) * (0.5 + v), smoothstep(0.66, 0.78, vChest) * (1.0 - step(0.001, vManeT)));
  fur = mix(fur, mix(PICK(4), PICK(5), vManeT) * (0.55 + 0.6 * v), step(0.001, vManeT));
  diffuseColor.rgb = mix(diffuseColor.rgb, fur, mask.b);
  glow = PICK(6) * mask.r * 1.1 + PICK(7) * mask.g * 1.5;
  if (uShow == 1) { diffuseColor.rgb = mix(vec3(0.75), vec3(0.2), 1.0 - mask.b); glow = vec3(1.0, 0.0, 0.0) * mask.r + vec3(0.0, 0.6, 0.0) * mask.g; }
  if (uShow == 2) { diffuseColor.rgb = vec3(fract(vChest * 10.0) * 0.25 + vChest * 0.75, vChest > 0.72 ? 0.7 : 0.1, 1.0 - vChest); glow = vec3(0.0); }
  if (uShow == 3) { diffuseColor.rgb = vec3(vManeT, vManeH / 4.0, 0.2); glow = vec3(0.0); }
`;

// Casters of the Ashen: `_sash` takes the element's colour as cloth, `_glow` shines in it.
const ELEMENT = /* glsl */`
  #ifdef ROBE
  glow = PICK(6) * vGlow;
  #else
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uElement * 1.4, vSash);
  glow = uElement * vGlow * (0.45 + diffuseColor.g);
  #endif
`;

/** `allFur` and `element` together are the robes of the Magister: his cloth takes the coat of the wolf. */
export function paint(material, { coat = null, allFur = false, element = false } = {}) {
  const hasCoat = coat !== null || allFur;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, coatUniforms, {
      uCoat: { value: coat ?? material.map }, uCoatOn: { value: coat ? 1 : 0 }, uAllFur: { value: allFur ? 1 : 0 }
    });
    if (hasCoat) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float _chest; attribute float _manet; attribute float _maneh;
          varying float vChest; varying float vManeT; varying float vManeH;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vChest = _chest; vManeT = _manet; vManeH = _maneh;');
    }
    if (element) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float _glow; attribute float _sash; varying float vGlow; varying float vSash;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = _glow; vSash = _sash;');
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${allFur && element ? '#define ROBE' : ''}
        ${element ? 'varying float vGlow; varying float vSash; uniform vec3 uElement;' : ''}
        varying float vChest; varying float vManeT; varying float vManeH;
        uniform vec3 uFrom[8]; uniform vec3 uTo[8]; uniform float uFront, uCoatOn, uAllFur; uniform int uShow; uniform sampler2D uCoat;`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n vec3 glow = vec3(0.0);\n ${hasCoat ? COAT : ''} ${element ? ELEMENT : ''}`)
      .replace('#include <opaque_fragment>', `
        float light = dot(normalize(vNormal), normalize((viewMatrix * vec4(-0.896, 0.375, -0.24, 0.0)).xyz)) * 0.5 + 0.5;
        float mid = smoothstep(0.28, 0.32, light), high = smoothstep(0.60, 0.64, light);
        vec3 band = mix(mix(vec3(0.43, 0.37, 0.62), vec3(0.86, 0.72, 0.75), mid), vec3(1.15, 1.01, 0.83), high);
        float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0) * 0.5;
        outgoingLight = diffuseColor.rgb * band + vec3(0.32, 0.24, 0.55) * rim * 0.5 + glow;
        #include <opaque_fragment>`);
    if (!hasCoat) shader.fragmentShader = shader.fragmentShader.replace('varying float vChest; varying float vManeT; varying float vManeH;', '');
  };
  material.customProgramCacheKey = () => `paint:${hasCoat}:${element}:${allFur}`;
  return material;
}
