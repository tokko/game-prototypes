import * as THREE from 'three';

const tau=Math.PI*2;

export function oysterGeometry(rings=8,sides=20) {
  const positions=[], uvs=[], indices=[];
  for (let ring=0; ring<=rings; ring++) {
    const r=ring/rings;
    for (let side=0; side<=sides; side++) {
      const a=side/sides*tau;
      const lip=1+.19*Math.cos(a*3+.4)+.08*Math.sin(a*7)+.035*Math.cos(a*13);
      const hinge=1-.42*Math.max(0,-Math.cos(a));
      const ridges=.049*Math.cos(r*37+.8*Math.cos(a*3))+.041*Math.sin(a*11);
      const dome=.30*Math.pow(1-r*r,.89)*(1+.24*Math.cos(a)*r);
      positions.push(.46*r*Math.sin(a)*lip*hinge,
        dome+r*ridges+.062*r*r*Math.cos(a*2+.48),.70*r*Math.cos(a)*lip+.14*r*r);
      uvs.push(side/sides,r);
      if (!ring || !side) continue;
      const q=ring*(sides+1)+side, prev=q-sides-1;
      indices.push(prev-1,q-1,prev,prev,q-1,q);
    }
  }
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shape.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

