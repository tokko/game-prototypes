// The Magister's orrery: five orbs circle his head, one per element. The orb of the element he is attuned
// to rests in his free palm (VISUAL.md 9.5).
import * as THREE from 'three';
import { damp, lerp } from '../core/math.js';
import { bodyPatch } from './coat.js';

const RADIUS = 0.42;
const ABOVE = 0.16;              // metres over the head bone
const PACE = 0.9;                // radians a second
const palm = new THREE.Vector3();

export function createOrbs(kit, { root, sockets, uniforms }, nodes) {
  const elements = kit.data.actors.wolf.elements;
  const orbs = elements.map((element, i) => {
    const node = nodes.get(`Orb_${element}`);
    if (!node) return null;
    const { map, aoMap } = node.material;
    const light = new THREE.Color(kit.data.palette.coat[element].edge);
    const material = kit.render.makePaint({
      map, orm: aoMap, rigid: true, patch: bodyPatch('ashen', { ...uniforms, uCast: { value: light }, uTell: { value: 0 } }),
    });
    const mesh = new THREE.Mesh(node.geometry, material);
    mesh.name = `Orb_${element}`;
    root.add(mesh);
    sockets[mesh.name] = mesh;
    return { element, mesh, material, angle: (i / elements.length) * Math.PI * 2, held: 0 };
  }).filter(Boolean);

  return {
    update(active, now, dt) {
      const head = sockets.Head.position;
      const hand = sockets.Cast_L;
      palm.set(0, 0.1, 0).applyQuaternion(hand.quaternion).add(hand.position);
      palm.y += 0.09;
      for (const orb of orbs) {
        orb.held = damp(orb.held, orb.element === active ? 1 : 0, 9, dt);
        const a = orb.angle + now * PACE;
        orb.mesh.position.set(
          lerp(head.x + Math.sin(a) * RADIUS, palm.x, orb.held),
          lerp(head.y + ABOVE + Math.sin(a * 2 + now) * 0.03, palm.y, orb.held),
          lerp(head.z + Math.cos(a) * RADIUS, palm.z, orb.held),
        );
        orb.mesh.rotation.y = a * 1.7;
      }
    },
    dispose() { for (const { material } of orbs) material.dispose(); },
  };
}
