// Start, load order and the frame loop (ARCHITECTURE.md 3).
import { createAssets } from './assets.js';
import { createClock } from './core/clock.js';
import { DT } from './core/constants.js';
import { createBus } from './core/events.js';
import { readSave } from './core/save.js';
import { pickTier } from './core/tiers.js';
import { data } from './data/index.js';
import { loadOptional, loadSlots } from './modules.js';

const NONE = Object.freeze([]);
const params = new URLSearchParams(location.search);
const url = {
  dev: params.get('dev') === '1',
  freeze: params.get('freeze') === '1',
  seed: Number(params.get('seed') ?? 1),
};
const canvas = document.getElementById('view');
const root = document.getElementById('ui');
const note = document.getElementById('note');

function say(text) {
  note.textContent = text;
  note.hidden = !text;
}

async function start() {
  say('Loading');
  const clock = createClock({ manual: url.freeze });
  const tier = pickTier(params);
  const assets = createAssets({ base: './assets/', tier });
  assets.onProgress(({ loaded, total }) => { if (!note.hidden) say(`Loading ${loaded} / ${total}`); });
  const bus = createBus();
  const slots = await loadSlots({ stubs: params.get('stubs') });

  const world = slots.createWorldQuery(slots.LAYOUTS);
  // Dev scenes never touch the save, so that the same address gives the same picture.
  const save = url.dev ? null : readSave(localStorage, data);
  const sim = slots.createSim({ seed: url.seed, world, data, dev: url.dev, save });
  const render = await slots.createRender({ canvas, tier, world, assets, data, clock });
  const avatars = await slots.createAvatars({ render, assets, world, data, bus });
  const vfx = await slots.createVfx({ render, avatars, assets, world, data, bus, clock });
  const queue = [];
  const send = (command) => queue.push(command);
  const input = slots.createInput({ canvas, root, render, sim, data, send });
  const hud = slots.createHud({ root, render, input, assets, data, bus, sim, send });
  if (params.has('phone')) input.ui.layout = params.get('phone') === '1' ? 'phone' : 'desktop';
  if (params.get('hud') === '0') input.ui.hidden = true;
  hud.setLayout(input.ui.layout);
  const audio = slots.createAudio({ data, bus });
  const hooks = { beforeStep: null };

  // The one frame function; freeze=1 and run(n) call it once per tick.
  function advanceFrame(dt, draw, ticks = 1, alpha = 1) {
    if (ticks === 0 && queue.length && sim.snapshot.paused) sim.step(queue.splice(0));
    for (let i = 0; i < ticks; i++) {
      hooks.beforeStep?.(sim.snapshot);
      sim.step(queue.length ? queue.splice(0) : NONE);
    }
    for (const event of sim.drainEvents()) bus.emit(event);
    const s = sim.snapshot;
    render.update(s, alpha, dt);
    avatars.update(s, alpha, dt);
    vfx.update(s, alpha, dt, input.ui);
    audio.update(s, render.camera, dt);
    hud.update(s, input.ui, dt);
    if (draw) render.draw();
  }

  const resize = () => render.resize();
  window.addEventListener('resize', resize);
  resize();

  const game = {
    params, url, data, tier, clock, bus, slots, world, sim, render, avatars, vfx, input, hud, audio, assets,
    send, hooks, advanceFrame, canvas, root, DT,
  };

  await avatars.preload(Object.keys(data.actors).filter((kind) => kind !== 'anchor'));
  await render.compile();
  render.warm();

  let running = !url.freeze;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    running = false;
    write();
    say('The graphics context was lost. Reload the page to go on.');
  });

  function write() {
    if (url.dev) return;
    localStorage.setItem(data.tuning.save.key, JSON.stringify(sim.toSave()));
  }
  bus.on('waystone', write);
  bus.on('anchor.break', write);
  document.addEventListener('visibilitychange', () => { if (document.hidden) write(); });

  const wake = () => audio.start();
  // Capture: the HUD's controls stop a press from travelling on.
  window.addEventListener('pointerdown', wake, { once: true, capture: true });
  window.addEventListener('keydown', wake, { once: true, capture: true });

  const dev = url.dev ? await (await loadOptional('dev/dev.js')).installDev(game) : null;
  say('');
  document.body.dataset.started = '1';

  let last = null;
  function frame(now) {
    if (!running) return;
    const realDt = last === null ? 0 : Math.min((now - last) / 1000, 0.25);
    last = now;
    const began = performance.now();
    input.poll(sim.snapshot);
    clock.pause(sim.snapshot.paused);
    const ticks = clock.advance(realDt);
    advanceFrame(clock.viewDt, true, ticks, clock.alpha);
    dev?.sample(realDt, performance.now() - began);
    requestAnimationFrame(frame);
  }
  if (running) requestAnimationFrame(frame);
  dev?.ready();
}

start().catch((error) => {
  say(`The game could not start: ${error.message}`);
  console.error(error);
});
