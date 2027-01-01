// Title, pause, map, help and settings (TECH.md 20). The input module decides what is open.
import { control, el, show, text } from './dom.js';
import { createHelp } from './help.js';
import { createMap } from './map.js';
import { createTitle } from './title.js';

const PAGES = { pause: 'Paused', map: 'Carrow Vale', help: 'Help', settings: 'Settings' };
const STORE = 'attuned.settings.v1';
const TIERS = ['high', 'medium', 'low'];

/** Applies what the player chose last time; the address bar wins over the store. */
export function loadSettings({ input, render }) {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORE)) ?? {};
  } catch {
    // A damaged entry is replaced by the next change.
  }
  Object.assign(input.ui.settings, saved);
  if (new URLSearchParams(window.location.search).has('tier')) input.ui.settings.tier = render.quality.tier;
  else if (saved.tier && saved.tier !== render.quality.tier) render.quality.set(saved.tier);
  document.documentElement.classList.toggle('reduce-motion', !!input.ui.settings.reduceMotion);
}

export function createMenu(parent, { input, data, render, bus, layout }) {
  const { settings } = input.ui;
  const title = createTitle(parent, { input });
  const node = el('div', 'menu', parent);
  const sheet = el('div', 'sheet', node);
  const heading = el('h2', null, sheet);
  const nav = el('nav', null, sheet);
  for (const page of ['map', 'help', 'settings']) {
    control(input, `menu:${page}`, `button tab-${page}`, nav).textContent = page[0].toUpperCase() + page.slice(1);
  }
  const pages = Object.fromEntries(Object.keys(PAGES).map((name) => [name, el('section', name, sheet)]));
  const quest = el('p', null, pages.pause);
  const map = createMap(pages.map, { data });
  createHelp(pages.help, { layout });
  const foot = el('footer', null, sheet);
  const back = control(input, 'menu:close', 'button resume', foot);
  const restart = control(input, 'restart', 'button', foot);
  restart.textContent = 'Return to the last waystone';

  function changed() {
    localStorage.setItem(STORE, JSON.stringify(settings));
    document.documentElement.classList.toggle('reduce-motion', !!settings.reduceMotion);
    bus.emit({ type: 'ui:settings', ...settings });
  }

  function row(label, type, props, apply) {
    const line = el('label', null, pages.settings);
    el('span', null, line, label);
    const field = el(type === 'select' ? 'select' : 'input', null, line);
    if (type !== 'select') field.type = type;
    Object.assign(field, props);
    field.addEventListener('input', () => {
      apply(field);
      changed();
    });
    return field;
  }

  const tierField = row('Quality', 'select', {}, (field) => {
    settings.tier = field.value;
    render.quality.set(field.value);
  });
  for (const value of TIERS) el('option', null, tierField, value[0].toUpperCase() + value.slice(1)).value = value;
  tierField.value = settings.tier;
  row('Reduce motion', 'checkbox', { checked: !!settings.reduceMotion }, (field) => {
    settings.reduceMotion = field.checked;
  });
  row('Volume', 'range', { min: 0, max: 1, step: 0.05, value: settings.volume }, (field) => {
    settings.volume = Number(field.value);
  });
  row('Mute', 'checkbox', { checked: !!settings.muted }, (field) => {
    settings.muted = field.checked;
  });

  let last = null;
  let fromTitle = false;

  return {
    /** True on the title and on the pages opened from it: the fight has not begun. */
    get behindTitle() {
      return last === 'title' || fromTitle;
    },
    update({ s, ui }) {
      const open = ui.menu !== null && ui.menu !== 'title';
      show(title, ui.menu === 'title');
      show(node, open);
      if (ui.menu === last) return;
      if (ui.menu === null || ui.menu === 'title') fromTitle = false;
      else if (last === 'title') fromTitle = true;
      last = ui.menu;
      if (!open) return;
      text(heading, PAGES[ui.menu]);
      for (const [name, page] of Object.entries(pages)) show(page, name === ui.menu);
      text(back, fromTitle ? 'Back' : 'Resume');
      show(restart, !fromTitle);
      text(quest, s.quest?.text ?? '');
      if (ui.menu === 'map') map.draw(s);
    },
  };
}
