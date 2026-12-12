import { createSimulation, ROLES, TICK } from './simulation.js?v=6';
import { createWorld } from './world.js?v=6';

const byId = id => document.getElementById(id);
const canvas = byId('view');
const overlay = byId('overlay');
const choices = byId('choices');
const activeOperator = byId('operator');
const objective = byId('objective');
const roster = byId('roster');
const warning = byId('warning');
const feedback = byId('feedback');
const prompt = byId('prompt');
const pulseLabel = byId('pulse');
const wash = byId('wash');
const controls = document.querySelector('.controls');
const held = new Set();
const edges = { fire: false, use: false, pulse: false, lookX: 0, lookY: 0 };
let simulation = createSimulation();
let snapshot = simulation.getSnapshot();
let world;
let menu = 'intro';
let ending = false;
let endedAt = 0;
let keyboardAim = false;
let accumulator = 0;

function clearInput() {
  held.clear();
  clearEdges();
}

function clearEdges() {
  edges.fire = edges.use = edges.pulse = false;
  edges.lookX = edges.lookY = 0;
}

function button(label, action, primary = false) {
  const element = document.createElement('button');
  element.textContent = label;
  element.classList.toggle('primary', primary);
  element.addEventListener('click', action);
  choices.append(element);
}

function showMenu(kind) {
  menu = kind;
  overlay.hidden = false;
  choices.replaceChildren();
  if (kind === 'won' || kind === 'exhausted') {
    byId('heading').textContent = kind === 'won' ? 'Mission accomplished' : 'Squad lost';
    byId('description').textContent = snapshot.message;
    button('Start a new mission', () => {
      simulation = createSimulation();
      start(0);
    }, true);
    return;
  }
  const canResume = kind === 'pause' || kind === 'select';
  byId('heading').textContent = kind === 'pause' ? 'Paused' : kind === 'rollback' ? 'Rewind to saved breacher' : 'Rewind';
  byId('description').textContent = canResume ? 'Rewind to the entrance with the current breacher.' : snapshot.message;
  if (kind === 'pause' || kind === 'select') button('Resume', lockPointer, kind === 'pause');
  for (const role of snapshot.roster) {
    if (role.unlocked) button(
      `Rewind as ${role.name}`, () => start(role.id), role.id === snapshot.suggested,
    );
  }
}

function lockPointer() {
  try {
    const request = canvas.requestPointerLock();
    request?.catch?.(enableKeyboardAim);
  } catch {
    enableKeyboardAim();
  }
}

function enableKeyboardAim() {
  if (document.pointerLockElement === canvas) return;
  keyboardAim = true;
  menu = null;
  overlay.hidden = true;
  controls.textContent = 'WASD move · Arrow keys aim · Space fire · E interact · Q pulse · R rewind · Esc pause';
}

function start(role) {
  if (!simulation.start(role)) return;
  snapshot = simulation.getSnapshot();
  accumulator = 0;
  ending = false;
  world.reset();
  clearInput();
  lockPointer();
}

function set(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function updateHud() {
  const player = snapshot.actors[snapshot.role];
  const danger = snapshot.threats.find(threat => threat.armedFor !== null && (threat.groundable || threat.id === 'thrower'));
  set(activeOperator, `${ROLES[snapshot.role]} · ${snapshot.room} · ${snapshot.remaining} left`);
  set(objective, snapshot.objective);
  set(roster, snapshot.roster.map(role => {
    if (role.id === snapshot.role) return `${role.name} · You`;
    const actor = snapshot.actors[role.id];
    if (actor.present && !actor.alive) return `${role.name} · ${actor.injury === 'dead' ? 'Lost' : 'Down'}`;
    if (actor.released) return `${role.name} · Saved`;
    if (role.echo) return `${role.name} · Canon locked`;
    return `${role.name} · ${role.unlocked ? 'Available' : 'Squad'}`;
  }).join('   /   '));
  set(warning, danger && snapshot.phase === 'active'
    ? (danger.groundable ? `${danger.name} armed` : 'Hostile pulse inbound') : '');
  set(feedback, snapshot.phase === 'active' ? [snapshot.message, snapshot.squadCall].filter(Boolean).join(' · ') : '');
  const action = snapshot.interaction ? `E  Ground ${snapshot.interaction.toLowerCase()}` :
    !snapshot.door ? 'E  Breach' : 'R  Rewind';
  set(prompt, keyboardAim ? `${action}  ·  Arrows aim  ·  Space fire` : action);
  set(pulseLabel, snapshot.role === 2 ? (player.pulse ? 'Q  Psychic pulse ready' : 'Psychic pulse spent') : '');
}

function endAttempt(now) {
  ending = true;
  endedAt = now;
  clearInput();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

function bindInput() {
  byId('enter').addEventListener('click', () => start(0));
  document.addEventListener('pointerlockchange', () => {
    clearInput();
    accumulator = 0;
    if (document.pointerLockElement === canvas) {
      keyboardAim = false;
      menu = null;
      overlay.hidden = true;
      controls.textContent = 'WASD move · Mouse aim · Click fire · E interact · Q pulse · R rewind · Esc pause';
    } else if (!menu && !ending) {
      showMenu('pause');
    }
  });
  document.addEventListener('pointerlockerror', enableKeyboardAim);
  document.addEventListener('mousemove', event => {
    if (document.pointerLockElement !== canvas) return;
    edges.lookX += event.movementX * .0024;
    edges.lookY -= event.movementY * .0024;
  });
  document.addEventListener('mousedown', event => {
    if (!menu && !ending && event.button === 0 && event.target === canvas) edges.fire = true;
  });
  document.addEventListener('keydown', event => {
    if (menu || ending) return;
    if (keyboardAim && event.code.startsWith('Arrow')) event.preventDefault();
    if (keyboardAim && !event.repeat) {
      edges.lookX += (Number(event.code === 'ArrowRight') - Number(event.code === 'ArrowLeft')) * .022;
      edges.lookY += (Number(event.code === 'ArrowUp') - Number(event.code === 'ArrowDown')) * .022;
    }
    if (!event.repeat && event.code === 'Escape' && keyboardAim) {
      clearInput();
      showMenu('pause');
      return;
    }
    if (!event.repeat && event.code === 'KeyR') {
      clearInput();
      showMenu('select');
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      return;
    }
    held.add(event.code);
    if (!event.repeat && event.code === 'KeyE') edges.use = true;
    if (!event.repeat && event.code === 'KeyQ') edges.pulse = true;
    if (!event.repeat && event.code === 'Space') {
      event.preventDefault();
      edges.fire = true;
    }
  });
  document.addEventListener('keyup', event => held.delete(event.code));
  window.addEventListener('blur', clearInput);
}

function begin() {
  world = createWorld(canvas);
  world.resize();
  window.addEventListener('resize', world.resize);
  bindInput();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.09, (now - last) / 1000);
    last = now;
    if ((keyboardAim || document.pointerLockElement === canvas) && !ending && !menu) {
      accumulator += dt;
      while (accumulator >= TICK) {
        accumulator -= TICK;
        const result = simulation.step({
          ...edges,
          lookX: edges.lookX + (Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'))) * .022,
          lookY: edges.lookY + (Number(held.has('ArrowUp')) - Number(held.has('ArrowDown'))) * .022,
          forward: Number(held.has('KeyW')) - Number(held.has('KeyS')),
          strafe: Number(held.has('KeyD')) - Number(held.has('KeyA')),
        });
        clearEdges();
        snapshot = result.snapshot;
        world.handleEvents(result.events, snapshot.role, now);
        if (snapshot.phase !== 'ready' && snapshot.phase !== 'active') {
          endAttempt(now);
          break;
        }
      }
    }
    const { loss, flash } = world.draw(snapshot, dt, now);
    wash.style.background = loss > 0
      ? 'radial-gradient(ellipse at center, #18354750, #091019 85%)' : '#9dffe6';
    wash.style.opacity = String(loss > 0 ? loss * .89 : flash);
    if (!menu && ending && (loss >= 1 || now - endedAt > (snapshot.actors[snapshot.role].alive ? 650 : 1100))) {
      showMenu(snapshot.phase);
    }
    updateHud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

try {
  begin();
} catch (error) {
  choices.replaceChildren();
  byId('description').textContent = 'The first-person view could not start. This prototype needs WebGL 2.';
  console.error(error);
}
