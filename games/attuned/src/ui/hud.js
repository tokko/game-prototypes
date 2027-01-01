// The HUD: one of the two arrangements, the floating labels and the menus (ARCHITECTURE.md 4.5).
// It reads the snapshot and UiState and computes no rules.
import { clamp } from '../core/math.js';
import { createLabels } from './bars.js';
import { buildDesktop } from './desktop.js';
import { cls, el, replay, show } from './dom.js';
import { createMenu, loadSettings } from './menu.js';
import { buildPhone } from './phone.js';

const CALLOUT = 1.5;
const BARK = 3;
const FADE_AFTER = 1;        // the HUD returns this long after a ritual strikes (VISUAL.md 11.9)

export function createHud({ root, render, input, assets, data, bus, sim }) {
  const deps = { input, data, assets, render, sim, bus };
  let layout = null;
  let hud = null;
  let view = null;
  let labels = null;
  let menu = null;
  let fadeUntil = 0;
  let pressed = new Set();
  let lastMenu = null;
  let lastTick = 0;

  loadSettings({ input, render });

  function resize() {
    root.style.setProperty('--s', String(clamp(Math.min(window.innerWidth / 1920, window.innerHeight / 1080), 0.75, 1.5)));
    view?.resize?.();
  }

  function setLayout(next) {
    if (next === layout) return;
    layout = next;
    root.textContent = '';
    hud = el('div', `hud ${next === 'phone' ? 'p' : 'd'}`, root);
    labels = createLabels(hud, deps);
    view = next === 'phone' ? buildPhone(hud, deps) : buildDesktop(hud, deps);
    menu = createMenu(root, { ...deps, layout: next });
    resize();
  }

  window.addEventListener('resize', resize);

  const sound = (name) => bus.emit({ type: `ui:${name}` });
  const own = (id) => id === sim.snapshot.controlled;
  const buzz = (ms) => layout === 'phone' && navigator.vibrate?.(ms);
  const say = (id, line, seconds) => view?.party.say(sim.snapshot, id, line, input.ui.now + seconds);
  const news = (line) => line && view?.toast.say(line, input.ui.now);

  bus.on('cast.refused', (e) => {
    if (!own(e.actor)) return;
    if (e.reason === 'mana') view?.capacitor.shortMana();
    sound('refuse');
  });
  bus.on('cast.release', (e) => own(e.actor) && buzz(10));
  bus.on('ward.hit', (e) => own(e.actor) && view?.capacitor.chip(e.amount));
  bus.on('ward.break', (e) => own(e.actor) && buzz(20));
  bus.on('ritual.strike', (e) => own(e.actor) && buzz(60));
  bus.on('bulwark.absorb', (e) => {
    if (own(e.owner)) view?.capacitor.drained();
    if (view) replay(view.call, 'spark');
  });
  bus.on('mana.gain', (e) => e.why === 'pour' && own(e.actor) && view?.capacitor.poured(e.time + 0.3));
  bus.on('reaction', (e) => labels?.reaction(e));
  bus.on('callout', (e) => say(e.actor, data.reactions[e.reaction]?.name, CALLOUT));
  bus.on('bark', (e) => say(e.actor, typeof e.line === 'string' ? e.line : e.line?.text, BARK));
  bus.on('region.enter', (e) => news(data.world.regions[e.region]?.name));
  bus.on('waystone', () => news('The waystone wakes'));
  bus.on('anchor.break', () => news('A thread is cut'));
  bus.on('order.add', () => sound('queue'));

  function sounds(ui) {
    const now = new Set(Object.keys(ui.pressed).filter((name) => ui.pressed[name]));
    if ([...now].some((name) => !pressed.has(name))) sound('press');
    pressed = now;
    if (ui.menu !== lastMenu && ui.menu) sound('menu');
    lastMenu = ui.menu;
  }

  function update(s, ui) {
    setLayout(ui.layout);
    show(root, !ui.hidden);
    if (ui.hidden) return;
    const actor = s.actors.find((a) => a.id === s.controlled);
    if (!actor) return;
    // A restart turns the clock back: nothing timed by it may linger.
    if (s.tick < lastTick) {
      fadeUntil = 0;
      labels.clear();
    }
    lastTick = s.tick;
    const ctx = { s, ui, data, sim, actor };
    menu.update(ctx);
    show(hud, !menu.behindTitle);
    sounds(ui);
    if (menu.behindTitle) return;
    const ritual = actor.ritual ? s.rituals.find((r) => r.id === actor.ritual) : null;
    if (ritual?.phase === 'gathering' || ritual?.phase === 'striking') fadeUntil = s.time + FADE_AFTER;
    cls(hud, 'gathering', s.time < fadeUntil);
    labels.update(ctx);        // first: it projects, before this frame has written anything
    view.update(ctx);
  }

  return { update, setLayout };
}
