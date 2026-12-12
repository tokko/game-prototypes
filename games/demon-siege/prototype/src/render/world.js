import * as THREE from "three";
import {
  TAU,
  clamp,
  mix,
  random,
  noise,
  palette,
  mesh,
  group,
  box,
  rod,
  tube,
  slab,
  canvasTexture,
  rockMap,
  stoneMaterial,
  groundMap,
} from "./art.js";

function paintDistance() {
  return canvasTexture(1536, (c, n) => {
    const sky = c.createLinearGradient(0, 0, 0, n);
    sky.addColorStop(0, "#383861");
    sky.addColorStop(0.38, "#777291");
    sky.addColorStop(0.64, "#c09f9e");
    sky.addColorStop(1, "#656b78");
    c.fillStyle = sky;
    c.fillRect(0, 0, n, n);
    const r = random(904);
    for (let layer = 0; layer < 5; layer++) {
      const baseline = n * (0.43 + layer * 0.024),
        amplitude = n * (0.046 - layer * 0.005);
      c.fillStyle = ["#74768e", "#626d85", "#50677a", "#3e5b6c", "#2b4a59"][
        layer
      ];
      c.beginPath();
      c.moveTo(0, n);
      for (let x = 0; x <= n; x += 5) {
        const h =
          noise((x / n) * 9 + layer * 8, layer + 2) * amplitude +
          noise((x / n) * 32, layer + 9) * amplitude * 0.2;
        c.lineTo(x, baseline - h);
      }
      c.lineTo(n, n);
      c.closePath();
      c.fill();
      if (layer > 1)
        for (let i = 0; i < 120; i++) {
          const x = r() * n,
            y = baseline + noise((x / n) * 12 + layer, 3) * n * 0.005,
            h = n * (0.02 + r() * 0.065) * (layer / 4),
            w = h * 0.21;
          c.beginPath();
          c.moveTo(x, y - h);
          for (let j = 1; j < 9; j++) {
            const f = j / 9;
            c.lineTo(x - w * f, y - h + h * f);
            c.lineTo(x - w * f * 0.5, y - h + h * (f - 0.055));
          }
          c.lineTo(x, y);
          for (let j = 8; j > 0; j--) {
            const f = j / 9;
            c.lineTo(x + w * f, y - h + h * f);
            c.lineTo(x + w * f * 0.45, y - h + h * (f - 0.055));
          }
          c.closePath();
          c.fill();
        }
    }
    const mist = c.createLinearGradient(0, n * 0.62, 0, n);
    mist.addColorStop(0, "rgba(106,126,141,0)");
    mist.addColorStop(0.45, "rgba(119,140,148,.22)");
    mist.addColorStop(1, "rgba(36,62,65,.8)");
    c.fillStyle = mist;
    c.fillRect(0, n * 0.6, n, n * 0.4);
  });
}

function pine(p, parent, mats, x, y, z, height, seed) {
  const r = random(seed),
    g = group(parent, [x, y, z]);
  rod(p, g, mats.bark, [0, 0, 0], [0.025, height, 0], height * 0.045, 0.008, 7);
  const positions = [],
    colors = [],
    color = new THREE.Color();
  for (let layer = 0; layer < 9; layer++) {
    const f = layer / 9,
      cy = height * (0.22 + f * 0.73),
      radius = height * 0.29 * (1 - f) * (0.9 + r() * 0.18);
    for (let branch = 0; branch < 8; branch++) {
      const a = (branch / 8) * TAU + layer * 0.69 + r() * 0.16,
        reach = radius * (0.78 + r() * 0.25);
      const ax = Math.sin(a),
        az = Math.cos(a),
        bx = Math.cos(a),
        bz = -Math.sin(a);
      rod(
        p,
        g,
        mats.bark,
        [0, cy + 0.1, 0],
        [ax * reach * 0.87, cy - 0.09, az * reach * 0.87],
        0.018,
        0.007,
        4,
      );
      for (let row = 0; row < 4; row++) {
        const t0 = row / 4,
          t1 = (row + 1) / 4,
          spread = reach * (0.26 * (1 - t0) + 0.04);
        const base = [ax * reach * t0, cy + 0.17 * (1 - t0), az * reach * t0],
          tip = [
            ax * reach * (t1 + 0.08),
            cy - 0.08 - t1 * 0.13,
            az * reach * (t1 + 0.08),
          ];
        const left = [
            base[0] + bx * spread,
            base[1] - 0.1,
            base[2] + bz * spread,
          ],
          right = [base[0] - bx * spread, base[1] - 0.1, base[2] - bz * spread];
        positions.push(...base, ...left, ...tip, ...base, ...tip, ...right);
        color.setHex((branch + layer) % 3 === 0 ? 0x3d736d : 0x254f55);
        color.multiplyScalar(0.83 + r() * 0.25);
        for (let j = 0; j < 6; j++) colors.push(color.r, color.g, color.b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  mesh(p, g, geo, mats.needles);
  return g;
}

function lantern(p, parent, mats, pos, scale = 1) {
  const g = group(parent, pos);
  g.scale.setScalar(scale);
  rod(p, g, mats.wood, [0, 0, 0], [0, 1.35, 0], 0.055, 0.045, 7);
  rod(p, g, mats.gold, [-0.02, 1.26, 0], [0.31, 1.26, 0], 0.022, 0.022, 6);
  tube(
    p,
    g,
    mats.gold,
    [
      [0.3, 1.26, 0],
      [0.35, 1.24, 0],
      [0.35, 1.14, 0],
    ],
    0.016,
  );
  const cage = group(g, [0.35, 0.92, 0]);
  mesh(
    p,
    cage,
    new THREE.CylinderGeometry(0.13, 0.105, 0.035, 6),
    mats.gold,
    [0, -0.14, 0],
  );
  mesh(
    p,
    cage,
    new THREE.CylinderGeometry(0.02, 0.17, 0.13, 6),
    mats.gold,
    [0, 0.21, 0],
  );
  mesh(p, cage, new THREE.CylinderGeometry(0.085, 0.075, 0.25, 6), mats.lamp);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    rod(
      p,
      cage,
      mats.gold,
      [Math.sin(a) * 0.11, -0.14, Math.cos(a) * 0.11],
      [Math.sin(a) * 0.13, 0.15, Math.cos(a) * 0.13],
      0.012,
    );
  }
  const light = new THREE.PointLight(0xffb04e, 2.2, 3.3, 1.6);
  light.position.set(0.35, 0.93, 0);
  g.add(light);
  return light;
}

function camp(p, root, mats) {
  const g = group(root, [-6.0, 0, 3.0]);
  g.rotation.y = 0.06;
  const woodMap = p.tex(
    canvasTexture(256, (c, n) => {
      c.fillStyle = "#624231";
      c.fillRect(0, 0, n, n);
      const r = random(19);
      for (let i = 0; i < 230; i++) {
        const x = r() * n;
        c.strokeStyle =
          r() > 0.5 ? "rgba(33,20,16,.25)" : "rgba(173,124,75,.25)";
        c.lineWidth = 0.3 + r() * 2;
        c.beginPath();
        c.moveTo(x, 0);
        c.bezierCurveTo(x + 8, 70, x - 5, 170, x + 3, n);
        c.stroke();
      }
      for (let i = 0; i < 8; i++) {
        c.strokeStyle = "#342b28";
        c.lineWidth = 3;
        c.strokeRect(i * 32, 0, 32, n);
      }
    }),
  );
  const plank = p.mat(0xd4b197, { map: woodMap });
  box(p, g, mats.stone, [0, 0.16, 0], [2.0, 0.32, 2.1]);
  box(p, g, plank, [0, 1.0, 0], [1.8, 1.65, 1.9]);
  for (const x of [-0.95, 0.95])
    for (const z of [-1, 1])
      box(p, g, mats.wood, [x, 1.05, z], [0.13, 1.9, 0.13]);
  for (const y of [0.4, 1.54, 1.91]) {
    box(p, g, mats.wood, [0, y, 1.01], [2.05, 0.12, 0.14]);
    box(p, g, mats.wood, [1.01, y, 0], [0.14, 0.12, 2.05]);
  }
  for (const side of [-1, 1])
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 7; col++) {
        const t = (row + 0.5) / 5,
          x = side * t * 1.13,
          y = 2.72 - t * 0.72,
          z = -1.12 + (col + 0.5) * 0.33 + (row % 2) * 0.035;
        const tile = box(
          p,
          g,
          mats.roof[(row + col) % 3],
          [x, y, z],
          [0.31, 0.055, 0.36],
        );
        tile.rotation.z = -side * 0.57;
      }
  for (const z of [-1.24, 1.24])
    for (const side of [-1, 1])
      rod(
        p,
        g,
        mats.gold,
        [0, 2.78, z],
        [side * 1.18, 2.04, z],
        0.045,
        0.045,
        5,
      );
  rod(p, g, mats.gold, [0, 2.77, -1.26], [0, 2.77, 1.26], 0.06, 0.06, 6);
  box(p, g, mats.darkWood, [-0.32, 0.91, 1.025], [0.57, 1.25, 0.06]);
  for (let i = 0; i < 4; i++)
    box(p, g, plank, [-0.54 + i * 0.145, 0.91, 1.065], [0.12, 1.2, 0.035]);
  for (const x of [-0.74, 0.57]) {
    box(p, g, mats.gold, [x, 1.26, 1.08], [0.45, 0.53, 0.08]);
    box(p, g, mats.lamp, [x, 1.26, 1.13], [0.36, 0.43, 0.025]);
    box(p, g, mats.wood, [x, 1.26, 1.16], [0.035, 0.47, 0.04]);
    box(p, g, mats.wood, [x, 1.26, 1.16], [0.39, 0.035, 0.04]);
  }
  rod(p, g, mats.wood, [-0.9, 1.58, 1.1], [-0.35, 1.95, 1.1], 0.047);
  rod(p, g, mats.wood, [0.9, 1.58, 1.1], [0.35, 1.95, 1.1], 0.047);
  for (const [x, z, s] of [
    [-0.9, 1.6, 0.45],
    [0.75, 1.5, 0.38],
    [-1.15, 0.4, 0.36],
  ]) {
    box(p, g, plank, [x, s * 0.5, z], [s, s, s]);
    for (const a of [-1, 1])
      box(
        p,
        g,
        mats.gold,
        [x + a * s * 0.35, s * 0.5, z + s * 0.51],
        [0.025, s, 0.025],
      );
  }
}

function portal(p, root, mats, anchor) {
  const g = group(root, [anchor.x, 0, anchor.z]);
  g.rotation.y = Math.PI / 4;
  for (const side of [-1, 1]) {
    const outline = [
      [0.91, 0],
      [1.03, 0.58],
      [0.88, 1.09],
      [0.99, 1.73],
      [0.78, 2.49],
      [0.28, side < 0 ? 3.05 : 2.87],
      [0.43, 2.38],
      [0.54, 1.97],
      [0.43, 1.51],
      [0.57, 0.98],
      [0.48, 0.43],
      [0.55, 0],
    ];
    const shape = new THREE.Shape();
    outline.forEach(([x, y], i) =>
      i ? shape.lineTo(side * x, y) : shape.moveTo(side * x, y),
    );
    shape.closePath();
    mesh(
      p,
      g,
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.4,
        bevelEnabled: true,
        bevelThickness: 0.065,
        bevelSize: 0.045,
        bevelSegments: 1,
        steps: 1,
      }),
      mats.portalStone,
      [0, 0, -0.22],
    );
    for (let j = 0; j < 3; j++) {
      const flake = slab(
        p,
        g,
        mats.portalStone,
        [side * (0.76 + j * 0.025), 0.36 + j * 0.57, 0.17],
        [0.26, 0.67, 0.19],
        80 + j + side * 2,
        side * -0.1,
      );
      flake.rotation.z = side * -0.18;
    }
  }
  const fireTexture = p.tex(
    canvasTexture(512, (c, n) => {
      c.clearRect(0, 0, n, n);
      const grad = c.createRadialGradient(
        n * 0.5,
        n * 0.5,
        5,
        n * 0.5,
        n * 0.5,
        n * 0.49,
      );
      grad.addColorStop(0, "#fff4ac");
      grad.addColorStop(0.12, "#ffd059");
      grad.addColorStop(0.37, "#ff7a12");
      grad.addColorStop(0.7, "#be2114");
      grad.addColorStop(1, "rgba(92,5,13,0)");
      c.fillStyle = grad;
      c.fillRect(0, 0, n, n);
      for (let arm = 0; arm < 5; arm++) {
        c.beginPath();
        for (let j = 0; j < 150; j++) {
          const t = j / 150,
            a = (arm / 5) * TAU + t * TAU * 1.4,
            rad = t * n * 0.47,
            x = n * 0.5 + Math.cos(a) * rad,
            y = n * 0.5 + Math.sin(a) * rad;
          j ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.strokeStyle =
          arm % 2 ? "rgba(255,235,127,.88)" : "rgba(255,143,28,.9)";
        c.lineWidth = 4 + arm * 1.4;
        c.stroke();
      }
    }),
  );
  const core = mesh(
    p,
    g,
    new THREE.PlaneGeometry(1.5, 2.55),
    p.basic(0xffffff, {
      map: fireTexture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
    [0, 1.42, 0.1],
  );
  core.castShadow = false;
  const spiral = mesh(
    p,
    g,
    new THREE.PlaneGeometry(1.18, 1.18),
    p.basic(0xffaf4d, {
      map: fireTexture,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    [0, 1.52, 0.14],
  );
  spiral.castShadow = false;
  const light = new THREE.PointLight(0xff6d20, 5, 5, 1.8);
  light.position.set(0, 1.25, 0.7);
  g.add(light);
  return { g, core, spiral, light };
}

function crystal(p, parent, materials, pos, radius, height, seed) {
  const r = random(seed),
    sides = 5,
    positions = [],
    colors = [],
    uv = [],
    indices = [],
    color = new THREE.Color(),
    lean = (r() - 0.5) * 0.26;
  const rings = [
    [0, 1],
    [0.32, 0.94],
    [0.69, 0.62],
  ];
  for (let ring = 0; ring < 3; ring++)
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU + 0.25,
        [h, w] = rings[ring];
      positions.push(
        Math.sin(a) * radius * w + h * lean,
        height * h,
        Math.cos(a) * radius * w + h * 0.06,
      );
      uv.push(i / sides, h);
      color.setHex([0x63d9ed, 0x268cb7, 0x98eff5, 0x197ca7, 0x39bfd8][i]);
      colors.push(color.r, color.g, color.b);
    }
  positions.push(
    lean + (r() - 0.5) * radius * 0.6,
    height,
    0.07 + (r() - 0.5) * radius * 0.4,
  );
  colors.push(0.67, 0.95, 1);
  uv.push(0.5, 1);
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < sides; i++) {
      const a = ring * sides + i,
        b = ring * sides + ((i + 1) % sides);
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  for (let i = 0; i < sides; i++)
    indices.push(i + 10, ((i + 1) % sides) + 10, 15);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const o = mesh(p, parent, flat, materials.ice, pos);
  o.add(
    new THREE.LineSegments(
      p.geo(new THREE.EdgesGeometry(flat, 25)),
      materials.iceEdge,
    ),
  );
  return o;
}

function fracturedCliff(p, root, material, c, index, all) {
  const w = c.maxX - c.minX,
    d = c.maxZ - c.minZ,
    h = c.height,
    r = random(180 + index);
  // One connected parent outcrop. Large fracture plates share its silhouette.
  slab(
    p,
    root,
    material,
    [(c.minX + c.maxX) / 2, 0, (c.minZ + c.maxZ) / 2],
    [w, h * 0.97, d],
    410 + index,
    0.07,
  );
  function face(width, axis, fixed, start) {
    const seeds = [],
      cols = Math.max(2, Math.round(width / 1.05)),
      rows = h > 2 ? 3 : 2;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        seeds.push([
          ((i + 0.3 + r() * 0.4) / cols) * width,
          ((j + 0.25 + r() * 0.5) / rows) * h,
        ]);
    const outer = [
      [0.04, 0.02],
      [width - 0.04, 0.02],
      [width - 0.04, h * 0.84],
      [width * 0.77, h * 0.94],
      [width * 0.5, h * 0.985],
      [width * 0.21, h * 0.94],
      [0.04, h * 0.85],
    ];
    // A continuous backing keeps narrow cracks dark instead of showing sky through them.
    const backingPositions = outer.flatMap(([u, v]) =>
      axis === "x"
        ? [fixed - 0.025, v, start + u]
        : [start + u, v, fixed - 0.025],
    );
    const backingIndices = THREE.ShapeUtils.triangulateShape(
      outer.map((v) => new THREE.Vector2(...v)),
      [],
    ).flatMap((tri) => (axis === "x" ? [tri[2], tri[1], tri[0]] : tri));
    const backing = new THREE.BufferGeometry();
    backing.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(backingPositions, 3),
    );
    backing.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(outer.flat(), 2),
    );
    backing.setIndex(backingIndices);
    backing.computeVertexNormals();
    mesh(p, root, backing, material);
    seeds.forEach((s, si) => {
      let polygon = outer.map((v) => v.slice());
      for (let j = 0; j < seeds.length; j++)
        if (j !== si) {
          const t = seeds[j],
            nx = t[0] - s[0],
            ny = t[1] - s[1],
            limit = (t[0] * t[0] + t[1] * t[1] - s[0] * s[0] - s[1] * s[1]) / 2,
            next = [];
          for (let i = 0; i < polygon.length; i++) {
            const a = polygon[i],
              b = polygon[(i + 1) % polygon.length],
              da = a[0] * nx + a[1] * ny - limit,
              db = b[0] * nx + b[1] * ny - limit;
            if (da <= 0) next.push(a);
            if (da < 0 !== db < 0) {
              const f = da / (da - db);
              next.push([mix(a[0], b[0], f), mix(a[1], b[1], f)]);
            }
          }
          polygon = next;
          if (polygon.length < 3) break;
        }
      if (polygon.length < 3) return;
      const cx = polygon.reduce((v, a) => v + a[0], 0) / polygon.length,
        cy = polygon.reduce((v, a) => v + a[1], 0) / polygon.length;
      const wx = axis === "x" ? fixed : start + cx,
        wz = axis === "x" ? start + cx : fixed;
      if (
        all.some(
          (other) =>
            other !== c &&
            wx > other.minX - 0.02 &&
            wx < other.maxX + 0.02 &&
            wz > other.minZ - 0.02 &&
            wz < other.maxZ + 0.02 &&
            cy < other.height,
        )
      )
        return;
      const depth = 0.025 + r() * 0.1,
        tiltU = (r() - 0.5) * 0.24,
        tiltV = (r() - 0.5) * 0.2,
        vertices = [],
        uv = [],
        ix = [];
      for (let k = 0; k < 2; k++)
        polygon.forEach(([u, v]) => {
          u = mix(u, cx, 0.014);
          v = mix(v, cy, 0.012);
          const protrusion = k
            ? depth + (u - cx) * tiltU + (v - cy) * tiltV
            : -0.07;
          vertices.push(
            axis === "x" ? fixed + protrusion : start + u,
            v,
            axis === "x" ? start + u : fixed + protrusion,
          );
          uv.push(u, v);
        });
      const n = polygon.length;
      // Ear clipping preserves concave chips without creating random triangular normals.
      const shape = polygon.map(([u, v]) => new THREE.Vector2(u, v));
      const triangles = THREE.ShapeUtils.triangulateShape(shape, []);
      for (const tri of triangles) {
        if (axis === "x") ix.push(tri[2] + n, tri[1] + n, tri[0] + n);
        else ix.push(tri[0] + n, tri[1] + n, tri[2] + n);
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        ix.push(i, j, i + n, j, j + n, i + n);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(vertices, 3),
      );
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(ix);
      const flat = geo.toNonIndexed();
      flat.computeVertexNormals();
      mesh(p, root, flat, material);
    });
  }
  face(d, "x", c.maxX + 0.045, c.minZ);
  face(w, "z", c.maxZ + 0.015, c.minX);
  // Unequal, shallow crown slabs break the perimeter without turning into columns.
  for (let i = 0; i < 3; i++) {
    const sw = w * (0.28 + r() * 0.16),
      sd = d * (0.25 + r() * 0.18),
      x = c.minX + sw * 0.6 + r() * (w - sw * 1.2),
      z = c.minZ + sd * 0.6 + r() * (d - sd * 1.2);
    const o = slab(
      p,
      root,
      material,
      [x, h * 0.86, z],
      [sw, h * 0.1, sd],
      680 + index * 5 + i,
      0.035,
    );
    o.rotation.y = (r() - 0.5) * 0.22;
  }
}

export function createWorldView({ scene, layout }) {
  const p = palette(),
    root = group(scene),
    walls = new Map(),
    effects = [];
  root.name = "Illustrated mountain pass";
  const rockTexture = p.tex(rockMap()),
    stone = stoneMaterial(p, rockTexture, 0xc3c1e4);
  const iceVeins = p.tex(
    canvasTexture(256, (ctx, size) => {
      ctx.fillStyle = "#081722";
      ctx.fillRect(0, 0, size, size);
      const randomVein = random(330);
      for (let i = 0; i < 17; i++) {
        let x = randomVein() * size,
          y = size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let j = 0; j < 5; j++) {
          x += (randomVein() - 0.45) * 38;
          y -= 25 + randomVein() * 34;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = i % 3 === 0 ? "#c4faff" : "#477e91";
        ctx.lineWidth = i % 3 === 0 ? 1.35 : 0.7;
        ctx.stroke();
      }
    }),
  );
  const mats = {
    stone,
    portalStone: stoneMaterial(p, rockTexture, 0x69627e),
    bark: p.mat(0x705046),
    wood: p.mat(0x573a2b),
    darkWood: p.mat(0x2e2527),
    gold: p.mat(0xd1a45c, { metalness: 0.48, roughness: 0.48 }),
    lamp: p.basic(0xffd074),
    roof: [p.mat(0x435779), p.mat(0x485b7d), p.mat(0x3b4e70)],
    needles: p.mat(0xffffff, {
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.95,
    }),
    ice: p.mat(0xffffff, {
      vertexColors: true,
      roughness: 0.25,
      metalness: 0.18,
      emissive: 0x4ac9df,
      emissiveIntensity: 1.2,
      emissiveMap: iceVeins,
    }),
  };
  mats.iceEdge = new THREE.LineBasicMaterial({
    color: 0xa6f8ff,
    transparent: true,
    opacity: 0.68,
  });
  scene.background = new THREE.Color(0x536582);
  scene.fog = new THREE.Fog(0x536582, 26, 64);
  const back = mesh(
    p,
    root,
    new THREE.PlaneGeometry(32, 17),
    p.basic(0xffffff, {
      map: p.tex(paintDistance()),
      depthWrite: false,
      fog: false,
    }),
    [-14, -14.4, -14],
  );
  back.rotation.y = Math.PI / 4;
  back.castShadow = false;
  back.receiveShadow = false;
  back.renderOrder = -10;
  const groundTex = p.tex(groundMap(layout, 14)),
    groundMat = p.mat(0xffffff, {
      map: groundTex,
      roughness: 1,
      transparent: true,
    });
  groundMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 groundWorld;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngroundWorld=(modelMatrix*vec4(position,1.0)).xyz;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 groundWorld;",
      )
      .replace(
        "#include <alphatest_fragment>",
        "#include <alphatest_fragment>\nfloat ridge=groundWorld.x+groundWorld.z-.12*sin(groundWorld.x*1.4); diffuseColor.a*=smoothstep(-7.8,-6.9,ridge); if(diffuseColor.a<.002)discard;",
      );
  };
  const ground = mesh(p, root, new THREE.PlaneGeometry(28, 28), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  layout.cliffs.forEach((c, i) =>
    fracturedCliff(p, root, stone, c, i, layout.cliffs),
  );
  const r = random(701);
  for (const c of layout.cliffs)
    for (let i = 0; i < 11; i++) {
      const along = r(),
        side = i % 2,
        x = side ? c.maxX - 0.12 : c.minX + along * (c.maxX - c.minX),
        z = side ? c.minZ + along * (c.maxZ - c.minZ) : c.maxZ - 0.1,
        size = 0.23 + r() * 0.4;
      slab(
        p,
        root,
        stone,
        [x, 0.003, z],
        [size, 0.12 + r() * 0.32, size * 0.8],
        i + 90,
        0.01,
      );
    }
  const grassPos = [],
    grassCol = [],
    green = new THREE.Color(),
    nearPath = (x, z) =>
      layout.path.reduce(
        (d, a) => Math.min(d, Math.hypot(x - a.x, z - a.z)),
        100,
      );
  for (let i = 0; i < 2600; i++) {
    const x = (r() - 0.5) * 18,
      z = (r() - 0.5) * 17;
    if (
      x + z < -6.5 ||
      nearPath(x, z) < 1.05 ||
      layout.cliffs.some(
        (c) =>
          x > c.minX - 0.05 &&
          x < c.maxX + 0.05 &&
          z > c.minZ - 0.05 &&
          z < c.maxZ + 0.05,
      )
    )
      continue;
    if (noise(x * 0.8 + 10, z * 0.8 + 12) < 0.42) continue;
    const h = 0.065 + r() * 0.13;
    for (let j = 0; j < 3; j++) {
      const a = r() * TAU,
        dx = Math.cos(a) * 0.022,
        dz = Math.sin(a) * 0.022;
      grassPos.push(
        x - dx,
        0.012,
        z - dz,
        x + dx,
        0.012,
        z + dz,
        x + dx * 0.7,
        h,
        z + dz * 0.7,
      );
      green.setHex(j % 2 ? 0x7b874a : 0x4e7056);
      green.multiplyScalar(0.8 + r() * 0.4);
      for (let k = 0; k < 3; k++) grassCol.push(green.r, green.g, green.b);
    }
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute("position", new THREE.Float32BufferAttribute(grassPos, 3));
  gg.setAttribute("color", new THREE.Float32BufferAttribute(grassCol, 3));
  gg.computeVertexNormals();
  mesh(
    p,
    root,
    gg,
    p.mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }),
  );
  for (const [x, y, z, h, s] of [
    [-5.1, 3.2, -3.1, 3.0, 20],
    [-4.7, 3.3, -4.5, 3.7, 21],
    [5.7, 0, -3.8, 3.4, 22],
    [6.3, 0, -1.5, 3.0, 23],
    [3.8, 0, -6.7, 3.1, 24],
    [-1.5, 0, -5.0, 3.2, 25],
    [-6.7, 0, 0.7, 3.6, 27],
    [7.7, 0, 1.0, 3.4, 28],
  ])
    pine(p, root, mats, x, y, z, h, s);
  const flowers = p.mat(0x5a89df, {
    emissive: 0x244ca0,
    emissiveIntensity: 0.14,
  });
  for (let i = 0; i < 42; i++) {
    const x = i < 21 ? -4.9 + r() * 1.2 : 3.2 + r() * 1.6,
      z = i < 21 ? 1.4 + r() * 1.0 : 3.2 + r();
    if (
      layout.cliffs.some(
        (c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ,
      )
    )
      continue;
    rod(
      p,
      root,
      mats.bark,
      [x, 0, z],
      [x, 0.13 + r() * 0.08, z],
      0.007,
      0.005,
      4,
    );
    const f = mesh(p, root, new THREE.SphereGeometry(0.038, 5, 3), flowers, [
      x,
      0.16,
      z,
    ]);
    f.scale.y = 0.45;
  }
  camp(p, root, mats);
  const lamps = [
    lantern(p, root, mats, [-4.8, 0, 4.8], 1.12),
    lantern(p, root, mats, [4.7, 0, 4.9], 1.08),
    lantern(p, root, mats, [-5.1, 0, 1.8], 0.95),
  ];
  for (const [x, z, count] of [
    [-5.6, 5.8, 5],
    [4.1, 6.1, 5],
  ]) {
    for (let i = 0; i < count; i++) {
      const xx = x + i * 0.26;
      box(p, root, mats.wood, [xx, 0.44, z], [0.17, 0.88, 0.13]);
      mesh(p, root, new THREE.ConeGeometry(0.12, 0.2, 4), mats.gold, [
        xx,
        0.98,
        z,
      ]);
    }
    for (const y of [0.25, 0.68])
      box(
        p,
        root,
        mats.wood,
        [x + (count - 1) * 0.13, y, z + 0.04],
        [count * 0.26, 0.1, 0.1],
      );
  }
  const gate = portal(p, root, mats, layout.portal),
    hemi = new THREE.HemisphereLight(0x9daacb, 0x4b3f3e, 1.8);
  root.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd7aa, 2.5);
  sun.position.set(-5, 10, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -11;
  sun.shadow.camera.right = 11;
  sun.shadow.camera.top = 11;
  sun.shadow.camera.bottom = -11;
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.00008;
  root.add(sun);
  root.add(sun.target);
  const rim = new THREE.DirectionalLight(0xaac5eb, 1.45);
  rim.position.set(7, 8, 1);
  root.add(rim);
  let previewRoot = null,
    previewKey = "",
    previewResources = null,
    dawnStart = null;
  function makeWall(segment, preview = false, valid = true, resources = p) {
    const g = group(root, [segment.x, 0, segment.z]);
    g.rotation.y = segment.yaw;
    const count = Math.max(2, Math.ceil(segment.length / 0.29));
    const wp = preview
      ? {
          ice: resources.mat(valid ? 0x62e1f4 : 0xf8736a, {
            transparent: true,
            opacity: 0.38,
            depthWrite: false,
            roughness: 0.4,
            emissive: valid ? 0x1f94c1 : 0xb52f28,
            emissiveIntensity: 0.4,
          }),
          iceEdge: mats.iceEdge,
        }
      : mats;
    for (let i = 0; i < count; i++) {
      const f = (i + 0.5) / count,
        z = (f - 0.5) * segment.length,
        h =
          segment.height *
          (0.58 + 0.42 * noise(i * 4.7 + segment.x * 8, segment.z * 3 + 4));
      crystal(
        resources,
        g,
        wp,
        [((i % 2 ? -0.08 : 0.08) * segment.width) / 0.6, 0.015, z],
        segment.width * 0.45,
        h,
        i * 9 + 14,
      );
      crystal(
        resources,
        g,
        wp,
        [-segment.width * 0.24, 0.005, z + 0.09],
        segment.width * 0.25,
        h * (0.37 + (i % 3) * 0.09),
        i * 3 + 91,
      );
    }
    return g;
  }
  function setWallPreview(preview) {
    const key = preview ? JSON.stringify(preview) : "";
    if (key === previewKey) return;
    previewKey = key;
    previewRoot?.removeFromParent();
    previewResources?.dispose();
    previewRoot = null;
    previewResources = null;
    if (!preview?.segments) return;
    previewResources = palette();
    previewRoot = group(root);
    for (const s of preview.segments)
      previewRoot.add(makeWall(s, true, preview.valid, previewResources));
  }
  function update(snapshot, dt) {
    const seen = new Set();
    for (const s of snapshot.walls) {
      seen.add(s.id);
      let g = walls.get(s.id);
      if (!g) {
        g = makeWall(s);
        walls.set(s.id, g);
      }
      g.scale.y = Math.max(0.001, 1 - (s.melt || 0));
    }
    for (const [id, g] of walls)
      if (!seen.has(id)) {
        g.removeFromParent();
        walls.delete(id);
      }
    const dawn = snapshot.phase === "dawn",
      night = snapshot.phase === "night";
    if (dawn && dawnStart === null) dawnStart = snapshot.time;
    if (!dawn) dawnStart = null;
    const a = dawn ? clamp((snapshot.time - dawnStart) / 4) : 0;
    hemi.color.set(
      night
        ? 0x94a9da
        : dawn
          ? new THREE.Color(0x94a9da).lerp(new THREE.Color(0xffdfb0), a)
          : 0xb5b9d3,
    );
    hemi.intensity = night ? 1.55 : dawn ? mix(1.55, 1.95, a) : 1.8;
    sun.color.set(
      night
        ? 0xa7b5ff
        : dawn
          ? new THREE.Color(0xa7b5ff).lerp(new THREE.Color(0xffcd85), a)
          : 0xffd7b1,
    );
    sun.intensity = night ? 1.65 : dawn ? mix(1.65, 3.1, a) : 2.3;
    rim.intensity = night ? 1.45 : 1.25;
    back.material.color.set(
      night
        ? 0x6975b8
        : dawn
          ? new THREE.Color(0x6975b8).lerp(new THREE.Color(0xffdbb5), a)
          : 0xffffff,
    );
    gate.core.visible = gate.spiral.visible = snapshot.portal.active;
    gate.light.intensity = snapshot.portal.active
      ? 4.5 + Math.sin(snapshot.time * 4) * 0.45
      : 0;
    gate.spiral.rotation.z = -snapshot.time * 0.65;
    gate.core.material.opacity = 0.78 + Math.sin(snapshot.time * 2.7) * 0.08;
    lamps.forEach((l) => (l.intensity = night ? 2.4 : mix(1.5, 0.8, a)));
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.age += dt;
      const f = e.age / e.life;
      e.o.scale.setScalar(1 + f * 2);
      e.o.material.opacity = (1 - f) * 0.6;
      if (f >= 1) {
        e.o.removeFromParent();
        effects.splice(i, 1);
      }
    }
  }
  function handleEvents(events) {
    for (const e of events) {
      if (
        !["wallBuilt", "wallHit", "wallBroken", "dawn", "sunfall"].includes(
          e.type,
        )
      )
        continue;
      const o = mesh(
        p,
        root,
        new THREE.RingGeometry(0.08, 0.13, 24),
        p.basic(e.type === "dawn" ? 0xffd68b : 0x75ecff, {
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
        [e.x ?? layout.portal.x, 0.05, e.z ?? layout.portal.z],
      );
      o.rotation.x = -Math.PI / 2;
      o.castShadow = false;
      effects.push({ o, age: 0, life: 0.5 });
    }
  }
  return {
    update,
    handleEvents,
    setWallPreview,
    dispose() {
      root.removeFromParent();
      previewResources?.dispose();
      p.dispose();
      mats.iceEdge.dispose();
      walls.clear();
      effects.length = 0;
    },
  };
}
