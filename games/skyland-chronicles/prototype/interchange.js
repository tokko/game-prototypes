import * as THREE from 'three';

const C = { stone: 0x4c247d, light: 0x8150b0, dark: 0x26143f, edge: 0xb179d2, gold: 0xf3b65d, cyan: 0x64f5ef, amber: 0xffc14e };

function mesh(b, geometry, color) {
  const m = new THREE.Mesh(geometry, typeof color === 'number' ? b.mat(color) : color);
  b.group.add(m);
  return m;
}

function ring(b, x, y, z, radius, thickness, color, start = 0, arc = Math.PI * 2) {
  const m = mesh(b, new THREE.TorusGeometry(radius, thickness, 4, 32, arc), color);
  m.rotation.x = Math.PI / 2;
  m.rotation.z = start;
  m.position.set(x, y, z);
  return m;
}

function arrow(b, x, y, z, up, color, scale = .68) {
  const s = new THREE.Shape();
  s.moveTo(-.12, -.38); s.lineTo(.12, -.38); s.lineTo(.12, .07);
  s.lineTo(.36, .07); s.lineTo(0, .45); s.lineTo(-.36, .07); s.lineTo(-.12, .07); s.closePath();
  const m = mesh(b, new THREE.ShapeGeometry(s), b.lit(color));
  m.position.set(x, y, z);
  m.scale.setScalar(scale);
  if (!up) m.rotation.z = Math.PI;
  return m;
}

function pillar(b, x, z, height) {
  b.cyl(x, .18, z, .83, 1, .36, 6, C.stone);
  b.cyl(x, height / 2, z, .38, .68, height, 6, C.light);
  b.cyl(x, height - .25, z, .92, .4, .5, 6, C.edge);
  b.cyl(x, 1.7, z, .61, .61, .12, 6, C.gold);
  for (const dx of [-.38, .38]) {
    b.beam([x + dx, .65, z + .38], [x + dx * .65, height - .7, z + .3], .10, C.edge, 5);
  }
  b.cyl(x, height - .65, z, .61, .49, .15, 6, C.gold);
  b.wall(x, z, 1.15, 1.15, 0, height);
}

function arch(b, x1, x2, z, spring = 5, crown = 8.5, quiet = false) {
  const mid = (x1 + x2) / 2;
  const points = [[x1, spring, z], [x1 + (mid - x1) * .12, spring + (crown - spring) * .43, z], [x1 + (mid - x1) * .46, spring + (crown - spring) * .79, z], [mid, crown, z], [x2 - (x2 - mid) * .46, spring + (crown - spring) * .79, z], [x2 - (x2 - mid) * .12, spring + (crown - spring) * .43, z], [x2, spring, z]];
  for (let k = 1; k < points.length; k++) {
    b.beam(points[k - 1], points[k], .48, quiet ? 0x432165 : k % 2 ? C.light : C.stone, 5);
    const front = p => [p[0], p[1] - .15, p[2] + .42];
    b.beam(front(points[k - 1]), front(points[k]), quiet ? .055 : .095, quiet ? 0x61407f : C.edge, 4);
  }
  b.rock(mid, crown - .13, z + .38, .65, .9, .4, quiet ? 0x77516e : C.gold, 5);
}

function lantern(b, x, y, z, size = 1) {
  b.cyl(x, y, z, .31 * size, .24 * size, .62 * size, 6, b.lit(0xffc66b));
  b.cyl(x, y + .42 * size, z, .11 * size, .36 * size, .25 * size, 6, C.gold);
  b.cyl(x, y - .43 * size, z, .28 * size, .07 * size, .25 * size, 6, C.gold);
  for (let n = 0; n < 6; n++) {
    const a = n * Math.PI / 3, dx = Math.cos(a) * .28 * size, dz = Math.sin(a) * .28 * size;
    b.beam([x + dx, y - .32 * size, z + dz], [x + dx, y + .32 * size, z + dz], .025 * size, C.gold, 4);
  }
  b.glow(x, y, z, .19 * size, 0xffc66b);
}

function vault(b, left, right, z1, z2, high = false) {
  const mid = (left + right) / 2;
  const sections = [[left, 5.1], [left + (mid - left) * .12, 7], [left + (mid - left) * .46, 8.6], [mid, 9.5], [right - (right - mid) * .46, 8.6], [right - (right - mid) * .12, 7], [right, 5.1]];
  for (let k = 1; k < sections.length; k++) {
    const [xa, rawA] = sections[k - 1], [xb, rawB] = sections[k];
    const ya = rawA + (high ? 2.5 : 0), yb = rawB + (high ? 2.5 : 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([xa, ya, z1, xb, yb, z1, xb, yb, z2, xa, ya, z1, xb, yb, z2, xa, ya, z2], 3));
    g.computeVertexNormals();
    mesh(b, g, high ? 0x35204f : k % 2 ? C.stone : 0x60308e);
  }
  for (const x of [left, right]) {
    b.beam([x, high ? 7.6 : 5.1, z1], [mid, high ? 11.9 : 9.4, (z1 + z2) / 2], high ? .09 : .16, high ? 0x553775 : C.edge, 5);
    b.beam([x, high ? 7.6 : 5.1, z2], [mid, high ? 11.9 : 9.4, (z1 + z2) / 2], high ? .09 : .16, high ? 0x553775 : C.edge, 5);
  }
}

function gallery(b, i) {
  b.box(-6, 5.02, 42, 25.8, .5, 3, C.stone);
  b.floor(-6, 42, 25.8, 3, 5.27);
  b.wall(-6, 42, 25.8, 3, 4.77, .5);
  for (let n = 0; n < 22; n++) {
    const x1 = -18.9 + n * 25.8 / 22, x2 = -18.9 + (n + 1) * 25.8 / 22;
    const z1 = 43.5 - .55 * Math.sin(n * Math.PI / 22), z2 = 43.5 - .55 * Math.sin((n + 1) * Math.PI / 22);
    const silhouetteBay = (x1 > -8 && x1 < -3.5) || x1 > 3.2;
    if (!silhouetteBay) {
      b.beam([x1, 6.35, z1], [x2, 6.35, z2], .065, 0xb77c42, 4);
      b.beam([x1, 5.28, z1], [x2, 5.28, z2], .09, C.light, 4);
      b.cyl(x1, 5.83, z1, .08, .14, 1, 5, C.light);
    }
    b.wall((x1 + x2) / 2, (z1 + z2) / 2, x2 - x1, .22, 5.27, 1.13);
  }
  // Side access from the first north switchback, with no jump or rail crossing.
  b.ramp(6.4, 42, 7.6, 42, 2, 5.27, 5.5);
  const bridge = b.box(7, 5.24, 42, 1.3, .28, 2, C.stone);
  bridge.rotation.z = Math.atan2(.23, 1.2);
  b.wall(7, 42, 1.2, 2, 4.9, .2);
  for (const z of [40.95, 43.05]) {
    b.beam([6.4, 6.32, z], [7.6, 6.55, z], .075, C.gold, 4);
    b.wall(7, z, 1.2, .15, 5.27, 1.2);
  }
  for (const x of [-16.5, -11, -5.5, 0, 4.7]) {
    const silhouetteBay = x === -5.5 || x === 4.7;
    for (const dx of [-1.65, 1.65]) b.box(x + dx, 7.72, 40.45, 1, 5, .9, 0x291735);
    b.box(x, 9.91, 40.45, 4.3, .62, .9, 0x291735);
    b.box(x, 5.42, 40.45, 4.3, .3, .9, 0x291735);
    b.wall(x, 40.7, 4.3, .4, 5.27, 5);
    const s = new THREE.Shape();
    s.moveTo(-1.12, 0); s.lineTo(1.12, 0); s.lineTo(1.12, 2.35); s.lineTo(.64, 3.05); s.lineTo(0, 3.7); s.lineTo(-.64, 3.05); s.lineTo(-1.12, 2.35); s.closePath();
    const paneShape = s.clone();
    const outline = s.getPoints().slice(0, -1);
    const opening = outline.map(p => new THREE.Vector2(p.x * .87, p.y * .91 + .09));
    s.holes.push(new THREE.Path([...opening].reverse()));
    const frame = mesh(b, new THREE.ShapeGeometry(s), silhouetteBay ? 0x493151 : 0x987048);
    frame.position.set(x, 5.6, 40.94);
    const recess = [];
    for (let n = 0; n < outline.length; n++) {
      const a = outline[n], c = outline[(n + 1) % outline.length];
      const p = [a.x * .87, a.y * .91 + .09, .94], q = [c.x * .87, c.y * .91 + .09, .94];
      const r = [c.x * .78, c.y * .85 + .09, .32], t = [a.x * .78, a.y * .85 + .09, .32];
      recess.push(...p, ...q, ...r, ...p, ...r, ...t);
    }
    const revealGeometry = new THREE.BufferGeometry();
    revealGeometry.setAttribute('position', new THREE.Float32BufferAttribute(recess, 3));
    revealGeometry.computeVertexNormals();
    const reveal = mesh(b, revealGeometry, 0x55305e); reveal.position.set(x, 5.6, 40);
    const pane = mesh(b, new THREE.ShapeGeometry(paneShape), silhouetteBay ? b.mat(0x21162c) : b.lit(0xbd824d));
    pane.position.set(x, 5.69, 40.32); pane.scale.set(.78, .85, 1);
    if (!silhouetteBay) {
      b.box(x, 7.1, 41, .12, 2.9, .08, C.light);
      b.box(x, 6.53, 41, 2, .10, .08, C.light);
      b.beam([x - .93, 7.87, 41], [x, 8.9, 41], .055, C.light, 4);
      b.beam([x + .93, 7.87, 41], [x, 8.9, 41], .055, C.light, 4);
    }
    b.box(x, 5.63, 41, 2.55, .18, .35, silhouetteBay ? 0x493151 : C.gold);
    if (x !== 0) {
      b.beam([x, 4.75, 42], [x, 3.75, 42], .025, C.gold, 4);
      lantern(b, x, 3.45, 42, .65);
    }
  }
  for (const [left, right] of [[-19, -13.8], [-13.8, -8.6], [-8.6, -3.4], [-3.4, 1.8], [1.8, 6.9]]) {
    arch(b, left, right, 39.9, 2.7, 4.75, true);
    b.cyl(left, 1.75, 39.9, .25, .42, 3.5, 6, 0x452661);
    b.wall(left, 39.9, .7, .7, 0, 3.5);
  }
  b.person('lady', -10, 42.3, .7, { y: 5.27, action: 'watch', variant: i + 2 });
  b.person('clerk', -.5, 42.3, -.4, { y: 5.27, action: 'watch', variant: i });
}

function magicAccents(b, x, up) {
  const color = new THREE.Color(up ? C.amber : C.cyan);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .32, depthWrite: false });
  for (const side of [-1, 1]) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x + side * .85, .12, 57.15),
      new THREE.Vector3(x + side * .56, 2.8, 57.35),
      new THREE.Vector3(x + side * .95, 5.35, 57.15));
    const geometry = new THREE.TubeGeometry(curve, 18, .025, 5, false);
    const positions = geometry.getAttribute('position'), colors = [];
    for (let n = 0; n < positions.count; n++) {
      const fade = .04 + .4 * (1 - positions.getY(n) / 5.5) ** 2;
      colors.push(color.r * fade, color.g * fade, color.b * fade);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    mesh(b, geometry, material);
  }
  const sparkMaterial = b.lit(up ? 0xf2bc76 : 0x8be4dd);
  const sparks = [];
  for (let n = 0; n < 6; n++) {
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(.025, 0), sparkMaterial);
    b.moving.add(spark); sparks.push(spark);
  }
  b.animate(time => {
    for (let n = 0; n < sparks.length; n++) {
      const phase = (time * .38 + n * .79) % 4.9;
      const y = .2 + (up ? phase : 4.9 - phase), angle = n * 2.4 + time * .1;
      sparks[n].position.set(x + Math.cos(angle) * 1.33, y, 57 + Math.sin(angle) * 1.33);
      sparks[n].scale.setScalar(.45 + Math.sin(y / 5.3 * Math.PI) * .55);
    }
  });
}

function collarSector(b, x, start, arc, count, height = .96, art = true) {
  const vertices = [];
  const point = (angle, radius, y) => [x + Math.cos(angle) * radius, y, 57 + Math.sin(angle) * radius];
  const quad = (a, c, d, e) => vertices.push(...a, ...c, ...d, ...a, ...d, ...e);
  for (let n = 0; n < count; n++) {
    const a = start + arc * n / count, c = start + arc * (n + 1) / count;
    const radius = 2.21 - .17 * height / .96;
    const ab = point(a, 2.21, 0), at = point(a, radius, height), cb = point(c, 2.21, 0), ct = point(c, radius, height);
    const ai = point(a, 1.9, height), ci = point(c, 1.9, height), al = point(a, 1.9, 0), cl = point(c, 1.9, 0);
    if(art){
      quad(ab, at, ct, cb); quad(at, ai, ci, ct); quad(al, cl, ci, ai);
      if (n === 0) quad(ab, al, ai, at);
      if (n === count - 1) quad(cb, ct, ci, cl);
    }
    const mid = (a + c) / 2;
    if (height > .3) b.wall(x + Math.cos(mid) * 2.04, 57 + Math.sin(mid) * 2.04, .28, .28, 0, height);
  }
  if(!art)return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  mesh(b, geometry, 0x4d286f);
}

function shaft(b, x, up, i) {
  const tint = up ? C.amber : C.cyan;
  const finish=up?'Amber':'Cyan';
  const collar=b.prop('ChuteCollar'+finish,x,0,57);
  // The transport prompt is reachable from the south approach before the solid sill.
  const start = Math.PI / 2 + .44, arc = Math.PI * 2 - .88;
  collarSector(b, x, start, arc, 40,.96,!collar);
  collarSector(b, x, Math.PI / 2 - .44, .88, 8, .82,!collar);
  if(!collar){
    ring(b, x, .96, 57, 2.04, .065, C.gold, start, arc);
    ring(b, x, .82, 57, 2.0648, .055, C.gold, Math.PI / 2 - .44, .88);
    for (const angle of [Math.PI / 2 - .44, Math.PI / 2 + .44]) {
      b.beam([x + Math.cos(angle) * 2.0648, .82, 57 + Math.sin(angle) * 2.0648], [x + Math.cos(angle) * 2.04, .96, 57 + Math.sin(angle) * 2.04], .04, C.gold, 4);
    }
    ring(b, x, .045, 57, 2.21, .045, C.gold);
    arrow(b, x, .43, 59.23, up, tint, .78);
  }
  for (const y of (i === 0 ? [5.8, 7.5] : [5.8, 10.5, 16, 21.3])) {
    if(y===5.8&&b.prop('ChuteCrown'+finish,x,y,57))continue;
    ring(b, x, y, 57, 1.98, .10, C.gold);
    ring(b, x, y - .12, 57, 1.94, .035, b.lit(tint));
  }
  if (up) {
    for (let n = 0; n < 3; n++) {
      const xx = x + (n - 1) * .39;
      b.beam([xx, .12, 57], [x + (n - 1) * .19, 2.92, 57], .026, b.lit(0xf4bc6c), 5);
    }
  } else {
    for (const [y, r] of [[1.33, 1.1], [1.82, 1.32]]) ring(b, x, y, 57, r, .027, b.lit(tint));
  }
  magicAccents(b, x, up);
}

function apertureEdges(b) {
  // Fill the rectangular deck cut around the two round transport apertures.
  for (let row = 0; row < 28; row++) {
    const za = 54.9 + row * .15, zb = za + .15, z = (za + zb) / 2;
    const near = za <= 57 && zb >= 57 ? 0 : Math.min(Math.abs(za - 57), Math.abs(zb - 57));
    const r = Math.sqrt(Math.max(0, 1.9 ** 2 - near ** 2));
    const strips = [[-4.5, -2.4 - r], [-2.4 + r, 2.4 - r], [2.4 + r, 4.5]];
    for (const [a, c] of strips) {
      b.box((a + c) / 2, -.09, z, c - a, .18, .15, C.stone);
      b.floor((a + c) / 2, z, c - a, .15, 0);
    }
  }
}

function joinedFooting(b) {
  // A low saddle follows both drums instead of leaving a rectangular loose step.
  const vertices = [], rows = 32, start = 55.35, end = 58.95;
  const halfWidth = z => 2.4 - Math.sqrt(2.21 ** 2 - (z - 57) ** 2) + .035;
  const height = z => .09 + .09 * Math.sin((z - start) / (end - start) * Math.PI);
  const quad = (a, c, d, e) => vertices.push(...a, ...c, ...d, ...a, ...d, ...e);
  for (let n = 0; n < rows; n++) {
    const za = start + (end - start) * n / rows, zb = start + (end - start) * (n + 1) / rows;
    const wa = halfWidth(za), wb = halfWidth(zb), ya = height(za), yb = height(zb);
    quad([-wa, ya, za], [-wb, yb, zb], [wb, yb, zb], [wa, ya, za]);
    quad([-wa, 0, za], [-wb, 0, zb], [-wb, yb, zb], [-wa, ya, za]);
    quad([wa, 0, za], [wa, ya, za], [wb, yb, zb], [wb, 0, zb]);
    b.floor(0, (za + zb) / 2, Math.min(wa, wb) * 2, zb - za, Math.max(ya, yb));
  }
  for (const z of [start, end]) {
    const w = halfWidth(z), y = height(z);
    if (z === start) quad([-w, 0, z], [-w, y, z], [w, y, z], [w, 0, z]);
    else quad([-w, 0, z], [w, 0, z], [w, y, z], [-w, y, z]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  mesh(b, geometry, 0x4d286f);
}

function sideBays(b) {
  // Upper masonry closes the hall silhouette; the lower side passages stay open.
  for (const side of [-1, 1]) {
    const x = side * 19.65;
    for (const z of [42, 50, 58]) {
      b.box(x, 8.5, z, .6, 8, 8, 0x342044);
      b.wall(x, z, .6, 8, 4.5, 8);
      const shape = new THREE.Shape();
      shape.moveTo(-2.2, 0); shape.lineTo(2.2, 0); shape.lineTo(2.2, 3.2);
      shape.quadraticCurveTo(2.1, 4.5, 0, 5.3); shape.quadraticCurveTo(-2.1, 4.5, -2.2, 3.2); shape.closePath();
      const border = mesh(b, new THREE.ShapeGeometry(shape), 0x76506f);
      border.position.set(x - side * .36, 5.1, z); border.rotation.y = -side * Math.PI / 2;
      const inset = mesh(b, new THREE.ShapeGeometry(shape), b.lit(z === 50 ? 0x9a633e : 0x78503b));
      inset.position.set(x - side * .38, 5.4, z); inset.rotation.y = -side * Math.PI / 2; inset.scale.set(.78, .87, 1);
      b.box(x - side * .5, 7.4, z, .16, 4.2, .16, C.stone);
      b.box(x - side * .5, 6.8, z, .18, .16, 3.7, C.stone);
      b.box(x - side * .6, 5.12, z, .65, .28, 5, C.light);
      for (const dz of [-3.6, 3.6]) {
        b.cyl(x - side * .45, 5.15, z + dz, .25, .48, 10.3, 6, 0x563265);
        b.wall(x - side * .45, z + dz, .7, .7, 0, 10.3);
      }
      lantern(b, x - side * .85, 4.5, z, .8);
    }
  }
  for (const z of [36.5, 39]) {
    for (const [left, right] of [[-19, -6.5], [6.8, 19]]) {
      vault(b, left, right, z, z + 2.5, true);
      arch(b, left, right, z, 7.6, 12, true);
    }
  }
  for (const x of [-12.7, 12.9]) {
    b.box(x, 6.7, 36.3, 12.1, 10.6, .6, 0x302039);
    arch(b, x - 4.7, x + 4.7, 36.8, 5.2, 10.6, true);
    for (const dx of [-2.7, 0, 2.7]) {
      b.box(x + dx, 6.8, 36.66, 1.65, 5.4, .08, b.lit(0x98603d));
      b.box(x + dx, 6.5, 36.74, .10, 5.8, .10, C.stone);
    }
  }
}

function landing(b, z, y, depth = 4) {
  b.box(13, y - .18, z, 12, .36, depth, C.stone);
  b.floor(13, z, 12, depth, y);
}

function stairwell(b, i) {
  if (i === 4) {
    b.box(13, -.18, 53, 12, .36, 26, C.stone);
    b.floor(13, 53, 12, 26, 0);
  }
  landing(b, 64, 0);
  b.box(8.7, -.18, 62.2, 7.4, .36, 3.6, C.stone);
  b.floor(8.7, 62.2, 7.4, 3.6, 0);
  for (const x of [7.2, 18.8]) {
    b.box(x, -.25, 53, .4, .5, 26, C.light);
    b.box(x, .025, 53, .44, .05, 26, C.gold);
  }
  b.box(13, -.27, 65.85, 12, .54, .3, C.light);
  b.box(13, .025, 65.85, 12, .05, .18, C.gold);
  for (let f = 0; f < 4; f++) {
    const north = f % 2 === 0;
    const x1 = f === 0 ? 7.4 : f === 1 ? 9.3 : north ? 9.8 : 16.2, x2 = f === 0 ? 16.7 : f === 1 ? 16.2 : x1;
    const z1 = f === 0 ? 61 : north ? 62 : 44, z2 = north ? 44 : 62;
    const y1 = f * 5.5, y2 = (f + 1) * 5.5;
    const width = f < 2 ? 4 : 4.6;
    b.ramp(x1, z1, x2, z2, width, y1, y2);
    const dx = x2 - x1, dz = z2 - z1, run = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
    const soffit = b.box((x1 + x2) / 2, (y1 + y2) / 2 - .24, (z1 + z2) / 2, width, .3, Math.hypot(run, 5.5), 0x43265f);
    soffit.rotation.set(-Math.atan2(5.5, run), yaw, 0, 'YXZ');
    const n = 36;
    const treadDepth = run / n;
    for (let t = 0; t < n; t++) {
      const u = (t + .5) / n, x = x1 + dx * u, z = z1 + dz * u, y = y1 + (y2 - y1) * u;
      b.box(x, y - .13, z, width, .26, treadDepth + .012, f === 0 ? 0x78509b : 0x553773, yaw);
      b.box(x - dx / run * treadDepth * .47, y + .004, z - dz / run * treadDepth * .47, width, .022, .035, f === 0 ? C.edge : 0x846095, yaw);
    }
    for (const side of [-1, 1]) {
      const ox = dz / run * (width / 2 + .1) * side, oz = -dx / run * (width / 2 + .1) * side, nearSide = ox < 0;
      b.beam([x1 + ox, y1 + 1.07, z1 + oz], [x2 + ox, y2 + 1.07, z2 + oz], .10, nearSide ? 0x795b77 : f === 0 ? C.gold : 0x9d7954, 4);
      b.beam([x1 + ox, y1 + .14, z1 + oz], [x2 + ox, y2 + .14, z2 + oz], .28, C.stone, 4);
      for (let k = 0; k <= 18; k++) {
        const u = k / 18, y = y1 + 5.5 * u, x = x1 + dx * u + ox, z = z1 + dz * u + oz;
        b.cyl(x, y + .55, z, .13, .19, .9, 5, C.light);
        b.wall(x, z, .22 + Math.abs(dx) / 18, .22 + Math.abs(dz) / 18, y, 1.12);
      }
      b.cyl(x1 + ox, y1 + .55, z1 + oz, .24, .33, 1.1, 6, C.light);
      b.cyl(x1 + ox, y1 + 1.12, z1 + oz, .3, .3, .12, 6, C.gold);
      b.rock(x1 + ox, y1 + 1.4, z1 + oz, .34, .48, .34, C.edge, 7);
    }
    const balcony = f === 0;
    landing(b, north ? 42 : 64, y2);
    if (balcony) {
      // The short cap catches both corners of the diagonal flight at the square landing.
      for (const x of [9.3, 16.7]) {
        b.box(x, 5.32, 44, 4.1, .36, 2, C.stone);
        b.floor(x, 44, 4.1, 2, 5.5);
      }
      b.box(13, 5.12, 43.96, 12, .7, .28, C.stone);
      b.box(13, 5.44, 44, 12, .08, .3, C.gold);
      b.beam([11.6, 6.57, 44], [14.3, 6.57, 44], .10, C.gold, 4);
      b.wall(12.95, 44, 2.7, .2, 5.5, 1.14);
      for (const x of [11.6, 12.95, 14.3]) b.cyl(x, 6.02, 44, .11, .16, 1, 5, C.light);
      for (const x of [7.4, 18.6]) {
        b.cyl(x, 2.5, 43.2, .28, .5, 5, 6, C.stone);
        b.wall(x, 43.2, .7, .7, 0, 5);
      }
      arch(b, 7.4, 18.6, 43.2, 2.6, 4.85, true);
    }
    for (const xx of [7.12, 18.88]) {
      const z = north ? 42 : 64;
      const galleryOpening = f === 0 && xx < 8;
      const spans = galleryOpening ? [[40.1, 40.8], [43.2, 43.9]] : [[z - 1.9, z + 1.9]];
      for (const [za, zb] of spans) {
        b.beam([xx, y2 + 1.07, za], [xx, y2 + 1.07, zb], .075, C.gold, 4);
        b.wall(xx, (za + zb) / 2, .24, zb - za, y2, 1.12);
      }
      const posts = balcony ? (galleryOpening ? [40.2, 43.4] : [40.2, 42, 43.8]) : [z - 1.8, z, z + 1.8];
      for (const zz of posts) b.box(xx, y2 + .5, zz, .16, 1, .16, C.light);
    }
    const outerZ = north ? 40.12 : 65.88;
    // At the top, the entire south edge exits onto the next deck.
    if (f !== 3) {
      b.beam([7.2, y2 + 1.07, outerZ], [18.8, y2 + 1.07, outerZ], .09, C.gold, 4);
      b.wall(13, outerZ, 12, .24, y2, 1.12);
      for (let xx = 7.4; xx < 19; xx += 1.4) b.box(xx, y2 + .5, outerZ, .16, 1, .16, C.light);
    }
    lantern(b, 13, y2 + 2.5, north ? 41 : 65, .9);
  }
  b.person('porter', 11.12, 54.2, -.5, { y: 2.2, action: 'idle', variant: i + 2, path: [[11.12, 54.2], [13.445, 49.95]] });
  b.person('clerk', 12.5, 42.8, Math.PI, { y: 5.5, action: 'watch', variant: i });
  b.person('gentleman', 15.4, 43, Math.PI / 2, { y: 5.5, action: 'watch', variant: i + 1 });
  // Top threshold overlaps the solid deck south of the rectangular opening.
  b.box(13, 21.84, 66.25, 12, .32, .5, C.stone);
  b.floor(13, 66.25, 12, .5, 22);
}

function bench(b, x, z) {
  b.box(x, .52, z, 3, .24, .8, 0x8c467e);
  b.box(x, 1.08, z - .36, 3, .85, .18, C.light);
  b.box(x, 1.53, z - .36, 3.1, .09, .24, C.gold);
  for (const dx of [-1.25, 1.25]) b.cyl(x + dx, .38, z, .17, .27, .76, 5, C.stone);
  b.wall(x, z, 3, .8, 0, 1.5);
}

function tram(b) {
  const x = -13.8;
  const firstMesh = b.group.children.length;
  // A short terminating spur, separate from the main east-west Skyway at z=78.
  b.box(x, .03, 46, 5.1, .06, 17, C.dark);
  for (const dx of [-1.45, 1.45]) {
    b.box(x + dx, .12, 46, .17, .09, 17, b.lit(C.cyan));
    b.box(x + dx, .17, 46, .055, .025, 17, b.lit(0xc5ffff));
  }
  const profile = new THREE.Shape();
  profile.moveTo(-1.55, .55); profile.lineTo(1.55, .55); profile.lineTo(1.98, 1.14);
  profile.lineTo(1.8, 2.7); profile.lineTo(1.3, 3.05); profile.lineTo(-1.3, 3.05);
  profile.lineTo(-1.8, 2.7); profile.lineTo(-1.98, 1.14); profile.closePath();
  const hull = new THREE.ExtrudeGeometry(profile, { depth: 7.1, bevelEnabled: false, steps: 1 });
  const positions = hull.getAttribute('position');
  for (let n = 0; n < positions.count; n++) {
    if (positions.getZ(n) > 7) positions.setZ(n, 7.1 - Math.max(0, positions.getY(n) - 1.14) * .35);
  }
  hull.computeVertexNormals();
  const body = mesh(b, hull, C.stone);
  body.position.set(x, 0, 43.9);
  b.box(x, 2.94, 47, 2.7, .23, 6.7, C.light);
  for (const dx of [-1.77, 1.77]) {
    b.beam([x + dx, 1.48, 44], [x + dx, 1.48, 50.8], .065, C.gold, 4);
    b.beam([x + dx, 2.68, 44], [x + dx, 2.68, 50.4], .075, C.light, 4);
  }
  const surround = b.box(x, 2.05, 50.79, 3.43, 1.43, .19, C.dark);
  surround.rotation.x = -.35;
  const nose = b.box(x, 2.05, 50.9, 2.96, 1.15, .08, b.lit(0xe4ac68));
  nose.rotation.x = -.35;
  b.beam([x - 1.67, 1.45, 51.01], [x - 1.67, 2.82, 50.55], .13, C.light, 4);
  b.beam([x + 1.67, 1.45, 51.01], [x + 1.67, 2.82, 50.55], .13, C.light, 4);
  b.box(x, 1.62, 51.05, 3.2, .13, .14, C.gold);
  b.box(x, 1.35, 51.51, 1.25, .22, .08, b.lit(C.amber));
  for (const dx of [-1.23, 1.23]) {
    b.box(x + dx, 1.1, 51.07, .5, .25, .07, b.lit(0xffdf9a));
    b.glow(x + dx, 1.1, 51.11, .13, 0xffd280);
  }
  for (const side of [-1, 1]) for (let z = 44.6; z < 50; z += 1.3) {
    b.box(x + side * 1.93, 2.05, z, .035, 1.15, 1.05, b.lit(0xe2a365));
  }
  // Cant the short spur away from the viewer to expose the individual side panes.
  const transform = new THREE.Matrix4().makeTranslation(x, 0, 50)
    .multiply(new THREE.Matrix4().makeRotationY(-.48))
    .multiply(new THREE.Matrix4().makeTranslation(-x, 0, -50));
  for (const part of b.group.children.slice(firstMesh)) part.applyMatrix4(transform);
  b.wall(-12.6, 47.5, 7.1, 8.6, 0, 3.8);
  const portal = x + 1.6;
  for (const xx of [portal - 3.3, portal + 3.3]) pillar(b, xx, 43.1, 5);
  arch(b, portal - 3.3, portal + 3.3, 43.1, 4, 6.1);
  b.box(portal, 2.4, 42.8, 5.3, 4.8, .2, C.dark);
  b.wall(portal, 42.8, 5.3, .2, 0, 4.8);
}

export function buildInterchange(b, i) {
  apertureEdges(b);
  shaft(b, -2.4, false, i);
  shaft(b, 2.4, true, i);
  joinedFooting(b);
  if (i >= 1) stairwell(b, i);

  // Open arcades frame the shafts without closing the north road or side aisles.
  const height = i === 0 ? 7.9 : 9.5;
  for (const z of [39, 51, 63]) {
    const openStairApproach = i !== 0 && z === 63;
    for (const x of (openStairApproach ? [-19, -6.5] : [-19, -6.5, 6.5])) pillar(b, x, z, height);
    const rearVault = i !== 0 && z < 63;
    arch(b, -19, -6.5, z, rearVault ? 7.6 : 5.1, rearVault ? 12 : height, rearVault);
    if (!openStairApproach) arch(b, -6.5, 6.5, z, i === 0 ? 5.1 : 7.6, i === 0 ? height : 12, i !== 0);
    for (const x of (i === 0 ? [-12.7, 0] : [-12.7])) {
      b.beam([x, height - .1, z], [x, 5.6, z], .035, C.gold, 4);
      lantern(b, x, 5.35, z, 1.35);
    }
  }
  if (i === 0) {
    // Surface pavilion: pitched roof, open on every side.
    const roof = new THREE.BufferGeometry();
    roof.setAttribute('position', new THREE.Float32BufferAttribute([
      -20, 8, 36, 7, 8, 36, -6.5, 11.6, 36,
      -20, 8, 66, -6.5, 11.6, 66, 7, 8, 66,
      -20, 8, 36, -6.5, 11.6, 36, -20, 8, 66,
      -20, 8, 66, -6.5, 11.6, 36, -6.5, 11.6, 66,
      -6.5, 11.6, 36, 7, 8, 36, 7, 8, 66,
      -6.5, 11.6, 36, 7, 8, 66, -6.5, 11.6, 66,
    ], 3));
    roof.computeVertexNormals();
    const material = b.mat(C.stone).clone(); material.side = THREE.DoubleSide;
    mesh(b, roof, material);
    b.beam([-6.5, 11.6, 36.2], [-6.5, 11.6, 65.8], .16, C.gold, 5);
  } else {
    sideBays(b);
    for (const z of [39, 43, 47]) {
      vault(b, -19, -6.5, z, z + 4, true);
      vault(b, -6.5, 6.5, z, z + 4, true);
      if (z > 39) {
        arch(b, -19, -6.5, z, 7.6, 12, true);
        arch(b, -6.5, 6.5, z, 7.6, 12, true);
      }
    }
    for (const z of [51, 55, 59]) {
      vault(b, -19, -6.5, z, z + 4);
      if (z > 51) arch(b, -19, -6.5, z, 5.1, 9.5, true);
    }
    gallery(b, i);
    for (const x of [-5.7, 5.7]) {
      b.beam([x, 6.8, 54], [x, 4.6, 54], .025, C.gold, 4);
      lantern(b, x, 4.3, 54, 1.05);
    }
  }
  bench(b, -13.1, 64);
  bench(b, -13.1, 69);
  for (const [x, z] of [[-17.5, 58], [-8, 69], [4.8, 70]]) {
    b.cyl(x, .4, z, .55, .4, .8, 6, C.stone);
    b.rock(x, 1.05, z, .9, 1.1, .9, 0x746b9b, 3);
  }
  b.person('clerk', -8.4, 54.2, -.8, { variant: i, action: 'watch' });
  b.person('porter', -17.3, 61.2, .5, { variant: i + 2, action: 'carry' });
  b.person('gentleman', -13.8, 64.2, Math.PI, { variant: i + 1, action: 'sit', y: .1 });
  b.person('lady', -11.8, 67, -1.5, { variant: i });
  b.person('porter', -9.3, 59.2, .8, { variant: i + 1, action: 'idle', path: [[-9.3, 59.2], [-9.3, 61]] });
  b.person('clerk', 5.3, 62.4, -.8, { variant: i + 2, action: 'carry', path: [[5.3, 62.4], [5.3, 65.2]] });
  if (i === 1) {
    tram(b);
    b.mark('chutes', 'Skyway interchange', -1.05, 64.5, .1, { frame: 3, shoulder: 1.74, distance: 3.4, pitch: 0 });
    b.note(-5, 63, 'Paired chutes', 'Turquoise rings carry passengers down. Amber streams lift them to the deck above.');
    // Flush platform connection leaves the main track and train to the rail owner.
    b.box(0, -.12, 72.5, 38, .24, 3, C.stone);
    b.floor(0, 72.5, 38, 3, 0);
    b.box(0, .018, 73.75, 38, .035, .14, C.gold);
    b.person('worker', -17, 54.8, 2.3, { action: 'watch', variant: 2 });
    b.person('gentleman', -12.6, 57.1, 1.8, { action: 'watch', variant: 3 });
    b.person('clerk', -7, 72, .6, { action: 'watch', variant: 3 });
    b.person('lady', 3.8, 72.5, -.8, { action: 'watch', variant: 1 });
    b.person('porter', -10.7, 71.8, 1.3, { action: 'carry', variant: 4 });
  }
}
