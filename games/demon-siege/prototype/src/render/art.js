import * as THREE from "three";

// All artwork is generated here. No reference image is sampled at runtime.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export function random(seed = 1) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, y) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, y) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    a = x - ix,
    b = y - iy;
  const u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b);
  return mix(
    mix(hash(ix, iy), hash(ix + 1, iy), u),
    mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), u),
    v,
  );
}
export function canvasTexture(size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  paint(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
export function palette() {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  return {
    geo(g) {
      geometries.add(g);
      return g;
    },
    mat(color, options = {}) {
      const m = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.83,
        metalness: 0,
        ...options,
      });
      materials.add(m);
      return m;
    },
    basic(color, options = {}) {
      const m = new THREE.MeshBasicMaterial({ color, ...options });
      materials.add(m);
      return m;
    },
    tex(t) {
      textures.add(t);
      return t;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
export function mesh(
  p,
  parent,
  geometry,
  material,
  position = [0, 0, 0],
  scale = null,
) {
  const o = new THREE.Mesh(p.geo(geometry), material);
  o.position.set(...position);
  if (scale) o.scale.set(...scale);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
export function group(parent, position = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...position);
  parent.add(g);
  return g;
}
export function box(p, parent, material, pos, size) {
  return mesh(p, parent, new THREE.BoxGeometry(...size), material, pos);
}
export function ellipsoid(p, parent, material, pos, size, segments = 12) {
  return mesh(
    p,
    parent,
    new THREE.SphereGeometry(1, segments, Math.max(6, segments / 2)),
    material,
    pos,
    size,
  );
}
export function rod(p, parent, material, a, b, ra, rb = ra, sides = 8) {
  const av = new THREE.Vector3(...a),
    bv = new THREE.Vector3(...b),
    direction = bv.clone().sub(av);
  const o = mesh(
    p,
    parent,
    new THREE.CylinderGeometry(rb, ra, direction.length(), sides),
    material,
    av.add(bv).multiplyScalar(0.5).toArray(),
  );
  o.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize(),
  );
  return o;
}
export function tube(p, parent, material, points, radius = 0.014, sides = 5) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((a) => new THREE.Vector3(...a)),
  );
  return mesh(
    p,
    parent,
    new THREE.TubeGeometry(
      curve,
      Math.max(8, points.length * 3),
      radius,
      sides,
      false,
    ),
    material,
  );
}
export function loftY(p, parent, material, rings, sides = 12) {
  const positions = [],
    uvs = [],
    indices = [];
  rings.forEach((r, j) => {
    for (let i = 0; i <= sides; i++) {
      const a = (TAU * i) / sides;
      positions.push(
        (r.x || 0) + Math.sin(a) * r.rx,
        r.y,
        (r.z || 0) +
          Math.cos(a) *
            (Math.cos(a) >= 0 ? (r.front ?? r.rz) : (r.back ?? r.rz)),
      );
      uvs.push(i / sides, j / (rings.length - 1));
      if (j && i < sides) {
        const n = j * (sides + 1) + i,
          prev = n - sides - 1;
        indices.push(prev, prev + 1, n, n, prev + 1, n + 1);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(p, parent, geometry, material);
}
export function loftZ(p, parent, material, rings, sides = 12) {
  const rotated = rings.map((r) => ({
    y: r.z,
    rx: r.rx,
    rz: r.ry,
    z: -r.y,
    x: r.x || 0,
  }));
  const o = loftY(p, parent, material, rotated, sides);
  o.rotation.x = Math.PI / 2;
  return o;
}
export function ribbon(p, parent, material, points, width = 0.012) {
  const verts = [],
    uv = [],
    ix = [];
  points.forEach((pt, i) => {
    verts.push(pt[0] - width, pt[1], pt[2], pt[0] + width, pt[1], pt[2]);
    uv.push(0, i / (points.length - 1), 1, i / (points.length - 1));
    if (i) {
      const n = i * 2;
      ix.push(n - 2, n, n - 1, n, n + 1, n - 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return mesh(p, parent, g, material);
}

export function rockMap() {
  return canvasTexture(512, (c, n) => {
    const im = c.createImageData(n, n);
    const sites = [];
    const stoneRandom = random(391);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        sites.push([
          ((i + 0.18 + stoneRandom() * 0.64) * n) / 4,
          ((j + 0.18 + stoneRandom() * 0.64) * n) / 4,
          (stoneRandom() - 0.5) * 22,
        ]);
      }
    }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const broad = noise(x / 74, y / 110),
          grain = noise(x / 3.1, y / 2.4),
          strata = noise((x + y * 0.4) / 35, y / 22);
        let nearest = 1e9,
          second = 1e9,
          tone = 0;
        for (const site of sites) {
          const dx = Math.min(Math.abs(x - site[0]), n - Math.abs(x - site[0]));
          const dy = Math.min(Math.abs(y - site[1]), n - Math.abs(y - site[1]));
          const distance = Math.hypot(dx, dy * 0.78);
          if (distance < nearest) {
            second = nearest;
            nearest = distance;
            tone = site[2];
          } else second = Math.min(second, distance);
        }
        const seam = second - nearest;
        const fracture = seam < 2.3 ? -45 : seam < 4.4 ? 15 : 0;
        const v =
          (broad - 0.5) * 24 +
          (grain - 0.5) * 17 +
          (strata - 0.5) * 10 +
          tone +
          fracture;
        const k = (y * n + x) * 4;
        im.data[k] = 112 + v;
        im.data[k + 1] = 119 + v;
        im.data[k + 2] = 147 + v;
        im.data[k + 3] = 255;
      }
    c.putImageData(im, 0, 0);
    const r = random(509);
    for (let i = 0; i < 46; i++) {
      let x = r() * n,
        y = r() * n;
      const path = [[x, y]],
        length = 20 + r() * 105;
      for (let j = 0; j < 4; j++) {
        x += (r() - 0.78) * length * 0.45;
        y += length * 0.25;
        path.push([x, y]);
      }
      c.lineWidth = i < 12 ? 1.6 : 0.7;
      c.strokeStyle = i < 12 ? "rgba(25,31,51,.55)" : "rgba(30,40,58,.24)";
      c.beginPath();
      path.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.stroke();
      c.lineWidth = 0.7;
      c.strokeStyle = "rgba(199,200,216,.24)";
      c.beginPath();
      path.forEach(([px, py], j) =>
        j ? c.lineTo(px + 1.6, py) : c.moveTo(px + 1.6, py),
      );
      c.stroke();
    }
    for (let i = 0; i < 1000; i++) {
      c.fillStyle = r() > 0.5 ? "rgba(207,200,204,.12)" : "rgba(35,39,56,.13)";
      c.fillRect(r() * n, r() * n, 0.7 + r() * 2.5, 0.6 + r());
    }
  });
}

export function stoneMaterial(p, texture, color = 0xffffff) {
  const mat = p.mat(color, { map: texture, roughness: 0.96 });
  // World projection keeps mineral scale continuous across differently sized shelves.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 artWorld; varying vec3 artNormal;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nartWorld=(modelMatrix*vec4(position,1.0)).xyz; artNormal=normalize(mat3(modelMatrix)*normal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 artWorld; varying vec3 artNormal;\nfloat artHash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}\nfloat artNoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.0-2.0*f);return mix(mix(artHash(i),artHash(i+vec2(1,0)),f.x),mix(artHash(i+vec2(0,1)),artHash(i+vec2(1,1)),f.x),f.y);}\n",
      )
      .replace(
        "#include <map_fragment>",
        `
      vec3 w=pow(abs(normalize(artNormal)),vec3(6.0)); w/=max(w.x+w.y+w.z,.0001);
      vec3 mineral=texture2D(map,artWorld.zy*.38).rgb*w.x+texture2D(map,artWorld.xz*.38).rgb*w.y+texture2D(map,artWorld.xy*.38).rgb*w.z;
      float fleck=artNoise(artWorld.xz*2.1)+artNoise(artWorld.xz*9.3)*.24;
      float moss=smoothstep(.32,.9,artNormal.y)*smoothstep(.52,.74,fleck)*.72;
      diffuseColor.rgb*=mix(mineral,vec3(.24,.31,.10),moss);
    `,
      );
  };
  mat.customProgramCacheKey = () => "demon-siege-authored-slate-v1";
  return mat;
}

// A bevelled, fractured polygonal solid. Broad faces stay broad; triangulation is invisible.
export function slab(
  p,
  parent,
  material,
  position,
  size,
  seed = 1,
  lean = 0.1,
) {
  const r = random(seed),
    [sx, sy, sz] = size;
  const outline = [
    [-0.5, -0.3],
    [-0.34, -0.5],
    [0.32, -0.5],
    [0.5, -0.31],
    [0.5, 0.32],
    [0.31, 0.5],
    [-0.33, 0.5],
    [-0.5, 0.31],
  ];
  const rings = [0, 0.09, 0.88, 1],
    verts = [],
    uv = [],
    ix = [];
  const offsets = outline.map(() => (r() - 0.5) * 0.09);
  for (let k = 0; k < rings.length; k++) {
    const h = rings[k],
      bevel = k === 0 ? 0.88 : k === 3 ? 0.82 : 1;
    outline.forEach(([x, z], i) => {
      verts.push(
        (x + offsets[i]) * sx * bevel + h * lean,
        sy * h + (k === 3 ? offsets[i] * sy * 0.6 : 0),
        z * sz * bevel - h * lean * 0.4,
      );
      uv.push(x + 0.5, h);
    });
  }
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 8; i++) {
      const a = k * 8 + i,
        b = k * 8 + ((i + 1) % 8),
        c = a + 8,
        d = b + 8;
      ix.push(a, c, b, b, c, d);
    }
  for (let i = 1; i < 7; i++) ix.push(24, 24 + i + 1, 24 + i, 0, i, i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return mesh(p, parent, flat, material, position);
}

export function groundMap(layout, extent = 14) {
  const path = [{ x: -5, z: 5.5 }, ...layout.path, { x: 1.4, z: -6.5 }];
  const distance = (x, z) => {
    let d = 100;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        dx = b.x - a.x,
        dz = b.z - a.z,
        t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
      d = Math.min(d, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return d;
  };
  return canvasTexture(1536, (c, n) => {
    const im = c.createImageData(n, n),
      r = random(311);
    const toPixel = (v) => ((v + extent) / (extent * 2)) * n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const wx = (x / n) * extent * 2 - extent,
          wz = (y / n) * extent * 2 - extent;
        const broad = noise(wx * 0.57 + 40, wz * 0.57 + 30),
          fleck = noise(wx * 13 + 80, wz * 13 + 80),
          fine = hash(x, y);
        const edge =
          noise(wx * 2.5 + 12, wz * 2.5 + 25) * 0.45 +
          noise(wx * 0.8, wz * 0.8) * 0.4;
        const dirt = 1 - clamp((distance(wx, wz) - 0.57 - edge) / 0.65);
        const worn = dirt * dirt * (3 - 2 * dirt);
        const grass = [52 + broad * 35, 65 + broad * 36, 49 + broad * 25],
          soil = [111 + broad * 29, 91 + broad * 25, 88 + broad * 29];
        const v = (fleck - 0.5) * 15 + (fine - 0.5) * 11;
        const k = (y * n + x) * 4;
        for (let q = 0; q < 3; q++)
          im.data[k + q] = mix(grass[q], soil[q], worn) + v;
        im.data[k + 3] = 255;
      }
    c.putImageData(im, 0, 0);
    for (let i = 0; i < 17000; i++) {
      const wx = (r() - 0.5) * extent * 2,
        wz = (r() - 0.5) * extent * 2,
        d = distance(wx, wz),
        x = toPixel(wx),
        y = toPixel(wz);
      if (d > 1.05) {
        const green = r() > 0.55;
        c.strokeStyle = green ? "rgba(125,139,72,.32)" : "rgba(29,53,42,.33)";
        c.lineWidth = 0.7 + r() * 0.8;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (r() - 0.5) * 5, y - 1 - r() * 4);
        c.stroke();
      } else {
        const w = 0.6 + r() * 3.2,
          h = 0.4 + r() * 1.8;
        c.fillStyle =
          r() > 0.5 ? "rgba(191,169,149,.30)" : "rgba(48,43,48,.27)";
        c.beginPath();
        c.ellipse(x, y, w, h, r(), 0, TAU);
        c.fill();
      }
    }
    for (let i = 0; i < 700; i++) {
      const wx = (r() - 0.5) * 20,
        wz = (r() - 0.5) * 20;
      if (distance(wx, wz) > 1.7) continue;
      const x = toPixel(wx),
        y = toPixel(wz),
        w = 1.4 + r() * 4.2,
        h = 0.6 + r() * 2.5;
      c.fillStyle = "rgba(33,37,44,.34)";
      c.beginPath();
      c.moveTo(x - w, y);
      c.lineTo(x, y - h);
      c.lineTo(x + w, y - h * 0.2);
      c.lineTo(x + w * 0.6, y + h);
      c.lineTo(x - w * 0.6, y + h);
      c.closePath();
      c.fill();
      c.strokeStyle = "rgba(184,171,160,.46)";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(x - w, y);
      c.lineTo(x, y - h);
      c.lineTo(x + w, y - h * 0.2);
      c.stroke();
    }
  });
}

export function clothMap(base = "#78223d") {
  return canvasTexture(256, (c, n) => {
    c.fillStyle = base;
    c.fillRect(0, 0, n, n);
    const r = random(43);
    for (let i = 0; i < 18; i++) {
      const x = (i * n) / 18;
      const gradient = c.createLinearGradient(x, 0, x + 20, 0);
      gradient.addColorStop(0, "rgba(0,0,0,.15)");
      gradient.addColorStop(0.46, "rgba(255,180,180,.09)");
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = gradient;
      c.fillRect(x, 0, 22, n);
    }
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = r() > 0.5 ? "rgba(255,211,175,.045)" : "rgba(0,0,0,.05)";
      c.fillRect(r() * n, r() * n, 0.7, 2 + r() * 5);
    }
  });
}
