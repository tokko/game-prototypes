import * as THREE from 'three';
import { ground, workshop } from './rules.js';
import { recipes } from './workshop.js';

const up=new THREE.Vector3(0,1,0);
const slope=new THREE.Vector3();
const turn=new THREE.Quaternion();

// Both the visible preview and the finished object use the same terrain tangent.
export function settle(group,p) {
  const {x,z,yaw=0}=p;
  group.position.set(x,ground(x,z),z);
  slope.set(ground(x-.45,z)-ground(x+.45,z),.9,ground(x,z-.45)-ground(x,z+.45)).normalize();
  group.quaternion.setFromUnitVectors(up,slope).multiply(turn.setFromAxisAngle(up,yaw));
}

export function previewSite(site,id,model=site) {
  const ghost=model.clone();
  ghost.name='Placement · '+id;
  const finish=new THREE.MeshBasicMaterial({transparent:true,opacity:.43,depthWrite:false,side:THREE.DoubleSide});
  ghost.traverse(o=>{
    if (!o.isMesh) return;
    o.material=finish;
    o.castShadow=false;
    o.receiveShadow=false;
  });
  const rim=new THREE.MeshBasicMaterial({transparent:true,opacity:.96,depthWrite:false,side:THREE.DoubleSide});
  const radius=recipes[id].radius;
  const ring=new THREE.Mesh(new THREE.RingGeometry(radius-.035,radius,64),rim);
  ring.rotation.x=-Math.PI/2;
  ring.position.y=.065;
  ghost.add(ring);
  const nose=new THREE.Mesh(new THREE.CircleGeometry(.15,3,Math.PI/2),rim);
  nose.rotation.x=Math.PI/2;
  nose.position.set(0,.085,radius);
  ghost.add(nose);
  site.parent.add(ghost);
  const fallback={...site.position,yaw:site.rotation.y};
  let last;
  return s=>{
    const location=s.sites[id] ?? fallback;
    if (location!==last) {
      settle(site,location);
      last=location;
    }
    site.visible=workshop.built(s,id);
    const plan=s.project?.id===id && workshop.preview(s);
    ghost.visible=!!plan;
    if (!plan) return;
    settle(ghost,plan.p);
    finish.color.setHex(plan.issue ? 0xf36c50 : 0x62ffce);
    rim.color.setHex(plan.issue ? 0xff5238 : 0x84ffb3);
  };
}
