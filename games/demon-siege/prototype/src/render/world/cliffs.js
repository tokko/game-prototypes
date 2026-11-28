// Block-jointed slate masses built on a shared jittered lattice per mass:
// stepped columns of chamfered blocks, diagonal wedges, ledges, ink cores,
// moss, talus and ward runes. Layout rectangles plus render-only extensions.
import * as THREE from 'three';
import { rng, toonMaterial, inkMaterial, basicMaterial, additiveMaterial, buildHull, canvasTexture, runeTexture, TAU, clamp, lerp } from '../toon.js';

// Slate palette (desaturated from the original lavender): body, cool variant,
// lit top. Shadow faces come from the hemisphere light, never from black.
const BASE = new THREE.Color('#727c96');
const VIOLET = new THREE.Color('#6c7393');
const TOP = new THREE.Color('#8d97ab');
const MOSS = new THREE.Color('#748c3e');
const MOSS_DARK = new THREE.Color('#57702f');
const GRASS = new THREE.Color('#8aa252');

export function createCliffs({ root, layout, site, gradient, rim, seed }) {
  const random = rng(seed * 97 + 3);
  const byId = id => layout.cliffs.find(c => c.id === id);
  const L = (id, extra = {}) => ({ ...byId(id), layout: true, ...extra });
  const masses = [
    {
      name: 'A',
      rects: [
        L('rear-left-main'), L('rear-left-step'),
        { minX: -8.8, maxX: -5, minZ: -8, maxZ: -0.5, height: 4.2, rise: true },
        { minX: -8.8, maxX: -5, minZ: -0.5, maxZ: 1.3, height: 3.2 },
        { minX: -5, maxX: -2.2, minZ: -8, maxZ: -4.5, height: 4.2, rise: true },
      ],
    },
    {
      name: 'C',
      rects: [
        { minX: -2.2, maxX: 2.8, minZ: -7.2, maxZ: -4.55, height: 3.9 },
        { minX: 2.8, maxX: 4.4, minZ: -7.2, maxZ: -4.55, height: 3.0 },
        { minX: 4.4, maxX: 7.2, minZ: -7.2, maxZ: -4.55, height: 2.0 },
      ],
    },
    {
      name: 'B',
      rects: [
        L('right-shoulder'), L('front-right-low'),
        { minX: 5, maxX: 9.6, minZ: -1.4, maxZ: 1.6, height: 2.8 },
        { minX: 5, maxX: 9.6, minZ: 1.6, maxZ: 7.5, height: 1.0, sparse: true },
        { minX: 2.2, maxX: 5, minZ: 4.5, maxZ: 7.5, height: 1.0, sparse: true },
      ],
    },
  ];
  const allRects = masses.flatMap(m => m.rects);
  const hatch = canvasTexture(256, 256, (ctx, w) => {
    ctx.fillStyle = '#ececec';
    ctx.fillRect(0, 0, w, w);
    const r = rng(77);
    for (let i = 0; i < 520; i++) {
      ctx.strokeStyle = r() < 0.45 ? 'rgba(255,255,255,0.55)' : 'rgba(90,95,120,0.24)';
      ctx.lineWidth = r.range(1, 3);
      const x = r() * w; const y = r() * w; const a = r.range(-0.4, 0.4) + (r() < 0.5 ? 0 : Math.PI / 2);
      const l = r.range(6, 22);
      for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) {
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
        ctx.stroke();
      }
    }
  }, { repeat: true });
  const material = toonMaterial({ gradient, rim, rimStrength: 0.4, rimEdge: 0.8, map: hatch });
  const ink = inkMaterial(0x12131f);
  const cellIndex = [];
  const inkParts = [];

  for (const mass of masses) {
    const solid = { pos: [], col: [] };
    const deco = { pos: [], col: [] };
    buildMass(mass, solid, deco);
    const geometry = toGeometry([solid, deco]);
    const hullSource = toGeometry([solid]);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const hull = new THREE.Mesh(buildHull(hullSource, 0.025), ink);
    hullSource.dispose();
    mesh.add(hull);
    root.add(mesh);
  }
  // Dark cores so every joint reads as an ink line.
  const coreGeo = mergeBoxes(inkParts);
  root.add(new THREE.Mesh(coreGeo, basicMaterial({ color: 0x272c40 })));

  // Ward runes: two on mass A's lane faces, one on mass B.
  const runeTex = runeTexture(128);
  const runes = [];
  const runeSpots = [
    { x: -2.2 + 0.17, y: 1.6, z: -2.9, ry: Math.PI / 2 },
    { x: -4.05, y: 1.5, z: 1.3 + 0.17, ry: 0 },
    { x: 4.3, y: 1.62, z: 1.6 + 0.17, ry: 0 },
  ];
  for (const spot of runeSpots) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.6), additiveMaterial({ map: runeTex, color: 0x61c9f1 }));
    m.position.set(spot.x, spot.y, spot.z);
    m.rotation.y = spot.ry;
    m.renderOrder = 2;
    root.add(m);
    runes.push(m);
  }

  // ---------------------------------------------------------------------
  function buildMass(mass, solid, deco) {
    const xs = lattice(mass.rects.flatMap(r => [r.minX, r.maxX]), random);
    const zs = lattice(mass.rects.flatMap(r => [r.minZ, r.maxZ]), random);
    const nx = xs.length - 1;
    const nz = zs.length - 1;
    const cell = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? null : grid[j * nx + i]);
    const grid = new Array(nx * nz).fill(null);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const cx = (xs[i] + xs[i + 1]) / 2;
        const cz = (zs[j] + zs[j + 1]) / 2;
        const rect = mass.rects.find(r => cx > r.minX && cx < r.maxX && cz > r.minZ && cz < r.maxZ);
        if (rect) grid[j * nx + i] = { i, j, cx, cz, rect };
      }
    }
    // Vertex jitter.
    const verts = [];
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const around = [cell(i - 1, j - 1), cell(i, j - 1), cell(i - 1, j), cell(i, j)];
        const spacing = Math.min(xs[Math.min(i, nx - 1) + 1] - xs[Math.min(i, nx - 1)], zs[Math.min(j, nz - 1) + 1] - zs[Math.min(j, nz - 1)]);
        let x = xs[i];
        let z = zs[j];
        if (around.every(Boolean)) {
          const amp = Math.min(0.18, spacing * 0.2);
          x += random.range(-amp, amp);
          z += random.range(-amp, amp);
        } else if (around.some(Boolean)) {
          // Outward direction: toward missing cells.
          let ox = 0; let oz = 0;
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dz], k) => { if (!around[k]) { ox += dx; oz += dz; } });
          const len = Math.hypot(ox, oz) || 1;
          const push = random.range(-0.08, 0.07);
          x += (ox / len) * push;
          z += (oz / len) * push;
          if (ox === 0 && Math.abs(oz) > 0) x += random.range(-0.1, 0.1);
          if (oz === 0 && Math.abs(ox) > 0) z += random.range(-0.1, 0.1);
        }
        verts.push([x, z]);
      }
    }
    const V = (i, j) => verts[j * (nx + 1) + i];
    const sides = [[1, 0, '+x'], [-1, 0, '-x'], [0, 1, '+z'], [0, -1, '-z']];
    // Classify cells and pick heights.
    let lastLaneF = 0.7;
    for (const c of grid) {
      if (!c) continue;
      let H = c.rect.height;
      if (c.rect.rise) H = lerp(c.rect.height - 0.3, c.rect.height + 0.2, clamp((-c.cz - 4.5) / 3.5 + (-c.cx - 5) / 4));
      c.exposed = [];
      c.lane = false;
      let lowerNeighbour = null;
      for (const [dx, dz, name] of sides) {
        const n = cell(c.i + dx, c.j + dz);
        if (!n) {
          const ncx = c.cx + dx * 0.7;
          const ncz = c.cz + dz * 0.7;
          const lane = site.nearWalkable(ncx, ncz, 0);
          c.exposed.push({ name, dx, dz, lane });
          if (lane) c.lane = true;
        } else if (n.rect.height < c.rect.height - 0.3) {
          lowerNeighbour = Math.min(lowerNeighbour ?? Infinity, n.rect.height);
        }
      }
      const visibleExterior = c.exposed.some(e => (e.name === '+x' || e.name === '+z') && !e.lane);
      let f;
      if (c.lane) {
        f = random() < 0.22 ? random.range(0.94, 1) : random.range(0.55, 0.88);
        if (Math.abs(f - lastLaneF) < 0.09) f = f > 0.72 ? f - 0.13 : f + 0.13;
        lastLaneF = f;
      } else if (visibleExterior) {
        f = random.range(0.72, 0.97);
      } else {
        f = random() < 0.25 ? random.range(0.78, 0.9) : random.range(0.9, 1);
      }
      if (c.rect.sparse) {
        c.skip = random() < 0.38;
        f *= random.range(0.35, 0.85);
      }
      H *= f;
      if (lowerNeighbour !== null) H = Math.min(H, lerp(lowerNeighbour, c.rect.height, random.range(0.5, 0.68)));
      c.quad = [V(c.i, c.j), V(c.i + 1, c.j), V(c.i + 1, c.j + 1), V(c.i, c.j + 1)];
      if (!c.rect.layout) {
        // Render-only terrain must pass the occlusion sweep.
        let guard = 0;
        while (H > 0.3 && guard++ < 40 && c.quad.some(([x, z]) => site.covers(x, H, z, 0.3))) H -= 0.1;
        H = Math.max(0.3, H);
      }
      c.H = H;
      cellIndex.push({ minX: xs[c.i], maxX: xs[c.i + 1], minZ: zs[c.j], maxZ: zs[c.j + 1], H, lane: c.lane, rect: c.rect });
    }
    // Ink cores.
    for (const rect of mass.rects) {
      if (rect.sparse) continue;
      const hs = grid.filter(c => c && c.rect === rect).map(c => c.H).sort((a, b) => a - b);
      const h = Math.max(0.2, hs[0] - 0.06);
      inkParts.push({ minX: rect.minX + 0.1, maxX: rect.maxX - 0.1, minZ: rect.minZ + 0.1, maxZ: rect.maxZ - 0.1, h });
    }
    // Columns: merge some neighbours into big slabs, cleave others.
    const used = new Set();
    for (const c of grid) {
      if (!c || used.has(c) || c.skip) continue;
      used.add(c);
      let poly = c.quad;
      let H = c.H;
      const right = cell(c.i + 1, c.j);
      const down = cell(c.i, c.j + 1);
      const canMerge = n => n && !used.has(n) && !n.skip && n.rect === c.rect && Math.abs(n.H - c.H) < 0.6;
      let merged = false;
      if (random() < 0.32 && canMerge(right)) {
        poly = [V(c.i, c.j), V(c.i + 2, c.j), V(c.i + 2, c.j + 1), V(c.i, c.j + 1)];
        H = Math.min(Math.max(c.H, right.H), c.rect.height);
        used.add(right);
        right.H = H;
        merged = true;
      } else if (random() < 0.28 && canMerge(down)) {
        poly = [V(c.i, c.j), V(c.i + 1, c.j), V(c.i + 1, c.j + 2), V(c.i, c.j + 2)];
        H = Math.min(Math.max(c.H, down.H), c.rect.height);
        used.add(down);
        down.H = H;
        merged = true;
      }
      if (merged) {
        for (const k of cellIndex) {
          if (k.rect === c.rect && Math.abs(k.minX - xs[c.i]) < 1e-6 && Math.abs(k.minZ - zs[c.j]) < 1e-6) k.H = H;
        }
      }
      if (!merged && random() < (c.lane ? 0.5 : 0.35)) {
        const [p1, p2] = cleave(c.quad);
        column(p1, H, blockTone(), solid, deco, c);
        column(p2, Math.max(0.3, H * random.range(0.7, 0.95)), blockTone(), solid, deco, c);
      } else {
        column(poly, H, blockTone(), solid, deco, c);
      }
      // Ledge on an exposed face.
      if (c.exposed.length && random() < 0.18 && c.H > 1.2) {
        const e = c.exposed[Math.floor(random() * c.exposed.length)];
        ledge(c, e, solid, deco);
      }
      // Talus and boulders on lane-facing or visible feet.
      for (const e of c.exposed) {
        if (!(e.lane || e.name === '+x' || e.name === '+z')) continue;
        const n = 1 + Math.floor(random() * 3);
        for (let k = 0; k < n; k++) talus(c, e, solid, deco, random.range(0.22, 0.55), random.range(0.0, 0.18), 0.4);
        if (random() < 0.8) talus(c, e, solid, deco, random.range(0.08, 0.18), random.range(0.3, 0.7), 0.09);
      }
    }
    // Sparse ground: scattered boulders where slabs were skipped.
    for (const c of grid) {
      if (!c || !c.skip) continue;
      if (random() < 0.6) boulder(solid, deco, c.cx + random.range(-0.3, 0.3), c.cz + random.range(-0.3, 0.3), random.range(0.25, 0.55));
    }
  }

  // Split a quad along a random line between two opposite edges.
  function cleave(quadPoly) {
    const [a, b, c, d] = quadPoly;
    const l2 = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
    const t1 = random.range(0.25, 0.75);
    const t2 = random.range(0.25, 0.75);
    let A; let B;
    if (random() < 0.5) {
      const m1 = l2(a, b, t1); const m2 = l2(d, c, t2);
      A = [a, m1, m2, d]; B = [m1, b, c, m2];
    } else {
      const m1 = l2(b, c, t1); const m2 = l2(a, d, t2);
      A = [a, b, m1, m2]; B = [m2, m1, c, d];
    }
    return [insetPoly(A, 0.015), insetPoly(B, 0.015)];
  }

  function boulder(solid, deco, x, z, size) {
    if (site.nearWalkable(x, z, 0.1) || site.onObstacle(x, z, 0.2)) return;
    const n = 6 + Math.floor(random() * 2);
    const poly = [];
    const rot = random() * TAU;
    for (let k = 0; k < n; k++) {
      const ang = rot + (k / n) * TAU;
      poly.push([x + Math.cos(ang) * size * random.range(0.8, 1.1), z + Math.sin(ang) * size * random.range(0.8, 1.1)]);
    }
    const h = size * random.range(0.6, 1.0);
    const cap = prism(solid, ensureCCW(poly), -0.05, h, {
      side: BASE.clone().multiplyScalar(random.range(0.92, 1.05)), top: TOP, chamfer: size * 0.25, taper: 0.8,
      tilt: [random.range(-0.2, 0.2), random.range(-0.2, 0.2)], drops: Array.from({ length: n }, () => random.range(0, h * 0.25)), centerDrop: -h * 0.08,
    });
    if (random() < 0.5) moss(deco, cap, { exposed: [] });
  }

  function blockTone() {
    const base = random() < 0.3 ? VIOLET : BASE;
    return { side: base.clone().multiplyScalar(random.range(0.93, 1.07)), top: TOP.clone().multiplyScalar(random.range(0.94, 1.06)) };
  }

  function column(poly, H, tone, solid, deco, c) {
    const blocks = H < 1.4 ? 1 : H < 2.6 ? (random() < 0.6 ? 1 : 2) : (random() < 0.55 ? 2 : 3);
    const joints = [0];
    if (blocks >= 2) joints.push(H * random.range(blocks === 3 ? 0.3 : 0.4, blocks === 3 ? 0.5 : 0.7));
    if (blocks === 3) joints.push(H * random.range(0.65, 0.82));
    joints.push(H);
    // Outward lean toward exposed faces makes the faces read as angled slabs.
    let ox = 0; let oz = 0;
    for (const e of c.exposed) { ox += e.dx; oz += e.dz; }
    const exposed = c.exposed.length > 0;
    let p = poly;
    let inset = random.range(0.02, 0.05);
    for (let b = 0; b < blocks; b++) {
      const top = b === blocks - 1;
      p = rotatePoly(insetPoly(p, inset), random.range(-4, 4) * Math.PI / 180);
      const n = p.length;
      const y0 = joints[b];
      const y1 = top ? joints[b + 1] : joints[b + 1] - 0.02;
      const t = b === 0 ? tone : { side: tone.side.clone().multiplyScalar(random.range(0.94, 1.06)), top: tone.top };
      const drops = top ? Array.from({ length: n }, () => (random() < (exposed ? 0.6 : 0.35) ? random.range(0.04, exposed ? 0.38 : 0.16) : 0)) : null;
      const leanAmt = random.range(-0.03, 0.05);
      const taper = random.range(0.92, 0.99);
      const capTop = prism(solid, p, y0, y1, {
        side: t.side,
        top: top ? t.top : t.side.clone().multiplyScalar(0.55),
        chamfer: top ? random.range(0.05, 0.1) : 0.025,
        tilt: top ? [random.range(-0.16, 0.16), random.range(-0.16, 0.16)] : [random.range(-0.06, 0.06), random.range(-0.06, 0.06)],
        lowBand: b === 0 ? Math.min(0.45, y1 * 0.3) : 0,
        taper,
        lean: [ox * leanAmt, oz * leanAmt],
        drops,
        centerDrop: top && random() < 0.3 ? -random.range(0.03, 0.1) : 0,
      });
      if (top && random() < 0.58) moss(deco, capTop, c);
      if (top && exposed) fringe(deco, capTop, c);
      // The next block starts from this block's upper ring.
      const cx = p.reduce((s2, q) => s2 + q[0], 0) / n;
      const cz = p.reduce((s2, q) => s2 + q[1], 0) / n;
      p = p.map(([x, z]) => [cx + (x - cx) * taper + ox * leanAmt, cz + (z - cz) * taper + oz * leanAmt]);
      inset = random.range(0.015, 0.04);
    }
  }

  // Upright grass blades along cap edges that face out of the mass.
  function fringe(deco, cap, c) {
    const ring = cap.ring;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]; const b = ring[(i + 1) % ring.length];
      const mx = (a[0] + b[0]) / 2 - cap.cx; const mz = (a[2] + b[2]) / 2 - cap.cz;
      const facing = c.exposed.some(e => e.dx * mx + e.dz * mz > 0.05);
      if (!facing || random() < 0.35) continue;
      const blades = 2 + Math.floor(random() * 4);
      for (let k = 0; k < blades; k++) {
        const t = random();
        const x = a[0] + (b[0] - a[0]) * t; const y = a[1] + (b[1] - a[1]) * t; const z = a[2] + (b[2] - a[2]) * t;
        const h = random.range(0.06, 0.14);
        const w = 0.025;
        const tip = [x + mx * 0.15, y + h, z + mz * 0.15];
        const col = random() < 0.5 ? GRASS : MOSS;
        pushTri(deco, [x - w, y, z], [x + w, y, z + w], tip, col, [mx, 0.3, mz]);
        pushTri(deco, [x - w, y, z], tip, [x + w, y, z + w], col, [-mx, 0.3, -mz]);
      }
    }
  }

  function ledge(c, e, solid, deco) {
    const [a, b, cc, d] = c.quad;
    const edges = { '+x': [b, cc], '-x': [d, a], '+z': [cc, d], '-z': [a, b] };
    const [p, q] = edges[e.name];
    const t0 = random.range(0.15, 0.4);
    const t1 = t0 + random.range(0.3, 0.45);
    const lerp2 = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
    const s = lerp2(p, q, t0);
    const f = lerp2(p, q, Math.min(0.95, t1));
    const out = [e.dx, e.dz];
    const poly = [
      [s[0] - out[0] * 0.12, s[1] - out[1] * 0.12], [f[0] - out[0] * 0.12, f[1] - out[1] * 0.12],
      [f[0] + out[0] * 0.14, f[1] + out[1] * 0.14], [s[0] + out[0] * 0.14, s[1] + out[1] * 0.14],
    ];
    const y = c.H * random.range(0.42, 0.6);
    const capTop = prism(solid, ensureCCW(poly), y - random.range(0.15, 0.25), y, { side: BASE, top: TOP, chamfer: 0.04, tilt: [random.range(-0.15, 0.15), random.range(-0.15, 0.15)], lowBand: 0, taper: 0.9 });
    moss(deco, capTop, c, true);
  }

  function talus(c, e, solid, deco, size, dist, maxH = 0.3) {
    const [a, b, cc, d] = c.quad;
    const edges = { '+x': [b, cc], '-x': [d, a], '+z': [cc, d], '-z': [a, b] };
    const [p, q] = edges[e.name];
    const t = random();
    const x = p[0] + (q[0] - p[0]) * t + e.dx * (dist + size * 0.4);
    const z = p[1] + (q[1] - p[1]) * t + e.dz * (dist + size * 0.4);
    if (site.inCliff(x, z, -0.05) && dist > 0.25) return;
    const n = 5 + Math.floor(random() * 2);
    const poly = [];
    const rot = random() * TAU;
    for (let k = 0; k < n; k++) {
      const ang = rot + (k / n) * TAU;
      const r = size * 0.5 * random.range(0.75, 1.1);
      poly.push([x + Math.cos(ang) * r, z + Math.sin(ang) * r]);
    }
    const h = Math.min(maxH, size * random.range(0.45, 0.8));
    const cap = prism(solid, ensureCCW(poly), -0.05, h, {
      side: BASE.clone().multiplyScalar(random.range(0.9, 1.05)), top: TOP, chamfer: Math.min(0.06, h * 0.28),
      tilt: [random.range(-0.3, 0.3), random.range(-0.3, 0.3)], lowBand: 0, taper: random.range(0.75, 0.92),
      drops: Array.from({ length: n }, () => random.range(0, h * 0.3)),
    });
    if (size > 0.3 && random() < 0.4) moss(deco, cap, { exposed: [] });
  }

  // Moss fan lying on the cap facets, with drips over an exposed edge.
  function moss(deco, cap, c, full = false) {
    if (!cap || !cap.ring) return;
    const ring = cap.ring;
    const n = ring.length;
    const center = [cap.cx, cap.centerY + 0.014, cap.cz];
    const color = random() < 0.5 ? MOSS : MOSS_DARK;
    const pts = ring.map(q => {
      const k = full ? random.range(0.75, 0.95) : random.range(0.35, 0.85);
      return [center[0] + (q[0] - center[0]) * k, center[1] + (q[1] + 0.014 - center[1]) * k, center[2] + (q[2] - center[2]) * k];
    });
    for (let i = 0; i < n; i++) pushTri(deco, center, pts[i], pts[(i + 1) % n], color, [0, 1, 0]);
    if (!c.exposed || !c.exposed.length || !(full || random() < 0.75)) return;
    const e = c.exposed[Math.floor(random() * c.exposed.length)];
    let best = 0;
    for (let i = 0; i < n; i++) if (ring[i][0] * e.dx + ring[i][2] * e.dz > ring[best][0] * e.dx + ring[best][2] * e.dz) best = i;
    const along = [-e.dz, e.dx];
    for (let k = 0; k < 3 + Math.floor(random() * 3); k++) {
      const q = ring[best];
      const s2 = random.range(-0.35, 0.35);
      const w = random.range(0.035, 0.07);
      const len = random.range(0.1, 0.32);
      const bx = q[0] + along[0] * s2 + e.dx * 0.04;
      const bz = q[2] + along[1] * s2 + e.dz * 0.04;
      const top = q[1] - 0.06;
      pushTri(deco, [bx - along[0] * w, top, bz - along[1] * w], [bx + along[0] * w, top, bz + along[1] * w], [bx, top - len, bz], color, [e.dx, 0, e.dz]);
    }
  }

  return {
    runes,
    rects: allRects,
    cells: cellIndex,
    textures: [hatch, runeTex],
    // Is (x,z) inside any rock footprint (expanded by margin)?
    solid(x, z, margin = 0) {
      return allRects.some(r => !r.sparse && x > r.minX - margin && x < r.maxX + margin && z > r.minZ - margin && z < r.maxZ + margin);
    },
    // Column top height at a point (0 when on open ground).
    topAt(x, z) {
      const c = cellIndex.find(k => x >= k.minX && x <= k.maxX && z >= k.minZ && z <= k.maxZ);
      return c ? c.H : 0;
    },
    cellAt(x, z) {
      return cellIndex.find(k => x >= k.minX && x <= k.maxX && z >= k.minZ && z <= k.maxZ) || null;
    },
    update(time) {
      for (let i = 0; i < runes.length; i++) runes[i].material.opacity = 0.8 + 0.2 * Math.sin(time * 1.1 + i * 2.1);
    },
  };
}

// --- geometry helpers ------------------------------------------------------

// Lattice lines through every rectangle edge with irregular spacing between
// them (0.7 to 1.7) so blocks vary strongly in size.
function lattice(edges, random) {
  const unique = [...new Set(edges.map(v => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
  const out = [unique[0]];
  for (let k = 1; k < unique.length; k++) {
    const a = unique[k - 1];
    const b = unique[k];
    const cuts = [];
    let x = a;
    for (;;) {
      const step = random.range(0.7, 1.7);
      if (b - (x + step) < 0.45) break;
      x += step;
      cuts.push(x);
    }
    out.push(...cuts, b);
  }
  return out;
}

function signedArea(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % poly.length];
    s += x0 * z1 - x1 * z0;
  }
  return s / 2;
}

function ensureCCW(poly) {
  return signedArea(poly) < 0 ? poly.slice().reverse() : poly;
}

function insetPoly(poly, d) {
  const p = ensureCCW(poly);
  const n = p.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n];
    const b = p[i];
    const c = p[(i + 1) % n];
    const e1 = norm2([b[0] - a[0], b[1] - a[1]]);
    const e2 = norm2([c[0] - b[0], c[1] - b[1]]);
    const n1 = [-e1[1], e1[0]];
    const n2 = [-e2[1], e2[0]];
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const m = d / Math.max(0.3, k);
    out.push([b[0] + (n1[0] + n2[0]) * m, b[1] + (n1[1] + n2[1]) * m]);
  }
  return out;
}

function rotatePoly(poly, angle) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return poly.map(([x, z]) => [cx + (x - cx) * c - (z - cz) * s, cz + (x - cx) * s + (z - cz) * c]);
}

function norm2(v) {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
}

function pushTri(acc, a, b, c, color, hint) {
  const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
  const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) [b, c] = [c, b];
  acc.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let k = 0; k < 3; k++) acc.col.push(color.r, color.g, color.b);
}

// Slab over a CCW polygon from y0 to y1: the top ring can taper and lean so
// side faces are angled, the cap can tilt and drop per vertex (fractured
// facets), with a chamfer band that catches the light. Returns cap info.
function prism(acc, poly, y0, y1, { side, top, chamfer = 0.05, tilt = [0, 0], lowBand = 0, taper = 1, lean = [0, 0], drops = null, centerDrop = 0 }) {
  const p = ensureCCW(poly);
  const n = p.length;
  const cx = p.reduce((s, q) => s + q[0], 0) / n;
  const cz = p.reduce((s, q) => s + q[1], 0) / n;
  const ty = (x, z) => tilt[0] * (x - cx) + tilt[1] * (z - cz);
  const upper = p.map(([x, z]) => [cx + (x - cx) * taper + lean[0], cz + (z - cz) * taper + lean[1]]);
  const capPoly = insetPoly(upper, chamfer);
  const drop = i => (drops ? drops[i % drops.length] : 0);
  const dark = side.clone().multiplyScalar(0.76);
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    const a = p[i]; const b = p[i2];
    const ua = upper[i]; const ub = upper[i2];
    const mx = (a[0] + b[0]) / 2 - cx;
    const mz = (a[1] + b[1]) / 2 - cz;
    const hint = [mx, 0, mz];
    const ya = y1 - chamfer + ty(ua[0], ua[1]) - drop(i);
    const yb = y1 - chamfer + ty(ub[0], ub[1]) - drop(i2);
    let la = a; let lb = b; let base = y0;
    if (lowBand > 0) {
      const yl = y0 + lowBand;
      const ka = (yl - y0) / Math.max(0.01, ya - y0);
      const kb = (yl - y0) / Math.max(0.01, yb - y0);
      la = lerp2(a, ua, ka); lb = lerp2(b, ub, kb);
      quad(acc, [a[0], y0, a[1]], [b[0], y0, b[1]], [lb[0], yl, lb[1]], [la[0], yl, la[1]], dark, hint);
      base = yl;
    }
    quad(acc, [la[0], base, la[1]], [lb[0], base, lb[1]], [ub[0], yb, ub[1]], [ua[0], ya, ua[1]], side, hint);
    const ca = capPoly[i]; const cb = capPoly[i2];
    quad(acc, [ua[0], ya, ua[1]], [ub[0], yb, ub[1]], [cb[0], yb + chamfer, cb[1]], [ca[0], ya + chamfer, ca[1]], top, [mx, 0.8, mz]);
  }
  const ucx = cx + lean[0];
  const ucz = cz + lean[1];
  const center = [ucx, y1 + ty(ucx, ucz) - centerDrop, ucz];
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    const a = capPoly[i]; const b = capPoly[i2];
    pushTri(acc, center, [a[0], y1 + ty(a[0], a[1]) - drop(i), a[1]], [b[0], y1 + ty(b[0], b[1]) - drop(i2), b[1]], top, [0, 1, 0]);
  }
  return { poly: capPoly, y: y1, tilt, cx: ucx, cz: ucz, centerY: center[1], drops, ring: capPoly.map((q, i) => [q[0], y1 + ty(q[0], q[1]) - drop(i), q[1]]) };
}

function quad(acc, a, b, c, d, color, hint) {
  pushTri(acc, a, b, c, color, hint);
  pushTri(acc, a, c, d, color, hint);
}

function toGeometry(accs) {
  const pos = accs.flatMap(a => a.pos);
  const col = accs.flatMap(a => a.col);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  // Planar UVs on the dominant axis for the brush-hatch map.
  const n = geometry.attributes.normal;
  const p = geometry.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)); const ay = Math.abs(n.getY(i)); const az = Math.abs(n.getZ(i));
    let u; let v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * 0.55;
    uv[i * 2 + 1] = v * 0.55;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  return geometry;
}

function mergeBoxes(list) {
  const pos = [];
  for (const b of list) {
    const g = new THREE.BoxGeometry(b.maxX - b.minX, b.h, b.maxZ - b.minZ).toNonIndexed();
    g.translate((b.minX + b.maxX) / 2, b.h / 2, (b.minZ + b.maxZ) / 2);
    pos.push(...g.attributes.position.array);
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geometry;
}
