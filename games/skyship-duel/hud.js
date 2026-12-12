import { ALTITUDE_MIN, ALTITUDE_MAX, DECK_GUN, SHOT, WIND_LEVELS, weatherAt } from './world-model.js';

const ENGINE_ORDERS = ['fast', 'normal', 'slow', 'drift', 'reverse'];
const AIRCRAFT_ORDERS = ['scout', 'attack', 'defend', 'recall'];
const CARDINALS = [
  [0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'],
  [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW'],
];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const degrees = value => `${(Math.round(value) + 360) % 360}°`;
const metres = value => `${Math.round(value).toLocaleString()} m`;
const DAMAGE_CAUSE = { cannon: 'Broadside', aircraft: 'Aircraft strafing', terrain: 'Terrain strike' };
const windDirection = value => {
  const point = CARDINALS.reduce((best, candidate) =>
    Math.abs((((candidate[0] - value) + 540) % 360) - 180)
      < Math.abs((((best[0] - value) + 540) % 360) - 180) ? candidate : best);
  return point[1];
};

function windReading(wind) {
  const air = wind.turbulence < .25 ? 'steady' : wind.turbulence < .49 ? 'gusty' : 'rough';
  const vertical = Math.round(Math.abs(wind.vy));
  const lift = vertical ? ` · ${wind.vy > 0 ? '+' : '−'}${vertical} lift` : '';
  return `To ${windDirection(wind.heading)} ${Math.round(wind.speed)} m/s · ${air}${lift}`;
}

function createMarkup() {
  return `
    <section class="hud-top" aria-label="Flight information">
      <div class="wind-card hud-plate" aria-label="Wind conditions">
        <div class="wind-readings">
          <div><span class="wind-mark" data-now-arrow aria-hidden="true">➝</span><span class="hud-caption">WIND NOW</span><strong data-current-wind>—</strong></div>
          <div class="ordered-wind"><span class="wind-mark" data-order-arrow aria-hidden="true">➝</span><span class="hud-caption">AT <span data-wind-height></span></span><strong data-ordered-wind>—</strong></div>
          <p class="wind-effect" data-wind-effect></p>
          <div class="wind-levels" aria-label="Choose wind altitude">
            <button type="button" data-wind-level="sheltered">${WIND_LEVELS.sheltered} m <small data-level-reading="sheltered"></small></button>
            <button type="button" data-wind-level="upper">${WIND_LEVELS.upper} m <small data-level-reading="upper"></small></button>
          </div>
        </div>
      </div>
      <div class="duel-status" data-duel-status role="status" aria-live="polite"></div>
    </section>

    <section class="telegraph hud-plate" aria-label="Engine telegraph">
      <div class="dial-heading"><span class="hud-caption">ENGINE</span><span class="dial-state" data-engine-state>—</span></div>
      <i class="telegraph-arm" aria-hidden="true"></i>
      <div class="telegraph-list" role="group" aria-label="Set engine speed">
        ${ENGINE_ORDERS.map((order, index) => `<button class="telegraph-stop" type="button" data-engine="${order}" aria-pressed="false" aria-label="${order} engine, keyboard shortcut ${index + 1}"><span class="telegraph-notch"></span><span>${order}</span><kbd>${index + 1}</kbd></button>`).join('')}
      </div>
      <span class="brass-pivot" aria-hidden="true"></span>
    </section>

    <section class="compass hud-plate" aria-label="Heading compass">
      <div class="compass-heading"><span class="hud-caption">BOW</span><strong data-heading-readout>—</strong><span class="ordered-readout"><i></i><span>ORDER</span><span data-ordered-heading>—</span></span></div>
      <div class="compass-rose" aria-label="Order heading in degrees clockwise from north" role="slider" aria-valuemin="0" aria-valuemax="359" tabindex="0">
        <div class="compass-markers">${CARDINALS.map(([heading, label]) => `<span style="--bearing-position:${heading / 3.6}%" class="cardinal ${heading % 90 === 0 ? 'major' : ''}">${label}</span>`).join('')}</div>
        <i class="needle ordered-needle"></i><i class="needle actual-needle"></i><i class="needle track-needle" hidden></i>
        <i class="compass-hub"></i>
      </div>
      <div class="compass-foot"><button type="button" data-turn="-90" aria-keyshortcuts="ArrowLeft">← PORT 90°</button><span data-track>TRACK —</span><button type="button" data-turn="90" aria-keyshortcuts="ArrowRight">90° STARBOARD →</button></div>
    </section>

    <section class="altitude-stack" aria-label="Altitude and firing controls">
      <div class="altimeter hud-plate">
        <div class="altimeter-title"><span class="hud-caption">ALTITUDE</span><strong data-altitude-readout>—</strong></div>
        <div class="altimeter-body">
          <div class="altitude-scale" aria-hidden="true"><i class="actual-altitude-mark"></i><i class="ordered-altitude-mark"></i></div>
          <div class="altitude-ticks" aria-hidden="true"><i data-alt-max></i><i data-alt-tick=".75"></i><i data-alt-tick=".5"></i><i data-alt-tick=".25"></i><i data-alt-min></i></div>
          <label class="sr-only" for="altitude-order">Order altitude</label>
          <input id="altitude-order" type="range" min="100" max="740" step="1" value="420" aria-label="Order altitude">
        </div>
        <div class="altimeter-foot"><span>SHIP</span><span class="ordered-readout"><i></i><span data-ordered-altitude>—</span></span></div>
      </div>
      <div class="fire-readout hud-plate">
        <div class="battery-choice" role="group" aria-label="Broadside battery">
          <button type="button" data-battery="auto">Auto</button><button type="button" data-battery="port">Port</button><button type="button" data-battery="starboard" aria-label="Starboard">Stbd</button>
        </div>
        <div class="fire-solution"><span data-gun-count>NO TARGET</span><strong data-hit-chance>—</strong></div>
        <span class="shot-distance" data-shot-distance></span>
        <span class="shot-distance aim-detail" data-aim-detail></span>
        <span class="reload-track" aria-hidden="true"><i></i></span>
        <span class="gun-status sr-only" data-reload-status role="status"></span>
      </div>
      <button class="fire-button" type="button" data-fire aria-keyshortcuts="Space"><span data-fire-label>GUNS LOADED</span> <kbd hidden>SPACE</kbd></button>
    </section>

    <section class="air-wing hud-plate" aria-label="Air wing orders">
      <div class="air-heading"><span class="hud-caption">AIR WING</span><span data-air-status>READY</span></div>
      <div class="air-orders" role="group" aria-label="Order the air wing">
        ${AIRCRAFT_ORDERS.map((order, index) => `<button type="button" data-aircraft="${order}" aria-pressed="false" aria-label="${order} aircraft order, shortcut ${['Q', 'X', 'E', 'R'][index]}"><span>${order}</span><kbd>${['Q', 'X', 'E', 'R'][index]}</kbd></button>`).join('')}
      </div>
    </section>

    <div class="encounter-overlay" data-encounter hidden>
      <div class="encounter-card hud-plate">
        <span class="encounter-rule"></span><span class="hud-caption" data-encounter-kicker></span>
        <h1 data-encounter-title>SKYSHIP DUEL</h1>
        <p data-encounter-copy></p>
        <button type="button" class="encounter-action" data-encounter-action aria-keyshortcuts="Enter"><span data-encounter-label>TAKE THE HELM</span> <kbd>ENTER</kbd></button>
      </div>
    </div>
    <div class="target-solution" data-target-solution aria-live="polite"><span data-target-guns></span><strong data-target-chance></strong></div>
    <div class="ship-health" aria-label="Ship condition">
      ${[['player', 'OUR SHIP'], ['rival', 'RIVAL']].map(([actor, title]) => `
        <section class="health-unit hud-plate ${actor}-health" aria-label="${title} condition">
          <div class="hull-label"><strong>${title}</strong><span data-hull>100% HULL</span></div>
          <i class="hull-bar"><b></b></i>
          <div class="defense-readout"><span data-port-gun></span><span data-starboard-gun></span></div>
          <div class="damage-readout" data-damage hidden></div>
        </section>`).join('')}
    </div>
    <div class="fall-banner hud-plate" role="status" data-fall hidden><strong data-fall-stage></strong><span data-fall-cause></span></div>`;
}

export function createHud(root, issueOrder) {
  root.innerHTML = createMarkup();
  const element = selector => root.querySelector(selector);
  const nodes = {
    altitudeRange: element('#altitude-order'),
    headingReadout: element('[data-heading-readout]'), orderedHeading: element('[data-ordered-heading]'),
    trackNeedle: element('.track-needle'), track: element('[data-track]'),
    altitudeReadout: element('[data-altitude-readout]'), orderedAltitude: element('[data-ordered-altitude]'),
    actualAltitudeMark: element('.actual-altitude-mark'), orderedAltitudeMark: element('.ordered-altitude-mark'),
    engineState: element('[data-engine-state]'), status: element('[data-duel-status]'),
    currentWind: element('[data-current-wind]'), orderedWind: element('[data-ordered-wind]'),
    nowArrow: element('[data-now-arrow]'), orderArrow: element('[data-order-arrow]'), windHeight: element('[data-wind-height]'),
    windEffect: element('[data-wind-effect]'), gunCount: element('[data-gun-count]'), hitChance: element('[data-hit-chance]'),
    shotDistance: element('[data-shot-distance]'), aimDetail: element('[data-aim-detail]'), fire: element('[data-fire]'),
    reloadTrack: element('.reload-track i'), reloadStatus: element('[data-reload-status]'), airStatus: element('[data-air-status]'),
    fireLabel: element('[data-fire-label]'), fireKey: element('[data-fire] kbd'),
    encounter: element('[data-encounter]'), encounterTitle: element('[data-encounter-title]'),
    encounterCopy: element('[data-encounter-copy]'), encounterKicker: element('[data-encounter-kicker]'),
    encounterAction: element('[data-encounter-action]'), encounterLabel: element('[data-encounter-label]'),
    telegraphArm: element('.telegraph-arm'), telegraphPivot: element('.brass-pivot'),
    targetSolution: element('[data-target-solution]'), targetGuns: element('[data-target-guns]'), targetChance: element('[data-target-chance]'),
    compassRose: element('.compass-rose'),
    fall: element('[data-fall]'), fallStage: element('[data-fall-stage]'), fallCause: element('[data-fall-cause]'),
  };
  const healthReadouts = ['player', 'rival'].map(actor => {
    const card = element(`.${actor}-health`);
    return { actor, card, bar: card.querySelector('b'), hull: card.querySelector('[data-hull]'),
      guns: [card.querySelector('[data-port-gun]'), card.querySelector('[data-starboard-gun]')], damage: card.querySelector('[data-damage]') };
  });
  let state = null;
  let headingOrder = 0;
  let altitudeOrder = ALTITUDE_MIN + Math.round((ALTITUDE_MAX - ALTITUDE_MIN) / 2);
  const windLevels = [...root.querySelectorAll('[data-wind-level]')];
  const batteries = [...root.querySelectorAll('[data-battery]')];

  const send = (type, value) => issueOrder(value === undefined ? { type } : { type, value });
  const sendHeading = value => {
    headingOrder = ((Math.round(value) % 360) + 360) % 360;
    send('heading', headingOrder);
  };
  const sendAltitude = value => {
    altitudeOrder = clamp(Math.round(value), ALTITUDE_MIN, ALTITUDE_MAX);
    nodes.altitudeRange.value = String(altitudeOrder);
    send('altitude', altitudeOrder);
  };

  root.querySelectorAll('[data-engine]').forEach(button => button.addEventListener('click', () => send('engine', button.dataset.engine)));
  root.querySelectorAll('[data-aircraft]').forEach(button => button.addEventListener('click', () => send('aircraft', button.dataset.aircraft)));
  const quarterTurn = angle => sendHeading((state?.player.heading ?? headingOrder) + angle);
  root.querySelectorAll('[data-turn]').forEach(button => button.addEventListener('click', () => quarterTurn(Number(button.dataset.turn))));
  windLevels.forEach(button => button.addEventListener('click', () => sendAltitude(WIND_LEVELS[button.dataset.windLevel])));
  nodes.altitudeRange.min = String(ALTITUDE_MIN);
  nodes.altitudeRange.max = String(ALTITUDE_MAX);
  nodes.altitudeRange.value = String(altitudeOrder);
  element('[data-alt-max]').textContent = `${Math.round(ALTITUDE_MAX)} m`;
  element('[data-alt-min]').textContent = `${Math.round(ALTITUDE_MIN)} m`;
  root.querySelectorAll('[data-alt-tick]').forEach(tick => {
    tick.textContent = String(Math.round(ALTITUDE_MIN + (ALTITUDE_MAX - ALTITUDE_MIN) * Number(tick.dataset.altTick)));
  });
  nodes.compassRose.addEventListener('pointerdown', event => {
    const bounds = nodes.compassRose.getBoundingClientRect();
    const x = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
    sendHeading(Math.min(359, x * 360));
    nodes.compassRose.focus();
  });
  nodes.compassRose.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      sendHeading(headingOrder + (event.key === 'ArrowLeft' ? -5 : 5));
    }
  });
  nodes.altitudeRange.addEventListener('input', () => sendAltitude(Number(nodes.altitudeRange.value)));
  batteries.forEach(button => button.addEventListener('click', () => send('battery', button.dataset.battery)));
  nodes.fire.addEventListener('click', () => { if (state?.shot?.canFire) send('fire'); });
  nodes.encounterAction.addEventListener('click', () => {
    send(state?.phase === 'ready' ? 'start' : 'restart');
  });

  const onKeyDown = event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.isContentEditable
      || ['TEXTAREA', 'SELECT'].includes(target.tagName)
      || (target instanceof HTMLInputElement && target.type !== 'range'));
    if (typing) return;
    const key = /^Key[ADWS]$/.test(event.code) ? event.code.slice(3).toLowerCase() : event.key.toLowerCase();
    if (event.repeat && !['a', 'd', 'w', 's'].includes(key)) return;
    if (/^[1-5]$/.test(key)) {
      event.preventDefault();
      send('engine', ENGINE_ORDERS[Number(key) - 1]);
    } else if (key === 'a' || key === 'd') {
      event.preventDefault();
      const direction = key === 'a' ? -1 : 1;
      const bow = state?.player.heading ?? headingOrder;
      const lead = ((headingOrder - bow + 540) % 360) - 180;
      if (!event.repeat || lead * direction < 25) sendHeading((lead * direction < -5 ? bow : headingOrder) + direction * 5);
    } else if ((key === 'arrowleft' || key === 'arrowright') && target !== nodes.altitudeRange) {
      event.preventDefault();
      quarterTurn(key === 'arrowleft' ? -90 : 90);
    } else if (key === 'w' || key === 's') {
      event.preventDefault();
      sendAltitude(altitudeOrder + (key === 'w' ? 20 : -20));
    } else if (key === 'q' || key === 'x' || key === 'e' || key === 'r') {
      event.preventDefault();
      const order = key === 'q' ? 'scout' : key === 'x' ? 'attack' : key === 'e' ? 'defend' : 'recall';
      send('aircraft', order);
    } else if (key === ' ') {
      event.preventDefault();
      if (state?.shot?.canFire) send('fire');
    } else if (key === 'enter' && ['ready', 'victory', 'defeat'].includes(state?.phase)) {
      event.preventDefault();
      send(state?.phase === 'ready' ? 'start' : 'restart');
    }
  };
  window.addEventListener('keydown', onKeyDown);

  function update(nextState, view = {}) {
    state = nextState;
    if (!state?.player) return;
    const player = state.player;
    headingOrder = player.orderedHeading ?? player.heading;
    altitudeOrder = player.orderedAltitude ?? player.y;
    nodes.altitudeRange.value = String(Math.round(altitudeOrder));
    nodes.headingReadout.textContent = degrees(player.heading);
    nodes.orderedHeading.textContent = degrees(headingOrder);
    nodes.compassRose.setAttribute('aria-valuenow', String(Math.round(headingOrder)));
    nodes.compassRose.style.setProperty('--actual-position', `${player.heading / 3.6}%`);
    nodes.compassRose.style.setProperty('--ordered-position', `${headingOrder / 3.6}%`);
    const speed = Math.hypot(player.vx, player.vz);
    const bearing = (Math.atan2(player.vx, -player.vz) * 180 / Math.PI + 360) % 360;
    nodes.track.textContent = speed > 1 ? `TRACK ${windDirection(bearing)} · ${Math.round(speed)} m/s` : 'TRACK —';
    nodes.trackNeedle.hidden = speed <= 1;
    nodes.trackNeedle.style.left = `${bearing / 3.6}%`;
    nodes.altitudeReadout.textContent = metres(player.y);
    nodes.orderedAltitude.textContent = metres(altitudeOrder);
    const altitudePercent = value => `${100 * clamp((value - ALTITUDE_MIN) / (ALTITUDE_MAX - ALTITUDE_MIN), 0, 1)}%`;
    nodes.actualAltitudeMark.style.bottom = altitudePercent(player.y);
    nodes.orderedAltitudeMark.style.bottom = altitudePercent(altitudeOrder);
    const engine = player.engine ?? 'normal';
    nodes.engineState.textContent = engine.toUpperCase();
    root.querySelectorAll('[data-engine]').forEach(button => {
      const active = button.dataset.engine === engine;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', String(active));
      if (active) {
        const y = 32 + ENGINE_ORDERS.indexOf(engine) * 23;
        nodes.telegraphPivot.style.top = `${y}px`;
        nodes.telegraphArm.style.top = `${y + 3}px`;
      }
    });

    const wind = state.wind;
    if (wind) {
      nodes.currentWind.textContent = windReading(wind);
      nodes.nowArrow.style.transform = `rotate(${wind.heading - 90}deg)`;
      const course = headingOrder * Math.PI / 180;
      const crosswind = wind.vx * Math.cos(course) + wind.vz * Math.sin(course);
      const tailwind = wind.vx * Math.sin(course) - wind.vz * Math.cos(course);
      const following = Math.abs(tailwind) >= Math.abs(crosswind);
      const push = following ? tailwind >= 0 ? 'Tailwind' : 'Headwind' : crosswind >= 0 ? 'Push to starboard' : 'Push to port';
      nodes.windEffect.textContent = Math.max(Math.abs(crosswind), Math.abs(tailwind)) >= 1
        ? `On ordered course: ${push} ${Math.round(Math.abs(following ? tailwind : crosswind))} m/s` : 'Light air on ordered course';
    }
    const orderedWind = state.orderedWind;
    if (orderedWind) {
      nodes.windHeight.textContent = metres(altitudeOrder);
      nodes.orderedWind.textContent = windReading(orderedWind);
      nodes.orderArrow.style.transform = `rotate(${orderedWind.heading - 90}deg)`;
    }
    for (const button of windLevels) {
      const altitude = WIND_LEVELS[button.dataset.windLevel];
      const forecast = weatherAt(player.x, altitude, player.z, state.time);
      button.firstElementChild.textContent = `To ${windDirection(forecast.heading)} ${Math.round(forecast.speed)} m/s`;
      button.setAttribute('aria-pressed', String(altitudeOrder === altitude));
    }

    const shot = state.shot ?? {};
    const hasTarget = Boolean(state.rivalVisible && shot.side);
    const onTarget = hasTarget && shot.chance >= .005;
    const correction = shot.yawCorrection ?? 0;
    const angle = Math.round(Math.abs(correction));
    const turnInstruction = `Turn ${angle}° ${correction > 0 ? 'starboard' : 'port'}`;
    const aimResult = shot.chance >= .61 ? 'Clean shot' : shot.chance >= .33 ? 'Fair shot' : 'Weak shot';
    for (const button of batteries) button.setAttribute('aria-pressed', String(button.dataset.battery === state.battery));
    const battery = shot.side === 'port' ? 'PORT' : 'STBD';
    nodes.gunCount.textContent = `${battery} · ${shot.guns} GUNS`;
    nodes.hitChance.textContent = hasTarget ? `${Math.round(shot.chance * 100)}%` : '';
    const aim = shot.reason === 'Turn onto target' ? turnInstruction
      : shot.reason === 'Match target height' ? `${shot.elevation > 0 ? 'Climb' : 'Descend'} to target`
      : shot.reason;
    nodes.shotDistance.textContent = hasTarget && Number.isFinite(shot.range) ? `${Math.round(shot.range)} m to rival` : 'No contact';
    nodes.aimDetail.textContent = onTarget ? `${aimResult} · ~${(shot.guns * shot.chance).toFixed(1)} hits` : hasTarget ? aim || '' : '';
    const reloading = Math.max(0, player.reload ?? 0);
    const canFire = Boolean(shot.canFire);
    const isReloading = state.phase === 'running' && reloading > 0;
    nodes.fire.disabled = !canFire;
    nodes.fire.classList.toggle('is-ready', canFire);
    nodes.fire.classList.toggle('is-reloading', isReloading);
    nodes.fireLabel.textContent = state.loss ? 'CEASE FIRE' : isReloading ? 'RELOADING' : canFire ? 'FIRE' : 'GUNS LOADED';
    nodes.fire.setAttribute('aria-label', isReloading ? 'Reloading' : canFire ? `Fire ${shot.side} broadside` : 'Cease fire');
    nodes.fireKey.hidden = !canFire && !isReloading;
    nodes.fireKey.textContent = isReloading ? `${Math.max(.1, Math.ceil(reloading * 10) / 10).toFixed(1)}s` : 'SPACE';
    const reloadStatus = isReloading ? 'Reloading guns' : canFire ? 'Guns loaded, fire when ready' : 'Guns loaded';
    if (reloadStatus !== nodes.reloadStatus.textContent) nodes.reloadStatus.textContent = reloadStatus;
    const reloadLength = Math.max(1, SHOT.reload ?? shot.reloadDuration ?? 6.4);
    nodes.reloadTrack.style.transform = `scaleX(${clamp(1 - reloading / reloadLength, 0, 1)})`;
    nodes.reloadTrack.parentElement.classList.toggle('reloading', isReloading);
    nodes.reloadTrack.parentElement.hidden = Boolean(state.loss);

    const aircraft = state.aircraft ?? { mode: 'ready', units: [] };
    const playerUnits = aircraft.units.filter(unit => unit.team === 'player');
    const airMode = aircraft.mode === 'ready' && playerUnits.length ? 'SCOUT' : aircraft.mode.toUpperCase();
    const available = aircraft.mode !== 'lost';
    nodes.airStatus.textContent = playerUnits.length ? `${airMode} · ${playerUnits.length}` : airMode;
    root.querySelectorAll('[data-aircraft]').forEach(button => {
      const mode = aircraft.mode;
      const selected = button.dataset.aircraft === mode;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.disabled = state.phase !== 'running' || !available || (button.dataset.aircraft === 'recall'
        ? !playerUnits.length
        : !playerUnits.length && mode !== 'ready');
    });
    for (const { actor, card, bar, hull, guns, damage } of healthReadouts) {
      const ship = state[actor];
      const percent = Math.ceil(ship.hp / ship.maxHp * 100);
      card.hidden = actor === 'rival' && !state.rivalVisible;
      card.classList.toggle('critical-hull', percent <= 30);
      bar.style.transform = `scaleX(${percent / 100})`;
      hull.textContent = `${percent}% HULL`;
      ship.defenses.forEach((gun, i) => {
        const condition = gun.hp > 0 ? `${Math.ceil(gun.hp / DECK_GUN.hp * 100)}%` : 'OUT';
        guns[i].textContent = `${i === 0 ? 'PORT AA' : 'STBD AA'} ${condition}`;
        guns[i].classList.toggle('gun-disabled', gun.hp === 0);
      });
      damage.hidden = !ship.damage || state.time - ship.damage.time > 4;
      if (!damage.hidden) damage.textContent = `−${Math.round(ship.damage.amount)} HULL · ${DAMAGE_CAUSE[ship.damage.cause]}`;
    }
    nodes.status.textContent = state.notice ?? (state.phase === 'running' ? 'ENGAGEMENT' : '');
    const ended = state.phase === 'victory' || state.phase === 'defeat';
    const falling = state.phase === 'falling';
    nodes.encounter.hidden = state.phase !== 'ready' && !ended;
    nodes.fall.hidden = !falling;
    const loss = state.loss;
    if (loss) {
      const shipName = loss.actor === 'player' ? 'OUR SHIP' : 'RIVAL';
      nodes.fallStage.textContent = `${shipName} · ${loss.crashed ? 'CRASHED' : 'FALLING'}`;
      const aftermath = loss.cookedOff ? 'Gun deck cooked off' : loss.cookoff ? 'Gun deck fire spreading' : 'Lift lost';
      nodes.fallCause.textContent = `${DAMAGE_CAUSE[loss.cause]} · ${aftermath}`;
    }
    nodes.encounterKicker.textContent = ended ? 'ENGAGEMENT ENDED' : '';
    nodes.encounterTitle.textContent = state.phase === 'victory' ? 'RIVAL CRASHED' : state.phase === 'defeat' ? 'OUR SHIP CRASHED' : 'SKYSHIP DUEL';
    nodes.encounterCopy.textContent = ended && loss ? `${DAMAGE_CAUSE[loss.cause]} caused the loss of lift.${loss.cookedOff ? ' The gun deck cooked off.' : ''}` : '';
    nodes.encounterLabel.textContent = state.phase === 'ready' ? 'TAKE THE HELM' : 'SAIL AGAIN';
    root.classList.toggle('is-ready', state.phase === 'ready');
    root.classList.toggle('is-ended', ended);
    const anchor = view.target;
    root.style.setProperty('--target-x', `${anchor ? clamp(anchor.x, 12, window.innerWidth - 12) : -120}px`);
    root.style.setProperty('--target-y', `${anchor ? clamp(anchor.y, 12, window.innerHeight - 12) : -120}px`);
    root.classList.toggle('has-shot-target', Boolean(anchor && hasTarget));
    nodes.targetSolution.hidden = !anchor || !hasTarget || falling || ended;
    if (!nodes.targetSolution.hidden) {
      nodes.targetSolution.style.left = `${clamp(anchor.x, Math.min(92, window.innerWidth / 2), Math.max(window.innerWidth - 92, window.innerWidth / 2))}px`;
      nodes.targetSolution.style.top = `${clamp(anchor.y - 22, 42, window.innerHeight - 12)}px`;
      nodes.targetGuns.textContent = onTarget ? `${Math.round(shot.chance * 100)}% HIT` : aim || '0% HIT';
      nodes.targetChance.textContent = `${Math.ceil(state.rival.hp / state.rival.maxHp * 100)}% HULL`;
    }
  }

  return { update };
}
