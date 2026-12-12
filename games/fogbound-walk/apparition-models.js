import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const packs = {
  'window-woman': ['woman_far', 'woman_near'],
  'forest-shadow': ['beast_body', 'beast_hand'],
  'distant-figure': ['figure_lean', 'figure_stand', 'figure_hand'],
  angel: ['angel_0', 'angel_1', 'angel_2', 'angel_3'],
  ceiling: ['ceiling_woman'],
  sob: ['sob_back', 'sob_turn'],
  wraith: ['wraith'],
  crosser: ['crosser_run', 'crosser_low', 'crosser_window'],
};

export function createApparitionModels() {
  const loader = new GLTFLoader(), poses = new Map(), textureNames = new Map(), visuals = [];
  for (const [pack, names] of Object.entries(packs)) {
    load(pack, names);
  }
  async function load(pack, names) {
    try {
      const { scene } = await loader.loadAsync(new URL(`./assets/procedural/${pack}.glb`, import.meta.url).href);
      const entries = names.map((name) => {
        const pose = scene.getObjectByName(name);
        if (!pose) throw new Error(`Missing model pose ${name}`);
        return [name, pose];
      });
      for (const [name, pose] of entries) poses.set(name, pose);
    } catch (error) {
      console.warn(`Using the painted fallback for ${pack}`, error);
    }
  }
  return {
    art(name, texture) {
      textureNames.set(texture, name);
      return texture;
    },
    visual(width, height, material, { front, depth, fill = 0, mappedFill = false, offset, tint = 1 } = {}) {
      const group = new THREE.Object3D();
      group.material = material;
      const fallback = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
      group.add(fallback);
      const instances = new Map();
      let active, eyes, eyeHome;
      group.attachEyes = (overlay) => {
        eyes = overlay;
        overlay.updateMatrix();
        eyeHome = overlay.matrix.clone();
        group.add(overlay);
      };
      visuals.push(() => {
        const name = textureNames.get(material.map), source = poses.get(name);
        if (source && !instances.has(name)) {
          const model = source.clone(true), surfaces = [];
          if (depth !== undefined) {
            const bounds = new THREE.Box3().setFromObject(model);
            const modelDepth = bounds.max.z - bounds.min.z;
            model.scale.z = Math.min(1, depth / Math.max(modelDepth, 0.001));
            model.position.z = front - bounds.max.z * model.scale.z;
          }
          if (offset) model.position.add(new THREE.Vector3(...offset));
          model.traverse((part) => {
            if (!part.isMesh) return;
            part.material = part.material.clone();
            const surface = part.material;
            if (fill && (!mappedFill || surface.map) && surface.emissive && !surface.emissive.getHex()) {
              surface.emissive.copy(surface.color);
              surface.emissiveMap = surface.map;
              surface.emissiveIntensity = fill;
            }
            if (!surface.transparent) {
              // Draw between lamp halos and glass, while keeping normal mesh occlusion.
              surface.transparent = true;
              surface.blending = THREE.NoBlending;
              surface.alphaHash = true;
              surface.forceSinglePass = true;
            }
            surfaces.push({ part, surface, color: surface.color.clone(), opacity: surface.opacity });
          });
          const anchor = model.getObjectByName('eye_anchor');
          instances.set(name, { model, surfaces, anchor });
        }
        const next = instances.get(name);
        if (next !== active) {
          if (active) group.remove(active.model);
          if (next) group.add(next.model);
          if (eyes) {
            const anchor = next?.anchor;
            (anchor || group).add(eyes);
            if (anchor) {
              eyes.position.set(0, 0, 0);
              eyes.quaternion.identity();
              eyes.scale.setScalar(1);
            } else {
              eyeHome.decompose(eyes.position, eyes.quaternion, eyes.scale);
            }
          }
          active = next;
        }
        fallback.visible = !active;
        fallback.renderOrder = group.renderOrder;
        if (!active) return;
        active.model.visible = material.opacity > 0;
        for (const { part, surface, color, opacity } of active.surfaces) {
          part.renderOrder = group.renderOrder;
          surface.opacity = opacity * material.opacity;
          surface.color.copy(color).multiply(material.color).multiplyScalar(tint);
        }
      });
      return group;
    },
    update() { for (const update of visuals) update(); },
  };
}
