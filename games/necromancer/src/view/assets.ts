import {
  Box3, EquirectangularReflectionMapping, Group, LoadingManager, RepeatWrapping,
  SRGBColorSpace, TextureLoader, Vector3, type Object3D, type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import basisScript from 'three/addons/libs/basis/basis_transcoder.js?url';
import basisWasm from 'three/addons/libs/basis/basis_transcoder.wasm?url';

export const assetUrl = (name: string) => `${import.meta.env.BASE_URL}assets/${name}`;

export async function loadAssets(renderer: WebGLRenderer) {
  const decoderPaths = new LoadingManager().setURLModifier((url) => {
    if (url.endsWith('/basis_transcoder.js')) return basisScript;
    if (url.endsWith('/basis_transcoder.wasm')) return basisWasm;
    return url;
  });
  const ktx = new KTX2Loader(decoderPaths).setTranscoderPath('basis/').detectSupport(renderer);
  ktx.setWorkerLimit(2);
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  const textureLoader = new TextureLoader();
  const model = (name: string) => gltf.loadAsync(assetUrl(name));
  const texture = async (name: string, color = true) => {
    const result = await textureLoader.loadAsync(assetUrl(name));
    result.wrapS = result.wrapT = RepeatWrapping;
    result.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    if (color) result.colorSpace = SRGBColorSpace;
    return result;
  };
  const [wall, distantWall, tree, chapel, cannon, crate, brazier, musket, sabre, horse, soldier, gloves,
    motion1, motion2, pasture, mud, moss, wool, leather, sky] = await Promise.all([
    model('stone-wall-lod0.glb'), model('stone-wall-lod2.glb'), model('spooky-tree-lod2.glb'),
    model('chapel-ruin.glb'), model('bronze-field-cannon-lod2.glb'), model('pine-supply-crate-lod1.glb'),
    model('bronze-tripod-brazier-lod1.glb'), model('flintlock-musket.glb'), model('cavalry-sabre.glb'),
    model('Horse.glb'), model('soldier.glb'), model('wizard-gloves.glb'), model('soldier-motion-1.glb'), model('soldier-motion-2.glb'),
    texture('pasture.webp'), texture('mud.webp'), texture('moss.webp'), texture('wool-normal.webp', false),
    texture('leather-normal.webp', false), texture('overcast.webp'),
  ]);
  ktx.dispose();
  sky.mapping = EquirectangularReflectionMapping;
  return {
    wall: wall.scene, distantWall: distantWall.scene, tree: tree.scene, chapel: chapel.scene,
    cannon: cannon.scene, crate: crate.scene, brazier: brazier.scene, musket: musket.scene,
    sabre: sabre.scene.getObjectByName('Sword') ?? sabre.scene,
    horse: horse.scene, horseClips: horse.animations, soldier: soldier.scene, gloves: gloves.scene,
    soldierClips: [...motion1.animations, ...motion2.animations], pasture, mud, moss, wool, leather, sky,
  };
}

export type Assets = Awaited<ReturnType<typeof loadAssets>>;

export function fitAsset(model: Object3D, width: number, height: number, depth: number): Group {
  const root = new Group();
  const object = model.clone(true);
  const bounds = new Box3().setFromObject(object);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  root.scale.set(width / size.x, height / size.y, depth / size.z);
  object.position.sub(new Vector3(center.x, bounds.min.y, center.z));
  root.add(object);
  return root;
}
