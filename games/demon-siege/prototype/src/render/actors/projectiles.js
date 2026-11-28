// Ice bolt (long, level, fast spindle with ribbon trail) and loose soul
// (round, upright, hovering teardrop with halo and ground glow).
import * as THREE from 'three';
import { basicMaterial, additiveMaterial, TAU, lerp } from '../toon.js';

const ICE_TIP = new THREE.Color('#e8fbff');
const ICE_LIGHT = new THREE.Color('#a1e7fa');
const ICE_MID = new THREE.Color('#61c9f1');
const ICE_DEEP = new THREE.Color('#3084b5');

export function boltGeometry() {
  // Spindle along +Z: front pyramid 0.5, rear 0.2, width 0.14, six sides.
  const sides = 6;
  const ring = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * TAU;
    ring.push([Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0]);
  }
  const front = [0, 0, 0.5];
  const back = [0, 0, -0.2];
  const pos = [];
  const col = [];
  const tmp = new THREE.Color();
  for (let k = 0; k < sides; k++) {
    const a = ring[k];
    const b = ring[(k + 1) % sides];
    const up = (a[1] + b[1]) / 2;
    for (const [tri, isFront] of [[[a, b, front], true], [[b, a, back], false]]) {
      tmp.copy(up > 0.02 ? ICE_LIGHT : up < -0.02 ? ICE_DEEP : ICE_MID);
      tri.forEach((p, i) => {
        pos.push(...p);
        const c = isFront && i === 2 ? ICE_TIP : tmp;
        col.push(c.r, c.g, c.b);
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export function createBoltMesh(shared) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(shared.boltGeo, shared.boltMat);
  const hull = new THREE.Mesh(shared.boltHull, shared.boltHullMat);
  core.renderOrder = 11;
  hull.renderOrder = 10;
  group.add(hull, core);
  // Tapered ribbon trail: two crossed quads behind the spindle.
  const trailMat = additiveMaterial({ map: shared.trailTex, color: 0x7cf0f1, opacity: 0.85, side: THREE.DoubleSide });
  for (const rz of [0, Math.PI / 2]) {
    const trail = new THREE.Mesh(shared.trailGeo, trailMat);
    trail.rotation.z = rz;
    trail.renderOrder = 9;
    group.add(trail);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: shared.glowTex, color: 0x7cf0f1, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
  glow.material.toneMapped = false;
  glow.scale.setScalar(0.5);
  glow.position.z = 0.15;
  glow.renderOrder = 12;
  group.add(glow);
  group.userData = { trailMat, glow };
  return group;
}

export function soulGeometries() {
  const profile = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    // Teardrop: round bottom, pointed top. Height 0.42, width 0.30.
    const y = t * 0.42;
    const r = t < 0.55 ? Math.sin((t / 0.55) * Math.PI / 2) * 0.15 : 0.15 * Math.cos(((t - 0.55) / 0.45) * Math.PI / 2) ** 1.4;
    profile.push(new THREE.Vector2(Math.max(0.0005, r), y - 0.17));
  }
  const body = new THREE.LatheGeometry(profile, 16);
  return { body };
}

export function createSoulMesh(shared) {
  const group = new THREE.Group();
  const lift = new THREE.Group();
  group.add(lift);
  const bodyMat = basicMaterial({ color: 0x19f1f1, transparent: true, opacity: 0.85 });
  const body = new THREE.Mesh(shared.soulBody, bodyMat);
  body.renderOrder = 11;
  const core = new THREE.Mesh(shared.soulBody, basicMaterial({ color: 0xe4fdfc }));
  core.scale.setScalar(0.5);
  core.position.y = -0.03;
  core.renderOrder = 12;
  const shellMat = additiveMaterial({ color: 0x7cf0f1, opacity: 0.35 });
  const shell = new THREE.Mesh(shared.soulBody, shellMat);
  shell.scale.setScalar(1.25);
  shell.renderOrder = 13;
  const haloMat = new THREE.SpriteMaterial({ map: shared.glowTex, color: 0x19f1f1, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 });
  haloMat.toneMapped = false;
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(0.9);
  halo.renderOrder = 10;
  lift.add(halo, body, core, shell);
  const groundMat = additiveMaterial({ map: shared.glowTex, color: 0x19c8d0, opacity: 0.5 });
  const ground = new THREE.Mesh(shared.groundGeo, groundMat);
  ground.position.y = 0.03;
  ground.renderOrder = 2;
  group.add(ground);
  group.userData = { lift, body, core, shell, halo, ground, bodyMat, shellMat, haloMat, groundMat, coreMat: core.material };
  return group;
}

export function soulBob(group, time, value, age) {
  const { lift } = group.userData;
  const rise = Math.min(1, age / 0.4);
  const y = lerp(0.5, 0.85, 1 - (1 - rise) ** 3) + Math.sin(time * TAU * 0.6) * 0.06;
  lift.position.y = y;
  lift.scale.setScalar(0.85 + 0.05 * value);
}
