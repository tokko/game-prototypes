// Defended near edge: palisade with gold-capped posts, crates and barrels,
// three hanging lanterns with light pools and two banners.
import * as THREE from 'three';
import { rng, toonMaterial, inkMaterial, additiveMaterial, basicMaterial, buildHull, mergeParts, canvasTexture, glowTexture, between, box, TAU } from '../toon.js';

const WOOD = '#8a5a44';
const WOOD_DARK = '#6a4234';
const GOLD = '#c79a4a';
const IRON = '#4c261a';

export function createDressing({ root, layout, site, gradient, rim, seed }) {
  const random = rng(seed * 17 + 5);
  const ink = inkMaterial(0x12131f);
  const textures = [];
  const solidParts = [];
  const glowParts = [];
  const dummy = new THREE.Object3D();
  const tmp = new THREE.Color();

  // --- palisade -------------------------------------------------------------
  const route = [[-6.5, 3.8], [-5.6, 5.0], [-4.5, 5.75], [-1.5, 5.8], [1.5, 5.75]];
  const roadExit = closestRoadCrossing(site.road, route);
  const logs = [];
  const posts = [];
  let sinceCap = 0;
  for (let s = 0; s < route.length - 1; s++) {
    const [ax, az] = route[s];
    const [bx, bz] = route[s + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const count = Math.round(len / 0.19);
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const x = ax + (bx - ax) * t + random.range(-0.02, 0.02);
      const z = az + (bz - az) * t + random.range(-0.03, 0.03);
      if (Math.hypot(x - roadExit.x, z - roadExit.z) < 0.8) continue;
      sinceCap += len / count;
      if (sinceCap > 1.6) {
        sinceCap = 0;
        posts.push({ x, z, h: 1.15 });
        continue;
      }
      const h = (logs.length % 2 ? 0.8 : 0.95) + random.range(-0.05, 0.05);
      if (!site.sweepClear(x, z, 0, h, 0.09)) continue;
      logs.push({ x, z, h });
    }
  }
  const logGeo = mergeParts([
    { geo: new THREE.CylinderGeometry(0.09, 0.095, 0.82, 7).translate(0, 0.41, 0), color: WOOD },
    { geo: new THREE.ConeGeometry(0.09, 0.18, 7).translate(0, 0.91, 0), color: '#b88566' },
  ]);
  const logMat = toonMaterial({ gradient, rim, rimStrength: 0.5 });
  const logMesh = new THREE.InstancedMesh(logGeo, logMat, logs.length);
  const logHull = new THREE.InstancedMesh(buildHull(logGeo, 0.03), ink, logs.length);
  logs.forEach((l, i) => {
    dummy.position.set(l.x, 0, l.z);
    dummy.rotation.set(random.range(-0.04, 0.04), random() * TAU, random.range(-0.04, 0.04));
    dummy.scale.set(1, l.h, 1);
    dummy.updateMatrix();
    logMesh.setMatrixAt(i, dummy.matrix);
    logHull.setMatrixAt(i, dummy.matrix);
    tmp.setScalar(random.range(0.85, 1.12));
    logMesh.setColorAt(i, tmp);
  });
  logMesh.castShadow = true;
  root.add(logMesh, logHull);
  // Rails behind the logs.
  for (let s = 0; s < route.length - 1; s++) {
    const [ax, az] = route[s];
    const [bx, bz] = route[s + 1];
    for (const y of [0.32, 0.62]) {
      const segs = splitAround([ax, az], [bx, bz], roadExit, 0.85);
      for (const [p, q] of segs) solidParts.push({ geo: between([p[0] - 0.05, y, p[1] - 0.08], [q[0] - 0.05, y, q[1] - 0.08], 0.035, 0.035, 5), color: WOOD_DARK });
    }
  }
  for (const p of posts) {
    solidParts.push({ geo: new THREE.CylinderGeometry(0.13, 0.14, p.h, 8).translate(p.x, p.h / 2, p.z), color: WOOD_DARK });
    solidParts.push({ geo: box(0.3, 0.05, 0.3, [p.x, p.h + 0.02, p.z]), color: GOLD });
    solidParts.push({ geo: new THREE.ConeGeometry(0.15, 0.26, 4).rotateY(Math.PI / 4).translate(p.x, p.h + 0.17, p.z), color: GOLD });
    solidParts.push({ geo: box(0.28, 0.05, 0.28, [p.x, p.h * 0.55, p.z]), color: GOLD });
  }

  // Crates and barrels at z >= 5.5.
  const props = [[-3.0, 6.3], [-2.55, 6.55], [-0.6, 6.4], [0.1, 6.7], [-5.1, 6.0], [1.0, 6.6], [-3.3, 6.85]];
  props.forEach(([x, z], k) => {
    const h = random.range(0.35, 0.5);
    if (!site.sweepClear(x, z, 0, h, 0.3)) return;
    if (k % 3 === 2) {
      solidParts.push({ geo: new THREE.CylinderGeometry(0.19, 0.17, h, 10).translate(x, h / 2, z), color: '#7a4c38' });
      for (const y of [0.2, 0.8]) solidParts.push({ geo: new THREE.CylinderGeometry(0.196, 0.196, 0.035, 10).translate(x, h * y, z), color: '#4a3a3a' });
    } else {
      const g = new THREE.BoxGeometry(h * 1.05, h, h).rotateY(random.range(-0.4, 0.4)).translate(x, h / 2, z);
      solidParts.push({ geo: g, color: '#93653f' });
      solidParts.push({ geo: new THREE.BoxGeometry(h * 1.08, 0.05, h * 1.03).translate(x, h * 0.98, z), color: '#5e3c2c' });
      solidParts.push({ geo: new THREE.BoxGeometry(h * 1.08, 0.05, h * 1.03).translate(x, h * 0.04, z), color: '#5e3c2c' });
    }
  });

  // --- lanterns ---------------------------------------------------------------
  const glowTex = glowTexture(128);
  textures.push(glowTex);
  const lanterns = [];
  for (const [x, z] of [[-5.5, 2.9], [-3.6, 6.1], [0.6, 6.1]]) {
    const armDir = [0.7071, 0.7071];
    const hx = x + armDir[0] * 0.32;
    const hz = z + armDir[1] * 0.32;
    solidParts.push({ geo: new THREE.CylinderGeometry(0.045, 0.06, 1.5, 6).translate(x, 0.75, z), color: '#4e3328' });
    solidParts.push({ geo: between([x, 1.42, z], [hx, 1.42, hz], 0.022, 0.022, 4), color: IRON });
    solidParts.push({ geo: between([x, 1.2, z], [x + armDir[0] * 0.2, 1.42, z + armDir[1] * 0.2], 0.015, 0.015, 4), color: IRON });
    const cageY = 1.12;
    // Hexagonal cage: caps and bars, glass and core unlit.
    solidParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.13, 0.07, 6).translate(hx, cageY + 0.18, hz), color: IRON });
    solidParts.push({ geo: new THREE.ConeGeometry(0.05, 0.08, 6).translate(hx, cageY + 0.25, hz), color: GOLD });
    solidParts.push({ geo: new THREE.CylinderGeometry(0.12, 0.09, 0.05, 6).translate(hx, cageY - 0.16, hz), color: IRON });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      solidParts.push({ geo: between([hx + Math.cos(a) * 0.115, cageY - 0.14, hz + Math.sin(a) * 0.115], [hx + Math.cos(a) * 0.115, cageY + 0.15, hz + Math.sin(a) * 0.115], 0.012, 0.012, 3), color: IRON });
    }
    glowParts.push({ geo: new THREE.CylinderGeometry(0.105, 0.105, 0.28, 6).translate(hx, cageY, hz), color: '#f49e3e', glow: 1 });
    glowParts.push({ geo: new THREE.SphereGeometry(0.06, 8, 6).translate(hx, cageY, hz), color: '#fdf19e', glow: 1 });
    const light = new THREE.PointLight(0xffb055, 5, 5, 2);
    light.position.set(hx, cageY, hz);
    root.add(light);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb055, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    halo.material.toneMapped = false;
    halo.scale.setScalar(0.85);
    halo.position.set(hx, cageY, hz);
    halo.renderOrder = 5;
    root.add(halo);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), additiveMaterial({ map: glowTex, color: 0xe98a35, opacity: 0.35 }));
    pool.position.set(hx, 0.025, hz);
    pool.renderOrder = 1;
    root.add(pool);
    lanterns.push({ light, halo, pool, base: 0.35 });
  }

  // --- banners ----------------------------------------------------------------
  const bannerTex = canvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c9965e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2f5390';
    ctx.beginPath();
    const b = 10;
    ctx.moveTo(b, b);
    ctx.lineTo(w - b, b);
    ctx.lineTo(w - b, h * 0.8);
    ctx.lineTo(w / 2, h - b * 1.6);
    ctx.lineTo(b, h * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,70,0.5)';
    ctx.lineWidth = 3;
    for (let y = 30; y < h * 0.8; y += 26) {
      ctx.beginPath(); ctx.moveTo(b + 4, y); ctx.lineTo(w - b - 4, y + 4); ctx.stroke();
    }
  });
  textures.push(bannerTex);
  const glyphTex = canvasTexture(64, 96, (ctx, w, h) => {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w / 2, 6); ctx.lineTo(w - 8, h / 2); ctx.lineTo(w / 2, h - 6); ctx.lineTo(8, h / 2); ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w / 2, 24); ctx.lineTo(w / 2, h - 24); ctx.stroke();
  });
  textures.push(glyphTex);
  const banners = [];
  for (const [x, z] of [[-5.7, 3.9], [-2.0, 6.5]]) {
    const H = 2.1;
    solidParts.push({ geo: new THREE.CylinderGeometry(0.04, 0.05, H, 6).translate(x, H / 2, z), color: '#4e3328' });
    solidParts.push({ geo: new THREE.ConeGeometry(0.06, 0.2, 4).translate(x, H + 0.1, z), color: GOLD });
    solidParts.push({ geo: new THREE.SphereGeometry(0.05, 6, 4).translate(x, H, z), color: GOLD });
    const bar = between([x - 0.3, H - 0.12, z + 0.3], [x + 0.3, H - 0.12, z - 0.3], 0.022, 0.022, 5);
    solidParts.push({ geo: bar, color: '#5e3c2c' });
    const pivot = new THREE.Group();
    pivot.position.set(x + 0.04, H - 0.15, z + 0.04);
    pivot.rotation.y = Math.PI / 4;
    const shape = new THREE.Shape();
    shape.moveTo(-0.2, 0); shape.lineTo(0.2, 0); shape.lineTo(0.2, -0.76); shape.lineTo(0, -0.95); shape.lineTo(-0.2, -0.76); shape.closePath();
    const cloth = new THREE.ShapeGeometry(shape);
    const uv = cloth.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 0.2) / 0.4, 1 + uv.getY(i) / 0.95);
    const clothMat = toonMaterial({ gradient, rim, rimStrength: 0.5, vertexColors: false, map: bannerTex, side: THREE.DoubleSide });
    const clothMesh = new THREE.Mesh(cloth, clothMat);
    clothMesh.castShadow = true;
    const glyph = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.24), basicMaterial({ map: glyphTex, color: 0x5bc4d3, transparent: true, depthWrite: false }));
    glyph.position.set(0, -0.5, 0.004);
    clothMesh.add(glyph);
    pivot.add(clothMesh);
    root.add(pivot);
    banners.push({ pivot, phase: random() * TAU });
  }

  // --- merged static props ----------------------------------------------------
  const propMat = toonMaterial({ gradient, rim, rimStrength: 0.5, glow: true });
  const solidGeo = mergeParts(solidParts);
  const propMesh = new THREE.Mesh(solidGeo, propMat);
  propMesh.castShadow = true;
  propMesh.receiveShadow = true;
  propMesh.add(new THREE.Mesh(buildHull(solidGeo, 0.03), ink));
  root.add(propMesh);
  const glowMesh = new THREE.Mesh(mergeParts(glowParts), propMat);
  root.add(glowMesh);

  return {
    lanterns,
    textures,
    update(time, lanternLevel) {
      for (const [i, b] of banners.entries()) {
        b.pivot.rotation.z = Math.sin(time * 0.9 + b.phase) * 0.035;
        b.pivot.rotation.x = Math.sin(time * 0.7 + b.phase * 1.3) * 0.02;
        b.pivot.children[0].rotation.y = Math.sin(time * 0.5 + i) * 0.05;
      }
      const flicker = 0.94 + 0.06 * Math.sin(time * 13.1) * Math.sin(time * 7.3);
      for (const l of lanterns) {
        l.light.intensity = lanternLevel * flicker;
        const k = Math.min(1, lanternLevel / 5);
        l.pool.material.opacity = 0.35 * k * flicker;
        l.halo.material.opacity = 0.55 * k;
      }
      propMat.userData.u.uGlowGain.value = 0.35 + 0.65 * Math.min(1, lanternLevel / 5);
    },
  };
}

function closestRoadCrossing(road, route) {
  let best = { d: Infinity, x: 0, z: 0 };
  for (const p of road) {
    for (let s = 0; s < route.length - 1; s++) {
      const [ax, az] = route[s];
      const [bx, bz] = route[s + 1];
      const dx = bx - ax; const dz = bz - az;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz)));
      const d = Math.hypot(p.x - (ax + dx * t), p.z - (az + dz * t));
      if (d < best.d) best = { d, x: ax + dx * t, z: az + dz * t };
    }
  }
  return best;
}

function splitAround(a, b, gap, radius) {
  const dx = b[0] - a[0]; const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  const t = ((gap.x - a[0]) * dx + (gap.z - a[1]) * dz) / len2;
  const d = Math.hypot(a[0] + dx * t - gap.x, a[1] + dz * t - gap.z);
  if (d > radius || t < -0.2 || t > 1.2) return [[a, b]];
  const len = Math.sqrt(len2);
  const t0 = t - radius / len;
  const t1 = t + radius / len;
  const out = [];
  const at = s => [a[0] + dx * s, a[1] + dz * s];
  if (t0 > 0.02) out.push([a, at(Math.min(1, t0))]);
  if (t1 < 0.98) out.push([at(Math.max(0, t1)), b]);
  return out;
}
