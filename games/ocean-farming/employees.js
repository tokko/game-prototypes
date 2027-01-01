import * as THREE from 'three';
import { beachProbe } from './diver.js';
import { roster, specialists } from './roster.js';
import { createDiveShift } from './elena-shift.js';
import { createChefShift } from './chef-shift.js';
import { createStationShift } from './station-shifts.js';
import { crewFace } from './crew-face.js';

export function createEmployees(scene,renderer) {
  let sky, loading=false;
  const employees=specialists.map(id=>{
    const body=new THREE.Group();
    body.name=roster[id].name;
    body.visible=false;
    scene.add(body);
    return {id,body,retry:0};
  });

  // Stream a single dressed rig at a time, only for hires near the player.
  async function load(person) {
    loading=true;
    const {id,body}=person;
    try {
      const {GLTFLoader}=await import('./vendor/three/loaders/GLTFLoader.js');
      const url=new URL('./assets/crew/'+id+'.glb',import.meta.url);
      const {scene:character,animations}=await new GLTFLoader().loadAsync(url.href);
      sky??=beachProbe(renderer);
      const mixer=new THREE.AnimationMixer(character);
      const moves=new Map(animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
      character.position.y=-.998;
      const surfaces=new Set();
      character.traverse(node=>{
        if (!node.isMesh) return;
        if (node.isSkinnedMesh) node.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.998,0),1.7);
        node.castShadow=true;
        const m=node.material;
        if (!m.isMeshStandardMaterial) return;
        m.envMap=sky;
        if (m.alphaTest) m.alphaToCoverage=true;
        for (const map of [m.map,m.normalMap,m.roughnessMap]) if (map) map.anisotropy=4;
        m.emissiveMap=m.map;
        m.emissive.copy(m.color).multiply(new THREE.Color(.063,.045,.032));
        surfaces.add(m);
      });
      body.add(character);
      const args=[character,body,sky,mixer,moves];
      person.animate=id==='elena' ? createDiveShift(...args) : id==='astrid' ? createChefShift(...args,scene)
        : createStationShift(id,...args);
      person.face=crewFace(character,id);
      person.surfaces=surfaces;
    } catch (error) {
      body.clear();
      console.warn('Could not load '+id,error);
    } finally {
      loading=false;
    }
  }

  return (s,dt)=>{
    for (const person of employees) {
      const {id,body}=person;
      const job=s.crew.team[id];
      const nearby=job && Math.hypot(s.x,s.z)<(id==='elena' ? 62 : 34);
      if (!nearby) {
        body.visible=false;
        person.retry=0;
        continue;
      }
      if (!person.animate) {
        if (!loading && s.elapsed>=person.retry) {
          person.retry=s.elapsed+30;
          load(person);
        }
        continue;
      }
      body.visible=true;
      person.animate(job.active ? 1-job.left/roster[id].seconds : null,dt,s,job.active || null);
      person.face(s,!!job.active);
      const bounce=(1-s.night)*(1-.68*s.sunset)*(body.position.y<0 ? .08 : 1);
      for (const m of person.surfaces) {
        m.emissiveIntensity=bounce;
        m.envMapIntensity=.64*bounce+.12*(1-s.night);
      }
    }
  };
}
