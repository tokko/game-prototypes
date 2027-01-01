import { createCombat, deploymentCount, layout } from './combat.js?v=13';
import { createScene } from './scene.js?v=13';

const $ = (id) => document.getElementById(id);
let training='';
try { training=localStorage.getItem('arcanor.training')||''; } catch {}
function rememberTraining(value){
  training=value;
  try { localStorage.setItem('arcanor.training',value); } catch {}
}
const ui = {
  canvas: $('battle-canvas'), phase: $('phase-line'), party: $('party-strip'),
  feedback: $('feedback'), feedbackRow: document.querySelector('.feedback-row'), resource: $('resource-readout'),
  actions: $('action-grid'), actionScrollHint: $('action-scroll-hint'), actionMeta: $('action-meta-row'), modes: $('target-modes'), toast: $('toast'), cancel: $('cancel-button'),
  confirm: $('confirm-button'), end: $('end-phase'), outcome: $('outcome-layer'), outcomeTitle: $('outcome-title'),
  outcomeCopy: $('outcome-copy'), outcomeSigil: $('outcome-sigil'), restart: $('restart-button'), restartTop: $('restart-top'),
  objective: $('objective-strip'), reserve: $('reserve-reaction'), reaction: $('reaction-choices'),
  reactionSummary: $('reaction-summary'), useReaction: $('reaction-use'), passReaction: $('reaction-pass')
};

let combat, scene, snapshot, selectedId, selectedAction, targetMode, candidate, previewResult, intentPreview, toastTimer;
let busy = false;
let actionList = [];
let responders = [], actionOwner = null;

function alive(unit) { return unit && unit.hp > 0; }
function currentUnit() { return snapshot?.units?.find((unit) => unit.id === selectedId); }
function isPartyPhase() { return snapshot?.phase === 'party' || snapshot?.phase === 'partyPhase' || snapshot?.phase === 'Party phase'; }
function actionLabel(action) {
  return ({ 'warden-step':'Step',exchange:'Exchange',trip:'Trip field',counterspell:'Counter',thrust:'Thrust',snare:'Snare','hammer-cast':'Cast',move: 'Move', longsword: 'Longsword', 'first-blade': 'Longsword', 'angled-ward': 'Ward', 'poleaxe-hook': 'Poleaxe', 'gravity-tilt': 'Tilt', 'reciprocal-pull': 'Pull', 'prepared-dart': 'Dart', blindness: 'Blind', shadowstep: 'Shadowstep', dagger: 'Dagger', 'rope-dart': 'Rope dart', 'hammer-sweep': 'Hammer' })[action.id] || action.name;
}
function actionIcon(action) {
  return ({ 'warden-step':'➤',exchange:'⇄',trip:'◈',counterspell:'✧',thrust:'↠',snare:'∞','hammer-cast':'◈',move: '↗', longsword: '⚔', 'first-blade': '⚔', 'angled-ward': '◫', 'poleaxe-hook': '⚒', 'gravity-tilt': '⇢', 'reciprocal-pull': '↭', 'prepared-dart': '⌁', blindness: '◉', shadowstep: '◌', dagger: '✦', 'rope-dart': '⌁', 'hammer-sweep': '⟳' })[action.id] || '◇';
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
  responders = [];
  if (restoreMessage) say(snapshot?.message || 'Choose a hero, then choose an action');
  render();
}
function pickPartyMember(id) {
  const unit = snapshot.units.find((item) => item.id === id);
  if (!alive(unit) || unit.side !== 'party' || !isPartyPhase() || busy || snapshot.outcome) return;
  selectedId = id;
  clearTargeting(false);
  const open=snapshot.units.filter(u=>alive(u)&&u.exposed).map(u=>u.name);
  say(unit.ambush?'Ambush · next hit +3.':open.length?'OPEN · '+open.join(', ')+' · teal side +3.':unit.name + ' selected. Choose an action.');
}
function selectAction(action) {
  if (busy || snapshot.outcome || !isPartyPhase()) return;
  selectedAction = action;
  targetMode = action.modes?.[0]?.id || null;
  candidate = null;
  previewResult = null;
  responders = [];
  intentPreview = buildIntentPreview(action);
  const hint = intentPreview.tiles.some(t=>t.flank) ? 'Teal dots · flank +3.' : 'Tap a highlighted tile.';
  say(action.description+' '+(!intentPreview.tiles.length?'No valid target here.':action.drawsAmbient?'Drains nearby aether this round.':hint));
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
  if (targetMode) {
    target.mode = targetMode;
    if (action.id === 'angled-ward') target.direction = {north:{x:0,z:-1},south:{x:0,z:1},west:{x:-1,z:0},east:{x:1,z:0}}[targetMode];
    else if (action.id === 'reciprocal-pull') target.direction = targetMode;
  }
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
    if (result?.ok) reachable.set(`${point.x},${point.z}`, { x: point.x, z: point.z, flank:result.flank, kind: result.reactions.some(hit => !hit.warded) ? 'danger' : 'reachable' });
  }
  return { ok: true, tiles: [...reachable.values()], intent: true };
}
function tryPreview(point, reaction = 'auto') {
  const unit = currentUnit();
  if (!selectedAction || !unit || !isPartyPhase() || busy || snapshot.outcome) return;
  const target = { ...targetFor(point, selectedAction), reaction };
  const auto = combat.forecast(selectedId, selectedAction.id, { ...target, reaction: 'auto' });
  responders = (auto?.responders || []).filter(id => snapshot.units.some(u => u.id === id && u.side === 'party'));
  const result = reaction === 'auto' ? auto : combat.forecast(selectedId, selectedAction.id, target);
  candidate = target;
  previewResult = result;
  if (result?.ok) {
    const foe = snapshot.units.find(u => alive(u) && u.x === point.x && u.z === point.z && u.side === 'enemy');
    const totals = new Map(), notes = new Set();
    for (const e of result.effects) {
      if(e.actionId==='opening-finish')notes.add('Pinned · lethal follow-through');
      if(e.actionId==='opening-reaction'&&e.actorId==='silas')notes.add('Aetherbite · knockback');
      if(e.kind==='damage') totals.set(e.targetId,(totals.get(e.targetId)||0)+e.amount);
      if(e.actionId==='brace'||e.actionId==='defend' || e.actionId==='counter' || e.kind==='shield' && e.text.includes('shields'))notes.add(e.text);
      else if(e.kind==='shield') notes.add(e.text.includes('parries')?'Riposte · counter 2':'Absorbs '+e.amount);
      if(e.kind==='damage' && e.bonuses?.length)notes.add(e.bonuses.join(' · '));
      if(e.kind==='damage' && e.actorId===selectedId && snapshot.units.find(u=>u.id===e.targetId)?.exposed && !e.bonuses?.some(b=>b.startsWith('Flank')))notes.add('Front · no flank bonus');
      if(e.kind==='opening')notes.add(snapshot.units.find(u=>u.id===e.actorId).name+' OPEN');
      if(e.kind==='break') notes.add(e.actorId?'Interrupted':'New shadow');
      if(e.kind==='impact') notes.add(e.text);
      if(e.kind==='exchange')notes.add(result.message);
      if(e.actionId==='intercept')notes.add('Mercurial intercepts');
      if(e.kind==='ward-intercept')notes.add('Ward blocks '+snapshot.units.find(u=>u.id===e.actorId).name);
    }
    if(selectedAction.id==='warden-step' && result.impact) notes.add(result.message);
    if(selectedAction.id==='gravity-tilt'){
      const shifts = result.effects.filter(e=>e.kind==='move'&&e.forced);
      if(shifts.length) notes.add(shifts.length+' tiles displaced');
    }
    const consequences=[...totals].map(([id,hp])=>{
      const affected=snapshot.units.find(u=>u.id===id);
      return (affected.side==='party'?'⚠ ':'')+affected.name+' −'+hp+(id==='mercurial'?' guard':hp>=affected.hp?' FALLS':'');
    });
    consequences.push(...notes);
    const block=result.effects.find(e=>e.actionId==='counter');
    if(result.effects.some(e=>e.actionId==='hammer-stop'))consequences.unshift('Lirien interrupts · MAIN LOST');
    if(block){
      consequences.splice(consequences.indexOf(block.text),1);
      consequences.unshift(snapshot.units.find(u=>u.id===block.actorId).name+' COUNTERS · '+selectedAction.slot+' spent'+(selectedAction.id==='exchange'?' + charge':''));
    }
    if(result.outcome==='defeat')consequences.unshift('DEFEAT');
    const info = !consequences.length
      ? (result.message === 'Ready.' ? selectedAction.description : result.message)
      : consequences.join(' · ');
    say(selectedAction.targeting === 'unit' && foe && !info.includes(foe.name) ? foe.name + ' · ' + (foe.id === 'mercurial' ? 'Guard ' + Math.max(0,foe.hp-4) + '/6. Break to force retreat. ' : '') + info : info, result.outcome==='defeat');
  } else {
    say(result?.message || 'That target is out of reach.', true);
  }
  render();
}

function describe(e) {
  const name = id => snapshot.units.find(u => u.id === id)?.name;
  const actor = name(e.actorId), target = name(e.targetId);
  switch (e.kind) {
    case 'exchange': return actor+' exchanges places with '+target+'.';
    case 'trip': return actor+' casts a trip field.';
    case 'opening': case 'break': case 'shield': case 'blast': case 'impact': return e.text;
    case 'damage': {
      const why = {collision:'collision',reaction:'leaving melee',riposte:'riposte',blast:'blast',repulse:'repulse','force-strike':'force strike',stiletto:'stiletto',intercept:'interception',duel:'lunge','hammer-sweep':'sweep','hammer-cast':'hammer'}[e.actionId];
      const detail=[why,...(e.bonuses||[])].filter(Boolean).join(' · ');
      return actor+' → '+target+' −'+e.amount+(e.targetId==='mercurial'?' guard':' HP')+(detail?' · '+detail:'');
    }
    case 'move': if (e.actionId === 'shadowstep') return actor + ' shadowsteps to another shadow.'; return e.forced ? actor + ' shifts ' + target + '.' : actor + ' moves ' + (e.path?.length - 1 || 1) + (e.path?.length > 2 ? ' tiles.' : ' tile.');
    case 'defeat': return target + ' falls.';
    case 'ward-intercept': if(e.actionId==='volley')return 'Ward stops the entire blast. '+(e.remaining?e.remaining+' blocks left.':'Ward spent.'); return 'Ward shields ' + target + ' from ' + actor + '. ' + (e.remaining ? e.remaining+' blocks left.' : 'Ward spent.');
    case 'status': return e.text || '';
    case 'condition': return e.active === false || e.condition === 'airborne' ? '' : target + ' · ' + (e.condition === 'offBalance' ? 'off balance' : e.condition);
    case 'ward': return actor + ' raises a ward.';
    default: return '';
  }
}
function record(lines) {
  const entries = $('entries');
  entries.textContent = lines.join('\n') + '\n\n' + entries.textContent;
}
async function applyResult(result, enemy = false) {
  if (!result) return;
  const events = result.events || [];
  if (events.length && typeof scene.animate === 'function') {
    busy = true;
    render();
    const lines = ['Round ' + snapshot.round + (enemy ? ' · Enemy phase' : ' · ' + selectedAction.name)];
    if (enemy) ui.phase.textContent = lines[0];
    const playback = scene;
    let skip=false;
    $('skip-phase').hidden=!enemy;
    $('skip-phase').onclick=()=>{skip=true;};
    const batches=enemy ? events.map(e=>[e]) : [events];
    for (const batch of batches) {
      if(!batch.length)continue;
      const captions = batch.map(describe).filter(Boolean);
      lines.push(...captions);
      if(skip)continue;
      if(enemy && captions.length) {
        say(captions.at(-1));
      }
      if (!enemy && batch.some(e=>e.bonuses?.length))say(batch.filter(e=>e.bonuses?.length).map(describe).join(' '));
      const start = performance.now();
      try { await playback.animate(batch); } catch (error) { console.warn(error); }
      if (playback !== scene) return;
      const hold = batch[0].kind === 'condition' ? 600 : batch[0].kind === 'move' ? 900 : captions[0]?.length > 50 ? 2450 : 1650;
      if (enemy && !skip && captions.length) await new Promise(resolve => setTimeout(resolve, Math.max(0, hold - (performance.now() - start))));
      if (playback !== scene) return;
    }
    $('skip-phase').hidden=true;
    $('skip-phase').onclick=null;
    record(lines);
  }
  snapshot = result.snapshot || snapshot;
  candidate = null;
  previewResult = null;
  intentPreview = null;
  selectedAction = targetMode = null;
  responders = [];
  busy = false;
  if (!snapshot.units.some((unit) => unit.id === selectedId && alive(unit))) {
    selectedId = snapshot.units.find((unit) => unit.side === 'party' && alive(unit))?.id || null;
  }
  const openings = events.filter(e=>e.kind==='opening' && snapshot.units.some(u=>u.id===e.actorId&&alive(u)&&u.exposed));
  const hits = events.filter(e => ['damage','ward-intercept','defeat','shield','impact','break','status'].includes(e.kind)).map(describe).filter(Boolean);
  const broken = events.find(e => e.text?.includes('guard breaks'));
  const payoff=events.filter(e=>e.bonuses?.length).map(describe);
  const summary = payoff.length ? payoff.join(' ') : hits.length>2 ? hits.slice(0,2).join(' ')+' More in Log.' : hits.join(' ');
  const lines = [];
  if (enemy) {
    lines.push(snapshot.message);
    if (snapshot.encounter === 'inquiry') lines.push(...events.filter(e => e.kind === 'status' && e.text?.includes('seal ·')).map(describe));
    for(const u of snapshot.units)if(u.clouded && alive(u))lines.push(u.name+' · no quick, −2 steps');
    if(snapshot.volleys.length)lines.push('Red · blast');
    if(snapshot.sweeps.length)lines.push('Stripes · sweep');
    if(snapshot.units.some(u=>u.exposed&&alive(u)))lines.push('OPEN · teal side +3');
  } else {
    const interruption=events.find(e=>e.actionId==='hammer-stop'||e.actionId==='counter');
    lines.push(interruption?interruption.text+(interruption.actionId==='counter'?' Action spent.':' −3 HP'):broken?.text || (['blindness','counterspell','snare'].includes(result.preview?.actionId) ? snapshot.message : summary || snapshot.message));
    if(openings.length)lines.push('OPEN · teal side +3');
  }
  say(lines.join(' · '));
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
  try { await applyResult(combat.endPhase(), true); }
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
  const states = [unit.clouded && 'Clouded', unit.suppressed && 'Suppressed', unit.stunned && 'Staggered',
    unit.blinded && 'Blinded', unit.offBalance && 'Off balance', unit.exposed && 'Open', unit.ambush && 'Ambush +3'].filter(Boolean);
  ui.resource.textContent = 'Move ' + unit.move + ' · Main ' + (unit.main ? 'ready' : 'spent') +
    ' · Quick ' + (unit.quick ? 'ready' : 'spent') +
    ('reactionReady' in unit ? ' · React ' + (unit.reactionReady ? 'ready' : 'spent') : '') +
    (states.length ? ' · ' + states.join(' · ') : '');
  ui.reserve.hidden = !('reserveReaction' in unit) || !['silas','nilia'].includes(unit.id);
  if (!ui.reserve.hidden) {
    ui.reserve.textContent = unit.reserveReaction ? 'Counter reserved' : 'Reserve counter';
    ui.reserve.setAttribute('aria-pressed', String(!!unit.reserveReaction));
    ui.reserve.disabled = busy || !isPartyPhase() || !!snapshot.outcome || !alive(unit) || !unit.reactionReady;
    ui.reserve.title = 'Reactions and counters share one use per round. Toggle to reserve it for hostile casts. ' +
      (unit.reactionReady ? 'Reaction ready.' : 'Reaction spent.');
  }
}
function renderActions() {
  const unit = currentUnit();
  const scroll = actionOwner === unit?.id ? ui.actions.scrollLeft : 0;
  actionOwner = unit?.id;
  actionList = unit ? getActorActions(unit.id) : [];
  ui.actions.replaceChildren();
  for (const action of actionList) {
    const slot = action.slot || 'main';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `action-button slot-${slot}${selectedAction?.id === action.id ? ' selected' : ''}`;
    button.disabled = !action.available || !unit || !alive(unit) || !isPartyPhase() || busy || Boolean(snapshot.outcome);
    const slotLabel = slot === 'reservoir' ? 'Reservoir' : slot === 'main' ? 'Main' : slot === 'quick' ? 'Quick' : slot === 'move' ? 'Movement' : slot;
    button.setAttribute('aria-pressed', String(selectedAction?.id === action.id));
    button.setAttribute('aria-label', `${action.name}. ${slotLabel}. ${action.description || ''}`);
    button.title = action.description || action.name;
    button.innerHTML = '<span class="action-icon" aria-hidden="true"></span><span class="action-copy"><span class="action-name"></span><span class="action-slot"></span></span>';
    button.querySelector('.action-icon').textContent = actionIcon(action);
    button.querySelector('.action-name').textContent = actionLabel(action);
    button.querySelector('.action-slot').textContent = unit.clouded && slot==='quick'?'Clouded':action.id==='exchange'&&unit.discharged?'Spent':action.available ? (slot === 'move' ? (action.id === 'shadowstep' ? 'All steps' : unit.move + ' left') : slotLabel) : slot === 'move' ? 'Spent' : slotLabel + ' used';
    if(action.depleted&&unit[slot])button.querySelector('.action-slot').textContent='Move off ×';
    button.addEventListener('click', () => selectAction(action));
    ui.actions.append(button);
  }
  ui.actions.scrollLeft = scroll;
  ui.actionScrollHint.textContent = actionList.length > 3 ? 'Scroll →' : '';
  ui.actionMeta.hidden = !ui.actionScrollHint.textContent && !ui.resource.textContent && ui.reserve.hidden;
  const modes = selectedAction?.modes || [];
  ui.modes.hidden = modes.length < 2;
  ui.modes.classList.toggle('edges',modes.length===4);
  ui.modes.replaceChildren();
  if (modes.length > 1) {
    for (const mode of modes) {
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = busy;
      button.className = `mode-button${targetMode === mode.id ? ' selected' : ''}`;
      button.setAttribute('aria-pressed', String(targetMode === mode.id));
      button.textContent = mode.name;
      button.setAttribute('aria-label',modes.length===4?mode.id+' edge':mode.name);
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
  ui.reaction.hidden = !previewResult?.ok || !responders.length;
  if (!ui.reaction.hidden) {
    const names = responders.map(id => snapshot.units.find(u => u.id === id)?.name || id).join(', ');
    ui.reactionSummary.textContent = names + ' can react. Use spends their reaction for this round. Pass saves it.';
    const passing = candidate?.reaction === 'pass';
    ui.useReaction.classList.toggle('selected', !passing);
    ui.passReaction.classList.toggle('selected', passing);
    ui.useReaction.setAttribute('aria-pressed', String(!passing));
    ui.passReaction.setAttribute('aria-pressed', String(passing));
    ui.useReaction.disabled = ui.passReaction.disabled = busy;
  }
  ui.restartTop.disabled = busy;
  $('end-label').textContent=snapshot.volleys.length?' End phase · ⚠ Blast':snapshot.sweeps.length?' End phase · ⚠ Sweep':' End phase ';
  ui.end.disabled = busy || !isPartyPhase() || Boolean(snapshot.outcome);
  ui.end.hidden = !isPartyPhase() || Boolean(snapshot.outcome);
}
function renderObjective() {
  const seals = snapshot.seals || [];
  ui.objective.hidden = snapshot.encounter !== 'inquiry' || !seals.length;
  if (ui.objective.hidden) return;
  const held = seals.filter(s => s.progress >= 2).length;
  ui.objective.replaceChildren();
  const label = document.createElement('span');
  label.className = 'objective-label';
  label.textContent = `Seals ${held}/${seals.length} · by R${snapshot.deadline || 5}`;
  ui.objective.append(label);
  seals.forEach(seal => {
    const chip = document.createElement('span');
    chip.className = 'seal-chip' + (seal.progress >= 2 ? ' secured' : seal.contested ? ' contested' : '');
    const state = seal.progress >= 2 ? 'secured' : seal.contested ? 'contested' : 'open';
    const name = seal.x < 6 ? 'West' : 'East';
    chip.textContent = name + ' ' + seal.progress + '/2';
    chip.title = `${name} seal at ${seal.x}, ${seal.z}: ${state}`;
    chip.setAttribute('aria-label', chip.title + `, ${seal.progress} of 2 holds`);
    ui.objective.append(chip);
  });
}
function renderOutcome() {
  const outcome = snapshot.outcome;
  ui.outcome.classList.toggle('visible', Boolean(outcome));
  ui.outcome.classList.toggle('defeat', outcome === 'defeat');
  ui.outcome.setAttribute('aria-hidden', String(!outcome));
  if (!outcome) return;
  const victory = outcome === 'victory';
  if(victory&&!training)rememberTraining('earned');
  $('new-setup').textContent=training==='earned'?'Train & choose encounter':'Choose setup';
  ui.outcomeTitle.textContent = snapshot.encounter === 'inquiry'
    ? (victory ? 'Seals secured' : 'Inquiry lost') : (victory ? 'Vask defeated' : 'The party has fallen');
  const last = $('entries').textContent.split('\n\n')[0].split('\n');
  const finish = last.filter(line=>line.includes(' → Ilyan Vask ') || line.includes(' → Lirien ') || line.includes(' → Sylvara '));
  ui.outcomeCopy.textContent = snapshot.encounter === 'inquiry' ? snapshot.message
    : (finish.length ? finish.at(-1)+' · ' : '') + (victory ? 'Mercurial escapes.' : snapshot.message);
  ui.outcomeSigil.textContent = victory ? '✦' : '◇';
}
function render() {
  if (!snapshot) return;
  const phaseLabel = snapshot.phase === 'enemy' || snapshot.phase === 'enemyPhase' ? 'Enemy phase' : 'Party phase';
  ui.phase.innerHTML = `Round ${snapshot.round} <span>·</span> ${phaseLabel}` + ((snapshot.volleys.length+snapshot.sweeps.length) ? ' · ⚠ '+(snapshot.volleys.length+snapshot.sweeps.length) : '');
  renderObjective();
  renderParty();
  renderResource(currentUnit());
  renderActions();
  renderOutcome();
  scene.draw(snapshot, previewResult || intentPreview, selectedId);
}

function reset(deployment, encounter = 'vask', prep = 'control') {
  combat = createCombat(deployment, encounter, prep,training==='earned'?'':training);
  snapshot = combat.snapshot();
  selectedId = snapshot.units.find((unit) => unit.side === 'party' && alive(unit))?.id || null;
  selectedAction = targetMode = candidate = previewResult = intentPreview = null;
  responders = [];
  actionOwner = null;
  busy = false;
  if(scene)scene.home();
  else scene=createScene(ui.canvas,layout);
  const title='Setup '+(snapshot.deployment+1)+' · '+snapshot.formation+' · '+(encounter==='inquiry'?'Terrace inquiry':'Vask confrontation')+' · '+(prep==='tempo'?'Tempo':'Control');
  $('entries').textContent = title+'\n'+snapshot.message + '\n\nEach hero has one shared reaction per round. Use spends it; Pass saves it. Silas and Nilia can reserve it for counters. End phase lets enemies act.\n\nHold each seal within one tile for two enemy phases by round 5. Living, steady heroes score; nearby living enemies contest. Stagger prevents scoring. Progress is permanent. Both heroes must survive.\n\nOPEN · Strike from the teal side for +3 damage before the party phase ends. Blindness, stagger and forced movement expose enemies. AMBUSH adds 3 after Shadowstep.\n\nDiagonal neighbors are adjacent. Striped lanes warn of sweeps. Red blasts hit everyone for 4 at center and 2 adjacent. Wards stop crossing spells and forced movement. Gold lights shatter under forced movement or area attacks. Violet shadows hide targets from shots beyond 3 tiles.\n\nDrag to turn, pinch to zoom, two fingers to pan.';
  if (encounter === 'vask') $('entries').textContent = [title, snapshot.message,
    'Lirien can interrupt one main per round from 2–7 tiles away. Her hammer deals 3 and pulls up to 2; a ward blocks it. Mercurial hunts Sylvara and lunges up to 4 tiles. Break her guard, stagger her or ward the lane.',
    'Sorcerers defend Vask within 4. Keepers absorb up to 3 non ranged damage within 3. Displace, disrupt or deal 3 damage in a hit to break concentration. Silas and Nilia can counter hostile casts within 4 of the caster.',
    'Each hero has one shared reaction per round. Use spends it; Pass saves it. Silas and Nilia can reserve it for counters. End phase lets enemies act.',
    'OPEN · Strike from the teal side for +3 damage before the party phase ends. Blindness, stagger and forced movement expose enemies. AMBUSH adds 3 after Shadowstep.',
    'Diagonal neighbors are adjacent. Striped lanes warn of sweeps. Red blasts hit everyone for 4 at center and 2 adjacent. Wards stop crossing spells and forced movement. Gold lights shatter under forced movement or area effects. Violet shadows hide targets from shots beyond 3 tiles.',
    'Drag to turn, pinch to zoom, two fingers to pan.'
  ].join('\n\n');
  $('entries').textContent+='\n\nGold × marks depleted ground. Pull, Tilt, Trip and active Counterspell draw from the caster’s tile and its neighbours until the next round. Move beyond the marks to cast again. Equipment and defensive reactions remain available.\n\nA forced arrival or stagger can open a close reaction. Aetherbite pushes the target away. If pinned in reach without protection, they risk a lethal follow-through.';
  say(snapshot.message+' ↻ for setups.');
  render();
}

const briefings = {
  vask: 'Defeat Ilyan Vask and keep Lirien and Sylvara alive. Watch the terrace for interruptions, sweeps and marked blasts.',
  inquiry: 'Hold each seal twice by the end of round 5. At enemy phase end, a steady hero within one tile scores unless an active enemy is also there. Disrupt them or push them away. Keep both heroes alive.'
};
const preparations = {
  control: 'Silas can stop a pull one tile short. Nilia’s ward absorbs one additional hit.',
  tempo: 'Prepared Dart and Counterspell use Quick first. Move off depleted ground (×) to cast another major spell this round.'
};
function setupChoice(name) { return document.querySelector(`input[name="${name}"]:checked`)?.value; }
function updateBriefing() {
  $('setup-info').textContent = briefings[setupChoice('encounter')];
  $('prep-info').textContent = preparations[setupChoice('prep')];
  $('training').hidden=training!=='earned';
  $('training-info').textContent=!training?'Win either encounter to unlock companion training.':
    training==='earned'?'Choose one lasting technique for this browser. Narrow Gravity Tilt to one tile or prevent recoil from Warden’s Step.':
    training==='precision'?'Trained · Silas can narrow Gravity Tilt to one tile.':'Trained · Nilia can brake before impact to avoid recoil.';
}
function showSetup(first = false) {
  if (busy) return;
  const dialog = $('setups');
  dialog.querySelector(`input[name="encounter"][value="${snapshot.encounter || 'vask'}"]`).checked = true;
  dialog.querySelector(`input[name="prep"][value="${snapshot.prep || 'control'}"]`).checked = true;
  $('setup-title').textContent = first ? 'Encounter briefing' : 'Encounter setup';
  $('setup-start').textContent = first ? 'Start encounter' : 'Start selected setup';
  for (const id of ['setup-retry','setup-new','setup-cancel']) $(id).hidden = first;
  updateBriefing();
  dialog.returnValue = '';
  dialog.showModal();
}

const pointers = new Map();
let dragging = false;
function pair() {
  const [a,b] = pointers.values();
  return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, angle:Math.atan2(b.y-a.y,b.x-a.x), span: Math.max(1, Math.hypot(a.x-b.x,a.y-b.y))};
}
const map = $('battlefield');
for (const type of ['gesturestart','gesturechange','touchmove']) {
  map.addEventListener(type, e => { if (e.cancelable) e.preventDefault(); }, {passive:false});
}
$('turn-left').onclick = () => scene.adjust(-Math.PI/6,1,0,0);
$('turn-right').onclick = () => scene.adjust(Math.PI/6,1,0,0);
$('zoom-in').onclick = () => scene.adjust(0,1.25,0,0);
$('zoom-out').onclick = () => scene.adjust(0,.8,0,0);
ui.canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || pointers.size >= 2) return;
  ui.canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
  dragging = pointers.size > 1;
});
ui.canvas.addEventListener('pointermove', e => {
  const old = pointers.get(e.pointerId);
  if (!old) return;
  const dx = e.clientX-old.x, dy = e.clientY-old.y;
  if (!dragging && Math.hypot(dx,dy) < 8) return;
  dragging = true;
  const before = pointers.size === 2 && pair();
  pointers.set(e.pointerId, {x:e.clientX,y:e.clientY});
  if (before) {
    const after = pair();
    scene.adjust(after.angle-before.angle,after.span/before.span,after.x-before.x,after.y-before.y);
  } else scene.adjust(-dx*.009,1,0,0);
});
ui.canvas.addEventListener('pointerup', e => {
  if (!pointers.delete(e.pointerId) || dragging) return;
  const floorFirst = selectedAction && ['tile', 'direction'].includes(selectedAction.targeting);
  const point = scene.pick(e.clientX, e.clientY, Boolean(floorFirst), ['unit','fighter'].includes(selectedAction?.targeting)?intentPreview?.tiles:null);
  if (point && !selectedAction && !busy) {
    const u=snapshot.units.find(u=>alive(u)&&u.x===point.x&&u.z===point.z);
    const notes=[];
    if(snapshot.depleted.some(t=>t.x===point.x&&t.z===point.z))notes.push('Aether depleted until next round. Move off × to cast major spells.');
    if(u) {
      notes.push(u.name+' · '+(u.id==='mercurial' ? (u.hp-4)+'/6 guard' : u.hp+'/'+u.maxHp+' HP'));
      if(u.side==='enemy'&&!u.counter)notes.push(u.reactionReady?'✧ Reaction ready.':'Reaction unavailable.');
      if(u.counter)notes.push(u.counter==='ready'?'✧ Counter ready · range 4.':'Counter unavailable.');
      if(u.reserve)notes.push('Reserve · counters threats to allies within 3.');
      else if(u.id.startsWith('mook')&&!u.keeper)notes.push('Covers Lirien within 2.');
      if(u.keeper)notes.push(u.channeling?'Protects within 3. Pushes 2 toward danger. Displace, disrupt or hit for 3 to break focus.':'Protection broken.');
      if(u.protection.length)notes.push('Ranged damage −'+u.protection.length+'. Each blue link breaks to resist one tile of forced movement.');
      if(u.aiming)notes.push('Blast in enemy phase. Force, disruption or 3 damage interrupts.');
      else if(u.id.startsWith('mook')&&!u.keeper)notes.push('Marks ground or strikes vulnerable targets immediately.');
      if(u.id==='vask')notes.push('Mind pressure costs your reaction, then your next quick action and 2 steps.');
      if(u.canParry)notes.push('Intercepts a shot at an ally within 2.');
      if(u.id==='mercurial')notes.push(u.riposte?'Riposte · counters an unprepared adjacent strike for 2. Stiletto and lunge in enemy phase.':'Lunge pushes 2. Break guard to force retreat.');
      if(u.clouded)notes.push('Clouded this round · no quick action and −2 steps.');
      if(u.ambush)notes.push('Ambush +3 until end of phase.');
      if(u.exposed)notes.push('OPEN from '+u.opening+' · teal side +3 through protection.');
      if(u.charging)notes.push('Sweep in enemy phase. Interrupt or leave the marked lane.');
      if(u.hammerReady)notes.push('Interrupt ready · main lost at 2–7 tiles unless warded.');
      if(u.mindSeized)notes.push('Sweeps in enemy phase. If empty, redirects at nearest within 7. Free round 3.');
      if(u.offBalance)notes.push('Off balance · slides farther, harder collisions.');
    }
    if(snapshot.shadows.some(s=>s.x===point.x&&s.z===point.z))notes.push('Shadow · conceals from distant shots.');
    if(snapshot.lights.some(l=>!l.broken&&l.x===point.x&&l.z===point.z))notes.push('Light · impacts or area attacks leave shadow.');
    for(const sweep of snapshot.sweeps)if(sweep.tiles.some(t=>t.x===point.x&&t.z===point.z))notes.push(sweep.id==='lirien'?'Hammer · 3 and push 2':'Lunge · 4 and push 2');
    for(const v of snapshot.volleys) {
      const i=v.tiles.findIndex(t=>t.x===point.x&&t.z===point.z);
      if(i>=0)notes.push('Blast in enemy phase · '+(i?2:4)+' damage to either side.');
    }
    if(notes.length)say(notes.join(' '));
  } else if (point) tryPreview(point);
});
ui.canvas.addEventListener('lostpointercapture', e => pointers.delete(e.pointerId));
ui.canvas.addEventListener('pointercancel', e => pointers.delete(e.pointerId));
ui.canvas.addEventListener('wheel', e => {
  e.preventDefault();
  scene.adjust(0,Math.exp(-e.deltaY*.0015),0,0);
}, {passive:false});
$('home-view').onclick = () => scene.home();
$('outcome-log').onclick = $('history').onclick = () => { $('log').showModal(); $('log').scrollTop = 0; };
function blurGame() { pointers.clear(); cancelTargeting(); }
window.addEventListener('blur', blurGame);
document.addEventListener('visibilitychange', () => { if (document.hidden) blurGame(); });
window.addEventListener('keydown', (event) => {
  if ($('log').open || $('setups').open) return;
  if (event.key === 'Escape' || event.key === 'Backspace') { event.preventDefault(); cancelTargeting(); }
  if ((event.key === 'Enter' || event.key === ' ') && !event.target.closest?.('button, input') && !ui.confirm.disabled && !snapshot?.outcome) { event.preventDefault(); confirmAction(); }
});
ui.cancel.addEventListener('click', cancelTargeting);
ui.confirm.addEventListener('click', confirmAction);
ui.end.addEventListener('click', endPhase);
ui.reserve.addEventListener('click', () => {
  const unit = currentUnit();
  if (!unit || busy || !isPartyPhase() || typeof combat.setReserve !== 'function') return;
  snapshot = combat.setReserve(unit.id, !unit.reserveReaction);
  say(unit.reserveReaction ? 'Counter released. This hero can use ordinary reactions.' : 'Counter reserved. The shared reaction is saved for hostile casts.');
  const point = candidate && { x: candidate.x, z: candidate.z };
  if (point && selectedAction) tryPreview(point, candidate.reaction || 'auto');
  else render();
});
ui.useReaction.addEventListener('click', () => { if (candidate) tryPreview(candidate, 'auto'); });
ui.passReaction.addEventListener('click', () => { if (candidate) tryPreview(candidate, 'pass'); });
ui.actions.addEventListener('wheel', (event) => {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || ui.actions.scrollWidth <= ui.actions.clientWidth) return;
  const before = ui.actions.scrollLeft;
  ui.actions.scrollLeft += event.deltaY;
  if (ui.actions.scrollLeft !== before) event.preventDefault();
}, { passive: false });
const retry=()=>reset(snapshot.deployment, snapshot.encounter, snapshot.prep);
const changeSetup=(encounter, prep)=>reset(encounter==='inquiry'?(snapshot.deployment+1)%3:(snapshot.deployment+1+Math.floor(Math.random()*(deploymentCount-1)))%deploymentCount, encounter, prep);
ui.restart.addEventListener('click',retry);
$('new-setup').addEventListener('click',()=>showSetup());
ui.restartTop.addEventListener('click',()=>showSetup());
$('setups').addEventListener('change', updateBriefing);
$('setups').addEventListener('close',()=>{
  const result = $('setups').returnValue;
  const encounter = setupChoice('encounter'), prep = setupChoice('prep');
  if(training==='earned'&&setupChoice('training')&&['start','new'].includes(result))rememberTraining(setupChoice('training'));
  if(result === 'retry') retry();
  else if(result === 'new') changeSetup(encounter, prep);
  else if(result === 'start') reset(encounter === snapshot.encounter ? snapshot.deployment : undefined, encounter, prep);
});
window.addEventListener('resize', () => scene?.draw(snapshot, previewResult || intentPreview, selectedId));

const params = new URLSearchParams(location.search);
const setupNumber=Number(params.get('setup'));
reset(Number.isInteger(setupNumber)&&setupNumber>=1&&setupNumber<=deploymentCount ? setupNumber-1 : undefined,
  params.get('encounter') === 'inquiry' ? 'inquiry' : 'vask', params.get('prep') === 'tempo' ? 'tempo' : 'control');
showSetup(true);
