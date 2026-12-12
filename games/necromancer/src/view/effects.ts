import {
  BufferGeometry, CanvasTexture, CubicBezierCurve3, DoubleSide, Float32BufferAttribute,
  Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, SphereGeometry, Sprite, SpriteMaterial, TubeGeometry, Vector3, type PerspectiveCamera,
} from 'three';
import type { EffectCue, Point, RenderFrame, Spell, Terrain } from '../contracts';
import { groundPoint, impactPoint } from './actors';
import { seeded } from './terrain';

const cyan = 0x9edcdc;
const gold = 0xe1ca96;
const twoPi = 2 * Math.PI;
const up = new Vector3(0, 1, 0);
const drawablePoint = (point: Point, height = 0) => new Vector3(point.x, point.y + height, point.z);

function stroke(points: Vector3[], color: number, opacity: number) {
  return new Line(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

function ring(terrain: Terrain, center: Point, radius: number, color: number, opacity: number, start = 0, arc = twoPi) {
  const count = Math.max(7, Math.round(arc * 9));
  const points = Array.from({ length: count }, (_, i) => {
    const t = start + i * arc / (count - 1);
    return groundPoint(terrain, center.x + radius * Math.cos(t), center.z + radius * Math.sin(t), 0.07);
  });
  return stroke(points, color, opacity);
}

function bead(point: Vector3, size: number, color = cyan, opacity = 1) {
  const mesh = new Mesh(new SphereGeometry(size, 6, 4), new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  mesh.position.copy(point);
  return mesh;
}

function filament(curve: CubicBezierCurve3, width: number, color: number, opacity: number, taper = 0) {
  const geometry = new TubeGeometry(curve,24,width,4,false);
  if (taper > 0) {
    const position = geometry.attributes.position;
    const vertex = new Vector3();
    for (let ring = 0; ring <= 24; ring++) {
      const progress = ring / 24;
      const center = curve.getPointAt(progress);
      const thickness = 1 - taper * Math.pow(progress,2.4);
      for (let corner = 0; corner < 5; corner++) {
        const i = ring*5+corner;
        vertex.fromBufferAttribute(position,i).sub(center).multiplyScalar(thickness).add(center);
        position.setXYZ(i,vertex.x,vertex.y,vertex.z);
      }
    }
  }
  return new Mesh(geometry,new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

function plates(points: readonly Vector3[], color: number, opacity: number) {
  const positions = points.flatMap((point) => point.toArray());
  const geometry = new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3));
  return new Mesh(geometry,new MeshBasicMaterial({ color, opacity, transparent: true, side: DoubleSide, depthWrite: false }));
}

function frontage(terrain: Terrain, from: Vector3, to: Vector3, width: number, color: number, opacity: number) {
  const across=new Vector3(to.z-from.z,0,from.x-to.x).normalize().multiplyScalar(width/2);
  const count=Math.max(2,Math.ceil(from.distanceTo(to)*1.6));
  const row: Vector3[]=[];
  const points: Vector3[]=[];
  for(let i=0;i<=count;i++) {
    const center=from.clone().lerp(to,i/count);
    const a=groundPoint(terrain,center.x+across.x,center.z+across.z,.076);
    const b=groundPoint(terrain,center.x-across.x,center.z-across.z,.076);
    row.push(a,b);
    if(i>0) points.push(row[i*2-2],row[i*2-1],a,row[i*2-1],b,a);
  }
  return plates(points,color,opacity);
}

function smokeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 92;
  const context = canvas.getContext('2d')!;
  const random = seeded(4721);
  const bumps = Array.from({ length: 16 }, () => [random() * 0.82 - 0.41, random() * 0.72 - 0.36, 0.18 + random() * 0.16]);
  const image = context.createImageData(92, 92);
  for (let y = 0; y < 92; y++) for (let x = 0; x < 92; x++) {
    const u = (x - 45.5) / 45.5;
    const v = (y - 45.5) / 45.5;
    const distance = Math.hypot(u, v);
    const noise = Math.sin(u * 17.2 + v * 15.3) * Math.sin(u * -24.7 + v * 7.6) * 0.17;
    const wisps = bumps.reduce((sum, [a, b, c]) => sum + Math.max(0, 1 - Math.hypot(u - a, v - b) / c) * 0.35, 0);
    const alpha = Math.max(0, 1 - distance) ** 1.22 * (1.0 + noise + wisps);
    const i = (y * 92 + x) * 4;
    image.data[i] = image.data[i+1] = image.data[i+2] = Math.round(226 + noise * 70 + wisps * 16);
    image.data[i+3] = Math.min(255, alpha * 265);
  }
  context.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}

function clearGeometry(group: Group) {
  group.traverse((child) => {
    if (child instanceof Sprite) child.material.dispose();
    if (child instanceof Mesh || child instanceof Line) {
      child.geometry.dispose();
      if (!Array.isArray(child.material)) child.material.dispose();
    }
  });
  group.clear();
}

export class EffectView {
  readonly group = new Group();
  private readonly current = new Group();
  private readonly bursts = new Group();
  private readonly clouds = smokeTexture();
  private readonly hood = new SphereGeometry(.18,13,9,Math.PI*.72,Math.PI*1.61).scale(.85,.96,1.08);
  private tick = -1;
  private readonly seen = new Map<string, number>();
  private readonly particles: { node: Sprite; start: Vector3; velocity: Vector3; life: number; opacity: number; size: number; age: number }[] = [];

  constructor(private readonly muzzle: (actorId: string) => Vector3 | undefined,
    private readonly blade: (actorId: string) => readonly [Vector3,Vector3] | undefined) {
    this.group.add(this.current, this.bursts);
  }

  update(frame: RenderFrame, delta: number, time: number, hand: Vector3, eye?: PerspectiveCamera, needleKnots?: readonly [Vector3,Vector3], aim?: Point, preview?: Spell | 'artillery') {
    if (frame.tick < this.tick) {
      this.seen.clear();
      for (const effect of this.particles) effect.node.material.dispose();
      this.particles.length = 0;
      this.bursts.clear();
    }
    this.tick = frame.tick;
    const tactical = frame.player.camera === 'tactical';
    clearGeometry(this.current);
    if (tactical) this.orders(frame);
    this.rituals(frame, hand, tactical, needleKnots);
    this.spirits(frame, hand, time);
    this.fog(frame, tactical, time);
    this.ward(frame, hand, eye);
    if (aim && preview) {
      const color = preview === 'artillery' ? gold : cyan;
      const radius = preview === 'bell-beneath' ? 5.5 : preview === 'artillery' ? 3.4 : 0.8;
      this.current.add(ring(frame.terrain, aim, radius, color, 0.67));
      this.current.add(ring(frame.terrain, aim, radius * 0.22, color, 0.49));
    }
    for (const cue of frame.cues) {
      const key = cue.id;
      const age = (frame.tick - cue.tick) * frame.dt;
      if (!this.seen.has(key)) {
        this.seen.set(key, cue.tick);
        if (age < 0.35) this.burst(cue);
      }
      if (age < 0.52) this.transient(cue, frame, age, hand, eye);
    }
    for (const [key, tick] of this.seen) if (frame.tick - tick > 160) this.seen.delete(key);
    for (let index = this.particles.length - 1; index >= 0; index--) {
      const particle = this.particles[index];
      particle.age += delta;
      if (particle.age >= particle.life) {
        this.bursts.remove(particle.node);
        particle.node.material.dispose();
        this.particles.splice(index, 1);
        continue;
      }
      const scale = particle.size * (0.40 + particle.age * 0.73);
      particle.node.position.copy(particle.start).addScaledVector(particle.velocity, particle.age);
      particle.node.scale.set(scale * 1.18, scale * 0.83, 1);
      particle.node.material.opacity = particle.opacity * (1 - particle.age / particle.life) ** 1.6;
    }
  }

  private coloredSmoke(color: number, opacity: number) {
    return new Sprite(new SpriteMaterial({ map: this.clouds, color, transparent: true, opacity, depthWrite: false }));
  }

  private burst(cue: EffectCue) {
    const cannon = cue.kind === 'cannon';
    if (cue.kind !== 'musket' && !cannon && cue.kind !== 'ritual-impact') return;
    const ritual = cue.kind === 'ritual-impact';
    const random = seeded(cue.tick + Math.floor(cue.origin.x * 79));
    const target = cue.target ? drawablePoint(cue.target) : drawablePoint(cue.origin);
    const origin = drawablePoint(cue.origin);
    const aim = target.clone().sub(origin).normalize();
    const muzzle = cue.kind === 'musket' && cue.sourceId ? this.muzzle(cue.sourceId) : undefined;
    const source = muzzle ?? origin;
    if (!muzzle && !ritual && aim.lengthSq() > 0.1) source.addScaledVector(aim,cannon ? 1.07 : 1.04);
    if (ritual) source.copy(target).y += 0.52;
    const count = cannon || ritual ? 7 : 4;
    for (let index = 0; index < count; index++) {
      const node = this.coloredSmoke(ritual ? 0xa1c4c5 : cannon ? 0xd4d2c5 : 0xe2e4df, 0.7);
      node.material.rotation = random() * twoPi;
      const start = source.clone().addScaledVector(aim,index*.105);
      const velocity = new Vector3((random()-.51)*1.13,.37+random()*.48,(random()-.43)*.74).addScaledVector(aim,.29+random()*.42);
      const life = (cannon ? 1.42 : .79)+random()*.91;
      const size = (ritual || cannon ? 1.22 : .54)+random()*(ritual ? 1.25 : .49);
      this.particles.push({ node, start, velocity, size, life, opacity: 0.32 + random() * 0.30, age: 0 });
      this.bursts.add(node);
    }
  }

  private orders(frame: RenderFrame) {
    const wizard = frame.player.pose;
    this.current.add(ring(frame.terrain, wizard, 1.48, cyan, 0.95));
    this.current.add(ring(frame.terrain, wizard, 1.10, cyan, 0.65));
    for (let index = 0; index < 6; index++) {
      const angle = index / 6 * twoPi;
      const edge = (r: number, a: number) => groundPoint(frame.terrain,wizard.x+Math.sin(a)*r,wizard.z+Math.cos(a)*r,0.095);
      this.current.add(stroke([edge(1.49,angle-0.125),edge(1.81,angle),edge(1.49,angle+0.125)],cyan,0.75));
    }
    const pointer = drawablePoint(wizard, 2.45);
    this.current.add(bead(pointer, 0.135, gold));
    for (const company of frame.companies) {
      const color=company.team==='blue' ? 0xafc3ca : 0xbf7f70;
      const forward=new Vector3(Math.sin(company.anchor.yaw),0,Math.cos(company.anchor.yaw));
      const across=new Vector3(forward.z,0,-forward.x);
      const center=drawablePoint(company.anchor);
      const troop=frame.actors.filter((actor)=>actor.companyId===company.id && actor.life==='alive');
      if(!troop.length) continue;
      const members=troop.filter((actor)=>actor.role!=='sergeant');
      const rank=(members.length ? members : troop).map((actor)=>drawablePoint(actor.pose).sub(center));
      const lead=rank.map((point)=>point.dot(forward)).sort((a,b)=>a-b);
      const front=lead[Math.floor((lead.length-1)*.84)];
      const along=rank.filter((point)=>point.dot(forward)>front-(company.formation==='column' ? 1.65 : 2.45)).map((point)=>point.dot(across));
      const min=Math.min(...along),max=Math.max(...along);
      center.addScaledVector(forward,front+.86);
      const first=center.clone().addScaledVector(across,min-.53);
      const last=center.clone().addScaledVector(across,max+.53);
      const thickness=company.kind==='infantry' ? .096 : .083;
      if(company.broken) {
        this.current.add(frontage(frame.terrain,first,first.clone().lerp(last,.38),thickness,color,.51));
        this.current.add(frontage(frame.terrain,first.clone().lerp(last,.62),last,thickness,color,.51));
      } else this.current.add(frontage(frame.terrain,first,last,thickness,color,.86));
      const middle=first.clone().lerp(last,.50);
      const crest=middle.clone().addScaledVector(forward,.79);
      this.current.add(frontage(frame.terrain,middle.clone().addScaledVector(across,-.55),crest,thickness,color,.81));
      this.current.add(frontage(frame.terrain,crest,middle.clone().addScaledVector(across,.55),thickness,color,.81));
    }
  }

  private rituals(frame: RenderFrame, hand: Vector3, tactical: boolean, needleKnots?: readonly [Vector3,Vector3]) {
    for (const ritual of frame.magic.rituals) {
      if (ritual.spell !== 'bell-beneath' && ritual.spell !== 'black-needle') continue;
      const { terrain } = frame;
      this.current.add(ring(terrain, ritual.origin, 0.81, cyan, 0.8));
      this.current.add(ring(terrain, ritual.origin, 0.56, cyan, 0.55));
      if (ritual.spell === 'bell-beneath') {
        this.current.add(ring(terrain, ritual.target, ritual.radius, cyan, 0.82));
        this.current.add(ring(terrain, ritual.target, ritual.radius * (1 - ritual.progress * 0.65), cyan, 0.82));
        this.current.add(ring(terrain, ritual.target, ritual.radius * 0.28, cyan, 0.59));
        for (let index = 0; index < 8; index++) {
          const angle = index / 8 * twoPi;
          const clapper = (r: number) => groundPoint(terrain, ritual.target.x + r * Math.sin(angle), ritual.target.z + r * Math.cos(angle), 0.10);
          this.current.add(stroke([clapper(ritual.radius * 0.88), clapper(ritual.radius * 1.06)], cyan, 0.83));
        }
      } else {
        const locked = frame.actors.find((actor) => actor.id === ritual.targetId && actor.life === 'alive');
        const aim = locked ? drawablePoint(locked.pose,1.19) : drawablePoint(ritual.target,.12);
        let start = tactical ? drawablePoint(ritual.origin,.05) : hand;
        if (needleKnots) {
          const [left,right] = needleKnots;
          const sag = .050*(1-ritual.progress);
          start = left.clone().lerp(right,.52).addScaledVector(up,-sag);
          const span = new CubicBezierCurve3(left,left.clone().lerp(start,.87).addScaledVector(up,-sag*.44),right.clone().lerp(start,.87).addScaledVector(up,-sag*.44),right);
          this.current.add(filament(span,.0025,0xcde5e4,.73 + ritual.progress*.25),bead(left,.005,0xc4ffef),bead(right,.005,0xc4ffef));
          this.current.add(bead(start,.009,0xb3e8de,.8));
        }
        this.current.add(stroke([start,aim],cyan,.33 + ritual.progress*.48));
        this.current.add(bead(start.clone().lerp(aim,Math.min(1,.07+ritual.progress*.93)),.026,0xe5ffff));
        this.current.add(bead(aim,.024 + ritual.progress*.027,0xc4f4ec,.87));
      }
    }
  }

  private spirits(frame: RenderFrame, hand: Vector3, time: number) {
    for (const [index, spirit] of frame.magic.spirits.entries()) {
      const caster = frame.player.pose;
      const targetActor = frame.actors.find((actor) => actor.id === spirit.targetId);
      const shadow = spirit.spell === 'unfaithful-shadow';
      const collector = spirit.spell === 'collector';
      const yaw = targetActor?.pose.yaw ?? caster.yaw;
      const forward = new Vector3(Math.sin(yaw),0,Math.cos(yaw));
      const side = new Vector3(forward.z,0,-forward.x);
      const reach = 0.065 * Math.sin(time*6+index*2.9);
      const target = spirit.target ? drawablePoint(spirit.target,shadow ? 1.38 : 1.12).addScaledVector(side,shadow ? -.19 : .04) : undefined;
      const current = drawablePoint(spirit.position,reach);
      if (target) {
        const lateral = shadow ? -0.76 : index % 2 === 0 ? 0.74 : -0.72;
        const arriving = Math.min(1,Math.max(0,1 - current.distanceTo(target)*.38));
        const viewOffset = new Vector3(caster.x-target.x,0,caster.z-target.z).normalize();
        current.addScaledVector(side,lateral * (.65 + arriving*.35)).addScaledVector(viewOffset,.36*arriving);
        current.y += (target.y - .57 - current.y) * arriving;
      } else {
        const orbit = time*.85+index*twoPi/frame.magic.spirits.length;
        current.x += Math.sin(orbit) * 1.03;
        current.z += Math.cos(orbit) * 1.03;
        current.y += Math.sin(orbit*.8)*.19;
      }
      const gaze = target ? target.clone().sub(current) : forward;
      const tint = shadow ? 0x2e4044 : collector ? 0x789f9c : 0x667d82;
      const edge = shadow ? 0x71979e : collector ? 0xc8efde : 0xa1cacc;
      this.wraith(current,gaze,tint,edge,time,index,shadow);
      if (spirit.spell === 'pallbearers' && target) {
        const otherSide = current.clone().addScaledVector(side,-1.13);
        this.wraith(otherSide,target.clone().sub(otherSide),tint,edge,time,index+.4,false);
      }
      if (!target) continue;
      const reachFrom = current.clone().add(new Vector3(0,.21,0)).addScaledVector(side,shadow ? .11 : -.12);
      const elbow = reachFrom.clone().lerp(target,.40).add(new Vector3(0,shadow ? -.16 : .15,0)).addScaledVector(side,shadow ? -.08 : .17);
      const attack = new CubicBezierCurve3(reachFrom,elbow,elbow.clone().lerp(target,.68),target);
      this.current.add(filament(attack,shadow ? .073 : .062,tint,.77,.61),filament(attack,.009,edge,.66,.63));
      for (let finger = 0; finger < 3; finger++) {
        const knuckle = attack.getPoint(.87).add(new Vector3(0,(finger-1)*.043,0));
        const end = target.clone().add(new Vector3(0,(finger-1)*.076,-(finger%2)*.047));
        this.current.add(stroke([knuckle,knuckle.clone().lerp(end,.65).addScaledVector(side,.045),end],edge,.60));
      }
      if (collector) {
        const approach = hand.clone().lerp(target,.39).add(new Vector3(0,.68,0));
        const curve = new CubicBezierCurve3(target,current.clone().add(new Vector3(0,.42,0)),approach,hand);
        const echo = new CubicBezierCurve3(target,current.clone().add(new Vector3(0,.66,0)).addScaledVector(side,.15),approach.clone().addScaledVector(side,-.095),hand);
        this.current.add(filament(curve,.0084,edge,.57,.94),filament(echo,.0046,0xa8d5d1,.37,.98));
        if (spirit.returnProgress !== undefined) {
          const intake = 1-spirit.returnProgress;
          this.current.add(bead(curve.getPoint(intake),.034-intake*.021,0xdcfff0));
        }
      }
    }
  }

  private wraith(position: Vector3, facing: Vector3, tint: number, edge: number, time: number, index: number, shadow: boolean) {
    const spirit = new Group();
    spirit.position.copy(position);
    spirit.rotation.set(shadow ? .38 : .20, Math.atan2(facing.x,facing.z), shadow ? -.22 : .17);
    const shroud = new MeshBasicMaterial({ color: tint, transparent: true, opacity: shadow ? .81 : .62, depthWrite: false, side: DoubleSide });
    const material = new MeshBasicMaterial({ color: edge, transparent: true, opacity: .46, depthWrite: false, side: DoubleSide });
    const shreds: Vector3[]=[];
    const border: Vector3[]=[];
    for(let strip=0;strip<8;strip++) {
      const angle=strip*twoPi/8;
      const point=(step: number, edgeWidth: number) => {
        const wave=Math.sin(time*4.8+strip*3.4+step*.94);
        const u=step/5;
        const twist=angle+u*(.65+wave*.15)+edgeWidth*(.85-u*.75);
        const shoulder=(.19+.075*Math.sin(Math.PI*u*2.7))*(1-u*.68);
        return new Vector3(Math.sin(twist)*shoulder+wave*u*.093,
          .20-u*(.69+(strip%3)*.07),Math.cos(twist)*shoulder-.47*u*u+wave*u*.1);
      };
      for(let section=0;section<5;section++) {
        const left=point(section,-.43),right=point(section,.39),next=point(section+1,-.38),end=point(section+1,.37);
        shreds.push(left,right,next,right,end,next);
        if(strip%2===0) border.push(left);
      }
    }
    const mantle=plates(shreds,tint,shadow ? .82 : .54);
    const shoulders=new Mesh(new SphereGeometry(1,11,7).scale(.252,.124,.158),shroud);
    shoulders.position.set(0,.19,-.046);
    const hood = new Mesh(this.hood.clone(), shroud);
    hood.scale.set(.86,.91,1.04);
    hood.position.set(0,.315,.093);
    const opening=new Mesh(new SphereGeometry(1,8,6).scale(.089,.105,.05),new MeshBasicMaterial({ color: shadow ? 0x152125 : 0x364b4b, transparent: true, opacity:.84,depthWrite:false }));
    opening.position.set(0,.302,.198);
    const seam = new Mesh(this.hood.clone(), material);
    seam.scale.set(.90,.92,.99);
    seam.position.copy(hood.position).z -= .033;
    spirit.add(mantle,shoulders,hood,seam,opening);
    for(let strip=0;strip<border.length;strip+=5) spirit.add(stroke(border.slice(strip,strip+5),edge,.44));
    for (let plume=0;plume<3;plume++) {
      const flutter = this.coloredSmoke(tint,shadow ? .44 : .26);
      flutter.position.set(Math.sin(plume*21+time*4)*.13,-.26-plume*.12,-.23-plume*.15);
      flutter.scale.set(.56+plume*.13,.63+plume*.16,1);
      flutter.material.rotation = time*.39+plume*1.9;
      spirit.add(flutter);
    }
    this.current.add(spirit);
  }

  private fog(frame: RenderFrame, tactical: boolean, time: number) {
    const veil = frame.magic.veil;
    if (!veil) return;
    const { center, radius } = veil;
    const yaw = frame.player.pose.yaw;
    for (let i = 0; i < 28; i++) {
      const frontier = i < 12;
      const angle = i * 2.39996 + Math.sin(time * .47 + i*.62) * .29;
      const envelope = .84 + Math.sin(angle + yaw)*.10 + Math.sin(3*angle - time*.43)*.055;
      const r = radius * (frontier ? envelope : .26 + .32 * (i % 7)/7);
      const x = center.x + Math.cos(angle) * r;
      const z = center.z + Math.sin(angle) * r;
      const opacity = (frontier ? .41 : .75) * (tactical ? .72 : 1) * (.47+veil.progress*.53);
      const tint = frontier ? i%3 === 0 ? 0x3b4543 : 0x303a39 : i%2 === 0 ? 0x1b2425 : 0x283330;
      const cloud = this.coloredSmoke(tint,opacity);
      cloud.position.copy(groundPoint(frame.terrain,x,z,frontier ? .13 + Math.sin(i*5 + time)*.08 : .49 + Math.sin(i*7 + time*1.2)*.24));
      cloud.scale.set(radius * (frontier ? .54 + Math.sin(i)*.13 : .69+(i%4)*.06),radius*(frontier ? .12+(i%4)*.019 : .28+(i%3)*.041),1);
      cloud.material.rotation = Math.sin(i*11 + time*.46) * (frontier ? .19 : .39);
      this.current.add(cloud);
    }
    if (tactical) for (let i = 0; i < 9; i++) this.current.add(ring(frame.terrain,center,radius,0x555d5e,0.68,i*twoPi/9,0.52));
  }

  private ward(frame: RenderFrame, hand: Vector3, eye?: PerspectiveCamera) {
    const ward = frame.magic.ward;
    const hit = frame.cues.find((cue) => cue.kind === 'ward-shatter' && cue.targetId === frame.player.actorId && frame.tick-cue.tick < 3);
    if (!ward && !hit) return;
    const yaw = ward?.yaw ?? frame.player.pose.yaw;
    const forward = new Vector3(Math.sin(yaw),0,Math.cos(yaw));
    const start = frame.player.camera === 'tactical' ? drawablePoint(ward?.origin ?? frame.player.pose,1.31) : hand;
    const front = hit ? this.glassContact(hit,frame,hand,eye) : start.clone().addScaledVector(forward,.41).addScaledVector(up,.09);
    const wing = new Vector3(forward.z,.24,-forward.x).normalize();
    const center = front.clone().addScaledVector(up,-.04);
    const points = [
      center.clone().addScaledVector(wing,-.18).addScaledVector(up,-.15),
      center.clone().addScaledVector(wing,-.15).addScaledVector(up,.19).addScaledVector(forward,-.05),
      center.clone().addScaledVector(wing,.025).addScaledVector(up,.32).addScaledVector(forward,.04),
      center.clone().addScaledVector(wing,.17).addScaledVector(up,.13).addScaledVector(forward,.10),
      center.clone().addScaledVector(wing,.12).addScaledVector(up,-.15).addScaledVector(forward,.04),
    ];
    const intensity = hit ? .94 - (frame.tick-hit.tick)*.18 : .38 + (ward?.progress ?? 0)*.29;
    this.current.add(stroke([...points,points[0]],0xc6eeec,intensity));
    this.current.add(stroke([start,center,points[2],center,points[4]],0x98d6d8,intensity*.71));
    const facets=points.flatMap((point,index)=>index%2===0 ? [point,points[(index+1)%points.length],center] : []);
    this.current.add(plates(facets,0x90c6ce,intensity*.30));
  }

  private glassContact(cue: EffectCue, frame: RenderFrame, hand: Vector3, eye: PerspectiveCamera | undefined) {
    const raw=impactPoint(cue);
    if(!eye || cue.targetId!==frame.player.actorId) return raw;
    const palm=hand.clone().project(eye);
    const steel=cue.sourceId ? this.blade(cue.sourceId) : undefined;
    if(steel) {
      let closest: Vector3 | undefined;
      let distance=.082;
      for(let i=0;i<=28;i++) {
        const world=steel[0].clone().lerp(steel[1],i/28);
        const projected=world.clone().project(eye);
        if(Math.abs(projected.x)>.90 || Math.abs(projected.y)>.86 || Math.abs(projected.z)>1) continue;
        const error=(projected.x-palm.x)**2+(projected.y-palm.y)**2;
        if(error<distance) {
          distance=error;
          closest=world;
        }
      }
      if(closest) return closest;
    }
    const impact=raw.clone().project(eye);
    const visible=Math.abs(impact.x)<.80 && Math.abs(impact.y)<.78 && Math.abs(impact.z)<1;
    return visible ? raw : hand.clone().addScaledVector(eye.getWorldDirection(new Vector3()),.14).addScaledVector(up,.05);
  }

  private shatteredGlass(cue: EffectCue, frame: RenderFrame, age: number, hand: Vector3, eye?: PerspectiveCamera) {
    if(age>.51) return;
    const tactical=frame.player.camera==='tactical';
    const wizard=frame.player.pose;
    const yaw=wizard.yaw;
    const pitch=frame.player.pitch;
    const side=new Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    const view=new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const lift=new Vector3().crossVectors(view,side).normalize();
    const point=this.glassContact(cue,frame,hand,eye);
    const depth=point.clone().sub(drawablePoint(wizard,1.68)).dot(view);
    const size=tactical ? .19 : Math.min(.195,Math.max(.043,depth*.109));
    const fade=Math.max(0,1-age/.51)**1.06;
    const random=seeded(cue.tick+213);
    const rim: Vector3[]=[];
    const bright: Vector3[]=[];
    const dim: Vector3[]=[];
    const width=10;
    const shape=Array.from({ length:width },(_,i)=> {
      const direction=i*twoPi/width+(random()-.5)*.24;
      return new Vector3(Math.cos(direction)*(.75+random()*.31),Math.sin(direction)*(.83+random()*.20),(random()-.45)*.34);
    });
    function center(v: Vector3, spread=1) {
      return point.clone().addScaledVector(side,v.x*spread*size).addScaledVector(lift,v.y*spread*size)
        .addScaledVector(view,v.z*spread*size);
    }
    for(let i=0;i<shape.length;i++) {
      const outside=shape[i],next=shape[(i+1)%shape.length];
      const direction=outside.clone().lerp(next,.58);
      const spread=age*3.1*(.77+random()*.38);
      const first=center(outside,1+age*.47).addScaledVector(side,direction.x*spread*size*1.52).addScaledVector(lift,direction.y*spread*size);
      const last=center(next,1+age*.60).addScaledVector(side,direction.x*spread*size*1.45).addScaledVector(lift,direction.y*spread*size);
      const apex=center(direction.clone().multiplyScalar(.15+spread*.63).add(new Vector3(0,age*.22,.08)));
      (i%2===0 ? bright : dim).push(first,last,apex);
      const average=first.clone().add(last).add(apex).multiplyScalar(1/3);
      for(const [a,b] of [[first,last],[last,apex],[apex,first]]) {
        const ai=a.clone().lerp(average,.097);
        const bi=b.clone().lerp(average,.097);
        rim.push(a,b,ai,b,bi,ai);
      }
    }
    const glint=plates(bright,0xb5e7e5,fade*.56);
    const shard=plates(dim,0x6bb2ba,fade*.38);
    const edges=plates(rim,0xd5ffff,fade*.86);
    if(!tactical && cue.targetId===frame.player.actorId) {
      for(const layer of [shard,glint,edges]) {
        layer.material.depthTest=false;
        layer.renderOrder=2;
      }
    }
    this.current.add(shard,glint,edges);
    if(age<.17) this.current.add(bead(point,size*(.21+age*.34),0xe2fff8,(1-age/.17)*.86));
  }

  private transient(cue: EffectCue, frame: RenderFrame, age: number, hand: Vector3, eye?: PerspectiveCamera) {
    const origin = drawablePoint(cue.origin);
    const target = cue.target ? drawablePoint(cue.target) : origin.clone();
    const opacity = Math.max(0, 1 - age / 0.45);
    if (cue.kind === 'musket' || cue.kind === 'cannon') {
      if (age > 0.11) return;
      const direction = target.clone().sub(origin).normalize();
      const muzzle = cue.kind === 'musket' && cue.sourceId ? this.muzzle(cue.sourceId) ?? origin.clone().addScaledVector(direction,1.04)
        : origin.clone().addScaledVector(direction,1.05);
      this.current.add(bead(muzzle,cue.kind === 'cannon' ? .19 : .041,0xfbd9a5,.70));
      if (cue.kind === 'cannon') this.current.add(stroke([muzzle,muzzle.clone().addScaledVector(direction,3.1)],0xe8d6b7,0.26*(1-age/.11)));
    }
    if(cue.kind==='ward-shatter') {
      this.shatteredGlass(cue,frame,age,hand,eye);
      return;
    }
    if (cue.kind === 'parry' || cue.kind === 'melee-hit') {
      const tint = cue.kind === 'parry' ? 0xffdfac : 0xb7866d;
      const p = impactPoint(cue);
      if (p.y < frame.terrain.heightAt(p.x,p.z) + 0.53) p.y += 1.15;
      const random = seeded(cue.tick + 39);
      for (let i=0;i<6;i++) {
        const incoming = new Vector3(cue.origin.x-p.x,0,cue.origin.z-p.z).normalize();
        const across = new Vector3(incoming.z,0,-incoming.x);
        const delta = across.multiplyScalar((random()-.5)*1.7)
          .addScaledVector(incoming,(random()-.46)*.83).addScaledVector(up,(random()-.47)*1.41);
        const center = p.clone().addScaledVector(delta,.082+age*2.1);
        const tip = center.clone().addScaledVector(delta,.078+random()*.089);
        const edge = tip.clone().add(new Vector3(i%2 ? .035 : -.028,-.043,.037));
        this.current.add(stroke([center,tip,edge],tint,opacity));
      }
    }
    if (cue.kind === 'reanimation' && cue.contact) {
      const touch = impactPoint(cue);
      const entry = origin.clone().lerp(touch,.57).addScaledVector(up,.17);
      const mid = entry.clone().lerp(touch,.55).addScaledVector(up,.04);
      this.current.add(filament(new CubicBezierCurve3(entry,mid,mid,touch),.016,0x9ad1c9,opacity*.73,.89));
      this.current.add(bead(touch,.020+age*.029,0xbbded4,opacity*.72));
    } else if (cue.kind === 'gravehand' || cue.kind === 'reanimation') {
      const ground = cue.kind === 'gravehand' ? target : origin;
      this.current.add(ring(frame.terrain,ground,0.26+age*0.64,cyan,opacity*0.72));
      for (let i = 0; i < 4; i++) {
        const p = new Vector3(ground.x+(i-1.5)*0.13,ground.y+.02,ground.z);
        this.current.add(stroke([p,p.clone().add(new Vector3(.05,.21,.03)),p.clone().add(new Vector3(.01,.30,.09))],cyan,opacity*0.75));
      }
    }
    if (cue.kind === 'siphon' && cue.target) {
      const from = target.add(new Vector3(0,1.12,0));
      const curve = new CubicBezierCurve3(from,from.clone().add(new Vector3(0,.78,0)),hand.clone().add(new Vector3(0,.46,0)),hand);
      this.current.add(filament(curve,.006,cyan,opacity*.64,.96));
    }
  }
}
