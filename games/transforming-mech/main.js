import * as T from 'three';
import { createSimulation, DT, MACH_ONE, heightAt, roadX } from './simulation.js';
import { createMech } from './mech.js';
import { createWorld } from './world.js';

const byId = id => document.getElementById(id);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(61, 1, .34, 9600);
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
document.body.prepend(renderer.domElement);
const world = createWorld(scene);
const mech = createMech(scene);
const v = (x, y, z) => new T.Vector3(x, y, z);
const lerp = T.MathUtils.lerp;
function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.1));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const soundFile = name => new URL('./assets/' + name + '.ogg', import.meta.url).href;
const engine = new Audio(soundFile('engine'));
engine.loop = true;
engine.preservesPitch = false;
let audioOn = false;
function play(name, volume, rate = 1) {
  if (!audioOn) return;
  const clip = new Audio(soundFile(name));
  clip.volume = volume;
  clip.preservesPitch = false;
  clip.playbackRate = rate;
  clip.play().catch(() => {});
}
const smoke = new T.TextureLoader().load(new URL('./assets/puff.png', import.meta.url).href);
smoke.colorSpace = T.SRGBColorSpace;
const effects = [];
const missileViews = new Map();
const missileGeometry = new T.SphereGeometry(1.05, 8, 6);
const missileMaterial = new T.MeshBasicMaterial({ color: 0xffd294 });

function showMissiles(missiles, now) {
  const live = new Set();
  for (const m of missiles) {
    live.add(m.id);
    let view = missileViews.get(m.id);
    if (!view) {
      const mesh = new T.Mesh(missileGeometry, missileMaterial);
      scene.add(mesh);
      view = { mesh, nextSmoke: 0 };
      missileViews.set(m.id, view);
    }
    view.mesh.position.set(m.x, m.y, m.z);
    if (now >= view.nextSmoke) {
      view.nextSmoke = now + .06;
      puff(m.x, m.y, m.z, 0xd7e3ec, 2.3, 0, 0, 0, .48);
    }
  }
  for (const [id, view] of missileViews) {
    if (live.has(id)) continue;
    scene.remove(view.mesh);
    missileViews.delete(id);
  }
}
function puff(x, y, z, color, size, vx, vy, vz, life) {
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: smoke, color, transparent: true, depthWrite: false, opacity: .63 }));
  sprite.position.set(x, y, z);
  sprite.scale.setScalar(size);
  scene.add(sprite);
  effects.push({ mesh: sprite, life, max: life, velocity: v(vx, vy, vz), size });
}
function pulse(x, y, z, color, size, horizontal, yaw) {
  const geometry = new T.RingGeometry(.87, 1, 38);
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: true, depthWrite: false }));
  mesh.position.set(x, y, z);
  mesh.rotation.set(horizontal ? -Math.PI / 2 : 0, horizontal ? 0 : -yaw, 0);
  scene.add(mesh);
  effects.push({ mesh, life: .54, max: .54, velocity: v(0, 0, 0), size, disposable: true });
}
let recoil = 0, shake = 0, nextWash = 0, nextVapor = 0;
let weaponMessage = '', weaponMessageUntil = 0;
function react(event, p) {
  const { type, x, y, z } = event;
  if (type === 'fire') {
    recoil = event.weapon === 'cannon' ? 1 : .45;
    play(event.weapon, event.weapon === 'rotary' ? .19 : .38);
    if (event.weapon !== 'rotary') {
      weaponMessage = event.weapon === 'cannon' ? 'Cannon fired' : 'Missile away';
      weaponMessageUntil = performance.now() / 1000 + 1.15;
    }
    if (event.end) {
      const material = new T.LineBasicMaterial({ color: 0xffb657, transparent: true });
      const geometry = new T.BufferGeometry().setFromPoints([v(x, y, z), v(event.end.x, event.end.y, event.end.z)]);
      const mesh = new T.Line(geometry, material);
      scene.add(mesh);
      effects.push({ mesh, life: .12, max: .12, velocity: v(0, 0, 0), disposable: true });
    }
    puff(x, y, z, 0xfed2a4, 2.4, 0, .8, 0, .22);
  } else if (type === 'weapon-blocked') {
    weaponMessage = event.reason;
    weaponMessageUntil = performance.now() / 1000 + 1.15;
  } else if (type === 'missile-hit') {
    play('clack', .32);
    puff(x, y, z, 0xf8c07a, 6, 0, 1, 0, .5);
  } else if (type === 'mach') {
    shake = .7;
    play('boom', .47, 1.28);
    pulse(x, y, z, 0xe3f4ff, 31, false, p.yaw);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      puff(x, y + Math.sin(a) * 4, z, 0xe5f2fb, 6, Math.cos(a) * 17, Math.sin(a) * 14, 0, .57);
    }
  } else if (type === 'impact' || type === 'destroy') {
    if (event.kind === 'infantry') {
      puff(x, y, z, 0xcbb59a, 1.3, 0, .6, 0, .38);
      return;
    }
    const landing = type === 'impact';
    const strength = landing ? Math.min(1.7, event.power / 38) : .42;
    if (landing) { shake = strength; play('clack', .48, .68); }
    play('boom', landing ? .64 : .43, landing ? .78 : 1);
    pulse(x, y + .34, z, landing ? 0xb9a391 : 0xffaf73, 15 + strength * 8, landing, p.yaw);
    for (let i = 0; i < 11; i++) {
      const a = i * Math.PI * 2 / 11;
      puff(x + Math.cos(a) * 2, y + .55, z + Math.sin(a) * 2, landing ? 0xcbb59a : 0xa28469,
        3.8, Math.cos(a) * (8 + strength * 9), 2 + strength, Math.sin(a) * (8 + strength * 9), 1.05);
    }
  } else {
    play('clack', .25, type === 'lift' ? .84 : 1);
  }
}
function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life -= dt;
    if (e.life <= 0) {
      scene.remove(e.mesh);
      e.mesh.material.dispose();
      if (e.disposable) e.mesh.geometry.dispose();
      effects.splice(i, 1);
      continue;
    }
    e.mesh.position.addScaledVector(e.velocity, dt);
    const t = e.life / e.max;
    e.mesh.material.opacity = .76 * t;
    if (e.size) e.mesh.scale.setScalar(e.size * (e.disposable ? .24 + (1 - t) : 1 + (1 - t) * 1.6));
  }
}

let simulation = createSimulation();
let active = false;
let modeRequest, weaponRequest;
let mouseYaw = 0, mousePitch = 0;
let cursorX = 0, cursorY = 0;
let accumulator = 0;
let previous = performance.now() / 1000;
const keys = new Set();
const modes = { Digit1: 'jet', Digit2: 'vtol', Digit3: 'walker' };
const mouseWeapons = { 1: 'cannon', 2: 'missile' };
const blockKeys = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
window.addEventListener('keydown', e => {
  if (!active && e.code === 'Enter') { start(); return; }
  if (!active) return;
  if (blockKeys.has(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (modes[e.code]) modeRequest = modes[e.code];
  if (e.code === 'KeyR') start();
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
  mouseYaw = mousePitch = 0;
  cursorX = cursorY = 0;
  modeRequest = weaponRequest = undefined;
});
const canvas = renderer.domElement;
function captureMouse() {
  if (document.pointerLockElement === canvas || !canvas.requestPointerLock) return;
  try { canvas.requestPointerLock()?.catch(() => {}); } catch { /* Relative motion still works over the canvas. */ }
}
document.addEventListener('pointerlockchange', () => {
  mouseYaw = mousePitch = 0;
  cursorX = cursorY = 0;
  if (document.pointerLockElement !== canvas) keys.delete('Mouse');
  byId('mouseStatus').hidden = document.pointerLockElement === canvas;
});
document.addEventListener('mousemove', e => {
  if (!active) return;
  if (document.pointerLockElement === canvas) {
    mouseYaw = T.MathUtils.clamp(mouseYaw + e.movementX * .0032, -.8, .8);
    mousePitch = T.MathUtils.clamp(mousePitch - e.movementY * .0028, -.65, .65);
  } else if (e.target === canvas) {
    const deadZone = value => Math.sign(value) * T.MathUtils.smoothstep(Math.abs(value), .09, .81);
    cursorX = deadZone(2 * e.clientX / innerWidth - 1);
    cursorY = deadZone(1 - 2 * e.clientY / innerHeight);
  }
});
canvas.addEventListener('pointerleave', () => { cursorX = cursorY = 0; });
document.addEventListener('mousedown', e => {
  if (!active || (e.target !== canvas && document.pointerLockElement !== canvas)) return;
  if (e.button === 0) {
    captureMouse();
    keys.add('Mouse');
  } else if (mouseWeapons[e.button]) {
    e.preventDefault();
    weaponRequest = mouseWeapons[e.button];
  }
});
document.addEventListener('contextmenu', e => {
  if (active && (e.target === canvas || document.pointerLockElement === canvas)) e.preventDefault();
});
canvas.addEventListener('auxclick', e => {
  if (active && mouseWeapons[e.button]) e.preventDefault();
});
window.addEventListener('mouseup', e => { if (e.button === 0) keys.delete('Mouse'); });
function start() {
  simulation = createSimulation();
  active = true;
  audioOn = true;
  engine.volume = .035;
  engine.play().catch(() => {});
  keys.clear();
  mouseYaw = mousePitch = 0;
  cursorX = cursorY = 0;
  modeRequest = weaponRequest = undefined;
  recoil = shake = nextWash = nextVapor = accumulator = 0;
  weaponMessage = '';
  weaponMessageUntil = 0;
  showMissiles([], 0);
  updateEffects(Infinity);
  camera.position.set(0, 11, 19);
  byId('overlay').hidden = true;
}
byId('start').addEventListener('click', () => { start(); captureMouse(); });
const held = (...codes) => Number(codes.some(code => keys.has(code)));
function input() {
  const yaw = mouseYaw * .42, pitch = mousePitch * .42;
  mouseYaw -= yaw;
  mousePitch -= pitch;
  return {
    mode: modeRequest, weapon: weaponRequest, fire: held('KeyJ', 'Mouse'),
    lookYaw: yaw + (cursorX + held('ArrowRight') - held('ArrowLeft')) * 1.18 * DT,
    lookPitch: pitch + (cursorY + held('ArrowUp') - held('ArrowDown')) * .84 * DT,
    lateral: held('KeyD') - held('KeyA'),
    move: held('KeyW') - held('KeyS'),
    vertical: held('Space') - held('KeyC'),
    boost: held('ShiftLeft', 'ShiftRight'),
  };
}
function showHUD(s, p, now) {
  const speed = Math.hypot(p.vx, p.vy, p.vz), height = Math.max(0, p.y - heightAt(p.x, p.z));
  const modeName = { lift: 'Lifting off', launch: 'Vectoring to jet', brake: 'Braking to VTOL', deploy: 'Deploying walker' };
  byId('mode').textContent = p.transition?.kind === 'brake' && p.transition.queue ? 'Braking · Walker queued'
    : modeName[p.transition?.kind] || (p.afterburner ? 'Jet · Afterburner' : p.mode === 'vtol' ? 'VTOL gunship' : p.mode);
  byId('speed').innerHTML = Math.round(speed) + ' <small>m/s' + (p.mach ? ' · MACH ' + (speed / MACH_ONE).toFixed(2) : '') + '</small>';
  const radar = p.y < 17 && s.time < 8 ? 'Standby' : s.radar > .68 ? 'Exposed' : s.radar > .14 ? 'Scanning' : 'Masked';
  byId('detail').textContent = Math.round(height) + ' m AGL  ·  Hull ' + Math.max(0, Math.ceil(p.hull)) + '%  ·  ' + radar;
  const air = s.enemies.filter(e => e.kind === 'air' && e.hp);
  const ground = s.enemies.filter(e => e.kind !== 'air' && e.hp);
  const orders = s.time < 8 && p.mode === 'walker' && !p.transition ? 'Press 1 to take off. Hold Shift to go supersonic.'
    : air.length ? 'Clear the enemy wing · ' + air.length + ' remaining'
      : !s.convoy.secured ? 'Land beside the convoy in walker mode.'
        : ground.length ? 'Clear the blockade · ' + ground.filter(e => e.kind === 'tank').length + ' tanks / '
          + ground.filter(e => e.kind === 'infantry').length + ' infantry'
          : 'Escort the convoy to extraction.';
  byId('orders').textContent = orders;
  byId('weaponStatus').textContent = now < weaponMessageUntil ? weaponMessage : '';
  const target = s.enemies.find(e => e.id === s.target && e.hp);
  const convoy = { ...s.convoy, y: heightAt(s.convoy.x, s.convoy.z) + 10 };
  const nearest = group => group.reduce((a, b) => Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b);
  const atBlockade = p.z < -3000;
  const hint = target || (air.length && !atBlockade ? nearest(air)
    : s.convoy.secured && ground.length ? nearest(ground) : air.length && s.convoy.secured ? nearest(air) : convoy);
  const point = v(hint.x, hint.y, hint.z);
  const inFront = point.clone().sub(camera.position).dot(camera.getWorldDirection(v(0, 0, 0))) > 0;
  point.project(camera);
  const pin = byId('waypoint');
  const distance = Math.round(Math.hypot(hint.x - p.x, hint.y - p.y, hint.z - p.z));
  pin.hidden = !active;
  pin.classList.toggle('lock', Boolean(target && s.lock >= 1));
  const label = { air: 'FIGHTER', tank: 'TANK', infantry: 'INFANTRY' }[hint.kind] || 'CONVOY';
  const lockLabel = target ? s.lock >= 1 ? 'LOCK · ' : 'ACQUIRE ' + Math.floor(s.lock * 100) + '% · ' : '';
  pin.textContent = lockLabel + label + '  ' + distance + ' m' + (inFront ? '' : ' · BEHIND');
  pin.style.left = (T.MathUtils.clamp(inFront ? point.x : -point.x, -.86, .86) * 50 + 50) + '%';
  pin.style.top = (T.MathUtils.clamp(inFront ? -point.y : .52, -.7, .72) * 50 + 50) + '%';
  const aim = v(p.x + Math.sin(p.yaw) * Math.cos(p.pitch) * 360, p.y + Math.sin(p.pitch) * 360,
    p.z - Math.cos(p.yaw) * Math.cos(p.pitch) * 360).project(camera);
  const reticle = byId('aim');
  reticle.style.left = (T.MathUtils.clamp(aim.x, -.9, .9) * 50 + 50) + '%';
  reticle.style.top = (T.MathUtils.clamp(-aim.y, -.85, .85) * 50 + 50) + '%';
}

camera.position.set(0, 11, 19);
function frame(ms) {
  const now = ms / 1000;
  const dt = Math.max(0, Math.min(.09, now - previous));
  previous = now;
  let state = simulation.snapshot();
  if (active) {
    accumulator += dt;
    while (accumulator >= DT) {
      const tickInput = input();
      const events = simulation.step(tickInput);
      state = simulation.snapshot();
      modeRequest = weaponRequest = undefined;
      events.forEach(event => react(event, state.player));
      accumulator -= DT;
    }
  }
  const p = state.player, speed = Math.hypot(p.vx, p.vy, p.vz);
  const yGround = heightAt(p.x, p.z);
  const clearance = p.y - yGround;
  const wash = p.mode === 'vtol' || p.transition?.kind === 'lift' || p.transition?.kind === 'deploy';
  if (active && wash && clearance < 32 && now > nextWash) {
    nextWash = now + .095;
    for (const sign of [-1, 1]) puff(p.x + sign * 2.9, yGround + .8, p.z, 0xb7b6a4, 4.5, sign * 9, 1.8, 0, .61);
  }
  if (active && p.mach && now > nextVapor) {
    nextVapor = now + .056;
    for (const side of [-1, 1]) {
      const x = p.x + side * Math.cos(p.yaw) * 5, z = p.z + side * Math.sin(p.yaw) * 5;
      puff(x, p.y, z, 0xc5d6e5, 1.4, p.vx * .27, p.vy * .27, p.vz * .27, .33);
    }
  }
  if (audioOn) {
    engine.volume = active ? Math.min(.42, .035 + speed / 2200 + (wash || p.afterburner ? .09 : 0)) : .02;
    engine.playbackRate = .68 + Math.min(.85, speed / 440) + (wash || p.afterburner ? .18 : 0);
  }
  showMissiles(active && !state.outcome ? state.missiles : [], now);
  updateEffects(dt);
  recoil = Math.max(0, recoil - dt * 5.2);
  shake = Math.max(0, shake - dt * 5.5);
  mech.update(p, now, recoil);
  world.update(state);
  const flight = p.mode === 'jet' || p.transition?.kind === 'launch';
  const high = Math.min(1, speed / 515);
  const rear = flight ? 23 + high * 11 : p.mode === 'walker' ? 16 : 21;
  const above = flight ? 7 + high * 3 : p.mode === 'walker' ? 5.4 : 7.5;
  const forward = v(Math.sin(p.yaw), 0, -Math.cos(p.yaw));
  const pitchOffset = Math.sin(p.pitch) * rear * (flight ? .62 : .28);
  const wanted = v(p.x, p.y + above - pitchOffset, p.z).addScaledVector(forward, -rear);
  wanted.y = Math.max(wanted.y, heightAt(wanted.x, wanted.z) + 2.5);
  camera.position.lerp(wanted, 1 - Math.exp(-dt * (flight ? 10 : 9)));
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 2.5);
  camera.position.y += Math.sin(now * 87) * shake * .13;
  const cameraBank = Math.sin(p.roll) * .19;
  camera.up.set(Math.cos(p.yaw) * cameraBank, 1, Math.sin(p.yaw) * cameraBank);
  const craftDirection = v(p.x, p.y + 1, p.z).sub(camera.position).normalize();
  const aimDirection = v(p.x, p.y + Math.tan(p.pitch) * 250, p.z).addScaledVector(forward, 250)
    .sub(camera.position).normalize();
  camera.lookAt(craftDirection.lerp(aimDirection, .55).normalize().add(camera.position));
  camera.fov = lerp(camera.fov, 63 + high * 16, 1 - Math.exp(-dt * 4));
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  showHUD(state, p, now);
  if (active && state.outcome) {
    active = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    byId('title').textContent = state.outcome === 'rescued' ? 'Convoy rescued' : 'Sortie lost';
    byId('briefing').textContent = state.outcome === 'rescued' ? 'The convoy made it through the pass.' : 'The convoy needs another pass.';
    byId('start').textContent = 'Fly again';
    byId('overlay').hidden = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
