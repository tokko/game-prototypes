// Input driven by synthetic events against the stub simulation: a window, a canvas, HUD buttons
// and a flat camera, where 100 px on screen is a metre on the ground.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { validateCommand } from '../../src/core/commands.js';
import { data } from '../../src/data/index.js';
import { createInput } from '../../src/input/index.js';
import { createSim } from '../../src/stubs/sim/index.js';
import { LAYOUTS, createWorldQuery } from '../../src/stubs/world.js';

let now = 1000;          // ms
mock.method(performance, 'now', () => now);

const SIZE = { desktop: [1920, 1080], phone: [844, 390] };
const HELD = [1, 4, 2];        // e.button 0, 1, 2 as they read in e.buttons
export const SKY = 300;        // above this line the desktop camera sees no ground
export const px = (x, z) => ({ x: x * 100, y: z * 100 });

function node(rect = [0, 0, 56, 56]) {
  const [left, top, width, height] = rect;
  return Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left, top, width, height, right: left + width, bottom: top + height }),
  });
}

/** `from` is the node an event came up from, where that is not the one listening. */
function fire(target, type, props, from) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, props);
  if (from) Object.defineProperty(event, 'target', { value: from });
  target.dispatchEvent(event);
  return event;
}

export function createRig(layout) {
  const phone = layout === 'phone';
  const [innerWidth, innerHeight] = SIZE[layout];
  globalThis.window = Object.assign(new EventTarget(), {
    innerWidth, innerHeight, location: { search: '?dev=1' },
    matchMedia: (query) => ({ matches: phone && query.includes('coarse') }),
  });
  const camera = [];
  const render = {
    quality: { tier: 'high' },
    cam: {
      yaw: 0,
      orbit: (...a) => camera.push(['orbit', ...a]), pan: (...a) => camera.push(['pan', ...a]),
      zoom: (...a) => camera.push(['zoom', ...a]),
    },
    groundFromScreen: (x, y, out) => (y < SKY && !phone ? null : Object.assign(out, { x: x / 100, y: 0, z: y / 100 })),
    // Over the sky the ray runs level, fanning out from the middle of the screen.
    rayFromScreen: (x, y, out) => (y < SKY && !phone
      ? Object.assign(out, { ox: 0, oy: 50, oz: 0, dx: (x - innerWidth / 2) / innerWidth, dy: 0, dz: 1 })
      : Object.assign(out, { ox: x / 100, oy: 50, oz: y / 100, dx: 0, dy: -1, dz: 0 })),
  };
  const sim = createSim({ seed: 1, world: createWorldQuery(LAYOUTS), data, dev: true });
  const canvas = new EventTarget();
  const queue = [];
  const sent = [];
  const send = (command) => {
    assert.equal(validateCommand(command), null, JSON.stringify(command));
    sent.push(command);
    return queue.push(command);      // as boot.js sends
  };
  const input = createInput({ canvas, root: new EventTarget(), render, sim, data, send });
  const buttons = new Map();
  let pointer = 0;
  let mask = 0;                // the mouse buttons held

  const rig = {
    sim, input, camera, sent, canvas, data,
    get s() { return sim.snapshot; },
    get me() { return sim.snapshot.actors.find((a) => a.id === sim.snapshot.controlled); },
    actor: (kind) => sim.snapshot.actors.find((a) => a.kind === kind),
    /** The simulation alone, with what is queued and any dev commands. */
    step(ticks = 1, extra = []) {
      sim.step([...queue.splice(0), ...extra]);
      for (let i = 1; i < ticks; i++) sim.step([]);
      sim.drainEvents();
      input.poll(sim.snapshot);
    },
    dev: (op, args) => rig.step(1, [{ type: 'dev', op, args }]),
    /** Lets time pass, a frame every 16 ms. */
    wait(ms) {
      const until = now + ms;
      while (now < until) {
        now = Math.min(until, now + 16);
        input.poll(sim.snapshot);
      }
    },
    /** The commands since the last take, without the aim and movement noise unless asked for. */
    take(all = false) {
      const out = sent.splice(0);
      return all ? out : out.filter((c) => c.type !== 'aim');
    },
    key(code, down = true, more = {}) {
      return fire(window, down ? 'keydown' : 'keyup', { code, repeat: false, ...more });
    },
    tapKey(code) {
      const event = rig.key(code);
      rig.key(code, false);
      return event;
    },
    button(name, rect) {
      if (!buttons.has(name)) {
        const made = node(rect);
        input.bindButton(made, name);
        buttons.set(name, made);
      }
      return buttons.get(name);
    },
    /** A finger or a mouse button going down on the canvas or, given a name, on a HUD button. The mouse
     *  reports as in a browser: only the first button down and the last one up have events of their own. */
    down(on, x = 20, y = 20, more = {}) {
      const type = phone ? 'touch' : 'mouse';
      const base = { pointerId: phone ? ++pointer : 1, pointerType: type, button: 0, ...more };
      const mouse = base.pointerType === 'mouse';
      const bit = mouse ? HELD[base.button] : 0;
      const target = on === 'canvas' ? canvas : rig.button(on);
      const first = !mouse || !mask;
      mask |= bit;
      let at = [x, y];
      const props = (button) => ({ ...base, button, buttons: mouse ? mask : 0, clientX: at[0], clientY: at[1] });
      if (first) fire(target, 'pointerdown', props(base.button));
      else fire(window, 'pointermove', props(base.button), target);
      return {
        move(nx, ny) {
          at = [nx, ny];
          if (on === 'canvas' && mouse) fire(canvas, 'pointermove', props(-1));
          fire(window, 'pointermove', props(-1), target);
        },
        up(end = 'pointerup') {
          mask &= ~bit;
          const last = !mouse || !mask || end === 'pointercancel';
          fire(window, last ? end : 'pointermove', props(base.button), target);
        },
      };
    },
    tap(on, x = 20, y = 20, more = {}) {
      rig.down(on, x, y, more).up();
    },
    /** Moves the mouse over the ground without a button. */
    point(x, y) {
      fire(canvas, 'pointermove', { pointerId: 99, pointerType: 'mouse', clientX: x, clientY: y });
    },
    /** Kneels and waits until the circle takes sigils. */
    plant() {
      input.ui.layout = layout;
      if (phone) rig.tap('stance');
      else rig.tapKey('Tab');
      rig.step(Math.ceil((data.tuning.ritual.plant + 0.2) * 60));
    },
    /** A foe standing still `distance` ahead of the controlled one. */
    foe(distance = 4) {
      const me = rig.me;
      rig.dev('ai', { on: false });
      const foe = sim.snapshot.actors.find((a) => a.side === 'ashen');
      rig.dev('teleport', { actor: foe.id, x: me.x + Math.sin(me.yaw) * distance, z: me.z + Math.cos(me.yaw) * distance });
      return foe;
    },
  };
  rig.step();
  rig.take();
  return rig;
}

export const types = (commands) => commands.map((c) => c.type);
