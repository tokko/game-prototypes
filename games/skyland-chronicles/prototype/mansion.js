import * as THREE from 'three';

// Local origin is the crown-deck mansion origin, world [-78, 0, -53].
export function buildMansion(b) {
  const architecture=b.prop('MansionArchitecture',0,0,0);
  const c = {
    wall: 0x180e37, shadow: 0x130c28, stone: 0x2e2469,
    edge: 0x68428c, pale: 0xa784cc, gold: 0xc48e45,
    tile: 0x2e275e, darkTile: 0x1e1b45, wood: 0x493449,
    plum: 0x892359, violet: 0xae62ef, amber: 0xffc267,
  };
  const slab = (x, z, w, d, y, color = c.stone) => {
    b.box(x, y - .18, z, w, .36, d, color);
    b.floor(x, z, w, d, y);
  };
  const solid = (x, z, w, d, y, h, color = c.wall) => {
    b.box(x, y + h / 2, z, w, h, d, color);
    b.wall(x, z, w, d, y, h);
  };
  function triangle(a, d, e, color, luminous = true) {
    const g = new THREE.BufferGeometry();
    // Both windings keep the inset crystal visible from either side.
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...d, ...e, ...e, ...d, ...a], 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, luminous ? b.lit(color) : b.mat(color));
    b.group.add(mesh);
    return mesh;
  }
  function arch(x, z, base, width, height, side = false) {
    if(architecture)return;
    const p = (u, v, inset = 0) => side ? [x + inset, base + v, z + u] : [x + u, base + v, z + inset];
    const outline = [[-width / 2, 0], [-width / 2, height * .58], [-width * .34, height * .82],
      [0, height], [width * .34, height * .82], [width / 2, height * .58], [width / 2, 0]];
    for (let i = 0; i < outline.length - 1; i++) {
      b.beam(p(...outline[i]), p(...outline[i + 1]), .24, c.stone, 5);
      const a = outline[i], q = outline[i + 1];
      b.beam(p(a[0] * .92, a[1] * .96, .025), p(q[0] * .92, q[1] * .96, .025), .065, c.edge, 4);
    }
    // Narrow amber lancets brighten the recess while leaving its dark gothic silhouette.
    for (const sign of [-1, 1]) {
      const center = sign * width * .17, half = width * .12;
      const low = height * .05, mid = height * .38, high = height * .69;
      const l = p(center - half, low, -.04), r = p(center + half, low, -.04);
      const a = p(center - half, mid, -.04), q = p(center + half, mid, -.04);
      const tip = p(center, high, -.04);
      triangle(l, r, a, 0xf6a752); triangle(r, q, a, 0xe9a06a);
      triangle(a, q, tip, 0x9c5d6e);
      b.beam(p(center - half, low), p(center - half, mid), .065, c.gold, 4);
      b.beam(p(center + half, low), p(center + half, mid), .065, c.gold, 4);
    }
  }
  function railing(x1, z1, x2, z2, y1, y2 = y1, height = 1) {
    if(architecture)return;
    const length = Math.hypot(x2 - x1, z2 - z1);
    b.beam([x1, y1 + 1.12 * height, z1], [x2, y2 + 1.12 * height, z2], .2, c.edge, 4);
    b.beam([x1, y1 + 1.24 * height, z1], [x2, y2 + 1.24 * height, z2], .045, 0xbc8cd1, 4);
    b.beam([x1, y1 + .19 * height, z1], [x2, y2 + .19 * height, z2], .2, c.stone, 4);
    const n = Math.max(1, Math.ceil(length / .78));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t, y = y1 + (y2 - y1) * t;
      b.box(x, y + .62 * height, z, .3, .93 * height, .3, c.stone);
      b.cyl(x, y + .9 * height, z, .23, .16, .22 * height, 4, c.edge);
    }
  }
  function stairs(x1, z1, x2, z2, width, y1, y2, count) {
    const dx = x2 - x1, dz = z2 - z1;
    const run = Math.hypot(dx, dz), step = run / count;
    const horizontal = Math.abs(dx) > Math.abs(dz);
    const clearance = .4 + Math.abs(y2 - y1) / run * .32;
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count, top = y1 + (y2 - y1) * (i + 1) / count;
      const x = x1 + dx * t, z = z1 + dz * t;
      if (top > clearance) b.wall(x, z, horizontal ? step : width - .12,
        horizontal ? width - .12 : step, 0, top - clearance);
      if(architecture)continue;
      b.box(x, top / 2, z, horizontal ? step + .025 : width, top,
        horizontal ? width : step + .025, i % 2 ? c.stone : c.tile);
      // Put the narrow glow on the descending lip, not halfway across each tread.
      b.box(x - dx / count * .48, top + .012, z - dz / count * .48,
        horizontal ? .025 : width, .018, horizontal ? width : .025, b.lit(0x74549f));
      if (!horizontal && x1 === 0) {
        b.box(x, top + .027, z, 2.45, .026, step + .025, 0x3e286b);
      }
    }
    b.ramp(x1, z1, x2, z2, width, y1, y2);
  }
  function crate(x, z, size = 1.3, y = 0, cloth = false, rich = false) {
    solid(x, z, size, size, y, size, rich ? 0x38235d : c.wood);
    const trim = rich ? .075 : .15;
    for (const s of [-1, 1]) {
      b.box(x + s * (size / 2 - .09), y + size / 2, z + size / 2 + .025,
        trim, size, .08, c.gold);
      b.box(x, y + size / 2 + s * (size / 2 - .08), z + size / 2 + .04,
        size, trim, .1, c.gold);
    }
    b.beam([x - size * .4, y + .1, z + size / 2 + .08],
      [x + size * .4, y + size - .1, z + size / 2 + .08], rich ? .04 : .065, c.edge, 4);
    if (rich) {
      const front = z + size / 2 + .055;
      triangle([x - size / 2, y + .14, front], [x + size / 2, y + size - .14, front],
        [x + size / 2, y + .14, front], 0x513277, false);
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
        b.box(x + dx * (size / 2 - .065), y + size / 2, z + dz * (size / 2 - .065),
          .08, size + .08, .08, 0xd69b53);
      }
      for (const h of [y + .07, y + size - .04]) {
        for (const sign of [-1, 1]) {
          b.box(x, h, z + sign * size / 2, size + .08, .085, .08, 0xd69b53);
          b.box(x + sign * size / 2, h, z, .08, .085, size + .08, 0xd69b53);
        }
      }
    }
    if (cloth && rich) {
      const f = z + size / 2 + .14, top = y + size + .06;
      b.box(x + .1, top, z, size * .62, .06, size + .18, 0x9f254c);
      triangle([x - size * .21, top, f], [x + size * .41, top, f],
        [x + size * .22, y + .12, f + .1], 0xb32c50, false);
      triangle([x - size * .21, top, f], [x + size * .22, y + .12, f + .1],
        [x - size * .19, y + size * .33, f + .07], 0x6d173e, false);
      triangle([x - size * .2, top, f], [x + .1, top + .09, f - .4],
        [x + size * .41, top, f], 0xd44868, false);
    } else if (cloth) {
      b.box(x + .15, y + size + .035, z, size * .5, .06, size + .12, c.plum);
      b.box(x + .15, y + size * .62, z + size / 2 + .09, size * .5, size * .75, .06, c.plum);
    }
  }
  function pointedNiche(x, z, base, width = 2, height = 3.1, side = 0) {
    if(architecture){
      b.glow(side?x+.24:x,base+.62,side?z:z+.24,.2016,0xffc35d);
      return;
    }
    const points = [[-width / 2, 0], [width / 2, 0], [width / 2, height * .64],
      [width * .28, height * .86], [0, height], [-width * .28, height * .86], [-width / 2, height * .64]];
    const p = points.map(([u, v]) => side ? [x, base + v, z + u] : [x + u, base + v, z]);
    const center = [x, base + height * .5, z];
    for (let i = 0; i < p.length; i++) {
      triangle(center, p[i], p[(i + 1) % p.length], i < 3 ? 0x754a64 : 0x53335f);
      b.beam(p[i], p[(i + 1) % p.length], .12, c.edge, 4);
    }
    b.lamp(side ? x + .24 : x, base + .62, side ? z : z + .24, .72);
  }
  function fanlight(x, z, y, radius, rise) {
    if(architecture)return;
    // Three broad pointed lights sit inside one continuous monumental stone crown.
    for (const [offset, width, height] of [[-7.9, 7.3, 3.95], [0, 8.2, rise], [7.9, 7.3, 3.95]]) {
      const cx = x + offset;
      const points = [[-width / 2, 0], [-width * .48, height * .38],
        [-width * .29, height * .76], [0, height], [width * .29, height * .76],
        [width * .48, height * .38], [width / 2, 0]];
      const origin = [cx, y - .12, z + .04];
      const hues = [0x8150bb, 0xb276e0, 0x9160c9, 0xb481e3, 0x8255bc, 0xa16bd1];
      for (let i = 0; i < points.length - 1; i++) {
        const p = [cx + points[i][0], y + points[i][1], z];
        const q = [cx + points[i + 1][0], y + points[i + 1][1], z];
        triangle(origin, p, q, hues[i]);
        b.beam(p, q, .31, c.stone, 5);
      }
      b.beam([cx - width / 2, y, z], [cx + width / 2, y, z], .24, c.stone, 4);
    }
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 12, d = (i + 1) * Math.PI / 12;
      const p = [x + Math.cos(a) * radius, y + Math.sin(a) * rise + .32, z - .12];
      const q = [x + Math.cos(d) * radius, y + Math.sin(d) * rise + .32, z - .12];
      b.beam(p, q, .36, c.stone, 5);
    }
  }

  // Street threshold and working room precede the processional hall.
  slab(0, 0, 40, 45, 0, c.darkTile);
  if(!architecture)for (let x = -18; x <= 18; x += 3) {
    for (let z = -12; z <= 21; z += 3) {
      b.box(x, .012, z, 3, .024, 3, ((x + z) / 3) % 2 ? c.tile : c.darkTile);
    }
  }
  // Large violet diamonds read as one paved plane rather than pale fragmented facets.
  if(!architecture)for (let ix = -7; ix <= 7; ix++) {
    for (let iz = 0; iz <= 8; iz++) {
      if ((ix + iz) % 2 !== 0) continue;
      b.box(ix * 1.5, .04, 4 + iz * 1.5, 2.115, .032, 2.115,
        iz % 2 ? 0x38276f : 0x211c4f, Math.PI / 4);
    }
  }
  solid(-20, 0, .7, 45, 0, 13.8);
  solid(20, 0, .7, 45, 0, 13.8);
  for (const side of [-1, 1]) {
    solid(side * 11.6, 21.3, 16.8, .7, 0, 10.6);
    solid(side * 10.6, 14.5, 14.8, .6, 0, 5.8);
    b.box(side * 3.6, 2.8, 21.3, .45, 5.6, 1.15, c.edge);
    b.lamp(side * 4.2, 4.5, 22.05, 1.4);
    // Brass-edged long tables, bowls, scales, and loose crystals.
    const tx = side * 10.6;
    solid(tx, 18.1, 10.8, 1.6, 0, 1.05, c.wood);
    b.box(tx, 1.08, 18.1, 11, .13, 1.8, c.gold);
    b.box(tx, 1.16, 18.1, 10.8, .06, 1.65, c.plum);
    for (let j = 0; j < 5; j++) {
      const x = tx - 4.2 + j * 2.1;
      b.cyl(x, 1.27, 18.1, .34, .2, .22, 8, 0x9e91b0);
      b.rock(x, 1.48, 18.1, .36, .34, .32, c.violet, j + 31);
      b.box(x + .5, 1.23, 18.4, .45, .06, .48, 0xcbbca8);
    }
    b.lamp(tx, 3.9, 18, 1.3);
  }
  b.note(-5, 19.5, 'Stardust production', 'Long worktables, bowls and crystals fill the cartel workshop. The split stairs rise beyond it.');
  // At the arrival camera these cases occupy the lower left and right margins.
  crate(-4.05, 6.0, 1.25, 0, true, true);
  crate(-4.4, 5.65, .78, 1.25, true, true);
  crate(4.35, 5.6, 1.3, 0, true, true);
  crate(4.7, 5.25, .86, 1.3, false, true);
  triangle([-4.4, .08, 6.9], [-3.6, .08, 6.75], [-3.35, .065, 7.65], 0x9e294b, false);
  triangle([-4.4, .08, 6.9], [-3.35, .065, 7.65], [-4.25, .065, 7.4], 0x611b38, false);
  triangle([-4.15, 1.34, 6.1], [-3.43, 1.34, 6.1], [-2.95, 1.16, 6.7], 0xcc3c61, false);
  triangle([-4.15, 1.34, 6.1], [-2.95, 1.16, 6.7], [-3.8, 1.29, 6.72], 0xa7284a, false);
  triangle([-3.8, 1.29, 6.72], [-2.95, 1.16, 6.7], [-3.08, .16, 6.95], 0xb83254, false);
  triangle([-3.8, 1.29, 6.72], [-3.08, .16, 6.95], [-3.72, .37, 6.98], 0x741d3b, false);

  // Hall: the broad flight rises to a half landing, then divides left and right.
  stairs(0, 4, 0, .5, 7.2, 0, 3.4, 12);
  slab(0, -1, 7.2, 3, 3.4);
  railing(-3.6, 4, -3.6, .5, 0, 3.4, .78);
  railing(3.6, 4, 3.6, .5, 0, 3.4, .78);
  railing(-3.6, -2.5, 3.6, -2.5, 3.4, 3.4, .4);
  // The short center balustrade frames the musketeer; 1.75m passages remain at both ends.
  railing(-1.85, .5, 1.85, .5, 3.4, 3.4, .66);
  b.wall(0, .5, 3.7, .2, 3.4, .82);
  solid(0, -1, 7.05, 2.85, 0, 3.1, c.shadow);
  for (const side of [-1, 1]) for (const [z, y] of [[4.05, 0], [.5, 3.4]]) {
    if(architecture)b.wall(side*3.6,z,.52,.52,y,1.12);
    else{
      solid(side * 3.6, z, .52, .52, y, 1.12, c.stone);
      b.box(side * 3.6, y + .09, z, .72, .18, .72, c.edge);
      b.box(side * 3.6, y + 1.13, z, .68, .18, .68, c.edge);
    }
  }
  // A quiet, tall recess backs the center actor without crossing either side route.
  solid(-.45, -3.25, 2.8, .4, 0, 7.25, c.wall);
  arch(-.45, -3.01, 3.55, 2.45, 3.65);
  triangle([-1.32, 3.9, -2.99], [.42, 3.9, -2.99], [-1.32, 6.45, -2.99], 0xd89554);
  triangle([.42, 3.9, -2.99], [.42, 6.45, -2.99], [-1.32, 6.45, -2.99], 0xc28651);
  triangle([-1.32, 6.45, -2.99], [.42, 6.45, -2.99], [-.45, 7.1, -2.99], 0x9b624c);
  for (const side of [-1, 1]) {
    stairs(side * 3.6, -1, side * 6.3, -1, 3, 3.4, 4.55, 9);
    railing(side * 3.6, .5, side * 6.3, .5, 3.4, 4.55, .56);
    railing(side * 3.6, -2.5, side * 6.3, -2.5, 3.4, 4.55);
    slab(side * 6.9, -1, 1.8, 3, 4.55);
    stairs(side * 7.8, -1, side * 11, -1, 3, 4.55, 6.2, 8);
    railing(side * 7.8, .5, side * 11, .5, 4.55, 6.2, .56);
    railing(side * 7.8, -2.5, side * 11, -2.5, 4.55, 6.2, .64);
    slab(side * 12, -1, 2, 3, 6.2);
    railing(side * 11, .5, side * 13, .5, 6.2, 6.2, .56);
    // The lower ambush platforms connect to the upper office gallery by rear flights.
    stairs(side * 7.6, -2.5, side * 7.6, -9.3, 2.8, 4.55, 6.2, 12);
    railing(side * 6.2, -2.5, side * 6.2, -9.3, 4.55, 6.2);
    // A continuous projecting cornice follows both flights and their intermediate landing.
    if(!architecture)for (const [a, d, ya, yd] of [[3.6, 6.3, 3.4, 4.55], [6.3, 7.8, 4.55, 4.55], [7.8, 11, 4.55, 6.2], [11, 13, 6.2, 6.2]]) {
      b.beam([side * a, ya - .22, .62], [side * d, yd - .22, .62], .25, c.edge, 4);
      b.beam([side * a, ya - .48, .6], [side * d, yd - .48, .6], .18, c.stone, 4);
    }
    // Triangular cut-stone spandrels emphasize the upward split, not a box wall.
    const front = .54;
    triangle([side * 3.6, 3.12, front], [side * 6.3, 4.28, front], [side * 6.3, .3, front], 0x302255, false);
    triangle([side * 3.6, 3.12, front], [side * 6.3, .3, front], [side * 3.6, .3, front], 0x211a40, false);
    for (let j = 0; j < 2; j++) {
      const x = side * (4.15 + j * 1.4);
      arch(x, .62, .3, 1.05, 2.5 + j * .45);
    }
    // Tall lower wall bays remain visible beside the narrower central stair.
    solid(side * 7.7, -2.9, 3.3, .35, 0, 4.45, 0x1d1037);
    arch(side * 7.7, -2.65, .25, 2.8, 4.05);
    slab(side * 11.4, -7.5, 3.2, 10, 6.2, 0x443650);
    slab(side * 11.4, 3.25, 3.2, 5.5, 6.2, 0x443650);
    railing(side * 9.8, -9.1, side * 9.8, -2.8, 6.2);
    railing(side * 9.8, .8, side * 9.8, 6, 6.2);
    railing(side * 9.8, 6, side * 13, 6, 6.2);
    b.wall(side * 9.8, -5.95, .18, 6.3, 6.2, 1.12);
    b.wall(side * 9.8, 3.4, .18, 5.2, 6.2, 1.12);
    b.wall(side * 11.4, 6, 3.2, .18, 6.2, 1.12);
    // Short front balcony rail gives the shooter a clear grounded silhouette.
    railing(side * 6.3, .5, side * 7.8, .5, 4.55, 4.55, .56);
    b.wall(side * 7.05, .5, 1.5, .18, 4.55, .72);
    solid(side * 9.35, -5.2, .25, 5.8, 4.55, 7.1);
    arch(side * 9.2, -5.2, 4.65, 5.2, 6.8, true);
    const wx = side * 9.18;
    triangle([wx, 6, -6.5], [wx, 6, -4.7], [wx, 9.7, -6.5], 0xe9aa58);
    triangle([wx, 6, -4.7], [wx, 9.7, -4.7], [wx, 9.7, -6.5], 0xd8954f);
    triangle([wx, 9.7, -6.5], [wx, 9.7, -4.7], [wx, 11, -5.6], 0xb4784f);
    for (const z of [-11, -6, 1, 7, 12]) {
      if(architecture)b.wall(side*13.4,z,.75,.75,0,11.1);
      else{
        solid(side * 13.4, z, .75, .75, 0, 11.1, c.stone);
        b.box(side * 13.4, .3, z, 1.15, .6, 1.15, c.edge);
        b.box(side * 13.4, 6.05, z, 1.1, .35, 1.1, c.edge);
      }
      b.beam([side * 13.4, 9.6, z], [side * 12, 12.5, z], .2, c.stone, 4);
      b.beam([side * 12, 12.5, z], [side * 9, 15.2, z], .18, c.stone, 4);
      if (z !== -6) {
        pointedNiche(side * 19.6, z, 1, 2.1, 3.6, 1);
        pointedNiche(side * 19.6, z, 7, 2.1, 3.6, 1);
      }
    }
    for (const z of [-8.7, -2.5, 3.7, 9.5]) {
      arch(side * 13.45, z, 6.35, 5.1, 5.9, true);
      arch(side * 19.53, z, .25, 4.7, 5.5, true);
    }
    b.beam([side * 4.8, 13.4, 5.4], [side * 4.8, 3.35, 5.4], .045, c.gold);
    if(architecture)b.glow(side*4.8,3,5.4,.35,0xffc35d);
    else b.lamp(side * 4.8, 3, 5.4, 1.25);
    b.beam([side * 8, 13, -7], [side * 8, 8.6, -7], .04, c.gold);
    if(architecture)b.glow(side*8,8.2,-7,.336,0xffc35d);
    else b.lamp(side * 8, 8.2, -7, 1.2);
    crate(side * 7.2, 9.5, 1.8, 0, true);
    crate(side * 8.9, 7.8, 1.35);
    crate(side * 9.1, 9.8, 1.35);
    crate(side * 9.1, 9.8, 1.25, 1.35);
  }
  // Back gallery and high, jewel-like fanlights dominate the northward view.
  slab(0, -10.8, 26, 3.4, 6.2);
  railing(-5.2, -9.1, 5.2, -9.1, 6.2);
  b.wall(0, -9.1, 10.4, .18, 6.2, 1.12);
  solid(0, -12.6, 26, .6, 0, 6.05, c.shadow);
  for (const side of [-1, 1]) {
    solid(side * 8.2, -12.6, 9.6, .6, 6.2, 7.6);
    for (const x of [5, 8.1, 11.2]) arch(side * x, -12.2, 6.35, 2.5, 4.1);
    // Open double doors retain a clear central office entrance.
    b.box(side * 3.35, 8, -13.6, .24, 3.6, 2.4, c.wood, side * .17);
    b.box(side * 3.38, 8, -12.5, .1, 3.5, .1, c.gold);
  }
  solid(0, -12.6, 6.8, .6, 8.55, 2.3, c.stone);
  arch(0, -12.23, 8.65, 3.2, 2.1);
  // Three large pointed fanlights share the continuous crown above the connected galleries.
  fanlight(0, -10.25, 10.65, 12.5, 5.1);
  triangle([-4, 15.45, -10.25], [0, 15.75, -10.25], [0, 16.08, -6.5], 0x8453bd);
  triangle([0, 15.75, -10.25], [4, 15.45, -10.25], [0, 16.08, -6.5], 0xa06bd5);
  // Bronze spike crown: open facets and hanging jewels, with no solid chandelier plate.
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, q = (i + 1) * Math.PI / 5;
    const x = Math.cos(a) * 1.55, z = 2 + Math.sin(a) * .8;
    b.beam([x, 13.2, z], [Math.cos(q) * 1.55, 13.2, 2 + Math.sin(q) * .8], .075, c.gold, 5);
    b.cyl(x, 13.65, z, 0, .13, 1, 5, c.gold);
    b.cyl(x, 12.75, z, .17, 0, .8, 5, b.lit(i % 2 ? 0x9762c6 : 0xbd8ce6));
    if (i % 2 === 0) b.beam([x, 13.2, z], [0, 15.8, 2], .04, c.gold, 4);
  }
  // Continuous vaulted shell joins every wall top; no sky strips above the galleries.
  const vault = [[-20.35, 13.8], [-13.4, 13.8], [-9, 15.2], [0, 16.35],
    [9, 15.2], [13.4, 13.8], [20.35, 13.8]];
  const bays = [-17.8, -12.6, -6, 1, 7, 14.5, 21.7];
  for (let i = 0; i < vault.length - 1; i++) {
    const [x, y] = vault[i], [xx, yy] = vault[i + 1];
    for (let j = 0; j < bays.length - 1; j++) {
      const z = bays[j], zz = bays[j + 1];
      triangle([x, y, z], [xx, yy, z], [xx, yy, zz], (i + j) % 2 ? 0x190f31 : 0x23133e, false);
      triangle([x, y, z], [xx, yy, zz], [x, y, zz], (i + j) % 2 ? 0x2d194b : 0x211338, false);
    }
    // North and south pediments fill the space between the flat wall and vault.
    for (const z of [-12.7, 21.4]) {
      triangle([x, 10.85, z], [xx, 10.85, z], [xx, yy, z], 0x3e245e, false);
      triangle([x, 10.85, z], [xx, yy, z], [x, y, z], 0x4c2c6e, false);
    }
  }
  if(!architecture)for (const z of [-11, -4, 3, 10]) {
    for (let i = 1; i < vault.length - 2; i++) {
      b.beam([vault[i][0], vault[i][1] - .12, z],
        [vault[i + 1][0], vault[i + 1][1] - .12, z], .22, c.edge, 5);
    }
  }

  // Office is entered from the rear gallery. Its north window is open geometry.
  slab(0, -15.1, 26, 5.2, 6.2);
  solid(-13.1, -15.1, .35, 5.2, 6.2, 4.7);
  solid(13.1, -15.1, .35, 5.2, 6.2, 4.7);
  for (const side of [-1, 1]) solid(side * 16.65, -17.8, 6.6, .6, 3.5, 10.3);
  solid(-9, -17.8, 8.2, .45, 6.2, 4.8);
  solid(9, -17.8, 8.2, .45, 6.2, 4.8);
  solid(0, -17.8, 9.8, .45, 6.2, .8);
  solid(0, -17.8, 9.8, .45, 10.5, .5);
  // Amber transom closes the high blue slit seen through the office doors.
  // The lower window remains clear for the courtyard view from inside the office.
  b.box(0, 9.55, -17.8, 9.8, 1.9, .12, c.wall);
  for (const x of [-3.1, 0, 3.1]) arch(x, -17.69, 8.67, 2.5, 1.72);
  for (const x of [-4.9, 4.9]) b.box(x, 8.8, -17.8, .25, 3.5, .65, c.gold);
  b.box(0, 7.03, -17.8, 10.2, .12, .7, c.gold);
  // Furniture is off the centerline so the fountain remains visible on approach.
  solid(-8.1, -15.3, 4.1, 1.5, 6.2, 1, c.wood);
  b.box(-8.1, 7.27, -15.3, 4.25, .14, 1.65, c.gold);
  b.box(-8, 7.36, -15.2, .85, .06, .6, 0xcbbca8);
  b.lamp(-9.4, 7.7, -15.3, .7);
  for (const x of [7.6, 10.6]) {
    solid(x, -16.8, 2.3, .6, 6.2, 3.3, c.wood);
    for (let j = 0; j < 3; j++) {
      b.box(x, 6.65 + j * .9, -16.4, 2.15, .1, .72, c.gold);
      for (let k = 0; k < 6; k++) b.box(x - .83 + k * .32, 6.94 + j * .9, -16.65,
        .22, .45 + (k % 2) * .12, .35, k % 2 ? c.plum : c.edge);
    }
  }
  b.note(-7, -14.1, 'The cartel office', 'The open double doors lead to a window over the courtyard. Ford waits beside the silent fountain.', 6.2);

  // Unroofed north courtyard; both ground-level side aisles lead here.
  solid(0, -22.6, 40, .5, 0, 1.6, c.stone);
  b.box(0, 1.65, -22.6, 40, .13, .7, c.gold);
  b.cyl(0, .14, -20.3, 2.3, 2.45, .28, 12, c.edge);
  b.cyl(0, .31, -20.3, 1.94, 1.94, .08, 12, c.shadow);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, x = Math.cos(a) * 2.1, z = -20.3 + Math.sin(a) * 2.1;
    b.box(x, .48, z, 1.13, .6, .34, c.stone, -a + Math.PI / 2);
  }
  b.wall(0, -20.3, 4.35, 4.35, 0, .75);
  b.cyl(0, .95, -20.3, .32, .55, 1.5, 8, c.pale);
  b.cyl(0, 1.6, -20.3, 1.05, .3, .3, 10, c.edge);
  b.cyl(0, 1.78, -20.3, .83, .83, .06, 10, c.shadow);
  b.rock(.3, .42, -20.3, .5, .3, .45, c.edge, 14);
  for (const x of [-17, 17]) {
    b.lamp(x, 3, -20, 1.2);
    b.beam([x, 0, -20], [x, 3.6, -20], .09, c.gold);
    crate(x, -15.3, 1.2);
  }
  b.person('ford', 4.1, -20.3, Math.PI / 2, {
    name: 'Detective Ford', action: 'watch',
    line: 'The fountain has been dry for years. Keep the captives in sight.',
  });
  b.person('anton', -5.2, -20.3, -Math.PI / 2, {
    name: 'Anton', action: 'watch', line: 'The stardust is still on the tables.',
  });
  b.person('raynard', 7.2, -20.5, .5, {
    name: 'Raynard', action: 'idle', line: 'All this crystal, and not a drop of water.',
  });
  b.person('guard', -7.3, -21.2, -.8, { action: 'watch', variant: 1 });
  // Gallery figures are stationary people. Combatants occupy the open ground hall.
  b.person('musketeer', -6.5, -.65, -2.39, { y: 4.55, action: 'fight', variant: 1, scale: 1.28 });
  b.person('musketeer', 6.5, -.65, 2.55, { y: 4.55, action: 'fight', variant: 3, scale: 1.28 });
  b.person('musketeer', -.4, -.3, -2.95, { y: 3.4, action: 'fight', variant: 1, scale: 1.28 });
  b.enemy('bandit', -2.3, 18.8, { y: 0 });
  b.enemy('bandit', 2.3, 18.8, { y: 0 });
  b.mark('mansion', 'Stardust mansion', 1.1, 7.5, 0,
    { frame: 6, pitch: .13, distance: 2.85, shoulder: -1.05 });
  b.mark('mansion-office', 'The courtyard window', 0, -16.8, 0,
    { y: 6.2, pitch: -.65, distance: 1.3 });
  b.note(3, -18.5, 'The silent fountain', 'Ford and the captives wait beneath the office window. The raid ends here, before the walk to the Skyway.');
}
