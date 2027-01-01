import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { guardCrossbowAim, guardStridePose, guardWoundPose } from './combat.js';
import { floorAt, traceWorld, wheelPose } from './geometry.js';

const TAU = Math.PI * 2;
const forward = new THREE.Vector3(0, 0, 1);
const xAxis = new THREE.Vector3(1, 0, 0);
const zAxis = new THREE.Vector3(0, 0, 1);
const crossbowMuzzle = new THREE.Vector3(0, 0.065, 0.355);
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;

function ease(value, start, end) {
  const u = clamp((value - start) / (end - start), 0, 1);
  return u * u * (3 - 2 * u);
}

function mesh(parent, geometry, material, x, y, z) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = true;
  parent.add(object);
  return object;
}

function makeProps() {
  const iron = new THREE.MeshStandardMaterial({ color: 0x303a42, roughness: 0.62, metalness: 0.55 });
  const brass = new THREE.MeshStandardMaterial({ color: 0x967446, roughness: 0.43, metalness: 0.67 });
  const oak = new THREE.MeshStandardMaterial({ color: 0x51382a, roughness: 0.83 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffc478, emissive: 0xff9a38, emissiveIntensity: 3.2, roughness: 0.46,
  });

  const lantern = new THREE.Group();
  const ring = mesh(lantern, new THREE.TorusGeometry(0.030, 0.0045, 5, 12), iron, 0, -0.024, 0);
  ring.rotation.y = Math.PI / 2;
  mesh(lantern, new THREE.CylinderGeometry(0.031, 0.075, 0.049, 6), iron, 0, -0.073, 0);
  mesh(lantern, new THREE.CylinderGeometry(0.064, 0.052, 0.10, 6), glass, 0, -0.146, 0).castShadow = false;
  mesh(lantern, new THREE.CylinderGeometry(0.061, 0.051, 0.023, 6), brass, 0, -0.204, 0);
  const rib = new THREE.CylinderGeometry(0.0042, 0.0042, 0.115, 5);
  for (let i = 0; i < 6; i++) {
    const angle = i * TAU / 6;
    mesh(lantern, rib, iron, Math.sin(angle) * 0.060, -0.147, Math.cos(angle) * 0.060);
  }
  const light = new THREE.PointLight(0xffa756, 22, 7.6, 2);
  light.name = 'LampLight';
  light.position.set(0, -0.124, 0);
  lantern.add(light);

  const crossbow = new THREE.Group();
  crossbow.name = 'GuardCrossbow';
  mesh(crossbow, new THREE.BoxGeometry(0.06, 0.052, 0.54), oak, 0, 0.031, 0.085);
  mesh(crossbow, new THREE.BoxGeometry(0.039, 0.046, 0.12), iron, 0, 0.049, 0.255);
  mesh(crossbow, new THREE.BoxGeometry(0.045, 0.115, 0.048), oak, 0, -0.012, -0.011).rotation.x = 0.26;
  const string = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.280, 0.065, 0.164), new THREE.Vector3(0, 0.065, 0.046),
      new THREE.Vector3(0.280, 0.065, 0.164),
    ]),
    new THREE.LineBasicMaterial({ color: 0xc2b190 }),
  );
  crossbow.add(string);
  for (const side of [-1, 1]) {
    const limb = mesh(crossbow, new THREE.BoxGeometry(0.185, 0.033, 0.044), oak, side * 0.089, 0.055, 0.271);
    limb.rotation.y = side * 0.13;
    const tip = mesh(crossbow, new THREE.BoxGeometry(0.139, 0.025, 0.034), iron, side * 0.218, 0.059, 0.213);
    tip.rotation.y = side * 0.59;
  }

  const cudgel = new THREE.Group();
  mesh(cudgel, new THREE.CylinderGeometry(0.019, 0.026, 0.58, 7), oak, 0, 0.01, 0.15).rotation.x = Math.PI / 2;
  mesh(cudgel, new THREE.CylinderGeometry(0.035, 0.025, 0.16, 7), iron, 0, 0.01, 0.35).rotation.x = Math.PI / 2;
  mesh(cudgel, new THREE.CylinderGeometry(0.024, 0.023, 0.085, 7), brass, 0, 0.01, -0.035).rotation.x = Math.PI / 2;

  const feather = new THREE.MeshStandardMaterial({ color: 0x7d685c, roughness: 0.92, side: THREE.DoubleSide });
  const featherEdge = new THREE.MeshStandardMaterial({ color: 0xd7b890, roughness: 0.92, side: THREE.DoubleSide });
  const shaft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 });
  const point = new THREE.MeshStandardMaterial({ color: 0xadb3af, roughness: 0.37, metalness: 0.51 });
  return { lantern, crossbow, cudgel, shaft, point, feather, featherEdge };
}

function makeMissile(props, length, bolt) {
  const object = new THREE.Group();
  const thick = bolt ? 0.007 : 0.0048;
  const pointLength = bolt ? 0.05 : 0.041;
  const shaftLength = length - pointLength;
  const stick = new THREE.CylinderGeometry(thick, thick, shaftLength, 6);
  const colours = [];
  const wood = new THREE.Color(0x94613c);
  const sap = new THREE.Color(0xd8ad7b);
  for (let i = 0; i < stick.attributes.position.count; i++) {
    const colour = stick.attributes.position.getX(i) > thick * 0.8 ? sap : wood;
    colours.push(colour.r, colour.g, colour.b);
  }
  stick.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const shaft = mesh(object, stick, props.shaft,
    0, 0, pointLength + shaftLength / 2);
  shaft.rotation.x = Math.PI / 2;
  const tip = new THREE.OctahedronGeometry(1);
  tip.scale(thick * 1.85, thick * 0.80, pointLength / 2);
  mesh(object, tip, props.point, 0, 0, pointLength / 2);
  const finLength = bolt ? 0.06 : 0.122;
  const finHeight = bolt ? 0.019 : 0.025;
  const fletching = new THREE.BufferGeometry();
  fletching.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, length - finLength, 0, finHeight * 0.66, length - finLength * 0.62, 0, finHeight * 0.55, length - 0.022,
    0, 0, length - finLength, 0, finHeight * 0.55, length - 0.022, 0, 0, length - 0.011,
    0, finHeight * 0.66, length - finLength * 0.62, 0, finHeight, length - finLength * 0.62, 0, finHeight * 0.77, length - 0.022,
    0, finHeight * 0.66, length - finLength * 0.62, 0, finHeight * 0.77, length - 0.022, 0, finHeight * 0.55, length - 0.022,
  ], 3));
  fletching.addGroup(0, 6, 0);
  fletching.addGroup(6, 6, 1);
  fletching.computeVertexNormals();
  for (let i = 0; i < 3; i++) mesh(object, fletching, [props.feather, props.featherEdge], 0, 0, 0).rotation.z = i * TAU / 3;
  return object;
}

function makeGuard(source, props, courierMantle, { role, id }) {
  const courier = role === 'courier';
  const crossbow = role === 'sentry' || role === 'rover';
  const root = new THREE.Group();
  root.name = id;
  const model = source.clone(true);
  root.add(model);
  const part = name => {
    const node = model.getObjectByName(name);
    if (!node) throw new Error(`Missing guard.glb node ${name}`);
    return node;
  };
  part('Helmet').visible = !courier;
  part('CourierCap').visible = courier;
  part('Satchel').visible = courier;
  if (courier) model.traverse(node => {
    if (node.material?.name === 'Mantle') node.material = courierMantle;
  });
  const seal = part('Seal');
  const hips = part('Hips');
  const torso = part('Torso');
  const head = part('Head');
  const limbs = ['L', 'R'].map(side => {
    const thigh = part(`Thigh${side}`);
    const shin = part(`Shin${side}`);
    const foot = part(`Foot${side}`);
    const ankle = model.worldToLocal(foot.getWorldPosition(new THREE.Vector3()));
    return {
      thigh, shin, foot, ankle,
      upperArm: part(`UpperArm${side}`), forearm: part(`Forearm${side}`), hand: part(`Hand${side}`),
      thighLength: shin.position.length(), shinLength: foot.position.length(),
      thighAxis: shin.position.clone().normalize(), shinAxis: foot.position.clone().normalize(),
    };
  });

  let weapon;
  let lamp;
  let lampParent;
  let lampLight;
  if (crossbow) {
    weapon = props.crossbow.clone(true);
    weapon.position.set(0, -0.047, 0.051);
    limbs[1].hand.add(weapon);
  } else {
    lampParent = part('LanternSocket');
    lamp = props.lantern.clone(true);
    lampParent.add(lamp);
    lampLight = lamp.getObjectByName('LampLight');
    if (courier) {
      lamp.scale.setScalar(1.12);
    } else {
      lamp.scale.setScalar(0.78);
      lampLight.distance = 4.8;
      weapon = props.cudgel.clone(true);
      weapon.position.set(0, -0.036, 0.042);
      limbs[0].hand.add(weapon);
    }
  }
  return { root, model, hips, hipRest: hips.position.clone(), torso, head, limbs, seal,
    lamp, lampParent, lampLight, weapon, courier, crossbow };
}

const poseScratch = {
  inverse: new THREE.Quaternion(), pitch: new THREE.Quaternion(), parent: new THREE.Quaternion(),
  target: new THREE.Vector3(), knee: new THREE.Vector3(), axis: new THREE.Vector3(),
  bend: new THREE.Vector3(), segment: new THREE.Vector3(), world: new THREE.Vector3(),
  euler: new THREE.Euler(),
};

function placeFoot(actor, leg, x, z, lift, pitch) {
  const scratch = poseScratch;
  const world = actor.root.localToWorld(scratch.world.set(x, 0, z));
  const floor = floorAt(world.x, world.z);
  const supported = floor !== null && Math.abs(floor - world.y) < 0.27;
  const slopeHeight = supported ? floor - world.y : 0;
  let slopePitch = 0;
  if (supported) {
    const toe = actor.root.localToWorld(scratch.world.set(x, 0, z + 0.11));
    const toeFloor = floorAt(toe.x, toe.z);
    if (toeFloor !== null && Math.abs(toeFloor - floor) < 0.09) slopePitch = Math.atan((floor - toeFloor) / 0.11);
  }
  const target = scratch.target.set(x, leg.ankle.y / Math.cos(slopePitch) + lift + slopeHeight, z)
    .sub(actor.hips.position).applyQuaternion(scratch.inverse.copy(actor.hips.quaternion).invert())
    .sub(leg.thigh.position);
  const { thighLength, shinLength } = leg;
  const distance = clamp(target.length(), 0.015, thighLength + shinLength - 0.0005);
  const axis = scratch.axis.copy(target).normalize();
  const along = (thighLength ** 2 + distance ** 2 - shinLength ** 2) / (2 * distance);
  const bendHeight = Math.sqrt(Math.max(0, thighLength ** 2 - along ** 2));
  const bend = scratch.bend.set(0, 0.75 * Math.abs(actor.hips.rotation.z), 1)
    .applyQuaternion(scratch.inverse.copy(actor.hips.quaternion).invert());
  bend.addScaledVector(axis, -bend.dot(axis)).normalize();
  const knee = scratch.knee.copy(axis).multiplyScalar(along).addScaledVector(bend, bendHeight);
  leg.thigh.quaternion.setFromUnitVectors(leg.thighAxis, scratch.segment.copy(knee).normalize());
  leg.shin.quaternion.setFromUnitVectors(leg.shinAxis, scratch.segment.copy(axis).multiplyScalar(distance)
    .sub(knee).normalize().applyQuaternion(scratch.inverse.copy(leg.thigh.quaternion).invert()));
  leg.foot.quaternion.copy(scratch.parent.copy(actor.hips.quaternion).multiply(leg.thigh.quaternion)
    .multiply(leg.shin.quaternion).invert()).multiply(scratch.pitch.setFromAxisAngle(xAxis, pitch + slopePitch));
}

function reachGrip(torso, limb, wrist, rotation, weight) {
  const { upperArm, forearm, hand } = limb;
  const scratch = poseScratch;
  const target = hand.getWorldPosition(scratch.world).lerp(wrist, weight);
  torso.worldToLocal(target).sub(upperArm.position);
  const handRotation = hand.getWorldQuaternion(new THREE.Quaternion()).slerp(rotation, weight);
  const upperLength = forearm.position.length();
  const lowerLength = hand.position.length();
  const distance = clamp(target.length(), 0.04, upperLength + lowerLength - 0.001);
  const axis = scratch.axis.copy(target).normalize();
  const along = (upperLength ** 2 + distance ** 2 - lowerLength ** 2) / (2 * distance);
  const bendHeight = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
  const elbowOut = scratch.bend.set(Math.sign(upperArm.position.x) * 0.58, -1, -0.3);
  elbowOut.addScaledVector(axis, -elbowOut.dot(axis)).normalize();
  const elbow = scratch.knee.copy(axis).multiplyScalar(along).addScaledVector(elbowOut, bendHeight);
  upperArm.quaternion.setFromUnitVectors(scratch.segment.copy(forearm.position).normalize(), scratch.target.copy(elbow).normalize());
  forearm.quaternion.setFromUnitVectors(scratch.target.copy(hand.position).normalize(), scratch.segment.copy(axis)
    .multiplyScalar(distance).sub(elbow).normalize().applyQuaternion(scratch.inverse.copy(upperArm.quaternion).invert()));
  hand.quaternion.copy(forearm.getWorldQuaternion(scratch.parent).invert()).multiply(handRotation);
}

function poseRaisedCrossbow(actor, shot, weight, heldRotation) {
  const { dir, tip } = shot;
  const shotRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    -Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), Math.atan2(dir.x, dir.z), 0, 'YXZ',
  ));
  const stock = new THREE.Vector3().copy(tip).sub(crossbowMuzzle.clone().applyQuaternion(shotRotation));
  const [left, right] = actor.limbs;
  const wrist = stock.clone().sub(actor.weapon.position.clone().applyQuaternion(shotRotation));
  reachGrip(actor.torso, right, wrist, shotRotation, weight);
  const support = new THREE.Vector3(0.032, 0.02, 0.223).applyQuaternion(shotRotation).add(stock);
  const supportingRotation = shotRotation.clone().multiply(new THREE.Quaternion().setFromAxisAngle(xAxis, -0.75));
  reachGrip(actor.torso, left, support, supportingRotation, weight);
  heldRotation.slerp(shotRotation, weight);
}

function poseGuard(actor, guard, tick, animationTick, hitSource, viewer, release) {
  const { root, hips, torso, head, limbs } = actor;
  root.position.set(guard.x, guard.y, guard.z);
  root.rotation.y = Math.PI - guard.yaw;
  const t = tick / 60;
  const deathAge = guard.deathTick == null ? 0 : Math.max(0, (animationTick - guard.deathTick) / 60);
  const hitAge = guard.hit ? (animationTick - guard.hit.tick) / 60 : 1;
  const recoil = ease(hitAge, 0, 0.078) * (1 - ease(hitAge, 0.084, 0.30));
  const delayedDeath = guard.deathTick != null && guard.deathTick > (guard.hit?.tick ?? guard.deathTick);
  const deathSource = !guard.alive && !delayedDeath ? hitSource : null;
  const stagger = guard.alive || delayedDeath ? ease(hitAge, 0, 0.065) * (1 - ease(hitAge, 0.16, 0.55)) : 0;
  const hitDirection = guard.hit?.dir;
  const hitSide = guard.hit?.side === 'left' ? 1 : guard.hit?.side === 'right' ? -1
    : hitDirection && hitDirection.x * Math.cos(root.rotation.y) - hitDirection.z * Math.sin(root.rotation.y) < 0 ? -1 : 1;
  const lungs = guard.lungs ?? 0;
  const woundSide = lungs === 1 ? 1 : lungs === 2 ? -1 : hitSide;
  const side = delayedDeath ? woundSide : hitSide;
  const impactForward = hitDirection ? hitDirection.x * Math.sin(root.rotation.y) + hitDirection.z * Math.cos(root.rotation.y) : 0;
  const vital = !delayedDeath && (guard.hit?.part === 'head' || guard.hit?.part === 'neck' || guard.hit?.part === 'heart');
  const buckle = vital ? ease(deathAge, 0.02, 0.35) : ease(deathAge, 0.095, 0.43);
  const fall = vital ? ease(deathAge, 0.22, 0.70) : ease(deathAge, 0.28, 0.73);
  const settle = ease(deathAge, 0.7, 0.98);
  const legRelease = ease(deathAge, 0.28, 0.64);
  const speed = delayedDeath ? guard.collapseSpeed ?? guard.speed : deathSource?.speed ?? guard.speed;
  const { phase: strideClock, footWeight, run, sway, step, reach } = guardStridePose(
    speed, deathSource?.distance ?? guard.distance, 1 - buckle,
  );
  const idle = (1 - footWeight) * (1 - buckle);
  const breath = Math.sin(t * 2.67 + root.position.x * 0.21);
  const wound = guardWoundPose(guard, animationTick, 1 - buckle);
  const newLegWounds = hitSource ? guard.legWounds & ~hitSource.legWounds : 0;
  const newArmWounds = hitSource ? guard.armWounds & ~hitSource.armWounds : 0;
  const woundOnset = ease(hitAge, 0, 0.19);
  const soreLegs = [1, 2].map(bit => guard.legWounds & bit ? (newLegWounds & bit ? woundOnset : 1) : 0);
  const limp = (soreLegs[0] - soreLegs[1]) * (1 - buckle);
  const attention = lungs ? 0 : ease(guard.awareness, 0.06, 0.43) * (1 - buckle);
  const follow = lungs ? 0 : ease(guard.awareness, 0.32, 0.85) * (1 - buckle);
  const search = !lungs && (guard.mode === 'investigate' || guard.mode === 'patrol');
  const scan = search ? Math.sin(t * (guard.mode === 'investigate' ? 3.2 : 1.25)) : 0;
  const notice = guard.alive && !lungs ? attention : 0;
  const eyesOnPlayer = !lungs && guard.seesPlayer && viewer && guard.alive;
  const difference = eyesOnPlayer ? guard.yaw - Math.atan2(viewer.x - guard.x, guard.z - viewer.z) : 0;
  const sightTurn = clamp(Math.atan2(Math.sin(difference), Math.cos(difference)), -0.88, 0.88);
  const checkingBody = guard.sense === 'body' ? notice : 0;
  const lookingAround = !eyesOnPlayer && (guard.sense === 'search' || guard.sense === 'sound');
  const searchTurn = scan * (lookingAround ? 0.76 : mix(0.13, 0.53, attention));
  const stun = guard.alive ? ease(guard.stun, 0, 0.53) : 0;
  const armProgress = guard.attackProgress ?? 0;
  const aim = guard.attackKind === 'crossbow' ? ease(armProgress, 0.02, 0.56) : 0;
  const swing = guard.attackKind === 'melee'
    ? ease(armProgress, 0, 0.64) * (1 - ease(armProgress, 0.77, 1.1)) : 0;
  const bell = guard.mode === 'ring' ? 1 - guard.bellProgress * 0.57 : 0;

  hips.position.copy(actor.hipRest);
  hips.position.x += sway * 0.025 + side * (0.024 * recoil + 0.085 * stagger + 0.25 * fall) - limp * footWeight * 0.034;
  hips.position.y -= reach * reach * 0.73 + run * 0.053 + stun * 0.09 + stagger * 0.19 + idle * (0.007 + breath * 0.005)
    + wound.drop + Math.abs(limp * sway) * 0.034;
  hips.position.y = mix(hips.position.y - buckle * 0.31, 0.371, fall);
  hips.position.z += 0.014 * footWeight + (0.044 * recoil + 0.15 * stagger) * impactForward - 0.11 * buckle + 0.17 * fall;
  hips.rotation.set(0.07 * run + 0.13 * buckle * (1 - fall), sway * 0.13 - side * 0.27 * fall,
    -side * (0.06 * recoil + 0.16 * buckle + 1.41 * fall - 0.038 * settle));
  torso.rotation.set(0.14 * run + 0.13 * stun - (0.21 * recoil + 0.32 * stagger) * impactForward
    + 0.18 * stagger + 0.31 * buckle - 0.44 * fall - idle * breath * 0.017 + wound.torsoPitch,
    -sway * 0.25 + (eyesOnPlayer ? sightTurn : scan * 0.58) * follow * 0.41
    - side * (0.13 * recoil + 0.35 * stagger + 0.12 * fall) + 0.20 * swing + wound.torsoYaw,
    side * (0.05 * recoil - 0.26 * stagger - 0.14 * buckle + 0.13 * fall)
    + wound.torsoRoll - limp * footWeight * 0.10);
  head.rotation.set(-0.06 * run + 0.17 * stun - 0.23 * recoil * impactForward + 0.25 * buckle - 0.19 * fall
    + 0.19 * checkingBody + wound.headPitch,
    -torso.rotation.y * 0.38 + (eyesOnPlayer ? sightTurn * (0.56 + notice * 0.44) : searchTurn) * (1 - fall)
    - side * 0.21 * recoil,
    side * (0.16 * recoil + 0.18 * stagger - 0.27 * fall) + wound.headRoll);

  const [left, right] = limbs;
  left.upperArm.rotation.set(-sway * mix(0.36, 0.84, run) - stun * 0.52 - buckle * 0.34 - bell * 0.95,
    -0.08 - bell * 0.31, 0.13 + stun * 0.34 + fall * 0.61);
  left.forearm.rotation.set(-0.20 - run * 0.91 - stun * 1.05 - bell * 0.76 + fall * 0.16, 0.06, -0.06);
  right.upperArm.rotation.set(-0.32 + sway * 0.16 - buckle * 0.32 + fall * 0.19,
    0.09, (actor.courier ? -0.56 : -0.39) - recoil * 0.10 + fall * (side < 0 ? -0.48 : 0.19));
  right.forearm.rotation.set(-0.56 + sway * 0.07 - run * 0.31 + fall * 0.49, 0.09, 0.16);
  left.hand.rotation.set(0.12 + fall * 0.15, 0, 0.03);
  right.hand.rotation.set(0.09 + fall * 0.33, 0.03, -0.08);

  if (actor.crossbow) {
    right.upperArm.rotation.set(-0.32 - 0.73 * aim - buckle * 0.36, 0, -0.22 + 0.08 * aim - fall * 0.28);
    right.forearm.rotation.set(-1.39 + 0.78 * aim + fall * 0.82, -0.15, 0.12);
    left.upperArm.rotation.set(-0.49 - 0.46 * aim - buckle * 0.31, -0.20, -0.55 + fall * 0.88);
    left.forearm.rotation.set(-1.32 + 0.68 * aim + fall * 0.93, 0.05, -0.12);
  } else {
    left.upperArm.rotation.x -= swing * 0.93;
    left.upperArm.rotation.z += swing * 0.39;
    left.forearm.rotation.x -= swing * 1.42;
    left.forearm.rotation.x += ease(armProgress, 0.70, 0.99) * (guard.attackKind === 'melee' ? 1.3 : 0);
  }
  left.upperArm.rotation.x -= stagger * 0.9;
  left.forearm.rotation.x -= stagger * 0.55;
  right.upperArm.rotation.z -= stagger * 0.34;
  if (actor.lamp) {
    right.upperArm.rotation.x -= notice * 0.32;
    right.forearm.rotation.x -= notice * 0.27;
  }
  limbs.forEach((limb, i) => {
    if (!(guard.armWounds & (1 << i))) return;
    const withdraw = (1 - buckle) * (1 - 0.48 * aim) * (newArmWounds & (1 << i) ? woundOnset : 1);
    limb.upperArm.rotation.x = mix(limb.upperArm.rotation.x, 0.13, withdraw);
    limb.upperArm.rotation.z = mix(limb.upperArm.rotation.z, i === 0 ? 0.10 : -0.16, withdraw);
    limb.forearm.rotation.x = mix(limb.forearm.rotation.x, -0.33, withdraw);
  });
  if (wound.distress) {
    const brace = guard.armWounds & 1 && !(guard.armWounds & 2) && !actor.lamp ? right : left;
    const sign = brace === left ? 1 : -1;
    const clutch = ease(wound.distress, 0.15, 0.62);
    brace.upperArm.rotation.x = mix(brace.upperArm.rotation.x, -0.50, clutch);
    brace.upperArm.rotation.z = mix(brace.upperArm.rotation.z, -0.55 * sign, clutch);
    brace.forearm.rotation.x = mix(brace.forearm.rotation.x, -1.96 + wound.gasp * 0.24, clutch);
    brace.forearm.rotation.z = mix(brace.forearm.rotation.z, -sign * 0.29, clutch);
  }

  const downArm = side > 0 ? left : right;
  const upArm = side > 0 ? right : left;
  const tuck = ease(deathAge, 0.31, 0.69);
  downArm.upperArm.rotation.x = mix(downArm.upperArm.rotation.x, -0.75, tuck);
  downArm.upperArm.rotation.z = mix(downArm.upperArm.rotation.z, -side * 0.45, tuck);
  downArm.forearm.rotation.x = mix(downArm.forearm.rotation.x, -0.93, tuck);
  downArm.forearm.rotation.z = mix(downArm.forearm.rotation.z, -side * 0.20, tuck);
  upArm.upperArm.rotation.x = mix(upArm.upperArm.rotation.x, 0.00, tuck);
  upArm.upperArm.rotation.z = mix(upArm.upperArm.rotation.z, side * 0.79, tuck);
  upArm.forearm.rotation.x = mix(upArm.forearm.rotation.x, -0.63, tuck);
  upArm.forearm.rotation.z = mix(upArm.forearm.rotation.z, -side * 0.67, tuck);

  const supportIndex = side < 0 ? 1 : 0;
  limbs.forEach((limb, i) => {
    const support = i === supportIndex;
    const ankleX = limb.ankle.x - side * legRelease * (support ? 0.18 : 0.38);
    const kick = actor.courier && i === 0 ? swing : 0;
    const ankleZ = limb.ankle.z + step[i].z + legRelease * (support ? 0.29 : -0.27) + kick * 0.53;
    const soreStep = 1 - soreLegs[i] * 0.68 * (1 - buckle);
    const lift = step[i].lift * soreStep * (1 - 0.45 * wound.failing) + legRelease * (1 - settle) * (support ? 0.043 : 0.115) + kick * 0.39;
    placeFoot(actor, limb, ankleX, ankleZ, lift, -step[i].lift * 1.85);
  });

  if (actor.lamp) {
    const grip = actor.lampParent.getWorldPosition(poseScratch.world);
    actor.lampParent.getWorldQuaternion(poseScratch.parent);
    const nearFloor = fall * (1 - ease(grip.y - root.position.y, 0.09, 0.23));
    const drag = Math.sin(strideClock * TAU - 1.12) * footWeight * 0.19;
    const lampPitch = drag + 0.28 * recoil + 0.5 * stagger + 0.31 * buckle * (1 - fall);
    const lampRoll = -side * nearFloor * 1.28 + 0.072 * Math.sin(strideClock * TAU * 2 - 0.72) * footWeight;
    actor.lamp.quaternion.copy(poseScratch.parent.invert()).multiply(poseScratch.pitch.setFromEuler(
      poseScratch.euler.set(lampPitch, root.rotation.y, lampRoll, 'YXZ')));
    actor.lampLight.intensity = (actor.courier ? 22 : 3.2) * (1 + 0.055 * Math.sin(t * 11) + 0.027 * Math.sin(t * 29));
  }
  if (actor.crossbow) {
    // Keep the stock resting across both hands until the guard lifts it to aim.
    const hand = limbs[1].hand;
    const holdYaw = root.rotation.y + mix(0.89, 0.06, aim) + fall * side * 0.40 + swing * 0.80;
    const holdPitch = mix(0.27, -0.015, aim) + fall * 0.75 - swing * 0.57;
    const rotation = poseScratch.pitch.setFromEuler(poseScratch.euler.set(holdPitch, holdYaw, -0.08, 'YXZ'));
    if (guard.alive && viewer && viewer.y - guard.y > 0.45 && (aim || release)) {
      const releaseWeight = release ? 1 - ease(tick - release.tick, 3, 10) : 0;
      const shot = releaseWeight ? { dir: release.dir, tip: release.pos } : guardCrossbowAim(guard, viewer);
      poseRaisedCrossbow(actor, shot, Math.max(aim, releaseWeight), rotation);
    }
    actor.weapon.quaternion.copy(hand.getWorldQuaternion(poseScratch.parent).invert()).multiply(
      rotation);
  }
}

const impactRay = new THREE.Raycaster();

function bindActorImpact(actor, guard, impact, viewer) {
  const contactPose = {
    ...guard,
    alive: true,
    mode: 'patrol',
    awareness: 0,
    attackKind: null,
    attackProgress: 0,
    stun: 0,
    lungs: 0,
    collapseTick: null,
    legWounds: 0,
    armWounds: 0,
    sense: null,
    seesPlayer: false,
    ...impact.targetPose,
    deathTick: null,
    hit: null,
  };
  poseGuard(actor, contactPose, impact.tick, impact.tick, null, viewer);
  actor.root.updateMatrixWorld(true);
  const tip = new THREE.Vector3().copy(impact.point);
  const direction = new THREE.Vector3().copy(impact.dir);
  impactRay.set(tip.clone().addScaledVector(direction, -0.09), direction);
  impactRay.far = 0.53;
  const localHit = actor.root.worldToLocal(tip.clone());
  const limb = actor.limbs[impact.side === 'right' || (impact.side == null && localHit.x < 0) ? 1 : 0];
  const region = impact.entryPart ?? impact.part;
  const jointCandidates = region === 'head' ? [actor.head]
    : region === 'arm' ? [limb.hand, limb.forearm, limb.upperArm]
      : region === 'leg' ? [limb.foot, limb.shin, limb.thigh]
        : region === 'body' ? [actor.torso, actor.hips] : [actor.torso];
  const bodyParts = [actor.hips, actor.torso, actor.head, ...actor.limbs.flatMap(l => [l.thigh, l.shin, l.foot,
    l.upperArm, l.forearm, l.hand])];
  let joint = region === 'arm' ? (localHit.y > 1.11 ? limb.upperArm : localHit.y > 0.85 ? limb.forearm : limb.hand)
    : region === 'leg' ? (localHit.y > 0.51 ? limb.thigh : localHit.y > 0.12 ? limb.shin : limb.foot)
      : region === 'body' && localHit.y < 1.0 ? actor.hips : jointCandidates[0];
  const strike = impactRay.intersectObject(actor.hips, true).find(hit => {
    let nodeJoint;
    for (let node = hit.object; node && node !== actor.model; node = node.parent) {
      if (!node.visible || node.userData.missile || node === actor.lamp || node === actor.weapon) return false;
      if (!nodeJoint && bodyParts.includes(node)) nodeJoint = node;
    }
    if (!jointCandidates.includes(nodeJoint)) return false;
    joint = nodeJoint;
    return true;
  });
  const insertion = strike ? clamp(strike.distance - 0.09 + 0.041, 0.024, 0.28) : 0.074;
  const jointRotation = joint.getWorldQuaternion(new THREE.Quaternion()).invert();
  return { joint, point: joint.worldToLocal(tip), direction: direction.applyQuaternion(jointRotation), insertion };
}

function traceImpact(impact) {
  const point = new THREE.Vector3().copy(impact.point);
  const direction = new THREE.Vector3().copy(impact.dir);
  return traceWorld(point.clone().addScaledVector(direction, -0.035),
    point.clone().addScaledVector(direction, 0.035), impact.tick);
}

function bindWheelImpact(impact, worldId) {
  if (!worldId?.startsWith('wheel-')) return null;
  const piece = wheelPose(impact.tick).find(part => part.id === worldId);
  if (!piece) return null;
  return {
    id: piece.id,
    point: new THREE.Vector3().copy(impact.point).sub(piece).applyAxisAngle(zAxis, -piece.rz),
    direction: new THREE.Vector3().copy(impact.dir).applyAxisAngle(zAxis, -piece.rz),
  };
}

const trailRings = 6;
const trailSides = 5;
const trailLength = 2.45;

function makeTrail(glintTexture) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(trailRings * trailSides * 3), 3));
  const colours = [];
  const indices = [];
  const ivory = new THREE.Color(0xffe6aa);
  for (let ring = 0; ring < trailRings; ring++) {
    const alpha = (1 - ring / (trailRings - 1)) ** 1.65;
    for (let side = 0; side < trailSides; side++) {
      colours.push(ivory.r, ivory.g, ivory.b, alpha);
      if (ring === trailRings - 1) continue;
      const a = ring * trailSides + side;
      const b = ring * trailSides + (side + 1) % trailSides;
      indices.push(a, b, a + trailSides, b, b + trailSides, a + trailSides);
    }
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true,
    opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false });
  const ribbon = new THREE.Mesh(geometry, material);
  ribbon.frustumCulled = false;
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTexture,
    depthWrite: false, transparent: true, toneMapped: false }));
  const object = new THREE.Group();
  object.add(ribbon, glint);
  object.name = 'Arrow flight streak';
  return { object, ribbon, glint, samples: [] };
}

const trailCenter = new THREE.Vector3();
const trailAxis = new THREE.Vector3();
const trailAcross = new THREE.Vector3();
const trailUp = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);

function updateTrail(trail, point, viewer, opacity) {
  const { object, ribbon, glint, samples } = trail;
  const newest = samples.at(-1);
  if (!newest || newest.distanceToSquared(point) > 0.0004) {
    samples.push(new THREE.Vector3().copy(point));
    if (samples.length > 7) samples.shift();
  }
  object.visible = opacity > 0;
  if (!object.visible) return;
  const span = Math.hypot(point.x - viewer.x, point.y - viewer.y, point.z - viewer.z);
  const glintWidth = 0.033 + Math.min(0.28, span * 0.012);
  glint.position.copy(point);
  glint.scale.set(glintWidth, glintWidth, 1);
  glint.material.opacity = Math.min(1, opacity * 1.22);
  ribbon.visible = samples.length > 1;
  if (!ribbon.visible) return;
  const vertices = ribbon.geometry.attributes.position;
  let total = 0;
  for (let i = samples.length - 1; i > 0; i--) total += samples[i].distanceTo(samples[i - 1]);
  const length = Math.min(trailLength, total);
  const radius = 0.018 + Math.min(0.065, span * 0.0025);
  let segment = samples.length - 1;
  let traversed = 0;
  let segmentLength = samples[segment].distanceTo(samples[segment - 1]);
  for (let ring = 0; ring < trailRings; ring++) {
    const fraction = ring / (trailRings - 1);
    const distance = length * fraction;
    while (segment > 1 && distance > traversed + segmentLength) {
      traversed += segmentLength;
      segment--;
      segmentLength = samples[segment].distanceTo(samples[segment - 1]);
    }
    const a = samples[segment];
    const b = samples[segment - 1];
    trailCenter.copy(a).lerp(b, clamp((distance - traversed) / segmentLength, 0, 1));
    trailAxis.copy(a).sub(b).normalize();
    trailAcross.crossVectors(trailAxis, Math.abs(trailAxis.y) < 0.92 ? worldUp : xAxis).normalize();
    trailUp.crossVectors(trailAxis, trailAcross).normalize();
    for (let side = 0; side < trailSides; side++) {
      const angle = TAU * side / trailSides;
      const width = radius * (1 - fraction);
      const across = Math.cos(angle) * width;
      const up = Math.sin(angle) * width;
      vertices.setXYZ(ring * trailSides + side,
        trailCenter.x + trailAcross.x * across + trailUp.x * up,
        trailCenter.y + trailAcross.y * across + trailUp.y * up,
        trailCenter.z + trailAcross.z * across + trailUp.z * up);
    }
  }
  ribbon.material.opacity = opacity;
  vertices.needsUpdate = true;
}

const timberKinds = new Set(['bridge', 'crate', 'landing', 'loft', 'post', 'roof', 'screen', 'stair', 'hub', 'paddle', 'rim', 'spoke']);
const timberWalls = new Set(['loft-back', 'loft-east-wall']);
const burstStyles = {
  timber: { dust: 0xcbaa76, chip: 0xeed3a0, dark: 0xa47442, life: 0.38, speed: 2.7, size: 0.057 },
  stone: { dust: 0xcbd1c4, chip: 0xffe2aa, dark: 0xb9c4c0, life: 0.51, speed: 3.2, size: 0.041 },
  cloth: { dust: 0x9b4231, chip: 0xb47c55, dark: 0x733e34, life: 0.45, speed: 2.0, size: 0.040 },
  closeCloth: { dust: 0x8c4f3d, chip: 0x9b694c, dark: 0x634436, life: 0.20, speed: 0.9, size: 0.012 },
  water: { dust: 0xd7f1e8, chip: 0xe1ffff, dark: 0xa9d2d7, life: 0.61, speed: 2.4, size: 0.044 },
};

function dustTexture() {
  const width = 32;
  const pixels = new Uint8Array(width * width * 4);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const radius = Math.hypot((x + 0.5) / width - 0.5, (y + 0.5) / width - 0.5);
      const alpha = (1 - ease(radius, 0.045, 0.48)) ** 1.3;
      const i = (y * width + x) * 4;
      pixels.fill(255, i, i + 3);
      pixels[i + 3] = 255 * alpha * (0.85 + 0.15 * Math.cos(x * 1.87 + y * 1.32));
    }
  }
  const texture = new THREE.DataTexture(pixels, width, width);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function glintTexture() {
  const width = 32;
  const pixels = new Uint8Array(width * width * 4);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const radius = Math.hypot((x + 0.5) / width - 0.5, (y + 0.5) / width - 0.5);
      const core = 1 - ease(radius, 0.21, 0.34);
      const i = (y * width + x) * 4;
      pixels[i] = mix(44, 255, core);
      pixels[i + 1] = mix(32, 245, core);
      pixels[i + 2] = mix(25, 205, core);
      pixels[i + 3] = 255 * (1 - ease(radius, 0.36, 0.50));
    }
  }
  const texture = new THREE.DataTexture(pixels, width, width);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function contactChip() {
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  const colours = [];
  const shadow = new THREE.Color(0x33231c);
  const light = new THREE.Color(0xf4d294);
  const rays = [0.39, 2.3, 4.36];
  const lengths = [0.16, 0.128, 0.091];
  for (let i = 0; i < rays.length; i++) {
    const dx = Math.cos(rays[i]);
    const dy = Math.sin(rays[i]);
    for (const outline of [true, false]) {
      const width = outline ? 0.058 : 0.029;
      const length = lengths[i] + (outline ? 0.026 : 0);
      const z = outline ? 0.056 : 0.071;
      positions.push(-dy * width, dx * width, z, dy * width, -dx * width, z, dx * length, dy * length, z);
      const colour = outline ? shadow : light;
      for (let v = 0; v < 3; v++) colours.push(colour.r, colour.g, colour.b);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}

const fragmentMatrix = new THREE.Object3D();

function makeBurst(kind, impact, viewer, effects) {
  const style = burstStyles[kind];
  const close = kind === 'closeCloth';
  const scale = close ? 1
    : 1 + ease(Math.hypot(impact.point.x - viewer.x, impact.point.y - viewer.y, impact.point.z - viewer.z), 5, 28) * 0.84;
  const object = new THREE.Group();
  object.name = `${kind} impact`;
  object.position.copy(impact.point);
  // Place the effects on the incoming face of the contact surface.
  const out = new THREE.Vector3().copy(impact.dir).normalize().negate();
  object.position.addScaledVector(out, kind === 'water' ? 0 : 0.036);
  const fragmentMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  const fragments = new THREE.InstancedMesh(effects.chip, fragmentMaterial, close ? 5 : kind === 'stone' ? 16 : 13);
  fragments.frustumCulled = false;
  const bright = new THREE.Color(style.chip);
  const dark = new THREE.Color(style.dark);
  const mixColor = new THREE.Color();
  for (let i = 0; i < fragments.count; i++) {
    fragments.setColorAt(i, mixColor.copy(bright).lerp(dark, ((i * 13) % 17) / 22));
  }
  const puffs = Array.from({ length: close ? 1 : 3 }, () => new THREE.Sprite(new THREE.SpriteMaterial({
    map: effects.dust, color: style.dust, transparent: true, depthWrite: false,
  })));
  object.add(fragments, ...puffs);
  let ripple;
  if (kind === 'water') {
    ripple = new THREE.Mesh(effects.ripple, new THREE.MeshBasicMaterial({ color: style.chip,
      transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.y = 0.047;
    object.add(ripple);
  }
  return { object, fragments, out, puffs, ripple, scale, kind, style };
}

function poseBurst(burst, age) {
  const { object, style, kind, scale, out, fragments, puffs, ripple } = burst;
  const close = kind === 'closeCloth';
  object.visible = age >= 0 && age < style.life;
  if (!object.visible) return;
  const spread = age * (1 - 0.42 * age / style.life) * style.speed * (0.75 + scale * 0.25);
  const fade = 1 - ease(age, style.life * 0.28, style.life);
  fragments.material.opacity = fade;
  for (let i = 0; i < fragments.count; i++) {
    const angle = 2.4 * i + object.position.x;
    const speed = 0.38 + ((i * 7) % 13) * 0.083;
    const width = style.size * scale * (0.48 + ((i * 9) % 11) * 0.064);
    const y = kind === 'water' ? 2.1 + (i % 5) * 0.25 : 0.95 + 0.52 * Math.cos(angle * 2);
    fragmentMatrix.position.set(spread * (0.65 * out.x + Math.cos(angle) * speed),
      age * (y + out.y * 0.8) - (kind === 'water' ? 4.7 : 3.0) * age * age,
      spread * (0.65 * out.z + Math.sin(angle) * speed));
    fragmentMatrix.rotation.set(i + age * 10, angle + age * 11, age * -12);
    fragmentMatrix.scale.set(width * (kind === 'timber' ? 2.1 : 1.5), width * 0.66, width * 0.8);
    fragmentMatrix.updateMatrix();
    fragments.setMatrixAt(i, fragmentMatrix.matrix);
  }
  fragments.instanceMatrix.needsUpdate = true;
  puffs.forEach((puff, i) => {
    const offset = close ? 0 : i - 1;
    const size = scale * ((close ? 0.075 : 0.13) + spread * 0.50 + i * 0.036);
    puff.position.set(out.x * spread * 0.22 + offset * spread * 0.23,
      out.y * spread * 0.20 + age * (0.28 + i * 0.24), out.z * spread * 0.22 + offset * spread * 0.11);
    puff.scale.set(size * 1.2, size, 1);
    puff.material.opacity = (close ? 0.34 : kind === 'water' ? 0.48 : 0.71) * fade * (1 - i * 0.17);
  });
  if (ripple) {
    ripple.scale.setScalar(0.12 + spread * 1.2);
    ripple.material.opacity = 0.68 * fade;
  }
}

function ownResources(...objects) {
  const resources = new Set();
  for (const object of objects) object.traverse(node => {
    if (node.geometry) resources.add(node.geometry);
    for (const material of [].concat(node.material ?? [])) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  return resources;
}

export async function createActorView({ scene }) {
  const { scene: source } = await new GLTFLoader().loadAsync(new URL('./assets/guard.glb', import.meta.url).href);
  let courierMantle;
  source.traverse(node => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
    if (!courierMantle && node.material?.name === 'Mantle') {
      courierMantle = node.material.clone();
      courierMantle.color.setHex(0xe0943f);
      courierMantle.emissive.setHex(0xa34b18);
      courierMantle.emissiveIntensity = 0.17;
    }
  });
  const props = makeProps();
  const arrow = makeMissile(props, 0.76, false);
  const bolt = makeMissile(props, 0.30, true);
  const group = new THREE.Group();
  group.name = 'Actors and missiles';
  scene.add(group);
  const actors = new Map();
  const missiles = new Map();
  const splashes = new Map();
  const guardReleases = new Map();
  const effects = {
    chip: new THREE.OctahedronGeometry(1), dust: dustTexture(), ripple: new THREE.RingGeometry(0.90, 1, 24),
    glint: glintTexture(), contact: contactChip(),
  };
  const resources = ownResources(source, props.lantern, props.crossbow, props.cudgel, arrow, bolt);
  for (const resource of Object.values(effects)) resources.add(resource);
  if (courierMantle) resources.add(courierMantle);
  const missileDirection = new THREE.Vector3();
  let lastTick = 0;

  function getMissile({ id, weapon }) {
    if (!missiles.has(id)) {
      const object = (weapon === 'crossbow' ? bolt : arrow).clone(true);
      object.name = id;
      object.userData.missile = true;
      group.add(object);
      missiles.set(id, { object, binding: null, impact: null, burst: null, effectKind: null, trail: null, contact: null });
    }
    return missiles.get(id);
  }

  function releaseMissile(id, missile) {
    missile.object.removeFromParent();
    if (missile.burst) disposeBurst(missile.burst);
    if (missile.contact) missile.contact.material.dispose();
    releaseTrail(missile);
    missiles.delete(id);
  }

  function releaseTrail(missile) {
    if (!missile.trail) return;
    const { object, ribbon, glint } = missile.trail;
    object.removeFromParent();
    ribbon.geometry.dispose();
    ribbon.material.dispose();
    glint.material.dispose();
    missile.trail = null;
  }

  function disposeBurst(burst) {
    burst.object.removeFromParent();
    burst.fragments.dispose();
    burst.fragments.material.dispose();
    for (const puff of burst.puffs) puff.material.dispose();
    burst.ripple?.material.dispose();
  }

  function poseImpact(impact, sourceFrame, snapshot) {
    const missile = getMissile(impact);
    const guard = sourceFrame?.guard;
    const age = Math.max(0, ((guard?.poseTick ?? snapshot.tick) - impact.tick) / 60);
    if (missile.impact?.tick !== impact.tick) {
      if (sourceFrame) {
        const { actor, hitSource, release } = sourceFrame;
        missile.binding = bindActorImpact(actor, guard, impact, snapshot.player);
        poseGuard(actor, guard, snapshot.tick, guard.poseTick ?? snapshot.tick, hitSource, snapshot.player, release);
        missile.effectKind = 'cloth';
      } else {
        const hit = impact.worldId && impact.kind ? null : traceImpact(impact);
        const worldId = impact.worldId ?? hit?.id;
        missile.binding = bindWheelImpact(impact, worldId);
        missile.effectKind = timberWalls.has(worldId) || timberKinds.has(impact.kind ?? hit?.kind) || missile.binding
          ? 'timber' : 'stone';
      }
      missile.impact = impact;
    }
    const { object, binding } = missile;
    object.visible = true;
    if (binding?.joint) {
      if (object.parent !== binding.joint) binding.joint.add(object);
      object.position.copy(binding.point).addScaledVector(binding.direction,
        binding.insertion * ease(age, 0, 0.047));
      missileDirection.copy(binding.direction);
    } else {
      if (object.parent !== group) group.add(object);
      const piece = binding && wheelPose(snapshot.tick).find(part => part.id === binding.id);
      if (piece) {
        object.position.copy(binding.point).applyAxisAngle(zAxis, piece.rz).add(piece);
        missileDirection.copy(binding.direction).applyAxisAngle(zAxis, piece.rz);
      } else {
        object.position.copy(impact.point);
        missileDirection.copy(impact.dir);
      }
      object.position.addScaledVector(missileDirection, 0.028 * ease(age, 0, 0.05));
    }
    object.quaternion.setFromUnitVectors(forward, missileDirection.negate().normalize());
    if (!sourceFrame && impact.ownerId === 'player' && age < 0.88) {
      if (!missile.contact) {
        const material = new THREE.MeshBasicMaterial({ color: missile.effectKind === 'timber' ? 0xffffff : 0xe7eef4,
          vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
        missile.contact = new THREE.Mesh(effects.contact, material);
        missile.contact.name = 'Chipped impact surface';
        object.add(missile.contact);
      }
      missile.contact.visible = true;
      missile.contact.material.opacity = 0.98 * (1 - ease(age, 0.56, 0.88));
    } else if (missile.contact) missile.contact.visible = false;
    if (missile.trail) {
      if (age < 0.083) updateTrail(missile.trail, impact.point, snapshot.player, 0.78 * (1 - age / 0.083));
      else releaseTrail(missile);
    }
    const effectKind = missile.effectKind === 'cloth' && guard?.deathTick === impact.tick && guard.poseTick != null
      ? 'closeCloth' : missile.effectKind;
    if (missile.burst && missile.burst.kind !== effectKind) {
      disposeBurst(missile.burst);
      missile.burst = null;
    }
    if (age < burstStyles[effectKind].life) {
      if (!missile.burst) {
        missile.burst = makeBurst(effectKind, impact, snapshot.player, effects);
        group.add(missile.burst.object);
      }
      poseBurst(missile.burst, age);
    } else if (missile.burst) {
      disposeBurst(missile.burst);
      missile.burst = null;
    }
  }

  function update(snapshot) {
    if (snapshot.tick < lastTick) for (const missile of missiles.values()) releaseTrail(missile);
    lastTick = snapshot.tick;
    const lastHits = new Map(snapshot.impacts.filter(impact => impact.targetPose)
      .map(impact => [impact.targetId, impact]));
    const frames = new Map();
    for (const guard of snapshot.guards) {
      if (!actors.has(guard.id)) {
        const actor = makeGuard(source, props, courierMantle, guard);
        actors.set(guard.id, actor);
        group.add(actor.root);
      }
      const actor = actors.get(guard.id);
      actor.root.visible = true;
      actor.seal.visible = actor.courier && !snapshot.player.seal;
      const hit = lastHits.get(guard.id);
      const hitSource = hit?.tick === guard.hit?.tick ? hit?.targetPose : undefined;
      const recentShot = guardReleases.get(guard.id);
      const release = recentShot && snapshot.tick >= recentShot.tick - 1 && snapshot.tick < recentShot.tick + 10 ? recentShot : null;
      poseGuard(actor, guard, snapshot.tick, guard.poseTick ?? snapshot.tick, hitSource, snapshot.player, release);
      frames.set(guard.id, { guard, actor, hitSource, release });
    }
    for (const [id, actor] of actors) if (!frames.has(id)) actor.root.visible = false;

    const visible = new Set();
    const recovered = new Set();
    for (const impact of snapshot.impacts) {
      if (impact.recovered) {
        recovered.add(impact.id);
        continue;
      }
      const sourceFrame = frames.get(impact.targetId);
      if (impact.tick > snapshot.tick || !sourceFrame && !impact.recoverable && snapshot.tick - impact.tick > 240) continue;
      poseImpact(impact, sourceFrame, snapshot);
      visible.add(impact.id);
    }
    for (const projectile of snapshot.projectiles) {
      if (visible.has(projectile.id) || recovered.has(projectile.id)) continue;
      const missile = getMissile(projectile);
      missile.object.visible = true;
      if (missile.object.parent !== group) group.add(missile.object);
      missile.object.position.copy(projectile.pos);
      missile.object.quaternion.setFromUnitVectors(forward, missileDirection.copy(projectile.vel).normalize().negate());
      if (missile.burst) missile.burst.object.visible = false;
      if (missile.contact) missile.contact.visible = false;
      // The replay's tracked missile is synthesized from the recording and carries no ownerId.
      if (projectile.ownerId === 'player' && !splashes.has(projectile.id)) {
        if (!missile.trail) {
          missile.trail = makeTrail(effects.glint);
          group.add(missile.trail.object);
        }
        updateTrail(missile.trail, projectile.pos, snapshot.player, 0.78);
      }
      visible.add(projectile.id);
    }
    for (const [id, splash] of splashes) {
      const age = (snapshot.tick - splash.impact.tick) / 60;
      const missile = missiles.get(id);
      if (age >= 0 && age < 0.083 && missile?.trail) {
        updateTrail(missile.trail, splash.impact.point, snapshot.player, 0.78 * (1 - age / 0.083));
        visible.add(id);
        if (!snapshot.projectiles.some(projectile => projectile.id === id)) missile.object.visible = false;
      } else if (age >= 0 && missile?.trail) releaseTrail(missile);
      if (age >= burstStyles.water.life) {
        if (splash.burst) disposeBurst(splash.burst);
        splashes.delete(id);
        continue;
      }
      if (!splash.burst && age >= 0) {
        splash.burst = makeBurst('water', splash.impact, snapshot.player, effects);
        group.add(splash.burst.object);
      }
      if (splash.burst) poseBurst(splash.burst, age);
    }
    for (const [id, missile] of missiles) if (!visible.has(id)) releaseMissile(id, missile);
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event.type === 'splash' && !splashes.has(event.id)) splashes.set(event.id, { impact: event, burst: null });
      if (event.type === 'shot' && event.weapon === 'crossbow' && event.ownerId !== 'player') {
        guardReleases.set(event.ownerId, event);
      }
    }
  }

  function reset() {
    for (const [id, missile] of missiles) releaseMissile(id, missile);
    for (const splash of splashes.values()) if (splash.burst) disposeBurst(splash.burst);
    splashes.clear();
    guardReleases.clear();
    lastTick = 0;
  }

  return { update, handleEvents, reset, dispose() {
    reset();
    group.removeFromParent();
    for (const resource of resources) resource.dispose();
  } };
}
