import * as THREE from 'three';

const C = { stone: 0x342455, dark: 0x211c3a, purple: 0x654382, edge: 0x8760a0, gold: 0xc98d55, cyan: 0x59efed, teal: 0x217c91, cloth: 0x8479bb, warm: 0xffc777 };

function ring(b, x, y, z, radius, color, tube = .1) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 5, 24), color?.isMaterial ? color : b.mat(color));
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  b.group.add(mesh);
  return mesh;
}

function pool(b, x, z, size, color, y = .025) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(size, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .115, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  b.group.add(mesh);
}

function crystal(b, x, y, z, radius, height, color) {
  b.cyl(x, y + height * .37, z, radius, radius * .55, height * .74, 5, color);
  b.cyl(x, y + height * .87, z, 0, radius, height * .26, 5, color);
}

function lichen(b, x, y, z, seed = 0) {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + seed;
    const r = .3 + (i % 3) * .42;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    b.beam([x, y, z], [px, y + .25 + i * .12, pz], .055, 0x227e8d);
    b.rock(px, y + .3 + i * .12, pz, .9 + i * .08, .15, .66, b.lit(i % 2 ? 0x2d9caa : 0x50cbbb), i + seed + 1);
  }
  b.glow(x, y + .8, z, .13, C.cyan);
  pool(b, x, z, 3.1, C.cyan);
}

function rail(b, x1, z1, x2, z2, y = 0, color = C.gold) {
  const distance = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.ceil(distance / 2.5);
  for (let i = 0; i <= n; i++) {
    const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n;
    b.cyl(x, y + .58, z, .1, .16, 1.16, 5, C.purple);
  }
  b.beam([x1, y + 1.15, z1], [x2, y + 1.15, z2], .095, color);
  b.beam([x1, y + .42, z1], [x2, y + .42, z2], .055, C.purple);
  b.wall((x1 + x2) / 2, (z1 + z2) / 2, Math.max(.22, Math.abs(x2 - x1)), Math.max(.22, Math.abs(z2 - z1)), y, 1.2);
}

function arch(b, x, z, width, height, depth = 1.6, template) {
  const built = template && b.prop(template, x, 0, z);
  for (const s of [-1, 1]) {
    b.wall(x + s * width / 2, z, 1.4, depth, 0, height * .58);
    if (built) continue;
    b.box(x + s * width / 2, height * .29, z, 1.4, height * .58, depth, C.purple);
    b.beam([x + s * width / 2, height * .58, z], [x + s * width * .28, height * .88, z], .8, C.purple, 5);
    b.beam([x + s * width * .28, height * .88, z], [x, height, z], .8, C.edge, 5);
    b.beam([x + s * (width / 2 - .8), height * .58, z + depth * .51], [x + s * width * .25, height * .84, z + depth * .51], .065, C.gold);
  }
}

function cavern(b, width, north) {
  // A continuous opaque lid and perimeter stop the lower districts reading as outdoor plazas.
  b.box(0, 19.5, (north + 35) / 2, width * 2 + 8, 1, 35 - north + 8, C.dark);
  b.box(0, 9.5, north - 2, width * 2 + 8, 19, 5, C.dark);
  b.wall(0, north - 2, width * 2 + 8, 5, 0, 20);
  for (const s of [-1, 1]) {
    b.box(s * (width + 1), 9, (north + 36) / 2, 4, 18, 38 - north, C.dark);
    b.wall(s * (width + 1), (north + 36) / 2, 4, 38 - north, 0, 20);
    for (let z = north + 6; z < 35; z += 13) {
      b.rock(s * (width - 1), 8, z, 8, 18, 15, z % 2 ? C.stone : C.purple, Math.abs(z) + 10);
      b.rock(s * (width - 10), 17, z, 24, 5, 16, C.stone, Math.abs(z) + 33);
      lichen(b, s * (width - 5), .1, z + 2, Math.abs(z));
    }
  }
  for (let z = north + 8; z < 35; z += 19) {
    for (let x = -width + 12; x < width; x += 22) {
      b.rock(x, 17.8, z, 27, 4, 24, (x + z) % 3 ? C.stone : 0x453261, Math.abs(x * 3 + z) + 1);
      if (Math.abs(x) > 12) b.cyl(x + 3, 14.8, z, 1.1, 0, 4.1, 5, C.purple);
    }
  }
  // Backlit side niches suggest further inhabited caverns beyond the walkable district.
  for (let x = -width + 12; x < width; x += 18) {
    b.box(x, 4, north + .6, 6, 6.5, .15, 0x171629);
    arch(b, x, north + 1, 6.6, 8, 1);
    b.lamp(x, 4.8, north + 1.4, .75);
  }
}

function hall(b, x, z, width, depth, color, template) {
  const built = b.prop(template, x, 0, z);
  for (const s of [-1, 1]) {
    b.wall(x + s * width / 2, z, 1, depth, 0, 10);
    b.wall(x + s * (width / 4 + 2.5), z + depth / 2, width / 2 - 5, 1, 0, 10);
    if (!built) {
      b.box(x + s * width / 2, 4.8, z, 1, 9.6, depth, color);
      b.box(x + s * (width / 4 + 2.5), 4.5, z + depth / 2, width / 2 - 5, 9, 1, color);
    }
  }
  b.wall(x, z - depth / 2, width, 1, 0, 10);
  if (built) {
    for (const side of [-1, 1]) b.wall(x + side * 5, z + depth / 2 + .3, 1.4, 1, 0, 9 * .58);
  } else {
    b.box(x, 10.1, z, width + 1, .8, depth + 1, C.stone);
    b.box(x, 4.8, z - depth / 2, width, 9.6, 1, color);
    arch(b, x, z + depth / 2 + .3, 10, 9, 1);
  }
  b.box(x, .025, z, width - 1, .05, depth - 1, 0x49385e);
  b.lamp(x, 6.7, z + 3, 1.4);
  pool(b, x, z + 3, 7, C.warm);
}

function crate(b, x, z, y = 0, size = 1.3) {
  b.box(x, y + size / 2, z, size, size, size, 0x65506c);
  for (const d of [-.35, .35]) b.box(x + d * size, y + size / 2, z, .08, size + .04, size + .04, C.gold);
  b.wall(x, z, size, size, y, size);
}

function loom(b, x, z, variant, moving) {
  b.wall(x, z, 5, 4.2, 0, 3.6);
  if (!b.prop('WorksCrystalLoom', x, 0, z)) {
    b.box(x, .35, z, 5, .7, 4.2, C.dark);
    for (const s of [-1, 1]) {
      b.box(x + s * 2.2, 1.9, z, .3, 3.2, 4, C.gold);
      b.beam([x + s * 2.2, 3.6, z - 1.8], [x + s * 2.2, 3.6, z + 1.8], .18, C.purple);
    }
    for (let i = 0; i < 17; i++) {
      const px = x - 1.8 + i * .225;
      b.beam([px, .8, z + 1.7], [px, 3.5, z - 1.65], .025, b.lit(i % 4 ? C.cloth : C.cyan), 3);
    }
  }
  const shuttle = b.box(x, 1.85, z, 4, .13, .22, C.warm);
  b.moving.attach(shuttle);
  moving.push({ mesh: shuttle, y: 1.85, phase: variant, kind: 'shuttle' });
  for (const s of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(.8, .14, 5, 10), b.mat(C.gold));
    wheel.position.set(x + s * 2.65, 1.7, z);
    wheel.rotation.y = Math.PI / 2;
    b.moving.add(wheel);
    moving.push({ mesh: wheel, phase: variant, kind: 'wheel' });
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 2 / 5;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.45, .075, .075), b.mat(C.purple));
      spoke.rotation.z = a;
      wheel.add(spoke);
    }
  }
  b.cyl(x, 1.3, z + 3.4, .6, .6, 2.2, 8, variant % 2 ? C.cloth : 0x72adba);
}

function marketKiosk(b, x, z, yaw, variant) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const point = (u, v) => [x + u * cos + v * sin, z - u * sin + v * cos];
  const box = (u, y, v, w, h, d, color) => {
    const [px, pz] = point(u, v);
    return b.box(px, y, pz, w, h, d, color, yaw);
  };
  const colors = [0x665c8f, 0x346775, 0x714459, 0x5b476f, 0x3c6567];
  box(0, .7, .8, 6.2, 1.4, 1.8, C.stone);
  box(0, 1.43, .8, 6.5, .15, 2.1, C.gold);
  box(0, 2.25, -2, 6.6, 4.5, .28, C.dark);
  box(0, 4.55, -.2, 7.4, .18, 5.3, colors[variant]);
  // The gold-edged scalloped valance and lit shelf make a shop-sized silhouette.
  for (let i = 0; i < 7; i++) {
    box(-3 + i, 4.18, 2.4, .96, .65 + (i % 2) * .22, .12, colors[variant]);
    box(-3 + i, 3.86 - (i % 2) * .11, 2.48, .96, .06, .08, C.gold);
  }
  for (const u of [-3.1, 3.1]) {
    const [px, pz] = point(u, 2);
    b.beam([px,0,pz],[px,4.6,pz],.095,C.gold);
  }
  const rotated = Math.abs(sin) > .5;
  const [cx, cz] = point(0, .8);
  b.wall(cx,cz,rotated?1.8:6.2,rotated?6.2:1.8,0,1.4);
  const [rx, rz] = point(0,-2);
  b.wall(rx,rz,rotated?.28:6.6,rotated?6.6:.28,0,4.5);
  for (const y of [1.9,3.05]) {
    box(0,y,-1.7,5.8,.12,.65,C.purple);
    for (let i=0;i<8;i++) {
      const [px,pz]=point(-2.45+i*.7,-1.6);
      b.cyl(px,y+.25,pz,.16,.22,.46,6,i%3?0x986a8e:b.lit(C.teal));
      b.cyl(px,y+.53,pz,.08,.08,.12,6,C.gold);
    }
  }
  for (let i=0;i<6;i++) {
    const [px,pz]=point(-2.4+i*.94,.8);
    if(variant%2) {
      b.cyl(px,1.8,pz,.28,.28,.6,7,i%2?C.cloth:0x9b7a89);
      ring(b,px,2.12,pz,.28,C.gold,.035);
    } else {
      b.cyl(px,1.6,pz,.33,.28,.14,7,C.gold);
      crystal(b,px,1.67,pz,.21,.4+(i%3)*.25,b.lit(i%2?0x80b9bb:0xc997cc));
    }
  }
  const [lx,lz]=point(-2,1.8);
  b.lamp(lx,3.05,lz,1.2);
  const [sx,sz]=point(0,-.8);
  b.person(variant%2?'vendor':'seller',sx,sz,yaw+Math.PI,{variant:variant+1,line:variant%2?'Thread, lamp oil, and things better left unnamed.':'A small charge remains in each one. Try it before you buy.'});
  const [px,pz]=point(1.3,3.4);
  b.person(variant%2?'artisan':'worker',px,pz,yaw,{variant:variant+2,action:'watch'});
  const [bx,bz]=point(-3.8,-1);
  crate(b,bx,bz,0,1.1);
  pool(b,lx,lz,4.2,C.warm);
}

export function buildWorks(b) {
  const moving = [];
  cavern(b, 73, -86);
  // An amber-lit working street runs directly out of the public hub.
  b.box(0, .018, -17, 12, .035, 102, 0x554266);
  for (let z = 26; z > -80; z -= 13) {
    b.box(0, .04, z, 11.6, .045, .18, C.edge);
    if (z > -49) arch(b, 0, z, 15, 13, 1.2, 'WorksServiceArch');
    b.lamp(0, 10.5, z, 1.1);
    pool(b, 0, z, 5.2, C.warm);
  }
  hall(b, -31, -15, 34, 39, C.purple, 'WorksFilamentHall');
  hall(b, 31, -15, 34, 39, 0x49376c, 'WorksDistributionHall');
  // Crystal-thread mill: real aisles surround six working looms.
  for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) loom(b, -39 + col * 16, -25 + row * 11, row * 2 + col, moving);
  for (let i = 0; i < 5; i++) {
    crate(b, -44 + i * 3.2, -30, 0, 1.4);
    b.cyl(-44 + i * 3.2, 2.4, -30, .45, .45, 1.8, 7, i % 2 ? C.cloth : C.cyan);
  }
  b.person('worker', -31, -11, 0, { action: 'carry', path: [[-31,-11],[-31,-29],[-20,-29],[-20,-11]], variant: 2 });
  b.person('artisan', -36, -4, .8, { line: 'The crystal grows as thread. Keep it warm, keep it moving, and it will bend.', variant: 3 });
  b.person('worker', -28, -24, 1.5, { variant: 4 });
  b.note(-31, 5, 'The filament works', 'Dense crystal builds the city. Drawn into fine filaments, the same magic clothes it.');
  b.mark('factory', 'Crystal-cloth works', -31, 12, 0, { pitch: .08, distance: 3.2 });
  // Magineers' distribution hall, guarded mains and repair benches.
  for (let i = 0; i < 3; i++) {
    const x = 20 + i * 11;
    b.cyl(x, 1, -24, 2.4, 2.8, 2, 8, C.stone);
    crystal(b, x, 2, -24, 1.2, 4.7, b.lit(i === 1 ? 0x87a9f6 : C.teal));
    for (const y of [2.4, 4.6, 6.8]) ring(b, x, y, -24, 2, C.gold, .13);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      b.beam([x + Math.cos(a) * 2, 1, -24 + Math.sin(a) * 2], [x + Math.cos(a) * 2, 7.3, -24 + Math.sin(a) * 2], .16, C.purple);
    }
    b.wall(x, -24, 5, 5, 0, 7.3);
    b.beam([x, 7.6, -24], [x, 7.6, -7], .38, C.dark);
    b.beam([x, 7.65, -24], [x, 7.65, -7], .12, b.lit(C.cyan));
    b.box(x, 1, -7, 6, 2, 2.6, C.stone);
    b.wall(x, -7, 6, 2.6, 0, 2);
    for (let k = 0; k < 5; k++) {
      crystal(b, x - 2 + k, 2.05, -7, .14, .35 + (k % 3) * .2, b.lit(k % 2 ? C.cyan : C.warm));
      b.box(x - 2 + k, 2.06, -6.4, .3, .08, .4, C.gold);
    }
  }
  b.person('mage', 30, -14, 0, { name: 'Distribution Magineer', line: 'The Barrier gets first draw. The looms take what is left. Please leave the capacitor cages shut.' });
  b.person('apprentice', 39, -11, 2.5, { path: [[39,-11],[39,-17],[23,-17],[23,-11]], action: 'carry', variant: 2 });
  b.person('worker', 24, 8, 0, { path: [[24,8],[6,8],[6,22],[24,22]], action: 'carry' });
  b.note(31, 5, 'Distribution centre', 'Protected mains bring power up from the arcane collectors. Every workshop, household and ward takes a share.');
  b.mark('magineers', 'The Magineers’ hall', 31, 12, 0, { pitch: .03 });
  // Overhead conduits lead the eye through a bend into the less respectable rear lanes.
  for (const x of [-10, 10]) {
    b.beam([x, 8, 29], [x, 8, -66], .55, C.dark);
    b.beam([x, 8.3, 29], [x, 8.3, -66], .13, b.lit(C.teal));
    for (let z = 25; z > -70; z -= 8) ring(b, x, 8, z, .7, C.gold, .08).rotation.x = 0;
  }
  for (const s of [-1, 1]) {
    b.rock(s * 15, 7, -47, 14, 14, 11, C.stone, s + 5);
    b.wall(s * 15, -47, 10, 10, 0, 12);
    lichen(b, s * 11, 2, -43, s + 8);
  }
  // Five shops face a shared trading court rather than an empty district-sized grid.
  for (const [x,z,yaw,variant] of [[-53,-65,0,0],[-42,-68,0,1],[-31,-65,0,2],[-57,-52,Math.PI/2,3],[-27,-52,-Math.PI/2,4]]) marketKiosk(b,x,z,yaw,variant);
  b.box(-42,.025,-55,25,.05,25,0x4b3b58);
  for(const z of [-47,-55,-62]) {
    b.beam([-56,6.1,z],[-42,5.3,z],.05,C.gold);
    b.beam([-42,5.3,z],[-28,6.1,z],.05,C.gold);
    for(const x of [-51,-42,-33]) b.lamp(x,5.55,z,.9);
  }
  for(const x of [-58,-26]) {
    b.box(x,3,-61,2.2,6,2.2,C.dark);
    b.wall(x,-61,2.2,2.2,0,6);
    for(const y of [.6,2.5,4.4]) lichen(b,x,y,-60,Math.abs(x)+y);
  }
  b.person('porter',-47,-55,0,{variant:3,action:'carry',path:[[-47,-55],[-47,-59],[-37,-59],[-37,-55]]});
  b.person('apprentice',-38,-49,.5,{variant:2,line:'That violet powder is yesterday’s failed crystal. He calls it stardust.'});
  b.person('worker',-40,-50,-2.2,{variant:4,action:'watch'});
  b.person('shopkeeper',-48,-47,-.6,{variant:2,line:'The shift bell is our opening bell. Everyone needs something on the way home.'});
  b.rock(5, 5, -72, 12, 10, 12, C.stone, 88);
  b.wall(5, -72, 9, 9, 0, 10);
  b.enemy('bandit', -13, -74, { y: 0 });
  b.enemy('bandit', -18, -77, { y: 0 });
  b.note(-36, -47, 'The unlicensed exchange', 'Spent capacitors and untaxed thread change hands here. Beyond the last globe, the collectors of debts wait.');
  b.mark('black-market', 'The unlicensed exchange', -42, -42, 0, { pitch: .035, distance: 3.1, shoulder: .7 });
  for (const [x,z] of [[-60,18],[59,18],[-57,-43],[55,-43],[-28,-79],[34,-78]]) lichen(b,x,.1,z,Math.abs(x));
  b.person('guard', 8, 26, .4, { line: 'Stay under the globes. The night shift is no place for sightseeing.' });
  b.person('porter', -5, 13, 0, { action: 'carry', path: [[-5,13],[-5,-35],[5,-35],[5,13]], variant: 4 });
  b.animate(t => {
    for (const item of moving) {
      if (item.kind === 'wheel') item.mesh.rotation.z = t * .8 + item.phase;
      else item.mesh.position.y = item.y + Math.sin(t * 3 + item.phase) * .58;
    }
  });
}

function bridge(b, x) {
  b.box(x, -.32, -5, 16.4, .64, 5, C.purple);
  b.floor(x, -5, 16.4, 5, 0);
  rail(b, x - 8, -7.5, x + 8, -7.5);
  rail(b, x - 8, -2.5, x + 8, -2.5);
  for (let i = -7; i <= 7; i += 2) b.box(x + i, .025, -5, .14, .05, 4.8, C.gold);
  b.beam([x - 8, -5, -5], [x, -.5, -5], .55, C.stone);
  b.beam([x + 8, -5, -5], [x, -.5, -5], .55, C.stone);
}

export function buildCollectors(b) {
  cavern(b, 59, -70);
  const floats = [];
  // The coordinator cuts these three apertures from the shared floor.
  for (const x of [-20, 20]) {
    for (const dx of [-8, 8]) {
      b.box(x + dx, -9, -5, .9, 18, 38, C.dark);
      rail(b, x + dx, -24, x + dx, -7.6);
      rail(b, x + dx, -2.4, x + dx, 14);
    }
    for (const z of [-24,14]) {
      b.box(x, -9, z, 16, 18, .9, C.dark);
      rail(b,x - 8,z,x + 8,z);
    }
    b.box(x, -18.2, -5, 16, .6, 38, 0x101b33);
    for (let i = 0; i < 7; i++) crystal(b, x - 4 + (i % 3) * 4, -17, -20 + i * 4.5, .8, 3 + i % 3, b.lit(i % 2 ? C.teal : 0x236e99));
    bridge(b, x);
  }
  // Monumental upward geyser, visible through the faceted protective cage.
  const energyMaterial = new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: .085, depthWrite: false, blending: THREE.AdditiveBlending });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 38, 10, 1, true), energyMaterial);
  core.position.set(0, .5, 0);
  b.group.add(core);
  b.cyl(0, .7, 0, .23, .42, 37, 7, b.lit(0xb3ffff));
  const cage = b.prop('CollectorsGeyserCage', 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    if (!cage) {
      const point=(r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
      b.beam(point(4.9,-2),point(6.6,5.8),.3,C.gold);
      b.beam(point(6.6,5.8),point(5.5,12),.26,C.gold);
      b.beam(point(5.5,12),point(2.5,18.3),.19,C.gold);
      crystal(b,Math.cos(a)*5.5,11.8,Math.sin(a)*5.5,.4,1.6,b.lit(0x7dcbda));
    }
    b.glow(Math.cos(a)*4.9,.7,Math.sin(a)*4.9,.24,C.cyan);
  }
  if (!cage) ring(b,0,.4,0,5.2,C.gold,.22);
  const arabesque=new THREE.Group();
  for(let strand=0;strand<8;strand++) {
    const points=[];
    for(let i=0;i<=36;i++) {
      const u=i/36, a=strand*Math.PI/4+u*Math.PI*(strand%2?1.5:-1.3);
      const radius=1.1+Math.sin(u*Math.PI)*2.4+Math.pow(u,4)*3.4;
      points.push(new THREE.Vector3(Math.cos(a)*radius,-6+u*24,Math.sin(a)*radius));
    }
    const curve=new THREE.CatmullRomCurve3(points);
    const filament=new THREE.Mesh(new THREE.TubeGeometry(curve,48,strand%2?.13:.24,4,false),b.lit(strand%3?0x48cbd8:0xb8ffff));
    arabesque.add(filament);
  }
  b.moving.add(arabesque);
  floats.push({mesh:arabesque,y:0,phase:0,type:'arabesque'});
  // Faceted plumage spreads below the cave vault, all inside the central enclosure.
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    const plume=new THREE.Mesh(new THREE.OctahedronGeometry(1,0),b.lit(i%3?0x3599c1:0x92edef));
    plume.position.set(Math.cos(a)*3.4,12.5+(i%3)*1.3,Math.sin(a)*3.4);
    plume.scale.set(.32,2.6,.65);
    plume.rotation.z=Math.sin(a)*.5;
    plume.rotation.x=Math.cos(a)*.5;
    arabesque.add(plume);
  }
  for (let i = 0; i < 5; i++) {
    const r = ring(b,0,1 + i * 3.5,0,3.8,b.lit(C.cyan),.075);
    b.moving.attach(r);
    floats.push({ mesh:r, y:1 + i * 3.5, phase:i, type:'ring' });
  }
  for (const z of [-7,7]) rail(b,-7,z,7,z,0,C.cyan);
  for (const x of [-7,7]) rail(b,x,-7,x,7,0,C.cyan);
  pool(b,0,0,11,C.cyan);
  // Four collector shrines. Prisms levitate between their capacitor rings.
  for (const [index,x,z] of [[0,-42,-35],[1,42,-35],[2,-30,25],[3,30,25]]) {
    b.wall(x,z,7,7,0,6.7);
    if (!b.prop('CollectorsPrismShrine', x, 0, z)) {
      b.cyl(x,.55,z,3.5,4.2,1.1,8,C.stone);
      ring(b,x,1.2,z,3.4,C.gold,.16);
      for (let i = 0; i < 3; i++) {
        const a=i*Math.PI*2/3;
        const point=(r,y)=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
        b.beam(point(2.3,1.1),point(3.2,3.6),.24,C.gold);
        b.beam(point(3.2,3.6),point(1.65,6.8),.2,C.gold);
      }
    }
    const prism = new THREE.Group();
    prism.position.set(x,3.6,z);
    for (const s of [-1,1]) {
      const mesh=new THREE.Mesh(new THREE.ConeGeometry(1.35,2.4,5),b.lit(s===1?0x61e8ed:0x2496b0));
      mesh.position.y=s*1.2;
      if(s===-1)mesh.rotation.z=Math.PI;
      prism.add(mesh);
    }
    b.moving.add(prism);
    floats.push({mesh:prism,y:3.6,phase:index,type:'prism'});
    b.glow(x,3.5,z,.6,C.cyan);
    pool(b,x,z,7,C.cyan);
    // Raised mains clear the observation galleries; luminous feeders hang below.
    b.beam([x,6.8,z],[x,14.8,z],.34,C.dark);
    b.beam([x+.48,6.8,z],[x+.48,13.55,z],.11,b.lit(C.cyan));
    b.beam([x+.48,13.55,z],[x,13.55,z],.11,b.lit(C.cyan));
    b.beam([x,14.8,z],[x,14.8,-47],.75,C.dark);
    b.beam([x,13.55,z],[x,13.55,-47],.16,b.lit(C.cyan));
    b.beam([x,14.8,-47],[0,14.8,-47],.75,C.dark);
    b.beam([x,13.55,-47],[0,13.55,-47],.16,b.lit(C.cyan));
  }
  b.beam([0,14.8,-47],[0,14.8,-8],.85,C.dark);
  b.beam([0,13.55,-47],[0,13.55,-8],.18,b.lit(C.cyan));
  for(const z of [-55,-36,25]) {
    arch(b,0,z,18,14,1.8,'CollectorsObservationArch');
    b.lamp(0,11.5,z,1.4);
    pool(b,0,z,6,C.warm);
  }
  // Climbable observation balcony, with a matching staircase on either side.
  for(const s of [-1,1]) {
    const x=s*42;
    b.box(x,4.7,-8,18,.6,14,C.purple);
    b.floor(x,-8,18,14,5);
    for(const dx of [-7,7]) {
      b.box(x+dx,2.35,-12,1.2,4.7,1.2,C.stone);
      b.wall(x+dx,-12,1.2,1.2,0,4.7);
    }
    rail(b,x-9,-15,x+9,-15,5);
    rail(b,x+s*9,-15,x+s*9,-1,5);
    rail(b,x-s*9,-15,x-s*9,-1,5,C.cyan);
    rail(b,x-9,-1,x-3,-1,5);
    rail(b,x+3,-1,x+9,-1,5);
    for(let i=0;i<20;i++) {
      const top=(i+1)*.25,z=23-i*1.2;
      b.box(x,top/2,z,6,top,1.22,C.purple);
      b.box(x,top+.015,z+.53,6,.03,.12,C.gold);
    }
    b.ramp(x,23,x,.2,6,.25,5);
    b.box(x,4.75,-.4,6,.5,1.4,C.purple);
    b.floor(x,-.4,6,1.4,5);
    for(const dx of [-3.1,3.1]) b.beam([x+dx,1.15,23.6],[x+dx,6.15,-1],.12,C.gold);
    b.person('lady',x-s*4,-13,s*Math.PI/2,{y:5,action:'watch',variant:2,line:'That light is holding the entire city above the sea.'});
    b.person('gentleman',x-s*3,-3,s*Math.PI/2,{y:5,action:'watch',variant:3});
    b.mark(s===1?'collector-overlook':'collector-gallery',s===1?'The great column':'West observation gallery',x-s*6.5,-8,Math.atan2(x-s*6.5,-8),{y:5,pitch:-.065,distance:3.2,shoulder:1.35});
    b.note(x,-4,'The great upward current','Arcane collectors drink from the Geyser. Above these protected mains, an entire city spends its light.',5);
    b.lamp(x,9,-10,1.1);
  }
  for(const [x,z] of [[-52,-58],[51,-58],[-32,-61],[32,-61],[-53,29],[53,29],[-8,-58],[9,-59]])lichen(b,x,.05,z,Math.abs(x));
  for(const s of [-1,1]) {
    b.rock(s*27,6,-57,13,12,10,C.stone,7+s);
    b.wall(s*27,-57,10,8,0,10);
    lichen(b,s*24,3,-53,18+s);
    b.person('guard',s*9,19,0,{variant:s+2,line:'The observation stairs are open. Keep clear of the protected mains.'});
    b.person('mage',s*34,-32,-s*Math.PI/2,{variant:2,line:'The prisms never touch their housings. If one settles, call a Magineer.'});
    b.person('worker',s*34,-45,0,{action:'carry',variant:3,path:[[s*34,-45],[s*47,-45],[s*47,-56],[s*34,-56]]});
  }
  // Lichen grottos and the inspection crews give the viewing apron a lived-in edge.
  for(const side of [-1,1]) {
    const x=side*19;
    b.box(x,2.1,26,5,4.2,3.8,C.dark);
    b.rock(x,2.8,26,7,6,5,C.stone,24+side);
    b.wall(x,26,6,4.5,0,5.2);
    for(const y of [.6,2.4,4.2]) {
      lichen(b,x-side*.9,y,23.7,9+y);
      b.rock(x,y,24.3,5,.3,1.7,C.purple,12+y);
    }
    b.beam([x+side*4,0,28],[x+side*4,4.6,28],.13,C.gold);
    b.lamp(x+side*4,4.35,28,1.3);
    b.person('worker',side*13,18,side*.5,{variant:3,action:'carry',path:[[side*13,18],[side*24,18],[side*24,20],[side*13,20]]});
    b.person('apprentice',side*10,12,side*Math.PI/2,{variant:2,line:'Watch the light curl. Every filament changes direction before it reaches the main.'});
  }
  b.person('apprentice',3,23,0,{action:'watch',line:'They said it was bright. They did not say it would feel like sunrise underground.'});
  b.mark('collectors','The arcane collectors',-4,24,-.165,{pitch:.18,distance:3.5,shoulder:.65});
  b.note(5,21,'The collectors at the root','The Geyser rises from the ocean far below. These prisms catch its power and feed the protected city mains.');
  b.animate(t=>{
    for(const item of floats) {
      if(item.type==='prism') {
        item.mesh.position.y=item.y+Math.sin(t*.7+item.phase)*.42;
        item.mesh.rotation.y=t*.13+item.phase;
      } else if(item.type==='arabesque') {
        item.mesh.rotation.y=t*.085;
        item.mesh.scale.setScalar(1+Math.sin(t*.6)*.025);
      } else item.mesh.position.y=(item.y+t*1.3)%17+.5;
    }
  });
}
