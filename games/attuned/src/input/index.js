// Keyboard, mouse and touch, turned into commands and UiState (ARCHITECTURE.md 4.5 and 6).
import { cmd } from '../core/commands.js';
import { clock, createActions } from './actions.js';
import { createAim, screenToWorld } from './aim.js';
import { createKeyboard } from './keyboard.js';
import { createMouse } from './mouse.js';
import { controlledOf, isPlanted } from './spells.js';
import { createStroke } from './stroke.js';
import { createTouch } from './touch.js';

const CAMERA_SPEED = 14;          // m/s when the movement keys slide the overhead view
const HELD = [1, 4, 2];           // e.button 0, 1 and 2 (left, middle, right) as e.buttons reads them

export function createInput({ canvas, root, render, sim, data, send }) {
  const params = new URLSearchParams(window.location?.search ?? '');
  const ui = {
    layout: window.matchMedia?.('(pointer: coarse)').matches ? 'phone' : 'desktop',
    now: 0, hidden: false, aim: { x: 0, y: 0, z: 0, targetId: 0 }, aiming: null, hoverId: 0,
    orderCursor: null, stroke: null,
    menu: params.has('dev') || params.has('scene') ? null : 'title',
    settings: {
      tier: render.quality?.tier ?? 'high',
      reduceMotion: !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      volume: 0.8,
    },
    pressed: {},          // button name -> held down
    drag: null,           // { name, dx, dy } of a thumb pulled out of a button
    stick: null,          // { cx, cy, dx, dy } in CSS px while a thumb steers
    finger: null,         // { x, y, t0 } while a line is drawn
    flick: null,          // { x, y, sector } while the attunement wheel is open
    targetId: 0,          // an enemy picked by a tap
  };

  const aim = createAim({ render, sim, data });
  const actions = createActions({ ui, sim, data, send, aim, cursor: () => mouse.cursor });
  const stroke = createStroke({ ui, sim, data, send, aim });
  const mouse = createMouse({ actions, stroke, aim, ui, sim, data, render });
  const touch = createTouch({ actions, stroke, aim, ui, sim, data, render });
  const keyboard = createKeyboard({ actions, ui, wallPoint: mouse.wallPoint });

  const abort = new AbortController();
  const owners = new Map();        // pointerId, or `mouse<button>` -> { move(e), up(e, cancelled) }
  const controls = new WeakMap();  // HUD node -> press(e)
  let cancelNode = null;
  let askedFullscreen = false;
  let sentMove = [0, 0];
  let sentAim = '';
  let aimTick = -1;
  let controlled = 0;
  let element = null;
  let last = clock();

  const on = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal: abort.signal });
  const inside = (node, e) => {
    const r = node?.getBoundingClientRect();
    return !!r && r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  // A mouse is one pointer with several buttons: each button held has an owner of its own.
  const keyOf = (e) => (e.pointerType === 'mouse' ? `mouse${e.button}` : e.pointerId);
  const finish = (key, e, cancelled) => {
    const owner = owners.get(key);
    owners.delete(key);
    owner?.up(e, cancelled);
  };
  /** Ends the press of every mouse button that is no longer down. */
  const letGo = (e, cancelled) => HELD.forEach((bit, button) => {
    if (cancelled || !(e.buttons & bit)) finish(`mouse${button}`, e, cancelled);
  });
  function pressWorld(e) {
    const owner = e.pointerType === 'mouse' ? mouse.down(e) : touch.down(e);
    if (owner) owners.set(keyOf(e), owner);
  }

  function moved(e) {
    if (e.pointerType !== 'mouse') {
      owners.get(e.pointerId)?.move?.(e);
      return;
    }
    // Only the first button down and the last one up have events of their own: the others come as a move.
    letGo(e, false);
    if (e.button >= 0 && e.buttons & HELD[e.button]) {
      for (let node = e.target; node; node = node.parentNode) {
        const press = node === canvas ? pressWorld : controls.get(node);
        if (press) {
          press(e);
          break;
        }
      }
    }
    for (let button = 0; button < HELD.length; button++) owners.get(`mouse${button}`)?.move?.(e);
  }
  function released(e, cancelled) {
    if (e.pointerType === 'mouse') letGo(e, cancelled);
    else finish(e.pointerId, e, cancelled);
  }

  function releaseAll() {
    keyboard.releaseAll();
    for (const key of [...owners.keys()]) finish(key, { clientX: 0, clientY: 0 }, true);
    actions.cancelAll();
  }

  on(window, 'keydown', keyboard.down);
  on(window, 'keyup', keyboard.up);
  on(window, 'blur', releaseAll);
  on(window, 'pointermove', moved);
  on(window, 'pointerup', (e) => {
    released(e, false);
    // A phone's browser bars give way on the first tap, where the browser allows it.
    if (e.pointerType === 'touch' && !askedFullscreen) {
      askedFullscreen = true;
      window.document?.documentElement.requestFullscreen?.()?.catch(() => {});
    }
  });
  on(window, 'pointercancel', (e) => released(e, true));
  on(window, 'gesturestart', (e) => e.preventDefault());

  on(canvas, 'pointerdown', (e) => {
    e.preventDefault();
    pressWorld(e);
  });
  on(canvas, 'pointermove', (e) => e.pointerType === 'mouse' && mouse.move(e));
  on(canvas, 'wheel', mouse.wheel, { passive: false });
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  if (root) on(root, 'contextmenu', (e) => e.preventDefault());

  /** Makes a node of the HUD a control: `slot` is 1 to 4, 'sig' or a button name (actions.js). */
  function bindButton(node, slot) {
    const name = String(slot);
    if (name === 'cancel') cancelNode = node;
    on(node, 'contextmenu', (e) => e.preventDefault());
    const press = (e) => {
      // Order slots are emptied by a tap or a right click, everything else by the main button.
      const removes = name.startsWith('order:');
      if (removes ? e.pointerType === 'mouse' && e.button !== 2 : e.button > 0) return;
      e.preventDefault();
      e.stopPropagation();
      const x = e.clientX;
      const y = e.clientY;
      const action = actions.button(name, { x, y, thumb: e.pointerType !== 'mouse' });
      const clicks = name.startsWith('menu:') || name === 'restart';
      ui.pressed[name] = true;
      owners.set(keyOf(e), {
        move(next) {
          if (!action?.move) return;
          const dx = next.clientX - x;
          const dy = next.clientY - y;
          ui.drag = Math.hypot(dx, dy) < data.tuning.assist.holdMove ? null : { name, dx, dy };
          action.move(dx, dy, next.clientX, next.clientY);
        },
        up(next, cancelled) {
          ui.pressed[name] = false;
          ui.drag = null;
          action?.up(cancelled || (clicks ? !inside(node, next) : inside(cancelNode, next)));
        },
      });
    };
    controls.set(node, press);
    on(node, 'pointerdown', press);
  }

  function movement(s, dt) {
    const keys = keyboard.axis();
    const thumb = touch.axis();
    let ahead = keys[0] + thumb[0];
    let side = keys[1] + thumb[1];
    const length = Math.hypot(ahead, side);
    if (length > 1) {
      ahead /= length;
      side /= length;
    }
    if (ui.menu) ahead = side = 0;
    const way = screenToWorld(render.cam.yaw, side, -ahead);
    // Paused, or kneeling in the circle, the movement keys slide the view instead.
    if (s.paused || isPlanted(s, controlledOf(s))) {
      if (ahead || side) render.cam.pan(way.x * CAMERA_SPEED * dt, way.z * CAMERA_SPEED * dt);
      if (s.paused) return;
    }
    const next = [way.x || 0, way.z || 0];
    if (Math.abs(next[0] - sentMove[0]) < 1e-3 && Math.abs(next[1] - sentMove[1]) < 1e-3) return;
    sentMove = next;
    send(cmd.move({ x: next[0], z: next[1] }));
  }

  function aimNow(s, actor) {
    let point = actions.state.drag;
    let target = null;
    if (!point && ui.layout === 'phone') {
      target = aim.assisted(actor, 'ashen', data.tuning.camera.fight.within, ui.targetId);
      point = target ?? aim.ahead(actor, data.tuning.camera.fight.within / 3);
    } else if (!point) {
      const { x, y } = mouse.cursor;
      target = aim.underCursor(x, y, actor.id, actions.state.seeks);
      point = aim.groundAt(x, y) ?? target ?? aim.skyward(x, y, actor, data.tuning.camera.fight.within);
    }
    ui.hoverId = target?.id ?? 0;
    Object.assign(ui.aim, { x: point.x, y: point.y, z: point.z, targetId: target?.id ?? point.targetId ?? 0 });
    // An aim sent while a spell is still winding up does not reach it: it is said again once held.
    const seen = `${Math.round(point.x * 10)},${Math.round(point.z * 10)},${ui.aim.targetId},${actor.act?.phase === 'hold'}`;
    if (s.paused || ui.menu || s.tick === aimTick || seen === sentAim) return;
    aimTick = s.tick;
    sentAim = seen;
    send(cmd.aim({ x: point.x, y: point.y, z: point.z, target: ui.aim.targetId }));
  }

  function poll(s) {
    ui.now = clock();
    const dt = Math.min(ui.now - last, 0.1);
    last = ui.now;
    const actor = controlledOf(s);
    if (!actor) return;
    if (actor.id !== controlled) {
      controlled = actor.id;
      sentMove = [0, 0];
      sentAim = '';
      ui.targetId = 0;
    }
    if (actor.kind === 'wolf' && actor.element !== element) {
      if (element) actions.state.previous = element;
      element = actor.element;
    }
    actions.settle();
    aimNow(s, actor);
    for (const press of actions.active) press.tick?.();
    movement(s, dt);
  }

  return {
    ui,
    poll,
    bindButton,
    dispose() {
      releaseAll();
      abort.abort();
    },
  };
}
