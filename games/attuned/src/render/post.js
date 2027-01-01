// The picture after the scene: brush filter and contour, effects, bloom, grade (VISUAL.md 2.8,
// TECH.md 5). Low has none of it: the scene goes to the canvas and plain elements lie over it.
import * as THREE from 'three';
import { TONE } from './chunks/tone.js';

const FULL = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const PAINTER = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uScene;
uniform highp sampler2D uDepth;
uniform sampler2D uBrush;
uniform vec4 uSize;            // width, height, 1 / width, 1 / height
uniform vec2 uPlanes;
uniform float uFilter;         // radius in pixels, 0 for none
uniform float uContour;

float eye(float z) { return uPlanes.x * uPlanes.y / (uPlanes.y - z * (uPlanes.y - uPlanes.x)); }
float eyeAt(vec2 uv) { return eye(texture2D(uDepth, uv).r); }

/** Mean and unrest of one quarter of the neighbourhood; pixels of the other kind do not count. */
void sector(vec2 uv, mat2 turn, float mine, inout vec4 sum) {
  vec3 mean = vec3(0.0);
  vec3 square = vec3(0.0);
  float n = 0.0;
  int radius = int(uFilter);
  for (int y = 0; y <= radius; y++) {
    for (int x = 0; x <= radius; x++) {
      if (x + y > radius + 1) continue;
      vec4 c = textureLod(uScene, uv + turn * vec2(x, y) * uSize.zw, 0.0);
      float w = step(abs(c.a - mine), 0.26);
      vec3 v = min(c.rgb, 4.0);
      mean += v * w;
      square += v * v * w;
      n += w;
    }
  }
  if (n < 1.0) return;
  mean /= n;
  float unrest = dot(abs(square / n - mean * mean), vec3(1.0));
  // Not the calmest quarter alone but all of them, weighed by calm: no blocks, soft joints.
  float w = 1.0 / (1e-5 + unrest * unrest * 4000.0 + unrest * 6.0);
  sum += vec4(mean * w, w);
}

void main() {
  vec4 centre = texture2D(uScene, vUv);
  float depth = eyeAt(vUv);
  bool body = centre.a < 0.75;
  vec3 color = centre.rgb;
  if (uFilter > 0.5) {
    vec2 brush = texture2D(uBrush, vUv * uSize.xy / 420.0).rg - 0.5;
    float far = smoothstep(40.0, 90.0, depth);
    float spread = body ? 0.45 : mix(1.0, 1.34, far);
    vec2 uv = vUv + brush * uSize.zw * (body ? 0.0 : 1.8);
    float mine = body ? 0.5 : 1.0;
    vec4 sum = vec4(0.0);
    // Quarters turned by the brush, longer along the stroke than across it.
    float a = 0.5 + brush.g * 1.6;
    vec2 u = vec2(cos(a), sin(a)) * spread * 1.25;
    vec2 v = vec2(-sin(a), cos(a)) * spread * 0.9;
    sector(uv, mat2(u, v), mine, sum);
    sector(uv, mat2(v, -u), mine, sum);
    sector(uv, mat2(-u, -v), mine, sum);
    sector(uv, mat2(-v, u), mine, sum);
    if (sum.a > 0.0) color = mix(sum.rgb / sum.a, color, body ? 0.35 : 0.0);
  }
  if (uContour > 0.5) {
    float reach = 1.5 * uSize.y / 1080.0;
    float nearest = depth;
    float farthest = depth;
    float who = centre.a;
    for (int i = 0; i < 4; i++) {
      vec2 at = vUv + vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * reach * uSize.zw;
      float d = eyeAt(at);
      farthest = max(farthest, d);
      if (d < nearest) { nearest = d; who = texture2D(uScene, at).a; }
    }
    float line = smoothstep(0.12, 0.4, farthest - nearest) * step(who, 0.75);
    line *= step(0.42, texture2D(uBrush, vUv * uSize.xy / 300.0).b + 0.12);
    float light = clamp(dot(color, vec3(0.6)), 0.0, 1.0);
    color = mix(color, color * vec3(0.012, 0.0085, 0.02), line * 0.75 * (1.0 - 0.6 * light));
  }
  gl_FragColor = vec4(color, centre.a);
}`;

const BRIGHT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uFrom;
void main() {
  vec3 c = min(texture2D(uFrom, vUv).rgb, 12.0);
  float peak = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(1.0, 1.4, peak), 1.0);
}`;

const BLUR = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uFrom;
uniform vec2 uStep;
void main() {
  vec3 c = texture2D(uFrom, vUv).rgb * 0.227;
  c += (texture2D(uFrom, vUv + uStep * 1.385).rgb + texture2D(uFrom, vUv - uStep * 1.385).rgb) * 0.316;
  c += (texture2D(uFrom, vUv + uStep * 3.231).rgb + texture2D(uFrom, vUv - uStep * 3.231).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}`;

const OUTPUT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uPicture;
uniform sampler2D uBloom[3];
uniform sampler2D uGrain;
uniform sampler2D uBrush;
uniform vec4 uSize;
uniform vec4 uLens;            // where on the screen, radius, strength
uniform float uGrey;
uniform float uExposure;
uniform float uGlow;
uniform vec2 uFlash;           // kind, share
${TONE}
void main() {
  vec2 uv = vUv;
  if (uLens.w != 0.0) {
    vec2 to = (uv - uLens.xy) * vec2(uSize.x / uSize.y, 1.0);
    float d = length(to);
    uv += (uLens.xy - uv) * uLens.w * smoothstep(uLens.z, 0.0, d) * smoothstep(0.0, uLens.z * 0.35, d);
  }
  vec3 color = texture2D(uPicture, uv).rgb;
  if (uGlow > 0.5) color += (texture2D(uBloom[0], uv).rgb + texture2D(uBloom[1], uv).rgb + texture2D(uBloom[2], uv).rgb) * 0.42;
  color = attunedTone(color * uExposure);
  float grey = dot(color, vec3(0.3, 0.55, 0.15));
  color = mix(color, vec3(grey) * vec3(0.84, 0.9, 1.1), uGrey * 0.72);
  vec2 off = vUv - 0.5;
  color *= 1.0 - 0.22 * smoothstep(0.35, 0.95, length(off * vec2(1.05, 1.2)) * 1.25);
  color = mix(1.055 * pow(max(color, 0.0), vec3(1.0 / 2.4)) - 0.055, color * 12.92, vec3(lessThan(color, vec3(0.0031308))));
  color *= 1.0 + (texture2D(uGrain, vUv * uSize.xy / 1024.0).r - 0.5) * 0.07;
  if (uFlash.y > 0.0) {
    // White leaves the darkest shapes standing, so that a storm shows who is in it.
    float lum = dot(color, vec3(0.3, 0.55, 0.15));
    float cut = step(0.42 + (texture2D(uBrush, vUv * uSize.xy / 500.0).r - 0.5) * 0.3, lum);
    vec3 to = uFlash.x < 0.5 ? min(color * 1.5 + 0.55, 1.0) : uFlash.x < 1.5 ? vec3(0.04, 0.03, 0.07) : uFlash.x < 2.5 ? 1.0 - color : mix(vec3(0.05, 0.03, 0.08), vec3(0.95, 0.9, 0.8), cut);
    color = mix(color, to, uFlash.y);
  }
  gl_FragColor = vec4(color, 1.0);
}`;

const KINDS = { white: 0, dark: 1, black: 1, invert: 2, inverted: 2, woodcut: 3 };
const HALF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false };

export function createPost({ renderer, canvas, PAINT, grain }) {
  const camera = new THREE.Camera();
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const size = new THREE.Vector4(1, 1, 1, 1);
  const value = (v) => ({ value: v });
  const pass = (fragmentShader, uniforms) => {
    const scene = new THREE.Scene();
    const material = new THREE.ShaderMaterial({
      vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    });
    scene.add(Object.assign(new THREE.Mesh(triangle, material), { frustumCulled: false }));
    return { scene, uniforms };
  };
  let targets = null;
  let tier = null;
  let glow = true;
  const flash = { kind: 0, left: 0 };

  const painter = pass(PAINTER, {
    uScene: value(null), uDepth: value(null), uBrush: PAINT.uBrush, uSize: value(size), uPlanes: value(new THREE.Vector2(0.3, 1600)),
    uFilter: value(0), uContour: value(0),
  });
  const bright = pass(BRIGHT, { uFrom: value(null) });
  const blur = pass(BLUR, { uFrom: value(null), uStep: value(new THREE.Vector2()) });
  const output = pass(OUTPUT, {
    uPicture: value(null), uBloom: value([null, null, null]), uGrain: value(grain), uBrush: PAINT.uBrush, uSize: value(size),
    uLens: value(new THREE.Vector4(0, 0, 0.1, 0)), uGrey: value(0), uExposure: value(1), uGlow: value(1), uFlash: value(new THREE.Vector2()),
  });

  // Low: a vignette and a sheet for flashes, both plain elements under the interface.
  const overlay = (style) => {
    const div = document.createElement('div');
    div.style.cssText = `position:fixed;inset:0;pointer-events:none;${style}`;
    div.hidden = true;
    canvas.after(div);
    return div;
  };
  const sheet = overlay('background:#ffffff;opacity:0');
  const cool = overlay('background:#3a4468;opacity:0');
  const vignette = overlay('background:radial-gradient(ellipse at center, rgba(27,21,38,0) 55%, rgba(27,21,38,0.22) 100%)');

  function draw(scene, target) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }

  function dispose() {
    if (!targets) return;
    targets.scene.depthTexture.dispose();
    [targets.scene, targets.paint, ...targets.bloom.flat()].forEach((t) => t.dispose());
    targets = null;
  }

  function resize(width, height) {
    dispose();
    size.set(width, height, 1 / width, 1 / height);
    PAINT.uSceneSize.value.set(width, height, 0.3, 1600);
    if (tier.post === 'none') return;
    const scene = new THREE.WebGLRenderTarget(width, height, { ...HALF, depthBuffer: true, samples: tier.msaa });
    scene.depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
    const paint = new THREE.WebGLRenderTarget(width, height, HALF);
    const bloom = [1, 2, 4].map((k) => {
      const w = Math.max(1, Math.round(width / tier.bloom / k));
      const h = Math.max(1, Math.round(height / tier.bloom / k));
      return [new THREE.WebGLRenderTarget(w, h, HALF), new THREE.WebGLRenderTarget(w, h, HALF)];
    });
    targets = { scene, paint, bloom };
    painter.uniforms.uScene.value = scene.texture;
    painter.uniforms.uDepth.value = scene.depthTexture;
    PAINT.uSceneDepth.value = scene.depthTexture;
    output.uniforms.uPicture.value = paint.texture;
    output.uniforms.uBloom.value = bloom.map(([a]) => a.texture);
  }

  function setTier(next) {
    tier = next;
    const low = next.post === 'none';
    vignette.hidden = !low;
    sheet.hidden = !low;
    cool.hidden = !low;
    if (low) PAINT.uSceneDepth.value = PAINT.uBrush.value;
  }

  function showFlash() {
    const share = flash.left > 0 ? 1 : 0;
    output.uniforms.uFlash.value.set(flash.kind, share);
    if (sheet.hidden) return;
    sheet.style.background = flash.kind === 1 || flash.kind === 3 ? '#0a0812' : '#ffffff';
    sheet.style.opacity = share * 0.85;
  }

  return {
    setTier,
    resize,
    get target() { return targets?.scene ?? null; },
    setLook({ filter, contour, bloom }) {
      painter.uniforms.uFilter.value = filter;
      painter.uniforms.uContour.value = contour ? 1 : 0;
      glow = bloom;
    },
    set exposure(v) { output.uniforms.uExposure.value = v; },
    /** Scene target to paint target: filter and contour. The effects are drawn on top of it next. */
    paint() {
      draw(painter.scene, targets.paint);
      return targets.paint;
    },
    finish() {
      output.uniforms.uGlow.value = glow ? 1 : 0;
      if (glow) {
        let from = targets.paint.texture;
        targets.bloom.forEach(([a, b], i) => {
          const first = i === 0 ? bright : blur;
          first.uniforms.uFrom.value = from;
          if (i) blur.uniforms.uStep.value.set(0.5 / a.width, 0.5 / a.height);
          draw(first.scene, a);
          blur.uniforms.uFrom.value = a.texture;
          blur.uniforms.uStep.value.set(1 / a.width, 0);
          draw(blur.scene, b);
          blur.uniforms.uFrom.value = b.texture;
          blur.uniforms.uStep.value.set(0, 1 / a.height);
          draw(blur.scene, a);
          from = a.texture;
        });
      }
      draw(output.scene, null);
    },
    /** A flash lasts as many frames of a 60th as it was given; the pause does not hold it. */
    tick(ticks, paused) {
      if (flash.left <= 0) return;
      flash.left = paused || flash.left - ticks < 0.25 ? 0 : flash.left - ticks;
      showFlash();
    },
    setLens(at) { output.uniforms.uLens.value.copy(at); },
    api: {
      /** `kind`: white, dark, invert or woodcut; `frames` at 60 a second. */
      flash(kind, frames) {
        flash.kind = KINDS[kind] ?? 0;
        flash.left = frames;
        showFlash();
      },
      pauseLook(k) {
        output.uniforms.uGrey.value = k;
        const low = !cool.hidden;
        PAINT.uGreyWorld.value = low ? k : 0;
        cool.style.opacity = low ? k * 0.22 : 0;
      },
    },
  };
}
