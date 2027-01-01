// The desktop keys (DESIGN.md "Controls"). Keys are read by place, not by letter.
const AXES = {
  KeyW: [1, 0], KeyS: [-1, 0], KeyA: [0, -1], KeyD: [0, 1],
  ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};
const ATTUNE = { KeyQ: 'frost', KeyE: 'fire', KeyR: 'storm', KeyT: 'stone', KeyF: 'void' };
const PARTY = { KeyZ: 0, KeyX: 1, KeyC: 2, KeyV: 3 };
const SLOTS = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4 };
const OWN = new Set(['Tab', 'Space', 'ShiftLeft', 'ShiftRight', ...Object.keys(SLOTS)]);

export function createKeyboard({ actions, ui, wallPoint }) {
  const held = new Map();     // code -> { press, name }

  function press(code) {
    if (code === 'Escape') return void actions.escape();
    if (code === 'KeyM') return void actions.menu('map');
    if (code === 'KeyH') return void actions.menu('help');
    if (ui.menu) {
      if (ui.menu === 'title' && code === 'Enter') actions.menu('begin');
      return undefined;
    }
    if (code in SLOTS) return { name: SLOTS[code], press: actions.slotPress(SLOTS[code], null) };
    if (code === 'ShiftLeft' || code === 'ShiftRight') return { name: 'ward', press: actions.ward() };
    if (code in ATTUNE) {
      if (actions.me()?.kind === 'wolf') actions.shift(ATTUNE[code]);
      else if (code === 'KeyQ') return { name: 'sig', press: actions.slotPress('sig', null) };
    } else if (code === 'Tab') actions.stance();
    else if (code === 'Space') actions.pause();
    else if (code === 'KeyG') actions.interact();
    else if (code === 'KeyB') actions.callBulwark(wallPoint());
    else if (code === 'Backspace' || code === 'Delete') actions.clearOrders();
    else if (code in PARTY) actions.selectPlace(PARTY[code]);
    return undefined;
  }

  function down(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (OWN.has(e.code)) e.preventDefault();
    if (e.repeat || held.has(e.code)) return;
    const entry = press(e.code) ?? null;
    if (entry) ui.pressed[entry.name] = true;
    held.set(e.code, entry);
  }

  function release(code) {
    const entry = held.get(code);
    held.delete(code);
    if (!entry) return;
    ui.pressed[entry.name] = false;
    entry.press?.up(false);
  }

  return {
    down,
    up(e) {
      if (OWN.has(e.code)) e.preventDefault();
      release(e.code);
    },
    /** [ahead, side] of the movement keys that are down. */
    axis() {
      let ahead = 0;
      let side = 0;
      for (const code of held.keys()) {
        ahead += AXES[code]?.[0] ?? 0;
        side += AXES[code]?.[1] ?? 0;
      }
      return [Math.sign(ahead), Math.sign(side)];
    },
    releaseAll: () => [...held.keys()].forEach(release),
  };
}
