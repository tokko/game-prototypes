import {
  AnimationMixer, Box3, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color,
  CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector3,
  type AnimationAction, type Material, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import type { Actor, ActorAction, EffectCue, Facing, RenderFrame, Terrain } from '../contracts';
import { fitAsset, type Assets } from './assets';

const twoPi = Math.PI * 2;
const xAxis = new Vector3(1, 0, 0);
const contact = new CircleGeometry(1, 18).rotateX(-Math.PI / 2);
const teamColors = { blue: 0x35444f, red: 0x6b4140 };

function contactShade() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const falloff = context.createRadialGradient(32,32,3,32,32,32);
  falloff.addColorStop(0, '#fff');
  falloff.addColorStop(0.39, '#ffffffbb');
  falloff.addColorStop(1, '#fff0');
  context.fillStyle = falloff;
  context.fillRect(0, 0, 64, 64);
  return new MeshBasicMaterial({ map: new CanvasTexture(canvas), color: 0x242820, transparent: true, opacity: 0.52, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

type Soldier = ReturnType<typeof makeSoldier>;

export class ActorView {
  readonly group = new Group();
  private readonly shade = contactShade();
  private readonly soldiers = new Map<string, Soldier>();
  private readonly guns = new Map<string, Group>();
  private readonly standards = new Map<string, ReturnType<typeof makeStandard>>();

  constructor(private readonly assets: Assets) {}

  muzzle(actorId: string) {
    const soldier = this.soldiers.get(actorId);
    if (!soldier?.root.visible || !soldier.musket.visible) return undefined;
    return soldier.musket.localToWorld(new Vector3(0,.141,1.02));
  }

  blade(actorId: string) {
    const soldier=this.soldiers.get(actorId);
    if(!soldier?.root.visible || !soldier.sword.visible) return undefined;
    return [soldier.sword.localToWorld(new Vector3(.086,0,-.012)),soldier.sword.localToWorld(new Vector3(.879,0,-.122))] as const;
  }

  update(frame: RenderFrame, delta: number) {
    const actions = new Map(frame.battle.actions.map((a) => [a.actorId, a]));
    const glowCues = frame.cues.filter((cue) => (cue.kind === 'fireball-impact' || cue.kind === 'sun-strike') && frame.tick-cue.tick<17);
    const activeActors = new Map(frame.actors.map((actor) => [actor.id,actor]));
    for (const [id,soldier] of this.soldiers) if (!activeActors.has(id)) soldier.root.visible = soldier.shadow.visible = false;
    for (const action of frame.melee.actions) {
      if (action.phase !== 'idle' || !actions.has(action.actorId)) actions.set(action.actorId, action);
    }
    for (const company of frame.companies) {
      if (company.kind !== 'artillery') continue;
      let gun = this.guns.get(company.id);
      if (!gun) {
        gun = new Group();
        gun.add(fitAsset(this.assets.cannon, 1.8, 1.24, 2.6));
        const crate = fitAsset(this.assets.crate, 0.47, 0.44, 0.5);
        crate.position.set(1.15, -0.06, -0.82);
        gun.add(crate);
        this.guns.set(company.id, gun);
        this.group.add(gun);
      }
      gun.position.set(company.anchor.x, frame.terrain.heightAt(company.anchor.x, company.anchor.z), company.anchor.z);
      gun.rotation.y = company.anchor.yaw;
    }
    for (const actor of frame.actors) {
      let soldier = this.soldiers.get(actor.id);
      if (!soldier) {
        const uniformTeam = actor.raised ? activeActors.get(actor.raised.corpseId)?.team : undefined;
        soldier = makeSoldier(actor, this.assets, this.shade, uniformTeam);
        this.soldiers.set(actor.id, soldier);
        this.group.add(soldier.root, soldier.shadow);
      }
      const wizardHere = actor.id === frame.player.actorId && frame.player.camera === 'first-person';
      soldier.root.visible = soldier.shadow.visible = !wizardHere && actor.corpseState !== 'consumed';
      if (!soldier.root.visible) continue;
      const distance = Math.hypot(actor.pose.x - frame.player.pose.x, actor.pose.z - frame.player.pose.z);
      const isRecipient = frame.command?.recipientId === actor.id;
      poseSoldier(soldier, actor, actions.get(actor.id), frame, delta, distance, isRecipient);
      let strength = 0;
      let tint = 0;
      for (const cue of glowCues) {
        const point = cue.contact ?? cue.target ?? cue.origin;
        const proximity = Math.max(0,1-Math.hypot(point.x-actor.pose.x,point.z-actor.pose.z)/(cue.radius ?? 4.5));
        const flash = proximity * (1-(frame.tick-cue.tick)/17);
        if (flash > strength) {
          strength = flash;
          tint = cue.kind === 'sun-strike' ? 0xfabe6b : 0xe87533;
        }
      }
      soldier.coat.emissive.setHex(tint);
      soldier.coat.emissiveIntensity = strength * .57;
    }

    for (const company of frame.companies) {
      if (company.kind !== 'infantry') continue;
      let flag = this.standards.get(company.id);
      if (!flag) {
        flag = makeStandard(company.team);
        this.standards.set(company.id,flag);
        this.group.add(flag.root);
      }
      const living = frame.actors.filter((actor) => actor.companyId===company.id && actor.life==='alive');
      const bearer = living.find((actor) => actor.id===company.leaderId) ?? living[0];
      flag.root.visible=frame.player.camera==='tactical' && bearer!==undefined;
      if (!flag.root.visible || !bearer) continue;
      const { x,y,z }=bearer.pose;
      const bearing=company.anchor.yaw;
      flag.root.position.set(x+Math.cos(bearing)*.44,y,z-Math.sin(bearing)*.44);
      flag.root.rotation.set(0,bearing,company.broken ? -.42 : 0);
      flag.update(frame.tick*frame.dt,company.broken);
    }
  }
}

function standard(color: number, roughness = 0.88, metalness = 0) {
  return new MeshStandardMaterial({ color, roughness, metalness });
}

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new BoxGeometry(w, h, d).translate(x, y, z);
}

function cylinder(top: number, bottom: number, h: number, x: number, y: number, z: number, segments = 12) {
  return new CylinderGeometry(top, bottom, h, segments).translate(x, y, z);
}

function ball(x: number, y: number, z: number, sx: number, sy = sx, sz = sx) {
  return new SphereGeometry(1, 9, 6).scale(sx, sy, sz).translate(x, y, z);
}

function makeStandard(team: Actor['team']) {
  const root=new Group();
  const brass=standard(0xb7a276,.63,.24);
  const shaft=standard(0x5b4a32);
  root.add(new Mesh(cylinder(.028,.039,2.38,0,1.19,0),shaft));
  root.add(new Mesh(ball(0,2.43,0,.052,.11,.053),brass));
  const fabric=new PlaneGeometry(1.0,.62,14,9);
  const uv=fabric.attributes.uv;
  const position=fabric.attributes.position;
  const thread=new Color();
  const colors: number[]=[];
  const dye=team==='blue' ? 0x627d8b : 0xa45548;
  for(let i=0;i<uv.count;i++) {
    const u=uv.getX(i),v=uv.getY(i);
    const edge=v<.085 || v>.91 || u<.065;
    const braid=Math.abs(u-.27)<.048 || Math.abs(v-.54)<.05 && u<.78;
    thread.setHex(edge ? 0xb7ab86 : braid ? 0xd4c59e : dye).multiplyScalar(.92+Math.cos(u*22+v*13)*.10);
    colors.push(thread.r,thread.g,thread.b);
  }
  fabric.setAttribute('color',new Float32BufferAttribute(colors,3));
  const flag=new Mesh(fabric,new MeshStandardMaterial({ vertexColors:true,roughness:.88,side:DoubleSide }));
  flag.frustumCulled=false;
  root.add(flag);
  function update(time: number, broken: boolean) {
    for(let i=0;i<position.count;i++) {
      const u=uv.getX(i),v=uv.getY(i);
      const tatter=u**8*(.073+.097*Math.sin(v*19));
      position.setXYZ(i,(u-tatter)*(broken ? .81 : 1.18),1.72+v*.63-u*(broken ? .35 : .085),Math.sin(u*6.6-time*4.3+v*.84)*u*.17+u*.36);
    }
    position.needsUpdate=true;
    fabric.computeVertexNormals();
  }
  return { root,update };
}

function meshPieces(material: Material, ...geometries: BufferGeometry[]) {
  const pieces = geometries.map((geometry) => geometry.index ? geometry.toNonIndexed() : geometry);
  const mesh = new Mesh(mergeGeometries(pieces), material);
  for (const piece of new Set([...pieces, ...geometries])) piece.dispose();
  return mesh;
}

function strap(points: readonly [number, number, number][], width: number) {
  const geometry = new BufferGeometry();
  const strips: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const [x, y, z] = points[i];
    strips.push(x - width / 2, y - width * 0.3, z, x + width / 2, y + width * 0.3, z);
    uvs.push(0, i / (points.length - 1), 1, i / (points.length - 1));
    if (i > 0) indices.push(2*i-2, 2*i-1, 2*i, 2*i-1, 2*i+1, 2*i);
  }
  geometry.setAttribute('position', new Float32BufferAttribute(strips, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function coatFront() {
  const cut = [[1.022,.165,.109,-.148],[1.138,.161,.122,-.114],[1.245,.173,.137,-.137],
    [1.339,.211,.142,-.174],[1.43,.220,.101,-.173],[1.494,.179,.067,-.155]];
  const geometry = new BufferGeometry();
  const positions: number[] = [];
  const coordinates: number[] = [];
  const indices: number[] = [];
  for (const [row,[y,radius,front,back]] of cut.entries()) for (let side=0;side<=24;side++) {
    const theta = side/24*twoPi;
    const cosine = Math.cos(theta);
    const z = (front+back)*.5 +(front-back)*.5*Math.sign(cosine)*Math.sqrt(Math.abs(cosine));
    positions.push(Math.sin(theta)*radius,y+Math.cos(theta*2)*.012,z);
    coordinates.push(side/24*3,row/(cut.length-1)*2);
    if (row>0 && side>0) {
      const i=row*25+side;
      indices.push(i-26,i-25,i-1,i-25,i,i-1);
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(coordinates,2)).setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function swordModel(assets: Assets) {
  const sword = assets.sabre.clone(true);
  sword.position.set(0, 0, 0);
  return sword;
}

function makeSoldier(actor: Actor, assets: Assets, shade: MeshBasicMaterial, uniformTeam = actor.team) {
  const root = new Group();
  const body = cloneRig(assets.soldier);
  const face = body.getObjectByName('Head');
  const torso = body.getObjectByName('spine_02');
  const pelvis = body.getObjectByName('pelvis');
  const arms = ['r', 'l'].map((side) => ({
    upper: body.getObjectByName(`upperarm_${side}`), lower: body.getObjectByName(`lowerarm_${side}`), end: body.getObjectByName(`hand_${side}`),
  }));
  const legs = ['r', 'l'].map((side) => ({
    upper: body.getObjectByName(`thigh_${side}`), lower: body.getObjectByName(`calf_${side}`), end: body.getObjectByName(`foot_${side}`),
  }));
  body.updateMatrixWorld(true);
  const wizard = actor.role === 'wizard';
  const sergeant = actor.role === 'sergeant';
  const mounted = actor.role === 'cavalry';
  const zombie = actor.role === 'zombie';
  const coat = standard(zombie ? uniformTeam === 'blue' ? 0x334540 : 0x533c39 : wizard ? 0x242d31 : sergeant && actor.team === 'blue' ? 0x475b67 : teamColors[actor.team]);
  coat.normalMap = assets.wool;
  coat.normalScale.setScalar(0.32);
  coat.side = DoubleSide;
  const boots = standard(0x2b2b27, 0.76);
  boots.normalMap = assets.leather;
  const leather = standard(0x252723, 0.69);
  const brass = standard(0x95794d, 0.45, 0.62);
  const facing = standard(actor.team === 'blue' ? 0x263039 : 0x3d2a27);
  const buff = standard(zombie ? 0x69634f : wizard ? 0x494740 : 0xc2b69b);
  buff.side = DoubleSide;
  let complexion: MeshStandardMaterial | undefined;
  body.traverse((object) => {
    if (!(object instanceof Mesh) || Array.isArray(object.material)) return;
    if (object.material.name === 'coatee') object.material = coat;
    if (object.material.name === 'boots') object.material = boots;
    if (object.material.name === 'trousers') object.material = standard(actor.team === 'blue' ? 0x776e61 : 0x756c5d);
    if (object.material.name === 'skin' && object.material instanceof MeshStandardMaterial) {
      object.material = object.material.clone();
      object.material.color.setHex(0xe4d9ce);
      complexion = object.material;
    }
    object.frustumCulled = false;
  });

  const headgear = new Group();
  const shakoHeight = mounted ? 0.20 : 0.24;
  const shakoY = 1.785 + shakoHeight / 2;
  if (wizard) {
    headgear.add(meshPieces(leather,
      cylinder(0.115, 0.142, 0.142, 0, 1.85, -0.02),
      ball(0, 1.786, 0.005, 0.195, 0.02, 0.145),
    ));
  } else if (zombie) {
    const wrap = standard(0x788278);
    const wrapStrip = new CylinderGeometry(.087,.091,.045,12).rotateZ(.06).translate(0,1.744,-.008);
    headgear.add(meshPieces(wrap,wrapStrip,box(.036,.090,.019,.071,1.686,-.013)));
    const glint = new MeshBasicMaterial({ color:0x9ac4b2 });
    headgear.add(meshPieces(glint,ball(-.032,1.701,.081,.013,.008,.007),ball(.032,1.701,.081,.013,.008,.007)));
  } else {
    headgear.add(meshPieces(leather,
      cylinder(0.122, 0.105, shakoHeight, 0, shakoY, -0.012),
      cylinder(0.126, 0.126, 0.023, 0, shakoY + shakoHeight * 0.46, -0.011),
      ball(0, 1.783, 0.073, 0.117, 0.015, 0.097),
    ));
    headgear.add(new Mesh(cylinder(.108,.110,.025,0,1.803,-.011),facing));
    headgear.add(meshPieces(brass,
      ball(0, shakoY + 0.021, 0.111, 0.024, 0.034, 0.006),
      box(0.111, 0.008, 0.012, 0, shakoY - shakoHeight * 0.37, 0.093),
    ));
    if (sergeant) headgear.add(new Mesh(ball(0, shakoY + shakoHeight * 0.58, 0.02, 0.037, 0.044, 0.035), buff));
  }
  const faceIndex = Array.from(actor.id).reduce((sum,letter) => sum + letter.charCodeAt(0),0) % 5;
  const hair = standard([0x3b2c22,0x49362b,0x342e27,0x534235,0x30251f][faceIndex]);
  const hairShapes = [ball(0,1.757,-0.055,.078,.049,.067),ball(-.070,1.731,-.018,.014,.041,.034),ball(.070,1.731,-.018,.014,.041,.034)];
  if (sergeant || faceIndex === 0) {
    hairShapes.push(ball(-.017,1.664,.099,.022,.008,.007),ball(.017,1.664,.099,.022,.008,.007));
  }
  headgear.add(meshPieces(hair,...hairShapes));
  face?.attach(headgear);

  const uniform = new Group();
  uniform.add(new Mesh(coatFront(),coat));
  if (zombie) uniform.add(meshPieces(buff,
    strap([[-.17,1.478,-.10],[-.20,1.385,-.17],[-.225,1.26,-.21],[-.18,1.17,-.16]],.069),
    strap([[.12,1.48,.074],[.18,1.39,.10],[.24,1.35,.094]],.049)));
  const straps = [
    strap([[-.175,1.51,.063],[-.14,1.455,.109],[-.083,1.395,.137],[-.020,1.329,.154],[.041,1.265,.144],[.10,1.185,.115],[.147,1.066,.079]],.052),
    strap([[.155,1.501,.079],[.111,1.44,.116],[.076,1.392,.142],[.009,1.314,.152],[-.061,1.235,.141],[-.111,1.158,.114],[-.153,1.068,.072]],.046),
    strap([[-.172,1.489,-.121],[-.134,1.435,-.161],[-.087,1.363,-.182],[-.014,1.289,-.162],[.066,1.218,-.136],[.113,1.133,-.109],[.152,1.065,-.114]],.051),
  ];
  uniform.add(meshPieces(buff, ...straps));
  uniform.add(meshPieces(facing,
    cylinder(.081,.095,.065,0,1.532,-.011), box(.30,.035,.225,0,1.062,-.017),
    strap([[-.038,1.512,.068],[-.05,1.437,.112],[-.061,1.351,.146],[-.052,1.246,.139],[-.041,1.10,.12]],.027),
    strap([[.055,1.507,.075],[.067,1.421,.115],[.061,1.347,.142],[.049,1.236,.143],[.046,1.117,.12]],.022),
    box(0.182,0.124,0.065,0.071,1.046,-0.139),
  ));
  const buttons: BufferGeometry[] = [box(0.051,0.033,0.016,0,1.071,0.104)];
  for (let i = 0; i < 6; i++) {
    const z = [.113,.135,.146,.142,.135,.128][i];
    buttons.push(ball(-.055,1.44-i*.05,z,.011,.011,.006),ball(.055,1.44-i*.05,z,.011,.011,.006));
  }
  uniform.add(meshPieces(brass, ...buttons));
  torso?.attach(uniform);
  if (sergeant) {
    const marks = new Group();
    const chevrons: BufferGeometry[] = [];
    const shoulder = new Group();
    const epaulette = meshPieces(brass,
      ball(-0.230,1.503,-0.003,0.071,0.015,0.074),
      box(0.050,0.034,0.090,-0.268,1.481,-0.003),
    );
    shoulder.add(epaulette);
    torso?.attach(shoulder);
    for (let i = 0; i < 3; i++) {
      const x = -0.307 - i * 0.029;
      chevrons.push(new BoxGeometry(.010,.018,.049).rotateY(-.63).translate(x,1.397,.061));
      chevrons.push(new BoxGeometry(.010,.018,.049).rotateY(.63).translate(x,1.397,.022));
    }
    marks.add(meshPieces(buff, ...chevrons));
    arms[0].upper?.attach(marks);
  }

  const skirts = new Group();
  const coatBottom = new CylinderGeometry(0.198, wizard ? 0.34 : 0.246, wizard ? 0.63 : 0.30, 9, 1, true, Math.PI * 0.18, twoPi * 0.84)
    .scale(1, 1, 0.65)
    .translate(0, wizard ? 0.76 : 0.917, -0.028);
  skirts.add(new Mesh(coatBottom, coat));
  pelvis?.attach(skirts);

  const musket = assets.musket.clone(true);
  musket.scale.setScalar(0.86);
  const sword = swordModel(assets);
  const mixer = new AnimationMixer(body);
  const clips = new Map(assets.soldierClips.map((clip) => [clip.name, mixer.clipAction(clip)]));
  const fighter = new Group();
  fighter.add(body, musket, sword);
  root.add(fighter);

  let horseMixer: AnimationMixer | undefined;
  let horseActions: AnimationAction[] | undefined;
  if (mounted) {
    const horse = cloneRig(assets.horse);
    horseMixer = new AnimationMixer(horse);
    const horseClips = ['|Idle','|Walk','|Gallop'].map((name) => assets.horseClips.find((clip) => clip.name.endsWith(name)));
    horseActions = horseClips.filter((clip) => clip !== undefined).map((clip) => horseMixer!.clipAction(clip));
    horseActions[0]?.play();
    horseMixer.update(0);
    horse.traverse((object) => { if (object instanceof Mesh) object.frustumCulled = false; });
    horse.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(horse, true);
    const size = bounds.getSize(new Vector3());
    const scale = 1.87 / size.y;
    const carriage = new Group();
    horse.position.sub(bounds.getCenter(new Vector3()).setY(bounds.min.y));
    carriage.scale.setScalar(scale);
    carriage.add(horse);
    root.add(carriage);
    const saddle = meshPieces(leather,
      ball(0,1.23,-0.12,0.25,0.115,0.32), box(0.46,0.101,0.40,0,1.175,-0.10),
      strap([[-0.15,1.35,0.06],[-0.14,1.37,0.40],[-0.076,1.49,0.81]],0.027),
      strap([[0.15,1.35,0.06],[0.14,1.37,0.40],[0.076,1.49,0.81]],0.027),
    );
    root.add(saddle);
    fighter.position.y = 0.45;
  }

  const shadow = new Mesh(contact, shade);
  shadow.scale.set(mounted ? 0.80 : 0.49, 1, mounted ? 1.35 : 0.42);
  const phase = root.id * 0.71 % twoPi;
  return { root, fighter, body, face, torso, arms, legs, musket, sword, shadow, mixer, clips, coat, phase, mounted,
    horseMixer, horseActions, horsePose: 0, current: undefined as AnimationAction | undefined,
    initialized: false, death: 0, complexion, drift: new Vector3(), lastTick: -1, lastX: 0, lastZ: 0, speed: 0 };
}

function pointJoint(joint: Object3D, child: Object3D, target: Vector3) {
  const position = joint.getWorldPosition(new Vector3());
  const current = child.getWorldPosition(new Vector3()).sub(position).normalize();
  const desired = target.clone().sub(position).normalize();
  if (!joint.parent || desired.lengthSq() < 0.01 || current.lengthSq() < 0.01) return;
  const delta = new Quaternion().setFromUnitVectors(current, desired);
  const parentWorld = joint.parent.getWorldQuaternion(new Quaternion());
  joint.quaternion.premultiply(parentWorld.clone().invert().multiply(delta).multiply(parentWorld));
  joint.updateMatrixWorld(true);
}

function poseLimb(fighter: Group, limb: Soldier['arms'][number], elbow: Vector3, grip: Vector3) {
  if (!limb.upper || !limb.lower || !limb.end) return;
  pointJoint(limb.upper, limb.lower, fighter.localToWorld(elbow));
  pointJoint(limb.lower, limb.end, fighter.localToWorld(grip));
}

function weaponDirection(direction: Facing, progress: number, windup: boolean) {
  if (direction === 'thrust') return new Vector3(0, windup ? 0.09 : 0, 1);
  if (direction === 'high') return new Vector3(0.23, windup ? 0.94 : 0.99 - progress * 1.75, windup ? -0.33 : 0.75).normalize();
  const side = direction === 'left' ? 1 : -1;
  return new Vector3(side * (windup ? 0.94 : 0.94 - progress * 1.90), 0.33, windup ? 0.20 : 1).normalize();
}

export function impactPoint(cue: EffectCue) {
  const point = cue.contact ?? cue.target ?? cue.origin;
  const impact = new Vector3(point.x, point.y, point.z);
  if (cue.kind === 'ward-shatter' || cue.kind === 'parry') {
    const incoming = new Vector3(cue.origin.x - point.x, 0, cue.origin.z - point.z);
    const distance = incoming.length();
    if (distance > .01) {
      incoming.multiplyScalar(1/distance);
      impact.addScaledVector(incoming,Math.max(.35,Math.min(.83,distance*.53)));
      impact.addScaledVector(new Vector3(incoming.z,0,-incoming.x),.128);
    }
    impact.y += cue.kind==='ward-shatter' ? .61 : .39;
    if (cue.kind==='ward-shatter' && distance<2.6) impact.y=Math.max(impact.y,cue.origin.y+.34);
  }
  return impact;
}

function recentCue(frame: RenderFrame, age: number, predicate: (cue: EffectCue) => boolean) {
  for (let i = frame.cues.length - 1; i >= 0; i--) {
    const cue = frame.cues[i];
    if (frame.tick - cue.tick <= age && predicate(cue)) return cue;
  }
}

function poseSoldier(soldier: Soldier, actor: Actor, action: ActorAction | undefined, frame: RenderFrame, delta: number, distance: number, recipient: boolean) {
  const { pose } = actor;
  const phase = action?.phase ?? 'idle';
  const elapsed = soldier.lastTick < 0 ? 1 : frame.tick - soldier.lastTick;
  if (elapsed > 0) {
    soldier.speed = soldier.initialized ? Math.hypot(pose.x - soldier.lastX, pose.z - soldier.lastZ) / (elapsed * frame.dt) : 0;
    soldier.lastX = pose.x;
    soldier.lastZ = pose.z;
    soldier.lastTick = frame.tick;
  }
  const smooth = soldier.initialized ? 1 - Math.exp(-delta * 17) : 1;
  const root = soldier.root;
  root.position.lerp(soldier.drift.set(pose.x, pose.y, pose.z), smooth);
  root.rotation.y += Math.atan2(Math.sin(pose.yaw - root.rotation.y), Math.cos(pose.yaw - root.rotation.y)) * smooth;
  const fallen = actor.life === 'dead';
  const revenant = actor.life === 'reanimated';
  const zombie = actor.role === 'zombie' && !fallen;
  const zombieCue = zombie ? recentCue(frame,22,(cue) => cue.kind==='grave-muster-raise' && cue.targetId===actor.id) : undefined;
  const gettingUp = zombieCue ? Math.min(1,(frame.tick-zombieCue.tick)/22) : 1;
  const rising = revenant ? recentCue(frame,60,(cue) => cue.spell === 'last-duty' && cue.kind === 'reanimation' && cue.targetId === actor.id && !cue.contact) : undefined;
  const grasp = revenant ? recentCue(frame,12,(cue) => cue.spell === 'last-duty' && cue.kind === 'reanimation' && cue.sourceId === actor.id && Boolean(cue.contact)) : undefined;
  const victim = !fallen && !revenant ? recentCue(frame,13,(cue) => cue.spell === 'last-duty' && cue.kind === 'reanimation' && cue.targetId === actor.id && Boolean(cue.contact)) : undefined;
  const rise = rising ? Math.min(1,(frame.tick-rising.tick)/11) : 1;
  const lift = rise*rise*(3-2*rise);
  const impelled = victim ? 1-(frame.tick-victim.tick)/14 : 0;
  if (soldier.complexion) {
    soldier.complexion.color.setHex(zombie ? 0x9fb7aa : revenant ? 0xc4e3de : 0xe4d9ce);
    if (zombie && actor.raised) {
      const untilFade = Math.max(0,(actor.raised.expiresAt-frame.tick)*frame.dt);
      if (untilFade < 5) soldier.complexion.color.multiplyScalar(.57+.43*untilFade/5);
    }
  }
  soldier.death += ((fallen ? 1 : 0) - soldier.death) * (soldier.initialized ? 1 - Math.exp(-delta * 11) : 1);
  const choking = actor.statuses.some((status) => status.kind === 'obscured' && status.expiresAt > frame.tick);
  const breathShock = choking ? 0.19 + Math.sin(frame.tick * 0.29 + soldier.phase) * 0.061 : 0;
  soldier.fighter.rotation.x = revenant ? -1.43*(1-lift)+.34*lift : -soldier.death*1.48+breathShock+impelled*.19;
  const grabSide = victim ? Math.sin(pose.yaw - Math.atan2(victim.origin.x-pose.x,victim.origin.z-pose.z)) : 0;
  soldier.fighter.rotation.z = revenant ? .33*(1-lift)-.10*lift : soldier.death*.50+grabSide*impelled*.31;
  soldier.fighter.position.y = revenant ? .22*(1-lift)-lift*(grasp ? .29 : .21)
    : (soldier.mounted ? .45 : 0)*(1-soldier.death)+soldier.death*.21;
  if (zombie) {
    const upright = gettingUp*gettingUp*(3-2*gettingUp);
    const crouch = Math.sin(Math.PI * gettingUp);
    soldier.fighter.rotation.set(-1.47 + 1.77*upright,0,.32*(1-upright) + .087*Math.sin(frame.tick*.12 + soldier.phase),'XYZ');
    soldier.fighter.position.y = .20*(1-upright) - crouch*.49 - upright*.095;
  }
  soldier.shadow.position.set(root.position.x, frame.terrain.heightAt(root.position.x, root.position.z) + 0.035, root.position.z);
  soldier.shadow.rotation.y = pose.yaw;
  const wizard = actor.role === 'wizard';
  const armAction = ['windup','active','recovery','guard','parry'].includes(phase);
  const progress = action?.progress ?? 0;
  const telegraph = phase === 'windup' ? Math.min(1,.30+progress*.93) : 0;
  const strike = phase === 'active' ? Math.sin(Math.PI * Math.min(.95,.27+.72*progress)) : 0;
  const retrieve = phase === 'recovery' ? (1-progress)**1.5 : 0;
  const direction = action?.direction ?? 'right';
  const side = direction === 'left' ? -1 : 1;
  const armedWithSword = wizard || soldier.mounted || actor.role === 'skirmisher' || armAction;
  const isWalking = soldier.speed > 0.25 && !fallen;
  const cast = wizard && frame.magic.rituals.length > 0;
  const clipName = fallen ? 'Idle_Loop' : revenant ? 'Zombie_Scratch' : cast ? 'Spell_Simple_Idle_Loop'
    : phase === 'staggered' ? 'Hit_Head' : isWalking && !soldier.mounted ? (soldier.speed > 3.8 ? 'Jog_Fwd_Loop' : 'Walk_Formal_Loop')
      : armedWithSword ? 'Sword_Idle' : 'Idle_Loop';
  const clip = soldier.clips.get(clipName);
  if (clip && clip !== soldier.current) {
    soldier.current?.fadeOut(0.13);
    clip.reset().fadeIn(0.12).play();
    if (!soldier.initialized) clip.time = soldier.phase % clip.getClip().duration;
    soldier.current = clip;
  }
  soldier.mixer.update(delta);
  if (armAction && !fallen && !revenant && !zombie) {
    soldier.torso?.rotateX(-telegraph*.20 + strike*.27 + retrieve*.13);
    soldier.torso?.rotateY(side*(telegraph*.44 - strike*.38 + retrieve*.09));
    soldier.torso?.rotateZ(side*(-telegraph*.14 + strike*.10));
    soldier.fighter.position.y -= .044*telegraph + .073*strike + .055*retrieve;
    if (phase === 'guard' || phase === 'parry') soldier.torso?.rotateZ(side*.08);
  }
  const repelled=distance<2.8 && recentCue(frame,12,(cue)=>cue.sourceId===actor.id && cue.targetId===frame.player.actorId && cue.kind==='ward-shatter');
  if(repelled) {
    const recoil=Math.sin(Math.PI * Math.min(.95,.18+(frame.tick-repelled.tick)/14));
    soldier.torso?.rotateX(-.29*recoil);
    soldier.torso?.rotateZ(-.13*recoil);
    soldier.face?.rotateX(-.37*recoil);
  }
  if (soldier.horseMixer && soldier.horseActions) {
    const horsePose = phase === 'charging' || soldier.speed > 5 ? 2 : isWalking ? 1 : 0;
    if (horsePose !== soldier.horsePose) {
      soldier.horseActions[soldier.horsePose]?.fadeOut(0.2);
      soldier.horseActions[horsePose]?.reset().fadeIn(0.2).play();
      soldier.horsePose = horsePose;
    }
    soldier.horseMixer.update(delta);
  }
  soldier.initialized = true;
  soldier.musket.visible = !armedWithSword && !revenant && actor.role !== 'zombie';
  soldier.sword.visible = armedWithSword && !revenant && !cast && actor.role !== 'zombie';
  soldier.root.updateMatrixWorld(true);
  if (recipient && distance < 4 && soldier.face) {
    const facing = Math.atan2(frame.player.pose.x - pose.x, frame.player.pose.z - pose.z) - pose.yaw;
    soldier.face.rotateY(Math.max(-0.8, Math.min(0.8, Math.atan2(Math.sin(facing), Math.cos(facing)))));
  }
  if (soldier.mounted && !fallen) {
    poseLimb(soldier.fighter, soldier.legs[0], new Vector3(-0.32,0.60,0.30), new Vector3(-0.31,0.33,0.03));
    poseLimb(soldier.fighter, soldier.legs[1], new Vector3(0.32,0.60,0.30), new Vector3(0.31,0.33,0.03));
  }
  if (revenant) {
    if (lift < .17) return;
    const point = (x: number, y: number, z: number) => soldier.fighter.worldToLocal(root.localToWorld(new Vector3(x,y,z)));
    poseLimb(soldier.fighter,soldier.legs[0],point(-.15,.21,.40),point(-.15,.052,.47));
    poseLimb(soldier.fighter,soldier.legs[1],point(.19,.27,-.11),point(.20,.045,-.26));
    const grip = grasp?.contact ? soldier.fighter.worldToLocal(impactPoint(grasp)) : point(-.18,.64,.54);
    poseLimb(soldier.fighter,soldier.arms[0],point(-.27,.61,.28),grip);
    poseLimb(soldier.fighter,soldier.arms[1],point(.29,.64,.17),point(.20,.27,.38));
    return;
  }
  if (zombie) {
    const point = (x: number,y: number,z: number) => soldier.fighter.worldToLocal(root.localToWorld(new Vector3(x,y,z)));
    if (gettingUp > .22 && gettingUp < .88) {
      poseLimb(soldier.fighter,soldier.legs[0],point(-.19,.25,.52),point(-.17,.056,.55));
      poseLimb(soldier.fighter,soldier.legs[1],point(.23,.20,-.13),point(.22,.044,-.28));
    }
    if (gettingUp > .28) {
      const swing = Math.sin(frame.tick*.18 + soldier.phase)*.12;
      const target = action?.targetId ? frame.actors.find((candidate) => candidate.id===action.targetId) : undefined;
      const grasping = target && phase==='active';
      const right = grasping ? soldier.fighter.worldToLocal(new Vector3(target.pose.x,target.pose.y+1.02,target.pose.z)) : point(-.20,.85+strike*.24,.49+swing);
      poseLimb(soldier.fighter,soldier.arms[0],point(-.29,.99,.27),right);
      poseLimb(soldier.fighter,soldier.arms[1],point(.32,.93,.21),point(.25,.68+strike*.23,.47-swing));
    }
    return;
  }
  if (cast) return;
  if (soldier.musket.visible) {
    const raising = phase === 'aiming' || phase === 'firing';
    const coughing = (choking || impelled > .35) && phase !== 'firing' && !fallen;
    const reload = phase === 'reloading' || coughing;
    const posted = !isWalking && !reload && !fallen;
    const kick = phase === 'firing' ? Math.max(0,1-(action?.progress ?? 0)*4) : 0;
    const breath = Math.sin(frame.tick * .08 + soldier.phase) * .015;
    const grip = new Vector3(-0.135,posted ? 1.319 + breath : reload ? 1.0 : 1.04,posted ? 0.36-kick*.08 : 0.32);
    soldier.musket.rotation.set(posted ? (raising ? -0.023 : 0.052) - kick*.14 : coughing ? .55 : reload ? -0.74 : -0.44,
      posted ? (raising ? 0 : -0.05) : -0.50, posted ? 0.025 : -0.18);
    poseLimb(soldier.fighter, soldier.arms[0], new Vector3(-0.34,posted ? 1.18 : 0.99,0.12), grip.clone());
    const rightHand = soldier.arms[0].end;
    const mount = rightHand ? soldier.fighter.worldToLocal(rightHand.getWorldPosition(new Vector3())) : grip;
    const trigger = new Vector3(0,0.047,-0.095).applyQuaternion(soldier.musket.quaternion);
    soldier.musket.position.copy(mount).sub(trigger);
    const forestock = new Vector3(0.016,0.059,posted ? 0.15 : 0.23).applyQuaternion(soldier.musket.quaternion).add(soldier.musket.position);
    const leftGrip = coughing ? new Vector3(.036,1.54,.14) : forestock;
    poseLimb(soldier.fighter, soldier.arms[1], new Vector3(coughing ? .30 : .16,posted ? 1.10 : 1.13,.23), leftGrip);
  } else {
    const cutting = phase === 'active' || phase === 'windup';
    const defense = phase === 'guard' || phase === 'parry';
    const high = direction === 'high' && cutting;
    const grip = new Vector3(-.31 + (direction === 'left' ? strike*.31 : strike*.14) - side*telegraph*.106,
      high ? 1.30 + telegraph*.45 + strike*.12 : defense ? 1.39 : 1.10 + strike*.29 + telegraph*.235,
      .25 + strike*.31 - telegraph*.20 + retrieve*.09);
    const restBlade = new Vector3(-.29,defense ? .88 : .71,defense ? .18 : .46).normalize();
    const blade = cutting ? weaponDirection(direction,progress,phase==='windup')
      : restBlade.lerp(weaponDirection(direction,.95,false),retrieve*.47).normalize();
    const landed = recentCue(frame, 5, (cue) => cue.sourceId === actor.id && cue.contact !== undefined &&
      ['ward-shatter','parry','melee-hit'].includes(cue.kind));
    if (landed && !defense) {
      const point = soldier.fighter.worldToLocal(impactPoint(landed));
      const toward = point.clone().sub(grip);
      if (toward.length() > 0.86) {
        grip.addScaledVector(toward.clone().normalize(), Math.min(0.27, toward.length() - 0.86));
      }
      blade.copy(point.sub(grip).normalize());
    }
    if (soldier.sword.visible) {
      const elbow = new Vector3(-.34-side*telegraph*.13,high ? 1.32+telegraph*.28 : 1.15+telegraph*.093,
        .15-telegraph*.095+strike*.21);
      poseLimb(soldier.fighter,soldier.arms[0],elbow,grip.clone());
      if (armAction) poseLimb(soldier.fighter,soldier.arms[1],new Vector3(.26,1.18+strike*.08,.11),
        new Vector3(.20-strike*.22,1.32+telegraph*.16,.23+strike*.16));
      const palm = soldier.arms[0].end?.getWorldPosition(new Vector3());
      soldier.sword.position.copy(palm ? soldier.fighter.worldToLocal(palm) : grip);
      if (landed && !defense) blade.copy(soldier.fighter.worldToLocal(impactPoint(landed)).sub(soldier.sword.position).normalize());
      soldier.sword.quaternion.setFromUnitVectors(xAxis, blade);
    }
  }
}

export function makeHands(assets: Assets) {
  const root = new Group();
  const cloth = standard(0x2d3943);
  cloth.normalMap = assets.wool;
  cloth.normalScale.setScalar(.74);
  cloth.side = DoubleSide;
  const cuffFacing = standard(0x202a33);
  cuffFacing.normalMap = assets.wool;
  cuffFacing.normalScale.setScalar(.52);
  cuffFacing.side = DoubleSide;
  const trim = standard(0x777064,.82);
  const brass = standard(0xa48656,0.45,0.48);

  function sleeve(side: number, cuff: boolean) {
    const profile = cuff ? [[-.014,.052,.039],[.004,.055,.042],[.050,.058,.043],[.067,.058,.043]]
      : [[.038,.054,.042],[.085,.064,.043],[.15,.064,.050],[.22,.073,.053],[.32,.078,.064],[.41,.087,.067]];
    const positions: number[] = [];
    const uvs: number[] = [];
    const faces: number[] = [];
    for (const [index,[z, width, height]] of profile.entries()) for (let ray = 0; ray <= 18; ray++) {
      const phase = ray / 18 * twoPi;
      const fold = 1 + Math.sin(phase*3.0+z*46)*.055 + Math.sin(phase*7.0-z*18)*.023;
      positions.push(Math.cos(phase)*width*fold+z*side*.19, Math.sin(phase)*height*fold-z*.20, z);
      uvs.push(ray/18*2.2,index/(profile.length-1)*3.2);
      if (ray > 0 && index > 0) {
        const end=index*19+ray;
        faces.push(end-20,end-19,end-1,end-19,end,end-1);
      }
    }
    const fabric = new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3))
      .setAttribute('uv',new Float32BufferAttribute(uvs,2)).setIndex(faces);
    fabric.computeVertexNormals();
    return fabric;
  }

  function forearm(side: number, name: string) {
    const wrist = new Group();
    const seam = new CylinderGeometry(.058,.058,.0047,18).rotateX(Math.PI/2).scale(1,.74,1).translate(side*.011,-.012,.057);
    wrist.add(new Mesh(sleeve(side,false),cloth),new Mesh(sleeve(side,true),cuffFacing),new Mesh(seam,trim),meshPieces(brass,
      ball(side*.036,.025,.075,.0065,.004,.0075),
      ball(side*.042,.021,.104,.0065,.004,.0075),
      ball(side*.050,.015,.135,.0065,.004,.0075),
    ));
    const hand = assets.gloves.getObjectByName(name)!.clone(true) as Mesh<BufferGeometry,MeshStandardMaterial>;
    hand.material = hand.material.clone();
    hand.material.normalMap = assets.leather;
    hand.material.normalScale.setScalar(.45);
    wrist.add(hand);
    return { wrist, hand };
  }

  const left = forearm(-1,'left-glove');
  const right = forearm(1,'right-glove');
  const sword = swordModel(assets);
  sword.position.set(-.022,-.040,-.095);
  sword.scale.setScalar(0.88);
  right.hand.add(sword);
  root.add(left.wrist, right.wrist);

  function fingers(arm: typeof left, pose: 'grip'|'pinch'|'relaxed'|'open', strength = 1) {
    const { morphTargetInfluences, morphTargetDictionary } = arm.hand;
    if (!morphTargetInfluences || !morphTargetDictionary) return;
    morphTargetInfluences.fill(0);
    if (pose !== 'open') morphTargetInfluences[morphTargetDictionary[pose]] = strength;
  }

  function update(frame: RenderFrame, clock: number) {
    root.visible = frame.player.camera === 'first-person' && frame.outcome !== 'defeat';
    if (!root.visible) return;
    const action = frame.melee.actions.find((candidate) => candidate.actorId === frame.player.actorId);
    const phase = action?.phase ?? 'idle';
    const progress = action?.progress ?? 0;
    const direction = action?.direction ?? 'right';
    const ritual = frame.magic.rituals.find((candidate) => candidate.spell === 'black-needle');
    const guarding = phase === 'guard' || phase === 'parry';
    const blocked = recentCue(frame, 7, (cue) => cue.targetId === frame.player.actorId && (cue.kind === 'ward-shatter' || cue.kind === 'parry'));
    const ward = frame.magic.ward !== undefined || blocked?.kind === 'ward-shatter';
    const bound = frame.magic.spirits.length > 0;
    const fireball = frame.magic.fireballWindup;
    left.hand.material.emissive.setHex(0xd05d24);
    left.hand.material.emissiveIntensity = fireball ? .17+fireball.progress*.24 : 0;
    const preparing = frame.magic.rituals.some((candidate) => candidate.phase === 'charging' || candidate.phase === 'ready');
    const release = frame.cues.some((cue) => cue.sourceId === frame.player.actorId && cue.kind === 'fireball-launch' && frame.tick - cue.tick < 8);
    const casting = ritual !== undefined || ward || bound || fireball !== undefined || preparing || release || frame.cues.some((cue) => cue.sourceId === frame.player.actorId &&
      ['gravehand','siphon','reanimation','ward-shatter','fog-cloud','earth-wall-rise','death-cloud-release'].includes(cue.kind) && frame.tick - cue.tick < 12);
    const shift = 0.009 * Math.sin(clock * 2.3);
    const command = frame.command !== undefined;
    const tension = ritual?.progress ?? 0;
    left.wrist.position.set(ritual ? -.25-.036*tension : casting ? -.27 : command ? -.37 : -.43,
      (ward ? -.21 : ritual ? -.272-.024*tension : casting ? -.29 : command ? -.37 : -.44) + shift,-.87);
    left.wrist.rotation.set(ward ? .79 : ritual ? .30 : .36, ritual ? -.47 : -.35, ward ? -.48 : ritual ? -.66 : -.35);
    if (bound && !ward && !ritual) left.wrist.rotation.set(.44,-.37,.41);
    if (fireball && !ward) {
      left.wrist.position.set(-.31 + fireball.progress * .08, -.34 + fireball.progress * .11, -.83);
      left.wrist.rotation.set(.50,-.27,.77);
    }
    if (release && !ward) {
      left.wrist.position.set(-.24,-.23,-1.03);
      left.wrist.rotation.set(.82,-.18,.24);
    }
    fingers(left,ritual ? 'pinch' : ward || casting ? 'open' : 'relaxed',command ? .55 : 1);
    if (blocked) {
      const contact = root.worldToLocal(impactPoint(blocked));
      if (contact.z < -0.25) {
        const perspective=.86/Math.abs(contact.z);
        left.wrist.position.x=Math.max(-.39,Math.min(.19,contact.x*perspective-.07));
        left.wrist.position.y=Math.max(-.36,Math.min(.10,contact.y*perspective-.063));
      }
    }
    const cutting = phase === 'active' || phase === 'windup';
    const signed = direction === 'left' ? -1 : 1;
    const slash = phase === 'active' ? Math.sin(progress * Math.PI * 0.79 + 0.32) : 0;
    const handX = ritual ? .25+.032*tension : guarding ? .23 : cutting ? .39-slash*(direction === 'thrust' ? .18 : .53*signed) : .43;
    const handY = ritual ? -.293+.035*tension : guarding ? -.22 : cutting && direction === 'high' ? -.03 : -.43+slash*.19;
    right.wrist.position.set(handX,handY-shift,(ritual ? -.83 : -.74)-slash*.23);
    right.wrist.rotation.set(guarding ? .36 : ritual ? .42 : .23,ritual ? .52 : .27,ritual ? .58 : -.25);
    fingers(right,ritual ? 'pinch' : 'grip');
    sword.visible = !ritual;
    const blade = guarding ? new Vector3(-0.74,0.65,-0.16) : cutting
      ? weaponDirection(direction, progress, phase === 'windup').multiply(new Vector3(-1,1,-1))
      : new Vector3(0.35,0.62,-0.70);
    sword.quaternion.setFromUnitVectors(xAxis, blade.normalize());
    if (blocked && blocked.kind === 'parry') {
      const localContact = right.hand.worldToLocal(impactPoint(blocked));
      sword.quaternion.setFromUnitVectors(xAxis, localContact.sub(sword.position).normalize());
    }
  }

  const handPoint = (position: Vector3) => left.hand.localToWorld(position.set(.009,.012,-.062));
  const needleKnots = () => [left.hand.localToWorld(new Vector3(.058,-.027,-.113)),right.hand.localToWorld(new Vector3(-.058,-.027,-.113))] as const;
  return { root, update, handPoint, needleKnots };
}

export function groundPoint(terrain: Terrain, x: number, z: number, lift = 0.045) {
  return new Vector3(x, terrain.heightAt(x, z) + lift, z);
}
