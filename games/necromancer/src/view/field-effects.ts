import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide,
  Float32BufferAttribute, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending,
  Points, PointsMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3, type Blending, type Texture,
} from 'three';
import type { DeathCloudPresentation, EarthWallSegment, EffectCue, FogCloud, Point, RenderFrame, RitualPresentation, Spell, Terrain, WallSegment } from '../contracts';
import { groundPoint } from './actors';
import { seeded } from './terrain';

const tau = Math.PI * 2;
const ember = 0xff6d21;
const sunshine = 0xffca63;
const frost = 0xc1d1d8;
const up = new Vector3(0, 1, 0);
const fogRadius = 4.5;
const sunRadius = 7.5;
const sunInnerRadius = 1.5;
const bone = 0xd1dfc8;
const graveTeal = 0x85c2b9;
const ash = 0xab9da7;
const graveTether = 8;
const graveIntake = 22;
const deathRadius = 6;
const deathReach = 40;
const vector = (point: Point, lift = 0) => new Vector3(point.x, point.y + lift, point.z);
const clamp = (value: number) => Math.min(1, Math.max(0, value));

type Placement = { readonly spell: Spell; readonly aim: Point; readonly direction: Point };

function line(points: Vector3[], color: number, opacity: number) {
  return new Line(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

function ring(terrain: Terrain, center: Point, radius: number, color: number, alpha: number, start = 0, sweep = tau) {
  const steps = Math.max(7, Math.ceil(sweep * 8));
  const points = Array.from({ length: steps + 1 }, (_, step) => {
    const angle = start + step / steps * sweep;
    return groundPoint(terrain, center.x + Math.cos(angle) * radius, center.z + Math.sin(angle) * radius, .085);
  });
  return line(points, color, alpha);
}

function disk(terrain: Terrain, center: Point, radius: number, color: number, alpha: number) {
  const points: number[] = [];
  const indices: number[] = [];
  points.push(...groundPoint(terrain, center.x, center.z, .055).toArray());
  for (let i = 0; i <= 40; i++) {
    const angle = i / 40 * tau;
    points.push(...groundPoint(terrain, center.x + Math.cos(angle) * radius, center.z + Math.sin(angle) * radius, .055).toArray());
    if (i > 0) indices.push(0, i, i + 1);
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(indices);
  return new Mesh(geometry, new MeshBasicMaterial({ color, transparent: true, opacity: alpha, depthWrite: false, side: DoubleSide }));
}

function pathAlong(terrain: Terrain, from: Point, to: Point, color: number, opacity: number) {
  const steps = Math.max(2, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) * 2));
  return line(Array.from({ length: steps + 1 }, (_, index) => {
    const ratio = index / steps;
    return groundPoint(terrain, from.x + (to.x - from.x) * ratio, from.z + (to.z - from.z) * ratio, .1);
  }), color, opacity);
}

function stoneSpan(terrain: Terrain, aim: Point, direction: Point): WallSegment {
  const length = Math.hypot(direction.x, direction.z) || 1;
  const sideX = direction.z / length;
  const sideZ = -direction.x / length;
  return {
    from: groundPoint(terrain, aim.x - sideX * 3.2, aim.z - sideZ * 3.2, 0),
    to: groundPoint(terrain, aim.x + sideX * 3.2, aim.z + sideZ * 3.2, 0),
    width: .8,
    height: 2.2,
  };
}

function cloudsTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(96, 96);
  for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
    const u = (x - 47.5) / 47.5;
    const v = (y - 47.5) / 47.5;
    const distance = Math.hypot(u, v * .98);
    const curls = Math.sin(u*11-v*5 + Math.sin(v*12))*.13 + Math.cos(v*9+u*7 + Math.sin(u*13))*.14;
    const index = (x + y * 96) * 4;
    const smooth = clamp((1 - distance) * 1.44);
    const value = 237 + curls * 50;
    image.data[index] = image.data[index+1] = image.data[index+2] = value;
    image.data[index+3] = 255 * smooth ** 1.12 * (.76 + curls);
  }
  context.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}

function clear(group: Group) {
  group.traverse((object) => {
    if (object instanceof Sprite) object.material.dispose();
    if (object instanceof Mesh || object instanceof Line || object instanceof Points) {
      object.geometry.dispose();
      object.material.dispose();
    }
  });
  group.clear();
}

function createEarthWall(terrain: Terrain, span: EarthWallSegment, soil: Texture | null) {
  const pos: number[] = [];
  const foundation: number[] = [];
  const height: number[] = [];
  const colors: number[] = [];
  const coordinates: number[] = [];
  const indices: number[] = [];
  const dx = span.to.x - span.from.x;
  const dz = span.to.z - span.from.z;
  const length = Math.hypot(dx, dz) || 1;
  const sideX = -dz / length;
  const sideZ = dx / length;
  const steps = Math.max(3, Math.ceil(length * 4.4));
  const levels = [0, .17, .35, .50, .72, .87, .96, 1];
  const layerColors = [0xbd997a,0xc3a185,0xe2cbae,0xbb9577,0xf2d6af,0xd4b394,0xb7ae89,0xbec598];
  const random = seeded(Math.abs(Math.floor(span.from.x * 813 + span.from.z * 519)) + 8);
  const tint = new Color();
  function vertex(x: number, z: number, base: number, rise: number, u: number, v: number) {
    pos.push(x, base + rise, z);
    coordinates.push(u,v);
    foundation.push(base);
    height.push(rise);
    colors.push(tint.r,tint.g,tint.b);
  }

  for (let side = 0; side < 2; side++) for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = span.from.x + dx * t;
    const cz = span.from.z + dz * t;
    for (const [j, level] of levels.entries()) {
      const chiselled = .82 + .18 * random();
      const bulge = (side === 0 ? -1 : 1) * span.width * .5 * chiselled * (1 - level ** 1.9 * (.045 + random() * .12));
      const x = cx + sideX * bulge;
      const z = cz + sideZ * bulge;
      const base = terrain.heightAt(x,z) - .035;
      const rise = span.height * level * (.96 + random() * .04) + (j > 0 && j < 7 ? Math.sin(i*2.7+j*.9)*.055 : 0);
      tint.setHex(layerColors[j]).multiplyScalar(.74 + random() * .52);
      vertex(x,z,base,rise,(cx+cz)*.57,rise*.89+side*.35);
      const index = ((side * (steps + 1)) + i) * levels.length + j;
      if (i > 0 && j > 0) indices.push(index-levels.length-1, index-levels.length, index-1, index-levels.length, index, index-1);
    }
  }
  const half = (steps + 1) * levels.length;
  for (let i = 1; i <= steps; i++) {
    const top = (i + 1) * levels.length - 1;
    const previous = i * levels.length - 1;
    indices.push(previous, top, previous+half, top, top+half, previous+half);
  }
  for (const end of [0, steps * levels.length]) for (let j = 1; j < levels.length; j++) {
    const index = end + j;
    indices.push(index-1,index,index-1+half,index,index+half,index-1+half);
  }
  for (const side of [-1,1]) for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = span.from.x + dx*t;
    const cz = span.from.z + dz*t;
    const index = pos.length/3;
    const height = .06 + random()*.14;
    for (const [width, lift] of [[.28,height*.25],[.43+random()*.23,height],[.64+random()*.24,.017]]) {
      const x = cx + sideX * width*side;
      const z = cz + sideZ * width*side;
      tint.setHex(0xbeb096).multiplyScalar(.83+random()*.35);
      vertex(x,z,terrain.heightAt(x,z)-.028,lift + .025,(cx+cz)*.82,width);
    }
    if (i > 0) for (let j = 0; j < 2; j++) indices.push(index+j-3,index+j-2,index+j,index+j-2,index+j+1,index+j);
  }
  for (let chip = 0; chip < 15; chip++) {
    const t = .022+random()*.956;
    const side = chip % 2 ? 1 : -1;
    const lifted = random();
    const width = span.width * (.398 + .038 * random());
    const x = span.from.x + dx*t + sideX * width * side;
    const z = span.from.z + dz*t + sideZ * width * side;
    const floor = terrain.heightAt(x,z)-.02;
    const row = span.height*(.18+lifted*.78);
    const size = .034 + random()*.059;
    const index = pos.length/3;
    tint.setHex(chip%3 === 0 ? 0xdfd2b6 : 0xb9a784);
    vertex(x - dx/length*size,z-dz/length*size,floor,row,(x+z)*.8,row*.91);
    vertex(x + dx/length*size,z+dz/length*size,floor,row+size*.22,(x+z)*.8+.11,row*.91);
    vertex(x + sideX*size*.29*side,z + sideZ*size*.29*side,floor,row+.045+size*.69,(x+z)*.8+.07,row*.91+.12);
    indices.push(index,index+1,index+2);
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos,3))
    .setAttribute('color', new Float32BufferAttribute(colors,3)).setAttribute('uv',new Float32BufferAttribute(coordinates,2)).setIndex(indices);
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({ map: soil, vertexColors: true, roughness: 1, flatShading: true, side: DoubleSide });
  const wall = new Mesh(geometry, material);
  wall.frustumCulled = false;
  return { wall, foundation, height, fraction: -1 };
}

function sparks(points: Vector3[], color: number, opacity: number, size: number, blend: Blending = AdditiveBlending) {
  return new Points(new BufferGeometry().setFromPoints(points), new PointsMaterial({ color, transparent: true, opacity, size,
    depthWrite: false, blending: blend }));
}

export class FieldEffectView {
  readonly group = new Group();
  private readonly changing = new Group();
  private readonly walls = new Map<string, ReturnType<typeof createEarthWall>>();
  private readonly fogs = new Map<string, ReturnType<FieldEffectView['createFog']>>();
  private deathBank: ReturnType<FieldEffectView['createDeathBank']> | undefined;
  private readonly texture = cloudsTexture();
  soil: Texture | null = null;
  private tick = -1;

  constructor() { this.group.add(this.changing); }

  update(frame: RenderFrame, time: number, hand: Vector3, placement?: Placement) {
    if (frame.tick < this.tick) {
      for (const { wall } of this.walls.values()) this.removeWall(wall);
      for (const fog of this.fogs.values()) this.removeFog(fog.root);
      this.walls.clear();
      this.fogs.clear();
      this.clearDeathBank();
    }
    this.tick = frame.tick;
    clear(this.changing);
    this.earthWalls(frame);
    this.fogClouds(frame, time);
    this.deathCloud(frame,time);
    this.graveMuster(frame,time);
    if (placement) this.placement(frame, placement);
    if (frame.magic.fireballWindup) {
      const { progress, origin } = frame.magic.fireballWindup;
      const center = frame.player.camera === 'first-person' ? hand.clone().addScaledVector(up,.145) : vector(origin,.12);
      this.coal(center, .11 + progress * .23, .6 + progress * .4);
    }
    for (const projectile of frame.magic.projectiles ?? []) {
      const center = vector(projectile.position);
      const direction = vector(projectile.direction).normalize();
      this.coal(center, .22, 1);
      const age = Math.hypot(center.x - projectile.origin.x, center.y - projectile.origin.y, center.z - projectile.origin.z);
      const tail = Math.min(2.6, age);
      const spread = seeded(Math.floor(time * 21) + projectile.id.length * 721);
      const coals = Array.from({ length: 15 }, (_, index) => center.clone().addScaledVector(direction, -tail * (index + 1) / 16)
        .add(new Vector3((spread()-.5)*.24,(spread()-.5)*.23,(spread()-.5)*.24)));
      this.changing.add(sparks(coals, 0xff9539, .88, .11));
      for (let i = 1; i <= 3; i++) {
        const wisp = this.sprite(0x9c5e40,.26 - i*.037, false);
        wisp.position.copy(center).addScaledVector(direction, -tail * i / 4).addScaledVector(up,.04*i);
        wisp.scale.set(.62 + i * .12,.35 + i * .14,1);
        this.changing.add(wisp);
      }
    }
    for (const ritual of frame.magic.rituals) {
      if (ritual.spell === 'sun-strike') this.sunRitual(frame,ritual,time);
      if (ritual.spell === 'grave-muster' || ritual.spell === 'death-cloud') this.prepareGraves(frame,ritual);
    }
    for (const cue of frame.cues) {
      const age = (frame.tick - cue.tick) * frame.dt;
      if (cue.kind === 'fireball-impact' && age < 1.7) this.fireImpact(frame,cue,age);
      if (cue.kind === 'sun-strike' && age < 3.9) this.sunImpact(frame,cue,age);
      if ((cue.kind === 'earth-wall-rise' || cue.kind === 'earth-wall-break') && age < .9) this.earthDust(cue,age);
      if ((cue.kind === 'grave-muster-raise' || cue.kind === 'grave-muster-fade') && age < 1.15) this.gravePulse(frame,cue,age);
    }
  }

  private sprite(color: number, opacity: number, glow = false) {
    return new Sprite(new SpriteMaterial({ map: this.texture, color, opacity, transparent: true, depthWrite: false,
      blending: glow ? AdditiveBlending : NormalBlending }));
  }

  private coal(center: Vector3, radius: number, brightness: number) {
    const core = new Mesh(new SphereGeometry(radius * .63,9,7),new MeshBasicMaterial({ color:0xffe6a3,toneMapped: false }));
    core.position.copy(center);
    const glow = this.sprite(ember,.92*brightness,true);
    glow.position.copy(center);
    glow.scale.setScalar(radius*6.4);
    const halo = this.sprite(0xffa53f,.78*brightness,true);
    halo.position.copy(center);
    halo.scale.setScalar(radius*3.1);
    this.changing.add(glow,halo,core);
  }

  private placement(frame: RenderFrame, { spell, aim, direction }: Placement) {
    const terrain = frame.terrain;
    if (spell === 'earth-wall') {
      const preview = stoneSpan(terrain, aim, direction);
      const valid = frame.canRaiseEarthWall(preview.from,preview.to,preview.width);
      const color = valid ? 0xdfbb8b : 0xd78173;
      const forward = vector(direction).setY(0).normalize().multiplyScalar(preview.width * .5);
      for (const side of [-1,1]) {
        const from = vector(preview.from).addScaledVector(forward,side);
        const to = vector(preview.to).addScaledVector(forward,side);
        this.changing.add(pathAlong(terrain,from,to,color,.82));
      }
      for (const end of [preview.from,preview.to]) this.changing.add(ring(terrain,end,.38,color,.8));
    } else if (spell === 'fog-cloud') {
      this.changing.add(ring(terrain,aim,fogRadius,frost,.65));
    } else if (spell === 'sun-strike' && !frame.magic.rituals.some((ritual) => ritual.spell === 'sun-strike')) {
      this.changing.add(ring(terrain,aim,sunRadius,sunshine,.57),ring(terrain,aim,sunInnerRadius,sunshine,.87));
    } else if (spell === 'grave-muster' && !frame.magic.rituals.some((ritual) => ritual.spell === spell)) {
      this.graveOath(terrain,aim,graveIntake,.35,false);
    } else if (spell === 'death-cloud' && !frame.magic.deathCloud && !frame.magic.rituals.some((ritual) => ritual.spell === spell)) {
      this.cloudLane(terrain,aim,direction,deathRadius,.52);
    }
  }

  private graveOath(terrain: Terrain, center: Point, intake: number, opacity: number, close: boolean) {
    this.changing.add(ring(terrain,center,1.66,bone,opacity*.88),ring(terrain,center,.91,graveTeal,opacity*.69));
    for (let index=0; index<10; index++) {
      const bearing=index*tau/10;
      const mark=(r: number,shift=0)=>groundPoint(terrain,center.x+Math.cos(bearing+shift)*r,center.z+Math.sin(bearing+shift)*r,.11);
      this.changing.add(line([mark(1.69,-.077),mark(2.07),mark(1.69,.077)],bone,opacity));
    }
    if (close) {
      this.changing.add(disk(terrain,center,1.68,0x345d58,opacity*.19));
      this.changing.add(ring(terrain,center,2.1,graveTeal,opacity*.72));
    }
    for (let index=0; index<14; index++) {
      const bearing=index*tau/14;
      this.changing.add(ring(terrain,center,graveTether,graveTeal,opacity*.66,bearing,.21));
      if (intake > graveTether+1) this.changing.add(ring(terrain,center,intake,bone,opacity*.39,bearing+.1,.12));
    }
  }

  private cloudLane(terrain: Terrain, center: Point, heading: Point, radius: number, opacity: number) {
    const forward=vector(heading).setY(0).normalize();
    const side=new Vector3(forward.z,0,-forward.x);
    const start=vector(center);
    const { minX,maxX,minZ,maxZ }=terrain.bounds;
    const rangeX=forward.x > .001 ? (maxX-center.x)/forward.x : forward.x < -.001 ? (minX-center.x)/forward.x : Infinity;
    const rangeZ=forward.z > .001 ? (maxZ-center.z)/forward.z : forward.z < -.001 ? (minZ-center.z)/forward.z : Infinity;
    const distance=Math.min(deathReach,rangeX,rangeZ);
    const left=start.clone().addScaledVector(side,-radius);
    const right=start.clone().addScaledVector(side,radius);
    for (const edge of [left,right]) {
      for (let i=0;i<5;i++) {
        const from=edge.clone().addScaledVector(forward,distance*i/5);
        const to=from.clone().addScaledVector(forward,distance*.106);
        this.changing.add(pathAlong(terrain,from,to,ash,opacity*(1-i*.11)));
      }
    }
    const crest=start.clone().addScaledVector(forward,radius*.79);
    this.changing.add(pathAlong(terrain,left.clone().addScaledVector(forward,radius*.40),crest,ash,opacity),
      pathAlong(terrain,crest,right.clone().addScaledVector(forward,radius*.40),ash,opacity));
  }

  private prepareGraves(frame: RenderFrame, ritual: RitualPresentation) {
    if (ritual.phase === 'committed') return;
    const { terrain }=frame;
    const ready=ritual.phase==='ready';
    const open=ready ? 1 : clamp(ritual.progress);
    const alpha=.42+open*.52;
    const tone=ritual.spell==='grave-muster' ? graveTeal : ash;
    this.changing.add(ring(terrain,ritual.origin,1.35,tone,alpha),ring(terrain,ritual.origin,.74,bone,alpha*.67,-Math.PI/2,Math.max(.06,tau*open)));
    if (ritual.spell==='grave-muster') {
      this.graveOath(terrain,ritual.target,ritual.radius,alpha,ready);
      if (!ready) this.changing.add(ring(terrain,ritual.target,2.11,bone,alpha,-Math.PI/2,Math.max(.07,tau*open)));
    } else {
      const direction=vector(ritual.target).sub(vector(ritual.origin));
      this.cloudLane(terrain,ritual.target,direction,ritual.radius,alpha);
      if (ready) this.changing.add(ring(terrain,ritual.target,ritual.radius,ash,alpha*.55));
    }
  }

  private graveMuster(frame: RenderFrame, time: number) {
    const muster=frame.magic.graveMuster;
    if (!muster) return;
    const steady=muster.phase==='active';
    const opacity=steady ? .89 : .64 * clamp((muster.expiresAt-frame.tick)*frame.dt/5);
    this.graveOath(frame.terrain,muster.origin,muster.radius,opacity,true);
    const rhythm=1 - (Math.max(0,frame.tick-muster.startedAt)*frame.dt/2)%1;
    this.changing.add(ring(frame.terrain,muster.origin,.35+rhythm*1.72,graveTeal,opacity*(.27+.29*rhythm)));
    if (frame.player.camera === 'tactical') for (const actor of frame.actors) {
      if (actor.role !== 'zombie' || actor.life !== 'alive' || !actor.raised) continue;
      const remaining=clamp((actor.raised.expiresAt-frame.tick)*frame.dt/5);
      this.changing.add(ring(frame.terrain,actor.pose,.46,graveTeal,.74*remaining,0,tau*remaining));
    }
    for (let i=0;i<5;i++) {
      const angle=i*tau/5 + time*.21;
      const lift=.12 + Math.sin(time*1.6+i)*.075;
      const start=groundPoint(frame.terrain,muster.origin.x+Math.cos(angle)*1.51,muster.origin.z+Math.sin(angle)*1.51,lift);
      const glint=this.sprite(bone,opacity*.40,true);
      glint.position.copy(start);
      glint.scale.set(.24,.45,1);
      this.changing.add(glint);
    }
  }

  private gravePulse(frame: RenderFrame,cue: EffectCue,age: number) {
    const point=cue.target ?? cue.origin;
    const alpha=clamp(1-age/1.15);
    const from=frame.magic.graveMuster?.origin;
    if (cue.kind==='grave-muster-raise' && from) {
      const start=vector(from);
      const distance=start.distanceTo(vector(point));
      if (distance > .4) {
        const linePoints=Array.from({ length: 14 },(_,i)=> {
          const ratio=i/13;
          const at = start.clone().lerp(vector(point),ratio);
          return groundPoint(frame.terrain,at.x,at.z,.14+Math.sin(Math.PI*ratio)*.83);
        });
        this.changing.add(line(linePoints,graveTeal,alpha*.84));
        const spark=linePoints[Math.min(13,Math.floor(age/.37*13))];
        const glow=this.sprite(bone,alpha*.83,true);
        glow.position.copy(spark);
        glow.scale.setScalar(.43);
        this.changing.add(glow);
      }
    }
    const atCorpse=this.sprite(cue.kind==='grave-muster-raise' ? 0x77baad : 0x7d9488,alpha*.67,true);
    atCorpse.position.copy(vector(point,.26+age*.64));
    atCorpse.scale.set(.95+age*.42,.55+age*1.24,1);
    this.changing.add(atCorpse,ring(frame.terrain,point,.41+age*.70,graveTeal,alpha*.83));
  }

  private createDeathBank(cloud: DeathCloudPresentation) {
    const root=new Group();
    const random=seeded(cloud.startedAt+741);
    const lobes=Array.from({ length: 33 },(_,index)=> {
      const angle=index*2.399+random()*.23;
      const edge=index>20;
      const radial=edge ? .72+random()*.16 : .11+random()*.55;
      const lobe=this.sprite(edge ? 0x514b54 : index%3 ? 0x3e3a44 : 0x68616a,0);
      lobe.scale.set(cloud.radius*(.66+random()*.27),cloud.radius*(edge ? .27 : .56+random()*.18),1);
      const elevation=edge ? .44+random()*.34 : .88+random()*1.50;
      root.add(lobe);
      return { lobe,angle,radial,elevation,edge };
    });
    const profiles = Array.from({ length: 3 },() => {
      const shade = new MeshBasicMaterial({ color:0xa7a0a9,transparent:true,opacity:0,depthWrite:false });
      const outline = new Group();
      const head = new Mesh(new SphereGeometry(1,8,6).scale(.18,.24,.14),shade);
      head.position.set(.033,.64,.029);
      const mantle = new Mesh(new CylinderGeometry(1, .16, 1, 7, 1, true).scale(.33,.90,.17),shade);
      mantle.rotation.z = -.16;
      outline.add(head,mantle);
      root.add(outline);
      return { outline,shade };
    });
    return { id:cloud.id,root,lobes,profiles };
  }

  private clearDeathBank() {
    if (!this.deathBank) return;
    this.removeFog(this.deathBank.root);
    this.deathBank=undefined;
  }

  private deathCloud(frame: RenderFrame,time: number) {
    const cloud=frame.magic.deathCloud;
    if (!cloud) {
      this.clearDeathBank();
      return;
    }
    if (this.deathBank?.id!==cloud.id) {
      this.clearDeathBank();
      this.deathBank=this.createDeathBank(cloud);
      this.group.add(this.deathBank.root);
    }
    const age=(frame.tick-cloud.startedAt)*frame.dt;
    const opacity=.38+clamp(age*2)*.62;
    const fade=opacity * clamp((cloud.expiresAt-frame.tick)*frame.dt/.85);
    const forward=vector(cloud.direction).setY(0).normalize();
    const side=new Vector3(forward.z,0,-forward.x);
    const center=vector(cloud.center);
    for (const { lobe,angle,radial,elevation,edge } of this.deathBank.lobes) {
      const drift=Math.sin(angle+time*.77)*.28;
      const xz=center.clone().addScaledVector(forward,Math.cos(angle)*radial*cloud.radius+drift).addScaledVector(side,Math.sin(angle)*radial*cloud.radius);
      lobe.position.copy(groundPoint(frame.terrain,xz.x,xz.z,elevation + Math.cos(time*1.1 + angle)*.24));
      lobe.material.opacity=fade*(edge ? .53 : .93);
      lobe.material.rotation=Math.sin(time*.49+angle)*.25;
    }
    this.changing.add(disk(frame.terrain,cloud.center,cloud.radius,0x39343a,fade*.32));
    const angle=Math.atan2(forward.z,forward.x);
    for (let i=0;i<6;i++) this.changing.add(ring(frame.terrain,cloud.center,cloud.radius,ash,fade*.49,angle-1.11 + i*.36,.24));
    const random=seeded(cloud.startedAt*843+7);
    const flecks=Array.from({ length: 58 },()=> {
      const angle=random()*tau;
      const reach=Math.sqrt(random())*cloud.radius*.95;
      const height=.14+(1-(random() + age*.29)%1)*2.55;
      return groundPoint(frame.terrain,center.x+Math.cos(angle)*reach,center.z+Math.sin(angle)*reach,height);
    });
    this.changing.add(sparks(flecks,0xb1a7aa,fade*.60,.066,NormalBlending));
    for (const [i,{ outline,shade }] of this.deathBank.profiles.entries()) {
      const across=(i-1)*cloud.radius*.31;
      const at=center.clone().addScaledVector(forward,cloud.radius*(.46+(i%2)*.17)).addScaledVector(side,across);
      outline.position.copy(groundPoint(frame.terrain,at.x,at.z,1.02+Math.sin(time*.6+i)*.15));
      outline.rotation.y=Math.atan2(forward.x,forward.z)+Math.sin(time*.51+i)*.91;
      shade.opacity=fade*.35*Math.max(0,Math.sin(time*1.76+i*2.9));
    }
  }

  private removeWall(wall: Mesh<BufferGeometry, MeshStandardMaterial>) {
    this.group.remove(wall);
    wall.geometry.dispose();
    wall.material.dispose();
  }

  private earthWalls(frame: RenderFrame) {
    const current = new Set(frame.terrain.earthWalls.map((section) => section.id));
    for (const [id, rendered] of this.walls) if (!current.has(id)) {
      this.removeWall(rendered.wall);
      this.walls.delete(id);
    }
    for (const section of frame.terrain.earthWalls) {
      let rendered = this.walls.get(section.id);
      if (!rendered) {
        rendered = createEarthWall(frame.terrain,section,this.soil);
        this.walls.set(section.id,rendered);
        this.group.add(rendered.wall);
      }
      const rise = clamp((frame.tick - section.startedAt) / Math.max(1,section.solidAt - section.startedAt));
      const fraction = Math.sin(rise * Math.PI / 2);
      rendered.wall.material.color.setScalar(.78 + .22 * clamp(section.vitality / section.maxVitality));
      if (rendered.fraction === fraction) continue;
      rendered.fraction = fraction;
      const positions = rendered.wall.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) positions.setY(i, rendered.foundation[i] + rendered.height[i]*fraction);
      positions.needsUpdate = true;
      rendered.wall.geometry.computeVertexNormals();
    }
  }

  private createFog(cloud: FogCloud) {
    const root = new Group();
    const random = seeded(cloud.startedAt * 451 + 81);
    const lobes = Array.from({ length: 29 }, (_, index) => {
      const edge = index > 18;
      const theta = index * 2.399 + random() * .34;
      const radial = edge ? .71 + random() * .14 : .11 + random() * .56;
      const scale = cloud.radius * (edge ? .58 + random() * .29 : .78 + random() * .23);
      const lobe = this.sprite(edge ? 0xa2b4be : 0xc6d1d6, 0);
      const lift = edge ? .30 + random() * .63 : .58 + random() * 1.02;
      lobe.scale.set(scale * 1.19,scale * (edge ? .44 : .70),1);
      root.add(lobe);
      return { lobe, theta, radial, lift, edge };
    });
    return { root, lobes };
  }

  private removeFog(root: Group) {
    clear(root);
    this.group.remove(root);
  }

  private fogClouds(frame: RenderFrame, time: number) {
    const active = new Set(frame.fogClouds.map((cloud) => cloud.id));
    for (const [id, fog] of this.fogs) if (!active.has(id)) {
      this.removeFog(fog.root);
      this.fogs.delete(id);
    }
    for (const cloud of frame.fogClouds) {
      let fog = this.fogs.get(cloud.id);
      if (!fog) {
        fog = this.createFog(cloud);
        this.fogs.set(cloud.id, fog);
        this.group.add(fog.root);
      }
      const appearance = clamp((frame.tick - cloud.startedAt + 1) * frame.dt * 2.6);
      const fade = clamp((cloud.expiresAt - frame.tick) * frame.dt * 1.13) * appearance;
      for (const { lobe, theta, radial, lift, edge } of fog.lobes) {
        const angle = theta + Math.sin(time*.49 + theta)*.13;
        const radius = radial * cloud.radius * (.54 + appearance*.46) + Math.sin(time*.9 + theta)*.15;
        const x = cloud.center.x + Math.cos(angle)*radius;
        const z = cloud.center.z + Math.sin(angle)*radius;
        lobe.position.copy(groundPoint(frame.terrain, x,z,lift + Math.sin(time*.9 + theta)*.16));
        lobe.material.rotation = Math.cos(time*.44+theta)*.36;
        lobe.material.opacity = fade * (edge ? .41 : .67);
      }
      if (frame.player.camera === 'tactical') {
        for (let i = 0; i < 13; i++) this.changing.add(ring(frame.terrain,cloud.center,cloud.radius,0xc1d1d8,fade*.33,i/13*tau,.29));
      }
    }
  }

  private sunRitual(frame: RenderFrame, ritual: RitualPresentation, time: number) {
    const { terrain } = frame;
    const { origin,target,phase,progress } = ritual;
    const radius = ritual.radius;
    const inner = ritual.innerRadius ?? sunInnerRadius;
    const ready = phase === 'ready';
    const committed = phase === 'committed';
    const open = ready || committed ? 1 : clamp(progress);
    const ringIntensity = .42+open*.36;
    this.changing.add(ring(terrain,origin,1.35,sunshine,.75),ring(terrain,origin,.61,0xf5dea2,.59));
    this.changing.add(ring(terrain,target,radius,sunshine,.58),ring(terrain,target,inner,0xffddb0,ringIntensity));
    this.changing.add(disk(terrain,target,inner,0xeec47b,ready ? .24 : .06 + open*.11));
    for (let i = 0; i < 12; i++) {
      const angle = i * tau / 12;
      const point = (r: number) => groundPoint(terrain,target.x + Math.cos(angle)*r,target.z + Math.sin(angle)*r,.10);
      this.changing.add(line([point(radius*.88),point(radius*1.04)],sunshine,.45+open*.31));
    }
    if (!ready && !committed) this.changing.add(ring(terrain,target,inner+(radius-inner)*(1-open),0xffe0a4,.72));
    const center = groundPoint(terrain,target.x,target.z,3.8 - open*.90);
    const sun = this.sprite(sunshine,.58 + open*.39,true);
    sun.position.copy(center);
    const glow = (.88 + open*.84) * (ready ? 1 : 1 + .07 * Math.sin(time*5));
    sun.scale.setScalar(glow);
    const sphere = new Mesh(new SphereGeometry(.10+open*.20,12,8),new MeshBasicMaterial({ color:0xffedb5,toneMapped: false }));
    sphere.position.copy(center);
    this.changing.add(sun,sphere);
  }

  private fireImpact(frame: RenderFrame, cue: EffectCue, age: number) {
    const contact = cue.contact ?? cue.target ?? cue.origin;
    const center = vector(contact,.28);
    const radius = cue.radius ?? 4.5;
    const fade = clamp(1 - age/1.53);
    const random = seeded(cue.tick * 59 + 100);
    if (age < .72) {
      const ringRadius = Math.max(.18,radius*(1 - Math.exp(-age*5.2)));
      this.changing.add(ring(frame.terrain,contact,ringRadius,0xffa452,fade*.75),ring(frame.terrain,contact,ringRadius*.73,ember,fade*.61));
      this.coal(center, .33 + age*.54,fade);
    }
    const points = Array.from({ length: 36 }, (_, index) => {
      const angle = index * 2.399 + random()*.31;
      const distance = radius * (.42+random()*.48)*(1-Math.exp(-age*4.8));
      const height = Math.max(.10,.19 + age * (.7+random()*3.5) - 1.8*age*age);
      return groundPoint(frame.terrain, contact.x+Math.cos(angle)*distance,contact.z+Math.sin(angle)*distance,height);
    });
    this.changing.add(sparks(points,0xff9647,fade,.15));
    for (let i = 0; i < 9; i++) {
      const theta = i * 2.4;
      const offset = (.63+random()*.42)*radius*(1 - Math.exp(-age*3.6));
      const smoke = this.sprite(i%2 === 0 ? 0x7d5140 : 0x6c6057,fade*.51);
      smoke.position.copy(center).add(new Vector3(Math.cos(theta)*offset,age*(.45+random()*.8),Math.sin(theta)*offset));
      smoke.scale.set(1.3+age*2.3,.8+age*1.54,1);
      smoke.material.rotation = theta;
      this.changing.add(smoke);
    }
  }

  private sunImpact(frame: RenderFrame, cue: EffectCue, age: number) {
    const contact = cue.contact ?? cue.target ?? cue.origin;
    const center = groundPoint(frame.terrain,contact.x,contact.z,0);
    const radius = cue.radius ?? sunRadius;
    const scorch = 1 - age/4;
    this.changing.add(disk(frame.terrain,contact,sunInnerRadius*1.14,0x3e3022,scorch*.60));
    this.changing.add(disk(frame.terrain,contact,sunInnerRadius*.69,0x211c14,scorch*.48));
    if (age > 1.16) return;
    const energy = clamp(1 - age/1.13);
    const rise = 13.2;
    const foot = 1.9 * (1 - clamp(age*7.7));
    for (const [top,bottom,color,opacity] of [[.66,.47,0xfff0b5,.66],[1.04,.97,0xffbd53,.37],[.13,.14,0xfff7da,.91]]) {
      const shaft = new Mesh(new CylinderGeometry(top,bottom,rise-foot,26,1,true),new MeshBasicMaterial({ color, transparent:true,
        opacity: opacity * energy, depthWrite:false, blending:AdditiveBlending,side:DoubleSide,toneMapped:false }));
      shaft.position.copy(center).addScaledVector(up,(rise+foot)/2);
      this.changing.add(shaft);
    }
    const flare = this.sprite(0xffcc75,energy*.86,true);
    flare.position.copy(center).addScaledVector(up,.54);
    flare.scale.setScalar(5.2+age*2.9);
    this.changing.add(flare,ring(frame.terrain,contact,radius*(.20+.80*clamp(age/ .67)),0xffd48d,energy*.89));
  }

  private earthDust(cue: EffectCue, age: number) {
    const center = vector(cue.target ?? cue.origin,.16);
    const random = seeded(cue.tick*599 + 710);
    const opacity = clamp(1-age/.9)*.56;
    for (let i = 0; i < 8; i++) {
      const cloud = this.sprite(i%2 ? 0xaa9073 : 0x977659,opacity);
      const offset = (random()-.5)*2.1;
      cloud.position.copy(center).add(new Vector3(offset,age*(.30+random()) + random()*.34,(random()-.5)*1.45));
      cloud.scale.set(.65+age*1.62,.45+age*.89,1);
      cloud.material.rotation = offset;
      this.changing.add(cloud);
    }
  }
}
