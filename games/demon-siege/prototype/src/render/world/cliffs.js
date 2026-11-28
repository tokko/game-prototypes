// Slate masses as one faceted skin per mass over a shared jittered lattice:
// sloped faceted tops, leaning skirt faces with ledges, hairline ink cracks,
// moss strips, talus and ward runes. Layout rectangles plus render-only extensions.
import * as THREE from 'three';
import { rng, toonMaterial, inkMaterial, additiveMaterial, buildHull, canvasTexture, runeTexture, TAU, clamp, lerp } from '../toon.js';

// Slate palette (desaturated from the original lavender): body, cool variant,
// lit top. Shadow faces come from the hemisphere light, never from black.
const BASE = new THREE.Color('#727c96');
const VIOLET = new THREE.Color('#6c7393');
const TOP = new THREE.Color('#8d97ab');
const MOSS = new THREE.Color('#748c3e');
const MOSS_DARK = new THREE.Color('#57702f');
const GRASS = new THREE.Color('#8aa252');
const CRACK_INK = new THREE.Color('#151522');

// Inward lean of a face at its crest, in world units. Human-approved: upper
// faces may lean up to 0.5 inside the footprint while the foot stays on it and
// nothing reaches more than 0.2 outward. At 0.2 or below the builder falls
// back to a tolerance-safe slope made of two stepped ledges.
export const CLIFF_CREST_LEAN = 0.5;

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
        { minX: 2.8, maxX: 4.4, minZ: -7.2, maxZ: -4.55, height: 2.4 },
        { minX: 4.4, maxX: 7.2, minZ: -7.2, maxZ: -4.55, height: 1.4 },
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
      ctx.strokeStyle = r() < 0.45 ? 'rgba(255,255,255,0.30)' : 'rgba(90,95,120,0.24)';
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
  // Moss, grass and cracks stay untinted (the phase tint is for rock only).
  const decoMaterial = toonMaterial({ gradient, rim, rimStrength: 0.2, rimEdge: 0.8 });
  const ink = inkMaterial(0x12131f);
  const cellIndex = [];

  for (const mass of masses) {
    const solid = { pos: [], col: [] };
    const deco = { pos: [], col: [] };
    const light = { pos: [], col: [] };
    buildMass(mass, solid, deco, light);
    const hullSource = toGeometry([solid]);
    const geometry = toGeometry([solid, light]);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.add(new THREE.Mesh(buildHull(hullSource, 0.03), ink));
    hullSource.dispose();
    root.add(mesh);
    if (deco.pos.length) {
      const decoMesh = new THREE.Mesh(toGeometry([deco]), decoMaterial);
      decoMesh.receiveShadow = true;
      root.add(decoMesh);
    }
  }

  // Ward runes: two on mass A's lane faces, one on mass B.
  const runeTex = runeTexture(128);
  const runes = [];
  const runeSpots = [
    { x: -2.2 + 0.02, y: 1.5, z: -2.9, ry: Math.PI / 2 },
    { x: -4.05, y: 1.4, z: 1.3 + 0.02, ry: 0 },
    { x: 4.3, y: 1.55, z: 1.6 + 0.02, ry: 0 },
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
  function buildMass(mass, solid, deco, light) {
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
        if (rect) grid[j * nx + i] = { i, j, cx, cz, rect, massName: mass.name };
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
      c.entry = { minX: xs[c.i], maxX: xs[c.i + 1], minZ: zs[c.j], maxZ: zs[c.j + 1], H, lane: c.lane, rect: c.rect };
      cellIndex.push(c.entry);
    }
    // --- Faceted skin ---------------------------------------------------------
    const inMass = (i, j) => { const k = cell(i, j); return k && !k.skip ? k : null; };
    const VK = (i, j) => j * (nx + 1) + i;
    // 1. Smooth heights once within each rectangle.
    for (const c of grid) {
      if (!c || c.skip) continue;
      const ns = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => inMass(c.i + dx, c.j + dz)).filter(n => n && n.rect === c.rect);
      c.Hs = ns.length ? 0.5 * c.H + 0.5 * ns.reduce((acc, n) => acc + n.H, 0) / ns.length : c.H;
    }
    // 2. Per lattice vertex: crest height = mean of touching cells, jittered, capped.
    const vtx = new Map();
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const touching = [inMass(i - 1, j - 1), inMass(i, j - 1), inMass(i - 1, j), inMass(i, j)].filter(Boolean);
        if (!touching.length) continue;
        const mean = touching.reduce((acc, k) => acc + k.Hs, 0) / touching.length;
        const cap = Math.min(...touching.map(k => (k.rect.layout ? k.rect.height : k.H)));
        const boundary = touching.length < 4;
        const y = Math.max(0.25, Math.min(cap, mean + (boundary ? random.range(-0.3, 0.12) : random.range(-0.15, 0.12))));
        const [x, z] = V(i, j);
        vtx.set(VK(i, j), { x, z, y, normals: [] });
      }
    }
    // 3. Exposed boundary edges with outward normals; miter offsets per vertex.
    const edges = [];
    for (const c of grid) {
      if (!c || c.skip) continue;
      const defs = [[1, 0, [c.i + 1, c.j], [c.i + 1, c.j + 1]], [-1, 0, [c.i, c.j + 1], [c.i, c.j]], [0, 1, [c.i + 1, c.j + 1], [c.i, c.j + 1]], [0, -1, [c.i, c.j], [c.i + 1, c.j]]];
      for (const [dx, dz, a, b] of defs) {
        if (inMass(c.i + dx, c.j + dz)) continue;
        const A = vtx.get(VK(...a));
        const B = vtx.get(VK(...b));
        let ex = B.z - A.z;
        let ez = -(B.x - A.x);
        const l = Math.hypot(ex, ez) || 1;
        ex /= l; ez /= l;
        if (ex * dx + ez * dz < 0) { ex = -ex; ez = -ez; }
        edges.push({ A, B, n: [ex, ez], c });
        for (const v of [A, B]) if (!v.normals.some(m => m[0] * ex + m[1] * ez > 0.95)) v.normals.push([ex, ez]);
      }
    }
    const stepped = CLIFF_CREST_LEAN <= 0.2 + 1e-6;
    // Rows are shared per vertex along every edge, so one profile serves the
    // whole mass: five bands for the smooth lean, stepped ledges at <= 0.2.
    const profile = stepped
      ? [[0, 0], [0.38, 0.3], [0.38, 0.55], [0.72, 0.7], [0.72, 0.95], [1, 1]]
      : [[0, 0], [0.2, 0.2], [0.4, 0.4], [0.6, 0.62], [0.8, 0.82], [1, 1]];
    for (const v of vtx.values()) {
      v.top = [v.x, v.y, v.z];
      if (!v.normals.length) continue;
      const inset = Math.min(CLIFF_CREST_LEAN, clamp(0.12 * v.y, 0.2, 0.5));
      let ox; let oz;
      if (v.normals.length === 1) [ox, oz] = v.normals[0];
      else {
        const [n1, n2] = v.normals;
        const d = Math.max(0.5, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
        ox = (n1[0] + n2[0]) / d; oz = (n1[1] + n2[1]) / d;
      }
      const ol = Math.hypot(ox, oz) || 1;
      const scaleLen = Math.min(ol, 1.5) / ol;
      v.out = [ox / ol, oz / ol];
      v.inward = [-ox * scaleLen * inset, -oz * scaleLen * inset];
      v.top = [v.x + v.inward[0], v.y, v.z + v.inward[1]];
      // Profile rows, jitter shared per height level so ledges stay level.
      const levels = new Map();
      const amp = Math.min(1, v.y / 2);
      v.rows = profile.map(([hf, inf], k) => {
        if (hf === 0) return [v.x, -0.04, v.z];
        if (hf === 1) return v.top;
        if (!levels.has(hf)) levels.set(hf, { dy: random.range(-0.1, 0.1) * amp, dn: -random.range(-0.1, 0.22) * amp, ledge: random() < 0.15, first: k });
        const lv = levels.get(hf);
        const push = lv.dn + (lv.ledge && lv.first === k ? 0.1 : 0);
        return [v.x + v.inward[0] * inf + v.out[0] * push, v.y * hf + lv.dy, v.z + v.inward[1] * inf + v.out[1] * push];
      });
    }
    const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const shade = (col, k) => col.clone().multiplyScalar(k);
    // 4. Skirts: rows between foot and crest along every exposed edge.
    for (const e of edges) {
      const len = Math.hypot(e.B.x - e.A.x, e.B.z - e.A.z);
      const segs = len > 0.6 ? Math.ceil(len / 0.5) : 1;
      const cols = [];
      for (let k = 0; k <= segs; k++) {
        const t = k / segs;
        if (k === 0) { cols.push(e.A.rows); continue; }
        if (k === segs) { cols.push(e.B.rows); continue; }
        const dn = -random.range(-0.1, 0.22);
        const dy = random.range(-0.1, 0.1);
        cols.push(e.A.rows.map((ra, r) => {
          const p = lerp3(ra, e.B.rows[r], t);
          if (r === 0 || r === profile.length - 1) return p;
          return [p[0] + e.n[0] * dn, p[1] + dy * Math.min(1, p[1]), p[2] + e.n[1] * dn];
        }));
      }
      const hint = [e.n[0], 0.3, e.n[1]];
      const LIGHT_EDGE = shade(TOP, 1.3);
      const CREST_EDGE = shade(TOP, 1.2);
      for (let k = 0; k < segs; k++) {
        for (let r = 0; r < profile.length - 1; r++) {
          const a = cols[k][r]; const b = cols[k + 1][r]; const c2 = cols[k + 1][r + 1]; const d = cols[k][r + 1];
          const value = random.range(0.84, 1.14);
          const tone = random() < 0.25 ? VIOLET : BASE;
          const flatTop = Math.abs(profile[r][0] - profile[r + 1][0]) < 1e-6;
          const color = flatTop ? shade(TOP, value) : shade(tone, (r === 0 ? 0.8 : 1) * value);
          if (random() < 0.5) { pushTri(solid, a, b, c2, color, hint); pushTri(solid, a, c2, d, color, hint); } else { pushTri(solid, a, b, d, color, hint); pushTri(solid, b, c2, d, color, hint); }
          if (flatTop) continue;
          // Light chipped edge along the facet's upper (near-horizontal) edge.
          if (r < profile.length - 2 && random() < 0.35) edgeStrip(light, d, c2, a, e.n, random.range(0.015, 0.03), LIGHT_EDGE, 0.005);
          // Joint cracks on the facet's vertical edge.
          if (random() < 0.6) edgeStrip(deco, a, d, b, e.n, random.range(0.015, 0.055), CRACK_INK, 0.006);
          // Moss only on near-horizontal edges.
          if (random() < 0.12 && Math.abs(c2[1] - d[1]) < 0.58 * Math.hypot(c2[0] - d[0], c2[2] - d[2])) {
            edgeStrip(deco, d, c2, a, e.n, random.range(0.05, 0.1), random() < 0.5 ? MOSS : MOSS_DARK, 0.009);
          }
          // Free zigzag crack inside wide facets.
          const width = Math.hypot(b[0] - a[0], b[2] - a[2]);
          if (width > 0.7 && random() < 0.5) facetCrack(deco, a, b, c2, d, e.n);
        }
        // Continuous light strip along every crest edge; moss along some.
        const ta = cols[k][profile.length - 1]; const tb = cols[k + 1][profile.length - 1];
        crestStrip(light, ta, tb, e.n, random.range(0.05, 0.08), CREST_EDGE);
        if (random() < 0.3) crestMoss(deco, ta, tb, e.n);
      }
    }
    // 5. Tops: two triangles per cell, random diagonal, flat shaded.
    for (const c of grid) {
      if (!c || c.skip) continue;
      const t00 = vtx.get(VK(c.i, c.j)).top; const t10 = vtx.get(VK(c.i + 1, c.j)).top;
      const t11 = vtx.get(VK(c.i + 1, c.j + 1)).top; const t01 = vtx.get(VK(c.i, c.j + 1)).top;
      c.entry.H = (t00[1] + t10[1] + t11[1] + t01[1]) / 4;
      const cy = (t00[1] + t10[1] + t11[1] + t01[1]) / 4 + random.range(-0.18, 0.12);
      const cap = c.rect.layout ? c.rect.height : c.H;
      const mid = [
        (t00[0] + t10[0] + t11[0] + t01[0]) / 4 + random.range(-0.15, 0.15),
        Math.min(cap, cy),
        (t00[2] + t10[2] + t11[2] + t01[2]) / 4 + random.range(-0.15, 0.15),
      ];
      const tris = [[mid, t00, t10], [mid, t10, t11], [mid, t11, t01], [mid, t01, t00]];
      for (const tri of tris) {
        const ny = triNormalY(tri);
        const value = random.range(0.84, 1.14);
        pushTri(solid, tri[0], tri[1], tri[2], shade(ny > 0.8 ? TOP : (random() < 0.25 ? VIOLET : BASE), value), [0, 1, 0]);
        if (random() < 0.25) {
          const k = Math.floor(random() * 3);
          topStrip(deco, tri[k], tri[(k + 1) % 3], random.range(0.015, 0.045), CRACK_INK, 0.006);
        }
        if (ny > 0.6 && triArea(tri) > 0.3 && random() < 0.15) topPatch(deco, tri);
      }
    }
    // Talus and boulders on lane-facing or visible feet.
    for (const c of grid) {
      if (!c || c.skip) continue;
      for (const e of c.exposed) {
        if (!(e.lane || e.name === '+x' || e.name === '+z')) continue;
        const n = 1 + Math.floor(random() * 3);
        for (let k = 0; k < n; k++) talus(c, e, solid, deco, random.range(0.22, 0.55), random.range(0.05, 0.22), 0.4);
        if (random() < 0.8) talus(c, e, solid, deco, random.range(0.08, 0.18), random.range(0.3, 0.7), 0.09);
      }
    }
    // Sparse ground: scattered boulders where slabs were skipped.
    for (const c of grid) {
      if (!c || !c.skip) continue;
      if (random() < 0.6) boulder(solid, deco, c.cx + random.range(-0.3, 0.3), c.cz + random.range(-0.3, 0.3), random.range(0.25, 0.55));
    }
  }

  // Thin strip along segment a->b on a face (n = face outward normal in XZ),
  // widened toward `side` point; lifted off the face by `lift`.
  function edgeStrip(acc, a, b, side, n, width, color, lift, along = 1) {
    const ex = b[0] - a[0]; const ey = b[1] - a[1]; const ez = b[2] - a[2];
    const len = Math.hypot(ex, ey, ez);
    if (len < 0.15) return false;
    let wx = side[0] - a[0]; let wy = side[1] - a[1]; let wz = side[2] - a[2];
    const d = (wx * ex + wy * ey + wz * ez) / (len * len);
    wx -= ex * d; wy -= ey * d; wz -= ez * d;
    const wl = Math.hypot(wx, wy, wz);
    if (wl < 0.02) return false;
    const w = width / 2;
    wx = wx / wl * w; wy = wy / wl * w; wz = wz / wl * w;
    const off = [n[0] * lift, 0, n[1] * lift];
    const end = [a[0] + ex * along, a[1] + ey * along, a[2] + ez * along];
    const p = (q, s2) => [q[0] + wx * s2 + off[0], q[1] + wy * s2, q[2] + wz * s2 + off[2]];
    const hint = [n[0], 0.3, n[1]];
    pushTri(acc, p(a, -1), p(a, 1), p(end, 1), color, hint);
    pushTri(acc, p(a, -1), p(end, 1), p(end, -1), color, hint);
    return true;
  }

  // Strip lying on the top just inside a crest edge (n = outward normal in XZ).
  function crestStrip(acc, a, b, n, width, color) {
    const ia = [a[0] - n[0] * width, a[1] + 0.006, a[2] - n[1] * width];
    const ib = [b[0] - n[0] * width, b[1] + 0.006, b[2] - n[1] * width];
    const oa = [a[0], a[1] + 0.006, a[2]];
    const ob = [b[0], b[1] + 0.006, b[2]];
    pushTri(acc, oa, ob, ib, color, [0, 1, 0]);
    pushTri(acc, oa, ib, ia, color, [0, 1, 0]);
  }

  // Two or three zigzag segments of 0.15 to 0.35 inside a skirt facet.
  function facetCrack(acc, a, b, c2, d, n) {
    const P = (u, v) => {
      const lo = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      const hi = [d[0] + (c2[0] - d[0]) * u, d[1] + (c2[1] - d[1]) * u, d[2] + (c2[2] - d[2]) * u];
      return [lo[0] + (hi[0] - lo[0]) * v, lo[1] + (hi[1] - lo[1]) * v, lo[2] + (hi[2] - lo[2]) * v];
    };
    const height = Math.max(0.1, (d[1] + c2[1] - a[1] - b[1]) / 2);
    let u = random.range(0.25, 0.75);
    let v = random.range(0.55, 0.9);
    let prev = P(u, v);
    const segs = 2 + Math.floor(random() * 2);
    for (let k = 0; k < segs; k++) {
      const len = random.range(0.15, 0.35);
      v = Math.max(0.05, v - len / height);
      u = Math.min(0.92, Math.max(0.08, u + random.range(-0.18, 0.18)));
      const next = P(u, v);
      edgeStrip(acc, prev, next, P(Math.min(0.99, u + 0.2), v), n, random.range(0.015, 0.03), CRACK_INK, 0.007);
      prev = next;
    }
  }

  function topStrip(acc, a, b, width, color, lift) {
    const ex = b[0] - a[0]; const ez = b[2] - a[2];
    const l = Math.hypot(ex, ez);
    if (l < 0.08) return;
    const px = -ez / l * width / 2; const pz = ex / l * width / 2;
    pushTri(acc, [a[0] - px, a[1] + lift, a[2] - pz], [a[0] + px, a[1] + lift, a[2] + pz], [b[0] + px, b[1] + lift, b[2] + pz], color, [0, 1, 0]);
    pushTri(acc, [a[0] - px, a[1] + lift, a[2] - pz], [b[0] + px, b[1] + lift, b[2] + pz], [b[0] - px, b[1] + lift, b[2] - pz], color, [0, 1, 0]);
  }

  function crestMoss(acc, a, b, n) {
    const color = random() < 0.5 ? MOSS : MOSS_DARK;
    const w = random.range(0.05, 0.12);
    const ia = [a[0] - n[0] * w, a[1] + 0.01, a[2] - n[1] * w];
    const ib = [b[0] - n[0] * w, b[1] + 0.01, b[2] - n[1] * w];
    const oa = [a[0] + n[0] * 0.01, a[1] + 0.01, a[2] + n[1] * 0.01];
    const ob = [b[0] + n[0] * 0.01, b[1] + 0.01, b[2] + n[1] * 0.01];
    pushTri(acc, oa, ob, ib, color, [0, 1, 0]);
    pushTri(acc, oa, ib, ia, color, [0, 1, 0]);
    const drips = 1 + Math.floor(random() * 3);
    for (let k = 0; k < drips; k++) {
      const t = random.range(0.15, 0.85);
      const x = a[0] + (b[0] - a[0]) * t + n[0] * 0.03;
      const y = a[1] + (b[1] - a[1]) * t - 0.02;
      const z = a[2] + (b[2] - a[2]) * t + n[1] * 0.03;
      const dw = random.range(0.03, 0.06);
      const len = random.range(0.1, 0.3);
      const tx = -n[1]; const tz = n[0];
      pushTri(acc, [x - tx * dw, y, z - tz * dw], [x + tx * dw, y, z + tz * dw], [x + n[0] * 0.02, y - len, z + n[1] * 0.02], color, [n[0], 0, n[1]]);
    }
  }

  function topPatch(acc, tri) {
    const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
    const cz = (tri[0][2] + tri[1][2] + tri[2][2]) / 3;
    const [ux, uy, uz] = [tri[1][0] - tri[0][0], tri[1][1] - tri[0][1], tri[1][2] - tri[0][2]];
    const [vx, vy, vz] = [tri[2][0] - tri[0][0], tri[2][1] - tri[0][1], tri[2][2] - tri[0][2]];
    const nx2 = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz2 = ux * vy - uy * vx;
    const hy = (x, z) => tri[0][1] - (nx2 * (x - tri[0][0]) + nz2 * (z - tri[0][2])) / (ny || 1) + 0.012;
    const r0 = Math.sqrt(triArea(tri)) * 0.35;
    const color = random() < 0.5 ? MOSS : MOSS_DARK;
    const m = 7 + Math.floor(random() * 3);
    const pts = [];
    for (let k = 0; k < m; k++) {
      const ang = (k / m) * TAU + random.range(-0.2, 0.2);
      const rr = r0 * random.range(0.4, 1.0);
      const x = cx + Math.cos(ang) * rr; const z = cz + Math.sin(ang) * rr;
      pts.push([x, hy(x, z), z]);
    }
    const center = [cx, hy(cx, cz), cz];
    for (let k = 0; k < m; k++) pushTri(acc, center, pts[k], pts[(k + 1) % m], color, [0, 1, 0]);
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

  // Ragged, off-centre moss patch on the cap plane, with drips over an edge.
  function moss(deco, cap, c, full = false, tint = null) {
    if (!cap || !cap.ring) return;
    const ring = cap.ring;
    const n = ring.length;
    const hy = (x, z) => cap.y + cap.tilt[0] * (x - cap.px) + cap.tilt[1] * (z - cap.pz) + 0.014;
    const minR = Math.min(...ring.map(q => Math.hypot(q[0] - cap.cx, q[2] - cap.cz)));
    const toward = ring[Math.floor(random() * n)];
    const shift = full ? 0.1 : 0.35;
    const mx = cap.cx + (toward[0] - cap.cx) * shift;
    const mz = cap.cz + (toward[2] - cap.cz) * shift;
    const color = tint ?? (random() < 0.5 ? MOSS : MOSS_DARK);
    const m = 7 + Math.floor(random() * 3);
    const pts = [];
    for (let k = 0; k < m; k++) {
      const ang = (k / m) * TAU + random.range(-0.2, 0.2);
      const r = minR * (full ? random.range(0.55, 0.85) : random.range(0.3, 0.9));
      const x = mx + Math.cos(ang) * r;
      const z = mz + Math.sin(ang) * r;
      pts.push([x, hy(x, z), z]);
    }
    const center = [mx, hy(mx, mz), mz];
    for (let k = 0; k < m; k++) pushTri(deco, center, pts[k], pts[(k + 1) % m], color, [0, 1, 0]);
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
    material,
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
      const step = random.range(0.5, 1.1);
      if (b - (x + step) < 0.3) break;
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
  return { poly: capPoly, y: y1, tilt, cx: ucx, cz: ucz, px: cx, pz: cz, centerY: center[1], drops, ring: capPoly.map((q, i) => [q[0], y1 + ty(q[0], q[1]) - drop(i), q[1]]) };
}

function triNormalY(t) {
  const ux = t[1][0] - t[0][0]; const uy = t[1][1] - t[0][1]; const uz = t[1][2] - t[0][2];
  const vx = t[2][0] - t[0][0]; const vy = t[2][1] - t[0][1]; const vz = t[2][2] - t[0][2];
  const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx;
  return Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
}

function triArea(t) {
  const ux = t[1][0] - t[0][0]; const uy = t[1][1] - t[0][1]; const uz = t[1][2] - t[0][2];
  const vx = t[2][0] - t[0][0]; const vy = t[2][1] - t[0][1]; const vz = t[2][2] - t[0][2];
  return 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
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
