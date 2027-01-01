const glyphs = {
  bow: '<path d="M7 3 Q25 16 7 29 M7 3 L7 29 M3 16 H28 M24 13 L28 16 L24 19"/>',
  crossbow: '<path d="M3 9 Q16 1 29 9 M3 9 L16 16 L29 9 M16 6 V29 M12 24 L16 29 L20 24 M12 19 H20"/>',
  knife: '<path d="M7 27 L14 20 M11 17 L18 24 M15 20 L26 4 Q29 13 19 23 M5 25 L9 29"/>',
  aim: '<circle cx="16" cy="16" r="8"/><path d="M16 3 V9 M16 23 V29 M3 16 H9 M23 16 H29"/>',
  crouch: '<circle cx="17" cy="6" r="3"/><path d="M15 10 L11 17 L19 20 L15 27 M12 16 L7 22 L12 26 M15 11 L22 16 L27 16"/>',
  hush: '<path d="M4 13 Q16 5 28 13 M7 18 Q16 12 25 18 M11 23 Q16 19 21 23 M5 27 L27 5"/>',
  blink: '<path d="M17 3 L7 18 H15 L13 29 L25 13 H17 Z"/>',
  flash: '<path d="M16 2 V9 M16 23 V30 M2 16 H9 M23 16 H30 M6 6 L11 11 M21 21 L26 26 M26 6 L21 11 M11 21 L6 26"/><circle cx="16" cy="16" r="3"/>',
  gear: '<circle cx="16" cy="16" r="10"/><path d="M10 19 L16 8 L22 19 M12 23 H20"/>',
  reload: '<path d="M25 12 A10 10 0 1 0 25 21 M25 5 V12 H18"/>',
  cancel: '<path d="M8 8 L24 24 M24 8 L8 24"/>',
  pause: '<path d="M11 7 V25 M21 7 V25"/>',
  watch: '<path d="M3 16 Q16 4 29 16 Q16 28 3 16 Z"/><circle cx="16" cy="16" r="4"/>',
  sound: '<path d="M6 17 Q16 9 26 17 M9 22 Q16 16 23 22 M12 27 Q16 23 20 27"/>',
  search: '<circle cx="13" cy="13" r="8"/><path d="M19 19 L28 28 M9 13 H17"/>',
  clue: '<path d="M16 4 L27 16 L16 28 L5 16 Z M16 10 V18 M16 22 V23"/>',
  pursuit: '<path d="M3 16 Q16 4 29 16 Q16 28 3 16 Z M16 11 V17 M16 20 V21"/>',
  bell: '<path d="M7 23 H25 L22 19 V13 Q22 7 16 7 Q10 7 10 13 V19 Z M13 26 Q16 30 19 26 M15 5 H17"/>',
  seal: '<path d="M16 3 L26 9 V22 L16 29 L6 22 V9 Z M16 8 L22 12 V19 L16 24 L10 19 V12 Z M16 11 V21 M12 16 H20"/>',
  wheel: '<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="3"/><path d="M16 5 V13 M16 19 V27 M5 16 H13 M19 16 H27 M8 8 L14 14 M18 18 L24 24 M24 8 L18 14 M14 18 L8 24"/>'
};
const icon = name => '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">' + glyphs[name] + '</svg>';
const cinder = '<svg viewBox="0 0 16 20" aria-hidden="true"><path d="M8 1 L14 10 L8 19 L2 10 Z M8 5 L11 10 L8 15 L5 10 Z" fill="currentColor" fill-rule="evenodd"/></svg>';
const controls = `
  <div class="controls-grid">
    <span><kbd>W A S D</kbd> Move</span><span><kbd>Mouse</kbd> Look</span>
    <span><kbd>LMB</kbd> Use / release</span><span><kbd>RMB</kbd> Aim</span>
    <span><kbd>Shift</kbd> Sprint</span><span><kbd>C</kbd> Crouch</span>
    <span><kbd>1 2</kbd> Equip</span><span><kbd>R</kbd> Reload</span>
    <span><kbd>F</kbd> Take seal</span><span><kbd>V</kbd> Takedown</span>
    <span><kbd>Q</kbd> Hush</span><span><kbd>E</kbd> Blink</span>
    <span><kbd>G</kbd> Flash</span>
    <span><kbd>Esc</kbd> Pause</span>
  </div>
  <p class="controls-note">1 Longbow · 2 Crossbow<br>Hush and blink cost one cinder each. Flash costs both. Recover intact shots from reachable wood or fallen guards by walking near them.</p>`;
const sight = `<svg class="sight-svg" viewBox="0 0 64 64" aria-hidden="true">
  <circle class="sight-arc" cx="32" cy="32" r="27" pathLength="100"/>
  <path class="sight-lines" d="M32 20 V26 M32 38 V44 M20 32 H26 M38 32 H44"/>
  <circle class="sight-dot" cx="32" cy="32" r="1.2"/>
  <g class="draw-marks">
    <path class="draw-left" d="M9 28 L13 32 L9 36"/>
    <path class="draw-right" d="M55 28 L51 32 L55 36"/>
  </g>
  <g class="hit-ticks">
    <path class="hit-edge" d="M15 15 L22 22 M49 15 L42 22 M15 49 L22 42 M49 49 L42 42"/>
    <path class="hit-ink" d="M15 15 L22 22 M49 15 L42 22 M15 49 L22 42 M49 49 L42 42"/>
  </g>
</svg>`;
const exposure = `<svg class="exposure-icon" viewBox="0 0 24 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3">
  <path class="exposed-shape" d="M2 8 Q12 -2 22 8 Q12 18 2 8 Z M12 5 V11"/>
  <path class="shaded-shape" d="M3 8 L12 3 L21 8 L12 13 Z M8 8 H16"/>
</svg>`;
const touchButton = (action, label, glyph) => `<button type="button" class="touch-button" data-touch="${action}" aria-label="${label}">${icon(glyph)}<span>${label}</span></button>`;
const pickerButton = (name, label, glyph) => `<button type="button" class="touch-button" data-picker-toggle="${name}" aria-label="${label}" aria-expanded="false">${icon(glyph)}<span>${label}</span></button>`;
const touchControls = `
  <div id="touch-controls">
    <button type="button" class="touch-button touch-pause" data-touch="pause" aria-label="Pause">${icon('pause')}</button>
    <div class="touch-left">
      <div class="touch-stick" data-touch="move" role="group" aria-label="Move. Push to the edge to sprint."><span class="touch-knob"></span></div>
      <div class="touch-left-actions">
        ${touchButton('crouch', 'Crouch', 'crouch')}
      </div>
    </div>
    <div class="touch-right">
      <div class="touch-context">
        <button type="button" class="touch-button" data-touch="interact" aria-label="Interact" hidden>${icon('seal')}<span>Interact</span></button>
        <button type="button" class="touch-button" data-touch="knife" aria-label="Takedown" hidden>${icon('knife')}<span>Takedown</span></button>
      </div>
      <div class="touch-picker-wrap">
        <div class="touch-picker" data-picker="gear" hidden>
          ${touchButton('bow', 'Bow', 'bow')}
          ${touchButton('crossbow', 'Crossbow', 'crossbow')}
        </div>
        <div class="touch-picker" data-picker="cinders" hidden>
          ${touchButton('hush', 'Hush · 1', 'hush')}
          ${touchButton('blink', 'Blink · 1', 'blink')}
          ${touchButton('flash', 'Flash · 2', 'flash')}
        </div>
        ${pickerButton('gear', 'Gear', 'gear')}
        ${pickerButton('cinders', 'Cinders', 'flash')}
      </div>
      <div class="touch-primary">
        ${touchButton('cancel', 'Cancel', 'cancel')}
        ${touchButton('aim', 'Aim', 'aim')}
        <button type="button" class="touch-button touch-fire" data-touch="fire" aria-label="Draw">${icon('bow')}<span>Draw</span></button>
      </div>
    </div>
  </div>`;

export function createHUD({ hud, overlay, onStart, onRestart, onResume, onSkip, onMute }) {
  const isTouchMode = () => document.documentElement.classList.contains('touch-mode');
  hud.innerHTML = `
    <div class="objective">
      <div class="objective-kicker"><span class="objective-mark">${icon('seal')}</span><span>Blackwater Mill</span></div>
      <div class="objective-text"></div>
    </div>
    <div class="reticle">
      ${sight}
    </div>
    <div class="exposure" title="Shade">${exposure}<span></span></div>
    <div class="interaction">
      <span class="seal-prompt"><kbd>F</kbd><span></span></span>
      <span class="takedown-prompt"><kbd>V</kbd><span>Takedown</span></span>
    </div>
    <div class="notice" role="status" aria-live="polite"></div>
    <div class="loadout">
      <div class="weapon-icon"></div>
      <div class="weapon-info"><div class="weapon-name"></div><div class="weapon-count"></div><div class="weapon-progress"></div></div>
      <div class="cinder-group" title="Cinders" aria-label="Cinders"><span>${cinder}</span><span>${cinder}</span></div>
      <div class="blink-status" role="img">${icon('blink')}<kbd>E</kbd></div>
    </div>
    <div class="vitals"></div>
    <div class="damage-wash"></div>
    <div class="stealth-cue">
      <svg class="stealth-dial" viewBox="0 0 44 44" aria-hidden="true">
        <circle class="stealth-track" cx="22" cy="22" r="16"/>
        <circle class="stealth-arc" cx="22" cy="22" r="16" pathLength="100"/>
        <path class="stealth-bearing" d="M22 -3 L14 8 L30 8 Z"/>
      </svg>
      <span class="stealth-icon"></span>
      <span class="stealth-copy"><span class="stealth-role"></span><span class="stealth-label"></span></span>
      <span class="bell-progress"></span>
    </div>
    <div class="replay-hint"><button type="button"><kbd>Space</kbd> Skip replay</button></div>
    ${touchControls}`;
  const find = selector => hud.querySelector(selector);
  const objective = find('.objective-text');
  const reticle = find('.reticle');
  const sightArc = find('.sight-arc');
  const exposureStatus = find('.exposure');
  const stealthCue = find('.stealth-cue');
  const stealthArc = find('.stealth-arc');
  const stealthBearing = find('.stealth-bearing');
  const stealthIcon = find('.stealth-icon');
  const stealthRole = find('.stealth-role');
  const stealthLabel = find('.stealth-label');
  const exposureLabel = find('.exposure span');
  const interaction = find('.interaction');
  const notice = find('.notice');
  const weaponIcon = find('.weapon-icon');
  const weaponName = find('.weapon-name');
  const weaponCount = find('.weapon-count');
  const weaponProgress = find('.weapon-progress');
  const cinders = [...hud.querySelectorAll('.cinder-group span')];
  const vitals = find('.vitals');
  const skip = find('.replay-hint button');
  const skipReplay = () => onSkip?.();
  skip.addEventListener('click', skipReplay);
  const touchRoot = find('#touch-controls');
  const pickerWrap = find('.touch-picker-wrap');
  const pickerToggles = [...touchRoot.querySelectorAll('[data-picker-toggle]')];
  const pickers = [...touchRoot.querySelectorAll('[data-picker]')];
  const touchInteract = find('[data-touch="interact"]');
  const touchTakedown = find('[data-touch="knife"]');
  const touchFire = find('[data-touch="fire"]');
  const touchBlink = find('[data-touch="blink"]');
  const touchHush = find('[data-touch="hush"]');
  const touchFlash = find('[data-touch="flash"]');
  const blinkStatus = find('.blink-status');
  const sealPrompt = find('.seal-prompt');
  const takedownPrompt = find('.takedown-prompt');
  let openPicker = '';
  function setPicker(name = '') {
    openPicker = name;
    touchRoot.classList.toggle('picker-open', !!name);
    for (const picker of pickers) picker.hidden = picker.dataset.picker !== name;
    for (const toggle of pickerToggles) toggle.setAttribute('aria-expanded', String(toggle.dataset.pickerToggle === name));
  }
  function pickerClick(event) {
    const toggle = event.target.closest('[data-picker-toggle]');
    if (toggle) setPicker(openPicker === toggle.dataset.pickerToggle ? '' : toggle.dataset.pickerToggle);
  }
  function pickerRelease(event) {
    if (openPicker === 'gear' && event.target.closest('[data-picker="gear"] [data-touch]')) {
      // Let the input handler release pointer capture before hiding the button.
      setTimeout(() => { if (openPicker === 'gear') setPicker(); }, 0);
    }
  }
  pickerWrap.addEventListener('click', pickerClick);
  pickerWrap.addEventListener('pointerup', pickerRelease);
  let currentMode = '';
  let noticeTime = 0;
  let hitTime = 0;
  let ammoGlow = 0;
  let recoveredWeapon = '';
  let lastFireGlyph = '';
  let bellTime = 0;
  let bellPos = null;
  let lastStealthIcon = '';
  let muted = false;
  let lastWeapon = '';
  let lastPrompt = '';
  function showNotice(message, tone = '') {
    if (!message) return;
    notice.textContent = message;
    notice.dataset.tone = tone;
    noticeTime = 2.8;
    notice.classList.add('visible');
  }
  function button(label, fn, primary = false) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = primary ? 'menu-button primary' : 'menu-button';
    b.textContent = label;
    b.addEventListener('click', event => fn?.(event));
    return b;
  }
  function renderMenu(mode, snapshot) {
    overlay.replaceChildren();
    overlay.className = 'game-overlay mode-' + mode;
    if (!['ready', 'paused', 'won', 'lost'].includes(mode)) return;
    const card = document.createElement('section');
    card.className = 'menu-card';
    const ornament = document.createElement('div');
    ornament.className = 'menu-ornament';
    ornament.innerHTML = icon('wheel') + '<span></span>';
    const kicker = document.createElement('div');
    kicker.className = 'menu-kicker';
    kicker.textContent = ({ready:'A stealth encounter', paused:'Encounter paused', won:'Encounter complete', lost:'Encounter ended'})[mode];
    const title = document.createElement('h1');
    title.textContent = ({ready:'Blackwater Mill', paused:'Paused', won:'Spillway reached', lost:'Run ended'})[mode];
    const description = document.createElement('p');
    description.className = 'menu-description';
    description.textContent = mode === 'ready'
      ? 'Cross the drowned mill, take the brass seal and escape through the spillway.'
      : mode === 'paused' ? 'Your place in the mill is held.'
      : snapshot?.reason || (mode === 'won' ? 'You reached the spillway with the seal.' : 'The mill has raised the alarm.');
    const actions = document.createElement('div');
    actions.className = 'menu-actions';
    if (mode === 'ready') actions.append(button('Enter the mill', onStart, true));
    if (mode === 'paused') {
      actions.append(button('Resume', onResume, true), button('Restart', onRestart));
    }
    if (mode === 'won' || mode === 'lost') actions.append(button('Try again', onRestart, true));
    card.append(ornament, kicker, title, description, actions);
    if (mode === 'ready' || mode === 'paused') {
      const error = document.createElement('p');
      error.className = 'lock-error';
      error.setAttribute('role', 'status');
      card.append(error);
    }
    if (mode === 'ready' || (mode === 'paused' && isTouchMode())) {
      const quick = document.createElement('div');
      quick.className = 'quick-controls';
      quick.innerHTML = isTouchMode()
        ? (mode === 'paused' ? 'Hold Draw and drag to aim. Lift to fire.' : 'Drag the left pad to move. Drag the open view to look.')
        : '<span><kbd>W A S D</kbd> Move</span><span><kbd>Mouse</kbd> Look</span><span><kbd>LMB</kbd> Hold / release</span>';
      card.append(quick);
    }
    if (mode === 'ready' || mode === 'paused') {
      const details = document.createElement('details');
      details.className = 'controls-details';
      const summary = document.createElement('summary');
      summary.textContent = 'Controls';
      details.append(summary);
      const grid = document.createElement('div');
      grid.innerHTML = isTouchMode()
        ? '<p class="controls-note">Drag the move pad to walk, and push to its edge to sprint. Drag the open view to look.</p><p class="controls-note">Hold Draw and drag to aim, then release to fire. Tap Aim to toggle focus. Tap Cancel or slide onto it to lower the bow. Fire becomes Reload when the crossbow is empty.</p><p class="controls-note">Gear changes weapons. Cinders stays open while you move and cast. Seal and Takedown appear when in reach. Recover intact shots from reachable wood or fallen guards by walking near them.</p>'
        : controls;
      details.append(grid);
      card.append(details);
      if (onMute) {
        const sound = button(muted ? 'Sound off' : 'Sound on', () => {
          muted = !muted;
          sound.textContent = muted ? 'Sound off' : 'Sound on';
          sound.setAttribute('aria-pressed', String(muted));
          onMute(muted);
        });
        sound.classList.add('sound-button');
        sound.setAttribute('aria-pressed', String(muted));
        card.append(sound);
      }
    }
    overlay.append(card);
  }
  function updateStealth(snapshot, dt) {
    const p = snapshot.player;
    bellTime = Math.max(0, bellTime - Math.max(0, dt));
    let best = null;
    for (const guard of snapshot.guards || []) {
      if (!guard.alive) continue;
      let cue;
      if (guard.attackKind && guard.attackProgress > 0) cue = { rank: 11, label: 'Break sight', icon: 'pursuit' };
      else if (guard.seesPlayer && guard.mode === 'chase') cue = { rank: 10, label: 'Break sight', icon: 'pursuit' };
      else if (guard.mode === 'ring') cue = { rank: 7, label: 'Stop pull', icon: 'bell' };
      else if (guard.mode === 'alarm') cue = { rank: 6, label: 'Stop runner', icon: 'bell' };
      else if (guard.seesPlayer) cue = { rank: 4, label: 'In sight', icon: 'watch' };
      else if (guard.sense === 'sound') cue = { rank: 3, label: 'Heard', icon: 'sound' };
      else if (guard.sense === 'body') cue = { rank: 3, label: 'Body found', icon: 'clue' };
      else if (guard.sense === 'wound' && !guard.lungs) cue = { rank: 2, label: 'Searching', icon: 'search' };
      else if (guard.sense === 'search') cue = { rank: 2, label: 'Searching', icon: 'search' };
      if (!cue) continue;
      const distance = Math.hypot(guard.x - p.x, guard.z - p.z);
      if (!best || cue.rank > best.rank || (cue.rank === best.rank && distance < best.distance)) {
        best = { ...cue, guard, distance, point: guard, strength: guard.awareness || 0 };
      }
    }
    if (bellTime > 0 && bellPos && (!best || best.rank < 10)) {
      best = { rank: 8, label: 'Bell rung', icon: 'bell', point: bellPos, strength: 1 };
    }
    stealthCue.classList.toggle('visible', !!best);
    reticle.classList.toggle('sight-suspicion', best?.icon === 'watch');
    if (!best) return;
    stealthCue.dataset.cue = best.icon;
    const bearing = Math.atan2(best.point.x - p.x, -(best.point.z - p.z)) - p.yaw;
    stealthBearing.style.transform = 'rotate(' + bearing + 'rad)';
    stealthArc.style.strokeDashoffset = String(100 - Math.max(0, Math.min(1, best.strength)) * 100);
    sightArc.style.strokeDashoffset = String(100 - Math.max(0, Math.min(1, best.strength)) * 100);
    if (lastStealthIcon !== best.icon) {
      lastStealthIcon = best.icon;
      stealthIcon.innerHTML = icon(best.icon);
    }
    stealthRole.textContent = best.guard?.role || '';
    stealthLabel.textContent = best.label;
    stealthCue.style.setProperty('--bell-progress', String(best.guard?.bellProgress || 0));
  }
  function update(snapshot, dt = 0, mode = 'playing') {
    if (mode !== currentMode) {
      currentMode = mode;
      hitTime = 0;
      ammoGlow = 0;
      recoveredWeapon = '';
      bellTime = 0;
      bellPos = null;
      reticle.classList.remove('hit');
      setPicker();
      hud.className = 'game-hud mode-' + mode;
      renderMenu(mode, snapshot);
      noticeTime = 0;
      notice.classList.remove('visible');
    }
    if (!snapshot?.player) return;
    hitTime = Math.max(0, hitTime - Math.max(0, dt));
    reticle.classList.toggle('hit', mode === 'playing' && hitTime > 0);
    reticle.style.setProperty('--hit-strength', String(Math.min(1, hitTime / 0.14)));
    const p = snapshot.player;
    touchInteract.hidden = !snapshot.prompt;
    touchInteract.querySelector('span').textContent = 'Seal';
    touchInteract.setAttribute('aria-label', snapshot.prompt || 'Take seal');
    touchTakedown.hidden = !snapshot.takedownId;
    sealPrompt.hidden = !snapshot.prompt;
    takedownPrompt.hidden = !snapshot.takedownId;
    touchRoot.querySelector('[data-touch="crouch"]').setAttribute('aria-pressed', String(!!p.crouched));
    for (const weapon of ['bow', 'crossbow']) {
      touchRoot.querySelector('[data-touch="' + weapon + '"]').setAttribute('aria-pressed', String(p.weapon === weapon));
    }
    objective.textContent = p.seal ? 'Reach the spillway' : 'Recover the brass seal';
    exposureStatus.classList.toggle('shaded', !!p.shaded);
    reticle.classList.toggle('aimed', !!p.aimed);
    reticle.classList.toggle('drawing', p.weapon === 'bow' && p.draw > 0);
    reticle.classList.toggle('full-draw', p.weapon === 'bow' && p.draw >= 0.995);
    reticle.style.setProperty('--draw', String(Math.max(0, Math.min(1, p.draw || 0))));
    exposureLabel.textContent = p.shaded ? 'In shade' : 'In light';
    if (mode === 'playing') updateStealth(snapshot, dt);
    interaction.classList.toggle('visible', !!snapshot.prompt || !!snapshot.takedownId);
    if (snapshot.prompt !== lastPrompt) {
      lastPrompt = snapshot.prompt;
      sealPrompt.querySelector('span').textContent = snapshot.prompt || '';
    }
    if (lastWeapon !== p.weapon) {
      lastWeapon = p.weapon;
      weaponIcon.innerHTML = icon(glyphs[p.weapon] ? p.weapon : 'bow');
      weaponName.textContent = ({bow:'Longbow',crossbow:'Hand crossbow'})[p.weapon] || p.weapon;
    }
    if (p.weapon === 'bow') weaponCount.textContent = String(p.arrows).padStart(2, '0') + ' arrows';
    else if (p.weapon === 'crossbow') weaponCount.textContent =
      String(p.bolts + Number(!!p.loaded)).padStart(2, '0') + ' bolts'
      + (p.reload > 0 ? ' · Reloading' : !p.loaded && p.bolts > 0 ? ' · Reload' : '');
    const progress = p.weapon === 'bow' ? p.draw : p.weapon === 'crossbow' && p.reload > 0 ? 1 - p.reload / 1.8 : 0;
    touchRoot.classList.toggle('has-bow-draw', p.weapon === 'bow' && p.draw > 0);
    touchFire.classList.toggle('has-draw', p.weapon === 'bow' && p.draw > 0);
    touchFire.classList.toggle('has-reload', p.weapon === 'crossbow' && p.reload > 0);
    touchFire.style.setProperty('--draw-progress', String(Math.max(0, Math.min(1, progress || 0))));
    const fireState = p.weapon === 'bow' && p.cooldown > 0 ? 'Wait'
      : p.weapon === 'bow' && !p.arrows ? 'Empty'
      : p.weapon === 'crossbow' && p.reload > 0 ? 'Reloading'
      : p.weapon === 'crossbow' && !p.loaded ? (p.bolts ? 'Reload' : 'Empty')
      : ({bow:'Draw', crossbow:'Fire'})[p.weapon] || 'Use';
    const fireGlyph = ['Reload', 'Reloading'].includes(fireState) ? 'reload' : (glyphs[p.weapon] ? p.weapon : 'bow');
    if (lastFireGlyph !== fireGlyph) {
      lastFireGlyph = fireGlyph;
      touchFire.innerHTML = icon(fireGlyph) + '<span></span>';
    }
    const fireText = touchFire.querySelector('span');
    if (fireText.textContent !== fireState) {
      fireText.textContent = fireState;
      touchFire.setAttribute('aria-label', fireState);
    }
    weaponProgress.classList.toggle('visible', progress > 0);
    weaponProgress.style.setProperty('--progress', String(Math.max(0, Math.min(1, progress || 0))));
    ammoGlow = Math.max(0, ammoGlow - Math.max(0, dt));
    weaponCount.classList.toggle('ammo-recovered', ammoGlow > 0 && recoveredWeapon === p.weapon);
    cinders.forEach((c, i) => c.classList.toggle('spent', i >= p.cinders));
    const blinkReady = snapshot.blinkTarget != null && p.cinders > 0;
    touchBlink.classList.toggle('blink-ready', blinkReady);
    blinkStatus.classList.toggle('blink-ready', blinkReady);
    const blinkHint = blinkReady ? 'Blink landing ready' : p.cinders < 1 ? 'Blink needs a cinder' : 'No blink landing';
    blinkStatus.title = blinkHint;
    blinkStatus.setAttribute('aria-label', blinkHint);
    touchBlink.setAttribute('aria-label', 'Blink, 1 cinder. ' + blinkHint);
    touchHush.classList.toggle('spell-unavailable', p.cinders < 1);
    touchFlash.classList.toggle('spell-unavailable', p.cinders < 2);
    vitals.textContent = [
      p.hp < 100 ? 'Health ' + Math.ceil(p.hp) : '',
      p.hush > 0 ? 'Hush ' + Math.ceil(p.hush) + 's' : ''
    ].filter(Boolean).join('  ·  ');
    noticeTime = Math.max(0, noticeTime - Math.max(0, dt));
    if (!noticeTime) notice.classList.remove('visible');
  }
  function handleEvents(events = []) {
    for (const event of events) {
      if (event.type === 'reject') {
        const reason = isTouchMode() ? event.reason?.replace('Load a bolt with R.', 'Tap Reload to load a bolt.') : event.reason;
        showNotice(reason, 'warning');
      }
      if (event.type === 'seal') showNotice('Seal secured. Reach the spillway.');
      if (event.type === 'recover') {
        recoveredWeapon = event.weapon;
        ammoGlow = 0.7;
      }
      if (event.type === 'bell' && currentMode === 'playing' && event.pos) {
        bellTime = 2.8;
        bellPos = event.pos;
      }
      if (currentMode === 'playing' && event.type === 'impact' && event.ownerId === 'player'
        && event.targetId && event.targetId !== 'player' && event.part !== 'world') {
        hitTime = 0.38;
        reticle.classList.add('hit');
        reticle.style.setProperty('--hit-strength', '1');
      }
      if (event.type === 'hurt') {
        const wash = find('.damage-wash');
        wash.classList.remove('hit');
        void wash.offsetWidth;
        wash.classList.add('hit');
      }
    }
  }
  return {
    update, handleEvents,
    setLockError(message = 'Mouse capture failed. Click the button to try again.') {
      const error = overlay.querySelector('.lock-error');
      if (error) error.textContent = message;
    },
    setMuted(value) {
      muted = !!value;
      const b = overlay.querySelector('.sound-button');
      if (b) {
        b.textContent = muted ? 'Sound off' : 'Sound on';
        b.setAttribute('aria-pressed', String(muted));
      }
    },
    dispose() {
      skip.removeEventListener('click', skipReplay);
      pickerWrap.removeEventListener('click', pickerClick);
      pickerWrap.removeEventListener('pointerup', pickerRelease);
      hud.replaceChildren();
      overlay.replaceChildren();
    }
  };
}
