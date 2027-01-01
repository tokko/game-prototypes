// Nodes and writes. The HUD reads every frame and writes only what changed (TECH.md 21).
const SVG = 'http://www.w3.org/2000/svg';

export function el(tag, className, parent, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  parent?.appendChild(node);
  return node;
}

export function svg(tag, attrs, parent) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs ?? {})) node.setAttribute(name, value);
  parent?.appendChild(node);
  return node;
}

/** A control of the HUD. Not a <button>: the keyboard must never press it by accident. */
export function control(input, slot, className, parent) {
  const node = el('div', `control ${className}`, parent);
  node.setAttribute('role', 'button');
  node.setAttribute('aria-label', String(slot).replace(/:/g, ' '));
  input.bindButton(node, slot);
  return node;
}

// What was last written, per node and kind of write, so that a frame costs only what differs.
const texts = new WeakMap();
const markup = new WeakMap();
const styles = new WeakMap();
const attributes = new WeakMap();
const classes = new WeakMap();

function changed(cache, node, key, value) {
  let seen = cache.get(node);
  if (!seen) cache.set(node, seen = {});
  if (seen[key] === value) return false;
  seen[key] = value;
  return true;
}

export function text(node, value) {
  if (texts.get(node) === value) return;
  texts.set(node, value);
  node.textContent = value;
}

export function css(node, name, value) {
  if (!changed(styles, node, name, value)) return;
  if (name.startsWith('--')) node.style.setProperty(name, value);
  else node.style[name] = value;
}

export function attr(node, name, value) {
  if (changed(attributes, node, name, value)) node.setAttribute(name, value);
}

export function cls(node, name, on) {
  if (changed(classes, node, name, !!on)) node.classList.toggle(name, !!on);
}

export const show = (node, on) => cls(node, 'off', !on);

export function html(node, value) {
  if (markup.get(node) === value) return;
  markup.set(node, value);
  node.innerHTML = value;
}

/** Runs a CSS animation again, for a one-off flash. */
export function replay(node, className) {
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}
