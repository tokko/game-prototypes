import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const ARM_NAMES = {
  left: [['upperarm_l', 'UpperArm.l'], ['lowerarm_l', 'LowerArm.l'], ['hand_l', 'Hand.l']],
  right: [['upperarm_r', 'UpperArm.r'], ['lowerarm_r', 'LowerArm.r'], ['hand_r', 'Hand.r']],
};
const LEG_NAMES = {
  left: [['thigh_l', 'UpperLeg.l'], ['calf_l', 'LowerLeg.l'], ['foot_l', 'Foot.l']],
  right: [['thigh_r', 'UpperLeg.r'], ['calf_r', 'LowerLeg.r'], ['foot_r', 'Foot.r']],
};
const HERO_GUARDS = {
  left: { hand: [.34, 1.22, .39], blade: [.76, .59, .31], stance: 1 },
  high: { hand: [-.10, 1.64, .35], blade: [.12, .85, .45], stance: 0 },
  right: { hand: [-.46, 1.22, .34], blade: [-.76, .59, .31], stance: -1 },
};

function boneFor(model, names) {
  return names.map(name => model.bones?.[name]).find(Boolean);
}

function aimBone(bone, child, destination) {
  bone.updateWorldMatrix(true, true);
  const origin = bone.getWorldPosition(new THREE.Vector3());
  const present = child.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
  const desired = destination.clone().sub(origin).normalize();
  const rotation = new THREE.Quaternion().setFromUnitVectors(present, desired);
  const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(rotation);
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  bone.quaternion.copy(parent.multiply(world));
  bone.updateWorldMatrix(false, true);
}

function solveLimb(model, names, targetLocal, poleLocal, preserveEnd = false) {
  const [upper, lower, end] = names.map(list => boneFor(model, list));
  if (!upper || !lower || !end) return;
  model.root.updateWorldMatrix(true, true);
  const shoulder = upper.getWorldPosition(new THREE.Vector3());
  const elbow = lower.getWorldPosition(new THREE.Vector3());
  const hand = end.getWorldPosition(new THREE.Vector3());
  const endRotation = preserveEnd ? end.getWorldQuaternion(new THREE.Quaternion()) : null;
  const target = model.root.localToWorld(new THREE.Vector3(...targetLocal));
  const pole = model.root.localToWorld(new THREE.Vector3(...poleLocal));
  const a = shoulder.distanceTo(elbow);
  const b = elbow.distanceTo(hand);
  const direction = target.clone().sub(shoulder);
  const distance = Math.max(.02, Math.min(direction.length(), a + b - .006));
  direction.normalize();
  const along = THREE.MathUtils.clamp((a * a + distance * distance - b * b) / (2 * distance), -.99 * a, .99 * a);
  const outward = pole.sub(shoulder).addScaledVector(direction, -pole.dot(direction));
  if (outward.lengthSq() < .0001) outward.set(1, 0, 0);
  outward.normalize();
  const bend = shoulder.clone().addScaledVector(direction, along)
    .addScaledVector(outward, Math.sqrt(Math.max(.0001, a * a - along * along)));
  aimBone(upper, lower, bend);
  aimBone(lower, end, shoulder.clone().addScaledVector(direction, distance));
  if (endRotation) end.quaternion.copy(end.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(endRotation));
}

export function poseKneelingLegs(model, actor, feet, progress, drop) {
  for (const [side, end, pole] of [
    ['left', [.28, .14, .38], [.34, .35, .72]],
    ['right', [-.27, .14, -.42], [-.30, .02, -.08]],
  ]) {
    if (actor.limbs[`${side}Leg`].severed || !feet[side]) continue;
    const foot = interpolate(feet[side], end, progress);
    const bend = [...pole];
    foot[1] += drop;
    bend[1] += drop;
    solveLimb(model, LEG_NAMES[side], foot, bend, true);
  }
}

function alignGrip(model, hand, weapon, axis, direction) {
  if (!hand || !weapon) return;
  model.root.updateWorldMatrix(true, true);
  const current = axis.clone().applyQuaternion(weapon.getWorldQuaternion(new THREE.Quaternion()));
  const desired = direction.clone().applyQuaternion(model.root.getWorldQuaternion(new THREE.Quaternion())).normalize();
  const correction = new THREE.Quaternion().setFromUnitVectors(current, desired);
  const world = hand.getWorldQuaternion(new THREE.Quaternion()).premultiply(correction);
  hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  hand.updateWorldMatrix(false, true);
}

function interpolate(a, b, amount) {
  return a.map((value, index) => THREE.MathUtils.lerp(value, b[index], amount));
}

function strikePose(action, guard) {
  const side = action.line === 'left' ? 1 : -1;
  const high = action.line === 'high';
  const windup = high ? [-.12, 1.73, .13] : [side * .52, 1.34, .04];
  const contact = [-.10, action.kind === 'execution' ? .91 : action.zone?.includes('Leg') ? .75 : 1.30, .72];
  const finish = high ? [-.25, .85, .57] : [-side * .47, 1.03, .41];
  const elapsed = action.elapsed || 0;
  const commit = action.commitAt ?? action.duration * .22;
  const hit = action.hitAt ?? action.duration * .34;
  const recover = action.recoveryAt ?? action.duration * .57;
  const start = action.strikeStart ?? 0;
  const fraction = elapsed < commit ? (elapsed - start) / Math.max(.01, commit - start)
    : elapsed < hit ? (elapsed - commit) / Math.max(.01, hit - commit)
      : (elapsed - hit) / Math.max(.01, recover - hit);
  const t = THREE.MathUtils.smoothstep(fraction, 0, 1);
  if (action.kind === 'thrust' || action.kind === 'riposte') {
    const chamber = [-.22, 1.12, .21];
    const extend = THREE.MathUtils.smoothstep(elapsed, commit, hit);
    const settle = 1 - THREE.MathUtils.smoothstep(elapsed, recover, action.duration);
    const drive = extend * settle;
    return {
      hand: interpolate(chamber, contact, drive),
      blade: [0, action.zone === 'throat' ? .12 : -.07, 1],
      drive,
      lift: Math.sin(Math.PI * extend) * .075,
    };
  }
  const hand = elapsed < commit ? interpolate(guard?.hand ?? [-.20, 1.27, .38], windup, t)
    : elapsed < hit ? interpolate(windup, contact, t) : interpolate(contact, finish, t);
  const chamberedBlade = high ? [0, .96, -.20] : [side * .8, .45, .2];
  const blade = elapsed < commit ? interpolate(guard?.blade ?? chamberedBlade, chamberedBlade, t)
    : elapsed < hit ? interpolate(chamberedBlade, [0, -.10, 1], t)
      : interpolate([0, -.10, 1], high ? [0, -.70, .65] : [-side * .8, -.2, .4], t);
  return { hand, blade };
}

/** Pose corrections consume combat state while leaving its timing and collision authority untouched. */
export function createCombatPose(model) {
  const previous = new Map();
  const groundBoots = actor => {
    if (!model.bootVertices || actor.status !== 'active') return;
    model.root.updateWorldMatrix(true, true);
    let lowest = Infinity;
    for (const [side, vertices] of Object.entries(model.bootVertices)) {
      if (actor.limbs[`${side}Leg`].severed) continue;
      const matrix = model.bones[`Foot.${side[0]}`].matrixWorld.elements;
      for (const vertex of vertices) {
        lowest = Math.min(lowest, matrix[1] * vertex.x + matrix[5] * vertex.y + matrix[9] * vertex.z + matrix[13]);
      }
    }
    if (Number.isFinite(lowest)) {
      model.root.position.y += (actor.position.y || 0) + .004 - lowest;
      model.root.updateWorldMatrix(true, true);
    }
  };
  let previousBodyPosition = null;
  let previousPelvisPosition = null;
  let contactUntil = 0;
  let deflectedUntil = 0;
  let contactLine = 'high';
  let lastParry = null;
  let contactTarget = null;
  let contactStart = 0;
  let previousTargets = null;
  let poseKind = null;
  let transition = null;
  let transitionTime = 0;
  return {
    restore() {
      for (const [bone, rotation] of previous) bone.quaternion.copy(rotation);
      previous.clear();
      if (previousBodyPosition) model.bones.Body.position.copy(previousBodyPosition);
      previousBodyPosition = null;
      if (previousPelvisPosition) model.bones.pelvis.position.copy(previousPelvisPosition);
      previousPelvisPosition = null;
    },
    update(actor, world, dt) {
      if (!model.bones || !Object.keys(model.bones).length) return;
      for (const bone of Object.values(model.bones)) {
        if (bone?.isBone) previous.set(bone, bone.quaternion.clone());
      }
      for (const event of world.events) {
        if (event.type === 'parry' && event.id !== lastParry) {
          lastParry = event.id;
          contactStart = world.time;
          const other = world.fighters[actor.id === 'hero' ? 'enemy' : 'hero'];
          const defender = world.fighters[event.fighterId];
          contactTarget = new THREE.Vector3((actor.position.x + other.position.x) / 2,
            defender.guardLine === 'high' ? 1.98 : 1.4, (actor.position.z + other.position.z) / 2);
          model.parts.bladeContact ??= new THREE.Object3D();
          if (!model.parts.bladeContact.parent) model.root.add(model.parts.bladeContact);
          model.parts.bladeContact.position.copy(model.root.worldToLocal(contactTarget.clone()));
          if (event.fighterId === actor.id) {
            contactUntil = world.time + .20;
            contactLine = actor.guardLine;
          } else if (event.sourceId === actor.id) deflectedUntil = world.time + .40;
        }
      }
      const action = actor.action;
      const moving = Math.hypot(actor.velocity.x, actor.velocity.z) > .12;
      const opponent = world.fighters[actor.id === 'hero' ? 'enemy' : 'hero'];
      const spacing = Math.hypot(actor.position.x - opponent.position.x, actor.position.z - opponent.position.z);
      const closeStance = actor.status === 'active' && !moving && !['pistol', 'reload', 'execution'].includes(action.kind)
        ? 1 - THREE.MathUtils.smoothstep(spacing, 1.25, 3.15) : 0;
      const plantedSoldier = actor.id === 'enemy' && !moving && actor.status === 'active'
        && (!model.packSlash || world.time < contactUntil || world.time < deflectedUntil);
      if (plantedSoldier && model.bones.Body) {
        previousBodyPosition = model.bones.Body.position.clone();
        // Settle the imported airborne recovery into a bent-knee, weight-bearing guard.
        model.bones.Body.position.copy(model.rest.Body.position);
        model.bones.Body.position.y -= .08 + closeStance * .16;
      }
      if (closeStance && actor.id === 'hero' && model.bones.pelvis) {
        const pelvis = model.bones.pelvis;
        previousPelvisPosition = pelvis.position.clone();
        const lowered = pelvis.getWorldPosition(new THREE.Vector3());
        lowered.y -= closeStance * .16;
        pelvis.position.copy(pelvis.parent.worldToLocal(lowered));
      }
      if (model.packSlash && action.kind === 'slash' && actor.status === 'active'
        && world.time >= contactUntil && world.time >= deflectedUntil) {
        groundBoots(actor);
        const localRotation = model.root.getWorldQuaternion(new THREE.Quaternion()).invert();
        const handPosition = side => model.root.worldToLocal(
          boneFor(model, ARM_NAMES[side][2]).getWorldPosition(new THREE.Vector3()));
        const sword = model.parts.sword;
        const bladeDirection = UP.clone().applyQuaternion(sword.getWorldQuaternion(new THREE.Quaternion()))
          .applyQuaternion(localRotation);
        if (previousTargets && dt > 0) {
          // A short gameplay strike can compress several source frames into one rendered frame.
          const wrist = new THREE.Vector3(...previousTargets.right);
          const travel = handPosition('right').sub(wrist);
          if (travel.length() > 7.5 * dt) {
            const elbow = model.root.worldToLocal(boneFor(model, ARM_NAMES.right[1]).getWorldPosition(new THREE.Vector3()));
            wrist.add(travel.setLength(7.5 * dt));
            solveLimb(model, ARM_NAMES.right, wrist.toArray(), elbow.toArray(), true);
          }
          const priorBlade = new THREE.Vector3(...previousTargets.blade).normalize();
          const turn = new THREE.Quaternion().setFromUnitVectors(priorBlade, bladeDirection);
          const fraction = Math.min(1, 24 * dt / Math.max(.001, priorBlade.angleTo(bladeDirection)));
          const direction = priorBlade.applyQuaternion(new THREE.Quaternion().slerp(turn, fraction));
          alignGrip(model, boneFor(model, ARM_NAMES.right[2]), sword, UP, direction);
          bladeDirection.copy(direction);
        }
        previousTargets = {
          right: handPosition('right').toArray(),
          left: handPosition('left').toArray(),
          blade: bladeDirection.toArray(),
        };
        poseKind = 'pack-slash';
        return;
      }
      let right = [-.23, 1.19, .43];
      let left = actor.id === 'hero' ? [-.13, 1.16, .38] : [.32, 1.22, .43];
      let blade = [0, .55, .84];
      let openHand = false;
      let thrustDrive = 0;
      let thrustLift = 0;
      let stance = 0;
      let guardPose = null;
      if (action.kind !== 'execution' && (actor.heldSpell || actor.wardActive || ['cast', 'cantrip', 'counter'].includes(action.kind))) {
        left = [.08, actor.wardActive ? 1.25 : 1.22, .73];
        if (!actor.heldSpell && !actor.wardActive) {
          const loaded = action.phase === 'windup';
          const follow = THREE.MathUtils.smoothstep(action.elapsed, 0, action.duration);
          left = loaded ? interpolate([.20, 1.08, .35], [.10, 1.35, .39], follow)
            : interpolate([.12, 1.26, .78], [.24, 1.12, .48], follow);
        }
        right = [-.45, .86, .24];
        blade = [-.25, -.40, .88];
        openHand = true;
      } else if (action.kind === 'pistol' || action.kind === 'reload') {
        const recoil = action.kind === 'pistol' && action.phase !== 'windup' ? Math.max(0, 1 - action.elapsed / .24) : 0;
        const presented = [.35, 1.28 + recoil * .09, .65 - recoil * .12];
        left = action.kind === 'reload' ? [.18, 1.04 + Math.sin(action.elapsed / action.duration * Math.PI) * .23, .35] : action.phase === 'windup'
          ? interpolate([.27, .84, .12], presented, THREE.MathUtils.smoothstep(action.elapsed, 0, action.duration))
          : presented;
        right = [-.36, .88, .11];
        blade = [-.45, -.65, .60];
      } else if (['slash', 'thrust', 'riposte', 'execution'].includes(action.kind) && action.phase !== 'idle') {
        const attackGuard = actor.id === 'hero' ? HERO_GUARDS[action.line] : null;
        const approaching = action.kind === 'execution' && action.elapsed < action.strikeStart;
        const pose = approaching ? { hand: [-.35, .92, .28], blade: [-.12, -.31, .85] } : strikePose(action, attackGuard);
        right = pose.hand;
        blade = pose.blade;
        if (attackGuard && action.kind === 'slash') {
          stance = attackGuard.stance * (1 - THREE.MathUtils.smoothstep(action.elapsed, action.commitAt, action.recoveryAt));
        }
        if (actor.id === 'hero') left = [right[0] + .10, right[1] - .08, right[2] - .05];
        if (actor.id === 'enemy' && action.kind === 'thrust') {
          thrustDrive = pose.drive;
          thrustLift = pose.lift;
          left = [.30, 1.18 - .12 * thrustDrive, .40 - .20 * thrustDrive];
        }
      }
      if ((actor.guardActive && actor.action.phase === 'idle') || world.time < contactUntil) {
        const line = world.time < contactUntil ? contactLine : actor.guardLine;
        if (!actor.heldSpell && !actor.wardActive) {
          if (actor.id === 'hero') {
            guardPose = line;
            const guard = HERO_GUARDS[line];
            right = guard.hand;
            if (line === 'high') right = [right[0] - .10 * closeStance, right[1] - .10 * closeStance, right[2] + .22 * closeStance];
            blade = guard.blade;
            stance = guard.stance;
            left = [right[0] + .09, right[1] - .11, right[2] - .06];
          } else {
            right = line === 'high' ? [-.16, 1.47, .38] : line === 'left' ? [.28, 1.20, .45] : [-.43, 1.20, .35];
            blade = line === 'high' ? [.18, .44, .88] : line === 'left' ? [-.18, .74, .65] : [.25, .74, .63];
          }
        }
      }
      if (actor.id === 'hero' && actor.blockHeld && actor.guardActive && !actor.heldSpell && !actor.wardActive && world.time >= contactUntil) {
        guardPose = 'brace';
        stance = 0;
        right = [-.22, 1.34, .40];
        left = [-.13, 1.31, .34];
        blade = [.86, .48, .18];
      }
      if (world.time < deflectedUntil && world.time - contactStart > .12) {
        right = [-.55, 1.47, .06];
        blade = [-.65, .60, -.12];
        left = actor.id === 'hero' ? [-.43, 1.37, .02] : [.25, 1.05, .24];
      }
      if (contactTarget && world.time - contactStart < .12) {
        const other = world.fighters[actor.id === 'hero' ? 'enemy' : 'hero'];
        const gap = Math.hypot(actor.position.x - other.position.x, actor.position.z - other.position.z);
        const raised = contactTarget.y > 1.8;
        right = [-.22, raised ? (actor.id === 'hero' ? 1.61 : 1.48) : 1.19, Math.min(.42, gap * .2)];
        const local = model.root.worldToLocal(contactTarget.clone());
        blade = [local.x - right[0], local.y - right[1], local.z - right[2]];
        if (actor.id === 'hero') left = [right[0] + .10, right[1] - .08, right[2] - .05];
      }
      if (actor.status === 'surrendered') {
        left = [.35, 1.42, .35];
        right = [-.35, 1.30, .26];
        openHand = true;
      }
      if (actor.id === 'hero' && world.phase === 'ended' && world.resolution?.kind === 'execute') {
        guardPose = 'execution-settled';
        stance = 0;
        right = [-.36, .91, .23];
        left = [.25, 1.02, .21];
        blade = [-.24, -.62, .72];
      }
      if (actor.status === 'dead' || actor.status === 'incapacitated') return;
      const weakness = THREE.MathUtils.clamp((.7 - actor.blood) / .7, 0, 1);
      const flinch = actor.reaction?.until > world.time ? .12 : 0;
      const torso = boneFor(model, ['spine_02', 'Body']);
      if (torso) torso.rotateX(weakness * .20 + flinch + thrustDrive * .22);
      if (thrustDrive && torso) {
        const parentUp = UP.clone().applyQuaternion(torso.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
        torso.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(parentUp, -thrustDrive * .34));
      }
      if (actor.limbs.rightArm.function < .35) { right = [-.34, .83, .18]; blade = [0, -.9, .3]; }
      if (actor.limbs.leftArm.function < .35) { left = [.30, .85, .16]; openHand = false; }
      const kind = actor.status !== 'active' ? actor.status : world.time < deflectedUntil ? 'deflected'
        : actor.heldSpell ? 'held' : actor.wardActive ? 'ward' : guardPose ?? (action.kind === 'execution' && action.elapsed < action.strikeStart ? 'execution-approach' : action.kind);
      if (kind !== poseKind) { transition = previousTargets; transitionTime = 0; poseKind = kind; }
      transitionTime += dt;
      const blendTime = actor.status === 'surrendered' ? .55 : .10;
      if (transition && transitionTime < blendTime && world.time - contactStart >= .12) {
        const blend = THREE.MathUtils.smoothstep(transitionTime / blendTime, 0, 1);
        right = interpolate(transition.right, right, blend);
        left = interpolate(transition.left, left, blend);
        blade = interpolate(transition.blade, blade, blend);
        stance = THREE.MathUtils.lerp(transition.stance ?? 0, stance, blend);
      }
      previousTargets = {right:[...right], left:[...left], blade:[...blade], stance};
      if (stance && torso) {
        const parentUp = UP.clone().applyQuaternion(torso.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
        torso.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(parentUp, stance * .34));
      }
      if (plantedSoldier) {
        for (const [side, target, pole] of [
          ['left', [.30 + closeStance * .12, .14 + thrustLift, .22 + closeStance * .18 + .16 * thrustDrive], [.34 + closeStance * .14, .48 - closeStance * .08, .72 + closeStance * .10]],
          ['right', [-.30 - closeStance * .12, .14, -.23 - closeStance * .16 - .08 * thrustDrive], [-.34 - closeStance * .14, .48 - closeStance * .08, .40]],
        ]) {
          if (actor.limbs[`${side}Leg`].severed) continue;
          solveLimb(model, LEG_NAMES[side], target, pole);
          const foot = boneFor(model, LEG_NAMES[side][2]);
          const plantedRotation = model.groundedFeet?.[side];
          if (foot && plantedRotation) {
            const worldRotation = model.root.getWorldQuaternion(new THREE.Quaternion()).multiply(plantedRotation);
            foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(worldRotation));
          }
        }
      }
      groundBoots(actor);
      // Ground the final legs before solving hands against the world-space parry contact.
      if (contactTarget && world.time - contactStart < .12) {
        const local = model.root.worldToLocal(contactTarget.clone());
        model.parts.bladeContact.position.copy(local);
        blade = [local.x - right[0], local.y - right[1], local.z - right[2]];
      }
      if (!actor.limbs.rightArm.severed) solveLimb(model, ARM_NAMES.right, right, [-.72, 1.0, -.10]);
      if (!actor.limbs.leftArm.severed) solveLimb(model, ARM_NAMES.left, left, [.74, 1.04, .12]);
      const rightHand = boneFor(model, ARM_NAMES.right[2]);
      const leftHand = boneFor(model, ARM_NAMES.left[2]);
      alignGrip(model, rightHand, model.parts?.sword ?? model.sword, UP, new THREE.Vector3(...blade));
      if (contactTarget && world.time - contactStart < .12 && !actor.limbs.rightArm.severed) {
        const sword = model.parts?.sword ?? model.sword;
        if (rightHand && sword) {
          // IK may clamp the wrist's reach. Aim the visible blade from its actual
          // origin, then account for the grip offset as the hand turns.
          for (let pass = 0; pass < 2; pass++) {
            const direction = contactTarget.clone().sub(sword.getWorldPosition(new THREE.Vector3()))
              .applyQuaternion(model.root.getWorldQuaternion(new THREE.Quaternion()).invert());
            alignGrip(model, rightHand, sword, UP, direction);
          }
        }
      }
      if (model.parts?.pistol?.visible) {
        const aim = action.aim;
        const muzzle = model.parts.muzzle?.getWorldPosition(new THREE.Vector3());
        const direction = aim && muzzle
          ? new THREE.Vector3(aim.x, aim.y, aim.z).sub(muzzle)
            .applyQuaternion(model.root.getWorldQuaternion(new THREE.Quaternion()).invert())
          : FORWARD;
        alignGrip(model, leftHand, model.parts.pistol, new THREE.Vector3(1, 0, 0), direction);
      }
      if (openHand && leftHand) {
        const desired = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
          new THREE.Vector3(0, .98, -.20).normalize(), new THREE.Vector3(0, .20, .98).normalize(), new THREE.Vector3(1, 0, 0)));
        desired.premultiply(model.root.getWorldQuaternion(new THREE.Quaternion()));
        leftHand.quaternion.copy(leftHand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(desired));
      }
      if (!moving && actor.status === 'active' && !model.clips.slashes) {
        const leftLead = .10 + stance * .20 + closeStance * .26;
        const rightLead = -.10 - stance * .20 - closeStance * .22;
        if (!actor.limbs.leftLeg.severed) solveLimb(model, LEG_NAMES.left, [.26 + closeStance * .13, .10, leftLead], [.26 + closeStance * .16, .44 - closeStance * .06, .65 + closeStance * .11], true);
        if (!actor.limbs.rightLeg.severed) solveLimb(model, LEG_NAMES.right, [-.29 - closeStance * .13, .10, rightLead], [-.28 - closeStance * .15, .44 - closeStance * .06, .48 + closeStance * .02], true);
      }
      for (const [name, bone] of Object.entries(model.bones)) {
        if (/^(index|middle|ring|pinky)_0[123]_r$/i.test(name)) bone.rotateX(.95);
        if (/^(index|middle|ring|pinky)_0[123]_l$/i.test(name)) bone.rotateX(openHand ? .18 : .75);
        if (actor.status === 'surrendered' && /^Finger\d+_\d+[lr]$/.test(name)) bone.rotateX(-.35 * model.terminalTime);
      }
      if (model.poseBones) {
        for (const [name, bone] of Object.entries(model.bones)) {
          for (const twin of model.poseBones(name)) if (twin !== bone) twin.quaternion.copy(bone.quaternion);
        }
      }
      for (const [suffix, side] of [['l', 1], ['r', -1]]) {
        const root = model.bones[`robe_${suffix}_0`];
        const middle = model.bones[`robe_${suffix}_1`];
        const tip = model.bones[`robe_${suffix}_2`];
        if (!root || !middle || !tip) continue;
        // Layer restrained pose-following motion onto the authored cloth loop.
        // The normal pose restore removes these offsets before the next mixer step.
        const sway = Math.sin(world.time * 1.7 + side * .65);
        const trail = Math.min(.09, Math.hypot(actor.velocity.x, actor.velocity.z) * .025);
        root.rotateX(.065 + stance * .045 + trail + sway * .012);
        root.rotateZ(-side * (.045 + stance * .018));
        middle.rotateX(-.07 + sway * .018);
        tip.rotateX(.055 + Math.sin(world.time * 1.7 + side * .65 - .7) * .025);
      }
      model.root.updateWorldMatrix(true, true);
    },
    reset() {
      for (const [bone, rotation] of previous) bone.quaternion.copy(rotation);
      previous.clear();
      if (previousBodyPosition) model.bones.Body.position.copy(previousBodyPosition);
      previousBodyPosition = null;
      if (previousPelvisPosition) model.bones.pelvis.position.copy(previousPelvisPosition);
      previousPelvisPosition = null;
      contactUntil = 0;
      deflectedUntil = 0;
      lastParry = null;
      contactTarget = null;
      previousTargets = null;
      transition = null;
      poseKind = null;
    },
  };
}
