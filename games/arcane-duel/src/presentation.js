import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createHeroModel } from './hero-model.js';
import { createSoldierModel } from './soldier-model.js';
import { createObservatory } from './observatory.js';
import { createCombatPose, poseKneelingLegs } from './combat-poses.js';
import { createCombatEffects } from './combat-effects.js';
import { ZONES, hasOpportunity, zonePoint } from './contracts.js';
import { inSlashRange } from './melee.js';

function fighterPosition(actor) {
  return new THREE.Vector3(actor.position.x, actor.position.y || 0, actor.position.z);
}

function setAnimation(model, actor, dt) {
  if (!model.mixer) return;
  const action = actor.action;
  const speed = Math.hypot(actor.velocity.x, actor.velocity.z);
  const moving = speed > .12;
  const key = action.kind === 'execution' ? (action.elapsed >= action.strikeStart ? 'attack' : moving ? 'walk' : 'idle')
    : actor.heldSpell || actor.wardActive ? 'spellIdle'
    : ['cast', 'cantrip', 'counter'].includes(action.kind) ? (action.phase === 'windup' ? 'spell' : 'release')
      : action.kind === 'pistol' ? 'pistol' : action.kind === 'reload' ? 'reload'
        : ['slash', 'thrust', 'riposte'].includes(action.kind) ? 'attack'
          : actor.blockHeld ? 'block' : moving ? 'walk' : 'idle';
  const packSlash = key === 'attack' && action.kind === 'slash' ? model.clips.slashes?.[action.line] : null;
  model.packSlash = Boolean(packSlash);
  const clip = packSlash?.clip || model.clips[key] || (moving && model.clips.walk) || model.clips.idle;
  if (!clip) return;
  model.clipActions ??= new Map();
  let next = model.clipActions.get(clip.name);
  if (!next) {
    next = model.mixer.clipAction(clip);
    model.clipActions.set(clip.name, next);
  }
  const newAction = model.lastAction !== action && action.kind !== 'idle';
  if (model.currentClip !== next || newAction) {
    model.currentClip?.fadeOut(.10);
    next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(.10).play();
    model.currentClip = next;
  }
  model.lastAction = action;
  next.setEffectiveTimeScale?.(clip === model.clips.walk ? THREE.MathUtils.clamp(speed / 1.55, .45, 1.35) : 1);
  model.mixer.update(dt);
  if (key === 'attack' && (packSlash || model.clips.attack)) {
    const stages = [action.strikeStart ?? 0, action.commitAt, action.hitAt, action.recoveryAt, action.duration];
    const samples = packSlash?.samples ?? [0, .25, .48, .67, 1];
    let section = 0;
    while (section < 3 && action.elapsed > stages[section + 1]) section++;
    const progress = THREE.MathUtils.clamp((action.elapsed - stages[section]) / Math.max(.001, stages[section + 1] - stages[section]), 0, 1);
    next.time = THREE.MathUtils.lerp(samples[section], samples[section + 1], progress) * clip.duration;
    next.setEffectiveTimeScale?.(0);
    model.mixer.update(0);
  }
}

function updateSeverance(model, actor) {
  for (const [zone, branch] of Object.entries(model.limbBranches || {})) {
    const severed = Boolean(actor.limbs[zone]?.severed);
    if (model.limbs?.[zone] && !model.withDetachedPose) model.limbs[zone].visible = !severed;
    if (model.caps?.[zone]) model.caps[zone].visible = severed;
    if (!model.limbs?.[zone]) {
      for (const {bone, scale} of branch) bone.scale.copy(scale).multiplyScalar(severed ? .001 : 1);
    }
  }
  if (model.parts.sword) model.parts.sword.visible = !actor.limbs.rightArm.severed && actor.limbs.rightArm.function >= .2;
  if (model.parts.buckler) model.parts.buckler.visible = !actor.limbs.leftArm.severed && actor.status === 'active';
}

function terminalPose(model, actor, dt) {
  if (actor.status === 'active') {
    model.terminalStatus = null;
    model.terminalOffset = 0;
    return;
  }
  const kneeling = actor.status === 'surrendered';
  if (model.terminalStatus !== actor.status) {
    model.terminalBaseY = model.terminalOffset ?? 0;
    model.terminalStatus = actor.status;
    model.terminalTime = 0;
    model.terminalBones = new Map(Object.values(model.bones || {}).filter(bone => bone?.isBone)
      .map(bone => [bone, bone.quaternion.clone()]));
    if (kneeling) {
      model.yieldFeet = Object.fromEntries(['left', 'right'].map(side => {
        const foot = model.bones[`Foot.${side[0]}`];
        return [side, foot && model.root.worldToLocal(foot.getWorldPosition(new THREE.Vector3())).toArray()];
      }));
    }
  }
  for (const [bone, rotation] of model.terminalBones) bone.quaternion.copy(rotation);
  const bend = (names, x, z = 0) => {
    const bone = names.map(name => model.bones[name]).find(Boolean);
    if (bone) bone.rotateX(x).rotateZ(z);
  };
  model.terminalTime = Math.min(1, model.terminalTime + dt / (kneeling ? .62 : .78));
  if (kneeling) {
    const sink = THREE.MathUtils.smoothstep(model.terminalTime, .08, 1);
    model.terminalOffset = -.50 * sink;
    model.root.position.y += model.terminalOffset;
    bend(['Body'], -.23 * Math.sin(sink * Math.PI) + .14 * sink);
    bend(['Head'], .28 * sink);
    poseKneelingLegs(model, actor, model.yieldFeet, sink, -model.terminalOffset);
  } else {
    const buckle = THREE.MathUtils.smoothstep(model.terminalTime, 0, .46);
    const fall = THREE.MathUtils.smoothstep(model.terminalTime, .23, 1);
    const recoil = Math.sin(buckle * Math.PI);
    bend(['Body', 'spine_02'], -.30 * recoil + .43 * fall, .28 * fall);
    bend(['Head'], -.42 * recoil + .40 * fall);
    bend(['UpperLeg.r', 'thigh_r'], -.42 * buckle);
    bend(['LowerLeg.r', 'calf_r'], .66 * buckle - .31 * fall);
    bend(['UpperLeg.l', 'thigh_l'], -.27 * buckle);
    bend(['LowerLeg.l', 'calf_l'], .57 * buckle - .43 * fall);
    bend(['UpperArm.l', 'upperarm_l'], .62 * fall, -.31 * fall);
    bend(['UpperArm.r', 'upperarm_r'], -.52 * fall, .30 * fall);
    model.terminalOffset = THREE.MathUtils.lerp(model.terminalBaseY - .18 * recoil, .16, fall);
    model.root.position.y += model.terminalOffset;
    model.root.rotation.z = -.20 * recoil - 1.52 * fall;
    model.root.rotation.x = -.16 * fall;
  }
  if (model.parts.sword) model.parts.sword.visible = false;
}

function bakeDetachedPart(part, equipment = null) {
  part.updateWorldMatrix(true, true);
  const group = new THREE.Group();
  group.userData.bakedLimb = true;
  group.position.copy(part.getWorldPosition(new THREE.Vector3()));
  const point = new THREE.Vector3();
  part.traverse(source => {
    if (!source.isMesh) return;
    source.skeleton?.update();
    const geometry = source.geometry.clone();
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      source.getVertexPosition(i, point);
      point.applyMatrix4(source.matrixWorld).sub(group.position);
      positions.setXYZ(i, point.x, point.y, point.z);
    }
    geometry.deleteAttribute('skinIndex');
    geometry.deleteAttribute('skinWeight');
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, source.material);
    mesh.castShadow = true;
    group.add(mesh);
  });
  if (equipment) {
    const prop = equipment.clone(true);
    prop.visible = true;
    equipment.updateWorldMatrix(true, true);
    equipment.matrixWorld.decompose(prop.position, prop.quaternion, prop.scale);
    prop.position.sub(group.position);
    group.add(prop);
    // Equipment shares its source geometry; only the baked surface is disposable.
    prop.traverse(object => { object.userData.sharedGeometry = true; });
  }
  return group;
}

function zonePoints(actor) {
  return Object.fromEntries(ZONES.map(zone => {
    const {x, y, z} = zonePoint(actor, zone);
    return [zone, new THREE.Vector3(x, y, z)];
  }));
}

function exchangeMessage(event) {
  if (event.type === 'parry') return event.fighterId === 'hero' ? 'Parry' : 'Opponent parried your strike';
  if (event.type === 'block') return event.fighterId === 'hero' ? 'Blocked with sword' : 'Opponent blocked';
  if (event.type === 'ward-hit' && event.fighterId === 'hero') return `Ward absorbed hit · −${Math.round(event.manaSpent)} mana`;
  if (event.type === 'ward-break' && event.fighterId === 'hero') return 'Ward broke';
  if (event.type === 'miss' && event.fighterId === 'hero') return 'Out of reach';
  if (event.type === 'intercept' && event.fighterId === 'hero') return 'Spell intercepted';
  if (event.type === 'attack' && event.pressingOpening) return 'Pressing the opening';
  if (event.type === 'hit' && event.targetId === 'enemy') {
    if (event.kind === 'interrupt') return 'Spark interrupted the windup';
    if (event.rune === 'force') return 'Force opened the guard';
    if (event.rune === 'frost') return 'Frost slowed the opponent';
    return event.rune ? 'Spark hit' : 'Strike landed';
  }
  if (event.type === 'hit' && event.targetId === 'hero') return 'You were hit';
  return '';
}


export function createPresentation(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x416fb7);
  scene.fog = new THREE.FogExp2(0x8f9cca, .010);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 260);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .04);
  scene.environment = environment.texture;
  scene.environmentIntensity = .34;
  room.dispose();
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xa5bafa, 0x443755, .82));
  const rim = new THREE.DirectionalLight(0x9fb8ff, .48);
  rim.position.set(5, 3, -5);
  scene.add(rim);
  const sun = new THREE.DirectionalLight(0xffbe86, 3.8);
  sun.position.set(-7, 5, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left:-13,right:13,top:13,bottom:-13,near:.1,far:35});
  sun.shadow.bias = -.0002;
  sun.shadow.normalBias = .008;
  scene.add(sun, sun.target);
  createObservatory(scene);
  const equipment = new GLTFLoader().loadAsync('./assets/unirig-props/duel-props.glb').then(({ scene: props }) => {
    props.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
    return props;
  });
  const actors = {
    hero: createHeroModel(THREE, scene, equipment),
    enemy: createSoldierModel(THREE, scene, equipment),
  };
  function chooseOpponent() {
    const name = actors.enemy.chooseOpponent();
    canvas.setAttribute('aria-label', `Third-person arcane duel against ${name}`);
  }
  const ready = Promise.all([actors.hero.ready, actors.enemy.ready]).then(chooseOpponent);
  const poses = {hero:createCombatPose(actors.hero), enemy:createCombatPose(actors.enemy)};
  // Small foot-local occlusion complements the directional shadow's broad coverage.
  const contactCanvas = document.createElement('canvas');
  contactCanvas.width = contactCanvas.height = 64;
  const contactContext = contactCanvas.getContext('2d');
  const contactGradient = contactContext.createRadialGradient(32, 32, 3, 32, 32, 32);
  contactGradient.addColorStop(0, 'rgba(15, 18, 34, .8)');
  contactGradient.addColorStop(.45, 'rgba(15, 18, 34, .45)');
  contactGradient.addColorStop(1, 'rgba(15, 18, 34, 0)');
  contactContext.fillStyle = contactGradient;
  contactContext.fillRect(0, 0, 64, 64);
  const contactTexture = new THREE.CanvasTexture(contactCanvas);
  contactTexture.colorSpace = THREE.SRGBColorSpace;
  const contactGeometry = new THREE.PlaneGeometry(.42, .62);
  const footShadows = Object.fromEntries(Object.keys(actors).map(id => [id,
    ['left', 'right'].map(side => {
      const mesh = new THREE.Mesh(contactGeometry, new THREE.MeshBasicMaterial({
        map: contactTexture, transparent: true, opacity: .5, depthWrite: false,
        toneMapped: false,
      }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      return {side, mesh};
    }),
  ]));
  const combatEffects = createCombatEffects(THREE, scene);
  const footCue = new THREE.Mesh(new THREE.RingGeometry(.49, .52, 40),
    new THREE.MeshBasicMaterial({ transparent:true, opacity:.48, depthWrite:false }));
  footCue.rotation.x = -Math.PI / 2;
  footCue.visible = false;
  scene.add(footCue);
  let feedback = '';
  let feedbackUntil = 0;
  let feedbackFrame = -1;
  const marks = [];
  const detached = [];
  const seen = new Set();
  const pointer = new THREE.Vector2(2, 2);
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane();

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);
  canvas.addEventListener('pointermove', event => {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, 1 - ((event.clientY - bounds.top) / bounds.height) * 2);
  });
  canvas.addEventListener('pointerleave', () => pointer.set(2, 2));

  function updateActor(actor, model, world, dt, realDelta) {
    if (!model.mixer) return;
    model.root.position.copy(fighterPosition(actor));
    model.root.rotation.set(0, actor.facing, 0);
    if (actor.status === 'active') {
      poses[actor.id].restore();
      setAnimation(model, actor, dt);
    }
    model.setPose?.(actor.action, actor);
    updateSeverance(model, actor);
    terminalPose(model, actor, realDelta);
    poses[actor.id].update(actor, world, dt);
    for (const {side, mesh} of footShadows[actor.id]) {
      const foot = model.bones[`foot_${side[0]}`] ?? model.bones[`Foot.${side[0]}`];
      mesh.visible = Boolean(foot && model.root.visible && !actor.limbs[`${side}Leg`].severed
        && actor.status !== 'dead' && actor.status !== 'incapacitated');
      if (!mesh.visible) continue;
      foot.getWorldPosition(mesh.position);
      mesh.material.opacity = .5 * (1 - THREE.MathUtils.smoothstep(mesh.position.y, .12, .46));
      mesh.position.y = .009;
      mesh.position.x += Math.sin(actor.facing) * .06;
      mesh.position.z += Math.cos(actor.facing) * .06;
      mesh.rotation.set(-Math.PI / 2, 0, actor.facing);
    }
  }

  function updateWounds(world, dt) {
    for (const event of world.events) {
      if (seen.has(event.id)) continue;
      seen.add(event.id);
      if (event.type === 'hit' || event.type === 'sever') {
        const state = world.fighters[event.targetId];
        const mark = new THREE.Mesh(new THREE.CircleGeometry(event.type === 'sever' ? .19 : .08, 12),
          new THREE.MeshBasicMaterial({color:0x651f35,transparent:true,opacity:.75,depthWrite:false}));
        mark.rotation.x = -Math.PI / 2;
        mark.position.set(event.point?.x ?? state.position.x, .013, event.point?.z ?? state.position.z);
        scene.add(mark);
        marks.push(mark);
      }
      if (event.type === 'sever') {
        const model = actors[event.targetId];
        const part = model.limbs?.[event.zone];
        if (part) {
          const equipment = event.zone === 'rightArm' ? model.parts.sword : event.zone === 'leftArm' ? model.parts.buckler : null;
          const clone = model.withDetachedPose
            ? model.withDetachedPose(event.zone, () => bakeDetachedPart(part, equipment))
            : bakeDetachedPart(part, equipment);
          if (event.zone === 'rightArm') model.swordDropped = true;
          if (event.zone === 'leftArm') model.bucklerDropped = true;
          scene.add(clone);
          detached.push({mesh:clone, speed:1.4, age:0});
        }
      }
      if (event.type === 'surrender' || event.type === 'execute') {
        const model = actors.enemy;
        for (const [name, yaw] of [['sword', .6], ['buckler', .2]]) {
          const source = model.parts[name];
          const dropped = `${name}Dropped`;
          if (!source || model[dropped]) continue;
          model[dropped] = true;
          source.updateWorldMatrix(true, false);
          const clone = source.clone(true);
          clone.visible = true;
          source.matrixWorld.decompose(clone.position, clone.quaternion, clone.scale);
          scene.add(clone);
          const landing = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, yaw));
          detached.push({mesh:clone, speed:0, age:0, landing});
        }
      }
    }
    for (const piece of detached) {
      piece.age += dt;
      if (piece.mesh.position.y > .07) {
        piece.speed -= dt * 5;
        piece.mesh.position.y = Math.max(.07, piece.mesh.position.y + piece.speed * dt);
        if (piece.landing) piece.mesh.quaternion.slerp(piece.landing, Math.min(1, dt * 7));
        else piece.mesh.rotateZ(dt * 1.4);
      }
    }
  }

  function cameraTarget(world) {
    const hero = world.fighters.hero, enemy = world.fighters.enemy;
    const origin = fighterPosition(hero);
    const forward = new THREE.Vector3(Math.sin(hero.facing),0,Math.cos(hero.facing));
    const side = new THREE.Vector3(-Math.cos(hero.facing),0,Math.sin(hero.facing));
    const spacing = origin.distanceTo(fighterPosition(enemy));
    const close = 1 - THREE.MathUtils.smoothstep(spacing, 1.25, 3.15);
    const pistolDrawn = hero.action.kind === 'pistol';
    const execution = world.resolution?.kind === 'execute';
    const exchange = pistolDrawn || execution ? 0 : close;
    // At blade range, bring the duel across the frame at chest height.
    // Blend from the existing distance view so approach and ranged play stay readable.
    const distance = Math.min(4.7, Math.max(3.15, spacing * .64)) - exchange * 2.05;
    const position = origin.clone().addScaledVector(forward, -distance)
      .addScaledVector(side, pistolDrawn ? -2.25 : execution ? 2.54 + close * 1.05 : 2 + close * .85).add(new THREE.Vector3(0, 1.88 - exchange * .42, 0));
    const target = origin.clone().lerp(fighterPosition(enemy), execution ? .52 : .42 + exchange * .10)
      .add(new THREE.Vector3(0, execution ? .86 : pistolDrawn ? 1.08 : .96 - exchange * .14, 0));
    const fieldOfView = 40 + exchange * 4;
    if (world.frame < 2) {
      camera.position.copy(position);
      camera.fov = fieldOfView;
    } else {
      camera.position.lerp(position,.16);
      camera.fov = THREE.MathUtils.lerp(camera.fov, fieldOfView, .16);
    }
    camera.updateProjectionMatrix();
    camera.lookAt(target);
  }

  function targetInfo(world) {
    camera.updateMatrixWorld();
    const positions = zonePoints(world.fighters.enemy);
    let selected = 'torso';
    let best = Infinity;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const zone of ZONES) {
      const point = positions[zone].clone().project(camera);
      minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y); maxY = Math.max(maxY, point.y);
      const distance = (point.x - pointer.x) ** 2 + (point.y - pointer.y) ** 2;
      if (distance < best) { best = distance; selected = zone; }
    }
    const overTarget = pointer.x >= minX - .045 && pointer.x <= maxX + .045
      && pointer.y >= minY - .055 && pointer.y <= maxY + .055;
    return { zone: overTarget ? selected : 'torso', overTarget };
  }

  return {
    ready,
    movement(keys) {
      const forwardInput = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
      const sideInput = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
      const magnitude = Math.hypot(forwardInput, sideInput) || 1;
      camera.updateMatrixWorld();
      const forward = camera.getWorldDirection(new THREE.Vector3());
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3(-forward.z, 0, forward.x);
      return {
        x: (forward.x * forwardInput + right.x * sideInput) / magnitude,
        z: (forward.z * forwardInput + right.z * sideInput) / magnitude,
      };
    },
    aim(world, lockOn = false) {
      const target = world.fighters.enemy;
      if (lockOn) return zonePoint(target, 'torso');
      const selected = targetInfo(world);
      if (selected.overTarget || Math.abs(pointer.x) > 1 || Math.abs(pointer.y) > 1) {
        return zonePoint(target, selected.zone);
      }
      camera.updateMatrixWorld();
      raycaster.setFromCamera(pointer, camera);
      const point = new THREE.Vector3();
      const center = fighterPosition(target);
      const normal = center.clone().sub(fighterPosition(world.fighters.hero));
      plane.setFromNormalAndCoplanarPoint(normal.setY(0).normalize(), center);
      if (raycaster.ray.intersectPlane(plane, point)) return { x: point.x, y: point.y, z: point.z };
      return zonePoint(target, 'torso');
    },
    targetZone(world) { return targetInfo(world).zone; },
    render(world, realDelta) {
      const dt = Math.min(realDelta * world.timeScale, .05);
      updateActor(world.fighters.hero, actors.hero, world, dt, realDelta);
      updateActor(world.fighters.enemy, actors.enemy, world, dt, realDelta);
      cameraTarget(world);
      const enemy = world.fighters.enemy;
      const exposed = enemy.parryExposedUntil > world.realTime;
      footCue.visible = enemy.status === 'active' && (exposed || enemy.action.phase === 'windup');
      footCue.position.set(enemy.position.x, .018, enemy.position.z);
      footCue.material.color.setHex(exposed ? 0xe8bd68 : 0xe79175);
      combatEffects.update(world, actors, dt);
      updateWounds(world, dt);
      renderer.render(scene, camera);
    },
    terminalSettled(world) {
      return Object.values(world.fighters).every(fighter => fighter.status === 'active' || actors[fighter.id].terminalTime >= 1);
    },
    updateHud(world, ui) {
      const aim = targetInfo(world);
      const canvasBounds = canvas.getBoundingClientRect();
      const label = { head: 'HEAD', throat: 'THROAT', torso: 'TORSO', leftArm: 'LEFT ARM', rightArm: 'RIGHT ARM', leftLeg: 'LEFT LEG', rightLeg: 'RIGHT LEG' };
      ui.aimZone.textContent = `AIM · ${label[aim.zone]}`;
      const aimingPistol = world.fighters.hero.action.kind === 'pistol' && world.fighters.hero.action.phase === 'windup';
      ui.aimZone.className = aimingPistol ? 'pistol-aim' : aim.overTarget ? 'active' : 'inactive';
      ui.aimZone.style.visibility = aim.overTarget || aimingPistol ? 'visible' : 'hidden';
      if (aimingPistol) ui.aimZone.textContent = aim.overTarget ? label[aim.zone] : 'RELEASE F';
      const x = ((pointer.x + 1) * .5) * canvasBounds.width;
      const y = ((1 - pointer.y) * .5) * canvasBounds.height;
      ui.aimZone.style.left = `${Math.max(4, Math.min(canvasBounds.width - 112, x + 13))}px`;
      ui.aimZone.style.top = `${Math.max(4, Math.min(canvasBounds.height - 24, y + 13))}px`;
      const heroState = world.fighters.hero;
      const opportunity = hasOpportunity(world, heroState);
      const prompt = opportunity
        ? heroState.opportunity.kind === 'counter' ? '✦  X  COUNTERATTACK' : '✦  CLICK  RIPOSTE'
        : world.phase === 'duel' && world.fighters.enemy.status === 'surrendered' ? 'G  ACCEPT   ·   T  EXECUTE' : '';
      ui.prompt.textContent = prompt;
      const lanes = { left: 'guard-left', high: 'guard-high', right: 'guard-right' };
      const enemyAction = world.fighters.enemy.action;
      const windingUp = enemyAction.phase === 'windup';
      const striking = enemyAction.phase === 'committed' && !enemyAction.hitDone;
      const threat = (windingUp || striking) && ['slash', 'thrust', 'riposte'].includes(enemyAction.kind) ? enemyAction.line : null;
      const spellIncoming = windingUp && enemyAction.kind === 'cast';
      ui.incoming.hidden = !threat && !spellIncoming;
      ui.incoming.textContent = threat
        ? `${{left:'←', high:'↑', right:'→'}[threat]} ${threat.toUpperCase()} ${enemyAction.kind === 'thrust' ? 'THRUST' : 'STRIKE'}`
        : 'SPELL WINDUP · SHIFT WARD';
      const windupDuration = enemyAction.commitAt || enemyAction.duration;
      const remaining = windingUp ? Math.max(0, 1 - enemyAction.elapsed / windupDuration) : 0;
      ui.incoming.style.setProperty('--windup', `${remaining * 100}%`);
      ui.incoming.classList.toggle('committed', striking);
      for (const [line, id] of Object.entries(lanes)) {
        const element = document.getElementById(id);
        element?.classList.toggle('selected', heroState.guardLine === line);
        element?.classList.toggle('threat', threat === line);
      }
      const held = heroState.heldSpell?.runes ?? [];
      const combo = heroState.combo ?? [];
      ui.runes.textContent = held.length ? `HOLD · ${held.map(rune => rune.toUpperCase()).join('  ◆  ')}`
        : combo.length ? `READY · ${combo.map(rune => rune.toUpperCase()).join('  ◆  ')}` : '';
      ui.pistolCharge.textContent = heroState.pistolLoaded ? '●' : '○';
      ui.pistolCharge.classList.toggle('spent', !heroState.pistolLoaded);
      const enemyPosition = fighterPosition(world.fighters.enemy).add(new THREE.Vector3(0, 1.55, 0)).project(camera);
      const lockOn = document.querySelector('#lock-on');
      if (lockOn) {
        const left = `${(enemyPosition.x + 1) * 50}%`;
        const top = `${(1 - enemyPosition.y) * 50}%`;
        lockOn.style.left = left;
        lockOn.style.top = top;
        ui.prompt.style.left = left;
        const promptPosition = fighterPosition(world.fighters.enemy).add(new THREE.Vector3(0, 2.1, 0)).project(camera);
        ui.prompt.style.top = `${Math.min(92, Math.max(7, (1 - promptPosition.y) * 50))}%`;
        ui.prompt.style.bottom = 'auto';
      }
      const enemy = world.fighters.enemy;
      const exposed = enemy.parryExposedUntil > world.realTime;
      const beat = exposed || opportunity ? 'Opening'
        : enemy.action.phase === 'recovery' || world.ai.mode === 'reset' ? 'Resetting distance'
          : world.ai.mode === 'approach' ? 'Closing'
            : world.ai.mode === 'measure' ? 'Measuring distance' : 'In exchange';
      ui.spacing.textContent = `${beat} · ${inSlashRange(heroState, enemy) ? 'Sword range' : 'Outside slash range'}`;
      ui.spacing.classList.toggle('opening', exposed || opportunity);
      if (feedbackFrame !== world.frame) {
        feedbackFrame = world.frame;
        for (const event of world.events) {
          const message = exchangeMessage(event);
          if (message) {
            feedback = message;
            feedbackUntil = world.realTime + 1.25;
          }
        }
      }
      ui.feedback.textContent = world.realTime < feedbackUntil ? feedback : '';
      const state = enemy.status === 'surrendered' ? 'OPPONENT YIELDS'
        : enemy.status === 'incapacitated' ? 'OPPONENT DOWN'
          : enemy.status === 'dead' ? 'OPPONENT FALLS' : enemy.reaction?.kind === 'stagger' ? 'OPENING' : '';
      const heroArm = heroState.limbs.leftArm.function < .7 || heroState.limbs.rightArm.function < .7;
      const heroLeg = heroState.limbs.leftLeg.function < .7 || heroState.limbs.rightLeg.function < .7;
      const heroCondition = heroState.blood < .2 ? 'YOU ARE REELING FROM BLOOD LOSS'
        : heroState.blood < .52 ? 'YOUR BREATH IS FALTERING'
          : heroArm ? 'YOUR WEAPON ARM IS WOUNDED' : heroLeg ? 'YOUR FOOTING IS FAILING' : '';
      ui.status.textContent = heroCondition || state;
    },
    reset() {
      feedback = '';
      feedbackUntil = 0;
      feedbackFrame = -1;
      combatEffects.reset();
      poses.hero.reset();
      poses.enemy.reset();
      for (const mark of marks) {
        scene.remove(mark);
        mark.geometry.dispose();
        mark.material.dispose();
      }
      marks.length = 0;
      for (const piece of detached) {
        scene.remove(piece.mesh);
        if (piece.mesh.userData.bakedLimb) piece.mesh.traverse(object => { if (!object.userData.sharedGeometry) object.geometry?.dispose(); });
      }
      detached.length = 0;
      seen.clear();
      for (const model of Object.values(actors)) {
        model.currentClip = null;
        model.lastAction = null;
        model.terminalStatus = null;
        model.terminalOffset = 0;
        model.swordDropped = false;
        model.bucklerDropped = false;
        model.mixer?.setTime(0);
        for (const action of model.clipActions?.values() || []) action.stop();
      }
      chooseOpponent();
      pointer.set(2, 2);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      environment.dispose();
      renderer.dispose();
    },
  };
}
