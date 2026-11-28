// Rigid-group character construction: parts authored in absolute rest-pose
// coordinates are merged per joint group (vertex colours + unlit glow) with an
// inverted-hull outline built from the outlined parts only.
import * as THREE from 'three';
import { mergeParts, buildHull, flat } from '../toon.js';

export const part = (geo, color, opts = {}) => ({ geo, color, glow: opts.glow ? 1 : 0, outline: opts.outline !== false && !opts.glow, flat: Boolean(opts.flat) });

export function lathe(profile, segments = 14, depth = 1, at = [0, 0, 0]) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), segments);
  geometry.scale(1, 1, depth);
  geometry.translate(...at);
  geometry.deleteAttribute('normal');
  geometry.computeVertexNormals();
  return geometry;
}

// Build a joint group at absolute `pivot`, parented to `parent` whose absolute
// pivot is `parentPivot`. Returns the THREE.Group.
export function rigGroup(parent, pivot, parentPivot, parts, material, ink, width, name = '') {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(pivot[0] - parentPivot[0], pivot[1] - parentPivot[1], pivot[2] - parentPivot[2]);
  parent.add(group);
  if (parts.length) {
    const prepared = parts.map(p => {
      let g = p.flat ? flat(p.geo) : p.geo;
      g.translate(-pivot[0], -pivot[1], -pivot[2]);
      return { ...p, geo: g };
    });
    const hullParts = prepared.filter(p => p.outline).map(p => ({ geo: p.geo.clone(), color: p.color }));
    const geometry = mergeParts(prepared);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    group.add(mesh);
    if (ink && hullParts.length) {
      const hullSource = mergeParts(hullParts);
      const hull = new THREE.Mesh(buildHull(hullSource, width), ink);
      hullSource.dispose();
      hull.name = 'hull';
      group.add(hull);
    }
  }
  return group;
}

// Simple tapered cylinder between two absolute points.
export function limb(a, b, r0, r1, sides = 8) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const len = start.distanceTo(end);
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 2);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize()));
  g.translate(start.x, start.y, start.z);
  return g;
}

// Capsule-like limb: tapered cylinder plus end spheres.
export function capsule(a, b, r0, r1, sides = 8) {
  const list = [limb(a, b, r0, r1, sides)];
  const s0 = new THREE.SphereGeometry(r0, sides, 6);
  s0.translate(...a);
  const s1 = new THREE.SphereGeometry(r1, sides, 6);
  s1.translate(...b);
  list.push(s0, s1);
  return list;
}

export function torus(radius, tube, at, rot = [0, 0, 0], scale = [1, 1, 1], arc = Math.PI * 2) {
  const g = new THREE.TorusGeometry(radius, tube, 5, 16, arc);
  g.rotateX(Math.PI / 2);
  g.scale(...scale);
  g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]);
  g.translate(...at);
  return g;
}

export function sphere(r, at, scale = [1, 1, 1], w = 12, h = 8) {
  const g = new THREE.SphereGeometry(r, w, h);
  g.scale(...scale);
  g.translate(...at);
  return g;
}

export function oct(r, at, scale = [1, 1, 1], rot = [0, 0, 0]) {
  const g = new THREE.OctahedronGeometry(r, 0);
  g.scale(...scale);
  g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]);
  g.translate(...at);
  return g;
}

export function cone(r, h, at, dir = [0, 1, 0], sides = 5) {
  const g = new THREE.ConeGeometry(r, h, sides);
  g.translate(0, h / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()));
  g.translate(...at);
  return g;
}

// Exponential smoothing of a flat map of numeric channels.
export function createChannels(initial) {
  const value = { ...initial };
  return {
    value,
    step(target, rate, dt) {
      const k = 1 - Math.exp(-rate * dt);
      for (const key of Object.keys(target)) {
        if (value[key] === undefined) value[key] = target[key];
        value[key] += (target[key] - value[key]) * k;
      }
    },
  };
}
