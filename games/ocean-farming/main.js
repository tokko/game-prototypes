import { recipes, materialText } from './workshop.js';
import { fishingHint } from './fishing.js';
import * as THREE from 'three';
import { createWorld } from './world.js';
import { createReef } from './reef.js';
import { createProps } from './props.js';
import { createFarm } from './farm.js';
import { createHarvestHands } from './harvest-hands.js';
import { createOysterHands } from './oyster-hands.js';
import { createDiver } from './diver.js';
import { createRoster } from './roster-view.js';
import { createEmployees } from './employees.js';
import { createChart, workBoatPlace } from './chart.js';
import { lampAvailable } from './gear.js';
import { crewDetails, crewTasks, shiftLengths } from './crew.js';
import { createOceanAudio } from './audio.js';
import { loadCamp, saveCamp } from './save.js';
import { createAuction } from './auction-view.js';
import { actions, advance, airCapacity, baits, bearing, buildList, workshop, planGoal, stillHint, farmHint, farmJobs, farmStatus, ground, leviathanAt, objective,
  nearSleeper, offshore, passageDuration, places, sleepDuration, start, tick, turn } from './rules.js';

const byId = id => document.getElementById(id);
const scene = new THREE.Scene();
const walkingFov = 66;
const camera = new THREE.PerspectiveCamera(walkingFov, 1, 0.065, 1550);
scene.add(camera);
const diveLight=new THREE.SpotLight(0xcfe8e5,34,16,.39,.69,2);
diveLight.name='Dive lamp beam';
diveLight.position.set(.085,-.055,-.05);
diveLight.target.position.set(.04,-.26,-15);
diveLight.visible=false;
camera.add(diveLight,diveLight.target);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const canvas = renderer.domElement;
byId('stage').append(canvas);
const causticMap = new THREE.TextureLoader().load(new URL('./assets/caustic-focus.webp',import.meta.url).href);
causticMap.wrapS = causticMap.wrapT = THREE.RepeatWrapping;
const world = createWorld(scene, camera, causticMap);
const reef = createReef(scene, { causticMap, lightThroughWater: world.lightThroughWater, night: world.night,
  kelpAtlas: new URL('./assets/kelp-blades.webp',import.meta.url) });
const props = createProps(scene, camera, renderer, world.daylightTexture);
const farm = createFarm(scene, { causticMap, lightThroughWater: world.lightThroughWater, night: world.night });
const harvestHands = createHarvestHands(camera);
const oysterHands=createOysterHands(camera);
const updateDiver = createDiver(scene, renderer);
const updateEmployees=createEmployees(scene,renderer);
const keys = new Set();
const held = new Map();
const move = { x: 0, y: 0 };
const look = { x: 0, y: 0 };
let reelPointer=null;
const drag = { x: 0, y: 0 };
const actionButtons = [...byId('actions').children];
const baitButtons = [...byId('bait').children];
const buildOpen=byId('build-open'), buildPanel=byId('build-panel');
const farmOpen=byId('farm-open'), farmPanel=byId('farm-panel'), farmClose=byId('farm-close');
const farmButtons=[...farmPanel.querySelectorAll('[data-job]')];
const shiftButtons=[...farmPanel.querySelectorAll('[data-shift]')];
const chartOpen=byId('chart-open'), chartPanel=byId('chart-panel');
const lampButton=byId('lamp');
const soundButton=byId('sound');
const audio=createOceanAudio();
soundButton.hidden=!audio.supported;
soundButton.setAttribute('aria-pressed',String(audio.enabled()));
let state = loadCamp();
let nextSaveAt=state.elapsed+12;
let queuedBait, queuedAction, queuedShift, queuedLamp=false, levelView=false, lastFrame, accumulator = 0;
let faceSite = '';
const market=createAuction({getState:()=>state,saveCamp,clearInput,bindButton});
const showRoster=createRoster({getState:()=>state,saveCamp,bindButton});
const drawChart=createChart(chartPanel,{ground,places,offshore,bindButton,getState:()=>state,onWaypoint:id=>{
  state.buildPlan='';
  state.project=null;
  state.chart.waypoint=id;
  saveCamp(state);
}});

// Each stick, depth button and free-look drag owns a separate pointer.
function bindPointer(element, update, end) {
  element.addEventListener('pointerdown', event => {
    if (event.button !== 0 || held.has(element)) return;
    event.preventDefault();
    element.setPointerCapture(event.pointerId);
    held.set(element, { id: event.pointerId, end });
    update(event, true);
  });
  element.addEventListener('pointermove', event => {
    if (held.get(element)?.id === event.pointerId) update(event, false);
  });
  const release = event => {
    if (held.get(element)?.id !== event.pointerId) return;
    held.delete(element);
    end(event.type === 'pointerup');
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) element.addEventListener(type, release);
}

function stick(id, axes) {
  const control = byId(id);
  const handle = control.querySelector('i');
  const cameraStick = axes === look;
  let centerTap;
  bindPointer(control, (event, first) => {
    if (cameraStick && first) {
      faceSite = '';
      centerTap = true;
    }
    const box = control.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const radius = box.width * 0.33;
    const distance = Math.hypot(x, y);
    const deadZone = cameraStick ? .21 : .17;
    const power = clamp((distance / radius - deadZone) / (1 - deadZone), 0, 1);
    if (power > 0) centerTap = false;
    // Forgive off-centre thumbs when swimming straight or steering the skiff.
    const straight = cameraStick ? .16 : event.pointerType === 'touch' ? .22 : 0;
    const horizontal = Math.sign(x) * Math.max(0, Math.abs(x) - straight * Math.abs(y));
    const vertical = Math.sign(y) * Math.max(0, Math.abs(y) - straight * Math.abs(x));
    const scale = 1 / (Math.hypot(horizontal, vertical) || 1);
    // Keep fine aiming slow near the centre, with a full turn at the rim.
    const response = cameraStick ? power * (.36 + .64 * power) : power;
    axes.x = horizontal * scale * response;
    axes.y = vertical * scale * response;
    handle.style.transform = 'translate(' + horizontal * scale * power * radius + 'px,' + vertical * scale * power * radius + 'px)';
  }, released => {
    if (cameraStick && centerTap && released) levelView = true;
    axes.x = axes.y = 0;
    handle.style.transform = '';
  });
}
stick('move', move);
stick('look', look);
const up = byId('up'), down = byId('down'), lookPad = byId('look');
for (const button of [up, down]) {
  bindPointer(button, () => button.setAttribute('aria-pressed', 'true'), () => button.removeAttribute('aria-pressed'));
}
function dragToLook(element) {
  let x, y, axis, touch;
  bindPointer(element, (event, first) => {
    if (first) {
      faceSite = '';
      touch = event.pointerType === 'touch';
      x = event.clientX;
      y = event.clientY;
      axis = '';
      return;
    }
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    // Decide once per swipe. A thumb's curved path can't introduce pitch mid-turn.
    if (!axis) {
      if (touch && Math.hypot(dx, dy) < 7) return;
      if (touch && Math.abs(dx) > Math.abs(dy) * 1.16) axis = 'turn';
      else if (touch && Math.abs(dy) > Math.abs(dx) * 1.7) axis = 'tilt';
      else axis = 'free';
    }
    const shortSide = Math.min(innerWidth, innerHeight);
    const sensitivity = touch ? 1.48 / clamp(shortSide, 370, 560) : 2.8 / shortSide;
    if (axis !== 'tilt') drag.x += dx * sensitivity;
    if (axis !== 'turn') drag.y += dy * sensitivity * (touch ? .78 : 1);
    x = event.clientX;
    y = event.clientY;
  }, released => {
    if (!released || axis) return;
    if (touch && !marker.hidden && !state.boat.aboard) {
      const box = marker.getBoundingClientRect();
      if (x >= box.left-10 && x <= box.right+10 && y >= box.top-10 && y <= box.bottom+10) {
        faceSite = objective(state)[1];
      }
    }
  });
}
dragToLook(canvas);

function clearInput() {
  keys.clear();
  reelPointer=null;
  faceSite = '';
  for (const [element, { id, end }] of held) {
    end();
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
  }
  held.clear();
  drag.x = drag.y = 0;
  levelView=false;
  queuedBait = queuedAction = queuedShift = lastFrame = undefined;
  queuedLamp=false;
  accumulator = 0;
}
function restart() {
  clearInput();
  closeFarm(false);
  if (buildPanel.open) buildPanel.close();
  if (chartPanel.open) chartPanel.close();
  if (market.panel.open) market.panel.close();
  state = start();
  nextSaveAt=12;
  saveCamp(state);
  render(0);
}
function closeFarm(focus=true) {
  if (farmPanel.hidden) return;
  farmPanel.hidden=true;
  farmOpen.setAttribute('aria-expanded','false');
  if (focus) farmOpen.focus();
}

function showFarmJobs(s) {
  write(byId('farm-coins'),s.farm.coins+' coins');
  showRoster(s);
  if (s.crew.hired) {
    const tasks=crewTasks(s);
    const selected=queuedShift ?? (s.crew.assigned ? s.crew.assignment : '');
    for (const button of shiftButtons) {
      const task=button.dataset.shift;
      button.hidden=!!task && !tasks.includes(task);
      button.setAttribute('aria-pressed',String(selected===task));
    }
    const details=crewDetails(s);
    write(byId('crew-status'),details.status);
    write(byId('crew-supplies'),details.supplies);
    write(byId('crew-contents'),details.contents ? 'In crate · '+details.contents : '');
    byId('crew-drying').hidden=s.dryer.mode!=='kelp';
  }
  const jobs=farmJobs(s);
  for (const button of farmButtons) {
    const id=button.dataset.job;
    const job=jobs.find(entry=>entry.id===id);
    button.hidden=!!id && !job;
    button.setAttribute('aria-pressed',String((s.trackedJob ?? '')===id));
    if (job) write(button.querySelector('small'),job.status);
  }
}

bindButton(farmOpen,()=>{
  if (state.phase!=='farm' || state.sleep || state.passage) return;
  clearInput();
  showFarmJobs(state);
  farmPanel.hidden=false;
  farmPanel.querySelector('.farm-card').scrollTop=0;
  farmOpen.setAttribute('aria-expanded','true');
  farmClose.focus();
});
bindButton(farmClose,()=>closeFarm());
for (const button of shiftButtons) {
  const task=button.dataset.shift;
  if (task) {
    const duration=document.createElement('small');
    duration.textContent=shiftLengths[task]+' s';
    button.append(duration);
  }
  bindButton(button,()=>{ queuedShift=task; });
}
farmPanel.addEventListener('pointerdown',event=>{ if (event.target===farmPanel) closeFarm(); });
for (const button of farmButtons) bindButton(button,()=>{
  state.buildPlan='';
  state.project=null;
  state.trackedJob=button.dataset.job;
  state.chart.waypoint='';
  saveCamp(state);
  closeFarm();
});
function choosePlan(id,mode) {
  if (mode) {
    if (!workshop.begin(state,id,mode)) return;
  } else {
    state.project=null;
    state.buildPlan=id==='still' ? 'findStill' : id;
    if (id) state.chart.waypoint='';
  }
  saveCamp(state);
  buildPanel.close();
}
function showWorkshop() {
  const s=state;
  write(byId('build-stock'),materialText(s.stock)+' · '+s.farm.coins+' coins');
  byId('build-craft').replaceChildren();
  byId('build-kits').replaceChildren();
  byId('build-clear').hidden=!(s.project || s.buildPlan);
  byId('build-store').hidden=!s.farm.deliveries;
  for (const button of buildPanel.querySelectorAll('[data-buy]')) button.disabled=s.farm.coins<1;
  for (const plan of buildList(s)) {
    const row=document.createElement('div');
    const item=recipes[plan.id];
    const button=document.createElement('button');
    button.type='button';
    button.dataset.plan=plan.id;
    button.setAttribute('aria-pressed',String(plan.id===(s.project?.id || s.buildPlan)));
    button.disabled=plan.built ? !item : !!(plan.lock || plan.short);
    const detail=document.createElement('small');
    detail.textContent=plan.built ? (item ? 'Move free' : 'Built') : plan.lock || plan.detail;
    button.append(plan.label,detail);
    bindButton(button,()=>choosePlan(plan.id,item ? (plan.built ? 'move' : 'craft') : ''));
    row.append(button);
    if (item && plan.built) {
      const find=document.createElement('button');
      find.type='button';
      find.dataset.locate=plan.id;
      find.textContent='Find';
      bindButton(find,()=>choosePlan(plan.id));
      row.append(find);
    }
    if (item && s.farm.deliveries && !plan.built && !plan.lock) {
      const kit=document.createElement('button');
      kit.type='button';
      kit.dataset.kit=plan.id;
      kit.textContent=s.farm.kits ? 'Use kit · '+s.farm.kits+' held' : 'Ready-made · '+item.price+' coins';
      kit.disabled=!s.farm.kits && s.farm.coins<item.price;
      bindButton(kit,()=>choosePlan(plan.id,'kit'));
      row.append(kit);
    }
    byId(item ? 'build-craft' : 'build-kits').append(row);
  }
}
bindButton(buildOpen,()=>{
  clearInput();
  showWorkshop();
  buildPanel.showModal();
  buildPanel.scrollTop=0;
});
for (const button of buildPanel.querySelectorAll('[data-buy]')) {
  bindButton(button,()=>{
    if (!workshop.buy(state,button.dataset.buy)) return;
    saveCamp(state);
    showWorkshop();
  });
}
bindButton(byId('turn-build'),()=>{ queuedAction='rotateBuild'; });
bindButton(byId('cancel-build'),()=>{ queuedAction='cancelBuild'; });
bindButton(byId('build-close'),()=>buildPanel.close());
bindButton(byId('build-clear'),()=>choosePlan(''));
buildPanel.addEventListener('close',()=>{ clearInput(); buildOpen.focus(); });
bindButton(chartOpen,()=>{
  if (state.phase!=='farm' || state.sleep || state.passage) return;
  clearInput();
  drawChart();
  chartPanel.showModal();
});
bindButton(byId('chart-close'),()=>chartPanel.close());
chartPanel.addEventListener('close',()=>{
  clearInput();
  if (!chartOpen.hidden) chartOpen.focus();
});
function bindButton(button, activate) {
  let touch = null;
  let actionId;
  button.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || touch !== null) return;
    touch = event.pointerId;
    actionId = button.dataset.id;
  });
  button.addEventListener('pointercancel', event => { if (touch === event.pointerId) touch = null; });
  button.addEventListener('pointerup', event => {
    if (event.pointerId !== touch) return;
    touch = null;
    if (!button.disabled && actionId === button.dataset.id
        && button.contains(document.elementFromPoint(event.clientX,event.clientY))) activate();
  });
  button.addEventListener('click', event => {
    if (event.pointerType !== 'touch' && !event.sourceCapabilities?.firesTouchEvents) activate();
  });
}
bindButton(byId('restart'), restart);
bindButton(lampButton,()=>{ queuedLamp=true; });
function toggleSound() {
  audio.toggle();
  soundButton.setAttribute('aria-pressed',String(audio.enabled()));
}
bindButton(soundButton,toggleSound);
window.addEventListener('pointerup',event=>{
  if (event.isTrusted && event.target!==soundButton) audio.wake();
});
for (const button of baitButtons) bindButton(button, () => { queuedBait = button.dataset.bait; });
for (const button of actionButtons) {
  bindButton(button, () => { queuedAction = button.dataset.id; });
  button.addEventListener('pointerdown',event=>{
    if (event.button!==0 || button.dataset.id!=='reel' || reelPointer!==null) return;
    button.setPointerCapture(event.pointerId);
    reelPointer=event.pointerId;
  });
  for (const type of ['pointercancel','pointerup','lostpointercapture']) {
    button.addEventListener(type,event=>{ if (event.pointerId===reelPointer) reelPointer=null; });
  }
}
const controls = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'Space', 'KeyE', 'KeyR','KeyF','KeyM',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Digit1', 'Digit2']);
window.addEventListener('keydown', event => {
  if (chartPanel.open || buildPanel.open || market.panel.open) return;
  if (!farmPanel.hidden) {
    if (event.code==='Escape') {
      event.preventDefault();
      closeFarm();
    } else if (event.code==='Tab') {
      const first=farmClose, last=farmButtons.at(-1);
      if (event.shiftKey && document.activeElement===first || !event.shiftKey && document.activeElement===last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    return;
  }
  if (state.project && (event.code==='Escape' || event.code==='KeyR')) {
    if (!event.repeat) queuedAction=event.code==='Escape' ? 'cancelBuild' : 'rotateBuild';
    event.preventDefault();
    return;
  }
  if (!controls.has(event.code) || event.ctrlKey || event.altKey || event.metaKey) return;
  event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'KeyR') restart();
  if (event.code === 'KeyE') queuedAction = actionOptions(state)[0]?.id;
  if (event.code==='KeyF') queuedLamp=true;
  if (event.code==='KeyM') toggleSound();
  else if (event.isTrusted) audio.wake();
  if (event.code === 'Digit1') queuedBait = 'shrimp';
  if (event.code === 'Digit2') queuedBait = 'worm';
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) saveCamp(state);
  audio.visibility();
  clearInput();
});
window.addEventListener('pagehide',()=>saveCamp(state));
window.addEventListener('contextmenu', event => event.preventDefault());

function siteLocation(s,id) {
  if (id === 'leviathan') return leviathanAt(s.elapsed-s.revealTime);
  return id === 'workBoat' ? workBoatPlace(s) : workshop.site(s,id);
}

function steeringYaw() {
  const manual = ((keys.has('ArrowLeft') - keys.has('ArrowRight')) * 2.25 - look.x * 1.85) * tick - drag.x;
  if (!faceSite) return manual;
  if (manual || queuedAction || state.boat.aboard || faceSite !== objective(state)[1]) {
    faceSite = '';
    return manual;
  }
  const angle = turn(bearing(state,siteLocation(state,faceSite)) - state.yaw);
  const limit = 4.2 * tick;
  if (Math.abs(angle) <= limit) faceSite = '';
  return clamp(angle, -limit, limit);
}

function step() {
  advance(state, {
    forward: keys.has('KeyW') - keys.has('KeyS') - move.y,
    right: keys.has('KeyD') - keys.has('KeyA') + move.x,
    vertical: (keys.has('Space') || held.has(up)) - (keys.has('KeyQ') || held.has(down)),
    yaw: levelView && state.boat.aboard ? turn(state.boat.heading-state.yaw) : steeringYaw(),
    pitch: levelView ? -.08 - state.pitch : ((keys.has('ArrowUp') - keys.has('ArrowDown')) * 1.45 - look.y * 1.15) * tick - drag.y,
    reeling: keys.has('KeyE') || reelPointer!==null,
    looking: held.has(canvas) || held.has(lookPad),
    bait: queuedBait, action: queuedAction, shift:queuedShift, toggleLamp:queuedLamp, surveyTarget:reef.surveyFocus(),
  });
  if (queuedAction || queuedShift!==undefined || queuedLamp || state.elapsed>=nextSaveAt) {
    saveCamp(state);
    nextSaveAt=state.elapsed+12;
  }
  drag.x = drag.y = 0;
  levelView=false;
  queuedAction = queuedBait = queuedShift = undefined;
  queuedLamp=false;
}

const marker = byId('marker');
const markerText = marker.querySelector('b');
const projected = new THREE.Vector3();
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
function write(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
function guide(s, id, eligible, prepping) {
  marker.hidden = !id || s.phase === 'line' || prepping;
  if (marker.hidden) return;
  const giant = id === 'leviathan';
  const target = siteLocation(s,id);
  const range = Math.hypot(s.x - target.x, s.z - target.z);
  const angle = turn(bearing(s, target) - s.yaw);
  projected.set(target.x, target.y, target.z).project(camera);
  const behind = projected.z > 1 || projected.z < -1;
  const side = behind ? -Math.sign(angle) : Math.abs(projected.x) > 0.9 ? Math.sign(projected.x) : 0;
  const above = !behind && Math.abs(projected.y) > 0.76;
  const depthTarget=id==='bed' || id==='secondRope' || id==='wild' || id==='crownClam';
  const needsDive=s.wet && !eligible && depthTarget && s.y>target.y;
  const needsRise=s.wet && !eligible && depthTarget && s.y<target.y-1.6;
  // The kelp waypoint sits directly behind the animal as it rises.
  const ambush=id==='wild' && s.y<-12 && s.elapsed-s.ambushAt<9.5 && Math.abs(angle)<.86;
  marker.hidden = ambush || ((id==='tidePools' || id==='sunMat') && range<3.4)
    || (giant && !side && !above) || (!giant && range < 0.85 && id !== 'reef' && !needsDive && !needsRise)
    || (!side && !above && range < 3.6 && s.wet && id === 'reef')
    || (!side && !above && range < 2.8 && (eligible || s.phase === 'grilling' || s.still === 'working' && id === 'still'));
  if (marker.hidden) return;
  const x = side || projected.x;
  const lift = id==='crownClam' ? .26*clamp((16-range)/9,0,1)
    : s.wet && id === 'reef' && range < 6 ? .24 * (1.-range/12) : 0;
  const y = behind ? -.28 : projected.y + lift;
  const direction = side < 0 ? '◀ ' : side > 0 ? '▶ ' : above ? (y > 0 ? '▲ ' : '▼ ') : '';
  const label = giant ? 'Deep water' : needsRise && range<2.8 ? 'Rise · '+target.name : needsDive && range < 2.8 ? 'Hold Dive · '+target.name
    : target.name + ' · ' + Math.round(depthTarget ? Math.hypot(range,s.y-target.y) : range) + ' m';
  write(markerText, direction + label);
  marker.style.left = clamp((1 + x) * innerWidth / 2, 70, innerWidth - 70) + 'px';
  const top=x<-.34 || x>.56 ? (s.phase==='farm' ? 184 : 149) : 114;
  marker.style.top = clamp((1 - y) * innerHeight / 2, top, innerHeight - 130) + 'px';
}

const finePointer = matchMedia('(pointer: fine)');
function hint(s) {
  if (s.sleep || s.passage) return '';
  if (s.dining) return s.served ? 'You ate grilled ' + s.fish.toLowerCase() + ' and drank fresh water.' : 'Grilled ' + s.fish.toLowerCase() + ' · Fresh water';
  if (s.farm.harvestPending || s.phase==='filleting') return '';
  if (s.boat.aboard) return s.boat.grounded ? 'Shallows · Reverse and turn' :
    'Move to steer · Look to orbit · Tap centre to follow';
  if (s.phase==='line') return fishingHint(s.line);
  if (nearSleeper(s) && !s.project) {
    if (s.stir>.12) return 'The seabed stirs. Stop kicking!';
    if (s.gathered.crownClam) return 'Leave quietly. The clam bed renews at dawn.';
    if (s.gliding) return 'Look down at the blue shell. Keep your kicks gentle.';
    return finePointer.matches ? 'Press E to glide quietly toward the blue clam.'
      : 'Tap Glide to approach the blue clam quietly.';
  }
  if (s.farm.crownClams && !s.wet && !s.project && Math.hypot(s.x-places.oysterTrade.x,s.z-places.oysterTrade.z)<7)
    return 'Sell your crown clam at the shellfish stall west of camp.';
  const plan=planGoal(s);
  if (plan) {
    if (s.project) {
      const pickup=workshop.nextPickup(s);
      if (pickup) return recipes[s.project.id].name+' needs '+materialText(pickup.need)+
        (pickup.node ? '. Follow the diamond.' : '. Supplies return with the tide.');
      const ghost=workshop.preview(s);
      if (ghost.issue) return ghost.issue;
      return finePointer.matches ? 'Aim to position · R rotate · E place · Esc cancel' : 'Move and look to position. Rotate to turn the frame.';
    }
    if (plan[1]==='mooring') return 'Surface at the landing to cross back.';
    if (s.buildPlan==='still' || s.buildPlan==='findStill') return stillHint(s);
    if (recipes[s.buildPlan]) return 'Follow the diamond to your '+recipes[s.buildPlan].name.toLowerCase()+'.';
    return 'Install the kit at the marked site. Payment is due on assembly.';
  }
  if (s.phase==='meal' && s.campTime!==null) return 'Grilled '+s.fish.toLowerCase()+' · Ready to eat';
  if (s.phase==='reef' && s.z>offshore/2 && !finePointer.matches) {
    if (s.still==='working' && !s.wet) return stillHint(s);
    return s.wet ? 'Take the skiff 1 km offshore for the buyer’s kelp.'
      : s.still==='packed' ? 'Start the still in Build before sailing. Tap the diamond to face the skiff.'
      : 'Tap the diamond to face the skiff. Push up to move.';
  }
  if (s.phase==='reef' && s.wet && s.z<offshore/2) {
    return finePointer.matches ? 'Swim where you look · Q to dive · Space to surface'
      : 'Hold Look to aim down. Swim forward to dive. Tap the centre to level.';
  }
  const kelp = farmHint(s);
  if (kelp) return kelp;
  if (s.phase === 'return') return 'Turn toward the beach and swim ashore.';
  if (s.phase === 'bait') return 'Look for washed-up seaweed on the sand.';
  if (s.phase === 'fish') {
    if (!s.bait) return finePointer.matches ? 'Choose with 1 or 2 · E to cast and reel' : 'Each bait attracts a different fish.';
    return (s.bait === 'worm' ? 'Sandworm' : 'Shore shrimp') + ' → ' + baits[s.bait];
  }
  if (s.phase === 'caught') return s.fish + ' · Use your camp knife.';
  if (s.phase === 'prepared') return s.fish + ' · Cleaned and ready to grill.';
  if (s.phase === 'grilling') return s.fish + ' · ' + Math.ceil(4 - s.cook) + ' s';
  if (!s.water) return stillHint(s);
  return 'Grilled ' + s.fish.toLowerCase() + ' · ' + (s.water ? 'Fresh water drunk' : 'Fresh water ready');
}

function actionOptions(s, target = objective(s)[1]) {
  const options = actions(s);
  if (target==='oysterTrade' && options[0]?.id==='sellClams') return options;
  const next = options.findIndex(option => option.id === target);
  if (next > 0) options.unshift(...options.splice(next,1));
  return options;
}

function render(dt) {
  const s = state;
  audio.update(s);
  camera.position.set(s.x, s.y, s.z);
  camera.rotation.set(s.pitch, s.yaw, 0, 'YXZ');
  if (s.boat.aboard) {
    // Orbit a point above the hull and leave the sea ahead visible during turns.
    const distance=5.1+Math.max(0,1-camera.aspect)*4.3+Math.abs(s.boat.speed)*.028;
    const elevation=clamp(.42-s.pitch,.17,1.24);
    const reach=distance*Math.cos(elevation);
    camera.position.set(s.boat.x+reach*Math.sin(s.yaw),.66+distance*Math.sin(elevation),
      s.boat.z+reach*Math.cos(s.yaw));
    camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+.68);
    camera.rotation.set(-Math.atan2(camera.position.y-.66,reach)+.085,s.yaw,0,'YXZ');
  }
  camera.updateMatrixWorld();
  const preparation = props.update(s, dt);
  const prepping = preparation !== null;
  const ghost=workshop.preview(s);
  // Widen the horizontal view while placing on a narrow portrait screen.
  const buildFov=THREE.MathUtils.radToDeg(2*Math.atan(.61/camera.aspect));
  const fov=ghost ? clamp(buildFov,walkingFov,108) : THREE.MathUtils.lerp(walkingFov,47,preparation ?? 0);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  if (prepping) {
    const fire = places.fire;
    const d=.64/Math.min(1,camera.aspect/1.49);
    camera.position.x = THREE.MathUtils.lerp(s.x, fire.x+.89-d*.098, preparation);
    camera.position.y = THREE.MathUtils.lerp(s.y, ground(fire.x,fire.z)+.994+d*.843, preparation);
    camera.position.z = THREE.MathUtils.lerp(s.z, fire.z+.242+d*.527, preparation);
    camera.rotation.set(THREE.MathUtils.lerp(s.pitch,-1.005,preparation),
      s.yaw+turn(-.19-s.yaw)*preparation,0,'YXZ');
    camera.updateMatrixWorld();
    props.alignPreparationArms(camera);
  }
  world.update(s, dt);
  reef.update(s, dt);
  farm.update(s);
  updateDiver(s,dt);
  updateEmployees(s,dt);
  const harvesting = harvestHands(s);
  const lifting=oysterHands(s,harvesting);
  const lampReady=lampAvailable(s);
  diveLight.visible=lampReady && s.gear.lampOn;
  if (diveLight.visible) {
    diveLight.intensity=s.wet ? 34 : 21;
    diveLight.distance=s.wet ? 16 : 12;
  }
  lampButton.hidden=!lampReady;
  lampButton.setAttribute('aria-pressed',String(lampReady && s.gear.lampOn));
  world.renderReflection(renderer);
  renderer.render(scene, camera);
  const [goal, target] = objective(s);
  write(byId('objective'), goal);
  write(byId('guidance'), hint(s));
  byId('build-tools').hidden=!s.project;
  byId('turn-build').hidden=!ghost;
  byId('restart').hidden=!!s.project;
  byId('hud').classList.toggle('placing',!!ghost);
  byId('hud').classList.toggle('blocked',!!ghost?.issue);
  buildOpen.hidden=s.sleep>0 || s.dining>0 || s.passage>0 || s.boat.aboard || s.z<-90 ||
    s.phase==='line' || s.phase==='filleting' || s.phase==='grilling';
  buildOpen.dataset.active=String(!!(s.project || s.buildPlan));
  market.open.hidden=buildOpen.hidden || s.wet || !!s.project;
  write(market.open,s.auction.lots.some(l=>!l.left) ? 'Results' : 'Auction');
  farmOpen.hidden=!!s.project || s.phase!=='farm' || s.sleep>0 || s.passage>0;
  chartOpen.hidden=farmOpen.hidden;
  if (!farmPanel.hidden) showFarmJobs(s);
  write(byId('notice'), s.noticeTime > 0 ? s.notice : '');
  write(byId('hunger'), s.hunger < 0.7 ? 'Fed' : s.hunger < 1 ? 'Peckish' : 'Hungry');
  write(byId('thirst'), s.thirst < 0.7 ? 'Hydrated' : s.thirst < 1 ? 'Parched' : 'Thirsty');
  const cargo = s.project ? materialText(s.stock)+' · '+s.farm.coins+' coins' : farmStatus(s);
  write(byId('cargo'), cargo);
  byId('cargo').hidden = !cargo;
  byId('air').hidden = !s.wet;
  const airGauge=byId('air').querySelector('progress');
  airGauge.max=airCapacity(s);
  airGauge.value=s.air;
  byId('depth').hidden = !s.wet;
  byId('hud').classList.toggle('done', !!s.dining);
  byId('hud').classList.toggle('prep', prepping);
  byId('hud').classList.toggle('aboard',s.boat.aboard);
  byId('hud').classList.toggle('harvesting', !!harvesting || lifting);
  byId('hud').classList.toggle('returning', s.phase === 'return');
  const sleepFade = byId('sleep-fade');
  sleepFade.hidden = !s.sleep && !s.passage;
  if (s.sleep) sleepFade.style.opacity = Math.sin(Math.PI * Math.min(1,s.sleep/sleepDuration)) ** 1.25;
  if (s.passage) sleepFade.style.opacity = Math.min(1, Math.sin(Math.PI * s.passage / passageDuration) * 2.5);
  const fishing=s.phase==='line', f=s.line;
  const aiming=fishing && f.stage==='aim', fighting=fishing && f.stage==='fight';
  byId('tackle').hidden=!(aiming || fighting);
  byId('hud').classList.toggle('angling',fishing);
  if (aiming || fighting) {
    byId('tackle').className=aiming ? 'aim' : f.tension>.72 ? 'strain' : 'fight';
    byId('tackle-fill').style.width=(aiming ? f.power : f.tension)*100+'%';
    byId('tackle-land').style.width=(fighting ? f.progress*100 : 0)+'%';
    write(byId('tackle-title'),aiming ? 'Cast power' : 'Tension · '+Math.round(f.progress*100)+'% reeled');
  }
  byId('bait').hidden = !!s.project || s.phase !== 'fish' || s.wet;
  for (const button of baitButtons) {
    const selected = String(s.bait === button.dataset.bait);
    if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed', selected);
  }
  const options = actionOptions(s, target);
  byId('reticle').classList.toggle('lock', options.some(option => !option.disabled && option.id!=='glide'));
  actionButtons.forEach((button, index) => {
    const option = options[index];
    button.hidden = !option;
    if (!option) return;
    if (button.dataset.id !== option.id) button.dataset.id = option.id;
    button.disabled = !!option.disabled;
    write(button, option.label);
  });
  guide(s, target, options.some(option => option.id === target), prepping);
}

function resize() {
  clearInput();
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  // Use more of a phone's native pixels. Keep large displays at their existing scale.
  const phoneRatio = Math.sqrt((2048 * 1152) / (innerWidth * innerHeight));
  renderer.setPixelRatio(Math.min(devicePixelRatio, Math.max(1.5, phoneRatio)));
  renderer.setSize(innerWidth, innerHeight, false);
  render(0);
}
window.addEventListener('resize', resize);
resize();
byId('loading').hidden = true;
byId('hud').hidden = false;
renderer.setAnimationLoop(now => {
  if (chartPanel.open || buildPanel.open) return;
  const elapsed = lastFrame === undefined ? 0 : Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  accumulator += elapsed;
  while (accumulator >= tick) {
    step();
    accumulator -= tick;
  }
  if (market.panel.open) market.update();
  else render(elapsed);
});
