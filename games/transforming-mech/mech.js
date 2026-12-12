import * as T from 'three';

const armor = new T.MeshStandardMaterial({ color: 0x42618a, metalness: 0.53, roughness: 0.48 });
const dark = new T.MeshStandardMaterial({ color: 0x1d2831, metalness: 0.58, roughness: 0.53 });
const trim = new T.MeshStandardMaterial({ color: 0xc98d46, metalness: 0.34, roughness: 0.51 });
const glass = new T.MeshStandardMaterial({ color: 0xffb659, emissive: 0xb94f0b, emissiveIntensity: 1.65 });
const lerp = T.MathUtils.lerp;
const ease = T.MathUtils.smoothstep;

function box(parent, mat, w, h, d, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function shape(parent, material, points, depth, y) {
  const outline = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  const geometry = new T.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1 });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geometry, material);
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}
function group(parent, x = 0, y = 0, z = 0) {
  const pivot = new T.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}
function cylinder(parent, mat, radius, length, x, y, z, segments = 8) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, length, segments), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
export function createMech(scene) {
  const root = group(scene);
  const body = group(root);
  const legFrame = group(root);
  const chest = group(body);
  shape(chest, dark, [[-2.2,-2.2],[2.2,-2.2],[2.6,1.9],[1.65,3.8],[-1.65,3.8],[-2.6,1.9]], 1.39, -0.75);
  shape(chest, armor, [[-1.42,-3.15],[1.42,-3.15],[2.58,-1.23],[2.32,2.85],[-2.32,2.85],[-2.58,-1.23]], 0.56, 0.6);
  shape(chest, glass, [[-1.64,-2.72],[0,-3.0],[1.64,-2.72],[1.46,-2.5],[0,-2.75],[-1.46,-2.5]], 0.17, 0.70);
  const gun = cylinder(chest, dark, 0.21, 4.3, 0, 1.18, 0.12);
  gun.rotation.x = Math.PI / 2;
  const sides = [-1, 1].map(side => {
    const wing = group(body, side * 2.12, 0.16, 0.35);
    shape(wing, armor, [[0,-1.63],[side*2.7,-0.06],[side*3.06,1.55],[side*0.17,1.6]], 0.22, -0.1);
    shape(chest, armor, [[side*0.14,-4.33],[side*0.91,-4.22],[side*1.72,-2.55],[side*0.2,-2.71]], 0.34, 0.45);
    const badge = box(chest, trim, 0.20, 0.07, 0.89, side * 1.62, 1.21, -1.65);
    badge.rotation.y = side * 0.53;
    for (let i = 0; i < 3; i++) {
      box(chest, dark, .11, .08, .63, side * (1.45 + i * .23), 1.19, -.46 + i * .12).rotation.y = side * .43;
    }
    const fin = box(body, armor, 0.17, 1.14, 1.5, side * 1.52, 1.02, 2.7);
    const brake = group(body, side * 1.21, 0.97, 2.28);
    box(brake, dark, 0.79, 0.15, 1.48, 0, 0, 0.59);
    const yoke = group(body, side * 2.0, 0.51, 1.5);
    box(yoke, dark, 1.55, .52, .69, side * .67);
    const engine = group(yoke, side * 1.57, 0, 0);
    cylinder(engine, armor, 1.0, 2.15, 0, 0, 0);
    cylinder(engine, dark, .85, .20, 0, -1.10, 0);
    cylinder(engine, dark, .92, .21, 0, 1.10, 0);
    const emissive = new T.MeshBasicMaterial({ color: 0xffaf63 });
    const exhaust = cylinder(engine, emissive, .60, .12, 0, 1.26, 0);
    const flame = new T.Mesh(new T.ConeGeometry(0.61, 1, 8), new T.MeshBasicMaterial({
      color: 0xffad6a, transparent: true, opacity: .63, depthWrite: false, blending: T.AdditiveBlending,
    }));
    engine.add(flame);
    const arm = group(body, side * 2.0, -0.18, -0.65);
    box(arm, dark, .57, 1.05, .73, 0, -.54);
    box(arm, armor, .92, .8, 1.68, 0, -1.01, -.37);
    const barrels = group(arm, 0, -1.0, -1.26);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      cylinder(barrels, dark, .092, .86, Math.cos(a) * .17, Math.sin(a) * .17, -.22).rotation.x = Math.PI / 2;
    }
    const hip = group(legFrame, side * 1.13, -.64, 0.94);
    box(hip, armor, 1.01, 1.51, .93, 0, -.68);
    const knee = group(hip, 0, -1.42, 0);
    const joint = cylinder(knee, dark, .37, 1.06, 0, 0, 0);
    joint.rotation.z = Math.PI / 2;
    box(knee, armor, 1.0, 1.32, .94, 0, -.68);
    const foot = group(knee, 0, -1.39);
    box(foot, dark, 1.28, .34, 1.67, 0, -.125, -.33);
    box(foot, armor, 1.19, .25, 1.42, 0, .05, -.39);
    return { side, wing, fin, brake, yoke, engine, exhaust, flame, arm, barrels, hip, knee, foot };
  });
  function update(p, time, recoil) {
    const phase = p.transition?.kind;
    const t = p.transition?.progress || 0;
    const deploy = phase === 'deploy' ? ease(t, .14, .92) : phase === 'lift' ? 1 - ease(t, .34, .98) : Number(p.mode === 'walker');
    const chestDeploy = phase === 'deploy' ? ease(t, .31, .96) : deploy;
    const vtol = phase === 'lift' ? ease(t, 0, .33) : phase === 'launch' ? 1 - ease(t, .10, .87)
      : phase === 'brake' ? ease(t, .11, .84) : phase === 'deploy' ? 1 - ease(t, .48, .98) : Number(p.mode === 'vtol');
    const fold = phase === 'brake' ? ease(t, .32, .97) : phase === 'launch' ? 1 - ease(t, .28, 1)
      : p.mode === 'jet' ? 0 : 1;
    const jetStow = phase === 'launch' ? ease(t, .26, .86) : phase === 'brake' ? 1 - ease(t, .34, .91)
      : Number(p.mode === 'jet');
    const landing = p.impact > 0 ? Math.sin(Math.PI * Math.min(1, (0.65 - p.impact) / .65) ** .42) : 0;
    const crouch = phase === 'lift' ? Math.sin(Math.PI * Math.min(1, t / .32)) * .42 : 0;
    const velocity = Math.hypot(p.vx, p.vz);
    root.position.set(p.x, p.y, p.z);
    root.rotation.y = -p.yaw;
    body.rotation.set(p.pitch * (1 - deploy) + (phase === 'brake' ? .26 * Math.sin(Math.PI * t) : 0), 0, -p.roll);
    body.position.y = -(landing * .43 + crouch);
    legFrame.rotation.set(body.rotation.x * jetStow, 0, body.rotation.z * jetStow);
    chest.rotation.x = -.87 * chestDeploy - landing * .11;
    gun.position.z = .12 + recoil * .64;
    for (const s of sides) {
      s.wing.rotation.y = -s.side * (fold * .87 + deploy * .49);
      s.wing.rotation.z = s.side * deploy * .44;
      s.fin.rotation.z = s.side * (0.18 + deploy * .29);
      s.brake.rotation.x = phase === 'brake' ? Math.sin(Math.PI * t) * 1.05 : 0;
      s.yoke.position.set(s.side * 2.0, .51 + deploy * .64, 1.5 - deploy * .78);
      s.engine.rotation.x = Math.PI / 2 + vtol * Math.PI / 2 - deploy * .30;
      const thrust = Math.max(vtol * .82, velocity / 515, phase === 'lift' ? .65 : 0) * (1 - .86 * deploy);
      s.exhaust.visible = p.afterburner || thrust > .13;
      s.flame.visible = p.afterburner || thrust > .16;
      s.flame.material.color.setHex(p.afterburner ? 0x7dbaff : 0xffad6a);
      const length = Math.max(thrust, p.afterburner ? .74 : 0) * (p.afterburner ? 9.2 : 2.9)
        * (1 + .09 * Math.sin(time * 62));
      s.flame.position.y = 1.25 + length * .5;
      s.flame.scale.set(1, length, 1);
      const armDeploy = phase === 'deploy' ? ease(t, .41, 1) : deploy;
      s.arm.rotation.x = lerp(-1.36, -.55, armDeploy);
      s.arm.position.x = s.side * (2.0 + .67 * armDeploy);
      s.arm.position.z = -.65 + recoil * .2;
      s.barrels.rotation.z = time * (recoil > .08 ? 54 : 2);
      const walk = deploy * Math.min(1, velocity / 23) * Number(p.grounded);
      const stride = Math.sin(p.gait + (s.side === 1 ? Math.PI : 0));
      // In jet form the straightened legs run lengthwise along the belly, with the feet flat against it.
      s.hip.position.set(s.side * (1.12 + deploy * .24), lerp(-.64 - crouch - landing * .42, -.37, jetStow),
        lerp(.94 - deploy * .48, -1.02, jetStow));
      s.hip.rotation.set(lerp(lerp(-1.69, -.13, deploy), -Math.PI / 2, jetStow)
        + stride * walk * .53 - landing * .46, 0, s.side * deploy * .13);
      s.knee.rotation.x = lerp(lerp(1.47, .24, deploy), .06, jetStow)
        + Math.max(0, -stride) * walk * .65 + landing * .84;
      s.foot.rotation.x = -(s.hip.rotation.x + s.knee.rotation.x) * Math.max(deploy, jetStow);
    }
  }
  return { update };
}
