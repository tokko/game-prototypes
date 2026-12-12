import { createCombat, layout } from './combat.js';
import { createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const ui = {
  canvas: $('battle-canvas'), phase: $('phase-line'), party: $('party-strip'),
  feedback: $('feedback'), feedbackRow: document.querySelector('.feedback-row'), resource: $('resource-readout'),
  actions: $('action-grid'), actionScrollHint: $('action-scroll-hint'), actionMeta: $('action-meta-row'), modes: $('target-modes'), toast: $('toast'), cancel: $('cancel-button'),
  confirm: $('confirm-button'), end: $('end-phase'), outcome: $('outcome-layer'), outcomeTitle: $('outcome-title'),
  outcomeCopy: $('outcome-copy'), outcomeSigil: $('outcome-sigil'), restart: $('restart-button'), restartTop: $('restart-top')
};

let combat, scene, snapshot, selectedId, selectedAction, targetMode, candidate, previewResult, intentPreview, toastTimer;
let busy = false;
let actionList = [];

function alive(unit) { return unit && unit.hp > 0; }
function currentUnit() { return snapshot?.units?.find((unit) => unit.id === selectedId); }
function isPartyPhase() { return snapshot?.phase === 'party' || snapshot?.phase === 'partyPhase' || snapshot?.phase === 'Party phase'; }
function actionLabel(action) {
  return ({ move: 'Move', longsword: 'Longsword', 'first-blade': 'Longsword', 'angled-ward': 'Ward', 'poleaxe-hook': 'Poleaxe', 'gravity-tilt': 'Tilt', 'reciprocal-pull': 'Pull', 'prepared-dart': 'Dart', blindness: 'Blind', shadowstep: 'Shadowstep', dagger: 'Dagger', 'rope-dart': 'Rope dart', 'hammer-sweep': 'Hammer' })[action.id] || action.name;
}
function actionIcon(action) {
  return ({ move: '↗', longsword: '⚔', 'first-blade': '⚔', 'angled-ward': '◫', 'poleaxe-hook': '⚒', 'gravity-tilt': '⇢', 'reciprocal-pull': '↭', 'prepared-dart': '⌁', blindness: '◉', shadowstep: '◌', dagger: '✦', 'rope-dart': '⌁', 'hammer-sweep': '⟳' })[action.id] || '◇';
}
function getActorActions(actorId) {
  try { return combat.actions(actorId) || []; }
  catch { return []; }
}
function say(message, rejected = false) {
  ui.feedback.textContent = message || '';
  ui.feedbackRow.classList.toggle('danger', rejected);
  if (rejected && message) {
    ui.toast.textContent = message;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 2200);
  }
}
function clearTargeting(restoreMessage = false) {
  selectedAction = null;
  targetMode = null;
  candidate = null;
  previewResult = null;
  intentPreview = null;
  if (restoreMessage) say(snapshot?.message || 'Choose a hero, then choose an action');
  render();
}
function pickPartyMember(id) {
  const unit = snapshot.units.find((item) => item.id === id);
  if (!alive(unit) || unit.side !== 'party' || !isPartyPhase() || busy || snapshot.outcome) return;
  selectedId = id;
  clearTargeting(false);
  say(unit.name + ' selected. Choose an action.');
}
function selectAction(action) {
  if (busy || snapshot.outcome || !isPartyPhase()) return;
  selectedAction = action;
  targetMode = action.modes?.[0]?.id || null;
  candidate = null;
  previewResult = null;
  intentPreview = buildIntentPreview(action);
  say(action.description ? `${action.description} Tap a highlighted tile.` : `Tap a highlighted tile to preview ${action.name}.`);
  render();
}
function isDirectional(action) {
  return Boolean(action?.directional || action?.targeting === 'direction' || action?.targetType === 'direction' || action?.aim === 'direction');
}
function targetFor(point, action) {
  const unit = currentUnit();
  const target = { x: point.x, z: point.z };
  if (isDirectional(action) && unit) {
    const dx = point.x - unit.x, dz = point.z - unit.z;
    target.direction = Math.abs(dx) >= Math.abs(dz)
      ? { x: Math.sign(dx) || 1, z: 0 }
      : { x: 0, z: Math.sign(dz) || 1 };
  }
  if (targetMode) target.direction = targetMode;
  return target;
}
function buildIntentPreview(action) {
  const actor = currentUnit();
  if (!actor) return null;
  const points = action.targeting === 'direction'
    ? [{ x: actor.x + 1, z: actor.z }, { x: actor.x - 1, z: actor.z }, { x: actor.x, z: actor.z + 1 }, { x: actor.x, z: actor.z - 1 }]
    : layout.tiles;
  const reachable = new Map();
  for (const point of points) {
    if (action.targeting === 'direction' && !layout.tiles.some((tile) => tile.x === point.x && tile.z === point.z)) continue;
    if (action.targeting === 'unit' && !snapshot.units.some((unit) => unit.side !== actor.side && alive(unit) && unit.x === point.x && unit.z === point.z)) continue;
    const result = combat.preview(selectedId, action.id, targetFor(point, action));
    if (result?.ok) reachable.set(`${point.x},${point.z}`, { x: point.x, z: point.z, kind: 'reachable' });
  }
  return { ok: true, tiles: [...reachable.values()], intent: true };
}
function tryPreview(point) {
  const unit = currentUnit();
  if (!selectedAction || !unit || !isPartyPhase() || busy || snapshot.outcome) return;
  const target = targetFor(point, selectedAction);
  const result = combat.preview(selectedId, selectedAction.id, target);
  candidate = target;
  previewResult = result;
  if (result?.ok) {
    say(result.message || `Ready: ${selectedAction.name}. Confirm to commit.`);
  } else {
    say(result?.message || 'That target is out of reach.', true);
  }
  render();
}

async function applyResult(result) {
  if (!result) return;
  const events = result.events || [];
  if (events.length && typeof scene.animate === 'function') {
    busy = true;
    render();
    try { await scene.animate(events); } catch { /* cosmetic animation must never block the game */ }
  }
  snapshot = result.snapshot || snapshot;
  candidate = null;
  previewResult = null;
  intentPreview = null;
  selectedAction = targetMode = null;
  busy = false;
  if (!snapshot.units.some((unit) => unit.id === selectedId && alive(unit))) {
    selectedId = snapshot.units.find((unit) => unit.side === 'party' && alive(unit))?.id || null;
  }
  say(snapshot.message || events.map((event) => event.text).filter(Boolean).at(-1) || 'Choose your next action.');
  render();
}
async function confirmAction() {
  if (busy || !previewResult?.ok || !candidate || !selectedAction) return;
  busy = true;
  render();
  try {
    const result = combat.perform(selectedId, selectedAction.id, candidate);
    await applyResult(result);
  } catch (error) {
    busy = false;
    say(error?.message || 'That action could not be completed.', true);
    render();
  }
}
async function endPhase() {
  if (busy || !isPartyPhase() || snapshot.outcome) return;
  clearTargeting(false);
  busy = true;
  render();
  try { await applyResult(combat.endPhase()); }
  catch (error) { busy = false; say(error?.message || 'The phase could not end.', true); render(); }
}
function cancelTargeting() {
  if (busy) return;
  if (selectedAction || candidate) {
    clearTargeting(false);
    say('Preview cancelled.');
  } else if (snapshot?.outcome) {
    // Keep the outcome panel as the only available choice.
  } else {
    say('Choose an action or another hero.');
  }
}

function renderParty() {
  ui.party.replaceChildren();
  for (const unit of snapshot.units.filter((item) => item.side === 'party')) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `party-card${selectedId === unit.id ? ' selected' : ''}${alive(unit) ? '' : ' fallen'}`;
    card.setAttribute('aria-pressed', String(selectedId === unit.id));
    card.setAttribute('aria-label', `${unit.name}, ${Math.max(0, unit.hp)} of ${unit.maxHp} health${alive(unit) ? '' : ', fallen'}`);
    card.disabled = !alive(unit) || !isPartyPhase() || busy || Boolean(snapshot.outcome);
    card.innerHTML = '<span class="party-info"><span class="party-name"></span><span class="health-track"><span class="health-fill"></span></span></span>';
    const portrait = document.createElement('img');
    portrait.className = 'party-portrait';
    portrait.alt = '';
    portrait.setAttribute('aria-hidden', 'true');
    portrait.src = `./assets/portraits/${unit.id}.webp`;
    card.prepend(portrait);
    card.querySelector('.party-name').textContent = unit.name;
    card.querySelector('.health-fill').style.width = `${Math.max(0, Math.min(100, 100 * unit.hp / Math.max(1, unit.maxHp)))}%`;
    card.addEventListener('click', () => pickPartyMember(unit.id));
    ui.party.append(card);
  }
}
function renderResource(unit) {
  if (!unit) { ui.resource.textContent = ''; return; }
  const reservoir = unit.reservoir ?? unit.reservoirs ?? unit.focus ?? unit.aether;
  if (typeof reservoir === 'number') ui.resource.textContent = `RESERVOIR ${reservoir}`;
  else if (reservoir && typeof reservoir === 'object') {
    const current = reservoir.current ?? reservoir.value ?? reservoir.amount;
    const max = reservoir.max ?? reservoir.capacity;
    ui.resource.textContent = Number.isFinite(current) ? `RESERVOIR ${current}${Number.isFinite(max) ? ` / ${max}` : ''}` : '';
  } else ui.resource.textContent = '';
}
function renderActions() {
  const unit = currentUnit();
  actionList = unit ? getActorActions(unit.id) : [];
  ui.actions.replaceChildren();
  for (const action of actionList) {
    const slot = action.slot || 'main';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `action-button slot-${slot}${selectedAction?.id === action.id ? ' selected' : ''}`;
    button.disabled = !unit || !alive(unit) || !isPartyPhase() || busy || Boolean(snapshot.outcome);
    const slotLabel = slot === 'reservoir' ? 'Reservoir' : slot === 'main' ? 'Main' : slot === 'quick' ? 'Quick' : slot === 'move' ? 'Movement' : slot;
    button.setAttribute('aria-pressed', String(selectedAction?.id === action.id));
    button.setAttribute('aria-label', `${action.name}. ${slotLabel}. ${action.description || ''}`);
    button.title = action.description || action.name;
    button.innerHTML = '<span class="action-icon" aria-hidden="true"></span><span class="action-copy"><span class="action-name"></span><span class="action-slot"></span></span>';
    button.querySelector('.action-icon').textContent = actionIcon(action);
    button.querySelector('.action-name').textContent = actionLabel(action);
    button.querySelector('.action-slot').textContent = slotLabel;
    button.addEventListener('click', () => selectAction(action));
    ui.actions.append(button);
  }
  ui.actionScrollHint.textContent = actionList.length > 3 ? 'SWIPE →' : '';
  ui.actionMeta.hidden = !ui.actionScrollHint.textContent && !ui.resource.textContent;
  const modes = selectedAction?.modes || [];
  ui.modes.hidden = modes.length < 2;
  ui.modes.replaceChildren();
  if (modes.length > 1) {
    for (const mode of modes) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `mode-button${targetMode === mode.id ? ' selected' : ''}`;
      button.setAttribute('aria-pressed', String(targetMode === mode.id));
      button.textContent = mode.name;
      button.addEventListener('click', () => {
        targetMode = mode.id;
        intentPreview = buildIntentPreview(selectedAction);
        if (candidate) tryPreview({ x: candidate.x, z: candidate.z });
        else render();
      });
      ui.modes.append(button);
    }
  }
  const hasChoice = Boolean(selectedAction);
  ui.cancel.disabled = busy || !hasChoice;
  ui.confirm.disabled = busy || !previewResult?.ok;
  ui.confirm.textContent = candidate ? (previewResult?.ok ? `Confirm ${selectedAction?.name || 'action'}` : 'Invalid target') : 'Choose a tile';
  ui.end.disabled = busy || !isPartyPhase() || Boolean(snapshot.outcome);
  ui.end.hidden = !isPartyPhase() || Boolean(snapshot.outcome);
}
function renderOutcome() {
  const outcome = snapshot.outcome;
  ui.outcome.classList.toggle('visible', Boolean(outcome));
  ui.outcome.classList.toggle('defeat', outcome === 'defeat');
  ui.outcome.setAttribute('aria-hidden', String(!outcome));
  if (!outcome) return;
  const victory = outcome === 'victory';
  ui.outcomeTitle.textContent = victory ? 'Vask defeated' : 'The party has fallen';
  ui.outcomeCopy.textContent = victory ? 'The terrace falls quiet as Mercurial vanishes into the city.' : 'The ward has gone dark. Gather the company and try again.';
  ui.outcomeSigil.textContent = victory ? '✦' : '◇';
}
function render() {
  if (!snapshot) return;
  const phaseLabel = snapshot.phase === 'enemy' || snapshot.phase === 'enemyPhase' ? 'Enemy phase' : 'Party phase';
  ui.phase.innerHTML = `Round ${snapshot.round} <span>·</span> ${phaseLabel}`;
  renderParty();
  renderResource(currentUnit());
  renderActions();
  renderOutcome();
  scene.draw(snapshot, previewResult || intentPreview, selectedId);
}

function reset() {
  if (scene) scene.dispose();
  combat = createCombat();
  snapshot = combat.snapshot();
  selectedId = snapshot.units.find((unit) => unit.side === 'party' && alive(unit))?.id || null;
  selectedAction = targetMode = candidate = previewResult = intentPreview = null;
  busy = false;
  scene = createScene(ui.canvas, layout);
  say(snapshot.message || 'Choose a hero, then choose an action');
  render();
}

ui.canvas.addEventListener('pointerup', (event) => {
  if (event.button !== undefined && event.button !== 0) return;
  const floorFirst = selectedAction && ['tile', 'direction'].includes(selectedAction.targeting);
  const point = scene.pick(event.clientX, event.clientY, Boolean(floorFirst));
  if (point) tryPreview(point);
});
ui.canvas.addEventListener('pointercancel', cancelTargeting);
window.addEventListener('blur', cancelTargeting);
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelTargeting(); });
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' || event.key === 'Backspace') { event.preventDefault(); cancelTargeting(); }
  if ((event.key === 'Enter' || event.key === ' ') && !ui.confirm.disabled && !snapshot?.outcome) { event.preventDefault(); confirmAction(); }
});
ui.cancel.addEventListener('click', cancelTargeting);
ui.confirm.addEventListener('click', confirmAction);
ui.end.addEventListener('click', endPhase);
ui.restart.addEventListener('click', reset);
ui.restartTop.addEventListener('click', reset);
window.addEventListener('resize', () => scene?.draw(snapshot, previewResult || intentPreview, selectedId));

reset();
