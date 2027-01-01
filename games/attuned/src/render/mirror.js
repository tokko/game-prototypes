// Figures upside down in the lake, as flat dark shapes. The mesh that throws the shadow of a figure also
// makes its mirror image, on the same skeleton, so that there is one draw call for each of them.
import * as THREE from 'three';
import { shoreDistance } from '../world/height.js';
import { FOG } from './chunks/fog.js';
import { SHADE } from './chunks/shade.js';

const NEAR = 6;                  // metres from the water within which a figure shows in it
const STILL = new THREE.Matrix4();

const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform float uTime;
varying float vHigh;            // above the water, of the thing itself
void main() {
  #include <begin_vertex>
  #include <skinbase_vertex>
  #include <skinning_vertex>
  vec3 at = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vHigh = at.y;
  // The further from the water line, the more the waves pull the shape about.
  vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x);
  at += right * max(at.y, 0.0) * 0.05 * (sin(at.y * 7.0 + uTime * 1.7) + 0.6 * sin(at.y * 17.0 - uTime * 2.3));
  at.y = -vHigh;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

const FRAGMENT = /* glsl */ `
varying float vHigh;
uniform mat4 projectionMatrix;
uniform float uTime;
uniform vec4 uSceneSize;       // width, height in pixels; near and far plane
uniform vec3 uTone;
${FOG}
${SHADE}
void main() {
  // What is drawn lies on the surface: there it can be hidden, and there is no image on land. The place
  // comes from the pixel alone, so that a second layer of the body has the same depth and is left out.
  vec2 ndc = gl_FragCoord.xy / uSceneSize.xy * 2.0 - 1.0;
  vec3 ray = vec3(ndc.x / projectionMatrix[0][0], ndc.y / projectionMatrix[1][1], -1.0) * mat3(viewMatrix);
  float eye = cameraPosition.y / max(-ray.y, 1e-5);
  vec3 at = cameraPosition + ray * eye;
  float depth = -texture2D(uGroundMap, valleyUv(at.xz)).r;
  float broken = texture2D(uBrush, at.xz * vec2(0.35, 0.8) + vec2(uTime * 0.02, uTime * 0.03)).r;
  float k = smoothstep(0.1, 0.3, depth) * step(0.26 + 0.05 * vHigh, broken) * (0.62 - 0.1 * vHigh);
  if (vHigh < 0.0 || k <= 0.0) discard;
  gl_FragDepth = uSceneSize.w * (eye - uSceneSize.z) / (eye * (uSceneSize.w - uSceneSize.z));
  gl_FragColor = vec4(attunedFog(uTone, at), k);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The one mesh that stands for a figure in its shadow: the largest, where it has several. */
function casterOf(figure) {
  let best = null;
  figure.traverseVisible((o) => {
    if (o.isMesh && o.castShadow && (!best || o.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = o;
  });
  return best;
}

export function createMirror({ PAINT }) {
  const group = new THREE.Group();
  group.name = 'mirror';
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { ...PAINT, uTone: { value: new THREE.Color('#1B1526') } },
    side: THREE.DoubleSide,
    transparent: true,
    depthFunc: THREE.LessDepth,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,      // the lake below has already said that this is no character
    blendDstAlpha: THREE.OneFactor,
  });
  const images = new Map();               // caster -> its mirror image

  function show(caster) {
    const image = caster.isSkinnedMesh ? new THREE.SkinnedMesh(caster.geometry, material) : new THREE.Mesh(caster.geometry, material);
    if (caster.isSkinnedMesh) {
      image.bindMode = THREE.DetachedBindMode;
      image.bind(caster.skeleton, caster.bindMatrix);
    }
    image.matrixAutoUpdate = image.matrixWorldAutoUpdate = false;
    image.matrixWorld = caster.matrixWorld;        // the same object: wherever the figure goes, it is there
    image.frustumCulled = false;
    image.renderOrder = 1;                // after the lake
    images.set(caster, image);
    group.add(image);
  }

  // One of each sort for the first hidden draw, so that nothing compiles when somebody reaches the water.
  const dot = new THREE.BufferGeometry();
  dot.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  dot.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(12), 4));
  dot.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(12), 4));
  const samples = new THREE.Group();
  const skinned = new THREE.SkinnedMesh(dot, material);
  skinned.bind(new THREE.Skeleton([new THREE.Bone()]), STILL);
  samples.add(new THREE.Mesh(dot, material), skinned);

  return {
    group,
    samples,
    /** `most`: how many images there may be; the figures nearest to `middle` come first. */
    update(solid, middle, most) {
      const away = (figure) => (figure.position.x - middle.x) ** 2 + (figure.position.z - middle.z) ** 2;
      const near = most > 0 ? solid.children.filter((o) => o.userData.share === 'characters' && o.visible
        && shoreDistance(o.position.x, o.position.z) < NEAR) : [];
      const casters = new Set(near.sort((a, b) => away(a) - away(b)).slice(0, most).map(casterOf));
      for (const [caster, image] of images) {
        if (casters.delete(caster)) continue;
        group.remove(image);
        images.delete(caster);
      }
      casters.forEach((caster) => caster && show(caster));
    },
  };
}
