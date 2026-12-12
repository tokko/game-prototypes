import * as THREE from 'three';
import { BUILDING_DEPTH, DOOR, EYE, THREATS, WALLS } from './simulation.js?v=6';

const material = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...extra });

function box(parent, mat, x, y, z, w, h, d) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function doorway(parent, frame, trim, x, z, name, color) {
  for (const offset of [-1.34, 1.34]) box(parent, frame, x + offset, 1.64, z, .13, 3.28, .38);
  box(parent, frame, x, 2.96, z, 2.69, .43, .38);
  box(parent, trim, x, .011, z + .24, 2.45, .022, .12);
  const label = document.createElement('canvas');
  label.width = 512;
  label.height = 92;
  const ink = label.getContext('2d');
  ink.fillStyle = '#16262d';
  ink.fillRect(0, 0, label.width, label.height);
  ink.fillStyle = color;
  ink.font = 'bold 43px Bahnschrift, sans-serif';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillText(name, label.width / 2, label.height / 2);
  const texture = new THREE.CanvasTexture(label);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.86, .34),
    new THREE.MeshBasicMaterial({ map: texture }));
  sign.position.set(x, 2.96, z + .21);
  parent.add(sign);
}

function figure(parent, armor, light, ghost = false) {
  const model = new THREE.Group();
  parent.add(model);
  const suit = ghost ? armor : material(0x263038);
  box(model, armor, 0, 1.24, 0, .66, .64, .39);
  box(model, suit, 0, 1.73, -.01, .38, .32, .36);
  box(model, light, 0, 1.75, -.2, .30, .055, .025);
  box(model, light, 0, 1.43, .204, .32, .055, .025);
  const limbs = [];
  for (const side of [-1, 1]) {
    box(model, armor, .39 * side, 1.15, -.042, .18, .52, .26);
    box(model, suit, .39 * side, .99, -.19, .13, .16, .40);
    const leg = box(model, suit, .17 * side, .48, 0, .24, .73, .25);
    limbs.push(leg);
  }
  if (ghost) model.traverse(child => { child.renderOrder = 8; });
  return { model, limbs };
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x52636c);
  scene.fog = new THREE.FogExp2(0x465c66, .037);
  const camera = new THREE.PerspectiveCamera(69, 1, .045, 65);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  scene.add(new THREE.HemisphereLight(0xc9edf6, 0x484035, 2.15));
  const sky = new THREE.DirectionalLight(0xcde6ef, 1.7);
  sky.position.set(-5, 9, 6);
  scene.add(sky);

  const concrete = material(0x606b69);
  const outside = material(0x687777);
  const trim = material(0x273c44);
  const bumper = material(0x756b50);
  const tile = [0x42494b, 0x465053, 0x3e4748, 0x515954].map(color => material(color));
  const frame = material(0x293941);
  const anchorShell = material(0x454947);
  const dormantDiode = material(0x77785f, { emissive: 0x5c5138, emissiveIntensity: .2 });
  const lamp = material(0xbde9df, { emissive: 0x93d9ce, emissiveIntensity: 1.1 });
  const amber = material(0xe4af70, { emissive: 0xe7a454, emissiveIntensity: 1.5 });
  box(scene, trim, 0, -.17, (6 - BUILDING_DEPTH) / 2, 17, .2, BUILDING_DEPTH + 6.4);
  box(scene, outside, 0, -.06, 3.03, 12, .12, 6.05);
  box(scene, concrete, 0, 3.5, -BUILDING_DEPTH / 2, 10.37, .18, BUILDING_DEPTH + .22);
  const tiles = tile.map(mat => new THREE.InstancedMesh(new THREE.BoxGeometry(.99, .07, .99), mat, BUILDING_DEPTH * 10));
  const counts = tile.map(() => 0);
  const tileTransform = new THREE.Matrix4();
  for (let x = 0; x < 10; x++) {
    for (let z = 0; z < BUILDING_DEPTH; z++) {
      const style = (x * 53 + z * 31 + x * z * 7) % tile.length;
      tileTransform.makeTranslation(x - 4.5, -.037, -z - .5);
      tiles[style].setMatrixAt(counts[style]++, tileTransform);
    }
  }
  tiles.forEach((mesh, index) => {
    mesh.count = counts[index];
    scene.add(mesh);
  });
  for (const wall of WALLS) {
    box(scene, wall.h < 2 ? trim : concrete, wall.x, wall.h / 2, wall.z, wall.w, wall.h, wall.d);
    if (wall.h > 3) {
      box(scene, trim, wall.x, .14, wall.z, wall.w + .025, .28, wall.d + .025);
      box(scene, bumper, wall.x, .85, wall.z, wall.w + .013, .055, wall.d + .013);
    }
  }
  box(scene, concrete, 0, (DOOR.h + 3.4) / 2, 0, DOOR.w, 3.4 - DOOR.h, .34);
  for (const x of [-1.26, 1.26]) box(scene, frame, x, 1.27, .034, .13, 2.54, .39);
  box(scene, frame, 0, 2.49, .03, 2.64, .16, .39);
  const hinge = new THREE.Group();
  hinge.position.set(-DOOR.w / 2, 0, DOOR.z);
  scene.add(hinge);
  box(hinge, trim, DOOR.w / 2, DOOR.h / 2, 0, DOOR.w, DOOR.h, DOOR.d);
  box(hinge, frame, DOOR.w / 2, 1.9, .103, 1.94, .58, .04);
  box(hinge, amber, 1.91, 1.15, .12, .17, .075, .07);
  const violet = material(0xcbc1ff, { emissive: 0x9a83ee, emissiveIntensity: 1.35 });
  const ceilingLights = [
    [0, -1.2, lamp, 0xb5e7db], [3.45, -2.35, amber, 0xffc080],
    [0, -4.5, lamp, 0xb5e7db], [0, -7.4, lamp, 0xb5e7db], [0, -10.6, amber, 0xf9aa72],
    [-2.4, -14.9, violet, 0xb1a1ff], [2.4, -15.75, violet, 0xb1a1ff],
    [2.5, -19.75, amber, 0xffc080], [-2.5, -20.75, amber, 0xffc080],
    [0, -24.8, lamp, 0x8febdf],
  ];
  for (const [x, z, fixture, color] of ceilingLights) {
    box(scene, frame, x, 3.28, z, 2, .17, .33);
    box(scene, fixture, x, 3.18, z, 1.68, .035, .12);
    const glow = new THREE.PointLight(color, 16, 5.2);
    glow.position.set(x, 2.95, z);
    scene.add(glow);
  }
  doorway(scene, frame, violet, -2.6, -12, 'RELAY', '#d2c7ff');
  doorway(scene, frame, amber, 2.6, -17.8, 'LOADING', '#ffd29e');
  doorway(scene, frame, lamp, 0, -22.4, 'VAULT', '#adf9e4');
  for (const x of [-2.7, 2.7]) {
    box(scene, bumper, x, .018, .27, 1.62, .036, .10);
    box(scene, lamp, x, 2.35, .19, .11, .38, .08);
  }
  box(scene, lamp, 0, 2.95, .19, .78, .09, .09);
  for (const z of [-.35, -8.25]) box(scene, bumper, 0, .011, z, 2.35, .022, .095);

  const allyColors = [0x56b0a9, 0x699bb8, 0x7f9ec4, 0x9e91c6, 0x8ea96d];
  const allies = allyColors.map(color => figure(scene, material(color), lamp));
  const threatArmor = [0xb37f58, 0xb15950, 0, 0x915a6d];
  const foes = THREATS.map((threat, index) => {
    const real = new THREE.Group();
    const memory = new THREE.Group();
    real.position.set(threat.x, 0, threat.z);
    memory.position.copy(real.position);
    scene.add(real, memory);
    const spectral = new THREE.MeshBasicMaterial({
      color: 0x78edeb, transparent: true, opacity: .31, depthTest: false, depthWrite: false,
    });
    if (threat.groundable) {
      const fixture = threat.id === 'anchor' ? amber : threat.id === 'relay' ? violet : lamp;
      box(real, anchorShell, 0, .061, 0, .37, .122, .27);
      box(real, frame, 0, .13, 0, .25, .026, .18);
      const diode = box(real, dormantDiode, .085, .15, .043, .048, .014, .04);
      const ghost = box(memory, spectral, 0, .145, 0, .43, .24, .33);
      ghost.renderOrder = 8;
      return { real, memory, diode, fixture };
    }
    const body = figure(real, material(threatArmor[index] ?? 0xa68062), amber);
    figure(memory, spectral, spectral, true);
    return { real, memory, ...body, last: null };
  });

  const tool = new THREE.Group();
  camera.add(tool);
  const toolMetal = material(0x25363d, { metalness: .47 });
  box(tool, toolMetal, .25, -.22, -.46, .14, .14, .48);
  box(tool, frame, .25, -.17, -.60, .105, .078, .22);
  box(tool, lamp, .25, -.125, -.54, .051, .012, .14);
  box(tool, bumper, .25, -.295, -.55, .094, .066, .21);
  const effects = [];
  const incoming = box(scene, amber, 0, .13, -7.9, .16, .16, .16);
  incoming.visible = false;
  let recoil = 0;
  let flash = 0;
  let lossStart = null;
  let previousTick = -1;

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.fov = Math.max(69, Math.min(101, THREE.MathUtils.radToDeg(2 * Math.atan(.60 / camera.aspect))));
    camera.updateProjectionMatrix();
  }

  function addEffect(object, lifetime) {
    scene.add(object);
    effects.push({ object, lifetime, remaining: lifetime });
  }

  function clearEffects() {
    for (const { object } of effects) {
      object.removeFromParent();
      object.geometry.dispose();
      object.material.dispose();
    }
    effects.length = 0;
  }

  function handleEvents(events, role, time) {
    for (const event of events) {
      if (event.type === 'shot' || event.type === 'pulse') {
        const from = new THREE.Vector3(event.from.x, event.from.y - .06, event.from.z);
        const to = new THREE.Vector3(event.to.x, event.to.y, event.to.z);
        const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
        const mat = new THREE.LineBasicMaterial({
          color: event.type === 'pulse' ? 0x7bfce7 : 0xffc28b, transparent: true,
        });
        addEffect(new THREE.Line(geometry, mat), event.type === 'pulse' ? .4 : .14);
        if (event.actor === role) recoil = event.type === 'pulse' ? .17 : .09;
      }
      if (event.type === 'burst') {
        const wave = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12),
          new THREE.MeshBasicMaterial({ color: event.hostile ? 0xf2a36a : 0x8bfdec, wireframe: true, transparent: true }));
        wave.position.set(event.x, event.y, event.z);
        addEffect(wave, .65);
        flash = .27;
      }
      if (event.type === 'ground') flash = .22;
      if (event.type === 'loss') lossStart = time;
    }
  }

  function reset() {
    recoil = flash = 0;
    lossStart = null;
    previousTick = -1;
    hinge.rotation.y = 0;
    incoming.visible = false;
    for (const ally of allies) ally.last = null;
    for (const foe of foes) foe.last = null;
    clearEffects();
  }

  function draw(state, dt, time) {
    const active = state.actors[state.role];
    const loss = lossStart === null ? 0 : Math.min(1, (time - lossStart) / 1050);
    const fade = 1 - (1 - loss) ** 3;
    hinge.rotation.y += ((state.door ? 1.69 : 0) - hinge.rotation.y) * Math.min(1, dt * 13);
    const moving = state.tick !== previousTick && state.phase === 'active';
    const bob = moving ? Math.sin(state.tick * .14) * .014 : 0;
    camera.position.set(active.x, EYE + bob - fade * (active.alive ? .12 : .80), active.z);
    camera.rotation.set(active.pitch + fade * .11, -active.yaw, -.23 * fade);
    recoil *= Math.exp(-dt * 16);
    tool.position.set(bob * .8, bob - recoil * .25, recoil);
    tool.rotation.x = recoil * .7;
    flash *= Math.exp(-dt * 6);
    for (const actor of state.actors) {
      const ally = allies[actor.id];
      ally.model.visible = actor.present && actor.id !== state.role;
      const pace = ally.last ? Math.hypot(actor.x - ally.last.x, actor.z - ally.last.z) : 0;
      ally.model.position.set(actor.x, actor.alive ? 0 : .27, actor.z);
      ally.model.rotation.set(actor.alive ? 0 : actor.injury === 'down' ? -.62 : -Math.PI / 2, -actor.yaw, 0);
      ally.limbs[0].rotation.x = Math.min(.55, pace * 11) * Math.sin(state.tick * .25);
      ally.limbs[1].rotation.x = -ally.limbs[0].rotation.x;
      ally.last = actor;
    }
    for (const [index, threat] of state.threats.entries()) {
      const foe = foes[index];
      if (foe.model) {
        const pace = foe.last ? Math.hypot(threat.x - foe.last.x, threat.z - foe.last.z) : 0;
        foe.real.position.set(threat.x, 0, threat.z);
        foe.real.rotation.y = -threat.yaw;
        foe.memory.position.copy(foe.real.position);
        foe.memory.rotation.y = foe.real.rotation.y;
        foe.limbs[0].rotation.x = Math.min(.61, pace * 11) * Math.sin(state.tick * .4);
        foe.limbs[1].rotation.x = -foe.limbs[0].rotation.x;
        foe.model.position.y = threat.alive ? 0 : threat.injury === 'down' ? -.47 : .28;
        foe.model.rotation.x = threat.alive ? 0 : threat.injury === 'down' ? -.72 : Math.PI / 2;
        foe.last = threat;
      } else {
        foe.diode.visible = threat.alive && (threat.armedFor === null || Math.sin(time * .023) > -.1);
        foe.diode.material = threat.armedFor === null ? dormantDiode : foe.fixture;
        foe.diode.scale.setScalar(threat.armedFor === null ? 1 : 2);
      }
      foe.memory.visible = threat.alive && threat.known;
      foe.memory.scale.setScalar(1.015 + Math.sin(time * .005 + index) * .024);
    }
    const caster = state.threats.find(threat => threat.id === 'thrower');
    incoming.visible = state.phase === 'active' && caster.armedFor !== null;
    if (incoming.visible) {
      const travel = Math.min(1, caster.armedFor / .52);
      incoming.position.set(caster.x * (1 - travel), .13 + (1 - travel) * (1.3 + 2.8 * travel),
        THREE.MathUtils.lerp(caster.z, -7.9, travel));
      incoming.rotation.y = time * .004;
      incoming.scale.setScalar(1 + .21 * Math.sin(time * .024));
    }
    for (let index = effects.length - 1; index >= 0; index--) {
      const effect = effects[index];
      effect.remaining -= dt;
      if (effect.remaining <= 0) {
        effect.object.removeFromParent();
        effect.object.geometry.dispose();
        effect.object.material.dispose();
        effects.splice(index, 1);
      } else {
        const progress = 1 - effect.remaining / effect.lifetime;
        effect.object.material.opacity = 1 - progress;
        if (effect.object.isMesh) effect.object.scale.setScalar(.28 + progress * 2.4);
      }
    }
    previousTick = state.tick;
    renderer.render(scene, camera);
    return { loss, flash };
  }
  return { resize, draw, reset, handleEvents };
}
