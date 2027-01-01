import * as T from 'three';
import { actionAt, blankRun, junctionAt, modeAt, sectionAt, step, passages } from './route.js';
import { createWorld } from './world.js';
import { createNotebook } from './notebook.js';

const $ = id => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);
$('controls').textContent = touch
  ? 'Left thumb to move. Drag to look. Tap Map to sketch the cave.'
  : 'WASD to move · mouse to look · E to interact · M for map · L for headlamp';

const stage = $('stage');
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: !touch, powerPreference: 'high-performance' });
} catch (error) {
  $('controls').textContent = 'This cave needs a browser with WebGL 2 enabled.';
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.2 : 1.65));
stage.append(renderer.domElement);
const canvas = renderer.domElement;
const scene = new T.Scene();
scene.background = new T.Color(0x151d27);
const camera = new T.PerspectiveCamera(69, 1, .035, 130);
scene.add(camera);
const world = createWorld(scene, camera);
const gaze = new T.Vector3();
const fixed = 1 / 60;
let run = blankRun();
let active = false;
let yaw = 0, pitch = -.09, lamp = true;
let moveX = 0, moveY = 0, use = false;
let aimFinger = null, stickFinger = null, lastX = 0, lastY = 0;
const keys = new Set();
const eye = { y: 1.56, x: 0 };
const notebook = createNotebook({
  panel: $('notebook'), canvas: $('sketch'), close: $('map-close'), pencil: $('pencil'),
  flooded: $('water-pencil'), undo: $('undo'), notes: $('map-notes'),
});

function resize() {
  const width = stage.clientWidth, height = stage.clientHeight;
  camera.aspect = width / height;
  camera.fov = camera.aspect < 1 ? 83 : 63;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  world.resize(height * renderer.getPixelRatio(), camera.fov);
}
window.addEventListener('resize', resize);
resize();

function lock() {
  if (!touch && canvas.requestPointerLock) {
    try { canvas.requestPointerLock()?.catch(() => {}); } catch { /* Drag look remains available. */ }
  }
}
$('start').addEventListener('click', () => {
  active = true;
  $('intro').hidden = true;
  $('hud').hidden = false;
  lock();
});
$('action').addEventListener('click', () => { use = true; });
function toggleLamp() {
  lamp = !lamp;
  $('lamp').setAttribute('aria-pressed', String(lamp));
}
$('lamp').addEventListener('click', toggleLamp);
$('map').addEventListener('click', openMap);
function openMap() {
  if (!active || notebook.open) return;
  clearInput();
  document.exitPointerLock?.();
  notebook.showModal();
}
notebook.addEventListener('close', clearInput);

window.addEventListener('keydown', event => {
  if (!active) return;
  const { code } = event;
  if (notebook.open) return;
  if (!event.repeat && code === 'KeyM') {
    openMap();
    return;
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) event.preventDefault();
  keys.add(code);
  if (!event.repeat && ['KeyE', 'Space', 'KeyC'].includes(code)) use = true;
  if (!event.repeat && code === 'KeyL') toggleLamp();
});
window.addEventListener('keyup', event => keys.delete(event.code));
function clearInput() {
  keys.clear();
  use = false;
  moveX = 0;
  moveY = 0;
  aimFinger = null;
  stickFinger = null;
  $('stick').firstElementChild.style.translate = '';
}
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });

function look(dx, dy, sensitivity) {
  yaw -= dx * sensitivity;
  pitch = T.MathUtils.clamp(pitch - dy * sensitivity, -1.32, 1.28);
}
document.addEventListener('mousemove', event => {
  if (active && document.pointerLockElement === canvas) look(event.movementX, event.movementY, .0025);
});
canvas.addEventListener('pointerdown', event => {
  if (!active || aimFinger !== null || document.pointerLockElement === canvas) return;
  aimFinger = event.pointerId;
  lastX = event.clientX;
  lastY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('dblclick', lock);
canvas.addEventListener('pointermove', event => {
  if (aimFinger !== event.pointerId || document.pointerLockElement === canvas) return;
  look(event.clientX - lastX, event.clientY - lastY, touch ? .005 : .003);
  lastX = event.clientX;
  lastY = event.clientY;
});
canvas.addEventListener('lostpointercapture', event => {
  if (aimFinger === event.pointerId) aimFinger = null;
});

const stick = $('stick');
function updateStick(event) {
  if (stickFinger !== event.pointerId) return;
  const rect = stick.getBoundingClientRect();
  const x = (event.clientX - rect.left - rect.width / 2) / 34;
  const y = (event.clientY - rect.top - rect.height / 2) / 34;
  const magnitude = Math.max(1, Math.hypot(x, y));
  moveX = x / magnitude;
  moveY = -y / magnitude;
  stick.firstElementChild.style.translate = `${moveX * 28}px ${-moveY * 28}px`;
}
stick.addEventListener('pointerdown', event => {
  if (stickFinger !== null) return;
  stickFinger = event.pointerId;
  stick.setPointerCapture(stickFinger);
  updateStick(event);
});
stick.addEventListener('pointermove', updateStick);
stick.addEventListener('lostpointercapture', event => {
  if (stickFinger !== event.pointerId) return;
  stickFinger = null;
  moveX = 0;
  moveY = 0;
  stick.firstElementChild.style.translate = '';
});

function direction(positive, negative) {
  return Number(keys.has(positive)) - Number(keys.has(negative));
}
function simulate() {
  yaw += direction('ArrowLeft', 'ArrowRight') * fixed * 1.6;
  pitch = T.MathUtils.clamp(pitch + direction('ArrowUp', 'ArrowDown') * fixed * 1.3, -1.32, 1.28);
  let forward = T.MathUtils.clamp(direction('KeyW', 'KeyS') + moveY, -1, 1);
  let right = T.MathUtils.clamp(direction('KeyD', 'KeyA') + moveX, -1, 1);
  const diagonal = Math.max(1, Math.hypot(forward, right));
  forward /= diagonal;
  right /= diagonal;
  const reset = use && (run.failed || run.finished);
  const junction = use ? junctionAt(run) : null;
  run = step(run, { yaw, pitch, forward, right, action: use }, fixed);
  use = false;
  if (junction && run.path === junction.path) {
    const dz = junction.reverse ? -1.3 : 1.3;
    yaw = Math.atan2(sectionAt(run.z + dz, run.path).x - sectionAt(run.z, run.path).x, dz);
    pitch = -.09;
  }
  if (reset) {
    yaw = 0;
    pitch = -.09;
    eye.y = sectionAt(run.z, run.path).floor + 1.56;
  }
  return Math.hypot(forward, right) > .12 && !run.failed && !run.finished;
}

function location(z) {
  if (z < 9) return 'The Mouth';
  if (z < 18) return 'The Fold';
  if (z < 33) return 'The Drop';
  if (z < 43.5) return 'Living Vault';
  if (z < 50) return 'Broken Shelf';
  if (z < 70) return 'The Sump';
  return 'Sunwell';
}

function hint(mode, action) {
  if (run.finished) return 'Sunwell reached';
  if (run.failed) return 'Out of air';
  if (mode === 'rappel') return touch ? 'Push and pull to control the descent' : 'W to descend · S to climb';
  if (mode === 'ladder') return touch ? 'Push forward to climb' : 'W to climb · S to descend';
  if (mode === 'dive') return 'Follow the line. Look up or down to steer.';
  if (mode === 'swim') return 'The tunnel continues below the surface';
  const junction = junctionAt(run);
  if (junction?.side) return `A passage opens to the ${junction.side}`;
  if (junction) return 'Another passage joins here';
  if (run.path !== 'main') {
    if (action === 'Crouch') return 'The rock closes down ahead';
    return '';
  }
  if (mode === 'squeeze' && run.z > 9 && run.z < 17.7) return 'Keep low through the Fold';
  if (run.z > 9 && run.z < 11 && action === 'Crouch') return 'The opening is too low to stand';
  if (run.z > 17 && mode === 'squeeze') return 'Room to stand';
  if (action === 'Clip to rope') return 'Rope rigged at the drop';
  if (action === 'Extend ladder') return 'The shelf is out of reach';
  if (run.z < 5) return 'Follow the tunnel down';
  if (run.z >= 70) return 'Follow the daylight';
  return '';
}

let last = performance.now(), elapsed = 0, accumulator = 0, moving = false;
function frame(now) {
  const dt = Math.min(.09, Math.max(0, (now - last) / 1000));
  last = now;
  elapsed += dt;
  if (active && !notebook.open) {
    accumulator += dt;
    while (accumulator >= fixed) {
      moving = simulate();
      accumulator -= fixed;
    }
  } else moving = false;
  render(dt, elapsed, moving);
}

function render(dt, time, moving) {
  const shape = sectionAt(run.z, run.path);
  const mode = modeAt(run);
  const wet = mode === 'swim' || mode === 'dive';
  const gear = mode === 'ladder' || mode === 'rappel';
  const height = mode === 'squeeze' ? .74 : mode === 'ladder' ? 1.04 : 1.57;
  const bob = moving && !wet ? Math.sin(time * (mode === 'squeeze' ? 7 : 9)) * .022 : 0;
  const targetY = wet ? run.swimY : Math.min(shape.floor + height + bob, shape.floor + shape.height - .23);
  const targetX = shape.x + run.offset + (mode === 'rappel' ? .48 : mode === 'ladder' ? .16 : 0);
  const blend = 1 - Math.exp(-dt * (wet ? 21 : 18));
  eye.x = T.MathUtils.lerp(eye.x, targetX, blend);
  eye.y = T.MathUtils.lerp(eye.y, targetY, blend);
  camera.position.set(eye.x, eye.y, run.z - (gear ? .42 : 0));
  gaze.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  camera.lookAt(gaze.add(camera.position));
  gaze.sub(camera.position);
  if (mode === 'squeeze') camera.rotateZ(.055 * (moving ? Math.sin(time * 4) + 1 : 1));
  world.update({ mode, run, time, lamp, moving });
  renderer.render(scene, camera);
  if (!active) return;
  const action = actionAt(run);
  const place = passages[run.path]?.name ?? location(run.z);
  const note = hint(mode, action);
  if ($('location').textContent !== place) $('location').textContent = place;
  $('depth').textContent = `${Math.max(0, Math.round(1.6 - eye.y))} m below entry`;
  if ($('brief').textContent !== note) $('brief').textContent = note;
  $('air').hidden = mode !== 'dive' && !run.failed;
  $('breath').value = run.air;
  $('action').hidden = !action;
  if ($('action').dataset.action !== action) {
    $('action').dataset.action = action;
    $('action').replaceChildren();
    if (!touch) {
      const key = document.createElement('kbd');
      key.textContent = 'E';
      $('action').append(key);
    }
    $('action').append(action);
  }
}

renderer.setAnimationLoop(frame);
$('start').disabled = false;
