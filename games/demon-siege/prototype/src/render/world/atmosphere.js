// Phase lighting rig, fog and the fake-horizon backdrop (sky, crescent, ridges).
import * as THREE from 'three';
import { basicMaterial, additiveMaterial, canvasTexture, glowTexture, lerp, rng, TAU } from '../toon.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const PHASE_LOOK = {
  dusk: {
    key: '#ff9d6a', keyI: 1.9, keyDir: V3(0.75, 0.55, -0.37),
    sky: '#c9a6ff', ground: '#a58a8a', hemiI: 1.25,
    rim: '#ffb07a', rimDir: V3(0.6, 0.7, 0.2), rimS: 1,
    fog: '#7a5aa0', top: '#3e3159', mid: '#844b9b', hor: '#d98ad0', band: '#f2925e',
  },
  night: {
    key: '#c6c6ff', keyI: 1.45, keyDir: V3(0.46, 0.79, -0.41),
    sky: '#c4b9ff', ground: '#ab99a4', hemiI: 0.85,
    rim: '#9fc4ff', rimDir: V3(0.6, 0.7, 0.2), rimS: 1,
    fog: '#2e3391', top: '#2f2f9a', mid: '#4644c1', hor: '#c074e6', band: '#e782e0',
  },
  dawn: {
    key: '#ffd27a', keyI: 3.1, keyDir: V3(-0.59, 0.56, 0.59),
    sky: '#cfe0ff', ground: '#8a9a7a', hemiI: 1.4,
    rim: '#ffe1a0', rimDir: V3(-0.6, 0.7, 0.2), rimS: 1,
    fog: '#f3c690', top: '#f4b9a3', mid: '#fcd38a', hor: '#fdf09e', band: '#fff4c0',
  },
  day: {
    key: '#fff0cf', keyI: 2.8, keyDir: V3(-0.41, 0.82, 0.41),
    sky: '#d6e6ff', ground: '#9aa58a', hemiI: 1.55,
    rim: '#fff3d6', rimDir: V3(-0.6, 0.7, 0.2), rimS: 0.5,
    fog: '#c4d8ea', top: '#7fb6e6', mid: '#a9cfee', hor: '#dcecf6', band: '#eef6fa',
  },
};

const COLOR_KEYS = ['key', 'sky', 'ground', 'rim', 'fog', 'top', 'mid', 'hor', 'band'];

// Convert a hex look into THREE.Color/Vector3 form.
export function colorLook(look) {
  const out = { ...look };
  for (const key of COLOR_KEYS) out[key] = new THREE.Color(look[key]);
  out.keyDir = look.keyDir.clone();
  out.rimDir = look.rimDir.clone();
  return out;
}

// out = mix(a, b, t) over colour looks.
export function mixLook(a, b, t, out) {
  for (const key of COLOR_KEYS) (out[key] ||= new THREE.Color()).copy(a[key]).lerp(b[key], t);
  for (const key of ['hemiI', 'rimS', 'keyI']) out[key] = lerp(a[key], b[key], t);
  (out.keyDir ||= new THREE.Vector3()).copy(a.keyDir).lerp(b.keyDir, t).normalize();
  (out.rimDir ||= new THREE.Vector3()).copy(a.rimDir).lerp(b.rimDir, t).normalize();
  return out;
}

export function createAtmosphere({ root, scene, layout }) {
  const textures = [];
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  root.add(hemi);

  const lightTarget = new THREE.Object3D();
  lightTarget.position.set(0, 0, 0);
  root.add(lightTarget);
  function makeKey() {
    const light = new THREE.DirectionalLight(0xffffff, 0);
    light.castShadow = true;
    light.target = lightTarget;
    const cam = light.shadow.camera;
    cam.left = -11; cam.right = 11; cam.top = 11; cam.bottom = -11; cam.near = 1; cam.far = 40;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.03;
    root.add(light);
    return light;
  }
  const sun = makeKey();
  const moon = makeKey();
  moon.position.copy(PHASE_LOOK.night.keyDir).multiplyScalar(20);

  const fog = new THREE.Fog(0x2e3391, 22, 46);
  const previousFog = scene.fog;
  const previousBackground = scene.background;
  scene.fog = fog;
  scene.background = new THREE.Color(0x2e3391);

  // --- backdrop: camera-facing layers behind the pass ---------------------
  const view = new THREE.Vector3(1, Math.SQRT2, 1).normalize();
  const target = new THREE.Vector3((layout.bounds.minX + layout.bounds.maxX) / 2, 1.13, (layout.bounds.minZ + layout.bounds.maxZ) / 2);
  const right = new THREE.Vector3().crossVectors(view.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(view, right).normalize();
  const basis = new THREE.Matrix4().makeBasis(right, up, view);
  const backdrop = new THREE.Group();
  backdrop.quaternion.setFromRotationMatrix(basis);
  root.add(backdrop);
  const layer = (d, object) => {
    object.position.copy(target).addScaledVector(view, -d);
    object.quaternion.copy(backdrop.quaternion);
    object.renderOrder = -100 + (40 - d);
    root.add(object);
    return object;
  };

  const skyUniforms = {
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() },
    uHor: { value: new THREE.Color() }, uBand: { value: new THREE.Color() },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uBand; varying float vY;
void main(){
  float t = clamp((vY - 2.7) / (4.25 - 2.7), 0.0, 1.0);
  vec3 c = t < 0.5 ? mix(uHor, uMid, t * 2.0) : mix(uMid, uTop, (t - 0.5) * 2.0);
  float band = exp(-pow((vY - 3.05) / 0.32, 2.0));
  c = mix(c, uBand, band * 0.85);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
    depthWrite: false,
    fog: false,
  });
  skyMat.toneMapped = false;
  const sky = layer(40, new THREE.Mesh(new THREE.PlaneGeometry(90, 60), skyMat));

  // Crescent, halo and cloud streaks (night only).
  const crescentTex = canvasTexture(128, 128, (ctx, w) => {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, w * 0.36, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(w / 2 - w * 0.16, w / 2 - w * 0.09, w * 0.33, 0, TAU);
    ctx.fill();
  });
  const glowTex = glowTexture(128);
  const cloudTex = canvasTexture(256, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.setTransform(1, 0, 0, h / w, 0, h / 2 - (h / w) * (w / 2));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });
  textures.push(crescentTex, glowTex, cloudTex);
  const skyBody = new THREE.Group();
  const haloMat = additiveMaterial({ map: glowTex, color: 0xbd7dd0, fog: false, opacity: 0.8 });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), haloMat);
  halo.position.set(6.42, 3.82, 0);
  const moonMat = basicMaterial({ map: crescentTex, color: 0xfbecce, transparent: true, depthWrite: false, fog: false });
  const crescent = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), moonMat);
  crescent.position.set(6.42, 3.82, 0.01);
  const cloudMat = basicMaterial({ map: cloudTex, color: 0x151c45, transparent: true, depthWrite: false, fog: false, opacity: 0.85 });
  const cloudA = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.3), cloudMat);
  cloudA.position.set(4.6, 3.55, 0.02);
  const cloudB = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.22), cloudMat);
  cloudB.position.set(6.9, 4.05, 0.02);
  skyBody.add(halo, crescent, cloudA, cloudB);
  layer(39, skyBody);
  skyBody.traverse(node => { node.renderOrder = -99; });

  // Ridge silhouettes: jagged profiles rising toward the left.
  const random = rng((layout.seed || 1) * 7919 + 13);
  function ridgeShape(crestLo, crestHi, jag, treeline) {
    const shape = new THREE.Shape();
    shape.moveTo(-12, -8);
    const steps = 46;
    for (let i = 0; i <= steps; i++) {
      const sx = -12 + (24 * i) / steps;
      const rise = (1 - (sx + 12) / 24);
      let y = crestLo + (crestHi - crestLo) * rise + Math.sin(sx * 1.3 + random() * 2) * jag * 0.5 + (random() - 0.5) * jag;
      shape.lineTo(sx, y);
      if (treeline) {
        const n = 3;
        for (let t = 0; t < n; t++) {
          const tx = sx + (24 / steps) * (t + 0.5) / n;
          const h = 0.08 + random() * 0.16;
          shape.lineTo(tx - 0.035, y + 0.01);
          shape.lineTo(tx, y + h);
          shape.lineTo(tx + 0.035, y + 0.01);
        }
      }
    }
    shape.lineTo(12, -8);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }
  const farMat = basicMaterial({ color: 0x6a5ad0, fog: false });
  const nearMat = basicMaterial({ color: 0x293193, fog: false });
  const farRidge = layer(38, new THREE.Mesh(ridgeShape(3.1, 3.7, 0.22, false), farMat));
  const nearRidge = layer(36, new THREE.Mesh(ridgeShape(2.7, 3.3, 0.12, true), nearMat));


  // look: blended colour look; key lights and lantern level computed by the caller.
  function apply(look, { sunDir, sunColor, sunI, moonI, moonVis }) {
    hemi.color.copy(look.sky);
    hemi.groundColor.copy(look.ground);
    hemi.intensity = look.hemiI;
    sun.color.copy(sunColor);
    sun.intensity = sunI;
    sun.position.copy(sunDir).multiplyScalar(20);
    moon.color.set(PHASE_LOOK.night.key);
    moon.intensity = moonI;
    fog.color.copy(look.fog);
    scene.background.copy(look.fog);
    skyUniforms.uTop.value.copy(look.top);
    skyUniforms.uMid.value.copy(look.mid);
    skyUniforms.uHor.value.copy(look.hor);
    skyUniforms.uBand.value.copy(look.band);
    farMat.color.copy(look.hor).lerp(look.fog, 0.5);
    nearMat.color.copy(look.fog).multiplyScalar(0.8);
    moonMat.opacity = moonVis;
    haloMat.opacity = 0.8 * moonVis;
    cloudMat.opacity = 0.85 * moonVis;
    skyBody.visible = moonVis > 0.01;
  }

  return {
    sun, moon, hemi, fog, apply,
    dispose() {
      scene.fog = previousFog ?? null;
      scene.background = previousBackground ?? null;
      textures.forEach(t => t.dispose());
      sky.geometry.dispose();
      farRidge.geometry.dispose();
      nearRidge.geometry.dispose();
    },
  };
}
