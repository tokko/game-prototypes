// Borran's crucible: the one body a cataclysm needs that no pool has. It hangs in the sky over the
// footprint, tips, and pours.
import * as THREE from 'three';

export function createProps({ render }) {
  const outline = [
    [0, 0], [0.55, 0.02], [0.86, 0.22], [1, 0.62], [1.02, 1.12], [1.16, 1.22], [1.18, 1.36], [0.98, 1.38], [0.9, 1.2], [0.86, 0.7], [0.6, 0.34], [0, 0.26],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const iron = render.makePaint({ rigid: true, glow: { hex: '#5A1606' } });
  const melt = render.makePaint({ rigid: true, glow: { hex: '#FFB03A' } });
  const dye = (geometry, hex) => {
    const c = new THREE.Color(hex);
    const colours = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colours.length; i += 3) c.toArray(colours, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return geometry;
  };
  const group = new THREE.Group();
  const pot = new THREE.Mesh(dye(new THREE.LatheGeometry(outline, 18), '#2B2024'), iron);
  const bath = new THREE.Mesh(dye(new THREE.CircleGeometry(0.93, 18).rotateX(-Math.PI / 2).translate(0, 1.16, 0), '#FF9A2E'), melt);
  const band = new THREE.Mesh(dye(new THREE.TorusGeometry(1.05, 0.07, 6, 24).rotateX(Math.PI / 2).translate(0, 0.72, 0), '#4A3A34'), iron);
  const ears = [-1, 1].map((side) => new THREE.Mesh(dye(new THREE.TorusGeometry(0.22, 0.07, 6, 12).translate(side * 1.22, 0.98, 0), '#4A3A34'), iron));
  group.add(pot, bath, band, ...ears);
  group.visible = false;
  for (const mesh of group.children) {
    mesh.userData.share = 'effects';
    render.caster(mesh);
  }
  render.solid.add(group);
  for (const mesh of [pot, bath]) {
    const example = new THREE.Mesh(mesh.geometry, mesh.material);
    render.caster(example);
    render.hold(example);
  }

  return {
    /** Shows the crucible at (x, y, z), `size` metres in radius, tipped by `tilt` towards `yaw`; null hides it. */
    crucible(o) {
      group.visible = !!o;
      if (!o) return;
      group.position.set(o.x, o.y, o.z);
      group.rotation.set(o.tilt, o.yaw, 0, 'YXZ');
      group.scale.setScalar(o.size);
    },
  };
}
