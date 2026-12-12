import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { heightAt, roadX } from './simulation.js';

const smooth = T.MathUtils.smoothstep;
const v = (x, y, z) => new T.Vector3(x, y, z);
const makeMaterial = color => new T.MeshStandardMaterial({ color, roughness: .88 });
const userAssets = new URL('./assets/', import.meta.url);

function landscape(scene) {
  const ground = new T.PlaneGeometry(3900, 9000, 170, 270);
  ground.rotateX(-Math.PI / 2);
  ground.translate(0, 0, -2400);
  const positions = ground.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const meadow = new T.Color(0x67734b), forest = new T.Color(0x293d35);
  const cliff = new T.Color(0x545e65), snow = new T.Color(0xadb9b8), color = new T.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i), y = heightAt(x, z);
    positions.setY(i, y);
    const steep = Math.abs(heightAt(x + 13, z) - heightAt(x - 13, z)) / 26;
    const mottling = .89 + .08 * Math.sin(x * .036 + z * .089) + .09 * Math.cos(z * .045 - x * .027);
    color.copy(meadow).lerp(forest, smooth(Math.abs(x - roadX(z)), 65, 390))
      .lerp(cliff, smooth(steep, .28, .9)).lerp(snow, smooth(y, 340, 620)).multiplyScalar(mottling);
    color.toArray(colors, i * 3);
  }
  ground.setAttribute('color', new T.BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  scene.add(new T.Mesh(ground, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

  function ribbon(offset, width, material, elevation) {
    const points = [], indices = [];
    for (let i = 0; i <= 330; i++) {
      const z = 750 - i * 22;
      const cx = roadX(z) + offset;
      for (const side of [-1, 1]) {
        const x = cx + side * width * (.52 + .08 * Math.sin(z * .008));
        points.push(x, heightAt(x, z) + elevation, z);
      }
      const k = i * 2;
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    scene.add(new T.Mesh(geometry, material));
  }
  ribbon(0, 25, makeMaterial(0x6f6956), .28);
  ribbon(-80, 52, new T.MeshStandardMaterial({ color: 0x547b89, metalness: .53, roughness: .28 }), .43);
}

function forest(scene) {
  const random = T.MathUtils.seededRandom;
  random(1879);
  const instances = [];
  for (let i = 0; i < 4300; i++) {
    const z = -6250 + random() * 6850;
    const side = i % 2 ? -1 : 1;
    const distance = 25 + random() ** 1.65 * 1240;
    const x = roadX(z) + distance * side;
    const y = heightAt(x, z);
    if ((side < 0 && distance > 47 && distance < 115) || y > 390 || (z > -48 && z < 44 && distance < 70)) continue;
    instances.push({ x, y, z, size: 7 + random() * 20, angle: random() * Math.PI * 2, shade: .67 + random() * .38 });
  }
  const dummy = new T.Object3D();
  const color = new T.Color();
  function scatter(geometry, material, scale, dy, baseColor) {
    const mesh = new T.InstancedMesh(geometry, material, instances.length);
    instances.forEach((tree, i) => {
      dummy.position.set(tree.x, tree.y + dy * tree.size, tree.z);
      dummy.rotation.y = tree.angle;
      dummy.scale.setScalar(tree.size * scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.setHex(baseColor).multiplyScalar(tree.shade));
    });
    scene.add(mesh);
    return mesh;
  }
  const fallback = [
    scatter(new T.ConeGeometry(.24, .67, 6), makeMaterial(0xffffff), 1, .53, 0x26433c),
    scatter(new T.ConeGeometry(.19, .60, 6), makeMaterial(0xffffff), 1, .75, 0x33564a),
  ];
  new GLTFLoader().load(new URL('pine.glb', userAssets).href, gltf => {
    gltf.scene.updateMatrixWorld(true);
    const modelBox = new T.Box3().setFromObject(gltf.scene);
    const size = modelBox.getSize(v(0, 0, 0)).y;
    if (!size) return;
    gltf.scene.traverse(part => {
      if (!part.isMesh) return;
      const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
      geometry.translate(0, -modelBox.min.y, 0);
      scatter(geometry, part.material, 1 / size, 0, 0xc2d7cd);
    });
    for (const mesh of fallback) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }, undefined, () => {});
}

function cloud(scene, center, size, index) {
  const geometry = new T.BoxGeometry(size.x * 2, size.y * 2, size.z * 2);
  const material = new T.ShaderMaterial({
    side: T.BackSide, transparent: true, depthWrite: false,
    uniforms: { center: { value: center }, extent: { value: size }, variation: { value: index * 6.81 } },
    vertexShader: `
      varying vec3 worldPos;
      void main() {
        worldPos = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 worldPos;
      uniform vec3 center, extent;
      uniform float variation;
      float hash(vec3 p) {
        p = fract(p * .3183099 + .1);
        p *= 17.;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
          mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
          mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      float density(vec3 p) {
        vec3 q = p * vec3(5.,3.7,4.8) + variation;
        float n = noise(q) * .68 + noise(q * 2.13) * .24 + noise(q * 4.12) * .08;
        return smoothstep(.47,.68,n - .52 * dot(p,p) + .35);
      }
      void main() {
        vec3 ro = (cameraPosition - center) / extent;
        vec3 rd = normalize(worldPos - cameraPosition) / extent;
        float a = dot(rd,rd), b = dot(ro,rd), c = dot(ro,ro)-1.;
        float d = b*b-a*c;
        if (d <= 0.) discard;
        float t = max(0.,(-b-sqrt(d))/a), stop = (-b+sqrt(d))/a;
        if (stop <= t) discard;
        float stepSize = (stop-t)/23.;
        t += stepSize * (.25 + .5 * hash(vec3(gl_FragCoord.xy, 0.)));
        vec4 acc = vec4(0.);
        for (int i=0; i<23; i++) {
          vec3 point = ro + rd*t;
          float rho = density(point);
          if (rho > .01) {
            float shade = clamp(.45 + .85 * (rho-density(point + vec3(-.12,.15,.035))) + point.y*.19, 0., 1.);
            vec3 color = mix(vec3(.39,.48,.60),vec3(.96,.93,.87),shade);
            float opacity = 1.-exp(-rho * stepSize * .027);
            acc.rgb += (1.-acc.a)*opacity*color;
            acc.a += (1.-acc.a)*opacity;
            if (acc.a > .98) break;
          }
          t += stepSize;
        }
        if (acc.a < .01) discard;
        gl_FragColor = vec4(acc.rgb/acc.a,acc.a);
      }
    `,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.position.copy(center);
  scene.add(mesh);
}

function vehicle(meshes, material, kind) {
  const root = new T.Group();
  const box = (w, h, d, x, y, z, mat = material) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  const dark = makeMaterial(0x222b30);
  if (kind === 'air') {
    box(2.2, 1.4, 9.5, 0, 0, 0);
    box(12.3, .46, 2.24, 0, -.12, 1.15);
    box(.21, 1.34, 2.2, 0, .8, 3);
    box(1.7, .52, .16, 0, .03, 4.8, new T.MeshBasicMaterial({ color: 0xf49473 }));
  } else {
    box(5.1, 2.1, 8.2, 0, .05, 0);
    if (kind === 'tank') {
      box(3.9, 1.15, 3.9, 0, 1.5, .15);
      box(1.1, .72, 1.4, 0, 1.51, -2.02, dark);
      box(.37, .37, 5.3, 0, 1.55, -4.13, dark);
    } else {
      box(3.9, 1.2, 4.9, 0, 1.57, -.52);
    }
    for (const s of [-1, 1]) {
      box(1.08, 1.28, 7.3, s * 2.32, -.71, 0, dark);
      box(.65, .25, .15, s * 1.45, .57, 4.12, new T.MeshBasicMaterial({ color: 0xea8957 }));
    }
  }
  meshes.add(root);
  return root;
}

function soldier(scene, uniform, helmet) {
  const person = new T.Group();
  const part = (geometry, material, x, y, z, parent = person) => {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
  };
  part(new T.BoxGeometry(.61, .68, .39), uniform, 0, 1.2, 0);
  part(new T.SphereGeometry(.21, 8, 6), helmet, 0, 1.76, 0);
  part(new T.BoxGeometry(.13, .14, .72), helmet, .23, 1.24, -.35);
  const legs = [-1, 1].map(side => {
    const swing = new T.Group();
    swing.position.set(side * .18, .85, 0);
    person.add(swing);
    part(new T.BoxGeometry(.21, .71, .22), uniform, 0, -.35, 0, swing);
    return swing;
  });
  scene.add(person);
  return { person, legs };
}

export function createWorld(scene) {
  scene.background = new T.Color(0x839bb0);
  scene.fog = new T.FogExp2(0x899eaf, .00042);
  scene.add(new T.HemisphereLight(0xd0e7f7, 0x666451, 2.05));
  const sun = new T.DirectionalLight(0xffe6bf, 2.35);
  sun.position.set(-410, 560, -620);
  scene.add(sun);
  landscape(scene);
  forest(scene);
  const clouds = [
    [-300, 240, -1130, 530, 135, 455], [420, 292, -1550, 470, 160, 410],
    [-415, 418, -1820, 580, 170, 455], [220, 420, -2320, 540, 160, 490],
    [685, 385, -2780, 470, 135, 500], [-430, 365, -3090, 480, 152, 590],
    [560, 450, -4160, 650, 182, 610], [-500, 485, -4860, 620, 154, 600],
  ];
  clouds.forEach(([x, y, z, sx, sy, sz], i) => cloud(scene, v(x, y, z), v(sx, sy, sz), i));
  const start = new T.Mesh(new T.BoxGeometry(41, .5, 35), makeMaterial(0x4e575c));
  start.position.set(0, -.37, 1);
  scene.add(start);
  const ally = makeMaterial(0x657652), enemy = makeMaterial(0x886354);
  const hostileHelmet = makeMaterial(0x492f2b);
  const convoy = [vehicle(scene, ally), vehicle(scene, ally)];
  const actors = new Map();
  const uniform = makeMaterial(0x657c59);
  const helmet = makeMaterial(0x5b6250);
  const infantry = Array.from({ length: 4 }, () => soldier(scene, uniform, helmet));
  const radarZ = -2630, radarX = roadX(radarZ) + 380;
  const mast = new T.Mesh(new T.CylinderGeometry(.8, 2.4, 45, 7), makeMaterial(0x727c7e));
  mast.position.set(radarX, heightAt(radarX, radarZ) + 22.5, radarZ);
  scene.add(mast);
  const dish = new T.Mesh(new T.BoxGeometry(15, 3, 5), makeMaterial(0x948e79));
  dish.position.copy(mast.position).y += 23;
  scene.add(dish);

  function update(snapshot) {
    const t = snapshot.time;
    dish.rotation.y = t * 1.2;
    snapshot.enemies.forEach(e => {
      let actor = actors.get(e.id);
      if (!actor) {
        actor = e.kind === 'infantry' ? soldier(scene, enemy, hostileHelmet).person : vehicle(scene, enemy, e.kind);
        actors.set(e.id, actor);
      }
      actor.visible = e.hp > 0;
      const elevation = e.kind === 'air' ? e.y : heightAt(e.x, e.z) + (e.kind === 'tank' ? 1.35 : 0);
      actor.position.set(e.x, elevation, e.z);
      if (e.kind === 'air') {
        const a = t * .34 + e.phase;
        actor.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a));
        actor.rotation.z = .33;
      } else {
        actor.rotation.y = Math.atan2(e.x - snapshot.convoy.x, e.z - snapshot.convoy.z);
      }
    });
    convoy.forEach((actor, i) => {
      const z = snapshot.convoy.z + i * 19;
      const x = roadX(z);
      actor.position.set(x, heightAt(x, z) + 1.6, z);
      actor.rotation.y = Math.atan2(x - roadX(z - 9), 9);
    });
    infantry.forEach(({ person, legs }, i) => {
      const advance = snapshot.convoy.secured ? Math.sin(t * 3 + i) * 2 : 0;
      const z = snapshot.convoy.z + 11 + i * 6 + advance;
      const x = roadX(z) + 19 + (i % 2) * 5;
      person.position.set(x, heightAt(x, z), z);
      person.rotation.y = -.25;
      legs.forEach((leg, j) => { leg.rotation.x = Math.sin(t * 8 + i + j * Math.PI) * .6 * Number(snapshot.convoy.secured); });
    });
  }
  return { update };
}
