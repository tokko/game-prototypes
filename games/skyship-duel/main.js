import * as THREE from 'three';
import { createSimulation } from './sim.js';
import { createLandscape } from './landscape.js';
import { createShips } from './ships.js';
import { createHud } from './hud.js';
import { createCombatAudio } from './combat-audio.js';
import { terrainHeight, weatherAt } from './world-model.js';

const world = document.getElementById('world');
const boot = document.getElementById('boot');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
world.append(renderer.domElement);
let graphicsLost = false;
renderer.domElement.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  graphicsLost = true;
  boot.textContent = 'Recovering the 3D view…';
  boot.hidden = false;
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  graphicsLost = false;
  boot.hidden = true;
});

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(49, 1, 2, 12000);
const simulation = createSimulation();
const landscape = createLandscape(scene);
const ships = createShips(scene);
let audio = createCombatAudio();
function handleAudio(action) {
  if (!audio) return;
  try {
    action(audio);
  } catch (error) {
    console.warn('Skyship audio could not continue.', error);
    audio = null;
  }
}
const hud = createHud(document.getElementById('quarterdeck'), order => {
  handleAudio(sound => {
    sound.unlock();
    if (order.type === 'restart') sound.reset();
  });
  simulation.command(order);
});
const { state } = simulation;

const windPositions = new THREE.BufferAttribute(new Float32Array(16 * 6 * 3), 3);
windPositions.setUsage(THREE.DynamicDrawUsage);
const windGeometry = new THREE.BufferGeometry().setAttribute('position', windPositions);
const windArrows = new THREE.LineSegments(windGeometry, new THREE.LineBasicMaterial({
  color: 0xc7f2eb, transparent: true, opacity: .50, depthWrite: false, fog: true,
}));
windArrows.frustumCulled = false;
scene.add(windArrows);

function showWind() {
  const { player, time } = state;
  const spacing = 148;
  const gx = Math.round(player.x / spacing) * spacing;
  const gz = Math.round(player.z / spacing) * spacing;
  let index = 0;
  for (let iz = -2; iz <= 1; iz++) for (let ix = -2; ix <= 1; ix++) {
    const x = gx + (ix + .42) * spacing;
    const z = gz + (iz + .42) * spacing;
    const y = player.y + 18;
    const wind = weatherAt(x, y, z, time);
    if (wind.speed < 1 || terrainHeight(x, z) + 14 > y) continue;
    const dx = wind.vx / wind.speed;
    const dz = wind.vz / wind.speed;
    const length = 12 + wind.speed * 2.15;
    const tipX = x + dx * length;
    const tipY = y + wind.vy * 2.3;
    const tipZ = z + dz * length;
    const backX = tipX - dx * 5.5;
    const backZ = tipZ - dz * 5.5;
    windPositions.setXYZ(index++, x, y, z);
    windPositions.setXYZ(index++, tipX, tipY, tipZ);
    windPositions.setXYZ(index++, backX + dz * 3.3, tipY - 1.2, backZ - dx * 3.3);
    windPositions.setXYZ(index++, tipX, tipY, tipZ);
    windPositions.setXYZ(index++, backX - dz * 3.3, tipY - 1.2, backZ + dx * 3.3);
    windPositions.setXYZ(index++, tipX, tipY, tipZ);
  }
  windGeometry.setDrawRange(0, index);
  windPositions.needsUpdate = true;
}

function resize() {
  renderer.setSize(world.clientWidth, world.clientHeight, false);
  camera.aspect = world.clientWidth / Math.max(1, world.clientHeight);
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();

const wantedPosition = new THREE.Vector3();
const wantedFocus = new THREE.Vector3();
const focus = new THREE.Vector3();
const target = new THREE.Vector3();
let cameraSide = 1;
let cameraYaw = THREE.MathUtils.degToRad(state.player.heading);
let cameraOrbit = null;
let drag = null;
const canvas = renderer.domElement;
const cameraRight = new THREE.Vector3();
const cameraUp = new THREE.Vector3();

function takeCamera() {
  if (cameraOrbit) return cameraOrbit;
  const player = state.loss ? state[state.loss.actor] : state.player;
  const x = camera.position.x - player.x;
  const z = camera.position.z - player.z;
  const y = camera.position.y - player.y - 12;
  cameraOrbit = {
    yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)),
    distance: Math.hypot(x, y, z), offset: new THREE.Vector3(),
  };
  return cameraOrbit;
}

canvas.title = 'Drag to orbit · Right-drag or Shift-drag to pan · Scroll to zoom · Double-click to reset';
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 && event.button !== 2) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, pan: event.button === 2 || event.shiftKey };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  drag.x = event.clientX;
  drag.y = event.clientY;
  if (dx === 0 && dy === 0) return;
  const orbit = takeCamera();
  if (drag.pan) {
    const scale = orbit.distance * .0018;
    cameraRight.setFromMatrixColumn(camera.matrixWorld, 0);
    cameraUp.setFromMatrixColumn(camera.matrixWorld, 1);
    orbit.offset.addScaledVector(cameraRight, -dx * scale).addScaledVector(cameraUp, dy * scale).clampLength(0, 180);
  } else {
    orbit.yaw -= dx * .006;
    orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * .006, -.40, 1.29);
  }
});
canvas.addEventListener('lostpointercapture', () => { drag = null; });
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  const orbit = takeCamera();
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
  orbit.distance = THREE.MathUtils.clamp(orbit.distance * Math.exp(delta * .0011), 37, 460);
}, { passive: false });
canvas.addEventListener('dblclick', () => { cameraOrbit = null; });
window.addEventListener('keydown', event => {
  if (event.code === 'KeyF' && !event.ctrlKey && !event.metaKey && !event.altKey) cameraOrbit = null;
});

function updateCamera(dt, snap) {
  const { player, rival, rivalVisible, loss } = state;
  const subject = loss ? state[loss.actor] : player;
  if (cameraOrbit && !snap) {
    const { yaw, pitch, distance, offset } = cameraOrbit;
    focus.set(subject.x, subject.y + 12, subject.z).add(offset);
    const horizontal = Math.cos(pitch) * distance;
    wantedPosition.set(focus.x + Math.sin(yaw) * horizontal, focus.y + Math.sin(pitch) * distance, focus.z + Math.cos(yaw) * horizontal);
    wantedPosition.y = Math.max(wantedPosition.y, terrainHeight(wantedPosition.x, wantedPosition.z) + 8);
    camera.position.lerp(wantedPosition, 1 - Math.exp(-dt * 16));
    camera.fov += (47 - camera.fov) * (1 - Math.exp(-dt * 8));
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return;
  }
  if (snap) cameraOrbit = null;
  if (loss) {
    const heading = subject.heading * Math.PI / 180;
    const cx = subject.x - Math.sin(heading) * 127 + Math.cos(heading) * 86;
    const cz = subject.z + Math.cos(heading) * 127 + Math.sin(heading) * 86;
    const height = terrainHeight(cx, cz) + 21;
    wantedPosition.set(cx, Math.max(subject.y + 33, height), cz);
    camera.position.lerp(wantedPosition, 1 - Math.exp(-dt * 3.5));
    camera.position.y = Math.max(camera.position.y, terrainHeight(camera.position.x, camera.position.z) + 21);
    wantedFocus.set(subject.x, subject.y + (loss.crashed ? 17 : 4), subject.z);
    focus.lerp(wantedFocus, 1 - Math.exp(-dt * 4));
    camera.fov += (47 - camera.fov) * (1 - Math.exp(-dt * 3));
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return;
  }
  const heading = THREE.MathUtils.degToRad(player.heading);
  const headingChange = heading - cameraYaw;
  const rotation = Math.atan2(Math.sin(headingChange), Math.cos(headingChange));
  cameraYaw = snap ? heading : cameraYaw + rotation * (1 - Math.exp(-dt * 1.15));
  const fx = Math.sin(cameraYaw);
  const fz = -Math.cos(cameraYaw);
  const rx = -fz;
  const rz = fx;
  const dx = rival.x - player.x;
  const dz = rival.z - player.z;
  const lateral = dx * rx + dz * rz;
  const distance = Math.hypot(dx, dz);
  const opponentInView = rivalVisible && distance < 820;

  if (opponentInView && Math.abs(lateral) > 80) cameraSide = Math.sign(lateral);
  const shoulder = cameraSide * 38;
  const behind = 108 + (camera.aspect < 1.35 ? 46 : 0);
  const cx = player.x - fx * behind + rx * shoulder;
  const cz = player.z - fz * behind + rz * shoulder;
  wantedPosition.set(cx, Math.max(player.y + 38, terrainHeight(cx, cz) + 28), cz);

  if (snap) {
    camera.position.copy(wantedPosition);
  } else {
    camera.position.lerp(wantedPosition, 1 - Math.exp(-dt * 4.4));
  }

  // Frame the active gun row from its own side, then open the view enough to keep the rival visible.
  const position = camera.position;
  const playerBearing = Math.atan2(player.x - position.x, position.z - player.z);
  const rivalBearing = Math.atan2(rival.x - position.x, position.z - rival.z);
  const between = rivalBearing - playerBearing;
  const separation = opponentInView ? Math.atan2(Math.sin(between), Math.cos(between)) : 0;
  const aim = playerBearing + separation * .51;
  const horizontalFov = Math.max(.64, Math.min(1.10, Math.abs(separation) * .65 + .19));
  const viewFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(horizontalFov) / camera.aspect)), 48, 76);
  const pitch = Math.atan2(player.y - position.y, Math.hypot(player.x - position.x, player.z - position.z)) + .115;
  wantedFocus.set(position.x + Math.sin(aim) * 170, position.y + Math.tan(pitch) * 170, position.z - Math.cos(aim) * 170);
  if (snap) {
    focus.copy(wantedFocus);
    camera.fov = viewFov;
  } else {
    focus.lerp(wantedFocus, 1 - Math.exp(-dt * 5.0));
    camera.fov += (viewFov - camera.fov) * (1 - Math.exp(-dt * 3.0));
  }
  camera.lookAt(focus);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

function shotAnchor() {
  if (!state.rivalVisible) return null;
  const { rival } = state;
  target.set(rival.x, rival.y + 31, rival.z).project(camera);
  if (target.z < -1 || target.z > 1 || Math.abs(target.x) > 1 || Math.abs(target.y) > 1) return null;
  return { x: (target.x + 1) * world.clientWidth * .5, y: (1 - target.y) * world.clientHeight * .5 };
}

const fixedStep = 1 / 60;
let accumulator = 0;
let previous = performance.now();
let previousPhase = state.phase;
let slowFrames = 0;

function render(dt, snap = false) {
  if (state.phase === 'falling' && previousPhase !== 'falling') cameraOrbit = null;
  updateCamera(dt, snap);
  landscape.update(state, dt, camera);
  showWind();
  const events = state.events.splice(0);
  ships.update(state, events, dt, camera);
  if (events.length) handleAudio(sound => sound.play(events, state.player, camera));
  hud.update(state, { target: shotAnchor() });
  renderer.render(scene, camera);
}

function frame(now) {
  const elapsed = (now - previous) / 1000;
  previous = now;
  if (graphicsLost || document.hidden) {
    requestAnimationFrame(frame);
    return;
  }
  slowFrames = Math.max(0, slowFrames + (elapsed > .043 ? 1 : -2));
  if (slowFrames >= 6 && renderer.getPixelRatio() > .57) {
    renderer.setPixelRatio(Math.max(.57, renderer.getPixelRatio() * .82));
    slowFrames = 0;
  }
  const dt = Math.min(.18, elapsed);
  accumulator += dt;
  while (accumulator >= fixedStep) {
    simulation.step(fixedStep);
    accumulator -= fixedStep;
  }
  const reset = state.phase === 'ready' && previousPhase !== 'ready';
  render(dt, reset);
  previousPhase = state.phase;
  requestAnimationFrame(frame);
}

render(0, true);
boot.hidden = true;
requestAnimationFrame(frame);
