// Stand-in for src/vfx: flat debug drawing of what the simulation says is there (zones, tells,
// projectiles, beams, bulwarks, wards, ritual lines and footprints, the aim preview) and short
// flashes for arrivals, hits and reactions.
import * as THREE from 'three';

const VERTEX = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying vec3 vWorld;
void main() {
  gl_FragColor = vec4(attunedFog(uColor, vWorld), uAlpha * attunedDepth());
  #include <colorspace_fragment>
}`;

/** Flat geometry in the xz plane for any shape of core/shapes.js. */
function flatGeometry(shape) {
  if (shape.type === 'multi') {
    const parts = shape.items.map((item) => flatGeometry(item).toNonIndexed());
    const merged = new THREE.BufferGeometry();
    const positions = parts.flatMap((g) => Array.from(g.attributes.position.array));
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return merged;
  }
  const outline = new THREE.Shape();
  if (shape.type === 'disc') {
    outline.absarc(shape.x, shape.z, shape.r, 0, Math.PI * 2);
  } else if (shape.type === 'ring') {
    outline.absarc(shape.x, shape.z, shape.r, 0, Math.PI * 2);
    const hole = new THREE.Path();
    hole.absarc(shape.x, shape.z, shape.r0, 0, Math.PI * 2, true);
    outline.holes.push(hole);
  } else if (shape.type === 'sector') {
    // A yaw a points along (sin a, cos a): the plane angle is PI/2 - a.
    const from = Math.PI / 2 - shape.yaw - shape.half;
    const to = Math.PI / 2 - shape.yaw + shape.half;
    const r0 = shape.r0 ?? 0;
    outline.moveTo(shape.x + Math.cos(from) * r0, shape.z + Math.sin(from) * r0);
    outline.absarc(shape.x, shape.z, shape.r, from, to, false);
    if (r0) outline.absarc(shape.x, shape.z, r0, to, from, true);
    else outline.lineTo(shape.x, shape.z);
  } else if (shape.type === 'capsule') {
    const angle = Math.atan2(shape.bz - shape.az, shape.bx - shape.ax);
    outline.absarc(shape.bx, shape.bz, shape.r, angle - Math.PI / 2, angle + Math.PI / 2, false);
    outline.absarc(shape.ax, shape.az, shape.r, angle + Math.PI / 2, angle + (Math.PI * 3) / 2, false);
  } else {
    outline.moveTo(shape.pts[0], shape.pts[1]);
    for (let i = 2; i < shape.pts.length; i += 2) outline.lineTo(shape.pts[i], shape.pts[i + 1]);
  }
  return new THREE.ShapeGeometry(outline, 20).rotateX(Math.PI / 2);
}

export async function createVfx({ render, world, data, bus }) {
  const recipes = new Map();
  const colourOf = (element) => data.elements[element]?.signal ?? data.palette.impact;
  const geometries = new WeakMap();
  const ball = new THREE.SphereGeometry(1, 12, 8);
  const tube = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2);
  const flashes = [];
  const pool = [];
  let used = 0;

  const material = (colour, alpha) => render.makeFx({
    vertex: VERTEX,
    fragment: FRAGMENT,
    uniforms: { uColor: { value: new THREE.Color(colour) }, uAlpha: { value: alpha } },
  });

  const example = new THREE.Mesh(ball, material('#ffffff', 0.5));
  example.material.side = THREE.DoubleSide;
  render.hold(example);

  function mesh(geometry, colour, alpha) {
    let item = pool[used];
    if (!item) {
      item = new THREE.Mesh(geometry, material(colour, alpha));
      item.material.side = THREE.DoubleSide;
      item.frustumCulled = false;
      render.fx.add(item);
      pool[used] = item;
    }
    used++;
    item.visible = true;
    item.geometry = geometry;
    item.material.uniforms.uColor.value.set(colour);
    item.material.uniforms.uAlpha.value = alpha;
    item.position.set(0, 0, 0);
    item.scale.setScalar(1);
    item.rotation.set(0, 0, 0);
    return item;
  }

  function flat(shape, colour, alpha, lift = 0.06) {
    let geometry = geometries.get(shape);
    if (!geometry) {
      geometry = flatGeometry(shape);
      const at = geometry.attributes.position;
      for (let i = 0; i < at.count; i++) at.setY(i, world.groundY(at.getX(i), at.getZ(i)));
      geometries.set(shape, geometry);
    }
    mesh(geometry, colour, alpha).position.y = lift;
  }

  function sphere(x, y, z, r, colour, alpha) {
    const item = mesh(ball, colour, alpha);
    item.position.set(x, y, z);
    item.scale.setScalar(r);
  }

  function line(ax, ay, az, bx, by, bz, width, colour, alpha) {
    const item = mesh(tube, colour, alpha);
    item.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    item.lookAt(bx, by, bz);
    item.scale.set(width, width, Math.hypot(bx - ax, by - ay, bz - az) || 0.01);
  }

  const flash = (e, seconds, draw) => flashes.push({ until: e.time + seconds, draw });
  bus.on('spell.arrive', (e) => {
    if (e.shape) flash(e, 0.3, () => flat(e.shape, colourOf(e.element), 0.45, 0.1));
  });
  bus.on('hit', (e) => flash(e, 0.12, () => sphere(e.x, e.y, e.z, 0.3, colourOf(e.element), 0.8)));
  bus.on('reaction', (e) => flash(e, 0.35, () => sphere(e.x, e.y, e.z, 1.1, colourOf(e.trigger), 0.35)));
  bus.on('heal', (e) => flash(e, 0.3, () => sphere(e.x, e.y, e.z, 0.45, data.palette.life, 0.5)));

  function path(points, count, colour) {
    for (let i = 1; i < count; i++) {
      const ax = points[i * 2 - 2];
      const az = points[i * 2 - 1];
      const bx = points[i * 2];
      const bz = points[i * 2 + 1];
      line(ax, world.groundY(ax, az) + 0.15, az, bx, world.groundY(bx, bz) + 0.15, bz, 0.12, colour, 0.9);
    }
  }

  function wards(s) {
    for (const a of s.actors) {
      if (!a.alive || a.down || a.ward.v <= 0) continue;
      const colour = colourOf(a.ward.element);
      const share = a.ward.v / a.ward.max;
      sphere(a.x, a.y + a.h * 0.5, a.z, 1, colour, 0.08 + share * 0.14);
      pool[used - 1].scale.set(a.r + 0.45, a.h * 0.6, a.r + 0.45);
    }
  }

  return {
    update(s, alpha, dt, ui) {
      used = 0;
      for (const zone of s.zones) flat(zone.shape, colourOf(zone.element), 0.3);
      for (const solid of s.solids) {
        flat(solid.shape, data.palette.rock.light, 0.7, solid.h * 0.5);
        flat(solid.shape, data.palette.rock.mid, 0.7, solid.h);
      }
      for (const threat of s.threats) {
        if (threat.kind === 'projectile') continue;
        flat(threat.shape, data.palette.ashen.tell, 0.28, 0.08);
      }
      for (const p of s.projectiles) {
        const x = p.px + (p.x - p.px) * alpha;
        const y = p.py + (p.y - p.py) * alpha;
        const z = p.pz + (p.z - p.pz) * alpha;
        const colour = p.side === 'ashen' ? data.palette.ashen.tellFront : colourOf(p.element);
        sphere(x, y, z, Math.max(p.r, 0.12) * 1.4, colour, 0.95);
        line(x, y, z, x - p.vx * 0.04, y - p.vy * 0.04, z - p.vz * 0.04, 0.05, colour, 0.6);
      }
      for (const b of s.beams) {
        line(b.ax, b.ay, b.az, b.bx, b.by, b.bz, 0.06 + b.ramp * 0.18, colourOf(data.spells[b.spell]?.element), 0.75);
      }
      for (const b of s.bulwarks) {
        const segments = 7;
        for (let i = 0; i < segments; i++) {
          const a0 = b.yaw - b.half + (i / segments) * b.half * 2;
          const a1 = a0 + (b.half * 2) / segments - 0.03;
          for (const height of [0.4, 1.2, 2, 2.8]) {
            line(b.x + Math.sin(a0) * b.r, b.y + height, b.z + Math.cos(a0) * b.r,
              b.x + Math.sin(a1) * b.r, b.y + height, b.z + Math.cos(a1) * b.r,
              0.09, s.time < b.perfectUntil ? '#FFF6DC' : data.palette.identity.minotaur, 0.8);
          }
        }
      }
      wards(s);
      for (const ritual of s.rituals) {
        const colour = colourOf(ritual.dominant);
        flat({ type: 'ring', x: ritual.x, z: ritual.z, r: 1.8, r0: 1.55 }, colour, 0.9);
        if (ritual.line) path(ritual.line, ritual.lineCount, colour);
        if (ritual.footprint) flat(ritual.footprint.shape, colour, ritual.phase === 'striking' ? 0.5 : 0.22, 0.12);
        ritual.sigils.forEach((sigil, i) => sphere(ritual.x + Math.sin(i * 1.26) * 1.7, ritual.y + 1.4,
          ritual.z + Math.cos(i * 1.26) * 1.7, 0.16, colourOf(sigil.element), 0.95));
      }
      if (ui.aiming?.preview.shape) flat(ui.aiming.preview.shape, '#F5EBD0', 0.35, 0.14);
      for (let i = flashes.length - 1; i >= 0; i--) {
        if (s.time > flashes[i].until || s.time < flashes[i].until - 1) flashes.splice(i, 1);
      }
      for (const f of flashes) f.draw();
      for (let i = used; i < pool.length; i++) pool[i].visible = false;
    },
    register(key, recipe) {
      if (recipes.has(key)) throw new Error(`vfx recipe ${key} registered twice`);
      recipes.set(key, recipe);
    },
    has: (key) => recipes.has(key),
    kernel: {},
    stats: () => ({ particles: 0, decals: 0, ribbons: 0, meshes: used }),
  };
}
