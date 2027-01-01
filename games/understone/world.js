import * as T from 'three';
import { sectionAt, rope, ladder, pool, passages } from './route.js';

const v = (x, y, z) => new T.Vector3(x, y, z);
const tau = Math.PI * 2;
let seed = 11609;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

const noiseGLSL = `
float hash(vec3 p) {
  p = fract(p*.3183099+vec3(.11,.37,.73))*17.;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float noise3(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                 mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                 mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`;

function wallPoint(z, a, path = 'main') {
  const { x, floor, width, height } = sectionAt(z, path);
  const s = Math.sin(a);
  const c = Math.cos(a);
  const folds = 0.058 * Math.sin(z * 1.15 + a * 4.2) + 0.045 * Math.cos(z * 2.92 - a * 8)
    + 0.028 * Math.sin(z * 6.7 + a * 15) + 0.029 * Math.cos(z * 0.67 + a * 5);
  const ledges = 0.11 * Math.sin(z * 0.45 + a * 3) + 0.046 * Math.pow(Math.sin(z * .82 + a * 7), 5);
  const cross = floor + height * (s < 0 ? 0.31 * Math.pow(1 + s, 2.6) : 0.31 + 0.69 * Math.pow(s, 0.68));
  const ripple = (0.32 + height * 0.35) * (folds + ledges) * (0.2 + 0.8 * (1 + s) / 2);
  return v(x + width * c * (1 + folds + ledges), cross + ripple, z);
}

function caveGeometry() {
  const points = [], indices = [];
  const sides = 100;
  const spans = [['main', -5, 88], ...Object.entries(passages).map(([id, path]) =>
    [id, path.from, path.sections.at(-1)[0]])];
  const ringAt = (z, path) => Array.from({ length: sides }, (_, n) => wallPoint(z, n * tau / sides, path));
  function inside(polygon, x, y) {
    let contained = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) contained = !contained;
    }
    return contained;
  }
  for (const [path, from, to] of spans) {
    const first = points.length / 3;
    const rows = Math.ceil((to - from) * 7.5);
    for (let row = 0; row <= rows; row++) {
      const z = from + (to - from) * row / rows;
      for (const p of ringAt(z, path)) p.toArray(points, points.length);
    }
    for (let row = 0; row < rows; row++) {
      const z = from + (to - from) * (row + .5) / rows;
      const neighbours = spans.filter(([id, start, end]) => id !== path && z > start && z < end)
        .map(([id]) => ringAt(z, id));
      for (let side = 0; side < sides; side++) {
        const a = side * tau / sides;
        const shaft = path === 'main' && z > 75 && z < 80.3 && a > 1.19 + .06 * Math.sin(z * 2) && a < 1.48 + .07 * Math.cos(z * 3);
        if (shaft) continue;
        if (neighbours.length) {
          const sample = wallPoint(z, a + Math.PI / sides, path);
          if (neighbours.some(ring => inside(ring, sample.x, sample.y))) continue;
        }
        const i = first + row * sides + side, j = first + row * sides + (side + 1) % sides;
        indices.push(i, j, i + sides, j, j + sides, i + sides);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const worldVertex = `
varying vec3 p;
varying vec3 n;
void main() {
  vec4 q=vec4(position,1.);
  vec3 normalLocal=normal;
  #ifdef USE_INSTANCING
    vec3 scale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    normalLocal=mat3(instanceMatrix)*(normalLocal/(scale*scale));
    q=instanceMatrix*q;
  #endif
  p=(modelMatrix*q).xyz;
  n=normalize(mat3(modelMatrix)*normalLocal);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;

function rockMaterial(uniforms) {
  return new T.ShaderMaterial({
    side: T.DoubleSide, uniforms, vertexShader: worldVertex,
    fragmentShader: `
      varying vec3 p;
      varying vec3 n;
      uniform vec3 aim;
      uniform float lamp;
      uniform float wet;
      uniform float time;
      ${noiseGLSL}
      float poolLight(vec3 c, float spread) {
        vec3 delta=(p-c)*vec3(1.,.72,1.);
        return exp(-dot(delta,delta)/spread);
      }
      float facing(vec3 normal, vec3 source) {
        return .18+.82*max(0.,dot(normal,normalize(source-p)));
      }
      void main() {
        vec3 toEye=cameraPosition-p;
        float distanceEye=length(toEye);
        vec3 eye=toEye/max(distanceEye,.01);
        vec3 normal=normalize(n)*(gl_FrontFacing?1.:-1.);
        float broad=noise3(p*.63);
        float rough=noise3(p*4.1+vec3(broad*1.12));
        float grain=noise3(p*23.);
        float stratum=abs(sin(p.y*12.6+p.x*.7+p.z*.8+broad*7.6+rough*1.1));
        float mineral=smoothstep(.56,.87,noise3(p*1.4+vec3(rough*.42)));
        float vein=(1.-smoothstep(.02,.18,stratum))*smoothstep(.36,.64,broad);
        float dry=clamp(broad*.6+rough*.5,0.,1.);
        vec3 base=mix(vec3(.04,.04,.039),vec3(.33,.273,.197),dry);
        base=mix(base,vec3(.45,.43,.36),mineral*.57+vein*.33);
        base*=.35+.76*rough+.29*grain;
        float beam=smoothstep(.76,.994,dot(-eye,aim));
        float falloff=1./(1.+.048*distanceEye*distanceEye);
        float lambert=max(.09,dot(normal,eye));
        float micro=.61+.37*rough+.22*grain;
        float glitter=pow(max(0.,dot(normal,eye)),18.)*pow(grain,5.)*rough;
        float intro=poolLight(vec3(-2.8,4.,-.9),15.)*facing(normal,vec3(-2.8,4.,-.9));
        float pit=poolLight(vec3(-3.,.5,26.),33.)*facing(normal,vec3(-3.,2.,25.7));
        float teal=poolLight(vec3(4.5,-8.7,39.5),76.)*facing(normal,vec3(4.1,-8.5,38.2));
        float indigo=poolLight(vec3(-5.,-6.,40.),39.)*facing(normal,vec3(-5.3,-4.8,39.));
        float umber=poolLight(vec3(.9,-9.5,46.),9.);
        float flood=poolLight(vec3(-2.,-7.,57.),65.)+poolLight(vec3(.8,-9.4,67.3),49.)*.8;
        float mirror=poolLight(vec3(-4.2,-1.7,12.4),25.);
        float clay=poolLight(vec3(6.7,-6.8,64.),34.);
        float bell=poolLight(vec3(5.2,.7,12.8),4.4);
        float sun=poolLight(vec3(4.,2.,79.),74.)*facing(normal,vec3(4.1,9.3,77.4));
        float sunnyFloor=poolLight(vec3(1.0,-7.2,78.4),11.)*smoothstep(.05,.8,normal.y);
        float moss=sun*smoothstep(.44,.67,noise3(p*1.62+vec3(rough)))*.78;
        base=mix(base,vec3(.104,.168,.044),moss);
        vec3 light=vec3(.027,.035,.043)+lamp*beam*falloff*lambert*micro*vec3(4.7,3.8,2.65);
        light+=intro*vec3(1.39,1.03,.61)+pit*vec3(.34,.44,.55);
        light+=teal*vec3(.07,1.25,.78)+indigo*vec3(.31,.15,1.22)+umber*vec3(.57,.33,.13);
        light+=flood*vec3(.027,.28,.32)+sun*vec3(1.8,1.39,.89)+sunnyFloor*vec3(2.4,1.54,.65);
        light+=mirror*vec3(.028,.21,.27)+clay*vec3(.43,.17,.078)+bell*vec3(.6,.32,.13);
        float caustic=pow(max(0.,sin(p.x*3.8+sin(p.z*2.7+time)+sin(p.y*6.))*sin(p.z*4.6+sin(p.x*2.4-time))),4.);
        light+=wet*flood*caustic*vec3(.08,.53,.49);
        vec3 color=base*light*(.7+.3*abs(normal.y))+lamp*beam*falloff*glitter*vec3(.5,.4,.28);
        float haze=1.-exp(-distanceEye*(.008+wet*.09));
        vec3 air=vec3(.008,.015,.022)+teal*vec3(.007,.06,.044)+sun*vec3(.09,.07,.044)+wet*vec3(.002,.047,.061);
        color=mix(color,air,haze);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  });
}

function waterMesh(time, path = 'main', water = pool) {
  const points = [], triangles = [];
  const count = 70;
  for (let n = 0; n <= count; n++) {
    const z = water.entry - .25 + n * (water.exit - water.entry + .83) / count;
    const { x, width } = sectionAt(z, path);
    points.push(x - width * 1.05, water.surface, z, x + width * 1.05, water.surface, z);
    if (n < count) triangles.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  return new T.Mesh(geo, new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { time, entry: { value: water.entry }, exit: { value: water.exit } }, vertexShader: worldVertex,
    fragmentShader: `
      uniform float time;
      uniform float entry;
      uniform float exit;
      varying vec3 p;
      ${noiseGLSL}
      void main(){
        vec3 eye=normalize(cameraPosition-p);
        float fresnel=pow(1.-abs(eye.y),4.);
        float flow=sin(p.z*22.7+p.x*2.+time*1.5+sin(p.x*3.7+p.z*1.8)*3.);
        float chop=noise3(vec3(p.x*3.7,p.z*8.7,time*.25));
        float spark=pow(max(0.,flow*.65+chop-0.18),8.);
        float teal=exp(-pow((p.z-entry)/6.,2.));
        float warm=exp(-pow((p.z-exit)/4.5,2.))*(entry>20. ? 1. : .14);
        vec3 color=vec3(.009,.041,.046)+fresnel*vec3(.016,.052,.054);
        float fracture=smoothstep(.28,.65,noise3(vec3(p.x*10.,p.z*5.,time*.24)));
        color+=(.19+spark*fracture*.8)*teal*vec3(.044,.29,.26);
        color+=(.3+spark)*warm*vec3(.47,.35,.17);
        if(cameraPosition.y<p.y) color*=1.24;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  }));
}

function beam(top, bottom, width, tint) {
  const axis = top.clone().sub(bottom);
  const height = axis.length();
  const geo = new T.CylinderGeometry(width * 0.22, width, height, 24, 1, true);
  const material = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(tint) } }, side: T.DoubleSide,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `
      varying vec2 uv0;
      varying vec3 n0;
      varying vec3 e;
      void main(){
        uv0=uv;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        e=-mv.xyz;
        n0=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 uv0;
      varying vec3 n0;
      varying vec3 e;
      void main(){
        float core=pow(abs(dot(normalize(n0),normalize(e))),2.);
        float fade=smoothstep(0.,.35,uv0.y)*(1.-smoothstep(.88,1.0,uv0.y));
        gl_FragColor=vec4(tint,core*fade*.3);
        #include <colorspace_fragment>
      }
    `,
  });
  const object = new T.Mesh(geo, material);
  object.position.copy(top).lerp(bottom, 0.5);
  object.quaternion.setFromUnitVectors(v(0, 1, 0), axis.normalize());
  return object;
}

function rod(group, a, b, radius, material, sides = 8) {
  const axis = b.clone().sub(a);
  const object = new T.Mesh(new T.CylinderGeometry(radius, radius, axis.length(), sides), material);
  object.position.copy(a).lerp(b, 0.5);
  object.quaternion.setFromUnitVectors(v(0, 1, 0), axis.normalize());
  group.add(object);
  return object;
}

function batchRods(group) {
  const batches = new Map();
  for (const mesh of group.children) {
    if (mesh.geometry.type !== 'CylinderGeometry') continue;
    const sides = mesh.geometry.parameters.radialSegments;
    const key = `${mesh.material.id}/${sides}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  }
  for (const meshes of batches.values()) {
    const { material } = meshes[0];
    const geo = new T.CylinderGeometry(1, 1, 1, meshes[0].geometry.parameters.radialSegments);
    const batch = new T.InstancedMesh(geo, material, meshes.length);
    meshes.forEach((mesh, i) => {
      const { radiusTop, height } = mesh.geometry.parameters;
      mesh.scale.set(radiusTop, height, radiusTop);
      mesh.updateMatrix();
      batch.setMatrixAt(i, mesh.matrix);
      group.remove(mesh);
      mesh.geometry.dispose();
    });
    group.add(batch);
  }
}

const metal = new T.MeshStandardMaterial({ color: 0x9ca5a7, roughness: .34, metalness: .48 });
const dark = new T.MeshStandardMaterial({ color: 0x242a2d, roughness: .73 });
const enamel = new T.MeshStandardMaterial({ color: 0xeba13f, roughness: .51 });
const cord = new T.MeshStandardMaterial({ color: 0xdd6823, roughness: .85 });

function gear(scene) {
  const anchor = new T.Group();
  const ropeStart = v(-.7, .27, rope.from - .53);
  const ropeEnd = v(-.7, -11.66, rope.to);
  for (const x of [-1.12, -.46]) {
    const bolt = new T.Mesh(new T.TorusGeometry(.105, .027, 6, 14), metal);
    bolt.rotation.x = -1.1;
    bolt.position.set(x, .12, 23.2);
    anchor.add(bolt);
    rod(anchor, bolt.position, ropeStart, .026, cord);
  }
  const parkedRope = new T.Group();
  rod(parkedRope, ropeStart, ropeEnd, .045, cord);
  for (let i = 0; i < 80; i++) {
    const a = ropeStart.clone().lerp(ropeEnd, i / 80);
    const b = ropeStart.clone().lerp(ropeEnd, (i + .26) / 80);
    rod(parkedRope, a, b, .047, dark, 6);
  }
  batchRods(anchor);
  batchRods(parkedRope);
  const workingRope = new T.Group();
  const unitCord = new T.CylinderGeometry(.036, .036, 1, 10);
  const incoming = new T.Mesh(unitCord, cord);
  const outgoing = new T.Mesh(unitCord, cord);
  workingRope.add(incoming, outgoing);
  scene.add(anchor, parkedRope, workingRope);

  const packed = new T.Group(), extended = new T.Group();
  const low = -11.86, high = -7.04;
  for (const x of [-.03, .83]) {
    rod(extended, v(x, low, 45.22), v(x, high, 47.15), .056, metal);
    rod(packed, v(x, low + .12, 44.74), v(x, low + 1.19, 45.06), .066, metal);
    for (let i = 0; i < 11; i++) {
      const t = i / 11;
      const y = low + (high - low) * t;
      const z = 45.22 + 1.93 * t;
      rod(extended, v(x, y, z), v(x, y + .17, z + .068), .075, dark);
      rod(extended, v(x - .073, y + .11, z + .025), v(x + .073, y + .11, z + .025), .036, enamel, 6);
    }
  }
  for (let i = 0; i < 11; i++) {
    const t = i / 11;
    rod(extended, v(-.03, low + .24 + (high - low) * t, 45.28 + 1.93 * t),
      v(.83, low + .24 + (high - low) * t, 45.28 + 1.93 * t), .043, i === 10 ? enamel : metal);
    rod(packed, v(-.03, low + .22 + .08 * i, 44.77 + .023 * i),
      v(.83, low + .22 + .08 * i, 44.77 + .023 * i), .035, i === 10 ? enamel : metal);
  }
  batchRods(packed);
  batchRods(extended);
  scene.add(packed, extended);

  const lineMaterial = new T.MeshBasicMaterial({ color: 0xc3b275 });
  const line = new T.Group();
  for (const [path, water] of [['main', pool], ['mirror', passages.mirror.pool]]) {
    for (let z = water.entry; z < water.exit; z += .45) {
      const point = q => {
        const shape = sectionAt(q, path);
        return v(shape.x + Math.min(.88, shape.width * .42), Math.min(water.surface - .17, shape.floor + .73), q);
      };
      rod(line, point(z), point(z + .45), .018, lineMaterial, 5);
    }
  }
  batchRods(line);
  scene.add(line);
  const knot = new T.Vector3(), axis = new T.Vector3(), up = v(0, 1, 0);
  function stretch(mesh, a, b) {
    axis.subVectors(b, a);
    mesh.position.copy(a).lerp(b, .5);
    mesh.scale.y = axis.length();
    mesh.quaternion.setFromUnitVectors(up, axis.normalize());
  }
  return {
    packed, extended,
    moveRope(run, active) {
      parkedRope.visible = !active;
      workingRope.visible = active;
      if (!active) return;
      knot.set(-.67, sectionAt(run.z).floor + 1.06, run.z + .42);
      stretch(incoming, ropeStart, knot);
      stretch(outgoing, knot, ropeEnd);
    },
  };
}

function formations(scene, material) {
  const geo = new T.IcosahedronGeometry(1, 2);
  const attr = geo.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i);
    const n = .86 + .15 * Math.sin(17 * x + 7 * y + 9 * z) + .11 * Math.sin(7 * x - 11 * y + 4 * z);
    attr.setXYZ(i, x * n, y * n, z * n);
  }
  geo.computeVertexNormals();
  const objects = new T.InstancedMesh(geo, material, 216);
  const transform = new T.Object3D();
  for (let i = 0; i < objects.count; i++) {
    const z = i < 30 ? random() * 9 : 18 + random() * 68;
    const shape = sectionAt(z);
    const sign = random() < .5 ? -1 : 1;
    const side = sign * (.65 + random() * .29);
    const chamber = shape.height > 8;
    const ceiling = random() < .29;
    const size = .18 + Math.pow(random(), 2) * (chamber ? 1.4 : .56);
    const x = shape.x + shape.width * side;
    const angle = ceiling ? Math.acos(side) : tau - Math.acos(side);
    const y = wallPoint(z, angle).y;
    transform.position.set(x, y + (ceiling ? -.35 : .03), z);
    transform.scale.set(size * (ceiling ? .65 : 1.2), size * (chamber ? 2.6 : 1.35), size * .84);
    transform.rotation.set(random() * .45, random() * tau, random() * .65 - .32);
    transform.updateMatrix();
    objects.setMatrixAt(i, transform.matrix);
  }
  scene.add(objects);
}

function dripstone(scene, material) {
  const geo = new T.CylinderGeometry(.055, 1, 1, 12, 12, true);
  geo.translate(0, .5, 0);
  const attr = geo.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i);
    const angle = Math.atan2(z, x);
    const fold = .84 + .14 * Math.cos(angle * 5 + y * 4) + .1 * Math.cos(angle * 9 + y * 15);
    const rib = fold * (.9 + .36 * Math.sin(y * Math.PI) + .068 * Math.cos(25 * y));
    attr.setXYZ(i, x * rib + y * y * .21, y, z * rib - .18 * y);
  }
  geo.computeVertexNormals();
  const objects = new T.InstancedMesh(geo, material, 200);
  const transform = new T.Object3D();
  for (let i = 0; i < objects.count; i++) {
    const centre = i < 88 ? 39.2 : i < 152 ? 78.9 : 56;
    const z = centre + (random() - .5) * (centre === 78.9 ? 13 : 9);
    const shape = sectionAt(z);
    const hanging = i % 3 !== 0;
    const sign = i % 2 ? 1 : -1;
    const ratio = sign * (hanging ? .13 + random() * .79 : .73 + random() * .19);
    const alongWall = Math.acos(ratio);
    const point = wallPoint(z, hanging ? alongWall : tau - alongWall);
    const size = .21 + Math.pow(random(), 3) * (hanging ? 1.24 : 1.65);
    const height = size * (hanging ? 3.2 : 2.45) + .14;
    transform.position.copy(point);
    transform.position.y += hanging ? .13 : -.11;
    transform.rotation.set(hanging ? Math.PI : 0, random() * tau, (random() - .5) * .28);
    transform.scale.set(size, height, size * (.64 + random() * .4));
    transform.updateMatrix();
    objects.setMatrixAt(i, transform.matrix);
  }
  scene.add(objects);
}

function luminousColonies(scene, time) {
  const points = [], hues = [], sizes = [];
  const palette = [new T.Color(0x54f7d8), new T.Color(0x70c9ff), new T.Color(0xb7a6ff)];
  for (let colony = 0; colony < 178; colony++) {
    const z = colony < 155 ? 35 + random() * 9.7 : 55 + random() * 15;
    const a = colony % 3 === 0 ? Math.PI * (1.04 + random() * .91) : Math.PI * (.025 + random() * .95);
    const center = wallPoint(z, a);
    const shape = sectionAt(z);
    center.x += (shape.x - center.x) * .037;
    center.y += (shape.floor + shape.height * .45 - center.y) * .047;
    const color = palette[Math.floor(random() * palette.length)];
    for (let j = 0; j < 8; j++) {
      points.push(center.x + (random() - .5) * .37, center.y + (random() - .5) * .45, center.z + (random() - .5) * .45);
      hues.push(color.r, color.g, color.b);
      sizes.push(.045 + Math.pow(random(), 2) * .18);
    }
  }
  const threadPositions = [], threadColors = [];
  for (let i = 0; i < 109; i++) {
    const z = 36.3 + random() * 6.7;
    const a = .16 + random() * 2.72;
    const point = wallPoint(z, a);
    const length = .22 + Math.pow(random(), 2) * 2.1;
    const color = palette[i % palette.length];
    const section = sectionAt(z);
    point.x += (section.x - point.x) * .028;
    for (let j = 0; j < 5; j++) {
      const t = j / 5, next = (j + 1) / 5;
      threadPositions.push(point.x + t * .09, point.y - length * t, z + t * .1,
        point.x + next * .09, point.y - length * next, z + next * .1);
      threadColors.push(color.r * .15, color.g * .35, color.b * .31, color.r * .2, color.g * .42, color.b * .38);
      points.push(point.x + next * .09, point.y - length * next, z + next * .1);
      hues.push(color.r, color.g, color.b);
      sizes.push(j === 4 ? .12 : .055);
    }
  }
  const filaments = new T.BufferGeometry();
  filaments.setAttribute('position', new T.Float32BufferAttribute(threadPositions, 3));
  filaments.setAttribute('color', new T.Float32BufferAttribute(threadColors, 3));
  scene.add(new T.LineSegments(filaments, new T.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: .46, depthWrite: false, blending: T.AdditiveBlending,
  })));
  // Sparse motes give the water and sunlit air a visible depth reference.
  for (let i = 0; i < 290; i++) {
    const z = i < 145 ? 72 + random() * 10 : 55 + random() * 17;
    const shape = sectionAt(z);
    points.push(shape.x + (random() - .5) * shape.width, shape.floor + .45 + random() * shape.height * .6, z);
    hues.push(i < 145 ? 1 : .25, i < 145 ? .75 : .75, i < 145 ? .43 : .86);
    sizes.push(.009 + random() * .023);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('hue', new T.Float32BufferAttribute(hues, 3));
  geometry.setAttribute('size', new T.Float32BufferAttribute(sizes, 1));
  const scale = { value: 500 };
  const material = new T.ShaderMaterial({
    uniforms: { time, scale }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 hue;
      attribute float size;
      uniform float time;
      uniform float scale;
      varying vec3 tint;
      varying float flutter;
      void main(){
        vec4 q=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp(scale*size/max(.18,-q.z),1.2,88.);
        tint=hue;
        flutter=.72+.28*sin(position.x*37.+position.z*12.+time*1.17);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float flutter;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float halo=exp(-d*d*5.)*(1.-smoothstep(.78,1.,d))*.44;
        float core=exp(-d*d*28.);
        gl_FragColor=vec4(tint*(.85+core*.5),flutter*(halo+core*.9));
        #include <colorspace_fragment>
      }
    `,
  });
  scene.add(new T.Points(geometry, material));
  return scale;
}

function gloves(camera) {
  const hands = new T.Group();
  camera.add(hands);
  const cuff = new T.MeshStandardMaterial({ color: 0x9f542d, roughness: .91 });
  const glove = new T.MeshStandardMaterial({ color: 0x404141, roughness: .88 });
  const pads = new T.MeshStandardMaterial({ color: 0x1b201f, roughness: .9 });
  const sphere = new T.SphereGeometry(1, 11, 8);
  const mitts = [];
  for (const sign of [-1, 1]) {
    const mitt = new T.Group();
    const palm = new T.Mesh(sphere, glove);
    palm.scale.set(.062, .079, .032);
    mitt.add(palm);
    const wrist = new T.Mesh(sphere, cuff);
    wrist.scale.set(.056, .135, .047);
    wrist.position.set(0, -.143, .021);
    wrist.rotation.x = .27;
    mitt.add(wrist);
    for (let i = 0; i < 4; i++) {
      const x = -.039 + .025 * i;
      const y = .112 - Math.abs(i - 1) * .009;
      const finger = new T.Mesh(sphere, glove);
      finger.scale.set(.013, .047, .017);
      finger.position.set(x, y, -.009);
      finger.rotation.x = -.35;
      mitt.add(finger);
      const patch = new T.Mesh(sphere, pads);
      patch.scale.set(.013, .017, .011);
      patch.position.set(x, y - .025, .008);
      mitt.add(patch);
    }
    const thumb = new T.Mesh(sphere, glove);
    thumb.scale.set(.019, .042, .021);
    thumb.position.set(-sign * .056, .013, -.004);
    thumb.rotation.z = sign * .49;
    mitt.add(thumb);
    hands.add(mitt);
    mitts.push(mitt);
  }
  return { hands, mitts };
}

export function createWorld(scene, camera) {
  seed = 11609;
  const uniforms = { lamp: { value: 1 }, wet: { value: 0 }, time: { value: 0 }, aim: { value: v(0, 0, 1) } };
  const material = rockMaterial(uniforms);
  scene.add(new T.Mesh(caveGeometry(), material));
  formations(scene, material);
  dripstone(scene, material);
  scene.add(waterMesh(uniforms.time));
  scene.add(waterMesh(uniforms.time, 'mirror', passages.mirror.pool));
  const scale = luminousColonies(scene, uniforms.time);
  const rig = gear(scene);
  const { hands, mitts } = gloves(camera);
  scene.add(new T.HemisphereLight(0xffe6c6, 0x435167, 1.15));
  const warm = new T.DirectionalLight(0xffe1ad, 2.15);
  warm.position.set(-3, 10, 4);
  scene.add(warm);
  const sky = new T.Mesh(new T.PlaneGeometry(10.2, 9.3), new T.MeshBasicMaterial({
    side: T.DoubleSide, color: 0xffefcf, toneMapped: false,
  }));
  sky.rotation.x = Math.PI / 2;
  sky.position.set(5.15, 13.9, 77.8);
  scene.add(sky);
  scene.add(beam(v(4.7, 12.5, 77.3), v(-1.6, -8.05, 78.9), 2.35, 0xffd49c));
  scene.add(beam(v(4.4, 12, 76.7), v(.9, -8.04, 75.6), 1.42, 0xffe8bd));
  scene.add(beam(v(5.2, 12.2, 78.4), v(3.2, -8.08, 81.2), .83, 0xfff0cc));
  scene.add(beam(v(-2.2, 5.2, 24.9), v(-3.9, -10.8, 29.5), .96, 0xa6c8dc));
  return {
    resize(height, fov) { scale.value = height * .5 / Math.tan(T.MathUtils.degToRad(fov * .5)); },
    update({ mode, run, time, lamp, moving }) {
      uniforms.time.value = time;
      uniforms.lamp.value = lamp ? 1 : 0;
      uniforms.wet.value = mode === 'dive' ? 1 : 0;
      camera.getWorldDirection(uniforms.aim.value);
      rig.packed.visible = !run.deployed;
      rig.extended.visible = run.deployed;
      rig.moveRope(run, mode === 'rappel');
      hands.visible = ['squeeze', 'rappel', 'ladder', 'dive', 'swim'].includes(mode);
      mitts.forEach((mitt, i) => {
        const sign = i === 0 ? -1 : 1;
        const wave = moving ? Math.sin(time * 8 + i * Math.PI) : 0;
        const grip = mode === 'ladder' || mode === 'rappel';
        const close = Math.min(1, camera.aspect / 1.2);
        mitt.position.set(sign * (grip ? .17 : .29) * close,
          (grip ? -.13 + sign * .053 : -.245) + wave * .043,
          -.58 + wave * .063);
        mitt.rotation.set(mode === 'dive' ? -.75 : -.38, sign * .13, -sign * (grip ? .31 : .61));
      });
    },
  };
}
