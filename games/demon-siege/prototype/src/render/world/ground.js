// Painted ground (inner high-res square over an outer sheet) and low scatter:
// grass tufts, lupins, stones, pebbles and the layout's low scenery clumps.
import * as THREE from 'three';
import { rng, toonMaterial, inkMaterial, buildHull, flat, mergeParts, TAU, clamp } from '../toon.js';

const INNER = { minX: -5.5, maxX: 5.5, minZ: -5.5, maxZ: 5.5 };
const OUTER = { minX: -11, maxX: 9.5, minZ: -7.2, maxZ: 9.5 };

export function createGround({ root, layout, site, solids, gradient, rim, seed }) {
  const random = rng(seed * 31 + 7);
  const items = planPaint(random, site, layout, solids);
  const textures = [];

  function paintCanvas(rect, width, height, fadeEdges) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const sx = width / (rect.maxX - rect.minX);
    const sz = height / (rect.maxZ - rect.minZ);
    ctx.setTransform(sx, 0, 0, sz, -rect.minX * sx, -rect.minZ * sz);
    drawItems(ctx, items, rect, Math.min(sx, sz));
    if (fadeEdges) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      const m = 0.08;
      const gx = ctx.createLinearGradient(0, 0, width, 0);
      gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(m, 'rgba(0,0,0,1)');
      gx.addColorStop(1 - m, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gx;
      ctx.fillRect(0, 0, width, height);
      const gz = ctx.createLinearGradient(0, 0, 0, height);
      gz.addColorStop(0, 'rgba(0,0,0,0)'); gz.addColorStop(m, 'rgba(0,0,0,1)');
      gz.addColorStop(1 - m, 'rgba(0,0,0,1)'); gz.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gz;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    textures.push(texture);
    return texture;
  }

  function sheet(rect, texture, y, transparent) {
    const geometry = new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate((rect.minX + rect.maxX) / 2, y, (rect.minZ + rect.maxZ) / 2);
    const material = toonMaterial({ gradient, rim, vertexColors: false, map: texture, transparent });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }

  sheet(OUTER, paintCanvas(OUTER, 1024, 1024, false), 0, false);
  const inner = sheet(INNER, paintCanvas(INNER, 2048, 2048, true), 0.01, true);
  inner.renderOrder = -5;
  inner.material.depthWrite = true;

  const { stoneMat } = buildScatter({ root, layout, site, solids, gradient, rim, random });
  return { textures, stoneMat };
}

// ---------------------------------------------------------------------------

function planPaint(random, site, layout, solids) {
  const items = [];
  const road = site.road;
  const grassSet = ['#5c7c4f', '#86a05e', '#5a8068'];
  // 1. blotches
  for (let i = 0; i < 46; i++) {
    items.push({ t: 'blotch', x: random.range(OUTER.minX, OUTER.maxX), z: random.range(OUTER.minZ, OUTER.maxZ), r: random.range(0.4, 1.25), c: random.pick(grassSet), a: 0.35 });
  }
  for (let i = 0; i < 260; i++) {
    items.push({ t: 'blotch', x: random.range(OUTER.minX, OUTER.maxX), z: random.range(OUTER.minZ, OUTER.maxZ), r: random.range(0.12, 0.35), c: random.pick(grassSet), a: 0.3 });
  }
  // 2. road layers
  items.push({ t: 'road', road });
  for (let i = 0; i < 320; i++) {
    const index = Math.floor(random() * road.length);
    const p = road[index];
    const next = road[Math.min(road.length - 1, index + 1)];
    const tangent = Math.atan2(next.z - p.z, next.x - p.x);
    const ang = tangent + random.sign() * Math.PI / 2;
    const off = p.w / 2 + random.range(-0.12, 0.06);
    items.push({ t: 'blob', x: p.x + Math.cos(ang) * off, z: p.z + Math.sin(ang) * off, r: random.range(0.05, 0.16), c: random.pick(['#6f8f5a', '#5c7c4f', '#6a8a56']), a: 1, ang: tangent, seed: random() * 1000 });
  }
  for (let i = 0; i < 80; i++) {
    const p = road[Math.floor(random() * road.length)];
    const ang = random() * TAU;
    const off = p.w / 2 + random.range(0, 0.45);
    items.push({ t: 'blob', x: p.x + Math.cos(ang) * off, z: p.z + Math.sin(ang) * off, r: random.range(0.03, 0.11), c: random.pick(['#b8906f', '#a8846e', '#c9a07d']), a: 0.5, ang: random() * TAU, seed: random() * 1000 });
  }
  for (let i = 0; i < 8; i++) {
    const p = road[Math.floor(random.range(0.05, 0.95) * road.length)];
    const ang = random() * TAU;
    const off = p.w / 2 + random.range(0.3, 0.9);
    items.push({ t: 'soil', x: p.x + Math.cos(ang) * off, z: p.z + Math.sin(ang) * off, r: random.range(0.25, 0.5), seed: random() * 1000 });
  }
  // 3. cracks, mostly on the road
  for (let i = 0; i < 320; i++) {
    let x; let z;
    if (random() < 0.85) {
      const p = road[Math.floor(random() * road.length)];
      const ang = random() * TAU;
      const off = random() * p.w * 0.42;
      x = p.x + Math.cos(ang) * off; z = p.z + Math.sin(ang) * off;
    } else {
      x = random.range(-5, 5); z = random.range(-4.5, 4.5);
    }
    const pts = [[x, z]];
    let a = random() * TAU;
    const n = 3 + Math.floor(random() * 3);
    for (let k = 0; k < n; k++) {
      a += random.range(-1.1, 1.1);
      const l = random.range(0.05, 0.14);
      x += Math.cos(a) * l; z += Math.sin(a) * l;
      pts.push([x, z]);
    }
    items.push({ t: 'crack', pts, w: random.range(0.006, 0.011) });
  }
  // 4. pebbles and chips
  for (let i = 0; i < 200; i++) {
    const x = random.range(OUTER.minX, OUTER.maxX);
    const z = random.range(OUTER.minZ, OUTER.maxZ);
    const rd = site.roadDistance(x, z);
    if (rd.d < rd.w * 0.3 && random() < 0.6) continue;
    items.push({ t: 'pebble', x, z, r: random.range(0.025, 0.07), e: random.range(0.5, 0.9), a: random() * TAU, c: random.pick(['#6f7590', '#62688a', '#777d9c']) });
  }
  // 5. grass strokes along the up-screen diagonal
  let placed = 0;
  let guard = 0;
  while (placed < 6400 && guard++ < 40000) {
    const x = random.range(OUTER.minX, OUTER.maxX);
    const z = random.range(OUTER.minZ, OUTER.maxZ);
    const rd = site.roadDistance(x, z);
    if (rd.d < rd.w * 0.5 - 0.05) continue;
    const edge = Math.exp(-((rd.d - rd.w * 0.5) ** 2) / 0.12);
    const cliff = Math.exp(-(site.cliffEdgeDistance(x, z) ** 2) / 0.3);
    if (random() > 0.35 + 0.65 * Math.max(edge, cliff)) continue;
    if (solids(x, z, -0.05) || site.onObstacle(x, z, -0.05)) continue;
    const l = random.range(0.06, 0.15);
    const a = -Math.PI * 0.75 + random.range(-0.45, 0.45);
    const dark = random() < 0.55;
    items.push({ t: 'stroke', x, z, dx: Math.cos(a) * l, dz: Math.sin(a) * l, c: dark ? random.pick(['#4d6b44', '#557548', '#4a6650']) : random.pick(['#8fae66', '#9ab872', '#7fa062']) });
    placed++;
  }
  // 6. flower specks and dry tufts
  for (let g = 0; g < 34; g++) {
    const x = random.range(OUTER.minX, OUTER.maxX);
    const z = random.range(OUTER.minZ, OUTER.maxZ);
    const rd = site.roadDistance(x, z);
    if (rd.d < rd.w * 0.6) continue;
    const n = 4 + Math.floor(random() * 8);
    const c = random() < 0.75 ? random.pick(['#3f6fe0', '#2f58c8', '#6f9cff']) : '#e8e8f0';
    for (let k = 0; k < n; k++) items.push({ t: 'speck', x: x + random.range(-0.3, 0.3), z: z + random.range(-0.3, 0.3), r: random.range(0.015, 0.03), c });
  }
  for (let i = 0; i < 40; i++) {
    const x = random.range(OUTER.minX, OUTER.maxX);
    const z = random.range(OUTER.minZ, OUTER.maxZ);
    if (site.roadDistance(x, z).d < 1.1) continue;
    items.push({ t: 'dry', x, z, seed: random() * 1000 });
  }
  // 7. contact darkening and portal scorch
  items.push({ t: 'contact', rects: [...layout.cliffs, ...solids.rects] });
  items.push({ t: 'scorch', x: layout.portal.x, z: layout.portal.z - 0.1, r: 1.6 });
  for (const o of site.obstacles) items.push({ t: 'shade', x: o.x, z: o.z, r: o.radius * (o.kind === 'rock' ? 1.35 : 1.6) });
  return items;
}

function drawItems(ctx, items, rect, pxPerUnit) {
  const inRect = (x, z, pad) => x > rect.minX - pad && x < rect.maxX + pad && z > rect.minZ - pad && z < rect.maxZ + pad;
  const blur = px => `blur(${Math.max(0, px).toFixed(1)}px)`;
  ctx.fillStyle = '#6f8f5a';
  ctx.fillRect(rect.minX, rect.minZ, rect.maxX - rect.minX, rect.maxZ - rect.minZ);
  for (const it of items) {
    switch (it.t) {
      case 'blotch': {
        if (!inRect(it.x, it.z, it.r)) break;
        const g = ctx.createRadialGradient(it.x, it.z, 0, it.x, it.z, it.r);
        g.addColorStop(0, hexA(it.c, it.a));
        g.addColorStop(0.7, hexA(it.c, it.a * 0.6));
        g.addColorStop(1, hexA(it.c, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(it.x, it.z, it.r, 0, TAU);
        ctx.fill();
        break;
      }
      case 'road': drawRoad(ctx, it.road); break;
      case 'blob': {
        if (!inRect(it.x, it.z, it.r * 2)) break;
        // Ragged seven-point ellipse stretched 1.6 x 0.6 along the road tangent.
        const r = rng(it.seed | 0);
        const ca = Math.cos(it.ang); const sa = Math.sin(it.ang);
        ctx.globalAlpha = it.a;
        ctx.fillStyle = it.c;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * TAU + r.range(-0.25, 0.25);
          const rr = it.r * r.range(0.65, 1.15);
          const lx = Math.cos(a) * rr * 1.6;
          const lz = Math.sin(a) * rr * 0.6;
          ctx.lineTo(it.x + lx * ca - lz * sa, it.z + lx * sa + lz * ca);
        }
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        break;
      }
      case 'soil': {
        if (!inRect(it.x, it.z, it.r)) break;
        const r = rng(it.seed | 0);
        ctx.fillStyle = '#a8846e';
        ctx.beginPath();
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * TAU;
          const rr = it.r * r.range(0.6, 1.1);
          ctx.lineTo(it.x + Math.cos(a) * rr, it.z + Math.sin(a) * rr * 0.8);
        }
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'crack': {
        if (!inRect(it.pts[0][0], it.pts[0][1], 1)) break;
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#7a5a55';
        ctx.lineWidth = it.w;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        it.pts.forEach(([x, z], k) => (k ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'pebble': {
        if (!inRect(it.x, it.z, 0.1)) break;
        ctx.fillStyle = '#3c3a4a';
        ctx.beginPath();
        ctx.ellipse(it.x + it.r * 0.15, it.z + it.r * 0.3, it.r, it.r * it.e, it.a, 0, TAU);
        ctx.fill();
        ctx.fillStyle = it.c;
        ctx.beginPath();
        ctx.ellipse(it.x, it.z, it.r, it.r * it.e, it.a, 0, TAU);
        ctx.fill();
        break;
      }
      case 'stroke': {
        if (!inRect(it.x, it.z, 0.2)) break;
        ctx.strokeStyle = it.c;
        ctx.lineWidth = 0.018;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(it.x, it.z);
        ctx.lineTo(it.x + it.dx, it.z + it.dz);
        ctx.stroke();
        break;
      }
      case 'speck': {
        if (!inRect(it.x, it.z, 0.05)) break;
        ctx.fillStyle = it.c;
        ctx.beginPath();
        ctx.arc(it.x, it.z, it.r, 0, TAU);
        ctx.fill();
        break;
      }
      case 'dry': {
        if (!inRect(it.x, it.z, 0.3)) break;
        const r = rng(it.seed | 0);
        ctx.strokeStyle = '#a39a55';
        ctx.lineWidth = 0.016;
        for (let k = 0; k < 7; k++) {
          const a = -Math.PI * 0.75 + r.range(-0.8, 0.8);
          const l = r.range(0.08, 0.18);
          ctx.beginPath();
          ctx.moveTo(it.x, it.z);
          ctx.lineTo(it.x + Math.cos(a) * l, it.z + Math.sin(a) * l);
          ctx.stroke();
        }
        break;
      }
      case 'contact': {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.filter = blur(0.22 * pxPerUnit);
        ctx.strokeStyle = 'rgba(58,63,85,0.42)';
        ctx.lineWidth = 0.6;
        for (const c of it.rects) {
          if (!inRect((c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2, 12)) continue;
          ctx.strokeRect(c.minX, c.minZ, c.maxX - c.minX, c.maxZ - c.minZ);
        }
        ctx.restore();
        break;
      }
      case 'scorch': {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const g = ctx.createRadialGradient(it.x, it.z, 0, it.x, it.z, it.r);
        g.addColorStop(0, 'rgba(90,48,48,0.75)');
        g.addColorStop(0.6, 'rgba(90,48,48,0.4)');
        g.addColorStop(1, 'rgba(90,48,48,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(it.x, it.z + 0.3, it.r, it.r * 1.2, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(58,63,85,0.3)';
        ctx.fillRect(it.x - 1.9, it.z - 1.0, 3.8, 0.7);
        ctx.restore();
        break;
      }
      case 'shade': {
        if (!inRect(it.x, it.z, it.r)) break;
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const g = ctx.createRadialGradient(it.x, it.z, 0, it.x, it.z, it.r);
        g.addColorStop(0, 'rgba(58,63,85,0.55)');
        g.addColorStop(0.65, 'rgba(58,63,85,0.3)');
        g.addColorStop(1, 'rgba(58,63,85,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(it.x, it.z, it.r, 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      }
      default: break;
    }
  }
}

function drawRoad(ctx, road) {
  const layer = (color, radius, offset = () => 0) => {
    ctx.fillStyle = color;
    for (let i = 0; i < road.length; i++) {
      const p = road[i];
      const q = road[Math.min(road.length - 1, i + 1)];
      const a = Math.atan2(q.z - p.z, q.x - p.x) + Math.PI / 2;
      const o = offset(p);
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * o, p.z + Math.sin(a) * o, Math.max(0.02, radius(p)), 0, TAU);
      ctx.fill();
    }
  };
  layer('#a8846e', p => p.w / 2 + 0.08);
  layer('#c9a07d', p => p.w / 2 - 0.12);
  layer('#d4ae8c', () => 0.4, p => 0.18 * Math.sin(p.s * 0.9));
  ctx.globalAlpha = 0.5;
  layer('#c9a07d', () => 0.16, p => 0.18 * Math.sin(p.s * 0.9) + 0.22 * Math.sin(p.s * 2.3));
  ctx.globalAlpha = 1;
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// --- scatter -----------------------------------------------------------------

function buildScatter({ root, layout, site, solids, gradient, rim, random }) {
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const ink = inkMaterial(0x12131f);

  // Grass tuft: five blades bent outward, dark base to light tip.
  const blades = [];
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * TAU + 0.3;
    const lean = 0.28 + (b % 2) * 0.12;
    const ox = Math.cos(a) * lean;
    const oz = Math.sin(a) * lean;
    const px = -Math.sin(a) * 0.03;
    const pz = Math.cos(a) * 0.03;
    const mx = ox * 0.45;
    const mz = oz * 0.45;
    blades.push(
      [px, 0, pz], [-px, 0, -pz], [mx - px * 0.6, 0.55, mz - pz * 0.6],
      [px, 0, pz], [mx - px * 0.6, 0.55, mz - pz * 0.6], [mx + px * 0.6, 0.55, mz + pz * 0.6],
      [mx - px * 0.6, 0.55, mz - pz * 0.6], [ox, 1, oz], [mx + px * 0.6, 0.55, mz + pz * 0.6],
    );
  }
  const tuftGeo = new THREE.BufferGeometry();
  tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(blades.flat(), 3));
  const tuftColors = [];
  const base = new THREE.Color('#4f6e45');
  const tip = new THREE.Color('#a8c27a');
  for (const p of blades) {
    tmpColor.copy(base).lerp(tip, p[1]);
    tuftColors.push(tmpColor.r, tmpColor.g, tmpColor.b);
  }
  tuftGeo.setAttribute('color', new THREE.Float32BufferAttribute(tuftColors, 3));
  tuftGeo.computeVertexNormals();
  // Point all normals up-ish so tufts light like the ground they sit on.
  const tn = tuftGeo.attributes.normal;
  for (let i = 0; i < tn.count; i++) tn.setXYZ(i, tn.getX(i) * 0.3, 1, tn.getZ(i) * 0.3);
  tn.needsUpdate = true;

  const tufts = [];
  let guard = 0;
  while (tufts.length < 900 && guard++ < 20000) {
    const x = random.range(-10.5, 9.2);
    const z = random.range(-7.0, 9.3);
    if (solids(x, z, 0.02) || site.onObstacle(x, z, 0.05)) continue;
    const rd = site.roadDistance(x, z);
    if (rd.d < rd.w * 0.5 - 0.02) continue;
    const nearCliff = site.cliffEdgeDistance(x, z) < 0.6;
    const outside = !site.nearWalkable(x, z, 0);
    const nearRoad = rd.d < rd.w * 0.5 + 0.55;
    if (!nearCliff && !outside && random() < 0.45) continue;
    const h = nearRoad ? random.range(0.06, 0.12) : nearCliff || outside ? random.range(0.14, 0.3) : random.range(0.09, 0.18);
    tufts.push({ x, z, h, c: random.pick(['#6f8f5a', '#86a05e', '#5a8068', '#7a9a5e', '#a39a55']) });
  }
  for (const o of site.obstacles) {
    if (o.kind !== 'rock') continue;
    const count = 5 + Math.floor(random() * 4);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU + random.range(-0.3, 0.3);
      const d = o.radius + random.range(0.03, 0.22);
      tufts.push({ x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, h: random.range(0.1, 0.2), c: random.pick(['#6f8f5a', '#86a05e', '#7a9a5e']) });
    }
  }
  const tuftMat = toonMaterial({ gradient, rim, side: THREE.DoubleSide });
  const tuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tufts.length);
  tufts.forEach((t, i) => {
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, random() * TAU, 0);
    dummy.scale.set(t.h * 0.9, t.h, t.h * 0.9);
    dummy.updateMatrix();
    tuftMesh.setMatrixAt(i, dummy.matrix);
    tmpColor.set(t.c).multiplyScalar(1.35);
    tuftMesh.setColorAt(i, tmpColor);
  });
  tuftMesh.receiveShadow = true;
  root.add(tuftMesh);

  // Lupins: stacked dots on a short stem.
  const spikeParts = [];
  for (let k = 0; k < 5; k++) {
    const g = new THREE.OctahedronGeometry(0.028 - k * 0.003, 0);
    g.translate(0, 0.05 + k * 0.032, 0);
    spikeParts.push({ geo: g, color: k >= 3 ? '#6f9cff' : '#2663dd' });
  }
  spikeParts.push({ geo: new THREE.CylinderGeometry(0.006, 0.008, 0.08, 4).translate(0, 0.04, 0), color: '#3d5a3a' });
  const spikeGeo = mergeParts(spikeParts);
  const flowerSpots = [];
  for (let c = 0; c < 18 && flowerSpots.length < 140; c++) {
    let cx; let cz; let tries = 0;
    do {
      cx = random.range(-9, 8.5); cz = random.range(-6, 8.5);
      tries++;
    } while (tries < 40 && (solids(cx, cz, 0) || site.roadDistance(cx, cz).d < 1.4 || site.cliffEdgeDistance(cx, cz) > 1.4 && random() < 0.6));
    const n = 5 + Math.floor(random() * 5);
    for (let k = 0; k < n; k++) {
      const x = cx + random.range(-0.35, 0.35);
      const z = cz + random.range(-0.35, 0.35);
      if (solids(x, z, 0) || site.onObstacle(x, z, 0.05)) continue;
      flowerSpots.push({ x, z, s: random.range(0.8, 1.3), c: random() < 0.15 ? '#e8e8f0' : random() < 0.5 ? '#2663dd' : '#1e45ad' });
    }
  }
  const flowerMat = toonMaterial({ gradient, rim, lift: 0.3 });
  const flowers = new THREE.InstancedMesh(spikeGeo, flowerMat, Math.max(1, flowerSpots.length));
  flowerSpots.forEach((f, i) => {
    dummy.position.set(f.x, 0, f.z);
    dummy.rotation.set(random.range(-0.15, 0.15), random() * TAU, random.range(-0.15, 0.15));
    dummy.scale.setScalar(f.s);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    tmpColor.set(f.c === '#e8e8f0' ? '#ffffff' : f.c === '#1e45ad' ? '#a8b8ff' : '#ffffff');
    flowers.setColorAt(i, tmpColor);
  });
  flowers.count = flowerSpots.length;
  root.add(flowers);

  // Stones: squashed jittered icosahedra with lighter tops.
  function stoneGeometry(seedValue) {
    const r = rng(seedValue);
    const g = flat(new THREE.IcosahedronGeometry(1, 0));
    const p = g.attributes.position;
    const map = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!map.has(key)) map.set(key, [r.range(0.8, 1.15), r.range(0.8, 1.15), r.range(0.8, 1.15)]);
      const j = map.get(key);
      p.setXYZ(i, p.getX(i) * j[0], Math.max(-0.2, p.getY(i)) * j[1], p.getZ(i) * j[2]);
    }
    g.computeVertexNormals();
    const colors = [];
    const n = g.attributes.normal;
    const low = new THREE.Color('#727c96').multiplyScalar(0.9);
    const top = new THREE.Color('#8d97ab').multiplyScalar(0.9);
    for (let i = 0; i < n.count; i++) {
      tmpColor.copy(low).lerp(top, clamp(n.getY(i) * 0.9 + 0.1));
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }
  // Obstacle rock: a small faceted skin (6-7 point footprint, a mid ring at
  // 55 percent pushed out, a cap ring inset 30 percent, all jittered) plus a
  // leaning shard and a chip, one crack strip and one moss strip. Normalised
  // to radius 1 and height 1; cliff colours with a darker underside.
  function slabCluster(seedValue) {
    const r = rng(seedValue);
    const pos = [];
    const col = [];
    const body = new THREE.Color('#727c96');
    const top = new THREE.Color('#8d97ab');
    const ink = new THREE.Color('#151522');
    const mossC = new THREE.Color('#748c3e');
    const tri = (a, b, c, color, hint) => {
      const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
      const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
      const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx;
      if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) [b, c] = [c, b];
      pos.push(...a, ...b, ...c);
      for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
      return Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
    };
    const quadR = (a, b, c, d, color, hint) => {
      if (r() < 0.5) { tri(a, b, c, color, hint); tri(a, c, d, color, hint); } else { tri(a, b, d, color, hint); tri(b, c, d, color, hint); }
    };
    const rock = (cx, cz, radius, height, lean, sides) => {
      const rot = r() * TAU;
      const j = () => r.range(0.88, 1.12);
      const base = []; const mid = []; const cap = [];
      // Flat slanted cap plane (one shared tilt) over a low, wide shoulder.
      const tx = r.range(-0.1, 0.1); const tz = r.range(-0.1, 0.1);
      const plane = (x, z) => height + tx * (x - cx) + tz * (z - cz);
      for (let k = 0; k < sides; k++) {
        const a = rot + (k / sides) * TAU + r.range(-0.12, 0.12);
        const ca = Math.cos(a); const sa = Math.sin(a);
        base.push([cx + ca * radius * j(), -0.05, cz + sa * radius * j()]);
        mid.push([cx + ca * radius * 1.12 * j() + lean[0] * 0.4, height * 0.4 * j(), cz + sa * radius * 1.12 * j() + lean[1] * 0.4]);
        const px = cx + ca * radius * 0.55 * j() + lean[0];
        const pz = cz + sa * radius * 0.55 * j() + lean[1];
        cap.push([px, plane(px, pz), pz]);
      }
      const centre = [cx + lean[0], plane(cx + lean[0], cz + lean[1]), cz + lean[1]];
      const rimC = top.clone().multiplyScalar(1.3);
      for (let k = 0; k < sides; k++) {
        const k2 = (k + 1) % sides;
        const ang = rot + ((k + 0.5) / sides) * TAU;
        const hint = [Math.cos(ang), 0.2, Math.sin(ang)];
        quadR(base[k], base[k2], mid[k2], mid[k], body.clone().multiplyScalar(0.82 * r.range(0.88, 1.12)), hint);
        quadR(mid[k], mid[k2], cap[k2], cap[k], body.clone().multiplyScalar(r.range(0.88, 1.12)), [hint[0], 0.6, hint[2]]);
        tri(centre, cap[k], cap[k2], top.clone().multiplyScalar(r.range(0.88, 1.12)), [0, 1, 0]);
        // Light rim along the cap edge.
        const ia = cap[k].map((v, i) => v + (centre[i] - v) * 0.16);
        const ib = cap[k2].map((v, i) => v + (centre[i] - v) * 0.16);
        const lift = p3 => [p3[0], p3[1] + 0.012, p3[2]];
        tri(lift(cap[k]), lift(cap[k2]), lift(ib), rimC, [0, 1, 0]);
        tri(lift(cap[k]), lift(ib), lift(ia), rimC, [0, 1, 0]);
      }
      return { base, mid, cap, centre, rot, sides };
    };
    const main = rock(0, 0, 0.74, 1, [r.range(-0.06, 0.06), r.range(-0.06, 0.06)], r() < 0.5 ? 5 : 6);
    const sa = r() * TAU;
    rock(Math.cos(sa) * 0.62, Math.sin(sa) * 0.62, 0.32, 0.6, [Math.cos(sa) * 0.14, Math.sin(sa) * 0.14], 5);
    const sb = sa + r.range(0.7, 1.2);
    rock(Math.cos(sb) * 0.78, Math.sin(sb) * 0.78, 0.18, 0.3, [0, 0], 5);
    // One crack strip down a face and one moss strip along a cap edge.
    const k = Math.floor(r() * main.sides);
    const a0 = main.cap[k]; const a1 = main.mid[k]; const a2 = main.base[k];
    const strip = (p, q, w, color, lift, out) => {
      const ex = q[0] - p[0]; const ez = q[2] - p[2];
      const l = Math.hypot(ex, ez) || 1;
      const px = -ez / l * w; const pz = ex / l * w;
      const o = [out[0] * lift, lift * 0.5, out[1] * lift];
      const P = (v, sgn) => [v[0] + px * sgn + o[0], v[1] + o[1], v[2] + pz * sgn + o[2]];
      tri(P(p, -1), P(p, 1), P(q, 1), color, [out[0], 0.5, out[1]]);
      tri(P(p, -1), P(q, 1), P(q, -1), color, [out[0], 0.5, out[1]]);
    };
    const outK = [Math.cos(main.rot + (k / main.sides) * TAU), Math.sin(main.rot + (k / main.sides) * TAU)];
    const cw = 0.03;
    const crack = (p, q) => {
      const tx = q[0] - p[0]; const tz = q[2] - p[2];
      const side = [-outK[1], outK[0]];
      const P = (v, sgn) => [v[0] + side[0] * cw * sgn + outK[0] * 0.012, v[1], v[2] + side[1] * cw * sgn + outK[1] * 0.012];
      tri(P(p, -1), P(p, 1), P(q, 1), ink, [outK[0], 0, outK[1]]);
      tri(P(p, -1), P(q, 1), P(q, -1), ink, [outK[0], 0, outK[1]]);
      return tx + tz;
    };
    crack(a0, a1);
    crack(a1, a2);
    const m = (k + 2) % main.sides;
    strip(main.cap[m], main.cap[(m + 1) % main.sides], 0.06, mossC, 0.02, [0, 0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }

  const stones = [];
  guard = 0;
  while (stones.length < 28 && guard++ < 6000) {
    const x = random.range(-10, 9);
    const z = random.range(-6.8, 9);
    if (solids(x, z, -0.25) || site.onObstacle(x, z, 0.25)) continue;
    const rd = site.roadDistance(x, z);
    if (rd.d < rd.w * 0.55) continue;
    const nearFeature = site.cliffEdgeDistance(x, z) < 0.8 || Math.abs(rd.d - rd.w * 0.5) < 0.8
      || site.obstacles.some(o => o.kind === 'rock' && Math.hypot(x - o.x, z - o.z) < o.radius + 0.8);
    if (!nearFeature && random() < 0.7) continue;
    const walk = site.nearWalkable(x, z, 0);
    const size = walk ? random.range(0.15, 0.4) : random.range(0.2, 0.6);
    const h = walk ? Math.min(0.14, size * 0.45) : size * 0.6;
    stones.push({ x, z, sx: size / 2, sy: h, sz: size / 2 * random.range(0.7, 1) });
  }
  const boulders = [];
  for (const entry of layout.scenery) {
    if (entry.kind !== 'rock') continue;
    if (Number.isFinite(entry.radius) || Number.isFinite(entry.height)) {
      const radius = Number.isFinite(entry.radius) ? entry.radius : 0.45;
      boulders.push({ x: entry.x, z: entry.z, r: radius, h: Number.isFinite(entry.height) ? entry.height : clamp(0.6 + 0.25 * (entry.scale ?? 1), 0.6, 1.0), yaw: entry.yaw ?? 0 });
      continue;
    }
    for (let k = 0; k < 3; k++) {
      const size = random.range(0.14, 0.3) * entry.scale;
      stones.push({ x: entry.x + random.range(-0.25, 0.25), z: entry.z + random.range(-0.25, 0.25), sx: size / 2, sy: Math.min(0.14, size * 0.45), sz: size / 2 });
    }
  }
  const stoneGeo = stoneGeometry(911);
  const stoneMat = toonMaterial({ gradient, rim, rimStrength: 0.5 });
  const stoneMesh = new THREE.InstancedMesh(stoneGeo, stoneMat, stones.length);
  const stoneHull = new THREE.InstancedMesh(buildHull(stoneGeo, 0.03), ink, stones.length);
  stones.forEach((s, i) => {
    dummy.position.set(s.x, 0, s.z);
    dummy.rotation.set(0, random() * TAU, 0);
    dummy.scale.set(s.sx, s.sy, s.sz);
    dummy.updateMatrix();
    stoneMesh.setMatrixAt(i, dummy.matrix);
    stoneHull.setMatrixAt(i, dummy.matrix);
    tmpColor.setScalar(random.range(0.88, 1.08));
    stoneMesh.setColorAt(i, tmpColor);
  });
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  root.add(stoneMesh, stoneHull);

  // Layout obstacle rocks: slab clusters (three seeded variants) matching radius.
  if (boulders.length) {
    const variants = [slabCluster(1777), slabCluster(2833), slabCluster(4241)];
    variants.forEach((geo, v) => {
      const list = boulders.filter((_, i) => i % 3 === v);
      if (!list.length) { geo.dispose(); return; }
      const mesh = new THREE.InstancedMesh(geo, stoneMat, list.length);
      const hull = new THREE.InstancedMesh(buildHull(geo, 0.035), ink, list.length);
      list.forEach((b, i) => {
        dummy.position.set(b.x, 0, b.z);
        dummy.rotation.set(0, b.yaw, 0);
        dummy.scale.set(b.r * random.range(1.0, 1.12), Math.min(b.h, 0.55), b.r * random.range(0.75, 0.9));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        hull.setMatrixAt(i, dummy.matrix);
        tmpColor.setScalar(random.range(0.95, 1.06));
        mesh.setColorAt(i, tmpColor);
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh, hull);
    });
  }

  const pebbles = new THREE.InstancedMesh(stoneGeometry(313), stoneMat, 90);
  for (let i = 0; i < 90; i++) {
    let x; let z; let tries = 0;
    do { x = random.range(-9.5, 8.5); z = random.range(-6.5, 9); tries++; } while (tries < 20 && (solids(x, z, 0) || site.onObstacle(x, z, 0.05)));
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, random() * TAU, 0);
    const s = random.range(0.03, 0.06);
    dummy.scale.set(s, s * 0.6, s * random.range(0.7, 1));
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
    tmpColor.setScalar(random.range(0.85, 1.1));
    pebbles.setColorAt(i, tmpColor);
  }
  root.add(pebbles);

  // Layout 'pine' points become low fern clumps (never trees).
  const fernParts = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    const l = 1;
    const w = 0.16;
    const ex = Math.cos(a) * l;
    const ez = Math.sin(a) * l;
    const px = -Math.sin(a) * w;
    const pz = Math.cos(a) * w;
    const g = new THREE.BufferGeometry();
    const pts = [
      [0, 0.05, 0], [ex * 0.5 + px, 0.75, ez * 0.5 + pz], [ex, 0.45, ez],
      [0, 0.05, 0], [ex, 0.45, ez], [ex * 0.5 - px, 0.75, ez * 0.5 - pz],
    ];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.computeVertexNormals();
    fernParts.push({ geo: g, color: k % 2 ? '#3f6a4c' : '#4f7d52' });
  }
  const fernGeo = mergeParts(fernParts);
  const fn = fernGeo.attributes.normal;
  for (let i = 0; i < fn.count; i++) fn.setXYZ(i, fn.getX(i) * 0.3, Math.abs(fn.getY(i)) + 0.6, fn.getZ(i) * 0.3);
  const ferns = layout.scenery.filter(entry => entry.kind === 'pine' && !Number.isFinite(entry.height) && !Number.isFinite(entry.radius));
  // Grove undergrowth: low fern clumps around each obstacle pine.
  for (const o of site.obstacles) {
    if (o.kind !== 'pine') continue;
    const count = 3 + Math.floor(random() * 3);
    for (let k = 0; k < count; k++) {
      const a = random() * TAU;
      const d = o.radius + random.range(0.1, 0.55);
      const x = o.x + Math.cos(a) * d;
      const z = o.z + Math.sin(a) * d;
      if (site.roadDistance(x, z).d < 1.0 || site.onObstacle(x, z, 0.05)) continue;
      ferns.push({ x, z, scale: random.range(0.6, 1.4), yaw: random() * TAU });
    }
  }
  const fernMesh = new THREE.InstancedMesh(fernGeo, toonMaterial({ gradient, rim, side: THREE.DoubleSide }), Math.max(1, ferns.length));
  ferns.forEach((entry, i) => {
    const s = clamp(0.16 + entry.scale * 0.08, 0.16, 0.3);
    dummy.position.set(entry.x, 0, entry.z);
    dummy.rotation.set(0, entry.yaw, 0);
    dummy.scale.set(s * 1.1, s, s * 1.1);
    dummy.updateMatrix();
    fernMesh.setMatrixAt(i, dummy.matrix);
    tmpColor.setScalar(random.range(0.9, 1.15));
    fernMesh.setColorAt(i, tmpColor);
  });
  fernMesh.count = ferns.length;
  root.add(fernMesh);
  return { stoneMat };
}
