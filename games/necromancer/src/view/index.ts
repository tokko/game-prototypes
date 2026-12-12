import {
  ACESFilmicToneMapping, Color, DirectionalLight, FogExp2, HemisphereLight, OrthographicCamera,
  PerspectiveCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { CameraMode, Facing, MeleeIntent, PlayerInput, Point, RenderFrame, Scenario, Siphon, Spell, SpellIntent, UnitIntent, UnitOrder, View } from '../contracts';
import { ActorView, makeHands } from './actors';
import { fitAsset, loadAssets } from './assets';
import { createBattleAudio } from './battle-audio';
import { EffectView } from './effects';
import { FieldEffectView } from './field-effects';
import { createHud, ritualControls, rosters, stagedRituals } from './hud';
import { makeTerrain } from './terrain';
import './view.css';

const defaultSpell: Spell = 'gravehand';
const directions: Record<string, Facing> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'high', ArrowDown: 'thrust' };
const siphons: Siphon[] = ['strength', 'speed', 'vitality'];
const placedSpells: readonly Spell[] = ['bell-beneath','black-needle','fireball','fog-cloud','earth-wall', ...stagedRituals];
const placementRanges: Readonly<Partial<Record<Spell, number>>> = { 'fog-cloud': 20, 'earth-wall': 18, 'sun-strike': 65, 'grave-muster': 8, 'death-cloud': 28 };

export function createView(host: HTMLElement, scenario: Scenario): View {
  host.classList.add('nec-game');
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Necromancer battlefield');
  host.append(canvas);
  const ui = createHud(host);
  const updateBattleAudio = createBattleAudio(host);

  const scene = new Scene();
  const mist = new FogExp2(0x969d9e, 0.0125);
  scene.background = new Color(0x828d90);
  scene.fog = mist;
  const ambient = new HemisphereLight(0xc7d3dc, 0x71665b, 1.81);
  const light = new DirectionalLight(0xe1ddd0, 1.42);
  light.position.set(-33, 35, -29);
  const backLight = new DirectionalLight(0x8eabbc, 0.52);
  backLight.position.set(22, 12, 51);
  scene.add(ambient, light, backLight);

  const first = new PerspectiveCamera(63, 1, 0.045, 255);
  first.rotation.order = 'YXZ';
  const tactical = new OrthographicCamera(-37, 37, 21, -21, 0.1, 250);
  tactical.position.set(-42,55,-53);
  tactical.lookAt(1.7,1.22,7.6);
  scene.add(first);

  const effects = new EffectView((actorId) => actors?.muzzle(actorId),(actorId)=>actors?.blade(actorId));
  const fieldEffects = new FieldEffectView();
  const terrain = makeTerrain(scenario);
  scene.add(terrain.environment, effects.group, fieldEffects.group);
  let actors: ActorView | undefined;
  let hands: ReturnType<typeof makeHands> | undefined;
  let assetsReady = false;
  void loadAssets(renderer).then((assets) => {
    scene.background = assets.sky;
    scene.backgroundRotation.y = -0.74;
    scene.environment = assets.sky;
    scene.environmentIntensity = 0.32;
    terrain.addDetail(assets);
    fieldEffects.soil = assets.mud;
    actors = new ActorView(assets);
    hands = makeHands(assets);
    const brazier = fitAsset(assets.brazier, 0.49, 0.61, 0.47);
    const site = scenario.terrain.walls[1];
    if (site) {
      const x = site.to.x - 1.3;
      const z = site.to.z - 1.0;
      brazier.position.set(x, scenario.terrain.heightAt(x, z), z);
      terrain.environment.add(brazier);
    }
    scene.add(actors.group);
    first.add(hands.root);
    assetsReady = true;
  }).catch((error: unknown) => {
    ui.hint.textContent = 'The battlefield assets could not be loaded';
    console.error(error);
  });

  const held = new Set<string>();
  const ray = new Raycaster();
  const pointer = new Vector2();
  const projected = new Vector3();
  let pointerKnown = false;
  let report: RenderFrame | undefined;
  let selected = defaultSpell;
  let siphonIndex = 0;
  let facing: Facing = 'high';
  let cameraIntent: CameraMode | undefined;
  let queuedMelee: MeleeIntent[] = [];
  let queuedCommands: UnitIntent[] = [];
  let queuedSpells: SpellIntent[] = [];
  let pendingTarget: UnitIntent | undefined;
  let lookYaw = 0;
  let lookPitch = 0;
  let guarding = false;
  let restart = false;
  let zoom = 1;
  let width = 0;
  let height = 0;
  let lastTime = performance.now();
  let renderedTick = -1;

  const locked = () => document.pointerLockElement === canvas;
  const overhead = () => (cameraIntent ?? report?.player.camera) === 'tactical';
  const openControls = () => !ui.help.hidden || !ui.menu.hidden;

  function setCamera(mode: CameraMode) {
    cameraIntent = mode;
    if (mode === 'tactical') {
      document.exitPointerLock?.();
      pointerKnown = false;
      holdGuard(false);
    } else {
      pendingTarget = undefined;
    }
  }

  function toggleHelp() {
    ui.help.hidden = !ui.help.hidden;
    ui.menu.hidden = true;
    if (!ui.help.hidden) {
      document.exitPointerLock?.();
      holdGuard(false);
    }
  }

  function holdGuard(hold: boolean) {
    if (guarding === hold) return;
    queuedMelee.push({ action: hold ? 'guard' : 'release-guard', direction: facing });
    guarding = hold;
  }

  function ritualAction(action: 'invoke' | 'cancel', onlySelected = false) {
    if (!report || report.outcome !== 'ongoing') return;
    const ritual = ritualControls(report,selected);
    if (!ritual || (onlySelected && ritual.spell !== selected) || ritual.phase === 'committed' || (action === 'invoke' && ritual.phase !== 'ready')) return;
    queuedSpells.push({ spell: ritual.spell, action });
  }

  function releaseMuster() {
    if (report?.outcome === 'ongoing' && report.magic.graveMuster?.phase === 'active') {
      if (report.magic.rituals.some((ritual) => ritual.spell === 'grave-muster')) {
        queuedSpells.push({ spell: 'grave-muster', action: 'cancel' });
      }
      queuedSpells.push({ spell: 'grave-muster', action: 'cancel' });
    }
  }

  function aimDirection(aim?: Point): Point {
    const pose = report!.player.pose;
    if (!overhead()) return first.getWorldDirection(new Vector3());
    if (aim && Math.hypot(aim.x - pose.x, aim.z - pose.z) > .01) {
      return new Vector3(aim.x - pose.x, aim.y - pose.y, aim.z - pose.z).normalize();
    }
    return { x: Math.sin(pose.yaw), y: 0, z: Math.cos(pose.yaw) };
  }

  function wallAim(aim?: Point): Point {
    if (aim) return aim;
    const pose = report!.player.pose;
    const direction = aimDirection();
    const x = pose.x + direction.x * 4.5;
    const z = pose.z + direction.z * 4.5;
    return { x, y: report!.terrain.heightAt(x,z), z };
  }

  function placementAim(spell: Spell, aim?: Point): Point | undefined {
    const range = placementRanges[spell];
    if (!aim || !report || range === undefined) return aim;
    const { pose } = report.player;
    const { minX, maxX, minZ, maxZ } = report.terrain.bounds;
    const dx = aim.x-pose.x;
    const dz = aim.z-pose.z;
    const scale = range / Math.max(range,Math.hypot(dx,dz));
    const x = Math.max(minX+1,Math.min(maxX-1,pose.x+dx*scale));
    const z = Math.max(minZ+1,Math.min(maxZ-1,pose.z+dz*scale));
    return { x, y: report.terrain.heightAt(x,z)+.1, z };
  }

  function cast(aim = aimPoint(), groundClick = false) {
    if (!report || report.outcome !== 'ongoing') return;
    aim = placementAim(selected, selected === 'earth-wall' ? wallAim(aim) : aim);
    if (stagedRituals.includes(selected)) {
      if (report.magic.rituals.some((ritual) => ritual.spell === selected)) {
        if (!groundClick) ritualAction('invoke',true);
      } else if ((selected === 'grave-muster' && report.magic.cooldowns?.[selected]) || (selected === 'death-cloud' && report.magic.deathCloud)) {
        return;
      } else if (!overhead()) {
        setCamera('tactical');
      } else if (aim && (groundClick || pointerKnown)) {
        const direction = selected === 'death-cloud' ? aimDirection(aim) : undefined;
        queuedSpells.push({ spell: selected, action: 'cast', aim, direction });
      }
      return;
    }
    const { yaw } = report.player.pose;
    const directional = selected === 'fireball' || selected === 'earth-wall';
    const direction = directional ? aimDirection(aim) : { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    queuedSpells.push({ spell: selected, aim, direction, siphon: siphons[siphonIndex] });
  }

  function command(order: UnitOrder) {
    if (!report?.command || !report.command.orders.includes(order)) return;
    const intent = { companyId: report.command.companyId, order };
    ui.menu.hidden = true;
    if (order === 'salvo' || order === 'bombard') {
      if (!overhead()) setCamera('tactical');
      pendingTarget = intent;
    } else {
      queuedCommands.push(intent);
    }
  }

  function orderMenu() {
    if (!report?.command) return;
    ui.menu.hidden = !ui.menu.hidden;
    ui.help.hidden = true;
    if (!ui.menu.hidden) {
      document.exitPointerLock?.();
      ui.menuItems.querySelector('button')?.focus();
    }
  }

  function locatePointer(event: MouseEvent) {
    const box = canvas.getBoundingClientRect();
    pointer.set((event.clientX - box.left) / box.width * 2 - 1, -(event.clientY - box.top) / box.height * 2 + 1);
    pointerKnown = true;
  }

  function aimPoint(): Point | undefined {
    if (!report) return undefined;
    const isTactical = overhead();
    ray.setFromCamera(isTactical && pointerKnown ? pointer : new Vector2(), isTactical ? tactical : first);
    const end = ray.ray.at(172, new Vector3());
    const hit = report.terrain.raycast(ray.ray.origin, end);
    if (selected === 'black-needle' || selected === 'last-duty') {
      let best = isTactical ? 1.7 : 1.04;
      let found: Point | undefined;
      for (const actor of report.actors) {
        if (actor.team === 'blue' || actor.life !== (selected === 'last-duty' ? 'dead' : 'alive')) continue;
        const point = new Vector3(actor.pose.x, actor.pose.y + (actor.life === 'dead' ? 0.3 : 1.18), actor.pose.z);
        if (!isTactical && point.clone().sub(ray.ray.origin).dot(ray.ray.direction) < 0) continue;
        const distance = isTactical && hit ? Math.hypot(hit.x - point.x, hit.z - point.z) : ray.ray.distanceToPoint(point);
        if (distance < best) {
          best = distance;
          found = actor.pose;
        }
      }
      if (found) return found;
    }
    const { minX, maxX, minZ, maxZ } = report.terrain.bounds;
    if (hit && hit.x >= minX && hit.x <= maxX && hit.z >= minZ && hit.z <= maxZ) {
      if (selected === 'fireball' && !isTactical) return hit;
      return { x: hit.x, y: report.terrain.heightAt(hit.x, hit.z), z: hit.z };
    }
  }

  ui.camera.addEventListener('click', () => setCamera(overhead() ? 'first-person' : 'tactical'));
  ui.helpButton.addEventListener('click', toggleHelp);
  ui.close.addEventListener('click', toggleHelp);
  ui.orderButton.addEventListener('click', orderMenu);
  ui.restart.addEventListener('click', () => { restart = true; pendingTarget = undefined; });
  ui.invoke.addEventListener('click', () => ritualAction('invoke'));
  ui.cancel.addEventListener('click', () => ritualAction('cancel'));
  ui.endMuster.addEventListener('click',releaseMuster);
  ui.rosterTabs.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-roster]');
    if (button) selected = rosters[Number(button.dataset.roster)]?.spells[0] ?? selected;
  });
  ui.keys.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-spell]');
    if (button) selected = button.dataset.spell as Spell;
  });
  ui.menuItems.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-order]');
    if (button) command(button.dataset.order as UnitOrder);
  });
  ui.menuItems.addEventListener('keydown', (event) => {
    if (!['ArrowDown','ArrowUp'].includes(event.code)) return;
    const buttons = [...ui.menuItems.querySelectorAll('button')];
    const index = buttons.findIndex((button) => button === document.activeElement);
    buttons[(index + buttons.length + (event.code === 'ArrowDown' ? 1 : -1)) % buttons.length]?.focus();
    event.preventDefault();
    event.stopPropagation();
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const code = event.code;
    if (code === 'Tab' && !openControls()) {
      event.preventDefault();
      if (!event.repeat) setCamera(overhead() ? 'first-person' : 'tactical');
      return;
    }
    if (['KeyW','KeyA','KeyS','KeyD'].includes(code)) held.add(code);
    if (event.repeat) return;
    if (code === 'Escape') {
      if (!pendingTarget && !openControls()) {
        if (selected === 'grave-muster' && report?.magic.graveMuster?.phase === 'active' && !report.magic.rituals.some((ritual) => ritual.spell === selected)) releaseMuster();
        else ritualAction('cancel');
      }
      pendingTarget = undefined;
      ui.help.hidden = ui.menu.hidden = true;
    }
    if (code === 'KeyH') toggleHelp();
    if (code === 'KeyE') orderMenu();
    if (openControls()) return;
    if (code === 'KeyF') command('volley');
    if (directions[code]) {
      facing = directions[code];
      if (guarding) queuedMelee.push({ action: 'guard', direction: facing });
      event.preventDefault();
    }
    if (code === 'KeyR' && !overhead()) queuedMelee.push({ action: 'parry', direction: facing });
    if (code === 'Space' && !overhead() && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      queuedMelee.push({ action: 'dodge', direction: facing });
    }
    if (code === 'KeyQ') cast();
    if (code === 'KeyG') siphonIndex = (siphonIndex + 1) % siphons.length;
    const rosterKey = rosters.find((roster) => `Key${roster.key}` === code);
    if (rosterKey) selected = rosterKey.spells[0];
    if (code.startsWith('Digit')) {
      const number = Number(code.slice(-1));
      const active = rosters.find((roster) => roster.spells.includes(selected));
      selected = number === 8 ? 'bell-beneath' : number === 9 ? 'black-needle' : active?.spells[number - 1] ?? selected;
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => { held.clear(); holdGuard(false); });
  document.addEventListener('pointerlockchange', () => { if (!locked()) holdGuard(false); });
  document.addEventListener('mousemove', (event) => {
    if (locked() && !overhead()) {
      lookYaw -= event.movementX * 0.0021;
      lookPitch -= event.movementY * 0.0021;
    }
  });
  canvas.addEventListener('mousemove', locatePointer);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    if (!overhead()) return;
    event.preventDefault();
    zoom = Math.min(2.45, Math.max(.51, zoom * Math.exp(-event.deltaY * 0.0011)));
    tactical.zoom = zoom;
    tactical.updateProjectionMatrix();
  }, { passive: false });
  canvas.addEventListener('mousedown', (event) => {
    if (!assetsReady || openControls() || report?.outcome !== 'ongoing') return;
    if (overhead()) {
      if (event.button !== 0) return;
      locatePointer(event);
      const aim = aimPoint();
      if (pendingTarget && aim) {
        queuedCommands.push({ ...pendingTarget, aim });
        pendingTarget = undefined;
      } else if (!pendingTarget && aim && placedSpells.includes(selected)) {
        cast(aim,true);
      }
    } else if (event.button === 0) {
      if (locked()) queuedMelee.push({ action: 'attack', direction: facing });
      else {
        canvas.focus();
        void canvas.requestPointerLock?.()?.catch(() => undefined);
      }
    } else if (event.button === 2 && locked()) {
      holdGuard(true);
    }
  });
  window.addEventListener('mouseup', (event) => { if (event.button === 2) holdGuard(false); });

  function sampleInput(): PlayerInput {
    const engaged = !overhead() && !openControls() && assetsReady;
    const moveX = engaged ? Number(held.has('KeyA')) - Number(held.has('KeyD')) : 0;
    const moveZ = engaged ? Number(held.has('KeyW')) - Number(held.has('KeyS')) : 0;
    const input = { moveX, moveZ, lookYaw, lookPitch, camera: cameraIntent, melee: queuedMelee, commands: queuedCommands, spells: queuedSpells, restart };
    lookYaw = lookPitch = 0;
    cameraIntent = undefined;
    queuedMelee = []; queuedCommands = []; queuedSpells = [];
    restart = false;
    return input;
  }

  function render(frame: RenderFrame) {
    report = frame;
    updateBattleAudio(frame);
    const now = performance.now();
    const elapsed = Math.min(0.10, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const isTactical = frame.player.camera === 'tactical';
    if (frame.tick < renderedTick) {
      zoom = tactical.zoom = 1;
      tactical.updateProjectionMatrix();
      ui.menu.hidden = ui.help.hidden = true;
    }
    if (pendingTarget && frame.command?.companyId !== pendingTarget.companyId) pendingTarget = undefined;
    if (frame.outcome !== 'ongoing' && locked()) document.exitPointerLock?.();
    if (width !== host.clientWidth || height !== host.clientHeight) {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height);
      first.aspect = width / height;
      first.updateProjectionMatrix();
      const frameY = Math.max(21, 37 / first.aspect);
      tactical.top = frameY;
      tactical.bottom = -frameY;
      tactical.left = -frameY * first.aspect;
      tactical.right = frameY * first.aspect;
      tactical.updateProjectionMatrix();
    }
    tactical.updateMatrixWorld();
    const { pose, pitch } = frame.player;
    first.position.set(pose.x, pose.y + 1.68, pose.z);
    first.rotation.set(pitch, pose.yaw + Math.PI, 0, 'YXZ');
    first.updateMatrixWorld(true);
    mist.density = isTactical ? .0044 : .0140;
    mist.color.setHex(isTactical ? 0x9b9f95 : 0xa2abaa);
    if (assetsReady) {
      const clock = now / 1000;
      actors!.update(frame, elapsed);
      hands!.update(frame, clock);
      const hand = isTactical ? new Vector3(pose.x, pose.y + 1.3, pose.z) : hands!.handPoint(new Vector3());
      const knots = isTactical || !frame.magic.rituals.some((ritual) => ritual.spell === 'black-needle') ? undefined : hands!.needleKnots();
      const preview = pendingTarget ? 'artillery' : selected === 'bell-beneath' || selected === 'black-needle' ? selected : undefined;
      const aim = isTactical ? pointerKnown ? aimPoint() : undefined : selected === 'earth-wall' ? wallAim(aimPoint()) : undefined;
      effects.update(frame, elapsed, clock, hand, isTactical ? undefined : first, knots, aim, isTactical ? preview : undefined);
      const newPlacement = !pendingTarget && !frame.magic.cooldowns?.[selected] && (selected === 'earth-wall' || isTactical && (selected === 'fog-cloud' || stagedRituals.includes(selected)));
      const location = newPlacement ? placementAim(selected,aim) : undefined;
      fieldEffects.update(frame, clock, hand, location ? { spell: selected, aim: location, direction: aimDirection(location) } : undefined);
    }
    const activeCamera = isTactical ? tactical : first;
    const leader = frame.actors.find((actor) => actor.id === frame.command?.recipientId);
    ui.marker.hidden = !leader || !assetsReady;
    if (leader && assetsReady) {
      projected.set(leader.pose.x, leader.pose.y + (leader.role === 'cavalry' ? 2.85 : 2.13), leader.pose.z).project(activeCamera);
      ui.marker.hidden = Math.abs(projected.x) > 0.97 || Math.abs(projected.y) > 0.95 || projected.z > 1;
      ui.marker.style.left = `${(projected.x * 0.5 + 0.5) * 100}%`;
      ui.marker.style.top = `${(0.5 - projected.y * 0.5) * 100}%`;
    }
    ui.update(frame, selected, siphons[siphonIndex], facing, locked(), assetsReady, Boolean(pendingTarget));
    renderedTick = frame.tick;
    renderer.render(scene, activeCamera);
  }

  return { sampleInput, render, isReady: () => assetsReady };
}
