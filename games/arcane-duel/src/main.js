import { createIntent } from './contracts.js';
import { createWorld } from './contracts.js';
import { stepWorld } from './simulation.js';
import * as melee from './melee.js';
import * as magic from './magic.js';
import * as life from './life.js';
import { createPresentation } from './presentation.js';

const canvas = document.querySelector('#duel');
const ui = {
  mana: document.querySelector('#mana'),
  manaValue: document.querySelector('#mana-value'),
  status: document.querySelector('#status'),
  aimZone: document.querySelector('#aim-zone'),
  incoming: document.querySelector('#incoming'),
  spacing: document.querySelector('#spacing'),
  feedback: document.querySelector('#combat-feedback'),
  prompt: document.querySelector('#prompt'),
  result: document.querySelector('#result'),
  resultText: document.querySelector('#result-text'),
  restart: document.querySelector('#restart'),
  runes: document.querySelector('#runes'),
  pistolCharge: document.querySelector('#pistol-charge'),
};
const domains = { melee, magic, life };
const keys = new Set();
const controls = { guard: 'high', runes: [], command: null };
let world = createWorld();
const view = createPresentation(canvas);
const help = document.querySelector('#controls');
const begin = document.querySelector('#begin');
let started = false;
view.ready.then(() => { begin.disabled = false; }, () => { begin.textContent = 'Arena failed to load'; });

function clearInput() {
  keys.clear();
  controls.runes.length = 0;
  controls.command = null;
}

begin.addEventListener('click', () => {
  started = true;
  begin.textContent = 'Resume duel';
  help.open = false;
  canvas.focus();
});
help.addEventListener('toggle', () => {
  if (!started && !help.open) help.open = true;
  clearInput();
});
window.addEventListener('blur', clearInput);

window.addEventListener('keydown', event => {
  if (event.code === 'Escape' && started && world.phase !== 'ended' && !event.repeat) {
    help.open = !help.open;
    clearInput();
    if (!help.open) canvas.focus();
    return;
  }
  if (!started || help.open || world.phase === 'ended') return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'ArrowLeft' || event.code === 'ArrowUp' || event.code === 'ArrowRight') {
    controls.guard = event.code === 'ArrowUp' ? 'high' : event.code === 'ArrowLeft' ? 'left' : 'right';
  } else if (event.code === 'Digit1') controls.runes.push('spark');
  else if (event.code === 'Digit2') controls.runes.push('force');
  else if (event.code === 'Digit3') controls.runes.push('frost');
  else if (event.code === 'KeyE') controls.command = 'counter';
  else if (event.code === 'KeyQ') controls.command = 'thrust';
  else if (event.code === 'KeyR') controls.command = 'reload';
  else if (event.code === 'KeyX' && world.fighters.hero.opportunity.kind === 'counter') controls.command = 'riposte';
  else if (event.code === 'KeyG') controls.command = 'accept';
  else if (event.code === 'KeyT') controls.command = 'execute';
});
window.addEventListener('keyup', event => {
  const wasHeld = keys.has(event.code);
  keys.delete(event.code);
  if (!wasHeld || help.open) return;
  if (event.code === 'KeyC' && world.fighters.hero.heldSpell) controls.command = 'cast';
  if (event.code === 'KeyF') controls.command = 'pistol';
});
canvas.addEventListener('pointerdown', event => {
  if (!started || help.open) return;
  if (event.button === 0) controls.command = 'attack';
  else if (event.button === 2) controls.command = 'counter';
});
canvas.addEventListener('contextmenu', event => event.preventDefault());
ui.restart.addEventListener('click', () => {
  world = createWorld();
  started = false;
  begin.textContent = 'Begin duel';
  help.open = true;
  clearInput();
  controls.guard = 'high';
  view.reset();
  ui.status.textContent = '';
  ui.prompt.textContent = '';
  ui.result.hidden = true;
});

let previousTime = performance.now();
function frame(now) {
  const elapsed = Math.min((now - previousTime) / 1000, 1 / 20);
  previousTime = now;
  const playing = started && !help.open && world.phase !== 'ended';
  if (playing) {
    const comboHeld = keys.has('KeyC');
    const tappingRune = controls.runes.length > 0 && !comboHeld && controls.command !== 'cast';
    const intent = createIntent({
      move: view.movement(keys),
      guardLine: controls.guard,
      blockHeld: keys.has('Space'),
      wardHeld: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      comboHeld,
      pistolHeld: keys.has('KeyF'),
      runeInputs: controls.runes.splice(0),
      command: controls.command,
      targetZone: view.targetZone(world),
      aim: view.aim(world, tappingRune),
    });
    controls.command = null;
    stepWorld(world, intent, elapsed, domains);
  }
  view.render(world, started && !help.open ? elapsed : 0);
  ui.mana.value = world.fighters.hero.mana;
  ui.manaValue.textContent = `${Math.round(world.fighters.hero.mana)}`;
  view.updateHud(world, ui);
  if (world.phase === 'ended' && view.terminalSettled(world)) {
    ui.result.hidden = false;
    ui.resultText.textContent = world.outcome?.message ?? 'THE DUEL IS OVER';
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
