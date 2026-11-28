// Ice walls (per-segment quartz clusters with ridges, bright hull, frost apron
// and ground glow), their build/hit/break/melt effects, and the wall preview.
import * as THREE from 'three';
import { rng, hashSeed, additiveMaterial, basicMaterial, canvasTexture, glowTexture, TAU, clamp, smoothstep, lerp, easeOut } from '../toon.js';

const TIP = new THREE.Color('#c8f3f8');
const LIGHT = new THREE.Color('#a1e7fa');
const MID = new THREE.Color('#61c9f1');
const BODY = new THREE.Color('#3ea6d6');
const BODY2 = new THREE.Color('#3084b5');
const DEEP = new THREE.Color('#2d6191');

const iceVertex = `attribute vec3 aCol; varying vec3 vC;
void main(){ vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const iceFragment = `uniform vec3 uTint; uniform float uTintAmt; uniform float uFlash; uniform float uOpacity; uniform float uDull; uniform float uFill;
varying vec3 vC;
void main(){
  vec3 c = mix(vC, uTint, uTintAmt);
  c = mix(c, vec3(0.61, 0.78, 0.85) * (0.6 + 0.4 * dot(vC, vec3(0.33))), uDull);
  c = mix(c, vec3(1.0), uFlash);
  gl_FragColor = vec4(c, uOpacity * uFill);
  #include <colorspace_fragment>
}`;

function iceMaterial(opacity = 0.85) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color('#bfeaf5') }, uTintAmt: { value: 0 }, uFlash: { value: 0 },
      uOpacity: { value: opacity }, uDull: { value: 0 }, uFill: { value: 1 },
    },
    vertexShader: iceVertex,
    fragmentShader: iceFragment,
    transparent: true,
  });
  m.toneMapped = false;
  return m;
}

// Deterministic crystal specs from the quantised segment transform.
function crystalSpecs(seg, limit = 99) {
  const random = rng(hashSeed(Math.round(seg.x * 20), Math.round(seg.z * 20), Math.round(seg.yaw * 50), Math.round(seg.length * 20)));
  const n = Math.min(limit, random() < 0.5 ? 5 : 6);
  const specs = [];
  const primaryEvery = random() < 0.5 ? 2 : 3;
  const offset = Math.floor(random() * primaryEvery);
  const L = Math.max(0.3, seg.length);
  const dominantIndex = Math.floor(random() * n);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    const dominant = k === dominantIndex;
    const primary = dominant || (k + offset) % primaryEvery === 0;
    specs.push({
      along: (t - 0.5) * L * 1.05 + random.range(-0.05, 0.05),
      across: (k % 2 ? 1 : -1) * random.range(0.04, 0.16),
      radius: dominant ? random.range(0.3, 0.375) : random.range(0.15, 0.25),
      height: (seg.height || 2.4) * (primary ? random.range(0.93, 1.0) : random.range(0.45, 0.8)),
      primary,
      sides: random() < 0.5 ? 5 : 6,
      body: random.range(0.72, 0.85),
      apexX: random.range(-0.5, 0.5),
      apexZ: random.range(-0.5, 0.5),
      slant: random() * TAU,
      slantAmt: random.range(0.25, 0.5),
      leanX: random.range(-6, 6) * Math.PI / 180,
      leanZ: random.range(-6, 6) * Math.PI / 180,
      rot: random() * TAU,
      jitter: Array.from({ length: 6 }, () => random.range(0.82, 1.12)),
      snapOrder: random(),
    });
  }
  return specs;
}

// Build the merged cluster for a segment. Colours are baked from world-space
// facet normals (yaw applied). `snapped` filler tips are broken off.
function clusterGeometry(seg, specs, snapped = 0) {
  const pos = [];
  const col = [];
  const tops = [];
  const cracks = [];
  const yawC = Math.cos(seg.yaw);
  const yawS = Math.sin(seg.yaw);
  const fillers = specs.filter(s => !s.primary).sort((a, b) => a.snapOrder - b.snapOrder);
  const snappedSet = new Set(fillers.slice(0, snapped));
  const tmp = new THREE.Color();
  const v = new THREE.Vector3();
  for (const s of specs) {
    const ring = [];
    for (let k = 0; k < s.sides; k++) {
      const a = s.rot + (k / s.sides) * TAU;
      const r = s.radius * s.jitter[k % 6];
      ring.push([Math.cos(a) * r, Math.sin(a) * r * 1.2]);
    }
    const bodyH = s.height * s.body;
    const snap = snappedSet.has(s);
    const lean = (x, y, z) => {
      v.set(x, y, z);
      v.applyAxisAngle(new THREE.Vector3(1, 0, 0), s.leanX);
      v.applyAxisAngle(new THREE.Vector3(0, 0, 1), s.leanZ);
      return [v.x + s.across, v.y, v.z + s.along];
    };
    const base = ring.map(([x, z]) => lean(x, -0.03, z));
    const shoulder = ring.map(([x, z], k) => {
      const a = s.rot + (k / s.sides) * TAU;
      const dy = Math.cos(a - s.slant) * s.slantAmt * s.radius;
      return lean(x * 0.96, bodyH * (snap ? 0.8 : 1) + dy, z * 0.96);
    });
    const apex = snap
      ? lean(s.apexX * s.radius * 0.6, bodyH * 0.86, s.apexZ * s.radius * 0.6)
      : lean(s.apexX * s.radius, s.height, s.apexZ * s.radius);
    tops.push({ p: apex, primary: s.primary && !snap });
    const push = (a, b, c) => {
      // Ensure outward winding relative to the crystal axis.
      const cx = s.across; const cz = s.along;
      const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
      const wx = c[0] - a[0]; const wy = c[1] - a[1]; const wz = c[2] - a[2];
      let nx = uy * wz - uz * wy; let ny = uz * wx - ux * wz; let nz = ux * wy - uy * wx;
      const mx = (a[0] + b[0] + c[0]) / 3 - cx;
      const mz = (a[2] + b[2] + c[2]) / 3 - cz;
      if (nx * mx + nz * mz + ny * 0.05 < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      // World-space facet normal after segment yaw.
      const wnx = nx * yawC + nz * yawS;
      const wnz = -nx * yawS + nz * yawC;
      const fz = Math.max(0, wnz);
      const fx = Math.max(0, wnx);
      // Three values: +Z faces mid/body, +X faces body-dark, back faces deep.
      if (fz > fx && fz > 0.2) tmp.copy(BODY).lerp(MID, clamp(fz * 1.2));
      else if (fx >= fz && fx > 0.2) tmp.copy(BODY2);
      else tmp.copy(DEEP);
      if (ny > 0.3) tmp.lerp(ny > 0.7 ? TIP : LIGHT, smoothstep(0.3, 0.75, ny));
      for (const p of [a, b, c]) {
        pos.push(p[0], p[1], p[2]);
        const low = clamp(1 - p[1] / (s.height * 0.2));
        const cc = tmp.clone().lerp(DEEP, low * 0.55);
        col.push(cc.r, cc.g, cc.b);
      }
    };
    const n = s.sides;
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      push(base[k], base[k2], shoulder[k2]);
      push(base[k], shoulder[k2], shoulder[k]);
      push(shoulder[k], shoulder[k2], apex);
    }
    // Crack candidates: zigzag up a face.
    const k = Math.floor(s.snapOrder * n);
    const a = base[k]; const b = shoulder[(k + 1) % n];
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = 0.15 + i * 0.17;
      const j = (i % 2 ? 0.05 : -0.05);
      pts.push(new THREE.Vector3(lerp(a[0], b[0], t) * 1.03 + j, lerp(a[1], b[1], t), lerp(a[2], b[2], t) * 1.0 + j * 0.5));
    }
    cracks.push(pts);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, tops, cracks };
}

function hullOf(geometry, width) {
  // Welded averaged-normal shell (local copy to avoid a toon.js dependency on aCol).
  const pos = geometry.attributes.position;
  const sums = new Map();
  const keys = [];
  const a = new THREE.Vector3(); const b = new THREE.Vector3(); const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) keys.push(`${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`);
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    b.sub(a); c.sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) {
      if (!sums.has(keys[i + k])) sums.set(keys[i + k], new THREE.Vector3());
      sums.get(keys[i + k]).add(b);
    }
  }
  const out = new Float32Array(pos.count * 3);
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.copy(sums.get(keys[i]));
    if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
    n.normalize();
    out[i * 3] = pos.getX(i) + n.x * width;
    out[i * 3 + 1] = pos.getY(i) + n.y * width;
    out[i * 3 + 2] = pos.getZ(i) + n.z * width;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  return g;
}

function apronGeometry(seg, random, reach = [0.2, 0.45]) {
  const hw = (seg.width || 0.8) / 2;
  const hl = seg.length / 2;
  const shape = new THREE.Shape();
  const pts = [];
  const per = 2 * (2 * hw + 2 * hl);
  const n = Math.max(8, Math.round(per / 0.3));
  for (let k = 0; k < n; k++) {
    const t = Math.min(per - 0.001, Math.max(0, (k / n) * per + random.range(-0.08, 0.08)));
    let x; let z; let ox; let oz;
    if (t < 2 * hl) { x = hw; z = -hl + t; ox = 1; oz = 0; } else if (t < 2 * hl + 2 * hw) { x = hw - (t - 2 * hl); z = hl; ox = 0; oz = 1; } else if (t < 4 * hl + 2 * hw) { x = -hw; z = hl - (t - 2 * hl - 2 * hw); ox = -1; oz = 0; } else { x = -hw + (t - 4 * hl - 2 * hw); z = -hl; ox = 0; oz = -1; }
    const r = random() < 0.3 ? random.range(reach[0], reach[1]) : random.range(0.03, 0.1);
    pts.push([x * 0.8 + ox * r, z + oz * r]);
  }
  pts.forEach(([x, z], k) => (k ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  shape.closePath();
  // Detached frost flecks around the splash.
  const shapes = [shape];
  const flecks = 6 + Math.floor(random() * 5);
  for (let f = 0; f < flecks; f++) {
    const side = random() < 0.5 ? -1 : 1;
    const fx = side * (hw * 0.8 + random.range(0.15, 0.6));
    const fz = random.range(-hl - 0.2, hl + 0.2);
    const fr = random.range(0.03, 0.07);
    const fl = new THREE.Shape();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + random.range(-0.3, 0.3);
      const rr = fr * random.range(0.6, 1.2);
      if (k) fl.lineTo(fx + Math.cos(a) * rr, -(fz + Math.sin(a) * rr));
      else fl.moveTo(fx + Math.cos(a) * rr, -(fz + Math.sin(a) * rr));
    }
    fl.closePath();
    shapes.push(fl);
  }
  const g = new THREE.ShapeGeometry(shapes);
  g.rotateX(-Math.PI / 2);
  return g;
}

function puddleGeometry(random) {
  const pos = [];
  const col = [];
  const blob = (cx, cz, r, color, y, lobes) => {
    const n = 18;
    const radii = Array.from({ length: n }, (_, k) => r * (0.78 + 0.22 * Math.sin(k * lobes + random() * 0.5) + random.range(-0.06, 0.06)));
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU; const a1 = ((k + 1) / n) * TAU;
      const r0 = radii[k]; const r1 = radii[(k + 1) % n];
      pos.push(cx, y, cz, cx + Math.cos(a1) * r1, y, cz + Math.sin(a1) * r1, cx + Math.cos(a0) * r0, y, cz + Math.sin(a0) * r0);
      for (let i = 0; i < 3; i++) col.push(color.r, color.g, color.b);
    }
  };
  blob(0, 0, 1, new THREE.Color('#318dba'), 0, 3);
  blob(random.range(-0.5, 0.5), random.range(-0.5, 0.5), 0.45, new THREE.Color('#2a7fae'), 0.002, 2);
  for (let k = 0; k < 3; k++) blob(random.range(-0.55, 0.55), random.range(-0.55, 0.55), random.range(0.08, 0.18), new THREE.Color('#95eaf5'), 0.004, 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function createIce({ root, particles, sparks, effects, seed }) {
  const random = rng(seed * 7 + 99);
  const group = new THREE.Group();
  root.add(group);
  const textures = [];
  const stripTex = canvasTexture(64, 16, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const glowTex = glowTexture(128);
  textures.push(stripTex, glowTex);
  const hullMat = basicMaterial({ color: 0xc9f6ff, side: THREE.BackSide, transparent: true });
  const segments = new Map();
  const puddles = [];
  const pendingBuild = new Map();
  let buildIndex = 0;
  const world = new THREE.Vector3();

  function makeSegment(seg) {
    const node = new THREE.Group();
    node.position.set(seg.x, 0, seg.z);
    node.rotation.y = seg.yaw;
    const crystals = new THREE.Group();
    node.add(crystals);
    const material = iceMaterial(0.85);
    const ridgeMat = new THREE.LineBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 1, toneMapped: false });
    const crackMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, toneMapped: false });
    const apronMat = basicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    const apron = new THREE.Mesh(apronGeometry(seg, rng(hashSeed(seg.x, seg.z))), apronMat);
    apron.position.y = 0.018;
    apron.renderOrder = 2;
    const stripMat = additiveMaterial({ map: stripTex, color: 0x3ec8f0, opacity: 0.55 });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.4, seg.length + 0.5).rotateX(-Math.PI / 2), stripMat);
    strip.position.y = 0.022;
    strip.renderOrder = 2;
    node.add(apron, strip);
    group.add(node);
    const record = {
      id: seg.id, seg, node, crystals, material, ridgeMat, crackMat, apron, apronMat, strip, stripMat,
      specs: crystalSpecs(seg), snapped: -1, cracks: 0, tops: [], growT: 1, delay: 0,
      flash: 0, shake: 0, hidden: false, glintAcc: random(), puddle: null, melt: 0,
    };
    rebuild(record, 0);
    return record;
  }

  function rebuild(record, snapped) {
    if (record.snapped === snapped) return;
    record.snapped = snapped;
    for (const child of [...record.crystals.children]) {
      child.removeFromParent();
      child.geometry.dispose();
    }
    const { geometry, tops, cracks } = clusterGeometry(record.seg, record.specs, snapped);
    const mesh = new THREE.Mesh(geometry, record.material);
    mesh.renderOrder = 4;
    const hull = new THREE.Mesh(hullOf(geometry, 0.02), hullMat);
    hull.renderOrder = 3;
    const ridges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 15), record.ridgeMat);
    ridges.renderOrder = 5;
    const crackPts = [];
    cracks.forEach(pts => { for (let i = 0; i < pts.length - 1; i++) crackPts.push(pts[i], pts[i + 1]); });
    const crackLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(crackPts), record.crackMat);
    crackLines.renderOrder = 6;
    crackLines.name = 'cracks';
    record.crackLines = crackLines;
    record.crystals.add(hull, mesh, ridges, crackLines);
    record.tops = tops;
  }

  function disposeSegment(record) {
    record.node.removeFromParent();
    record.node.traverse(n => { if (n.geometry) n.geometry.dispose(); });
    for (const m of [record.material, record.ridgeMat, record.crackMat, record.apronMat, record.stripMat]) m.dispose();
  }

  function chips(record, count, y0, y1, speed = 2.2) {
    record.node.updateMatrixWorld();
    for (let k = 0; k < count; k++) {
      world.set(random.range(-0.3, 0.3), random.range(y0, y1), random.range(-record.seg.length / 2, record.seg.length / 2)).applyMatrix4(record.node.matrixWorld);
      const a = random() * TAU;
      particles.emit({
        x: world.x, y: world.y, z: world.z,
        vx: Math.cos(a) * speed * random.range(0.4, 1), vy: random.range(1.5, 3.2), vz: Math.sin(a) * speed * random.range(0.4, 1),
        life: random.range(0.4, 0.7), size: random.range(0.05, 0.09), size1: 0.03,
        color: '#e6fbff', color1: '#61c9f1', gravity: 7, drag: 0.5,
      });
    }
  }

  function baseFlash(x, z, size, color, life) {
    const mat = additiveMaterial({ map: glowTex, color, opacity: 1 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
    m.position.set(x, 0.05, z);
    m.renderOrder = 7;
    effects.add(m, life, k => { mat.opacity = (1 - k) ** 2; m.scale.setScalar(0.7 + 0.5 * k); });
  }

  function onBuilt(event) {
    pendingBuild.set(event.entityId, buildIndex++);
    baseFlash(event.x, event.z, 1.6, 0xe6fbff, 0.3);
  }

  function onHit(event) {
    const record = segments.get(event.entityId);
    if (!record) return;
    record.flash = 1;
    record.shake = 1;
    chips(record, 6, 0.8, 1.4, 1.6);
  }

  function onBroken(event) {
    const record = segments.get(event.entityId);
    const seg = record ? record.seg : { x: event.x, z: event.z, yaw: 0, length: 0.8, height: 2.4 };
    if (record) record.hidden = true;
    const count = 14 + Math.floor(random() * 5);
    const geo = new THREE.OctahedronGeometry(1, 0);
    const mat = basicMaterial({ color: 0xa1e7fa, transparent: true });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const chunks = [];
    for (let k = 0; k < count; k++) {
      const along = random.range(-seg.length / 2, seg.length / 2);
      chunks.push({
        p: new THREE.Vector3(seg.x + Math.sin(seg.yaw) * along + random.range(-0.2, 0.2), random.range(0.2, 1.6), seg.z + Math.cos(seg.yaw) * along + random.range(-0.2, 0.2)),
        v: new THREE.Vector3(random.range(-2.4, 2.4), random.range(1.5, 4), random.range(-2.4, 2.4)),
        r: new THREE.Euler(random() * TAU, random() * TAU, 0),
        w: new THREE.Vector3(random.range(-9, 9), random.range(-9, 9), random.range(-9, 9)),
        s: random.range(0.08, 0.2),
      });
    }
    const dummy = new THREE.Object3D();
    inst.renderOrder = 6;
    effects.add(inst, 0.7, (k, age, dt) => {
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        c.v.y -= 9 * dt;
        c.p.addScaledVector(c.v, dt);
        if (c.p.y < 0.05) { c.p.y = 0.05; c.v.multiplyScalar(0.4); c.v.y = Math.abs(c.v.y) * 0.3; }
        c.r.x += c.w.x * dt; c.r.y += c.w.y * dt;
        dummy.position.copy(c.p);
        dummy.rotation.copy(c.r);
        dummy.scale.set(c.s * 0.7, c.s, c.s * 0.7).multiplyScalar(1 - k * 0.5);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      mat.opacity = 1 - k * k;
    });
    for (let k = 0; k < 6; k++) {
      const along = random.range(-seg.length / 2, seg.length / 2);
      sparks.emit({
        x: seg.x + Math.sin(seg.yaw) * along, y: random.range(0.2, 1.0), z: seg.z + Math.cos(seg.yaw) * along,
        vx: random.range(-0.5, 0.5), vy: random.range(0.2, 0.6), vz: random.range(-0.5, 0.5),
        life: 0.5, size: 0.35, size1: 0.9, color: '#d8f6ff', color1: '#8ad6f0', alpha: 0.5, drag: 2,
      });
    }
    // Frost stain lingering 2 s.
    const stainMat = basicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    const stain = new THREE.Mesh(apronGeometry(seg, random, [0.1, 0.25]), stainMat);
    stain.position.set(seg.x, 0.016, seg.z);
    stain.rotation.y = seg.yaw;
    stain.renderOrder = 2;
    effects.add(stain, 2, k => { stainMat.opacity = 0.6 * (1 - k); });
    if (record) {
      record.dying = 0.4;
    }
  }

  function update(snapshot, dt, time) {
    const seen = new Set();
    for (const wall of snapshot.walls) {
      seen.add(wall.id);
      let record = segments.get(wall.id);
      if (!record) {
        record = makeSegment(wall);
        segments.set(wall.id, record);
        if (pendingBuild.has(wall.id)) {
          record.growT = 0;
          record.delay = (pendingBuild.get(wall.id) % 40) * 0.03;
          pendingBuild.delete(wall.id);
        }
      }
      record.seg = wall;
      const melt = clamp(wall.melt);
      if (melt >= 1 && !record.hidden) record.hidden = true;
      // Damage states.
      const ratio = wall.maxHp ? wall.hp / wall.maxHp : 1;
      const damage = ratio > 0.66 ? 0 : ratio > 0.33 ? 1 : 2;
      rebuild(record, damage === 0 ? 0 : damage === 1 ? 1 : 3);
      record.crackLines.visible = damage > 0;
      record.crackMat.opacity = damage === 2 ? 1 : 0.75;
      record.material.uniforms.uDull.value = damage === 2 ? 0.35 : 0;
      // Growth.
      if (record.delay > 0) record.delay -= dt;
      else if (record.growT < 1) record.growT = Math.min(1, record.growT + dt / 0.35);
      const g = record.growT;
      const grow = g < 1 ? (g < 0.75 ? easeOut(g / 0.75) * 1.08 : lerp(1.08, 1, (g - 0.75) / 0.25)) : 1;
      if (record.delay <= 0 && g < 1 && g > 0 && !record.chipped) {
        record.chipped = true;
        chips(record, 10 + Math.floor(random() * 3), 0.05, 0.4, 2.4);
      }
      const apronS = record.delay > 0 ? 0 : Math.min(1, g / 0.7);
      // Melt.
      record.melt = melt;
      const shakeX = record.shake > 0 ? Math.sin(time * 90) * 0.04 * record.shake : 0;
      record.shake = Math.max(0, record.shake - dt / 0.15);
      record.flash = Math.max(0, record.flash - dt / 0.18);
      record.crystals.scale.set(1 - 0.35 * melt, Math.max(0.001, grow * (1 - melt)), 1);
      record.crystals.position.x = shakeX;
      record.crystals.visible = !record.hidden && record.delay <= 0;
      record.apron.scale.set(apronS * (1 - 0.6 * melt), 1, apronS * (1 - 0.3 * melt));
      record.apronMat.opacity = 0.6 * (1 - melt * 0.8);
      record.apron.visible = !record.hidden;
      const u = record.material.uniforms;
      u.uFlash.value = record.flash * 0.6;
      u.uTintAmt.value = melt * 0.7;
      u.uOpacity.value = lerp(0.85, 0.55, melt);
      record.ridgeMat.opacity = 1 - melt;
      hullMat.opacity = 1;
      // Ground glow; dies over 0.4 s once broken.
      if (record.hidden) record.dying = Math.max(0, (record.dying ?? 0.4) - dt);
      record.stripMat.opacity = record.hidden ? 0.55 * (record.dying / 0.4) : 0.55 * apronS * (1 - melt) * (0.85 + 0.15 * Math.sin(time * 2 + wall.x));
      record.strip.visible = record.stripMat.opacity > 0.01;
      // Puddle while melting.
      if (melt > 0 && melt < 1 && !record.hidden) {
        if (!record.puddle) record.puddle = makePuddle(wall);
        record.puddle.scale.setScalar(0.3 + 0.7 * smoothstep(0, 1, melt));
      }
      // Glints on tips.
      if (!record.hidden && record.delay <= 0 && melt < 0.9) {
        record.glintAcc += dt * 1.4;
        if (record.glintAcc > 1 && record.tops.length) {
          record.glintAcc = random() * 0.4;
          const tips = record.tops.filter(t => t.primary);
          const t = (tips.length ? tips : record.tops)[Math.floor(random() * (tips.length || record.tops.length))];
          record.node.updateMatrixWorld();
          world.set(t.p[0], t.p[1] * grow * (1 - melt), t.p[2]).applyMatrix4(record.node.matrixWorld);
          sparks.emit({ x: world.x, y: world.y, z: world.z, life: 0.6, size: 0.22, size1: 0.05, color: '#ffffff', color1: '#a1e7fa', alpha: 0.9 });
        }
      }
    }
    for (const [id, record] of segments) {
      if (seen.has(id)) continue;
      if (record.puddle) puddles.push({ mesh: record.puddle, life: 3, age: 0 });
      record.puddle = null;
      disposeSegment(record);
      segments.delete(id);
    }
    for (let i = puddles.length - 1; i >= 0; i--) {
      const p = puddles[i];
      p.age += dt;
      p.mesh.material.opacity = 0.55 * (1 - p.age / p.life);
      if (p.age >= p.life) {
        p.mesh.removeFromParent();
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        puddles.splice(i, 1);
      }
    }
  }

  function makePuddle(wall) {
    const mat = basicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(puddleGeometry(rng(hashSeed(wall.x, wall.z, 3))), mat);
    m.position.set(wall.x, 0.012, wall.z);
    m.renderOrder = 1;
    group.add(m);
    return m;
  }

  // --- preview ---------------------------------------------------------------
  const preview = new THREE.Group();
  root.add(preview);
  let previewKey = '';
  const previewMats = {
    line: additiveMaterial({ color: 0x76eef5, opacity: 0.95 }),
    soft: additiveMaterial({ map: stripTex, color: 0x45a9ba, opacity: 0.5 }),
    ribbon: basicMaterial({ color: 0x76eef5, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
    cap: additiveMaterial({ color: 0xffb347, opacity: 1 }),
    ghost: iceMaterial(0.22),
    ghostRidge: new THREE.LineBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.7, toneMapped: false }),
  };

  function clearPreview() {
    for (const child of [...preview.children]) {
      child.removeFromParent();
      child.traverse(n => { if (n.geometry) n.geometry.dispose(); });
    }
  }

  function ribbonGeo(points, width, y) {
    const pos = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]; const b = points[i + 1];
      const dx = b.x - a.x; const dz = b.z - a.z;
      const l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * width / 2; const nz = (dx / l) * width / 2;
      pos.push(a.x + nx, y, a.z + nz, b.x + nx, y, b.z + nz, b.x - nx, y, b.z - nz);
      pos.push(a.x + nx, y, a.z + nz, b.x - nx, y, b.z - nz, a.x - nx, y, a.z - nz);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return g;
  }

  function diamondGeo(x, z, size, thickness, y) {
    const pos = [];
    const outer = [[0, size], [size, 0], [0, -size], [-size, 0]];
    const inner = outer.map(([a, b]) => [a * (1 - thickness), b * (1 - thickness)]);
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      const o0 = outer[k]; const o1 = outer[k2]; const i0 = inner[k]; const i1 = inner[k2];
      pos.push(x + o0[0], y, z + o0[1], x + i1[0], y, z + i1[1], x + o1[0], y, z + o1[1]);
      pos.push(x + o0[0], y, z + o0[1], x + i0[0], y, z + i0[1], x + i1[0], y, z + i1[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return g;
  }

  function setPreview(value) {
    const segs = value && Array.isArray(value.segments) ? value.segments : [];
    if (!segs.length) {
      if (previewKey) { clearPreview(); previewKey = ''; }
      preview.visible = false;
      return;
    }
    const invalid = Boolean(value.reason);
    const key = `${invalid}|${segs.map(s => `${s.x.toFixed(2)},${s.z.toFixed(2)},${s.yaw.toFixed(2)},${s.length.toFixed(2)}`).join(';')}`;
    preview.visible = true;
    preview.userData.invalid = invalid;
    if (key === previewKey) return;
    previewKey = key;
    clearPreview();
    const joints = [];
    const ends = (s) => {
      const hx = Math.sin(s.yaw) * s.length / 2; const hz = Math.cos(s.yaw) * s.length / 2;
      return [{ x: s.x - hx, z: s.z - hz }, { x: s.x + hx, z: s.z + hz }];
    };
    segs.forEach((s, i) => {
      const [a, b] = ends(s);
      if (i === 0) joints.push(a);
      joints.push(b);
    });
    const lineColor = invalid ? 0xff5a3c : 0x76eef5;
    previewMats.line.color.set(lineColor);
    previewMats.soft.color.set(invalid ? 0xff5a3c : 0x45a9ba);
    previewMats.ribbon.color.set(invalid ? 0xff5a3c : 0x76eef5);
    segs.forEach((s, i) => {
      if (invalid && i % 2 === 1) return;
      const [a, b] = ends(s);
      const line = new THREE.Mesh(ribbonGeo([a, b], 0.06, 0.03), previewMats.line);
      line.renderOrder = 9;
      const soft = new THREE.Mesh(ribbonGeo([a, b], 0.36, 0.028), previewMats.soft);
      soft.renderOrder = 8;
      preview.add(soft, line);
    });
    // Footprint ribbon.
    segs.forEach(s => {
      const g = new THREE.PlaneGeometry(s.width || 0.8, s.length).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, previewMats.ribbon);
      m.position.set(s.x, 0.026, s.z);
      m.rotation.y = s.yaw;
      m.renderOrder = 7;
      preview.add(m);
      if (invalid) {
        const wallG = new THREE.PlaneGeometry(s.length, 0.4);
        wallG.rotateY(Math.PI / 2);
        const w = new THREE.Mesh(wallG, previewMats.ribbon);
        w.position.set(s.x, 0.2, s.z);
        w.rotation.y = s.yaw;
        w.renderOrder = 7;
        preview.add(w);
      }
    });
    joints.forEach((p, i) => {
      const end = i === 0 || i === joints.length - 1;
      const mat = invalid && end ? previewMats.cap : previewMats.line;
      const d = new THREE.Mesh(diamondGeo(p.x, p.z, end ? 0.2 : 0.14, 0.32, 0.034), mat);
      d.renderOrder = 10;
      preview.add(d);
    });
    if (!invalid) {
      for (const s of segs) {
        const specs = crystalSpecs(s).filter((_, k) => k % 2 === 0).slice(0, 3);
        specs.forEach(sp => { sp.height = s.height || 2.4; });
        const { geometry } = clusterGeometry(s, specs, 0);
        const node = new THREE.Group();
        node.position.set(s.x, 0, s.z);
        node.rotation.y = s.yaw;
        const ghost = new THREE.Mesh(geometry, previewMats.ghost);
        ghost.renderOrder = 6;
        const ridges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 15), previewMats.ghostRidge);
        ridges.renderOrder = 7;
        node.add(ghost, ridges);
        preview.add(node);
      }
    }
  }

  function updatePreview(time) {
    if (!preview.visible) return;
    const invalid = preview.userData.invalid;
    const pulse = invalid ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * TAU * 4)) : 0.8 + 0.2 * Math.sin(time * 2.2);
    previewMats.line.opacity = 0.95 * pulse;
    previewMats.soft.opacity = 0.5 * pulse;
    previewMats.cap.opacity = pulse;
    previewMats.ribbon.opacity = invalid ? 0.16 * pulse : 0.12;
    previewMats.ghost.uniforms.uFill.value = 0.85 + 0.15 * Math.sin(time * 2.2);
  }

  return {
    update(snapshot, dt, time) { update(snapshot, dt, time); updatePreview(time); },
    setPreview,
    onBuilt, onHit, onBroken,
    beginEvents() { buildIndex = 0; },
    textures,
    dispose() {
      for (const record of segments.values()) disposeSegment(record);
      segments.clear();
      clearPreview();
      Object.values(previewMats).forEach(m => m.dispose());
      hullMat.dispose();
    },
  };
}
