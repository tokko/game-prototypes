// Stand-in for src/input: enough to try the page by hand. WASD move, right mouse drag turns,
// left mouse basic attack, 1 to 4 cast, Q E R T F attune, C ward, Z stance, Space pause.
import { cmd } from '../core/commands.js';

const SHIFTS = { q: 'frost', e: 'fire', r: 'storm', t: 'stone', f: 'void' };

export function createInput({ canvas, render, send }) {
  const ui = {
    layout: window.matchMedia('(pointer: coarse)').matches ? 'phone' : 'desktop',
    now: 0, hidden: false, aim: { x: 0, y: 0, z: 0, targetId: 0 }, aiming: null, hoverId: 0,
    orderCursor: null, stroke: null, menu: null, settings: {},
  };
  const held = new Set();
  const mouse = { x: 0, y: 0, turning: false };
  let moving = false;
  const listeners = [];
  const on = (target, type, fn) => {
    target.addEventListener(type, fn);
    listeners.push(() => target.removeEventListener(type, fn));
  };

  on(window, 'keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === ' ' || (key >= '1' && key <= '4')) e.preventDefault();
    if (e.repeat) return;
    held.add(key);
    if (key >= '1' && key <= '4') send(cmd.cast({ slot: Number(key), x: ui.aim.x, z: ui.aim.z }));
    else if (SHIFTS[key]) send(cmd.shift({ element: SHIFTS[key] }));
    else if (key === 'c') send(cmd.ward({ on: true }));
    else if (key === 'z') send(cmd.stance());
    else if (key === ' ') send(cmd.pause());
  });
  on(window, 'keyup', (e) => {
    const key = e.key.toLowerCase();
    held.delete(key);
    if (key >= '1' && key <= '4') send(cmd.castEnd({ slot: Number(key) }));
    else if (key === 'c') send(cmd.ward({ on: false }));
  });
  on(window, 'blur', () => held.clear());
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  on(canvas, 'pointerdown', (e) => {
    if (e.button === 2) mouse.turning = true;
    else if (e.button === 0) send(cmd.basic({ on: true }));
  });
  on(window, 'pointerup', (e) => {
    if (e.button === 2) mouse.turning = false;
    else if (e.button === 0) send(cmd.basic({ on: false }));
  });
  on(window, 'pointermove', (e) => {
    if (mouse.turning) render.cam.orbit(-e.movementX * 0.005, -e.movementY * 0.003);
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  on(canvas, 'wheel', (e) => render.cam.zoom(Math.sign(e.deltaY)));

  return {
    ui,
    poll() {
      ui.now = performance.now() / 1000;
      const ground = render.groundFromScreen(mouse.x, mouse.y);
      if (ground) Object.assign(ui.aim, ground);
      const ahead = (held.has('w') ? 1 : 0) - (held.has('s') ? 1 : 0);
      const side = (held.has('d') ? 1 : 0) - (held.has('a') ? 1 : 0);
      const length = Math.hypot(ahead, side);
      if (!length && !moving) return;
      moving = length > 0;
      const sin = Math.sin(render.cam.yaw);
      const cos = Math.cos(render.cam.yaw);
      send(cmd.move({
        x: length ? (ahead * sin - side * cos) / length : 0,
        z: length ? (ahead * cos + side * sin) / length : 0,
      }));
    },
    bindButton() {},
    dispose() {
      listeners.forEach((off) => off());
    },
  };
}
