// The title, over the living view from the first waystone.
import { control, el } from './dom.js';

export function createTitle(parent, { input }) {
  const node = el('div', 'title-screen', parent);
  el('h1', null, node, 'Attuned');
  el('p', null, node, 'Wolf of Carrow Vale');
  const buttons = el('div', 'buttons', node);
  control(input, 'menu:begin', 'button begin', buttons).textContent = 'Begin';
  control(input, 'menu:help', 'button', buttons).textContent = 'Help';
  control(input, 'menu:settings', 'button', buttons).textContent = 'Settings';
  el('p', 'note', node, 'Turn your sound on.');
  return node;
}
