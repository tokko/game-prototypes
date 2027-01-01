// Loads models, textures and clips. Nothing here rejects: a missing file gives a grey
// placeholder and one log line.
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GREY = 0x808080;

function placeholderTexture() {
  const texture = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

function placeholderModel() {
  const scene = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: GREY, name: 'placeholder' });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), material);
  box.name = 'placeholder';
  box.position.y = 0.25;
  scene.add(box);
  return { scene, nodes: new Map([[box.name, box]]), materials: new Map([[material.name, material]]) };
}

function indexModel(gltf) {
  const nodes = new Map();
  const materials = new Map();
  gltf.scene.traverse((object) => {
    if (object.name) nodes.set(object.name, object);
    for (const material of [object.material].flat()) {
      if (material?.name) materials.set(material.name, material);
    }
  });
  return { scene: gltf.scene, nodes, materials };
}

export function createAssets({ base = './assets/', tier = 'high' } = {}) {
  const cache = new Map();
  const listeners = [];
  const reported = new Set();
  const progress = { loaded: 0, total: 0 };
  const draco = new DRACOLoader().setDecoderPath('./vendor/three/examples/jsm/libs/draco/gltf/');
  const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
  const textureLoader = new THREE.TextureLoader();

  const notify = () => listeners.forEach((fn) => fn(progress));

  function load(key, path, run, fallback) {
    if (!cache.has(key)) {
      progress.total++;
      notify();
      cache.set(key, run(base + path).catch((error) => {
        if (!reported.has(path)) {
          reported.add(path);
          console.warn(`asset missing: ${path} (${error?.message ?? 'not found'})`);
        }
        return fallback();
      }).finally(() => {
        progress.loaded++;
        notify();
      }));
    }
    return cache.get(key);
  }

  async function get(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));
    return response;
  }

  const json = (path) => load(`json:${path}`, path, async (url) => (await get(url)).json(), () => null);
  const bin = (path) => load(`bin:${path}`, path, async (url) => (await get(url)).arrayBuffer(), () => new ArrayBuffer(0));

  return {
    tier,
    progress,
    onProgress: (fn) => listeners.push(fn),
    gltf: (path) => load(`gltf:${path}`, path, async (url) => indexModel(await gltfLoader.loadAsync(url)), placeholderModel),
    texture(path, { srgb = true, repeat = false, flipY = false } = {}) {
      return load(`texture:${srgb}:${repeat}:${flipY}:${path}`, path, async (url) => {
        const texture = await textureLoader.loadAsync(url);
        texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        texture.flipY = flipY;
        texture.needsUpdate = true;
        return texture;
      }, placeholderTexture);
    },
    /** `path` names the .clips.json; the .clips.bin beside it comes with it as `bin`. */
    async clips(path) {
      const stem = path.replace(/\.json$/, '');
      const [header, buffer] = await Promise.all([json(`${stem}.json`), bin(`${stem}.bin`)]);
      const empty = { kind: null, rate: 30, bones: [], roles: {}, clips: {} };
      return { ...(header && buffer.byteLength ? header : empty), bin: buffer };
    },
    json,
    bin,
    image: (path) => base + path,
  };
}
