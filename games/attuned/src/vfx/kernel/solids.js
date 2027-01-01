// Conjured matter in the solid pass, with the paint material and shadows. `chunks` fly on a
// ballistic path and bounce once; `growth` rises out of the ground, stands and sinks back.
import * as THREE from 'three';
import { distanceTo } from '../../core/shapes.js';
import { rgb } from './shared.js';

const GRAVITY = 14;

// Dark stone in the evening: the faces that look at the low sun take its colour in brush marks, as
// much as the piece asks for with `sunlit`.
const SUNLIT = {
  key: 'sunlit',
  vertexPars: 'attribute float sunlit; varying float vSunlit;',
  vertex: 'vSunlit = sunlit;',
  fragmentPars: 'varying float vSunlit;',
  fragment: /* glsl */ `
  if (vSunlit > 0.0) {
    vec3 face = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
    float mark = texture2D(uBrush, vec2(vPaintAt.x + vPaintAt.z, vPaintAt.y * 2.0) * 0.45).r;
    float warm = smoothstep(0.45, 0.6, dot(face, uLightDir.xyz) + (mark - 0.5) * 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.745, 0.352, 0.117), warm * vSunlit);
  }
`,
};

/** Flat-shaded mesh from corners and faces given as corner indices. */
function solid(corners, faces) {
  const position = [];
  for (const face of faces) {
    for (let i = 1; i < face.length - 1; i++) for (const n of [face[0], face[i], face[i + 1]]) position.push(...corners[n]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A tapering prism: rings of [y, radius] with `sides` corners and a point on top. */
function spire(sides, rings, twist = 0) {
  const corners = [[0, 1, 0]];
  const faces = [];
  rings.forEach(([y, r], ring) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + ring * twist;
      const wide = r * (i % 2 ? 0.8 : 1.12);
      corners.push([Math.sin(a) * wide, y, Math.cos(a) * wide]);
    }
  });
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    faces.push([0, 1 + i, 1 + j]);
    for (let ring = 1; ring < rings.length; ring++) {
      const up = 1 + (ring - 1) * sides;
      const low = 1 + ring * sides;
      faces.push([up + i, low + i, low + j, up + j]);
    }
  }
  return solid(corners, faces);
}

// Unit size, base at y = 0 for what grows, middle at 0 for what flies.
const SHAPES = {
  // Ice: a spike, and a thin sharp flake.
  spike: { ice: true, make: () => spire(6, [[0.62, 0.115], [0, 0.17]], 0.25) },
  splinter: {
    ice: true,
    make: () => solid([[0, 0.5, 0], [0.13, 0.1, 0.03], [0.06, -0.5, 0], [-0.14, -0.12, 0.03], [0, 0, 0.07], [0, 0, -0.05]],
      [[4, 0, 3], [4, 3, 2], [4, 2, 1], [4, 1, 0], [5, 3, 0], [5, 2, 3], [5, 1, 2], [5, 0, 1]]),
  },
  rock: {
    make() {
      const g = new THREE.IcosahedronGeometry(0.5, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 0.78 + 0.4 * Math.abs(Math.sin(p.getX(i) * 9.1 + p.getY(i) * 5.3 + p.getZ(i) * 7.7));
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k);
      }
      g.deleteAttribute('uv');
      g.computeVertexNormals();
      return g;
    },
  },
  slab: {
    make: () => solid([
      [-0.42, 0, -0.1], [0.45, 0, -0.12], [0.5, 0, 0.1], [-0.48, 0, 0.12],
      [-0.4, 0.86, -0.07], [0.34, 1, -0.09], [0.38, 0.94, 0.07], [-0.44, 0.8, 0.09],
    ], [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0], [0, 1, 2, 3]]),
  },
  wedge: { make: () => spire(4, [[0.4, 0.26], [0, 0.4]], 0.1) },
  // A square shaft that tapers to a blunt point, one metre wide at the foot.
  pillar: {
    make: () => solid([
      [-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5],
      [-0.36, 0.84, -0.36], [0.36, 0.84, -0.36], [0.36, 0.84, 0.36], [-0.36, 0.84, 0.36], [0, 1, 0],
    ], [[0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0], [4, 8, 5], [5, 8, 6], [6, 8, 7], [7, 8, 4], [0, 1, 2, 3]]),
  },
  reed: { make: () => spire(3, [[0.5, 0.022], [0, 0.03]]) },
};
const FREE = 0;
const FLYING = 1;
const LYING = 2;
const GROWN = 3;
const HELD = 4;

export function createSolids({ render, world, limits, budget, rng, clock }) {
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();
  const kinds = {};
  let flying = 0;
  let grown = 0;

  // Ice lights itself a little, or its shaded side turns to the purple of the dusk.
  const ice = render.makePaint({ rigid: true, glow: { hex: '#1D4268' } });
  const rock = render.makePaint({ rigid: true, patch: SUNLIT });
  for (const [name, shape] of Object.entries(SHAPES)) {
    const capacity = name === 'spike' || name === 'splinter' ? 220 : 160;
    const mesh = new THREE.InstancedMesh(shape.make(), shape.ice ? ice : rock, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    const sunlit = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.setAttribute('sunlit', sunlit);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.userData.share = 'effects';
    mesh.receiveShadow = true;
    render.caster(mesh);
    render.solid.add(mesh);
    const example = new THREE.InstancedMesh(mesh.geometry, mesh.material, 1);
    example.setMatrixAt(0, matrix);
    example.setColorAt(0, tint);
    example.frustumCulled = false;
    example.userData.share = 'effects';
    render.caster(example);
    example.receiveShadow = true;
    render.hold(example);
    kinds[name] = {
      mesh, sunlit, capacity, highest: 0, cursor: 0,
      state: new Uint8Array(capacity),
      serial: new Uint32Array(capacity),
      // x y z, vx vy vz, size x y z, birth, until, spin speed, floor, rise, sink
      num: new Float64Array(capacity * 15),
      turn: new Float32Array(capacity * 4),
      axes: new Float32Array(capacity * 3),
    };
  }

  function slot(kind) {
    const k = kinds[kind];
    for (let i = 0; i < k.capacity; i++) {
      const index = (k.cursor + i) % k.capacity;
      if (k.state[index] === FREE) {
        k.cursor = (index + 1) % k.capacity;
        k.highest = Math.max(k.highest, index + 1);
        return index;
      }
    }
    return -1;
  }

  function dye(kind, index, hex, bright, sunlit = 0) {
    const c = rgb(hex);
    if (kinds[kind].sunlit.getX(index) !== sunlit) {
      kinds[kind].sunlit.setX(index, sunlit);
      kinds[kind].sunlit.needsUpdate = true;
    }
    kinds[kind].mesh.instanceColor.setXYZ(index, c[0] * bright, c[1] * bright, c[2] * bright);
    kinds[kind].mesh.instanceColor.needsUpdate = true;
  }

  function size3(num, at, size) {
    if (typeof size === 'number') num[at] = num[at + 1] = num[at + 2] = size;
    else for (let i = 0; i < 3; i++) num[at + i] = size[i];
  }

  /** Turns +Y towards a direction and by `roll` about it. */
  function aim(k, index, dx, dy, dz, roll) {
    axis.set(dx, dy, dz).normalize();
    quaternion.setFromUnitVectors(UP, axis);
    spin.setFromAxisAngle(UP, roll);
    quaternion.multiply(spin).toArray(k.turn, index * 4);
  }

  const pick = (range) => (typeof range === 'number' ? range : rng.range(range[0], range[1]));

  const module = {
    /**
     * Throws `n` pieces: { shape, n, imp, x, y, z, spread, dir, cone, speed, up, size (number, [from, to]
     * or [x, y, z] in `sizes`), hex or a list, bright, sunlit 0..1, life, spin }.
     */
    chunks(o) {
      const k = kinds[o.shape];
      const n = Math.min(budget.count(o.n, o.imp ?? 2), limits.chunks - flying);
      const [dx, dy, dz] = o.dir ?? [0, 0, 0];
      const cone = o.cone ?? 1;
      for (let i = 0; i < n; i++) {
        const index = slot(o.shape);
        if (index < 0) return;
        const at = index * 15;
        const { num } = k;
        const turn = rng.next() * 6.2832;
        const h = rng.next() * 2 - 1;
        const flat = Math.sqrt(1 - h * h);
        const ux = Math.cos(turn) * flat;
        const uz = Math.sin(turn) * flat;
        const speed = pick(o.speed ?? 3);
        const spread = (o.spread ?? 0) * Math.cbrt(rng.next());
        num[at] = o.x + ux * spread;
        num[at + 1] = o.y + h * spread;
        num[at + 2] = o.z + uz * spread;
        num[at + 3] = (dx * (1 - cone) + ux * cone) * speed;
        num[at + 4] = (dy * (1 - cone) + h * cone) * speed + pick(o.up ?? 0);
        num[at + 5] = (dz * (1 - cone) + uz * cone) * speed;
        size3(num, at + 6, o.sizes ?? pick(o.size ?? 0.2));
        num[at + 9] = clock.now + pick(o.delay ?? 0);
        num[at + 10] = num[at + 9] + pick(o.life ?? [1, 1.6]);
        num[at + 11] = pick(o.spin ?? [4, 14]);
        num[at + 12] = Math.max(0.03, num[at + 7] * 0.12);
        aim(k, index, ux, h, uz, turn);
        k.axes[index * 3] = uz;
        k.axes[index * 3 + 1] = ux;
        k.axes[index * 3 + 2] = h;
        k.state[index] = FLYING;
        k.serial[index]++;
        flying++;
        dye(o.shape, index, Array.isArray(o.hex) ? rng.pick(o.hex) : o.hex ?? '#ffffff', (o.bright ?? 1) * rng.range(0.85, 1.15), o.sunlit);
      }
    },

    /**
     * One piece that grows out of the ground: { shape, x, z, y?, dir (leaning, default up), size
     * (number or [x, y, z]), hex, bright, sunlit, delay, rise, stay, sink, roll }.
     */
    growth(o) {
      if (grown >= limits.growth && (o.imp ?? 2) < 3) return false;
      const index = slot(o.shape);
      if (index < 0) return false;
      const k = kinds[o.shape];
      const at = index * 15;
      const { num } = k;
      num[at] = o.x;
      num[at + 1] = o.y ?? world.groundY(o.x, o.z) - 0.05;
      num[at + 2] = o.z;
      size3(num, at + 6, o.size ?? 0.5);
      num[at + 9] = clock.now + (o.delay ?? 0);
      num[at + 10] = num[at + 9] + (o.stay ?? 4);
      num[at + 13] = o.rise ?? 0.1;
      num[at + 14] = o.sink ?? 0.35;
      const [dx, dy, dz] = o.dir ?? [0, 1, 0];
      aim(k, index, dx, dy, dz, o.roll ?? rng.next() * 6.2832);
      k.state[index] = GROWN;
      k.serial[index]++;
      grown++;
      dye(o.shape, index, o.hex ?? '#ffffff', o.bright ?? 1, o.sunlit);
      return true;
    },

    /** Ice inside a shape sinks away at once. */
    melt(shape) {
      const k = kinds.spike;
      for (let i = 0; i < k.highest; i++) {
        const at = i * 15;
        if (k.state[i] !== GROWN || distanceTo(shape, k.num[at], k.num[at + 2]) > 0.8) continue;
        k.num[at + 10] = Math.min(k.num[at + 10], clock.now + rng.next() * 0.3);
      }
    },

    /** A piece that its owner places every frame with `set(x, y, z, dir, size, roll)`. */
    hold(o) {
      const index = slot(o.shape);
      if (index < 0) return null;
      const k = kinds[o.shape];
      k.state[index] = HELD;
      const mine = ++k.serial[index];
      dye(o.shape, index, o.hex ?? '#ffffff', o.bright ?? 1, o.sunlit);
      k.mesh.setMatrixAt(index, matrix.makeScale(0, 0, 0));
      return {
        set(x, y, z, dir, size, roll = 0) {
          if (k.serial[index] !== mine) return;
          aim(k, index, dir[0], dir[1], dir[2], roll);
          quaternion.fromArray(k.turn, index * 4);
          position.set(x, y, z);
          if (typeof size === 'number') scale.setScalar(size);
          else scale.set(size[0], size[1], size[2]);
          k.mesh.setMatrixAt(index, matrix.compose(position, quaternion, scale));
        },
        tint(hex, bright = 1) { if (k.serial[index] === mine) dye(o.shape, index, hex, bright, o.sunlit); },
        end() {
          if (k.serial[index] !== mine) return;
          k.serial[index]++;
          k.state[index] = FREE;
          k.mesh.setMatrixAt(index, matrix.makeScale(0, 0, 0));
        },
      };
    },

    update(dt) {
      const { now } = clock;
      for (const name in kinds) {
        const k = kinds[name];
        const { num, mesh } = k;
        let last = 0;
        for (let i = 0; i < k.highest; i++) {
          const state = k.state[i];
          if (state === FREE) continue;
          last = i + 1;
          if (state === HELD) continue;
          const at = i * 15;
          const age = now - num[at + 9];
          let grow = 1;
          if (age < 0) {
            mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
            continue;
          }
          if (state === GROWN) {
            const rise = Math.min(1, age / num[at + 13]);
            const gone = (now - num[at + 10]) / num[at + 14];
            if (gone >= 1) {
              k.state[i] = FREE;
              grown--;
              mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
              continue;
            }
            // Shoots past its height by a sixth and settles.
            const over = rise < 1 ? rise * (2 - rise) * 1.16 : 1 + 0.16 * Math.max(0, 1 - (age - num[at + 13]) / 0.08);
            grow = over * (gone > 0 ? 1 - gone * gone : 1);
          } else {
            const left = num[at + 10] - now;
            if (left <= 0) {
              k.state[i] = FREE;
              flying--;
              mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
              continue;
            }
            grow = Math.min(1, left / 0.2);
            if (state === FLYING && dt > 0) {
              num[at + 4] -= GRAVITY * dt;
              for (let n = 0; n < 3; n++) num[at + n] += num[at + 3 + n] * dt;
              const ground = world.groundY(num[at], num[at + 2]) + num[at + 12];
              if (num[at + 1] < ground) {
                num[at + 1] = ground;
                if (num[at + 4] > -1.6) k.state[i] = LYING;
                num[at + 4] *= -0.35;
                num[at + 3] *= 0.45;
                num[at + 5] *= 0.45;
                num[at + 11] *= 0.5;
              }
              spin.setFromAxisAngle(axis.fromArray(k.axes, i * 3), num[at + 11] * dt);
              quaternion.fromArray(k.turn, i * 4).premultiply(spin).normalize().toArray(k.turn, i * 4);
            }
          }
          quaternion.fromArray(k.turn, i * 4);
          position.set(num[at], num[at + 1], num[at + 2]);
          scale.set(num[at + 6], num[at + 7], num[at + 8]).multiplyScalar(grow);
          if (state === GROWN) scale.set(num[at + 6] * Math.min(1, 0.4 + grow * 0.6), num[at + 7] * grow, num[at + 8] * Math.min(1, 0.4 + grow * 0.6));
          mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
        }
        k.highest = last;
        mesh.count = last;
        mesh.visible = last > 0;
        if (last) mesh.instanceMatrix.needsUpdate = true;
      }
    },

    clear() {
      for (const name in kinds) {
        const k = kinds[name];
        k.state.fill(FREE);
        k.highest = 0;
        for (let i = 0; i < k.capacity; i++) k.serial[i]++;
      }
      flying = grown = 0;
    },

    live: () => flying + grown,
  };
  return module;
}
