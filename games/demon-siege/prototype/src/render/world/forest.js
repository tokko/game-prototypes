// Tiered conifers with drooping serrated fronds, plus simplified rear pines.
// Every placement passes the camera occlusion sweep.
import * as THREE from 'three';
import { rng, toonMaterial, inkMaterial, buildHull, TAU } from '../toon.js';

// Darker teal conifer palette (reference 04): tips, body, inner shadow.
const TIP = new THREE.Color('#5a9482');
const BODY = new THREE.Color('#3d7672');
const INNER = new THREE.Color('#1f474b');
const WARM = new THREE.Color('#4f7a55');
const TRUNK = new THREE.Color('#4c3b3a');
const WIDTH = 0.2;
const OBSTACLE_WIDTH = 0.24;

export function createForest({ root, layout, site, cliffs, gradient, rim, seed }) {
  const random = rng(seed * 53 + 11);
  const full = { pos: [], col: [] };
  const simple = { pos: [], col: [] };
  const placed = [];

  function tryPlace(x, z, baseY, H, list = full, simplified = false) {
    const R = WIDTH * H;
    if (!site.sweepClear(x, z, baseY, H, R * 1.15)) return false;
    if (placed.some(p => Math.hypot(p.x - x, p.z - z) < (p.R + R) * 0.75)) return false;
    placed.push({ x, z, R });
    pine(list, x, baseY, z, H, simplified);
    return true;
  }

  // 0. Layout obstacle pines: exact height, trunk footprint from radius. The
  // sim has already cleared their canopies against the road and portal.
  for (const entry of layout.scenery) {
    if (entry.kind !== 'pine' || !Number.isFinite(entry.height)) continue;
    const radius = Number.isFinite(entry.radius) ? entry.radius : 0.35;
    placed.push({ x: entry.x, z: entry.z, R: OBSTACLE_WIDTH * entry.height });
    pine(full, entry.x, 0, entry.z, entry.height, false, { trunkR: Math.min(radius * 0.3, 0.03 * entry.height + 0.03), footR: radius, width: OBSTACLE_WIDTH });
  }

  // 1. Tops of mass A, at least 1.0 in from lane-facing edges.
  let n = 0;
  for (let guard = 0; guard < 400 && n < 9; guard++) {
    const x = random.range(-8.4, -3.2);
    const z = random.range(-7.5, 0.3);
    const cell = cliffs.cellAt(x, z);
    if (!cell || cell.lane) continue;
    if (x > -3.2 || (z > -1.5 && x > -4.2) || z > 0.3) continue;
    if (cell.rect.minX >= 2) continue;
    if (tryPlace(x, z, cell.H - 0.05, random.range(2.8, 4.4))) n++;
  }
  // 2. Rear wall top, mass A's exterior extension and open ground at the left.
  n = 0;
  for (let guard = 0; guard < 900 && n < 30; guard++) {
    const zone = random();
    let x; let z;
    if (zone < 0.45) { x = random.range(-2.0, 6.6); z = random.range(-7.1, -5.3); } else if (zone < 0.7) { x = random.range(-8.6, -5.4); z = random.range(-7.8, 1.0); } else { x = random.range(-10.8, -5.9); z = random.range(-3.5, 2.5); }
    const cell = cliffs.cellAt(x, z);
    const baseY = cell ? cell.H - 0.05 : 0;
    if (!cell && cliffs.solid(x, z, 0.2)) continue;
    if (cell && cell.lane) continue;
    if (tryPlace(x, z, baseY, random.range(4.0, 6.0))) n++;
  }
  // 3. Small pines beyond x > 5.6 (on open ground right of the portal).
  n = 0;
  for (let guard = 0; guard < 300 && n < 7; guard++) {
    const x = random.range(5.6, 9.2);
    const z = random.range(-7.0, -1.6);
    if (cliffs.solid(x, z, 0.15)) continue;
    for (let H = 3.2; H >= 1.6; H -= 0.2) if (tryPlace(x, z, 0, H)) { n++; break; }
  }
  // 4. Simplified rear pines, behind everything.
  n = 0;
  for (let guard = 0; guard < 600 && n < 28; guard++) {
    const zone = random();
    let x; let z;
    if (zone < 0.55) { x = random.range(1.5, 8.5); z = random.range(-8.6, -7.0); } else { x = random.range(-11, -8.6); z = random.range(-6, 2.0); }
    const cell = cliffs.cellAt(x, z);
    const baseY = cell ? cell.H - 0.05 : 0;
    if (tryPlace(x, z, baseY, random.range(3.4, 5.2), simple, true)) n++;
  }

  const mat = toonMaterial({ gradient, rim, rimStrength: 0.5, side: THREE.DoubleSide });
  const geo = toGeo(full);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const hull = new THREE.Mesh(buildHull(geo, 0.03), inkMaterial(0x12131f));
  mesh.add(hull);
  root.add(mesh);

  const simpleMat = toonMaterial({ gradient, rim, side: THREE.DoubleSide });
  simpleMat.color.setScalar(0.6);
  const simpleMesh = new THREE.Mesh(toGeo(simple), simpleMat);
  root.add(simpleMesh);

  // ------------------------------------------------------------------
  function pine(acc, x, y, z, H, simplified, opts = {}) {
    const start = acc.pos.length;
    const warm = !simplified && random() < 0.15;
    const body = warm ? WARM.clone().lerp(BODY, 0.3) : BODY;
    const tip = warm ? WARM.clone().multiplyScalar(1.12) : TIP;
    // Trunk: visible below the crown (about 0.3 H), tapering into it.
    const tr0 = opts.trunkR ?? 0.04 * H;
    const tr1 = opts.trunkR ? opts.trunkR * 0.55 : 0.022 * H;
    if (opts.footR) foot(acc, x, y, z, tr0, opts.footR);
    const trunkTop = 0.3 * H;
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * TAU;
      const a1 = ((k + 1) / 6) * TAU;
      const p0 = [x + Math.cos(a0) * tr0, y - 0.05, z + Math.sin(a0) * tr0];
      const p1 = [x + Math.cos(a1) * tr0, y - 0.05, z + Math.sin(a1) * tr0];
      const p2 = [x + Math.cos(a1) * tr1, y + trunkTop, z + Math.sin(a1) * tr1];
      const p3 = [x + Math.cos(a0) * tr1, y + trunkTop, z + Math.sin(a0) * tr1];
      const hint = [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)];
      tri(acc, p0, p1, p2, TRUNK, hint);
      tri(acc, p0, p2, p3, TRUNK, hint);
    }
    const tiers = simplified ? 4 : 7 + Math.floor(random() * 3);
    const bottom = (simplified ? 0.22 : random.range(0.16, 0.2)) * H;
    const topY = 0.9 * H;
    const width = (opts.width ?? WIDTH) * (simplified ? 1.15 : random.range(0.9, 1.08));
    // Dark inner cone blocks see-through.
    const innerR = 0.5 * width * H;
    for (let k = 0; k < 7; k++) {
      const a0 = (k / 7) * TAU;
      const a1 = ((k + 1) / 7) * TAU;
      const p0 = [x + Math.cos(a0) * innerR, y + bottom, z + Math.sin(a0) * innerR];
      const p1 = [x + Math.cos(a1) * innerR, y + bottom, z + Math.sin(a1) * innerR];
      tri(acc, p0, p1, [x, y + topY, z], INNER, [Math.cos((a0 + a1) / 2), 0.3, Math.sin((a0 + a1) / 2)]);
    }
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1);
      const ty = y + bottom + (topY - bottom) * f * 0.93 + random.range(-0.02, 0.02) * H;
      const R = width * H * Math.pow(1 - f * 0.92, 0.9) * random.range(0.88, 1.08);
      const fronds = simplified ? 8 : 8 + Math.floor(random() * 5);
      const rot = random() * TAU;
      const droop = (simplified ? 0.12 : 0.2) * R * (1.5 - f * 0.8);
      const tiltX = random.range(-0.12, 0.12);
      const tiltZ = random.range(-0.12, 0.12);
      const lift = (px, pz) => tiltX * (px - x) + tiltZ * (pz - z);
      // Tiers drift slightly off-axis so the crown is ragged, not a cone.
      const dx = random.range(-0.06, 0.06) * R;
      const dz = random.range(-0.06, 0.06) * R;
      const inner = [x + dx, ty + 0.36 * R, z + dz];
      const ring = [];
      for (let k = 0; k < fronds; k++) {
        const a = rot + (k / fronds) * TAU + (random() - 0.5) * 0.3;
        const long = random() < 0.2 ? random.range(1.15, 1.3) : random.range(0.72, 1.08);
        const r = R * long;
        const tx = x + dx + Math.cos(a) * r;
        const tz = z + dz + Math.sin(a) * r;
        ring.push({ tip: [tx, ty - droop * long + lift(tx, tz), tz] });
        const an = rot + ((k + 0.5) / fronds) * TAU;
        const notchR = R * random.range(0.45, 0.62);
        const nx = x + dx + Math.cos(an) * notchR;
        const nz = z + dz + Math.sin(an) * notchR;
        ring[k].notch = [nx, ty + 0.03 * R + lift(nx, nz), nz];
      }
      const under = [x + dx, ty - 0.26 * R, z + dz];
      for (let k = 0; k < fronds; k++) {
        const cur = ring[k];
        const prevNotch = ring[(k - 1 + fronds) % fronds].notch;
        const ux = cur.tip[0] - x;
        const uz = cur.tip[2] - z;
        tri(acc, inner, prevNotch, cur.tip, body, [ux * 0.4, 1, uz * 0.4], tip, 2);
        tri(acc, inner, cur.tip, cur.notch, body, [ux * 0.4, 1, uz * 0.4], tip, 1);
        tri(acc, under, cur.tip, prevNotch, INNER, [ux * 0.4, -1, uz * 0.4]);
        tri(acc, under, cur.notch, cur.tip, INNER, [ux * 0.4, -1, uz * 0.4]);
      }
    }
    // Spire.
    const sw = 0.022 * H;
    const sy = y + topY;
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * TAU;
      const a1 = ((k + 1) / 4) * TAU;
      tri(acc, [x + Math.cos(a0) * sw, sy - 0.03 * H, z + Math.sin(a0) * sw], [x + Math.cos(a1) * sw, sy - 0.03 * H, z + Math.sin(a1) * sw], [x, sy + 0.1 * H, z], body, [Math.cos(a0 + 0.8), 0.4, Math.sin(a0 + 0.8)], tip, 2);
    }
    // Lean the whole tree (up to about 4 degrees) by shearing with height.
    const leanA = random() * TAU;
    const leanK = random.range(0, 0.07);
    const lx = Math.cos(leanA) * leanK;
    const lz = Math.sin(leanA) * leanK;
    for (let i = start; i < acc.pos.length; i += 3) {
      const h = Math.max(0, acc.pos[i + 1] - y);
      acc.pos[i] += h * lx;
      acc.pos[i + 2] += h * lz;
    }
  }

  // Root flare plus a ring of needles and fallen cones marking the footprint.
  function foot(acc, x, y, z, trunkR, footR) {
    const needle = new THREE.Color('#5a4a36');
    const needleDark = new THREE.Color('#463828');
    const n = 14;
    const ring = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const r = footR * random.range(0.95, 1.15);
      ring.push([x + Math.cos(a) * r, y + 0.012, z + Math.sin(a) * r]);
    }
    for (let k = 0; k < n; k++) tri(acc, [x, y + 0.014, z], ring[k], ring[(k + 1) % n], k % 2 ? needle : needleDark, [0, 1, 0]);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + random() * 0.6;
      const out = [x + Math.cos(a) * trunkR * 1.9, y + 0.0, z + Math.sin(a) * trunkR * 1.9];
      const l = [x + Math.cos(a - 0.45) * trunkR * 0.9, y + 0.0, z + Math.sin(a - 0.45) * trunkR * 0.9];
      const r = [x + Math.cos(a + 0.45) * trunkR * 0.9, y + 0.0, z + Math.sin(a + 0.45) * trunkR * 0.9];
      const top = [x + Math.cos(a) * trunkR * 0.8, y + trunkR * 0.8, z + Math.sin(a) * trunkR * 0.8];
      tri(acc, l, out, top, TRUNK, [Math.cos(a - 0.6), 0.4, Math.sin(a - 0.6)]);
      tri(acc, out, r, top, TRUNK, [Math.cos(a + 0.6), 0.4, Math.sin(a + 0.6)]);
    }
    for (let k = 0; k < 4; k++) {
      const a = random() * TAU;
      const r = random.range(trunkR * 1.6, footR * 0.95);
      const cx = x + Math.cos(a) * r;
      const cz = z + Math.sin(a) * r;
      const ca = random() * TAU;
      const p0 = [cx + Math.cos(ca) * 0.05, y + 0.02, cz + Math.sin(ca) * 0.05];
      const p1 = [cx - Math.cos(ca) * 0.05, y + 0.02, cz - Math.sin(ca) * 0.05];
      const pt = [cx, y + 0.06, cz];
      const side = [cx + Math.sin(ca) * 0.035, y + 0.015, cz - Math.cos(ca) * 0.035];
      const side2 = [cx - Math.sin(ca) * 0.035, y + 0.015, cz + Math.cos(ca) * 0.035];
      const cone = new THREE.Color('#7a5238');
      tri(acc, p0, side, pt, cone, [Math.sin(ca), 1, -Math.cos(ca)]);
      tri(acc, side, p1, pt, cone, [Math.sin(ca), 1, -Math.cos(ca)]);
      tri(acc, p1, side2, pt, cone, [-Math.sin(ca), 1, Math.cos(ca)]);
      tri(acc, side2, p0, pt, cone, [-Math.sin(ca), 1, Math.cos(ca)]);
    }
  }

  return {
    simpleMaterial: simpleMat,
    update(fogColor, lift = 0) {
      simpleMat.emissive.copy(fogColor).multiplyScalar(0.4);
      mat.userData.u.uLift.value = lift;
    },
  };
}

// tri with optional highlighted vertex index (frond tip colour).
function tri(acc, a, b, c, color, hint, tipColor = null, tipIndex = -1) {
  const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
  const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx;
  let verts = [a, b, c];
  let idx = tipIndex;
  if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) {
    verts = [a, c, b];
    if (idx === 1) idx = 2; else if (idx === 2) idx = 1;
  }
  verts.forEach((v, k) => {
    acc.pos.push(v[0], v[1], v[2]);
    const cc = k === idx && tipColor ? tipColor : color;
    acc.col.push(cc.r, cc.g, cc.b);
  });
}

function toGeo(acc) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(acc.col, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
