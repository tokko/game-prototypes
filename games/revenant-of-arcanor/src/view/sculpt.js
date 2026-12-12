import * as T from 'three';

export const V = (x, y, z) => new T.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export function joint(parent, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

// Combine the facets of a rigid part at construction time. Each articulated
// joint, including its ornaments, then needs just a single lit draw.
export function sculpt(parent, material) {
  const vertices = [], colors = [], indices = [];
  const c = new T.Color(), q = new T.Quaternion(), up = V(0, 1, 0);
  const smooth = material.flatShading === false;
  function point(p, tint) {
    vertices.push(...p);
    c.set(tint);
    colors.push(c.r, c.g, c.b);
    return vertices.length / 3 - 1;
  }
  function face(p, tint) {
    const start = vertices.length / 3;
    for (const v of p) point(v, tint);
    for (let i = 2; i < p.length; i++) indices.push(start, start + i - 1, start + i);
  }
  // Neighbouring cloth and hair samples share normals within a panel. A new
  // panel starts a crease, so a lapel or a turned hem keeps its sharp edge.
  function surface(cols, rows, sample, tint, wrap = false) {
    const start = vertices.length / 3, stride = wrap ? cols : cols + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < stride; i++) {
      const u = i / cols, v = j / rows;
      point(sample(u, v), typeof tint === 'function' ? tint(u, v) : tint);
      if (!j || i === cols) continue;
      const a = start + (j - 1) * stride + i, b = a + 1 - (i + 1 === stride ? stride : 0);
      indices.push(a, b, a + stride, b, b + stride, a + stride);
    }
  }
  function bands(rows, tint, sides = 10, transform = null, offset = 0) {
    // Each ring is [height, x-radius, z-radius, x-offset, z-offset, optional color].
    const start = vertices.length / 3;
    rows.forEach(([y, rx, rz = rx, x = 0, z = 0, col = tint], row) => {
      for (let i = 0; i < sides; i++) {
        const a = i / sides * TAU + offset;
        const p = V(x + Math.sin(a) * rx, y, z + Math.cos(a) * rz);
        if (transform) transform(p);
        point(p, col);
      }
      if (!row) return;
      for (let i = 0; i < sides; i++) {
        const a = start + (row - 1) * sides + i, b = start + (row - 1) * sides + (i + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    });
    let first = start, last = start + (rows.length - 1) * sides;
    if (smooth) {
      // Isolate both cap fans from the profile. Otherwise the vertex at the
      // fan origin pulls the lighting of the whole seam toward the cap.
      first = vertices.length / 3;
      for (const index of [start, last]) {
        vertices.push(...vertices.slice(index * 3, (index + sides) * 3));
        colors.push(...colors.slice(index * 3, (index + sides) * 3));
      }
      last = first + sides;
    }
    for (let i = 2; i < sides; i++) indices.push(first, first + i, first + i - 1, last, last + i - 1, last + i);
  }
  function box(x, y, z, w, h, d, tint, yaw = 0) {
    const a = Math.sin(yaw), b = Math.cos(yaw);
    bands([[-h/2, w * Math.SQRT1_2, d * Math.SQRT1_2], [h/2, w * Math.SQRT1_2, d * Math.SQRT1_2]], tint, 4,
      p => p.set(x + b*p.x + a*p.z, y + p.y, z + b*p.z - a*p.x), Math.PI/4);
  }
  function rod(a, b, radius, tint, end = radius, sides = 7) {
    const start = V(...a), dir = V(...b).sub(start), length = dir.length();
    if (length < .0001) return;
    q.setFromUnitVectors(up, dir.normalize());
    bands([[0, radius], [length, end]], tint, sides, p => p.applyQuaternion(q).add(start));
  }
  function oval(x, y, z, w, h, d, tint, sides = 8) {
    const rings = [];
    for (let i = 0; i <= 5; i++) {
      const a = i / 5 * Math.PI, r = Math.sin(a);
      rings.push([y - Math.cos(a)*h, w*r, d*r, x, z]);
    }
    bands(rings, tint, sides);
  }
  function build(shadow = true) {
    if (!indices.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    if (smooth) geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = shadow;
    parent.add(mesh);
    return mesh;
  }
  return {face, surface, bands, box, rod, oval, build};
}

export function paint(width, height, render) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  render(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function haloTexture() {
  return paint(96, 96, ctx => {
    const g = ctx.createRadialGradient(48, 48, 1, 48, 48, 48);
    for (const [at, color] of [[0, '#fff'], [.16, '#ffffffae'], [.52, '#ffffff38'], [1, '#ffffff00']]) g.addColorStop(at, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  });
}

export function release(group, keep = new Set()) {
  group.traverse(object => {
    if (object.geometry && !object.isSprite && !keep.has(object.geometry)) object.geometry.dispose();
    if (object.material && !keep.has(object.material)) {
      if (object.material.map && !keep.has(object.material.map)) object.material.map.dispose();
      object.material.dispose();
    }
  });
  group.clear();
}
