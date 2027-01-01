// How to play, for the device in hand (DESIGN.md "Controls").
import { el } from './dom.js';

const KEYS = [
  ['W A S D', 'move'], ['mouse', 'aim; hold the left button to attack'], ['right drag, wheel', 'turn and zoom'],
  ['1 to 4', 'spells; in the circle, sigils'], ['Q E R T F', 'attune the wolf'], ['Q', 'a companion\'s signature'],
  ['Shift', 'hold the ward'], ['middle button, B', 'call the Bulwark'], ['Tab', 'plant or leave the circle'],
  ['Z X C V', 'take wolf, minotaur, naga, heron'], ['Space', 'pause and give orders'], ['G', 'interact'],
  ['M, H, Esc', 'map, help, menu'], ['Delete', 'clear orders while paused'],
];
const TOUCH = [
  ['left thumb', 'move'], ['claw button', 'attack; drag to aim'], ['spell buttons', 'tap to cast, drag to aim'],
  ['attunement', 'flick towards an element'], ['shield', 'hold the ward'], ['wall', 'drag to place the Bulwark'],
  ['blade', 'plant or leave the circle'], ['portraits', 'take control'], ['two-finger tap', 'pause'],
  ['drag on empty ground', 'turn the view'], ['in the circle', 'draw with one finger, pan with two'],
];

export function createHelp(parent, { layout }) {
  const list = el('dl', 'keys', parent);
  for (const [key, what] of layout === 'phone' ? TOUCH : KEYS) {
    el('dt', null, list, key);
    el('dd', null, list, what);
  }
  if (layout === 'phone') el('p', 'note', parent, 'On an iPhone the ring switch silences the game.');
}
