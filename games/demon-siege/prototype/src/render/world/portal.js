// Thorned arch of twisted charred limbs with a dormant fissure, sunfall
// ignition, spiral vortex, spawn pulses and the dawn implosion.
import * as THREE from 'three';
import { rng, toonMaterial, inkMaterial, additiveMaterial, buildHull, flat, mergeParts, glowTexture, ringTexture, TAU, clamp, easeOut, lerp } from '../toon.js';

const FRAME = '#3a2433';
const FRAME_DARK = '#2a1825';

export function createPortal({ root, layout, gradient, rim, seed, particles, effects }) {
  const random = rng(seed * 131 + 17);
  const group = new THREE.Group();
  group.position.set(layout.portal.x, 0, layout.portal.z - 0.5);
  group.rotation.y = layout.portal.yaw;
  root.add(group);
  const textures = [];

  // --- frame ------------------------------------------------------------------
  const left = [[-1.62, -0.15], [-1.55, 0], [-1.45, 1.0], [-1.3, 2.0], [-1.0, 2.9], [-0.5, 3.6], [0, 3.9]];
  const right = [[1.6, -0.15], [1.55, 0], [1.48, 1.02], [1.36, 2.06], [1.06, 3.0], [0.62, 3.76], [0.25, 4.1]];
  const parts = [];
  const cracks = [];
  function pillar(path, side) {
    const zs = path.map((_, k) => (k === 0 ? 0 : random.range(-0.12, 0.12)));
    for (let k = 0; k < path.length - 1; k++) {
      const t0 = k / (path.length - 1);
      const t1 = (k + 1) / (path.length - 1);
      const r0 = lerp(0.36, 0.17, t0);
      const r1 = lerp(0.36, 0.17, t1) * 0.95;
      const a = new THREE.Vector3(path[k][0], path[k][1], zs[k]);
      const b = new THREE.Vector3(path[k + 1][0], path[k + 1][1], zs[k + 1]);
      // Overlap segments slightly so joints read as knots.
      const dir = b.clone().sub(a);
      const len = dir.length();
      const g = new THREE.CylinderGeometry(r1, r0, len + 0.12, 5, 2);
      const pos = g.attributes.position;
      const twist = random.range(0.3, 0.7) * side;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const ang = (y / len) * twist;
        const x = pos.getX(i); const z = pos.getZ(i);
        const bulge = Math.abs(y) < 0.01 ? 1 + 0.1 * (0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 3 + k * 1.7)) : 1;
        pos.setXYZ(i, (x * Math.cos(ang) - z * Math.sin(ang)) * bulge, y, (x * Math.sin(ang) + z * Math.cos(ang)) * bulge);
      }
      g.rotateY(random() * TAU);
      g.translate(0, len / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
      g.translate(a.x, a.y, a.z);
      parts.push({ geo: flat(g), color: k % 2 ? FRAME : FRAME_DARK });
    }
    // Roots sprawling across the ground.
    const base = path[1];
    for (let k = 0; k < 3; k++) {
      const ang = (side < 0 ? Math.PI : 0) + random.range(-1.1, 1.1) + (k - 1) * 0.5;
      const len = random.range(0.5, 0.8);
      const sx = base[0];
      const ex = base[0] + Math.cos(ang) * len;
      const ez = Math.sin(ang) * len + 0.1;
      const mid = [(sx + ex) / 2, 0.14, ez / 2];
      parts.push({ geo: flat(taper([sx, 0.18, 0], mid, 0.16, 0.1, 5)), color: FRAME_DARK });
      parts.push({ geo: flat(taper(mid, [ex, 0.0, ez], 0.1, 0.02, 5)), color: FRAME_DARK });
    }
    // Ember crack polyline along the inner face.
    const pts = [];
    for (let k = 1; k < path.length; k++) {
      const t = (k - 1) / (path.length - 2);
      const r = lerp(0.36, 0.17, t);
      pts.push(new THREE.Vector3(path[k][0] - side * r * 0.75 + random.range(-0.04, 0.04), path[k][1], zs[k] + r * 0.65));
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k];
      const b = pts[k + 1];
      const m = a.clone().lerp(b, 0.5).add(new THREE.Vector3(random.range(-0.06, 0.06), 0, 0.02));
      cracks.push(a, m, m, b);
      if (random() < 0.6) {
        const tip = m.clone().add(new THREE.Vector3(-side * random.range(0.05, 0.14), random.range(-0.15, 0.15), 0.03));
        cracks.push(m, tip);
      }
    }
  }
  pillar(left, -1);
  pillar(right, 1);
  // Thorns pointing outward and upward, fangs pointing in.
  const pathPoint = (path, t) => {
    const f = t * (path.length - 2) + 1;
    const k = Math.min(path.length - 2, Math.floor(f));
    const u = f - k;
    return [lerp(path[k][0], path[k + 1][0], u), lerp(path[k][1], path[k + 1][1], u)];
  };
  const thornCount = 16;
  for (let n = 0; n < thornCount; n++) {
    const path = n % 2 ? left : right;
    const t = random.range(0.15, 0.95);
    const [x, y] = pathPoint(path, t);
    const out = new THREE.Vector3(x, y - 1.6, 0).normalize();
    out.y += random.range(0.3, 0.8);
    out.z += random.range(-0.4, 0.4);
    out.normalize();
    const len = n < 5 ? random.range(0.9, 1.3) : random.range(0.35, 0.9) * (t > 0.7 ? 0.8 : 1);
    const r = lerp(0.36, 0.17, t) * 0.85;
    const start = new THREE.Vector3(x, y, 0).addScaledVector(out, r * 0.5);
    parts.push({ geo: flat(taper(start.toArray(), start.clone().addScaledVector(out, len).toArray(), random.range(0.1, 0.16), 0.004, 4)), color: FRAME_DARK });
  }
  for (let n = 0; n < 5; n++) {
    const path = n % 2 ? left : right;
    const t = random.range(0.25, 0.85);
    const [x, y] = pathPoint(path, t);
    const inward = new THREE.Vector3(-x, 1.7 - y, 0.2).normalize();
    const r = lerp(0.36, 0.17, t) * 0.8;
    const start = new THREE.Vector3(x, y, 0.05).addScaledVector(inward, r * 0.6);
    parts.push({ geo: flat(taper(start.toArray(), start.clone().addScaledVector(inward, random.range(0.2, 0.34)).toArray(), 0.05, 0.003, 4)), color: FRAME });
  }
  const frameGeo = mergeParts(parts);
  {
    const inner = [...left.slice(1).map(([x, y]) => [x * 0.82, y * 0.94]), ...right.slice(1).reverse().map(([x, y]) => [x * 0.82, y * 0.94])];
    const segDist = (px, py, a, b) => {
      const dx = b[0] - a[0]; const dy = b[1] - a[1];
      const t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1));
      return Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t));
    };
    const pos = frameGeo.attributes.position;
    const colAttr = frameGeo.attributes.color;
    const glowAttr = frameGeo.attributes.aGlow;
    const nrm = frameGeo.attributes.normal;
    const ember = new THREE.Color('#f97e5c');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); const y = pos.getY(i); const z = pos.getZ(i);
      if (z < -0.15 || y < 0.05) continue;
      let d = Infinity;
      for (let k = 0; k < inner.length - 1; k++) d = Math.min(d, segDist(x, y, inner[k], inner[k + 1]));
      if (d > 0.16) continue;
      const ix = -x; const iy = 1.6 - y;
      const il = Math.hypot(ix, iy) || 1;
      if ((nrm.getX(i) * ix + nrm.getY(i) * iy) / il < 0.35) continue;
      colAttr.setXYZ(i, ember.r, ember.g, ember.b);
      glowAttr.setX(i, 0.3 * (1 - d / 0.16) + 0.05);
    }
  }
  const frameMat = toonMaterial({ gradient, rim, rimStrength: 0.5, glow: true });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.castShadow = true;
  frame.receiveShadow = true;
  frame.add(new THREE.Mesh(buildHull(frameGeo, 0.03), inkMaterial(0x12131f)));
  group.add(frame);
  // Slate slabs gripping the outside of each pillar foot (tinted with the cliffs).
  const slabParts = [];
  for (const side of [-1, 1]) {
    const count = 4 + Math.floor(random() * 3);
    for (let k = 0; k < count; k++) {
      const w = random.range(0.35, 0.65);
      const d = random.range(0.35, 0.6);
      const h = random.range(0.8, 2.2) * (1 - k * 0.08);
      const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
      g.rotateY(random.range(-0.3, 0.3));
      g.rotateZ(side * random.range(0.02, 0.12));
      g.translate(side * random.range(1.7, 2.4), h / 2 - 0.05, -random.range(0.3, 0.7));
      const fg = flat(g);
      const n = fg.attributes.normal;
      const cols = [];
      const top = new THREE.Color('#8d97ab');
      const body = new THREE.Color('#727c96').multiplyScalar(random.range(0.92, 1.06));
      for (let i = 0; i < n.count; i++) {
        const c = n.getY(i) > 0.7 ? top : body;
        cols.push(c.r, c.g, c.b);
      }
      fg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      slabParts.push({ geo: fg });
    }
  }
  const slabGeo = mergeParts(slabParts);
  const slabMaterial = toonMaterial({ gradient, rim, rimStrength: 0.3, rimEdge: 0.8 });
  const slabs = new THREE.Mesh(slabGeo, slabMaterial);
  slabs.castShadow = true;
  slabs.receiveShadow = true;
  slabs.add(new THREE.Mesh(buildHull(slabGeo, 0.025), inkMaterial(0x12131f)));
  group.add(slabs);
  const crackGeo = new THREE.BufferGeometry().setFromPoints(cracks);
  const crackMat = new THREE.LineBasicMaterial({ color: 0x8c3844, toneMapped: false });
  group.add(new THREE.LineSegments(crackGeo, crackMat));

  // --- vortex disc -----------------------------------------------------------
  const inner = new THREE.Shape();
  inner.moveTo(-1.18, 0.02);
  for (let k = 1; k < left.length; k++) inner.lineTo(left[k][0] * 0.82, left[k][1] * 0.94);
  for (let k = right.length - 1; k >= 1; k--) inner.lineTo(right[k][0] * 0.82, right[k][1] * 0.94);
  inner.lineTo(1.18, 0.02);
  inner.closePath();
  const discGeo = new THREE.ShapeGeometry(inner, 6);
  const discUniforms = {
    uTime: { value: 0 }, uOpen: { value: 0 }, uFissure: { value: 1 }, uGlow: { value: 1 },
    uWhite: { value: 0 }, uDark: { value: 1 }, uSpin: { value: 1 }, uFlicker: { value: 1 },
    cDark: { value: new THREE.Color('#ab3841') }, cMid: { value: new THREE.Color('#ed5148') },
    cLight: { value: new THREE.Color('#fc8a65') }, cCore: { value: new THREE.Color('#ffd9a8') },
    cRim: { value: new THREE.Color('#4e1d29') }, cFiss: { value: new THREE.Color('#f96a54') },
    cFissEdge: { value: new THREE.Color('#ab3841') }, cVoid: { value: new THREE.Color('#1c0a12') },
  };
  const discMat = new THREE.ShaderMaterial({
    uniforms: discUniforms,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime, uOpen, uFissure, uGlow, uWhite, uDark, uSpin, uFlicker;
uniform vec3 cDark, cMid, cLight, cCore, cRim, cFiss, cFissEdge, cVoid;
varying vec2 vP;
void main(){
  vec2 p = vec2(vP.x / 1.25, (vP.y - 1.62) / 1.75);
  float r = length(p);
  float ang = atan(p.y, p.x);
  float rr = r * (1.0 + 0.045 * sin(ang * 5.0 + uTime * 1.7) + 0.02 * sin(ang * 9.0 - uTime * 2.3));
  float s = sin(4.0 * ang + 12.0 * log(rr + 0.08) - 2.2 * uTime * uSpin);
  float band = s * 0.5 + 0.5;
  vec3 v = mix(cDark, cMid, smoothstep(0.32, 0.4, band));
  v = mix(v, cLight, smoothstep(0.66, 0.74, band));
  v = mix(v, cCore, smoothstep(0.42, 0.08, rr));
  v = mix(v, cRim, smoothstep(0.62, 1.0, rr));
  v = mix(v, vec3(1.0, 0.96, 0.88), uWhite * smoothstep(0.42, 0.0, rr));
  v *= uGlow;
  float open = uOpen * 1.08;
  float mask = open <= 0.001 ? 0.0 : smoothstep(open, open - 0.12, rr);
  float jag = 0.07 * sin(vP.y * 6.3 + 1.3) + 0.045 * sin(vP.y * 15.0 + 0.4) + 0.02 * sin(vP.y * 33.0);
  float fx = abs(vP.x - jag);
  float fy = smoothstep(1.2, 0.9, abs(vP.y - 1.55));
  float core = smoothstep(0.035, 0.012, fx) * fy;
  float edge = smoothstep(0.09, 0.03, fx) * fy;
  vec3 c = cVoid;
  c = mix(c, cFissEdge * 1.2, edge * uFissure * uFlicker);
  c = mix(c, cFiss * 1.3, core * uFissure * uFlicker);
  c = mix(c, v, mask);
  float a = max(uDark, max(edge * uFissure, mask));
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
  });
  discMat.toneMapped = false;
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.z = -0.04;
  disc.renderOrder = 3;
  group.add(disc);

  const glowTex = glowTexture(128);
  const ringTex = ringTexture(256, 0.08);
  textures.push(glowTex, ringTex);
  const glowMat = additiveMaterial({ map: glowTex, color: 0xff6a3c, opacity: 0 });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 6.2), glowMat);
  glow.position.set(0, 1.9, -0.2);
  glow.renderOrder = 2;
  group.add(glow);
  const spillMat = additiveMaterial({ map: glowTex, color: 0xdb725f, opacity: 0 });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 4.4).rotateX(-Math.PI / 2), spillMat);
  spill.position.set(0, 0.03, 1.4);
  spill.renderOrder = 1;
  group.add(spill);
  const light = new THREE.PointLight(0xff6a3c, 3, 3.5, 2);
  light.position.set(0, 1.4, 0.5);
  group.add(light);

  // --- state -----------------------------------------------------------------
  let mode = null;
  let modeT = 0;
  let clock = 0;
  let prevProgress = 0;
  let pulse = 0;
  let emberAcc = 0;
  let lightBase = 3;
  const world = new THREE.Vector3();
  const fwd = new THREE.Vector3(Math.sin(layout.portal.yaw), 0, Math.cos(layout.portal.yaw));

  function emitEmber(burst = 1, forward = 0.4) {
    const x = random.range(-0.9, 0.9);
    const y = random.range(0.3, 3.0);
    world.set(x, y, 0.1).applyMatrix4(group.matrixWorld);
    particles.emit({
      x: world.x, y: world.y, z: world.z,
      vx: fwd.x * forward * burst + random.range(-0.3, 0.3), vy: random.range(0.3, 0.9) * burst, vz: fwd.z * forward * burst + random.range(-0.3, 0.3),
      life: random.range(1.2, 2.2), size: random.range(0.05, 0.1), size1: 0.02,
      color: random() < 0.5 ? '#ffb070' : '#ff7a4a', color1: '#c5303a', drag: 0.6, gravity: -0.15,
    });
  }

  function ring(scaleTo, life, color, height = 0.04, ellipse = false) {
    const mat = additiveMaterial({ map: ringTex, color, opacity: 1 });
    const mesh = new THREE.Mesh(ellipse ? new THREE.PlaneGeometry(2.6, 3.4) : new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat);
    if (ellipse) {
      mesh.position.set(0, 1.62, 0.05);
      group.add(mesh);
    } else {
      mesh.position.set(layout.portal.x, height, layout.portal.z + 0.3);
    }
    effects.add(mesh, life, k => {
      const s = ellipse ? lerp(1, 1.5, k) : lerp(0.3, scaleTo, easeOut(k));
      mesh.scale.setScalar(s);
      mat.opacity = (1 - k) * (ellipse ? 0.9 : 1);
    });
    if (ellipse) { mesh.removeFromParent(); group.add(mesh); }
  }

  function ignite() {
    if (mode === 'dormant' || mode === null) {
      mode = 'opening';
      modeT = 0;
      ring(8, 0.8, 0xff7a3c);
      for (let k = 0; k < 30; k++) emitEmber(2.2, 2.2);
    }
  }

  function collapse() {
    if (mode !== 'closing' && mode !== 'dead') {
      mode = 'closing';
      modeT = 0;
      lightBase = light.intensity;
    }
  }

  function update(snapshot, dt) {
    clock += dt;
    const desired = snapshot.phase === 'dawn' ? 'dead'
      : (snapshot.portal.active || (snapshot.outcome === 'dead' && snapshot.phase === 'night')) ? 'active' : 'dormant';
    if (mode === null) mode = desired;
    if (desired === 'active' && mode === 'dormant') ignite();
    if (desired === 'dead') collapse();
    modeT += dt;
    if (mode === 'opening' && modeT >= 1.2) { mode = 'active'; modeT = 0; }
    if (mode === 'closing' && modeT >= 1.5) { mode = 'dead'; modeT = 0; }

    const p = snapshot.portal.spawnProgress;
    if (mode === 'active' && prevProgress - p > 0.5) {
      pulse = 1;
      ring(0, 0.45, 0xffa070, 0, true);
      for (let k = 0; k < 14; k++) emitEmber(1.8, 1.8);
    }
    prevProgress = p;
    pulse = Math.max(0, pulse - dt / 0.5);
    const flick = 0.82 + 0.18 * Math.sin(clock * 23.0) * Math.sin(clock * 9.7 + 1.0);
    const u = discUniforms;
    u.uTime.value = clock;
    u.uFlicker.value = flick;
    let open = 0; let fissure = 0; let glowLevel = 0; let dark = 1; let lightI = 3; let spillLevel = 0; let emberRate = 0;
    let crackCool = 0;
    if (mode === 'dormant') {
      fissure = 1; lightI = 3 * flick; emberRate = 1.5; glowLevel = 0.12; spillLevel = 0.15;
    } else if (mode === 'opening') {
      const k = modeT / 1.2;
      open = easeOut(k);
      fissure = clamp(1 - k * 1.6);
      u.uGlow.value = 1 + 0.9 * Math.sin(Math.PI * clamp(k));
      lightI = lerp(3, 4.5, easeOut(k)) * (1 + 0.4 * Math.sin(Math.PI * k));
      glowLevel = lerp(0.12, 0.45, k);
      spillLevel = lerp(0.15, 0.35, k);
      emberRate = 10;
    } else if (mode === 'active') {
      open = 1;
      const charge = 0.75 + 0.25 * p;
      u.uGlow.value = charge * (1 + 0.8 * pulse);
      u.uSpin.value = 1 + 0.6 * p;
      u.uWhite.value = clamp((p - 0.8) / 0.2) * 0.55;
      lightI = 4.5 * (0.9 + 0.1 * flick) * (1 + 0.6 * pulse) * (0.85 + 0.15 * p);
      glowLevel = Math.min(0.45, 0.42 * charge + 0.2 * pulse);
      spillLevel = 0.3 + 0.04 * p;
      emberRate = 7 + 5 * p;
    } else if (mode === 'closing') {
      const k = modeT;
      open = clamp(1 - k / 0.6);
      fissure = k < 0.6 ? k / 0.6 : clamp(1 - (k - 0.6) / 0.4);
      dark = clamp(1 - (k - 0.5) / 0.5);
      u.uGlow.value = 1 + 0.5 * open;
      lightI = lerp(lightBase, 0, clamp(k / 1.5));
      glowLevel = 0.45 * open;
      spillLevel = 0.3 * clamp(1 - k / 1.2);
      crackCool = clamp(k / 1.5);
    } else {
      dark = 0; lightI = 0; crackCool = 1;
    }
    if (mode !== 'active' && mode !== 'opening' && mode !== 'closing') u.uGlow.value = 1;
    u.uOpen.value = open;
    u.uFissure.value = fissure;
    u.uDark.value = dark;
    disc.visible = dark > 0.001 || fissure > 0.001 || open > 0.001;
    light.intensity = lightI;
    glowMat.opacity = glowLevel;
    spillMat.opacity = spillLevel;
    crackMat.color.set(0x8c3844).lerp(new THREE.Color(0x4a4650), crackCool);
    emberAcc += emberRate * dt;
    while (emberAcc > 1) {
      emberAcc -= 1;
      emitEmber(1, 0.5);
    }
  }

  return { update, ignite, collapse, textures, group, slabMaterial };
}

function taper(a, b, r0, r1, sides) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const len = start.distanceTo(end);
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize()));
  g.translate(start.x, start.y, start.z);
  return g;
}
