import * as THREE from 'three';
import { FIXED_DT, createSimulation } from './sim/index.js';
import { createActorView } from './render/actors.js';
import { createWorldView } from './render/world.js';
import { createInput } from './input.js';
import { createUi } from './ui.js';

const host = document.getElementById('world');
const inputSurface = document.getElementById('input-surface');
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-30, 30, 17, -17, 0.1, 180);
const target = new THREE.Vector3();
const view = new THREE.Vector3(1, Math.SQRT2, 1).normalize();
let renderer;
let simulation;
let world;
let actors;
let input;
let previousTime = 0;
let accumulator = 0;
let lastSnapshot = null;
let stopped = false;

function fitCamera(layout) {
  const centerX = (layout.bounds.minX + layout.bounds.maxX) * 0.5;
  const centerZ = (layout.bounds.minZ + layout.bounds.maxZ) * 0.5;
  target.set(centerX, 1.13, centerZ);
  camera.aspect = window.innerWidth / window.innerHeight;
  const viewWidth = Math.max(8.5 * camera.aspect, 12);
  const height = viewWidth / camera.aspect;
  camera.top = height / 2;
  camera.bottom = -height / 2;
  camera.left = -height * camera.aspect / 2;
  camera.right = height * camera.aspect / 2;
  camera.position.copy(target).addScaledVector(view, 18);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
}

function resetEncounter() {
  input?.close();
  world?.dispose();
  actors?.dispose();
  simulation = createSimulation({ seed: 1 });
  const layout = simulation.getLayout();
  fitCamera(layout);
  world = createWorldView({ scene, layout });
  actors = createActorView({ scene });
  input = createInput({ canvas: inputSurface, camera, ui });
  lastSnapshot = simulation.getSnapshot();
  accumulator = 0;
  previousTime = performance.now();
  ui.update(lastSnapshot);
  world.update(lastSnapshot, 0);
  actors.update(lastSnapshot, 0);
}

const ui = createUi(resetEncounter);
renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.domElement.setAttribute('aria-hidden', 'true');
host.appendChild(renderer.domElement);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (simulation) fitCamera(simulation.getLayout());
}
window.addEventListener('resize', resize);

function frame(now) {
  if (stopped) return;
  const elapsed = Math.min(0.12, Math.max(0, (now - previousTime) / 1000));
  previousTime = now;
  accumulator = Math.min(accumulator + elapsed, FIXED_DT * 7);
  const events = [];
  let steps = 0;
  while (accumulator >= FIXED_DT && steps < 7) {
    const result = simulation.step(input.commands());
    lastSnapshot = result.snapshot;
    events.push(...result.events);
    accumulator -= FIXED_DT;
    steps += 1;
  }
  const dt = Math.min(elapsed, 0.05);
  if (events.length) {
    world.handleEvents(events);
    actors.handleEvents(events);
    ui.handleEvents(events);
  }
  const preview = input.preview(simulation);
  world.setWallPreview(preview);
  ui.setPreview(preview);
  world.update(lastSnapshot, dt);
  actors.update(lastSnapshot, dt);
  ui.update(lastSnapshot);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

resetEncounter();
requestAnimationFrame(now => {
  previousTime = now;
  requestAnimationFrame(frame);
});

window.addEventListener('pagehide', () => {
  stopped = true;
  input?.close();
  window.removeEventListener('resize', resize);
  world?.dispose();
  actors?.dispose();
  renderer.dispose();
}, { once: true });
