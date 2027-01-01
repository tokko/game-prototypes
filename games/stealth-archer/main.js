import * as THREE from 'three';
import { createActorView } from './actors.js';
import { createAudio } from './audio.js';
import { traceWorld } from './geometry.js';
import { createHUD } from './hud.js';
import { createInput } from './input.js';
import { layout } from './layout.js';
import { createReplay } from './replay.js';
import { createSimulation } from './sim.js';
import { createWeaponView } from './weapons.js';
import { createWorldView } from './world.js';

const STEP = 1 / 60;
const MAX_STEPS = 6;
const LEDGE_CUE_SEPARATION_PX = 20;
const canvas = document.querySelector('#game');
const scene = new THREE.Scene();
const weaponScene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, 0.045, 180);
const weaponCamera = new THREE.PerspectiveCamera(55, 1, 0.01, 12);
const replayCamera = new THREE.PerspectiveCamera(54, 1, 0.035, 180);
camera.rotation.order = 'YXZ';
weaponScene.add(weaponCamera);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;

const [world, actors, weapons] = await Promise.all([
  createWorldView({ scene, layout }),
  createActorView({ scene, layout }),
  createWeaponView({ scene: weaponScene, camera: weaponCamera }),
]);

const landingMaterial = new THREE.MeshBasicMaterial({
  color: 0xffe6af, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false,
});
const landing = new THREE.Group();
const landingRing = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.33, 42, 1, 0.34, Math.PI * 1.65), landingMaterial);
const landingTip = new THREE.Mesh(new THREE.RingGeometry(0.038, 0.058, 4), landingMaterial);
landingRing.rotation.x = -Math.PI / 2;
landingTip.position.y = 0.105;
landingTip.scale.y = 1.35;
landing.add(landingRing, landingTip);
landing.visible = false;
scene.add(landing);

const ledgeGlyph = document.createElement('canvas');
ledgeGlyph.width = 64;
ledgeGlyph.height = 64;
const ledgeInk = ledgeGlyph.getContext('2d');
ledgeInk.lineCap = 'round';
ledgeInk.lineJoin = 'round';
ledgeInk.beginPath();
ledgeInk.moveTo(15, 32);
ledgeInk.lineTo(32, 15);
ledgeInk.lineTo(49, 32);
ledgeInk.moveTo(13, 47);
ledgeInk.lineTo(51, 47);
ledgeInk.lineWidth = 12;
ledgeInk.strokeStyle = '#181716';
ledgeInk.stroke();
ledgeInk.lineWidth = 6;
ledgeInk.strokeStyle = '#ffe6af';
ledgeInk.stroke();
const ledgeTexture = new THREE.CanvasTexture(ledgeGlyph);
ledgeTexture.colorSpace = THREE.SRGBColorSpace;
const ledgeCue = new THREE.Sprite(new THREE.SpriteMaterial({
  map: ledgeTexture, sizeAttenuation: false, depthWrite: false, toneMapped: false,
}));
ledgeCue.visible = false;
scene.add(ledgeCue);
const cueProjection = new THREE.Vector3();

let sim = createSimulation();
let snapshot = sim.getSnapshot();
let previous = snapshot;
let mode = 'ready';
let accumulator = 0;
let lastTime = null;
let terminalAge = 0;
let request;
let replay;
const flights = new Map();
const deathPoseOffsets = new Map();
let touchMode = matchMedia('(pointer: coarse)').matches
  || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches);
document.documentElement.classList.toggle('touch-mode', touchMode);

const audio = createAudio();
const hud = createHUD({
  hud: document.querySelector('#hud'),
  overlay: document.querySelector('#overlay'),
  onStart: start,
  onResume: start,
  onRestart: restart,
  onSkip: finishReplay,
  onMute(muted) {
    audio.setMuted(muted);
    hud.setMuted(muted);
  },
});

const cindersPicker = document.querySelector('[data-picker="cinders"]');
const input = createInput({
  element: canvas,
  touchControls: document.querySelector('#touch-controls'),
  touchMode,
  getPlayer: () => snapshot.player,
  onPause: pause,
  onLockChange(locked) {
    if (locked && (mode === 'ready' || mode === 'paused')) setMode('playing');
    if (!locked) pause();
  },
  onLockError: () => hud.setLockError(),
  onSkip: finishReplay,
});
input.setMode(mode);

function setMode(next) {
  mode = next;
  accumulator = 0;
  lastTime = null;
  previous = snapshot;
  input.setMode(mode);
}

function start(event) {
  void audio.unlock();
  if (event?.pointerType === 'touch' || event?.pointerType === 'pen' || event?.sourceCapabilities?.firesTouchEvents) {
    touchMode = true;
  } else if (event?.pointerType === 'mouse' && matchMedia('(any-pointer: fine)').matches) {
    touchMode = false;
  }
  document.documentElement.classList.toggle('touch-mode', touchMode);
  input.setTouchMode(touchMode);
  if (touchMode || document.pointerLockElement === canvas) setMode('playing');
  else input.lock();
}

function pause() {
  if (mode === 'replay') finishReplay();
  if (mode !== 'playing') return;
  setMode('paused');
}

function restart(event) {
  sim = createSimulation();
  snapshot = sim.getSnapshot();
  flights.clear();
  deathPoseOffsets.clear();
  replay = null;
  terminalAge = 0;
  world.reset?.(snapshot);
  actors.reset?.(snapshot);
  weapons.reset?.(snapshot);
  hud.reset?.(snapshot);
  audio.reset?.(snapshot);
  input.clear();
  setMode('ready');
  setPlayerCamera(snapshot.player, snapshot.player, 1, 1);
  start(event);
}

function deliver(events) {
  if (events.length === 0) return;
  world.handleEvents(events);
  actors.handleEvents(events);
  weapons.handleEvents(events);
  hud.handleEvents(events);
  audio.handleEvents(events);
}

function recordFlights(events) {
  for (const shot of events) {
    if (shot.type !== 'shot' || shot.ownerId !== 'player') continue;
    flights.set(shot.id, { shot, frames: [{ snapshot: previous, pos: shot.pos, vel: shot.vel }] });
  }
  for (const projectile of snapshot.projectiles) {
    const flight = flights.get(projectile.id);
    if (!flight) continue;
    flight.frames.push({ snapshot, pos: projectile.pos, vel: projectile.vel });
    if (flight.frames.length > 300) flights.delete(projectile.id);
  }

  for (const impact of events) {
    if (replay || impact.type !== 'impact' || !impact.lethal || impact.ownerId !== 'player') continue;
    const flight = flights.get(impact.id);
    if (!flight) continue;
    // At contact, the simulation consumes the projectile. Its last position is the sweep hit.
    const speed = Math.hypot(flight.frames.at(-1).vel.x, flight.frames.at(-1).vel.y, flight.frames.at(-1).vel.z);
    const vel = { x: speed * impact.dir.x, y: speed * impact.dir.y, z: speed * impact.dir.z };
    flight.frames.push({ snapshot, pos: impact.point, vel });
    const visual = createReplay({ ...flight, impact, traceWorld });
    if (visual) replay = { visual, impact, delivered: false, poseOffset: 0 };
  }

  const active = new Set(snapshot.projectiles.map(projectile => projectile.id));
  for (const id of flights.keys()) {
    if (!active.has(id)) flights.delete(id);
  }
}

function deliverContact() {
  if (replay.delivered) return;
  replay.delivered = true;
  deliver([replay.impact]);
}

function finishReplay() {
  if (!replay) return;
  deliverContact();
  deathPoseOffsets.set(replay.impact.targetId, replay.poseOffset);
  replay = null;
  if (snapshot.phase !== 'playing') finishRun();
  else setMode(touchMode || document.pointerLockElement === canvas ? 'playing' : 'paused');
}

function finishRun() {
  setMode(snapshot.phase);
}

function advanceLive(dt) {
  accumulator += dt;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    previous = snapshot;
    const result = sim.step(input.read());
    snapshot = result.snapshot;
    recordFlights(result.events);
    if (replay) {
      setMode('replay');
      deliver(result.events.filter(event => event !== replay.impact));
      return;
    }
    deliver(result.events);
    if (snapshot.phase !== 'playing') {
      finishRun();
      return;
    }
  }
}

function setPlayerCamera(player, before, weight, dt) {
  // Blink is a discontinuity. Never fly the live camera through the intervening wall or floor.
  const delta = Math.hypot(player.x - before.x, player.y - before.y, player.z - before.z);
  const blend = delta > 0.85 ? 1 : weight;
  camera.position.set(
    THREE.MathUtils.lerp(before.x, player.x, blend),
    THREE.MathUtils.lerp(before.y, player.y, blend) + player.eyeHeight,
    THREE.MathUtils.lerp(before.z, player.z, blend),
  );
  camera.rotation.set(player.pitch, -player.yaw, 0);
  const fov = THREE.MathUtils.damp(camera.fov, player.aimed ? 46 : 65, 13, dt);
  if (Math.abs(fov - camera.fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function livePoses(frame) {
  if (terminalAge === 0 && deathPoseOffsets.size === 0) return frame;
  return {
    ...frame,
    guards: frame.guards.map(guard => guard.alive ? guard : {
      ...guard,
      poseTick: frame.tick + (deathPoseOffsets.get(guard.id) ?? 0) + terminalAge * 60,
    }),
  };
}

function cueOverReticle(projected) {
  return Math.hypot(projected.x * canvas.clientWidth, projected.y * canvas.clientHeight) / 2 < LEDGE_CUE_SEPARATION_PX;
}

function fitLedgeCue(tick, roofId) {
  const projected = cueProjection.copy(ledgeCue.position).project(camera);
  if (projected.z < -1 || projected.z > 1) return false;
  if (roofId) {
    projected.x = THREE.MathUtils.clamp(projected.x, -0.88, 0.88);
    projected.y = THREE.MathUtils.clamp(projected.y, -0.88, 0.88);
  } else if (Math.abs(projected.x) > 0.95 || Math.abs(projected.y) > 0.95) return false;
  if (cueOverReticle(projected)) projected.y = 2 * LEDGE_CUE_SEPARATION_PX / Math.max(1, canvas.clientHeight);
  ledgeCue.position.copy(projected).unproject(camera);

  const hit = traceWorld(camera.position, ledgeCue.position, tick);
  if (!hit) return true;
  if (hit.id !== roofId) return false;
  ledgeCue.position.copy(hit.point).lerp(camera.position, 0.06);
  return !traceWorld(camera.position, ledgeCue.position, tick);
}

function placeLedgeCue(target, tick) {
  camera.updateMatrixWorld();
  const eye = camera.position;
  ledgeCue.position.set(target.x, landing.position.y + landingTip.position.y, target.z);
  const occluder = traceWorld(eye, ledgeCue.position, tick);
  if (!occluder) {
    const projected = cueProjection.copy(ledgeCue.position).project(camera);
    return cueOverReticle(projected) && fitLedgeCue(tick);
  }

  // Prefer a clear point directly over the landing.
  for (const lift of [0.28, 0.48, 0.72, 1, 1.35]) {
    ledgeCue.position.y = target.y + lift;
    if (traceWorld(eye, ledgeCue.position, tick)) continue;
    ledgeCue.position.y += 0.08;
    if (fitLedgeCue(tick)) return true;
    ledgeCue.position.x = target.x;
    ledgeCue.position.z = target.z;
  }

  // From tight below the eave, put the cue in front of the supporting roof's visible face.
  const support = traceWorld({ ...target, y: target.y + 0.05 }, { ...target, y: target.y - 0.05 }, tick);
  if (support?.id !== occluder.id) return false;
  ledgeCue.position.copy(occluder.point).lerp(eye, 0.06);
  return fitLedgeCue(tick, support.id);
}

function drawFrame(dt) {
  let visible = snapshot;
  let actorFrame;
  let activeCamera = camera;
  let replayFinished = false;
  const cinematic = mode === 'replay';

  if (cinematic) {
    const frame = replay.visual.advance(dt);
    visible = frame.snapshot;
    actorFrame = visible;
    replay.poseOffset = frame.poseOffset;
    activeCamera = replayCamera;
    replayCamera.position.copy(frame.position);
    replayCamera.lookAt(frame.look);
    if (frame.reachedContact) deliverContact();
    replayFinished = frame.finished;
  } else {
    if (mode === 'won' || mode === 'lost') terminalAge = Math.min(1.5, terminalAge + dt);
    const weight = mode === 'playing' ? accumulator / STEP : 1;
    const tick = THREE.MathUtils.lerp(previous.tick, snapshot.tick, weight);
    if (tick !== snapshot.tick) visible = { ...snapshot, tick };
    actorFrame = livePoses(visible);
    setPlayerCamera(snapshot.player, previous.player, weight, dt);
  }

  const previewEnabled = !touchMode || cindersPicker?.hidden === false;
  const target = mode === 'playing' && previewEnabled && snapshot.player.cinders > 0 && snapshot.blinkTarget;
  landing.visible = Boolean(target);
  ledgeCue.visible = false;
  if (target) {
    landingMaterial.opacity = touchMode ? 0.88 : 0.48;
    landing.position.set(target.x, target.y + 0.035, target.z);
    landingTip.rotation.y = Math.atan2(camera.position.x - target.x, camera.position.z - target.z);
    if (target.y - snapshot.player.y >= 0.6 && placeLedgeCue(target, visible.tick)) {
      const size = 40 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(1, canvas.clientHeight);
      ledgeCue.scale.set(size, size, 1);
      ledgeCue.visible = true;
    }
  }

  const viewDt = mode === 'paused' ? 0 : dt;
  world.update(visible, viewDt);
  actors.update(actorFrame, viewDt);
  hud.update(snapshot, dt, mode);
  audio.update(snapshot, dt, mode);
  renderer.clear();
  renderer.render(scene, activeCamera);
  if (!cinematic) {
    weapons.update(snapshot, viewDt);
    renderer.clearDepth();
    renderer.render(weaponScene, weaponCamera);
  }

  if (replayFinished) finishReplay();
}

function frame(time) {
  const dt = lastTime === null ? 0 : Math.min(MAX_STEPS * STEP, (time - lastTime) / 1000);
  lastTime = time;
  if (mode === 'playing') advanceLive(dt);
  drawFrame(dt);
  request = requestAnimationFrame(frame);
}

function resize() {
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.setSize(width, height, false);
  for (const lens of [camera, replayCamera, weaponCamera]) {
    lens.aspect = width / height;
    lens.updateProjectionMatrix();
  }
}

function dispose(event) {
  if (event.persisted) return;
  cancelAnimationFrame(request);
  window.removeEventListener('resize', resize);
  window.removeEventListener('pagehide', dispose);
  input.dispose();
  hud.dispose();
  audio.dispose();
  world.dispose();
  actors.dispose();
  weapons.dispose();
  landingRing.geometry.dispose();
  landingTip.geometry.dispose();
  landingMaterial.dispose();
  ledgeCue.material.dispose();
  ledgeTexture.dispose();
  renderer.dispose();
}

resize();
setPlayerCamera(snapshot.player, snapshot.player, 1, 1);
drawFrame(0);
window.addEventListener('resize', resize);
window.addEventListener('pagehide', dispose);
request = requestAnimationFrame(frame);
