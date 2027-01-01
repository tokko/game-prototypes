import * as T from 'three';

const positionShader = 'varying vec3 paintWorld;\n';
const pigments = `
  varying vec3 paintWorld;
  float pigmentHash(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float pigmentNoise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(pigmentHash(i),pigmentHash(i+vec2(1,0)),f.x),
               mix(pigmentHash(i+vec2(0,1)),pigmentHash(i+1.),f.x),f.y);
  }
  vec3 pigmentNormal() {
    return abs(normalize(cross(dFdx(paintWorld),dFdy(paintWorld))));
  }
  vec2 pigmentPlane(vec3 n) {
    return n.y>.68?paintWorld.xz:(n.x>n.z?paintWorld.zy:paintWorld.xy);
  }
  vec3 stonePigment(vec3 color, vec3 n, float nearDetail) {
    vec2 p=pigmentPlane(n), brush=mat2(.91,.42,-.42,.91)*p;
    float wash=pigmentNoise(p*.47+vec2(-.8,2.4));
    float tint=pigmentNoise(p*1.21+vec2(3.2,-1.7));
    float stroke=pigmentNoise(brush*vec2(2.4,11.0)+vec2(1.7,4.2));
    float stroke2=pigmentNoise(brush*vec2(5.,29.));
    float grains=(stroke-.5)*.24+(stroke2-.5)*.087;
    float chroma=max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b));
    float cool=smoothstep(.02,.13,color.b-color.g)*smoothstep(.028,.19,chroma);
    vec3 stone=color*mix(vec3(.94,.96,1.04),vec3(1.06,1.04,.94),wash);
    stone=mix(stone,stone*vec3(.86,1.07,1.16),cool*.46);
    stone*=.86+wash*.27+tint*.16+grains*nearDetail;
    return stone;
  }
`;

function paint(material, key, shading, maps) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = positionShader + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      paintWorld=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader = pigments + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      ${shading}`);
    if(maps){
      shader.uniforms.paintedColor={value:maps.color};
      shader.uniforms.paintedRoughness={value:maps.roughness};
      shader.fragmentShader='uniform sampler2D paintedColor,paintedRoughness;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,texture2D(paintedRoughness,paintedUV).r,paintedWeight);`);
    }
  };
  material.customProgramCacheKey = () => `painterly-${key}`;
  return material;
}

export function painterlyBatches(maps) {
  const stone=paint(new T.MeshStandardMaterial({flatShading:true,vertexColors:true,side:T.DoubleSide,roughness:.93}), maps?'mapped-stone':'stone', `
    vec3 nPaint=pigmentNormal();
    float painterlyDetail=1.-smoothstep(15.,75.,length(vViewPosition));
    diffuseColor.rgb=stonePigment(diffuseColor.rgb,nPaint,painterlyDetail);
    ${maps?`
    vec2 paintedUV=pigmentPlane(nPaint)*.29;
    vec3 paintedTile=texture2D(paintedColor,paintedUV).rgb;
    float paintedWeight=1.-smoothstep(12.,64.,length(vViewPosition));
    vec3 tint=clamp(paintedTile/vec3(.072,.057,.138),vec3(.56),vec3(1.47));
    diffuseColor.rgb*=mix(vec3(1.),tint,paintedWeight*.49);`:''}`,maps);
  const enamel=paint(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,color:new T.Color(1.20,1.09,1.01)}), 'enamel', `
    vec2 p=pigmentPlane(pigmentNormal());
    float washed=pigmentNoise(p*1.25)+.38*pigmentNoise(p*vec2(3.,7.));
    diffuseColor.rgb*=.79+.41*washed;`);
  return {stone,enamel};
}

// Dedicated surfaces carry their own finish and stay out of colour-only batches.
export function paintedSurface(color, kind, parameters = {}) {
  const material=new T.MeshStandardMaterial({color,roughness:.88,side:T.DoubleSide,...parameters});
  material.userData.keepPaint=true;
  const finish = {
    cloth: `
      vec2 p=pigmentPlane(pigmentNormal());
      float weave=pigmentNoise(p*vec2(95.,3.))-.5;
      float dye=pigmentNoise(p*vec2(1.1,3.8));
      diffuseColor.rgb*=.79+.37*dye+.16*weave;`,
    brass: `
      float patina=pigmentNoise(paintWorld.xz*9.+vec2(4.5,2.1));
      float strokes=pigmentNoise(paintWorld.xz*vec2(23.,71.));
      diffuseColor.rgb*=mix(vec3(.66,.59,.56),vec3(1.04,.99,.86),smoothstep(.13,.96,patina));
      diffuseColor.rgb*=.89+.19*strokes;`,
    stone: `
      vec3 nPaint=pigmentNormal();
      float detail=1.-smoothstep(12.,65.,length(vViewPosition));
      diffuseColor.rgb=stonePigment(diffuseColor.rgb,nPaint,detail);`,
  };
  return paint(material,kind,finish[kind]);
}
