import * as THREE from "three";
import {
  TAU,
  clamp,
  random,
  palette,
  mesh,
  group,
  box,
  ellipsoid,
  rod,
  tube,
  loftY,
  loftZ,
  canvasTexture,
  clothMap,
} from "./art.js";

function shield(
  p,
  parent,
  material,
  points,
  pos,
  depth = 0.022,
  bevel = 0.008,
) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return mesh(
    p,
    parent,
    new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      steps: 1,
    }),
    material,
    pos,
  );
}
function jewel(p, parent, m, pos, size = 0.055) {
  const o = mesh(p, parent, new THREE.OctahedronGeometry(size), m, pos);
  o.scale.z = 0.4;
  return o;
}

function robePanel(p, parent, m, start, end, back = false) {
  const g = group(parent, [0, 1.27, 0]),
    vertices = [],
    uv = [],
    indices = [],
    cols = 14,
    rows = 9,
    edgeA = [],
    edgeB = [],
    hem = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        t = j / rows,
        a = ((start + (end - start) * u) * Math.PI) / 180;
      const fold = Math.sin(u * Math.PI * 6 + 0.3) * (0.008 + t * 0.022),
        r = 0.249 + t * 0.23 + fold;
      const y =
        -t * (back ? 0.83 : 1.04) +
        t *
          t *
          (Math.sin(u * Math.PI) * 0.12 - 0.025 * Math.cos(u * Math.PI * 4));
      const v = [Math.sin(a) * r, y, Math.cos(a) * r * (back ? 1.04 : 1)];
      vertices.push(...v);
      uv.push(u, 1 - t);
      if (i === 0) edgeA.push(v);
      if (i === cols) edgeB.push(v);
      if (j === rows) hem.push(v);
      if (i < cols && j < rows) {
        const n = j * (cols + 1) + i;
        indices.push(n, n + cols + 1, n + 1, n + 1, n + cols + 1, n + cols + 2);
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const outer = mesh(p, g, geo, m.cloth);
  outer.material.side = THREE.DoubleSide;
  const lining = mesh(p, g, geo.clone(), m.lining);
  lining.scale.set(0.985, 1, 0.985);
  lining.material.side = THREE.BackSide;
  for (const points of [edgeA, edgeB, hem])
    tube(p, g, m.gold, points, 0.009, 4);
  // A long embroidered chevron near the hem, large enough to read at the combat camera.
  const a = ((start + (end - start) * 0.52) * Math.PI) / 180;
  tube(
    p,
    g,
    m.gold,
    [
      [Math.sin(a - 0.09) * 0.43, -0.78, Math.cos(a - 0.09) * 0.43],
      [Math.sin(a) * 0.46, -0.97, Math.cos(a) * 0.46],
      [Math.sin(a + 0.09) * 0.43, -0.78, Math.cos(a + 0.09) * 0.43],
    ],
    0.008,
    4,
  );
  return g;
}

function sword(p, parent, m) {
  const g = group(parent);
  rod(p, g, m.leather, [0, 0.02, 0], [0, 0.24, 0], 0.036, 0.029, 8);
  for (let i = 0; i < 5; i++)
    mesh(p, g, new THREE.TorusGeometry(0.035, 0.005, 4, 10), m.gold, [
      0,
      0.04 + i * 0.039,
      0,
    ]).rotation.x = Math.PI / 2;
  jewel(p, g, m.gold, [0, 0.28, 0], 0.073);
  jewel(p, g, m.cyan, [0, 0.28, 0.03], 0.043);
  const blade = [
    [-0.068, -0.06],
    [-0.092, -0.15],
    [-0.064, -0.87],
    [0, -1.19],
    [0.064, -0.87],
    [0.092, -0.15],
    [0.068, -0.06],
  ];
  shield(p, g, m.silver, blade, [0, 0, -0.021], 0.036, 0.005);
  shield(
    p,
    g,
    m.darkSilver,
    [
      [-0.039, -0.16],
      [-0.026, -0.83],
      [0, -1.05],
      [0.026, -0.83],
      [0.039, -0.16],
    ],
    [0, 0, 0.02],
    0.004,
    0.001,
  );
  tube(
    p,
    g,
    m.cyan,
    [
      [0, -0.18, 0.032],
      [0, -0.89, 0.032],
    ],
    0.009,
    4,
  );
  for (let i = 0; i < 5; i++) {
    const y = -0.24 - i * 0.115;
    tube(
      p,
      g,
      m.cyan,
      [
        [-0.025, y - 0.025, 0.035],
        [0, y, 0.035],
        [0.025, y - 0.025, 0.035],
      ],
      0.005,
      3,
    );
  }
  shield(
    p,
    g,
    m.gold,
    [
      [-0.25, -0.05],
      [-0.2, 0.015],
      [-0.075, 0.06],
      [0, 0.045],
      [0.075, 0.06],
      [0.2, 0.015],
      [0.25, -0.05],
      [0.2, -0.025],
      [0.065, -0.015],
      [0, -0.05],
      [-0.065, -0.015],
      [-0.2, -0.025],
    ],
    [0, 0, -0.035],
    0.07,
    0.008,
  );
  jewel(p, g, m.cyan, [0, 0.01, 0.055], 0.049);
  return g;
}

function knight(p, parent, m) {
  const root = group(parent),
    body = group(root),
    hips = group(body),
    chest = group(body),
    head = group(chest),
    arms = [],
    legs = [];
  root.name = "Arcane knight";
  // Anatomical torso underneath a fitted V-neck cuirass.
  loftY(
    p,
    chest,
    m.skin,
    [
      { y: 1.24, rx: 0.22, rz: 0.135 },
      { y: 1.44, rx: 0.158, rz: 0.115 },
      { y: 1.63, rx: 0.205, front: 0.16, back: 0.12 },
      { y: 1.8, rx: 0.254, front: 0.205, back: 0.13 },
      { y: 1.93, rx: 0.262, front: 0.12, back: 0.11 },
      { y: 1.99, rx: 0.105, rz: 0.08 },
    ],
    20,
  );
  loftY(
    p,
    chest,
    m.armor,
    [
      { y: 1.24, rx: 0.235, rz: 0.151 },
      { y: 1.39, rx: 0.171, rz: 0.13 },
      { y: 1.52, rx: 0.165, rz: 0.127 },
      { y: 1.64, rx: 0.204, front: 0.17, back: 0.135 },
      { y: 1.73, rx: 0.235, front: 0.18, back: 0.14 },
    ],
    20,
  );
  for (const side of [-1, 1]) {
    ellipsoid(
      p,
      chest,
      m.armor,
      [side * 0.118, 1.766, 0.135],
      [0.127, 0.122, 0.112],
      18,
    );
    tube(
      p,
      chest,
      m.gold,
      [
        [side * 0.248, 1.9, 0.112],
        [side * 0.196, 1.835, 0.215],
        [side * 0.1, 1.745, 0.247],
        [0, 1.674, 0.19],
      ],
      0.012,
      5,
    );
    tube(
      p,
      chest,
      m.gold,
      [
        [side * 0.204, 1.64, 0.08],
        [side * 0.13, 1.53, 0.116],
        [side * 0.14, 1.35, 0.126],
        [side * 0.215, 1.28, 0.12],
      ],
      0.007,
      4,
    );
    rod(
      p,
      chest,
      m.armor,
      [side * 0.23, 1.83, -0.035],
      [side * 0.13, 1.98, -0.035],
      0.044,
      0.033,
      7,
    );
  }
  jewel(p, chest, m.gold, [0, 1.664, 0.2], 0.065);
  jewel(p, chest, m.cyan, [0, 1.67, 0.224], 0.026);
  rod(p, chest, m.skin, [0, 1.94, 0], [0, 2.105, 0], 0.074, 0.067, 14);
  const collar = loftY(
    p,
    chest,
    m.armor,
    [
      { y: 1.98, rx: 0.085, rz: 0.072 },
      { y: 2.06, rx: 0.079, rz: 0.067 },
    ],
    16,
  );
  collar.scale.z = 0.9;
  // Small shaped adult head: jaw, cheek planes, nose, brow and mouth all face +Z.
  loftY(
    p,
    head,
    m.skin,
    [
      { y: 2.055, rx: 0.035, front: 0.075, back: 0.05 },
      { y: 2.09, rx: 0.075, front: 0.098, back: 0.073 },
      { y: 2.17, rx: 0.108, front: 0.115, back: 0.095 },
      { y: 2.24, rx: 0.115, front: 0.105, back: 0.1 },
      { y: 2.31, rx: 0.1, rz: 0.085 },
      { y: 2.35, rx: 0.043, rz: 0.035 },
    ],
    20,
  );
  ellipsoid(p, head, m.skin, [0, 2.177, 0.114], [0.025, 0.039, 0.038], 10);
  for (const side of [-1, 1]) {
    ellipsoid(
      p,
      head,
      m.skin,
      [side * 0.112, 2.18, -0.005],
      [0.024, 0.049, 0.024],
      10,
    );
    ellipsoid(
      p,
      head,
      m.eyeWhite,
      [side * 0.047, 2.208, 0.102],
      [0.031, 0.011, 0.009],
      12,
    );
    ellipsoid(
      p,
      head,
      m.eye,
      [side * 0.044, 2.208, 0.111],
      [0.009, 0.01, 0.004],
      8,
    );
    tube(
      p,
      head,
      m.hair,
      [
        [side * 0.02, 2.229, 0.11],
        [side * 0.049, 2.234, 0.106],
        [side * 0.079, 2.225, 0.092],
      ],
      0.009,
      4,
    );
    tube(
      p,
      head,
      m.hair,
      [
        [side * 0.019, 2.215, 0.114],
        [side * 0.048, 2.22, 0.113],
        [side * 0.077, 2.209, 0.103],
      ],
      0.0045,
      4,
    );
  }
  tube(
    p,
    head,
    m.lips,
    [
      [-0.026, 2.126, 0.106],
      [0, 2.121, 0.116],
      [0.026, 2.126, 0.106],
    ],
    0.006,
    5,
  );
  const haircap = mesh(
    p,
    head,
    new THREE.SphereGeometry(0.132, 20, 12, 0, TAU, 0, 1.3),
    m.hair,
    [0, 2.229, -0.006],
  );
  haircap.scale.set(1, 1, 0.91);
  ellipsoid(p, head, m.hair, [0, 2.225, -0.085], [0.112, 0.13, 0.067], 16);
  for (const side of [-1, 1]) {
    tube(
      p,
      head,
      m.hair,
      [
        [0, 2.346, 0.035],
        [side * 0.076, 2.329, 0.074],
        [side * 0.117, 2.266, 0.054],
        [side * 0.104, 2.19, 0.045],
        [side * 0.128, 2.12, 0.024],
      ],
      0.027,
      7,
    );
    tube(
      p,
      head,
      m.hairLight,
      [
        [side * 0.015, 2.351, 0.048],
        [side * 0.07, 2.33, 0.082],
        [side * 0.108, 2.27, 0.064],
      ],
      0.006,
      4,
    );
  }
  const braid = group(chest, [0, 2.32, -0.11]);
  ellipsoid(p, braid, m.hair, [0, 0.045, -0.005], [0.09, 0.105, 0.085], 12);
  mesh(
    p,
    braid,
    new THREE.TorusGeometry(0.073, 0.013, 5, 12),
    m.gold,
    [0, -0.012, -0.018],
  ).rotation.x = Math.PI / 2;
  for (let strand = 0; strand < 3; strand++) {
    const pts = [];
    for (let j = 0; j < 24; j++) {
      const t = j / 23,
        a = t * TAU * 3.8 + (strand / 3) * TAU;
      pts.push([
        Math.sin(a) * 0.035 * (1 - t * 0.5),
        -0.04 - t * 0.84,
        -0.055 - t * 0.105 + Math.cos(a) * 0.029 * (1 - t * 0.5),
      ]);
    }
    tube(p, braid, strand === 1 ? m.hairLight : m.hair, pts, 0.026, 6);
  }
  rod(
    p,
    braid,
    m.gold,
    [-0.006, -0.89, -0.16],
    [-0.006, -0.94, -0.16],
    0.037,
    0.028,
    8,
  );
  rod(
    p,
    braid,
    m.hair,
    [-0.006, -0.94, -0.16],
    [0.005, -1.04, -0.17],
    0.028,
    0.004,
    8,
  );
  for (const side of [-1, 1]) {
    const arm = group(chest, [side * 0.286, 1.91, 0]);
    arms.push(arm);
    arm.rotation.z = side * 0.12;
    ellipsoid(p, arm, m.skin, [0, -0.08, 0], [0.075, 0.13, 0.072], 14);
    rod(
      p,
      arm,
      m.skin,
      [0, -0.08, 0],
      [side * 0.012, -0.3, 0.013],
      0.067,
      0.047,
      12,
    );
    const fore = group(arm, [side * 0.012, -0.3, 0.013]);
    arm.userData.fore = fore;
    rod(p, fore, m.skin, [0, 0, 0], [0, -0.29, 0.012], 0.05, 0.035, 12);
    loftY(
      p,
      fore,
      m.armor,
      [
        { y: -0.29, rx: 0.041, rz: 0.038 },
        { y: -0.25, rx: 0.054, rz: 0.05 },
        { y: -0.06, rx: 0.073, rz: 0.065 },
        { y: -0.025, rx: 0.059, rz: 0.053 },
      ],
      10,
    );
    tube(
      p,
      fore,
      m.gold,
      [
        [side * 0.036, -0.28, 0.026],
        [side * 0.051, -0.17, 0.041],
        [side * 0.06, -0.04, 0.038],
      ],
      0.009,
      4,
    );
    jewel(p, fore, m.cyan, [0, -0.13, 0.067], 0.025);
    const hand = group(fore, [0, -0.31, 0.015]);
    arm.userData.hand = hand;
    ellipsoid(p, hand, m.armor, [0, -0.04, 0.005], [0.043, 0.068, 0.036], 12);
    for (let f = 0; f < 3; f++)
      rod(
        p,
        hand,
        m.armor,
        [(f - 1) * 0.022, -0.06, 0.022],
        [(f - 1) * 0.02, -0.11, 0.04],
        0.009,
        0.007,
        5,
      );
  }
  // One layered pauldron, outlined in metal rather than a second torso-sized ball.
  const shoulder = group(arms[0], [0, -0.015, 0]);
  const pauldron = [
    [-0.115, 0.1],
    [-0.17, -0.015],
    [-0.12, -0.17],
    [0.02, -0.19],
    [0.15, -0.08],
    [0.12, 0.08],
    [0, 0.14],
  ];
  const outer = shield(
    p,
    shoulder,
    m.gold,
    pauldron,
    [0, -0.015, -0.035],
    0.08,
    0.012,
  );
  outer.rotation.y = -0.45;
  const inside = shield(
    p,
    shoulder,
    m.armor,
    pauldron,
    [0, -0.004, -0.005],
    0.07,
    0.006,
  );
  inside.scale.set(0.82, 0.8, 1);
  inside.rotation.y = -0.45;
  jewel(p, shoulder, m.cyan, [-0.035, -0.015, 0.08], 0.045).rotation.y = -0.45;
  for (const side of [-1, 1]) {
    const leg = group(hips, [side * 0.132, 1.24, 0]);
    legs.push(leg);
    rod(
      p,
      leg,
      m.leggings,
      [0, -0.03, 0],
      [side * 0.012, -0.55, 0.025],
      0.102,
      0.065,
      12,
    );
    const knee = group(leg, [side * 0.012, -0.55, 0.025]);
    leg.userData.knee = knee;
    rod(p, knee, m.armor, [0, -0.025, 0], [0, -0.53, -0.02], 0.063, 0.04, 10);
    const shin = shield(
      p,
      knee,
      m.darkSilver,
      [
        [-0.055, -0.05],
        [-0.065, -0.18],
        [-0.038, -0.46],
        [0, -0.52],
        [0.041, -0.46],
        [0.065, -0.18],
        [0.052, -0.05],
      ],
      [0, 0, 0.038],
      0.025,
      0.008,
    );
    tube(
      p,
      knee,
      m.gold,
      [
        [-0.055, -0.06, 0.072],
        [0, -0.01, 0.085],
        [0.055, -0.06, 0.072],
      ],
      0.009,
      4,
    );
    shield(
      p,
      knee,
      m.silver,
      [
        [-0.07, 0.035],
        [-0.084, -0.055],
        [0, -0.15],
        [0.08, -0.055],
        [0.06, 0.035],
        [0, 0.08],
      ],
      [0, 0.015, 0.05],
      0.023,
      0.006,
    );
    ellipsoid(p, knee, m.armor, [0, -0.57, 0.065], [0.066, 0.065, 0.133], 12);
    box(p, knee, m.leather, [0, -0.625, 0.06], [0.13, 0.025, 0.23]);
    tube(
      p,
      knee,
      m.gold,
      [
        [-0.055, -0.55, 0.1],
        [0, -0.53, 0.14],
        [0.055, -0.55, 0.1],
      ],
      0.007,
      4,
    );
  }
  const cloth = [
    robePanel(p, hips, m, 36, 126),
    robePanel(p, hips, m, 142, 218, true),
    robePanel(p, hips, m, 234, 324),
  ];
  loftY(
    p,
    hips,
    m.leather,
    [
      { y: 1.23, rx: 0.253, rz: 0.17 },
      { y: 1.32, rx: 0.245, rz: 0.165 },
    ],
    20,
  );
  for (const y of [1.235, 1.315]) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * TAU;
      pts.push([Math.sin(a) * 0.255, y, Math.cos(a) * 0.174]);
    }
    tube(p, hips, m.gold, pts, 0.008, 4);
  }
  jewel(p, hips, m.gold, [0, 1.278, 0.19], 0.093);
  jewel(p, hips, m.cyan, [0, 1.278, 0.23], 0.05);
  const pouch = box(
    p,
    hips,
    m.leather,
    [-0.255, 1.16, 0.14],
    [0.15, 0.18, 0.09],
  );
  pouch.rotation.z = -0.1;
  box(p, hips, m.gold, [-0.255, 1.2, 0.194], [0.036, 0.05, 0.018]);
  ellipsoid(p, hips, m.cyan, [0.26, 1.14, 0.13], [0.065, 0.077, 0.054], 12);
  rod(p, hips, m.gold, [0.26, 1.19, 0.13], [0.26, 1.25, 0.13], 0.026, 0.026, 8);
  const weapon = sword(p, arms[1].userData.hand, m);
  weapon.position.set(0, -0.04, 0.01);
  weapon.rotation.z = -0.22;
  return { root, body, chest, hips, head, arms, legs, cloth, braid, weapon };
}

function horn(p, parent, m, points, radius) {
  const curve = new THREE.CatmullRomCurve3(
      points.map((pt) => new THREE.Vector3(...pt)),
    ),
    frames = curve.computeFrenetFrames(14, false),
    positions = [],
    uv = [],
    indices = [];
  for (let j = 0; j <= 14; j++) {
    const t = j / 14,
      center = curve.getPoint(t),
      rad = radius * Math.pow(1 - t, 0.85) + 0.002;
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * TAU,
        v = center
          .clone()
          .addScaledVector(frames.normals[j], Math.cos(a) * rad)
          .addScaledVector(frames.binormals[j], Math.sin(a) * rad);
      positions.push(v.x, v.y, v.z);
      uv.push(i / 8, t);
      if (j && i < 8) {
        const n = j * 9 + i;
        indices.push(n - 9, n, n - 8, n, n + 1, n - 8);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return mesh(p, parent, g, m);
}

function beast(p, parent, m) {
  const root = group(parent),
    body = group(root),
    legs = [],
    head = group(body, [0, 0.79, 0.59]);
  root.name = "Armored horde beast";
  loftZ(
    p,
    body,
    m.hide,
    [
      { z: -0.84, y: 0.68, rx: 0.08, ry: 0.1 },
      { z: -0.64, y: 0.69, rx: 0.25, ry: 0.25 },
      { z: -0.37, y: 0.69, rx: 0.25, ry: 0.25 },
      { z: -0.08, y: 0.73, rx: 0.24, ry: 0.26 },
      { z: 0.28, y: 0.85, rx: 0.35, ry: 0.32 },
      { z: 0.51, y: 0.85, rx: 0.29, ry: 0.28 },
      { z: 0.66, y: 0.78, rx: 0.18, ry: 0.19 },
    ],
    16,
  );
  loftZ(
    p,
    head,
    m.hide,
    [
      { z: -0.08, y: 0, rx: 0.17, ry: 0.17 },
      { z: 0.1, y: -0.025, rx: 0.19, ry: 0.18 },
      { z: 0.29, y: -0.09, rx: 0.13, ry: 0.12 },
      { z: 0.49, y: -0.16, rx: 0.095, ry: 0.069 },
      { z: 0.56, y: -0.17, rx: 0.055, ry: 0.045 },
    ],
    12,
  );
  loftZ(
    p,
    head,
    m.mouth,
    [
      { z: 0.17, y: -0.15, rx: 0.12, ry: 0.043 },
      { z: 0.47, y: -0.205, rx: 0.088, ry: 0.036 },
      { z: 0.55, y: -0.2, rx: 0.045, ry: 0.012 },
    ],
    10,
  );
  loftZ(
    p,
    head,
    m.hideDark,
    [
      { z: 0.14, y: -0.19, rx: 0.11, ry: 0.05 },
      { z: 0.44, y: -0.26, rx: 0.072, ry: 0.028 },
      { z: 0.52, y: -0.23, rx: 0.04, ry: 0.015 },
    ],
    10,
  );
  for (const side of [-1, 1]) {
    ellipsoid(
      p,
      head,
      m.mouth,
      [side * 0.133, 0.016, 0.23],
      [0.049, 0.039, 0.065],
      10,
    );
    ellipsoid(
      p,
      head,
      m.fire,
      [side * 0.151, 0.024, 0.245],
      [0.022, 0.023, 0.045],
      10,
    );
    tube(
      p,
      head,
      m.hideDark,
      [
        [side * 0.17, 0.055, 0.15],
        [side * 0.155, 0.07, 0.23],
        [side * 0.115, 0.005, 0.32],
      ],
      0.025,
      5,
    );
    horn(
      p,
      head,
      m.horn,
      [
        [side * 0.14, 0.1, 0.04],
        [side * 0.24, 0.3, -0.04],
        [side * 0.255, 0.46, -0.22],
        [side * 0.23, 0.51, -0.34],
      ],
      0.079,
    );
    horn(
      p,
      head,
      m.hideDark,
      [
        [side * 0.18, 0.06, -0.03],
        [side * 0.28, 0.13, -0.16],
        [side * 0.32, 0.1, -0.28],
      ],
      0.06,
    );
    for (let i = 0; i < 4; i++) {
      const z = 0.26 + i * 0.055;
      rod(
        p,
        head,
        m.tooth,
        [side * (0.105 - i * 0.012), -0.14 - i * 0.014, z],
        [side * (0.1 - i * 0.012), -0.205 - i * 0.008, z + 0.015],
        0.013,
        0.001,
        5,
      );
    }
    for (let rib = 0; rib < 3; rib++)
      tube(
        p,
        body,
        m.fire,
        [
          [side * (0.26 - rib * 0.012), 0.9, 0.02 - rib * 0.14],
          [side * (0.28 - rib * 0.012), 0.76, -0.025 - rib * 0.14],
          [side * (0.23 - rib * 0.01), 0.64, -0.045 - rib * 0.14],
        ],
        0.012,
        4,
      );
    const shoulder = group(body, [side * 0.28, 0.9, 0.32]);
    for (let layer = 0; layer < 3; layer++) {
      const points = [
        [-0.16, 0.12],
        [-0.22, -0.02],
        [-0.16, -0.18],
        [0.0, -0.25],
        [0.17, -0.09],
        [0.18, 0.09],
        [0.02, 0.19],
      ];
      const plate = shield(
        p,
        shoulder,
        m.plate,
        points,
        [side * (layer * 0.025), -0.08 * layer, -0.11 * layer],
        0.045,
        0.012,
      );
      plate.rotation.y = (side * Math.PI) / 2;
      plate.rotation.z = side * -0.33;
      plate.scale.setScalar(1 - layer * 0.11);
      const rim = shield(
        p,
        shoulder,
        m.plateEdge,
        points,
        [side * (layer * 0.025 - 0.006), -0.08 * layer + 0.008, -0.11 * layer],
        0.033,
        0.005,
      );
      rim.rotation.copy(plate.rotation);
      rim.scale.setScalar(1.035 - layer * 0.11);
    }
  }
  for (let i = 0; i < 7; i++) {
    const z = 0.42 - i * 0.19,
      y = 1.13 - Math.max(0, i - 1) * 0.054;
    horn(
      p,
      body,
      i % 2 ? m.hideDark : m.plate,
      [
        [0, y - 0.07, z],
        [0, y + 0.08, z - 0.04],
        [0, y + 0.16, z - 0.18],
      ],
      0.085 - i * 0.005,
    );
  }
  for (const side of [-1, 1])
    for (const front of [true, false]) {
      const leg = group(body, [
        side * (front ? 0.27 : 0.22),
        front ? 0.84 : 0.69,
        front ? 0.37 : -0.57,
      ]);
      legs.push({ leg, side, front });
      const elbow = [side * 0.045, front ? -0.38 : -0.28, front ? -0.08 : 0.12],
        ankle = [side * 0.055, front ? -0.71 : -0.56, front ? 0.1 : -0.05];
      ellipsoid(
        p,
        leg,
        m.hide,
        [0, -0.11, 0],
        front ? [0.13, 0.24, 0.13] : [0.14, 0.23, 0.16],
        12,
      );
      rod(p, leg, m.hide, [0, -0.08, 0], elbow, front ? 0.11 : 0.12, 0.07, 10);
      rod(p, leg, m.hideDark, elbow, ankle, 0.075, 0.045, 9);
      const foot = group(leg, ankle);
      ellipsoid(p, foot, m.hide, [0, -0.035, 0.067], [0.095, 0.06, 0.14], 10);
      for (let i = 0; i < 3; i++)
        horn(
          p,
          foot,
          m.horn,
          [
            [(i - 1) * 0.06, 0, 0.13],
            [(i - 1) * 0.064, -0.025, 0.2],
            [(i - 1) * 0.064, -0.047, 0.23],
          ],
          0.026,
        );
    }
  const tail = group(body, [0, 0.73, -0.72]);
  horn(
    p,
    tail,
    m.hide,
    [
      [0, 0, 0],
      [0.04, -0.06, -0.3],
      [0.09, -0.15, -0.56],
      [0.15, -0.28, -0.79],
    ],
    0.08,
  );
  horn(
    p,
    tail,
    m.plate,
    [
      [0.09, -0.15, -0.54],
      [0.14, -0.24, -0.73],
      [0.15, -0.31, -0.88],
    ],
    0.053,
  );
  return { root, body, head, legs, tail };
}

export function createActorView({ scene }) {
  const deathAxis = new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2);
  const deathRotation = new THREE.Quaternion();
  const p = palette(),
    root = group(scene),
    demons = new Map(),
    souls = new Map(),
    bolts = new Map(),
    effects = [];
  root.name = "Characters and combat";
  const cloth = p.tex(clothMap()),
    hideMap = p.tex(
      canvasTexture(256, (c, n) => {
        c.fillStyle = "#bc7264";
        c.fillRect(0, 0, n, n);
        const r = random(22);
        for (let i = 0; i < 700; i++) {
          const x = r() * n,
            y = r() * n;
          c.strokeStyle = "rgba(49,13,19,.21)";
          c.lineWidth = 0.8;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + 3 + r() * 8, y + 2);
          c.lineTo(x + 5, y + 9);
          c.stroke();
        }
      }),
    );
  const m = {
    skin: p.mat(0xcb9576, { roughness: 0.75 }),
    armor: p.mat(0x252b36, { metalness: 0.58, roughness: 0.37 }),
    darkSilver: p.mat(0x4b5267, { metalness: 0.64, roughness: 0.34 }),
    silver: p.mat(0xa0b7ce, { metalness: 0.73, roughness: 0.3 }),
    gold: p.mat(0xd8ad5c, { metalness: 0.63, roughness: 0.36 }),
    leather: p.mat(0x493033),
    leggings: p.mat(0x302b34),
    cloth: p.mat(0xffffff, { map: cloth, roughness: 0.92 }),
    lining: p.mat(0x176873, { roughness: 0.9 }),
    hair: p.mat(0x401a37, { roughness: 0.66 }),
    hairLight: p.mat(0x7b355b, { roughness: 0.64 }),
    eyeWhite: p.mat(0xcbb99b),
    eye: p.mat(0x2c2420),
    lips: p.mat(0x8d4142),
    cyan: p.mat(0x6be9ef, {
      emissive: 0x1ab6ce,
      emissiveIntensity: 0.65,
      metalness: 0.25,
      roughness: 0.2,
    }),
    hide: p.mat(0xc3574c, { map: hideMap, roughness: 0.82 }),
    hideDark: p.mat(0x702b2b, { map: hideMap, roughness: 0.88 }),
    plate: p.mat(0x303b50, { metalness: 0.48, roughness: 0.51 }),
    plateEdge: p.mat(0x596273, { metalness: 0.5, roughness: 0.48 }),
    horn: p.mat(0x967c64, { roughness: 0.88 }),
    tooth: p.mat(0xd1ba8d),
    mouth: p.mat(0x210f19),
    fire: p.basic(0xff921d),
  };
  const hero = knight(p, root, m),
    particleMap = p.tex(
      canvasTexture(64, (c, n) => {
        const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.2, "rgba(255,255,255,.9)");
        g.addColorStop(0.5, "rgba(255,255,255,.2)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.fillRect(0, 0, n, n);
      }),
    );
  function soul() {
    const g = group(root);
    const flame = loftY(
      p,
      g,
      m.cyan,
      [
        { y: 0, rx: 0.028, rz: 0.028 },
        { y: 0.08, rx: 0.094, rz: 0.063 },
        { y: 0.2, rx: 0.068, rz: 0.045 },
        { y: 0.31, rx: 0.022, rz: 0.018, x: 0.025 },
        { y: 0.41, rx: 0.001, rz: 0.001, x: 0.065 },
      ],
      12,
    );
    const ring = mesh(
      p,
      g,
      new THREE.TorusGeometry(0.14, 0.007, 4, 20),
      m.cyan,
      [0, 0.11, 0],
    );
    ring.rotation.x = Math.PI / 2;
    return { g, flame };
  }
  function bolt() {
    const g = group(root);
    const o = mesh(p, g, new THREE.OctahedronGeometry(0.14), m.cyan);
    o.scale.set(0.6, 0.7, 2.5);
    for (let i = 0; i < 3; i++)
      rod(
        p,
        g,
        m.cyan,
        [0, 0, -0.15 - i * 0.15],
        [0, 0, -0.26 - i * 0.15],
        0.025 * (1 - i * 0.22),
        0.005,
        5,
      );
    return g;
  }
  function burst(e, color, count = 14) {
    const r = random(e.id?.length * 31 + Math.round(e.x * 100) || 1),
      positions = [],
      velocity = [];
    for (let i = 0; i < count; i++) {
      positions.push(e.x, 0.55, e.z);
      const a = r() * TAU,
        s = 0.4 + r() * 1.2;
      velocity.push(Math.cos(a) * s, 0.5 + r() * 1.7, Math.sin(a) * s);
    }
    const geo = p.geo(new THREE.BufferGeometry());
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    const mat = new THREE.PointsMaterial({
      color,
      size: 0.115,
      map: particleMap,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    root.add(points);
    effects.push({ points, velocity, age: 0, life: 0.65 + count * 0.016 });
  }
  function update(snapshot, dt) {
    const a = snapshot.player,
      t = snapshot.time,
      run = a.moving && a.action !== "dead",
      stride = t * 10.5,
      amount = run ? 1 : 0;
    hero.deathAge = a.action === "dead" ? (hero.deathAge || 0) + dt : 0;
    hero.root.position.set(a.x, 0, a.z);
    hero.root.rotation.set(0, a.yaw, 0);
    hero.body.position.y = run
      ? Math.abs(Math.sin(stride)) * 0.035
      : Math.sin(t * 2.3) * 0.008;
    hero.body.rotation.set(0, 0, 0);
    hero.legs.forEach((leg, i) => {
      const s = Math.sin(stride + i * Math.PI);
      leg.rotation.x = s * 0.52 * amount;
      leg.userData.knee.rotation.x = Math.max(0, -s) * 0.65 * amount;
    });
    hero.arms.forEach((arm, i) => {
      arm.rotation.set(
        Math.sin(stride + i * Math.PI) * -0.34 * amount,
        0,
        i === 0 ? -0.14 : 0.14,
      );
      arm.userData.fore.rotation.x = -0.12;
    });
    hero.cloth.forEach((g, i) => {
      g.rotation.x = Math.sin(stride - i * 0.9) * 0.1 * amount;
      g.rotation.z = Math.sin(stride + i) * 0.055 * amount;
    });
    hero.braid.rotation.x = Math.sin(stride - 1) * 0.13 * amount;
    hero.braid.rotation.z =
      Math.sin(t * 2.1) * 0.045 + Math.sin(stride) * 0.07 * amount;
    hero.weapon.rotation.set(0, 0, -0.22);
    if (a.action === "sword") {
      const f = clamp(a.actionT / 0.5),
        s = Math.sin(f * Math.PI);
      hero.body.rotation.y = -0.55 + s * 1.25;
      hero.arms[1].rotation.set(-0.7 - s * 0.6, 0.3 - s * 1.1, 0.35 - s * 0.4);
      hero.arms[1].userData.fore.rotation.x = -0.38;
      hero.weapon.rotation.x = -0.25;
    }
    if (a.action === "cast") {
      hero.arms[0].rotation.set(-1.38, 0, -0.18);
      hero.arms[0].userData.fore.rotation.x = -0.18;
      hero.body.rotation.y = 0.18;
    }
    if (a.action === "hurt")
      hero.body.rotation.z =
        Math.sin(clamp(a.actionT / 0.35) * Math.PI) * -0.14;
    if (a.action === "dead") {
      const f = clamp(hero.deathAge / 1.1);
      // Fall across the fixed camera, so every aim direction reads as a collapse.
      hero.root.quaternion.premultiply(
        deathRotation.setFromAxisAngle(deathAxis, f * 1.5),
      );
      hero.root.position.y = 0.12 * f;
      hero.body.rotation.x = 0;
      hero.legs.forEach((leg) => {
        leg.rotation.x = -0.2 * f;
        leg.userData.knee.rotation.x = 0.55 * f;
      });
    }
    const seen = new Set();
    for (const d of snapshot.demons) {
      seen.add(d.id);
      let b = demons.get(d.id);
      if (!b) {
        b = beast(p, root, m);
        demons.set(d.id, b);
      }
      b.root.position.set(d.x, 0, d.z);
      b.root.rotation.set(0, d.yaw, 0);
      const moving = d.moving && d.action === "run",
        phase = t * 12 + (Number(d.id.replace(/\D/g, "")) || 0);
      b.body.position.y = moving
        ? Math.abs(Math.sin(phase)) * 0.035
        : Math.sin(t * 3) * 0.01;
      b.body.rotation.x = moving ? Math.sin(phase) * 0.035 : 0;
      b.legs.forEach(
        ({ leg, side, front }) =>
          (leg.rotation.x = moving
            ? Math.sin(
                phase + (side > 0 ? Math.PI : 0) + (front ? 0 : Math.PI),
              ) * 0.47
            : 0),
      );
      b.tail.rotation.y = Math.sin(phase * 0.4) * 0.12;
      b.head.rotation.x = 0;
      if (d.action === "attack") {
        const f = Math.sin(clamp(d.actionT / 0.4) * Math.PI);
        b.body.rotation.x = f * 0.15;
        b.head.rotation.x = -f * 0.15;
      }
      if (d.action === "hurt")
        b.body.rotation.z = Math.sin(d.actionT * 15) * 0.1;
      else b.body.rotation.z = 0;
      if (d.action === "dead") {
        b.root.rotation.z = clamp(d.actionT / 0.6) * 1.1;
        b.root.position.y = -clamp(d.actionT) * 0.18;
      }
    }
    for (const [id, b] of demons)
      if (!seen.has(id)) {
        b.root.removeFromParent();
        demons.delete(id);
      }
    const ss = new Set();
    for (const s of snapshot.souls) {
      ss.add(s.id);
      let b = souls.get(s.id);
      if (!b) {
        b = soul();
        souls.set(s.id, b);
      }
      b.g.position.set(s.x, 0.08 + Math.sin(t * 3 + s.x) * 0.045, s.z);
      b.g.rotation.y = t * 0.8;
    }
    for (const [id, b] of souls)
      if (!ss.has(id)) {
        b.g.removeFromParent();
        souls.delete(id);
      }
    const bs = new Set();
    for (const s of snapshot.bolts) {
      bs.add(s.id);
      let b = bolts.get(s.id);
      if (!b) {
        b = bolt();
        bolts.set(s.id, b);
      }
      b.position.set(s.x, 1.0, s.z);
      b.rotation.y = s.yaw;
    }
    for (const [id, b] of bolts)
      if (!bs.has(id)) {
        b.removeFromParent();
        bolts.delete(id);
      }
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.age += dt;
      const pos = e.points.geometry.attributes.position;
      for (let j = 0; j < pos.count; j++) {
        pos.array[j * 3] += e.velocity[j * 3] * dt;
        pos.array[j * 3 + 1] += e.velocity[j * 3 + 1] * dt;
        pos.array[j * 3 + 2] += e.velocity[j * 3 + 2] * dt;
        e.velocity[j * 3 + 1] -= dt * 0.7;
      }
      pos.needsUpdate = true;
      e.points.material.opacity = 1 - clamp(e.age / e.life);
      if (e.age >= e.life) {
        e.points.removeFromParent();
        e.points.material.dispose();
        effects.splice(i, 1);
      }
    }
  }
  function handleEvents(events) {
    for (const e of events) {
      if (e.type === "hit" && e.entityId?.startsWith("beast-"))
        burst(e, 0xffc080, 15);
      else if (["sword", "hit", "cast", "soulCollected"].includes(e.type))
        burst(e, 0x6fe5ff, e.type === "cast" ? 18 : 10);
      else if (e.type === "demonKilled" || e.type === "playerDied")
        burst(e, 0xff7d32, 19);
      else if (e.type === "demonBurned" || e.type === "soulBurned")
        burst(e, 0xffd991, 22);
    }
  }
  return {
    update,
    handleEvents,
    dispose() {
      root.removeFromParent();
      for (const e of effects) e.points.material.dispose();
      p.dispose();
      demons.clear();
      souls.clear();
      bolts.clear();
      effects.length = 0;
    },
  };
}
