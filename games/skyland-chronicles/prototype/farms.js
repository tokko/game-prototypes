import * as THREE from 'three';

export function buildFarms(b) {
  const C = { dark: 0x17142f, violet: 0x352259, facet: 0x503176, edge: 0x75439a,
    road: 0x54406d, gold: 0xc58436, wood: 0x603c43, cream: 0xffd49d, teal: 0x168f9c };
  const rand = n => { const r = Math.sin(n * 127.1 + 311.7) * 43758.5453; return r - Math.floor(r); };
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide });
  const lichenMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  function triangles(points, colors, material = stoneMat) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    b.group.add(mesh);
    return mesh;
  }
  function triangle(out, colors, a, c, d, color) {
    out.push(...a, ...c, ...d);
    const rgb = new THREE.Color(color);
    for (let i = 0; i < 3; i++) colors.push(rgb.r, rgb.g, rgb.b);
  }
  function slab(x1, z1, x2, z2, width, y1, y2, color = C.road) {
    y1 += .035; y2 += .035;
    const dx = x2 - x1, dz = z2 - z1, length = Math.hypot(dx, dz);
    const px = -dz / length * width / 2, pz = dx / length * width / 2;
    const a = [x1 + px, y1, z1 + pz], c = [x1 - px, y1, z1 - pz];
    const d = [x2 - px, y2, z2 - pz], e = [x2 + px, y2, z2 + pz];
    const p = [], col = [];
    triangle(p, col, a, c, d, color); triangle(p, col, a, d, e, color);
    for (const [u, v] of [[a, c], [c, d], [d, e], [e, a]]) {
      triangle(p, col, u, v, [v[0], -0.15, v[2]], C.violet);
      triangle(p, col, u, [v[0], -0.15, v[2]], [u[0], -0.15, u[2]], C.violet);
    }
    triangles(p, col); b.ramp(x1, z1, x2, z2, width, y1, y2);
  }
  // Open-ended, irregular vaulted tubes. Low side facets leave real chamber mouths.
  function vault(rings, radius, height, seed, openings = []) {
    const p = [], col = [], segments = 10;
    const palette = [0x211b3c, 0x292047, 0x342351, 0x422764, 0x39235d, 0x251d44, 0x4b2c70];
    const vertices = rings.map(([x, z], i) => Array.from({ length: segments + 1 }, (_, j) => {
      const angle = j / segments * Math.PI;
      const wobble = j === 0 || j === segments ? 1 : .9 + rand(seed + i * 31 + j) * .17;
      return [x + Math.cos(angle) * radius * wobble, Math.sin(angle) * height * wobble, z + (j === 0 || j === segments ? 0 : (rand(seed + i * 19 + j * 7) - .5) * 2.5)];
    }));
    for (let i = 0; i < rings.length - 1; i++) {
      const z = (rings[i][1] + rings[i + 1][1]) / 2;
      for (let j = 0; j < segments; j++) {
        const side = j < 2 ? 1 : j > 7 ? -1 : 0;
        if (side && openings.some(o => o.side === side && z <= o.max && z >= o.min)) continue;
        const a = vertices[i][j], c = vertices[i + 1][j], d = vertices[i + 1][j + 1], e = vertices[i][j + 1];
        triangle(p, col, a, c, d, palette[Math.floor(rand(seed + i * 27 + j * 3) * palette.length)]);
        triangle(p, col, a, d, e, palette[Math.floor(rand(seed + i * 41 + j * 11) * palette.length)]);
      }
    }
    triangles(p, col);
  }
  function crystal(x, y, z, width, height, depth, seed) {
    b.rock(x, y, z, width, height, depth, [C.violet, C.facet, 0x302248, 0x452661][seed % 4], seed);
  }
  function arch(x, z, radius, height, seed, thickness = 1.5) {
    const crossing=seed>=53&&seed<=60;
    const arch=b.prop(crossing?'CrossingArch':'CultivationArch',x,0,z);
    if(arch){
      arch.scale.set(radius,height,crossing?1.06:1);
      return arch;
    }
    const p = [], col = [], count = 9;
    for (let j = 0; j < count; j++) {
      const a = j / count * Math.PI, c = (j + 1) / count * Math.PI;
      const inner = q => [x + Math.cos(q) * radius, Math.sin(q) * height, z + .8];
      const outer = q => [x + Math.cos(q) * (radius + thickness), Math.sin(q) * (height + thickness) - .1, z + .8];
      const u = inner(a), v = inner(c), w = outer(c), t = outer(a);
      const back = q => [q[0], q[1], z - .9];
      triangle(p, col, u, v, w, [0x49367a, 0x59438c, 0x3c356c][(j + seed) % 3]);
      triangle(p, col, u, w, t, [0x6a438e, 0x3e2f65, 0x574087][(j + seed) % 3]);
      triangle(p, col, u, back(u), back(v), 0x29284e); triangle(p, col, u, back(v), v, 0x393363);
      triangle(p, col, back(u), back(t), back(w), 0x33244f); triangle(p, col, back(u), back(w), back(v), 0x402b62);
    }
    return triangles(p, col);
  }
  // Thick bracket fungi grow out from a continuous rock root. Every cap has a
  // dark domed crown, a scalloped lip and a curved luminous lower surface.
  function lichen(x, y, z, size, seed, tilt = 0, palette = [0x14798a, 0x239ca7, 0x43c9bf]) {
    if(seed===2401||seed===2409||seed===1019||seed===1026){
      const model=b.prop('Fungus',x,y-.2*size,z,x<0?-.32:.32,size*.72);
      if(model){model.rotation.z=tilt;return;}
    }
    const patch = new THREE.Group(); b.group.add(patch);
    patch.position.set(x, y, z); patch.rotation.y = x < 0 ? -.32 : .32; patch.rotation.z = tilt;
    crystal(x, y + size * .25, z - size * .70, size * 1.65, size * 1.15, size * .65, seed);
    for (let leaf = 0; leaf < 5; leaf++) {
      const p = [], col = [], count = 12;
      const r = size * (.40 + rand(seed + leaf * 9) * .13);
      const ox = (leaf - 2) * size * .31, oy = ((leaf % 3) * .29 + leaf * .035) * size;
      const oz = -.12 * size - (leaf % 3) * size * .10;
      const root = [ox, oy + r * .13, oz - r * .38];
      const underRoot = [ox, oy - r * .03, oz - r * .35];
      const attachment = b.beam([ox, oy + r * .07, -size * .80], [ox, oy + r * .07, oz - r * .22], size * .075, 0x206476, 5);
      b.group.remove(attachment); patch.add(attachment);
      const rim = (j, scale, height) => {
        const a = j / count * Math.PI;
        const wave = 1 + .07 * Math.sin(a * 5 + leaf * .7);
        return [ox + Math.cos(a) * r * wave * scale, oy + r * height + Math.sin(a) * r * .04, oz + Math.sin(a) * r * .95 * scale];
      };
      for (let j = 0; j < count; j++) {
        const a = rim(j, 1, 0), c = rim(j + 1, 1, 0);
        const ai = rim(j, .63, .30), ci = rim(j + 1, .63, .30);
        const au = rim(j, .94, -.17), cu = rim(j + 1, .94, -.17);
        const ab = rim(j, .48, -.10), cb = rim(j + 1, .48, -.10);
        triangle(p, col, root, ai, ci, palette[0]);
        triangle(p, col, ai, a, c, j % 3 ? palette[0] : palette[1]); triangle(p, col, ai, c, ci, palette[0]);
        triangle(p, col, a, au, cu, palette[2]); triangle(p, col, a, cu, c, palette[2]);
        triangle(p, col, au, ab, cb, palette[2]); triangle(p, col, au, cb, cu, palette[2]);
        triangle(p, col, underRoot, cb, ab, palette[1]);
      }
      for (const j of [0, count]) {
        const upper = rim(j, .63, .30), edge = rim(j, 1, 0), lower = rim(j, .94, -.17);
        triangle(p, col, root, upper, edge, palette[0]);
        triangle(p, col, root, edge, lower, palette[0]);
        triangle(p, col, root, lower, underRoot, palette[0]);
      }
      const mesh = triangles(p, col, lichenMat); b.group.remove(mesh); patch.add(mesh);
    }
  }
  function mushroom(x, y, z, size, seed) {
    const species = seed % 4, stem = [.22, .18, .30, .27][species], cap = [.26, .18, .20, .25][species], radius = [.50, .56, .34, .48][species];
    b.cyl(x, y + size * stem * .5, z, size * .085, size * .12, size * stem, 6, 0xcbb293);
    const p = [], col = [], palette = [[0xd2b893, 0xf6d8a6, 0xe7c698], [0xbc7c7a, 0xe6aaa0, 0xd5958f], [0xb8823e, 0xe2b76e, 0xd59d4e], [0xb84d43, 0xe57858, 0xcc604c]][species];
    const top = [x + size * .025, y + size * (stem + cap), z];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, d = (i + 1) / 9 * Math.PI * 2;
      const u = [x + Math.cos(a) * size * radius, y + size * stem, z + Math.sin(a) * size * radius];
      const v = [x + Math.cos(d) * size * radius, y + size * stem, z + Math.sin(d) * size * radius];
      const shoulderA = [x + Math.cos(a) * size * radius * .63, y + size * (stem + cap * .78), z + Math.sin(a) * size * radius * .63];
      const shoulderB = [x + Math.cos(d) * size * radius * .63, y + size * (stem + cap * .78), z + Math.sin(d) * size * radius * .63];
      triangle(p, col, top, shoulderA, shoulderB, palette[i % 3]);
      triangle(p, col, shoulderA, u, v, palette[(i + 1) % 3]);
      triangle(p, col, shoulderA, v, shoulderB, palette[(i + 1) % 3]);
      triangle(p, col, [x, y + size * (stem - .035), z], v, u, palette[0]);
    }
    triangles(p, col);
  }
  function basket(x, y, z, seed, scale = 1) {
    scale *= .5;
    b.cyl(x, y + .39 * scale, z, .47 * scale, .31 * scale, .78 * scale, 9, 0x805037);
    b.cyl(x, y + .75 * scale, z, .49 * scale, .49 * scale, .10 * scale, 9, 0xb47c4b);
    const weave = [], weaveColors = [];
    for (let i = 0; i < 16; i++) for (const direction of [-1, 1]) {
      const a = i / 16 * Math.PI * 2;
      for (let k = 0; k < 4; k++) {
        const t = k / 4, u = (k + 1) / 4;
        const point = (s, edge) => [x + Math.cos(a + direction * s * .9 + edge * .08) * (.33 + s * .15) * scale, y + (.06 + s * .67) * scale, z + Math.sin(a + direction * s * .9 + edge * .08) * (.33 + s * .15) * scale];
        triangle(weave, weaveColors, point(t, -1), point(t, 1), point(u, 1), direction > 0 ? 0xb77945 : 0x9c5e39);
        triangle(weave, weaveColors, point(t, -1), point(u, 1), point(u, -1), direction > 0 ? 0xb77945 : 0x9c5e39);
      }
    }
    triangles(weave, weaveColors);
    for (const side of [-1, 1]) {
      b.beam([x + side * .47 * scale, y + .7 * scale, z], [x + side * .57 * scale, y + 1.01 * scale, z], .045 * scale, C.gold, 4);
      b.beam([x + side * .57 * scale, y + 1.01 * scale, z], [x + side * .43 * scale, y + 1.08 * scale, z], .045 * scale, C.gold, 4);
    }
    for (let i = 0; i < 7; i++) mushroom(x + (rand(seed + i) - .5) * .58 * scale, y + .69 * scale, z + (rand(seed + i + 10) - .5) * .58 * scale, (.48 + rand(seed + i * 3) * .14) * scale, i % 2 ? 3 : 0);
    b.wall(x, z, .78 * scale, .78 * scale, y, .8 * scale);
  }
  function post(x, y, z, side = 1, size = 1) {
    const stem = [[x, y, z], [x, y + 3.8 * size, z], [x - side * .65 * size, y + 4.5 * size, z], [x - side * 1.35 * size, y + 4.4 * size, z], [x - side * 1.65 * size, y + 4.05 * size, z]];
    for (let i = 0; i < stem.length - 1; i++) b.beam(stem[i], stem[i + 1], .065 * size, C.gold);
    b.lamp(x - side * 1.65 * size, y + 3.7 * size, z, size * 1.05);
  }
  // The maximum roof surface is below the twenty-metre inter-level clearance.
  b.box(0, 19.65, -9.5, 208, .45, 193, C.dark);
  b.box(-103, 9, -9.5, 2, 18, 193, C.dark); b.wall(-103, -9.5, 2, 193, 0, 19);
  b.box(103, 9, -9.5, 2, 18, 193, C.dark); b.wall(103, -9.5, 2, 193, 0, 19);
  b.box(0, 9, -104, 208, 18, 2, C.dark); b.wall(0, -104, 208, 2, 0, 19);
  for (const x of [-62, 62]) { b.box(x, 9, 85, 84, 18, 2, C.dark); b.wall(x, 85, 84, 2, 0, 19); }
  const mainRings = [[0, 36], [0, 27], [-1, 17], [-2, 6], [0, -6], [2, -18], [3, -30], [1, -42], [-2, -54], [-1, -68], [1, -82], [0, -102]];
  if(!b.prop('CultivationVault',0,0,0))
    vault(mainRings, 20, 17.4, 17, [{ side: 1, min: -11, max: 12 }, { side: 1, min: -76, max: -50 }, { side: -1, min: -50, max: -25 }]);
  arch(0, 18, 10, 9.3, 92, 1.7);
  for (const [i, z] of [-9, -19, -31].entries()) {
    arch(2 - i * .5, z, 11.5 - i * 1.2, 11.7 - i * .7, 94 + i, 1.5);
    lichen(-5.4 + i, 10.1 - i * .4, z + 1, 2.4, 1950 + i * 9, -.12);
    lichen(7 - i, 9.6 - i * .4, z + 1, 2.1, 1960 + i * 9, .15);
  }
  for (const [i, z] of [17, -8, -32, -53, -78, -99].entries()) {
    arch(i < 2 ? 0 : Math.sin(i) * 2, z, 13.8, 12.8 + (i % 2), 30 + i, 2.1);
    for (const side of [-1, 1]) {
      lichen(side * 7.3, 10.4 + (i % 2), z + 1, 3.2, 610 + i * 7 + (side + 1), -side * .26);
      lichen(side * 3.6, 12.5 + (i % 2), z - 1.4, 2.8, 710 + i * 11 + (side + 1), side * .15);
    }
  }
  lichen(-3.6, 7.7, 18.5, 2.3, 904, -.2); lichen(5.5, 7.8, 16, 2.5, 917, .2);
  lichen(9.2, 5.2, 18.5, 2.6, 929, -.3); lichen(-7.3, 8.6, 11, 3.1, 940, .2);
  for (const [x, y, z] of [[-5, 7.4, 17], [-3, 7.7, 18], [6.8, 7.7, 15], [7, 5.5, 19], [8, 4.3, 16], [-4, 6.5, 9], [-8, 8.5, 8], [9, 3.1, 11], [10, 4.5, -4], [-9, 6.8, -8]]) {
    lichen(x, y, z, .72, 1400 + Math.floor(y * 10), .2);
    b.glow(x, y - .06, z + .15, .065, 0x61e7d0);
  }
  const road = [[0, 36, 0], [1.5, 22, 0], [1.5, 10, .1], [1.5, -2, 1.8], [1, -16, 3.2], [3, -30, 5.2], [1, -42, 5.8], [-2, -56, 2.8], [-1, -70, 0], [1, -88, 0], [0, -102, 0]];
  const roadWidth = i => i === 0 ? 13 : i === 2 ? 7 : 8;
  const roadTopAt = z => {
    for (let i = 0; i < road.length - 1; i++) {
      const a = road[i], c = road[i + 1];
      if (z <= a[1] && z >= c[1]) return a[2] + (c[2] - a[2]) * (z - a[1]) / (c[1] - a[1]) + .035;
    }
    return .035;
  };
  const builtPaving=b.prop('CultivationPaving',0,0,0);
  for (let i = 0; i < road.length - 1; i++) {
    const [x, z, y] = road[i], [xx, zz, yy] = road[i + 1];
    const width = roadWidth(i);
    slab(x, z, xx, zz, width, y, yy, 0x4c3a61);
    // Broad triangular paving follows the same traversable rise.
    if(!builtPaving){
      const p = [], col = [];
      for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) {
        const edgeX = (row, column) => -width * .485 + column * width * .3233 + (column > 0 && column < 3 ? (rand(i * 83 + row * 17 + column * 29) - .5) * 1.3 : 0);
        const pavingPoint = (row, column) => {
          const stagger = row > 0 && row < 5 ? (rand(i * 97 + row * 11 + column * 31) - .5) * 1.3 + (column - 1.5) * (i === 0 ? .8 : .3) : 0;
          const t = row / 5 + stagger / (zz - z);
          return [x + (xx - x) * t + edgeX(row, column), y + (yy - y) * t + .057, z + (zz - z) * t];
        };
        const a = pavingPoint(k, j), c = pavingPoint(k, j + 1), d = pavingPoint(k + 1, j + 1), e = pavingPoint(k + 1, j);
        const center = a.map((v, axis) => (v + c[axis] + d[axis] + e[axis]) / 4);
        for (const point of [a, c, d, e]) for (let axis = 0; axis < 3; axis++) point[axis] = center[axis] + (point[axis] - center[axis]) * .999;
        triangle(p, col, a, c, d, [0x63497d, 0x4d3b65, 0x72528b, 0x57416f][(i + j + k) % 4]);
        triangle(p, col, a, d, e, [0x594271, 0x6a4b83, 0x48365d][(i + j * 3 + k) % 3]);
        for (const [u, v] of [[a, c], [c, d], [d, e], [e, a]]) {
          triangle(p, col, u, v, [v[0], v[1] - .022, v[2]], 0x372742);
          triangle(p, col, u, [v[0], v[1] - .022, v[2]], [u[0], u[1] - .022, u[2]], 0x372742);
        }
      }
      triangles(p, col);
    }
    if (i > 0) for (const side of [-1, 1]) {
      if (side < 0 && i < 3 || i === 3 || i === 6 || i === 7) continue;
      for (let k = 0; k < 5; k++) {
        const t = (k + .5) / 5, cx = x + (xx - x) * t + side * width * .50, cz = z + (zz - z) * t;
        const cy = y + (yy - y) * t;
        b.rock(cx, cy + .12, cz, .55, .28, Math.abs(zz - z) / 5 + .12, k % 2 ? 0x77558b : 0x5b4478, i * 19 + k);
      }
    }
  }
  // The market's low curb bends around the arrival rather than crossing it.
  for (const [x, z] of [[-2.75, 26.4], [-2.9, 24.7], [-3.1, 23], [-3.35, 21.3], [3.15, 26.6]]) {
    b.box(x, .09, z, .46, .18, 1.8, 0x6a4b7f, -.10);
    b.floor(x, z, .45, 1.65, .18);
  }
  // Layered buttresses, roof teeth, and staggered lichen establish successive depth planes.
  for (let i = 0; i < 13; i++) {
    const z = 29 - i * 10;
    for (const side of [-1, 1]) {
      const mouth = side === 1 && ((z <= 12 && z >= -12) || (z <= -49 && z >= -79)) || side === -1 && z <= -25 && z >= -51;
      if (!mouth) {
        crystal(side * (17.8 + rand(i + 11) * 2), 3.8, z, 5.2, 9.5, 6, i * 2 + (side + 1));
        b.wall(side * 18.5, z, 3, 7, 0, 8);
      }
      crystal(side * (12.8 + rand(i + 7) * 2), 12.5, z - 1, 7, 7, 6, i + 40);
      lichen(side * 13.8, 8 + rand(i + 3) * 2, z, 1.4 + rand(i) * .8, 100 + i * 3 + (side + 1), -side * .3);
      lichen(side * 7.5, 15.1, z - 3.4, 1.5 + rand(i + 8) * 1.1, 240 + i * 5 + (side + 1), side * .18);
      if (i % 2 === (side === 1 ? 0 : 1)) post(side * 7.5, i < 3 ? 0 : i < 8 ? 2 : 0, z - 3, side, i < 4 ? 1 : .8);
    }
  }
  // Tavern: door leaves swing away from the aperture, with an actual furnished room.
  const tx = -6.7, tz = 15.5;
  const frontYaw = .34;
  const frontPoint = ([x, y, z]) => {
    const dx = x - tx, dz = z - tz - 1.35;
    return [tx + Math.cos(frontYaw) * dx + Math.sin(frontYaw) * dz, y, tz + 1.35 - Math.sin(frontYaw) * dx + Math.cos(frontYaw) * dz];
  };
  const frontBox = (x, y, z, w, h, d, color, yaw = 0) => b.box(...frontPoint([x, y, z]), w, h, d, color, yaw + frontYaw);
  const frontBeam = (a, c, r, color, sides = 6) => b.beam(frontPoint(a), frontPoint(c), r, color, sides);
  const newFacade=b.prop('TavernFacade',tx,0,tz+1.35,frontYaw);
  b.box(tx, .055, tz - 2.8, 8.3, .11, 8.5, 0x89583d); b.floor(tx, tz - 2.8, 8.3, 8.5, .11);
  for (const sx of [-1, 1]) {
    const sideZ = tz - (sx > 0 ? 4.1 : 2.2), sideDepth = sx > 0 ? 5 : 9.5;
    b.box(tx + sx * 4.1, 2.5, sideZ, .55, 5, sideDepth, C.violet); b.wall(tx + sx * 4.1, sideZ, .55, sideDepth, 0, 5);
    crystal(tx + sx * (sx > 0 ? 4 : 4.5), 3.2, tz - (sx > 0 ? 5.3 : 3.2), sx > 0 ? 1.2 : 2.6, sx > 0 ? 5 : 7, sx > 0 ? 3.5 : 8, sx + 71);
    if (sx > 0) {
      b.box(tx + 4.1, .34, tz + .1, .45, .68, 3.7, 0x51384f);
      b.box(tx + 4.1, .71, tz + .1, .55, .08, 3.7, 0x94613f);
      b.wall(tx + 4.1, tz + .1, .45, 3.7, 0, .74);
    }
    if(!newFacade){
      frontBeam([tx + sx * 3.85, .1, tz + 1.5], [tx + sx * 3.85, 4.6, tz + 1.5], .15, C.gold);
      frontBeam([tx + sx * 3.85, 4.6, tz + 1.5], [tx, 7, tz + 1.5], .15, C.gold);
      frontBox(tx + sx * 3.48, 2.4, tz + 1.1, 1.55, 4.8, .65, 0x332640);
      frontBeam([tx + sx * 2.65, .1, tz + 1.5], [tx + sx * 2.65, 4.45, tz + 1.5], .09, 0xba8047);
    }
    const jamb = frontPoint([tx + sx * 3.48, 0, tz + 1.1]);
    b.wall(jamb[0], jamb[2], 1.6, .9, 0, 4.8);
    const doorX = tx + sx * (2.65 - .9 * Math.cos(1.95)), doorZ = tz + 1.5 + .9 * Math.sin(1.95), yaw = sx * 1.95;
    const doorCenter = frontPoint([doorX, 0, doorZ]);
    const newDoor=b.prop(sx<0?'TavernDoorLeft':'TavernDoorRight',...doorCenter,yaw+frontYaw);
    if(!newDoor){
      const onDoor = (x, y, depth = .12) => frontPoint([doorX + Math.cos(yaw) * x + Math.sin(yaw) * depth, y, doorZ - Math.sin(yaw) * x + Math.cos(yaw) * depth]);
      frontBox(doorX, 2.25, doorZ, 1.8, 4.3, .18, 0x302339, yaw);
      for (const lx of [-.85, .85]) { const p = onDoor(lx, 2.25); b.box(p[0], p[1], p[2], .12, 4.3, .11, 0xa56f40, yaw + frontYaw); }
      for (const yy of [.16, 1.1, 4.34]) { const p = onDoor(0, yy); b.box(p[0], p[1], p[2], 1.8, .13, .11, 0xa56f40, yaw + frontYaw); }
      const dp = [], dc = [];
      for (let row = 0; row < 5; row++) for (let column = 0; column < 2; column++) {
        const lx = -.4 + column * .8, yy = 1.45 + row * .54;
        const a = onDoor(lx, yy + .25), c = onDoor(lx + .36, yy), d = onDoor(lx, yy - .25), e = onDoor(lx - .36, yy);
        triangle(dp, dc, a, c, d, (row + column) % 2 ? 0x80503f : 0x59405c);
        triangle(dp, dc, a, d, e, (row + column) % 2 ? 0x6d4550 : 0x9b6648);
      }
      triangles(dp, dc);
      const handle = onDoor(-sx * .58, 2.0, .23); b.box(handle[0], handle[1], handle[2], .09, .35, .1, C.gold, yaw + frontYaw);
    }
    b.wall(doorCenter[0], doorCenter[2], Math.abs(Math.cos(yaw + frontYaw)) * 1.8 + .18, Math.abs(Math.sin(yaw + frontYaw)) * 1.8 + .18, 0, 4.3);
  }
  b.box(tx, 2.6, tz - 6.8, 8.5, 5.2, .5, C.dark); b.wall(tx, tz - 6.8, 8.5, .5, 0, 5.2);
  if(!newFacade){
    frontBox(tx, 4.68, tz + 1.1, 5.4, .36, .65, 0x35263d);
    frontBeam([tx - 2.7, 4.46, tz + 1.5], [tx + 2.7, 4.46, tz + 1.5], .09, 0xba8047);
    const roof = [], roofColors = [];
    for (const side of [-1, 1]) {
      const a = frontPoint([tx + side * 4.25, 4.9, tz + 1.4]), c = frontPoint([tx, 7.15, tz + 1.4]);
      const d = [tx, 6.1, tz - 7], e = [tx + side * 4.25, 4.9, tz - 7];
      triangle(roof, roofColors, a, c, d, 0x25223e); triangle(roof, roofColors, a, d, e, 0x302442);
    }
    triangles(roof, roofColors);
    const facade = [], fc = [];
    triangle(facade, fc, frontPoint([tx - 4.4, 4.8, tz + 1.35]), frontPoint([tx + 4.4, 4.8, tz + 1.35]), frontPoint([tx, 7.4, tz + 1.35]), 0x4e2c56);
    triangles(facade, fc);
    // Glowing goblet silhouette over the doorway.
    const goblet = b.lit(0xffbd56);
    const cup = [[tx - .45, 6.6, tz + 1.59], [tx + .45, 6.6, tz + 1.59], [tx + .38, 6.26, tz + 1.59], [tx + .2, 6.05, tz + 1.59], [tx, 5.98, tz + 1.59], [tx - .2, 6.05, tz + 1.59], [tx - .38, 6.26, tz + 1.59], [tx - .45, 6.6, tz + 1.59]];
    for (let i = 0; i < cup.length - 1; i++) frontBeam(cup[i], cup[i + 1], .045, goblet, 5);
    frontBox(tx, 5.78, tz + 1.47, .12, .48, .12, goblet); frontBox(tx, 5.52, tz + 1.47, .7, .09, .12, goblet);
    frontBeam([tx, 7.3, tz + 1.8], [tx, 6.75, tz + 1.8], .035, C.gold);
    frontBox(tx, 6.07, tz + 1.38, 1.75, 1.55, .13, 0x2d233a);
  }
  b.glow(...frontPoint([tx, 6.2, tz + 1.5]), .15, 0xffce73);
  const porch = [], porchColors = [];
  const pa = frontPoint([tx - 3.7, .22, tz + 1.4]), pc = frontPoint([tx + 3.7, .22, tz + 1.4]);
  const pd = frontPoint([tx + 3.7, .22, tz + 3.2]), pe = frontPoint([tx - 3.7, .22, tz + 3.2]);
  triangle(porch, porchColors, pa, pc, pd, 0xb77948); triangle(porch, porchColors, pa, pd, pe, 0x8e5c46);
  for (const [a, c] of [[pc, pd], [pd, pe], [pe, pa]]) {
    triangle(porch, porchColors, a, c, [c[0], 0, c[2]], 0x694153);
    triangle(porch, porchColors, a, [c[0], 0, c[2]], [a[0], 0, a[2]], 0x694153);
  }
  triangles(porch, porchColors);
  b.ramp((pa[0] + pc[0]) / 2, (pa[2] + pc[2]) / 2, (pe[0] + pd[0]) / 2, (pe[2] + pd[2]) / 2, 7.4, .22, .22);
  for (const z of [tz - .2, tz - 4.4]) b.lamp(tx, 3.4, z, 1.2);
  b.glow(tx - 2, 2.8, tz - 2.5, .18, 0xffb345); b.glow(tx + 2, 2.8, tz - 1, .18, 0xffc15e);
  b.box(tx, .95, tz - 4.8, 6, .22, .9, 0xaa7546); b.box(tx, .48, tz - 4.8, 5.8, .8, .75, C.wood); b.wall(tx, tz - 4.8, 6, .9, 0, 1.1);
  for (const y of [1.65, 2.55, 3.4]) {
    b.box(tx, y, tz - 6.45, 6.1, .12, .45, C.gold);
    for (let i = 0; i < 9; i++) {
      const x = tx - 2.5 + i * .62;
      b.cyl(x, y + .24, tz - 6.4, .11, .13, .38, 6, i % 3 ? 0xc48b3a : 0x588f72);
      b.cyl(x, y + .47, tz - 6.4, .045, .06, .12, 6, 0xebbb65);
    }
  }
  for (const x of [tx - .4]) {
    b.cyl(x, .92, tz - 1.1, 1.05, 1.05, .16, 9, 0xaf754c); b.cyl(x, .48, tz - 1.1, .17, .3, .85, 6, C.wood);
    b.wall(x, tz - 1.1, 1.9, 1.9, 0, 1);
    for (const dx of [-1.45, 1.45]) {
      b.cyl(x + dx, .5, tz - 1.1, .36, .34, .12, 7, 0x95623c); b.cyl(x + dx, .25, tz - 1.1, .13, .2, .5, 5, C.wood);
      b.cyl(x + dx * .46, 1.12, tz - .95, .13, .1, .28, 8, b.lit(0xf5bd5a));
    }
  }
  b.person('worker', -3.0, 16.25, 2.2, { y: .22, name: 'Tavern bouncer', variant: 3, action: 'lean', line: 'Keep your blades sheathed in here.' });
  b.person('darius', tx, tz - 5.8, Math.PI, { name: 'Darius', line: 'A drink, then? The farmers have brought in a fresh batch.' });
  b.person('greg', tx - 1.85, tz - 1.1, -Math.PI / 2, { y: .11, name: 'Greg', action: 'sit', line: 'Same way back to the Skyway. Different directions after that.' });
  b.person('ghost', tx + 1.05, tz - 1.1, Math.PI / 2, { y: .11, name: 'Ghost', action: 'sit', line: 'Past the farms. Two crossings. Keep your eyes open.' });
  b.person('worker', tx - 3.2, tz + 2, 1.15, { variant: 5, action: 'watch', line: 'There is a seat by the lamp.' });
  b.person('farmer', tx - 2.5, tz - 3.7, Math.PI * .7, { variant: 3, action: 'sit', line: 'One drink before the next shift.' });
  b.cyl(tx - 2.5, .5, tz - 3.7, .34, .32, .12, 7, 0x95623c);
  b.cyl(tx - 2.5, .25, tz - 3.7, .12, .18, .5, 5, C.wood);
  b.lamp(...frontPoint([tx + .3, 3.2, tz + 1.5]), .95);
  b.box(tx - 3.05, 1.45, tz - 3.2, 1.45, 2.9, .8, 0x45323e);
  b.box(tx - 3.05, .72, tz - 2.77, 1.04, 1.15, .06, 0x211c2b);
  b.box(tx - 3.05, .19, tz - 2.65, 1.6, .16, 1, 0x835641);
  b.glow(tx - 3.05, .55, tz - 2.68, .18, 0xf6a144);
  b.note(tx + 2.8, tz + 2, 'The fungus tavern', 'Farm-grown fungus is fermented and distilled here. Ghost waits inside; the thoroughfare leads into the deeper caves.');
  basket(-5.6, .22, 17.7, 24, .9);
  basket(2.0, .035, 23.2, 103, 1.15); basket(3.4, .035, 22, 104, .9);
  basket(-5.8, .22, 17.9, 345, .9); basket(1.8, .035, 24.0, 346, .8);
  for (const [x, z] of [[-5.4, 21.5], [-7.3, 21.3]]) {
    b.cyl(x, .46, z, .29, .29, .10, 7, 0x7d5039);
    for (const dx of [-.18, .18]) for (const dz of [-.18, .18]) b.beam([x + dx, .04, z + dz], [x + dx * .8, .42, z + dz * .8], .035, 0x68432e, 4);
  }
  b.box(-6.1, .4, 21.2, .65, .8, .65, 0x4f354b); b.lamp(-6.1, 1.15, 21.2, .55); b.wall(-6.1, 21.2, .65, .65, 0, .8);
  b.box(-4.1, .35, 23.2, 1.65, .7, 1.35, 0x503244); b.wall(-4.1, 23.2, 1.65, 1.35, 0, .75);
  b.box(-4.1, .74, 23.2, 1.8, .12, 1.5, 0x94613f);
  basket(-4.35, .8, 23.2, 351, 1.1); basket(-3.75, .8, 23.1, 352, .85);
  for (const z of [22.7, 23.7]) b.beam([-4.9, .06, z], [-4.9, .8, z], .07, 0xa97749);
  b.person('farmer', 2.25, 24.85, -2.29, { variant: 3, action: 'pick', line: 'Fresh caps for the tavern. Watch your step.' });
  b.person('farmer', 2.35, 20.25, -Math.PI / 2, { variant: 3, action: 'offer', line: 'Cream caps! The first harvest of the shift.' });
  b.person('porter', 3.5, 20.25, Math.PI / 2, { variant: 4, action: 'carry', line: 'This load goes straight to the tavern.' });
  b.person('porter', -2.4, 20.4, .45, { variant: 4, action: 'carry', line: 'Room for one more basket, surely.' });
  b.person('porter', 2.2, 15.7, -.45, { variant: 6, action: 'carry' });
  b.person('farmer', 3.5, 7.5, .7, { y: roadTopAt(7.5), variant: 1, action: 'carry' });
  b.person('worker', 2.7, 8.5, -.6, { y: roadTopAt(8.5), variant: 3, action: 'carry' });
  // A second occupied frontage makes the tavern the first stop along a market.
  if(!b.prop('MarketStall',-7.3,0,4.1)){
    b.box(-7.3, 1.9, 4.1, 3.6, 3.8, 2.7, 0x35283f);
    b.box(-7.3, 2.05, 5.47, 2.35, 1.7, .07, b.lit(0x9e6138));
    b.box(-7.3, 2.05, 5.54, 2.1, 1.45, .05, 0x2d233a);
    b.box(-7.3, .84, 6.05, 3.7, 1.5, 1, 0x553749);
    b.box(-7.3, 1.65, 6.05, 3.9, .18, 1.2, 0x916345);
  }
  b.wall(-7.3,4.1,3.6,2.7,0,3.8); b.wall(-7.3,6.05,3.7,1,0,1.6);
  for (let i = 0; i < 9; i++) mushroom(-8.6 + i % 5 * .55, 1.75, 5.8 + Math.floor(i / 5) * .42, .62, i % 2 ? 3 : 0);
  b.lamp(-7.3, 3.05, 5.8, .65);
  const marketY = roadTopAt(6.65);
  b.box(-3.9, marketY / 2, 6.1, 4.1, marketY, 2.8, 0x51384f); b.floor(-3.9, 6.1, 4.1, 2.8, marketY);
  b.person('vendor', -4.7, 6.65, -.45, { y: marketY, variant: 8, action: 'carry', line: 'Fresh from the upper beds. These are for the tavern.' });
  basket(-4.3, marketY, 7.1, 350, 1.2);
  // Cultivation beds step upward beside the road, with an aisle between each group.
  function beds(x, z, rows, seed, baseY = 0, facing = 1) {
    for (let row = 0; row < rows; row++) {
      const bx = x + facing * row * 2.15, top = baseY + .65 + row * .8;
      const authoredBed=b.prop('TerraceBed',bx,0,z);
      if(authoredBed)authoredBed.scale.set(1.15,top+.07,1);
      else{
        b.box(bx, top / 2, z, 2.3, top, 7.7, [0x452a61, 0x39234f, 0x51306c][row % 3]);
        b.box(bx, top + .025, z, 2.32, .09, 7.8, 0x704582);
        const p = [], col = [];
        triangle(p, col, [bx - 1.16, 0, z + 3.91], [bx + 1.16, 0, z + 3.91], [bx - .35, top, z + 3.91], 0x36234d);
        triangle(p, col, [bx + 1.16, 0, z + 3.91], [bx + 1.16, top, z + 3.91], [bx - .35, top, z + 3.91], 0x734396);
        triangles(p, col);
      }
      b.wall(bx,z,2.3,7.7,0,top+.08);
      const near = x > 0 && x < 20 && z > -35;
      for (let i = 0; i < (near ? 27 : 17); i++) {
        const cluster = Math.floor(i / 3);
        const mx = near ? bx + (rand(seed + cluster * 7 + row) - .5) * 1.0 + (i % 3 - 1) * .34 : bx + (rand(seed + i * 2 + row) - .5) * 1.65;
        const mz = z - 3.2 + (near ? cluster : i % 9) * .76 + rand(seed + i) * .16;
        mushroom(mx, top + .07, mz, .57 + rand(seed + i * 7) * .32, i % 5 === 1 ? 1 : i % 3 === 0 ? 3 : 0);
      }
    }
  }
  for (let i = 1; i < 6; i++) if (i !== 2) beds(8.7, 22 - i * 11, 3, 91 + i * 31, roadTopAt(22 - i * 11));
  beds(5.1, 20.5, 3, 1081);
  b.box(3.5, .27, 24.45, 1.9, .54, 4, 0x583571); b.wall(3.5, 24.45, 1.9, 4, 0, .54);
  for (let i = 0; i < 24; i++) mushroom(3.08 + (i % 4) * .39, .55, 22.85 + Math.floor(i / 4) * .55, .55 + rand(i + 33) * .27, i % 3 ? 0 : 3);
  for (const z of [24.8, 25.33, 25.85]) mushroom(2.79, .55, z, .6, z === 25.33 ? 3 : 0);
  basket(1.65, .035, 25.8, 349, 1.15);
  for (const [x, y, z, s] of [[7.8, 2.5, 19.3, 1.2], [8.6, 3.1, 17.8, 1.1], [9.6, 4.0, 16, 1.4], [10.5, 5.1, 14.5, 1.2], [11.4, 6.3, 12.8, 1.3]]) {
    crystal(x, y - .5, z, 2.6, 1.4, 2.6, Math.floor(y * 10));
    for (let i = 0; i < 4; i++) mushroom(x + (i % 2 - .5) * .9, y + .1, z + (Math.floor(i / 2) - .5) * .8, s * (.7 + rand(i + x) * .35), i + Math.floor(x));
  }
  post(7.7, 0, 21, 1, 1.25);
  for (const [x, y, z] of [[5.5, 2.4, 22], [7.9, 3.2, 18], [8.4, 3.4, 12]]) {
    b.beam([x + .4, y - 1.3, z], [x + .4, y + .4, z], .035, C.gold);
    b.beam([x + .4, y + .4, z], [x, y + .4, z], .035, C.gold);
    b.lamp(x, y, z, .40);
  }
  lichen(6.7, 3.3, 21.7, 1.3, 2401, -.2); b.glow(6.4, 3.2, 21.8, .11, 0x36d5c6);
  lichen(8.5, 4.7, 14.8, 1.5, 2409, -.25); b.glow(8.1, 4.5, 15, .12, 0x3cd6ca);
  for (const [x, z] of [[6.5, 12], [7, -4], [8, -23], [7, -36]]) b.lamp(x, roadTopAt(z) + 1.15, z, .65);
  b.glow(-4.5, 9.5, -42, .24, 0x70bfe8); b.glow(5, 9.5, -47, .24, 0x6f9edb);
  for (let i = 0; i < 8; i++) {
    const z = 26 - i * 8;
    if (i > 1) b.person(i % 3 === 1 ? 'porter' : 'farmer', i < 3 ? 3.8 : 4.1 + i % 2 * .35, z, i === 2 ? Math.PI : 1 + i * .15, { y: roadTopAt(z), variant: i, action: 'carry', line: i % 2 ? 'The cream caps go up to the surface. Mind the baskets.' : 'No sunlight down here. The lichen tells us when the water is good.' });
    if (i > 0 && i % 2 === 0) basket(4.5, roadTopAt(z + 1.5), z + 1.5, 80 + i, .9);
  }
  b.person('porter', -1.7, 3, 0, { y: roadTopAt(3), variant: 2, action: 'carry', path: [[-1.7, 3], [-1.8, -10], [1, -28]], line: 'Coming through. These baskets get heavier every shift.' });
  // The near bridge and right-side stair form the alley's next explorable destination.
  const bridgeY = 8.1, bridgeZ = 1;
  arch(0, bridgeZ, 13, 7.1, 41, .8);
  const builtBridge=b.prop('FreightBridge',0,bridgeY,bridgeZ);
  if(!builtBridge)b.box(0, bridgeY - .22, bridgeZ, 30, .44, 3.2, C.facet);
  b.floor(0, bridgeZ, 30, 3.2, bridgeY);
  for (const side of [-1, 1]) {
    const minX = -15, maxX = side === 1 ? 12.5 : 15;
    b.wall((minX + maxX) / 2, bridgeZ + side * 1.55, maxX - minX, .14, bridgeY, 1.1);
    if(builtBridge)continue;
    b.beam([minX, bridgeY + 1.05, bridgeZ + side * 1.5], [maxX, bridgeY + 1.05, bridgeZ + side * 1.5], .075, 0x9987ba);
    for (let i = 0; i <= 20; i++) {
      const x = -15 + i * 1.5;
      if (x < minX || x > maxX) continue;
      b.beam([x, bridgeY, bridgeZ + side * 1.5], [x, bridgeY + 1.05, bridgeZ + side * 1.5], .05, 0x79618e);
      if (x + 1.5 <= maxX) b.beam([x, bridgeY, bridgeZ + side * 1.5], [x + 1.5, bridgeY + 1.05, bridgeZ + side * 1.5], .042, 0x79618e);
    }
  }
  for (let i = 0; i < 24; i++) {
    const z = 21.8 - i * .88, top = (i + 1) * bridgeY / 24;
    b.box(14.7, top / 2, z, 2.6, top, .9, i % 2 ? 0x54376f : 0x674180); b.floor(14.7, z, 2.6, .9, top);
  }
  b.box(14.7, bridgeY / 2, bridgeZ, 3, bridgeY, 2, C.facet); b.floor(14.7, bridgeZ, 3, 2, bridgeY);
  b.wall(14.7, bridgeZ, 3, 2, 0, bridgeY - .05);
  b.box(-14.5, bridgeY / 2, bridgeZ, 3.5, bridgeY, 3.2, C.violet); b.floor(-14.5, bridgeZ, 3.5, 3.2, bridgeY); b.wall(-14.5, bridgeZ, 3.5, 3.2, 0, bridgeY - .05);
  b.person('porter', -.5, bridgeZ + .9, -Math.PI / 2, { y: bridgeY, variant: 5, action: 'carry', path: [[-.5, bridgeZ + .9], [3.5, bridgeZ + .9]] });
  b.person('worker', 3.5, bridgeZ + .9, Math.PI / 2, { y: bridgeY, variant: 1, action: 'carry' });
  b.note(14.5, 2, 'The upper freight walk', 'Farm crews carry their harvest above the thoroughfare. The lamps thin out beyond the last inhabited chamber.', bridgeY);
  for (const [i, z] of [-12, -24, -38, -51].entries()) {
    const cx = i < 2 ? 1.5 : i === 2 ? 1.7 : -1;
    const radius = [7, 5.8, 4.8, 4.2][i], height = [7, 6, 5.2, 4.8][i], base = roadTopAt(z);
    const portal = arch(cx, z, radius, height, 2700 + i, 1.05); portal.position.y = base;
    for (const side of [-1, 1]) {
      b.box(cx + side * (radius + .25), base + 1.6, z, 1.5, 3.2, 1.8, 0x3e325c);
      b.box(cx + side * (radius + .25), base + 1.65, z + .92, .58, 1.25, .04, b.lit(0xc58b50));
    }
    b.glow(cx - radius * .55, base + height * .8, z + .8, .15, 0x517eb9);
  }
  for (const [x, z, y] of [[-4.4, -4.8, 8.2], [-6.1, -14, 6.3], [-6.1, -14, 9.4]]) {
    b.box(x, y + 1, z, 4.4, 2.9, 3.2, 0x493264);
    b.box(x, y - .3, z + 1.75, 4.9, .3, .8, 0x70518e);
    for (const dx of [-.85, .85]) {
      b.box(x + dx, y + .65, z + 1.64, .75, 1.3, .04, b.lit(0xdb9652));
      const p = [], col = [];
      triangle(p, col, [x + dx - .38, y + 1.3, z + 1.65], [x + dx + .38, y + 1.3, z + 1.65], [x + dx, y + 1.85, z + 1.65], 0xdb9652);
      triangles(p, col, lichenMat);
    }
  }
  // Small inhabited niches beyond the tavern lend scale to the tall cavern.
  for (let i = 0; i < 6; i++) {
    const x = -13.7 + Math.sin(i) * 1.5, z = -25 - i * 10;
    b.box(x, 2.5, z, 5, 5, 4, C.violet); b.wall(x, z, 5, 4, 0, 5);
    for (const wx of [-.9, .9]) {
      b.box(x + wx, 2.5, z + 2.02, .65, 1.3, .04, b.lit(0xd69c54));
      b.beam([x + wx - .38, 3.1, z + 2.07], [x + wx, 3.6, z + 2.07], .07, C.gold);
      b.beam([x + wx, 3.6, z + 2.07], [x + wx + .38, 3.1, z + 2.07], .07, C.gold);
    }
    for (const level of [5.4, 8.5]) {
      b.box(x, level + 1, z - .2, 5.5, 2.9, 3.8, level > 6 ? 0x46316c : 0x3c295a);
      for (const wx of [-1, 1]) {
        b.box(x + wx, level + .65, z + 1.73, .8, 1.4, .05, b.lit(0xe4a15b));
        const p = [], col = [];
        triangle(p, col, [x + wx - .4, level + 1.35, z + 1.76], [x + wx + .4, level + 1.35, z + 1.76], [x + wx, level + 1.85, z + 1.76], 0xe4a15b);
        triangles(p, col, lichenMat);
        b.beam([x + wx - .5, level + 1.35, z + 1.8], [x + wx, level + 2, z + 1.8], .10, 0x806094);
        b.beam([x + wx, level + 2, z + 1.8], [x + wx + .5, level + 1.35, z + 1.8], .10, 0x806094);
      }
      b.box(x, level - .15, z + 1.9, 6, .25, 1, 0x684687);
    }
  }
  // Adjacent mushroom chambers: open connecting aisles, roofs, and low growing beds.
  function chamber(x, z, seed) {
    if(!b.prop('GrowingChamber',x,0,z))
      vault([[x, z + 16], [x - 1, z + 7], [x + 1, z - 4], [x, z - 16]], 16, 12.8, seed, [{ side: -1, min: z - 18, max: z + 18 }, { side: 1, min: z - 7, max: z + 7 }]);
    b.box(x, -.1, z, 31, .2, 32, 0x3b2b50);
    for (let i = 0; i < 3; i++) {
      if (i !== 1) {
        beds(x + 6, z + 10 - i * 10, 2, seed + i * 12);
        beds(x - 6, z + 10 - i * 10, 2, seed + i * 19, 0, -1);
      }
      post(x - 3, 0, z + 10 - i * 10, -1, .7);
      lichen(x + 9, 9.4, z + 8 - i * 10, 2, seed + i * 20);
      lichen(x - 8, 8.2, z + 6 - i * 10, 1.6, seed + i * 11);
      b.person('farmer', x + (i % 2 ? 4 : -4), z + 7 - i * 10, i % 2 ? -Math.PI / 2 : Math.PI / 2, { variant: i + seed, line: 'Take the middle aisle. The new growth is fragile.' });
    }
    b.note(x, z + 8, 'Fungus chambers', 'The farms feed the Skylands. Pale caps and orange caps grow in separate beds beneath the living turquoise shelves.');
  }
  chamber(38, 0, 411); chamber(-39, -43, 528);
  slab(4.8, -4, 38, -4, 5, roadTopAt(-4) - .035, 0); slab(-3, -39, -39, -39, 7, roadTopAt(-39) - .035, 0);
  // Broad east fork leaves the bustle behind, then bends into two separate crossings.
  slab(0, -65, 31, -65, 8, 1, 0, 0x3f3054); slab(31, -65, 50, -67, 8, 0, 0, 0x3a2a4d);
  slab(50, -67, 65, -80, 7, 0, 0, 0x39294d); slab(65, -80, 84, -80, 7, 0, 0, 0x352644);
  // Roof these cross passages with a rotated local copy of the same faceted shell.
  function transverseVault(x, z, length, radius, height, seed) {
    if(b.prop(seed===830?'CrossingForkVault':'FreightForkVault',x,0,z,Math.PI/2))return;
    const previous = new Set(b.group.children);
    vault([[0, length / 2], [1, length / 6], [-1, -length / 6], [0, -length / 2]], radius, height, seed,
      seed === 830 ? [{ side: 1, min: 0, max: length / 2 }] : []);
    const shell = b.group.children.filter(child => !previous.has(child));
    for (const mesh of shell) { mesh.rotation.y = Math.PI / 2; mesh.position.set(x, 0, z); }
  }
  transverseVault(29, -65, 56, 9, 10, 770); transverseVault(69, -80, 46, 8.5, 10.2, 830);
  vault([[47, -47], [48, -59], [47, -72], [49, -91]], 8.5, 11.6, 801, [{ side: -1, min: -90, max: -47 }, { side: 1, min: -90, max: -47 }]);
  if(!b.prop('CrossingVault',0,0,0))
    vault([[76, -63], [77, -76], [76, -89], [77, -101]], 7.6, 11.8, 905, [{ side: -1, min: -96, max: -68 }, { side: 1, min: -96, max: -68 }]);
  // The encounter sits in a small grotto with a framed, traversable tunnel behind it.
  arch(77.4, -81.8, 8, 5.4, 53, 2.4);
  arch(84, -92, 2.3, 4.5, 57, 1.8);
  arch(84, -97, 2.1, 4.3, 59, 1.4);
  arch(84, -101, 1.6, 3.8, 60, 1.1);
  vault([[84, -90], [84.3, -96], [84, -102]], 2.3, 4.9, 978);
  crystal(80.6, 2.1, -85.8, 2.3, 4.8, 2.5, 975);
  b.wall(80.6, -85.8, 1.3, 1.8, 0, 4.3);
  if(!b.prop('CrossingRockFace',0,0,0))b.box(74.2, 3.1, -85.2, 8, 6.2, .5, 0x211c36, .06);
  b.wall(74.2, -85.2, 7.6, .9, 0, 6.2);
  // Irregular solid wall faces stop the distant rectangular deck reading through.
  for (const [x, z, w, h, seed] of [[68.9, -80.3, 5, 6, 61], [88.1, -81, 4.5, 6.4, 63], [69.1, -86.2, 5.3, 7.2, 65], [74, -89.6, 7, 6, 67], [89.9, -89.5, 4.5, 7, 69]]) {
    crystal(x, h / 2 - .3, z, w, h, 5.2, seed);
    b.wall(x, z, w * .62, 3, 0, h - 1);
    if (seed !== 67) {
      lichen(x + .4, h * .56, z + 2.2, 1.1, seed * 16, -.25);
      lichen(x - .3, h * .76, z + 1.9, .8, seed * 18, .16);
    }
  }
  crystal(74.8, 6.2, -81.5, 8.5, 2.8, 4.8, 73);
  lichen(70.2, 4.8, -80.6, 1.6, 1019, .18); lichen(81.2, 5.3, -81, 1.6, 1026, -.2);
  lichen(71.3, 3.8, -81.4, .75, 1028, .15);
  lichen(72.0, 4.7, -84, .65, 1029, -.1);
  lichen(79.8, 1.35, -84.5, .65, 1031, -.18);
  lichen(85.4, 2, -89.2, .65, 1040, -.2);
  lichen(82.6, 3.8, -94, .8, 1050, .3);
  for (const [x, y, z] of [[85.7, 2, -90], [82.6, 2.7, -94], [85.6, 2.8, -98]]) {
    lichen(x, y, z, .85, 2009, .2, [0x6759a6, 0x8c7cce, 0xafa2e7]);
    b.glow(x, y - .1, z + .3, .12, 0x9a8fdf);
  }
  b.glow(83.7, 3.3, -95.5, .14, 0x627bbf);
  b.glow(82.7, 2.2, -99.5, .12, 0x5bc6d8);
  crystal(79.5, 3.15, -81.35, .9, 1.4, .8, 1032);
  if(b.prop('CrossingLamp',77.5,3.15,-80.8)){
    b.glow(77.5,3.15,-80.8,.22,0xffc35d);
  }else{
    const witnessBracket = new THREE.CatmullRomCurve3([[79.2, 3.1, -81.1], [79.1, 3.65, -81], [78.45, 3.85, -80.9], [77.7, 3.7, -80.8], [77.5, 3.5, -80.8]].map(p => new THREE.Vector3(...p)));
    b.group.add(new THREE.Mesh(new THREE.TubeGeometry(witnessBracket, 20, .028, 6, false), b.mat(0x725039)));
    b.lamp(77.5, 3.15, -80.8, 1.05);
  }
  b.box(77.3, .09, -81.4, 4.4, .18, 2.8, 0x50335e); b.floor(77.3, -81.4, 4.4, 2.8, .18);
  const ledge = [], ledgeColors = [];
  triangle(ledge, ledgeColors, [76.2, .185, -80], [78.7, .185, -80], [77.6, .185, -81.9], 0x91624f);
  triangle(ledge, ledgeColors, [78.7, .185, -80], [80.5, .185, -81.1], [77.6, .185, -81.9], 0x74535b);
  const witnessLedge = triangles(ledge, ledgeColors); witnessLedge.position.x = -1.1;
  crystal(71.5, .28, -78.9, 1.8, .75, 1.4, 211);
  crystal(78, .23, -78.8, 1.2, .6, 1.3, 213);
  b.wall(71.5, -78.9, 1.3, 1, 0, .65); b.wall(78, -78.8, .8, .9, 0, .5);
  const crossingFloor = [], crossingColors = [];
  for (const [a, c, d, color] of [
    [[70.8, -75.7], [74.6, -77.4], [71.5, -80.8], 0x503467],
    [[74.6, -77.4], [78.9, -76.2], [77.8, -81.6], 0x594076],
    [[71.5, -80.8], [74.6, -77.4], [75.2, -83.7], 0x44305f],
    [[74.6, -77.4], [77.8, -81.6], [75.2, -83.7], 0x65447d],
  ]) triangle(crossingFloor, crossingColors, [a[0], .052, a[1]], [c[0], .052, c[1]], [d[0], .052, d[1]], color);
  if(!b.prop('CrossingPaving',0,0,0))triangles(crossingFloor, crossingColors);
  for (const [x, z, seed] of [[32, -58, 31], [38, -73, 33], [55, -59, 35], [55, -75, 37], [66, -70, 39], [69, -89, 41], [84, -69, 43], [90.4, -89, 45]]) {
    crystal(x, 3, z, 5, 7, 5, seed); b.wall(x, z, 3.4, 3.4, 0, 6);
    crystal(x + 1, 8.5, z, 6, 6, 5, seed + 1); lichen(x - .5, 3.5, z + 1, 1.2, seed * 9, .1);
    lichen(x + 1, 9, z, 1.4, seed * 7, -.1);
  }
  for (const [x, z, seed] of [[24, -65, 210], [46, -52, 220], [59, -72, 230], [76, -93, 240]]) lichen(x, 8.6, z, 1.6, seed);
  post(46, 0, -71, 1, .9);
  basket(36, 0, -69, 90, 1.1);
  b.rock(36.8, .65, -68.7, 1, 1.3, .85, 0x8c6854, 22); b.beam([36.8, 1.1, -68.7], [36.8, 1.45, -68.7], .12, 0x694637);
  // Dropped satchel beside the second crossing, with a loose curved strap.
  if(!b.prop('CrossingSatchel',76.85,.052,-78.52,-.12)){
    const bagOutline = new THREE.Shape();
    bagOutline.moveTo(-.39, .03); bagOutline.lineTo(.36, 0); bagOutline.lineTo(.43, .14);
    bagOutline.lineTo(.36, .51); bagOutline.lineTo(.24, .60); bagOutline.lineTo(-.33, .57); bagOutline.lineTo(-.45, .40); bagOutline.closePath();
    const bag = new THREE.Mesh(new THREE.ExtrudeGeometry(bagOutline, { depth: .43, bevelEnabled: true, bevelSize: .045, bevelThickness: .04, bevelSegments: 1, steps: 1, curveSegments: 2 }), b.mat(0x68473f));
    bag.position.set(76.85, .052, -78.52); bag.rotation.y = -.12; bag.scale.setScalar(.58); b.group.add(bag);
    const flap = [], flapColor = [];
    triangle(flap, flapColor, [76.85, .62, -79.2], [77.7, .56, -79.12], [77.68, .25, -78.65], 0x986047);
    triangle(flap, flapColor, [76.85, .62, -79.2], [77.68, .25, -78.65], [76.92, .31, -78.65], 0x83503f);
    const flapMesh = triangles(flap, flapColor);
    flapMesh.geometry.translate(-77.3, 0, 79); flapMesh.geometry.scale(.58, .58, .58); flapMesh.geometry.translate(76.85, .052, -78.4);
    b.box(76.734, .313, -78.214, .087, .104, .029, C.gold, -.3);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(.48, .035, 4, 12, Math.PI * 1.7), b.mat(0x795141));
    strap.rotation.x = Math.PI / 2; strap.position.set(76.56, .072, -78.284); strap.scale.setScalar(.58); b.group.add(strap);
  }
  b.box(72.3, .11, -79.15, 1.7, .22, 1.7, 0x533568); b.floor(72.3, -79.15, 1.7, 1.7, .22);
  for (const [x, z, s] of [[72.1, -79.4, .8], [72.5, -78.8, .56]]) {
    b.rock(x, .22 + .43 * s, z, .9 * s, 1.06 * s, .8 * s, 0x9b7256, 331);
    b.cyl(x, .22 + .94 * s, z, .09 * s, .14 * s, .19 * s, 5, 0x644633);
    b.wall(x, z, .6 * s, .6 * s, .22, .9 * s);
  }
  b.enemy('bandit', 74.8, -78.6, { y: 0 });
  b.enemy('bandit', 47.8, -74.4, { y: 0 });
  b.enemy('bandit', 58.2, -72.4, { y: 0 });
  b.enemy('bandit', 50.3, -68.4, { y: 0 });
  b.person('greg', 77.7, -80.3, Math.PI + .3, { y: .18, name: 'Greg at the crossing', action: 'restrain', line: 'Behind you, Kyra!' });
  b.person('ghost', 76.85, -80.6, Math.PI - .25, { y: .18, name: 'Ghost at the crossing', action: 'recoil', line: 'That was not part of the arrangement.' });
  b.note(77.15, -78.3, 'A dropped bag', 'A satchel lies in the dark between the crossings. Above it, the last honey-coloured globe makes the shadows seem deeper.');
  b.note(46, -61, 'First crossing', 'The busy thoroughfare is behind you. This fork leads to another crossing, farther from the farm workers and their lamps.');
  b.mark('tavern', 'Fungus thoroughfare', 0, 25, 0, { frame: 4, pitch: .10, distance: 3.3, shoulder: .04 });
  b.mark('tavern-inside', 'Inside the fungus tavern', tx, tz + .5, 0, { pitch: -.04, distance: 2.5 });
  b.mark('farm-bridge', 'Upper freight bridge', -7, bridgeZ, -Math.PI / 2, { y: bridgeY, pitch: -.06, distance: 3 });
  b.mark('east-farms', 'Eastern growing chambers', 38, 12, 0, { pitch: .06, distance: 3.2 });
  b.mark('west-farms', 'Western harvest chambers', -39, -30, 0, { pitch: .06, distance: 3.2 });
  b.mark('first-crossing', 'First cavern crossing', 42, -60, -.55, { pitch: .05, distance: 3.2 });
  b.mark('crossing', 'Crossing of the caves', 74.1, -76.7, 0, { frame: 5, pitch: -.015, distance: 1.88, shoulder: .72 });
}
