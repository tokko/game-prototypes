// Grade and tone mapping of VISUAL.md 2.8, in one function that the output pass (High, Medium) and
// every material (Low, where there is no output pass) call.
import * as THREE from 'three';

export const TONE = /* glsl */ `
vec3 attunedTone(vec3 color) {
  color = max(color, 0.0);
  color = mix(color, vec3(0.0232, 0.0144, 0.0513), 0.06 * (1.0 - smoothstep(0.0, 0.25, max(color.r, max(color.g, color.b)))));
  color *= mix(vec3(1.0), vec3(1.0, 0.76, 0.479), 0.04) * 1.02;
  float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = max(mix(vec3(grey), color, 1.08), 0.0);
  // Khronos neutral, without its black offset: shadows keep their colour.
  float peak = max(color.r, max(color.g, color.b));
  if (peak < 0.76) return color;
  float d = 0.24;
  float squeezed = 1.0 - d * d / (peak + d - 0.76);
  color *= squeezed / peak;
  return mix(color, vec3(squeezed), 1.0 - 1.0 / (0.15 * (peak - squeezed) + 1.0));
}
`;

/** Makes three's custom tone mapping slot ours, for the materials that write to the canvas. */
export function installTone() {
  const slot = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  const { tonemapping_pars_fragment: chunk } = THREE.ShaderChunk;
  if (chunk.includes('attunedTone')) return;
  if (!chunk.includes(slot)) throw new Error('tone: the custom tone mapping slot is gone');
  THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(slot, `${TONE}\nvec3 CustomToneMapping(vec3 color) { return attunedTone(color * toneMappingExposure); }`);
}
