import { createTouchInput } from './touch.js';

const EDGE_KEYS = new Map([
  ['Digit1', 'bow'], ['Digit2', 'crossbow'], ['KeyV', 'knife'],
  ['KeyR', 'reload'], ['KeyC', 'crouch'], ['KeyF', 'interact'], ['KeyQ', 'hush'],
  ['KeyE', 'blink'], ['KeyG', 'flash']
]);
const MOVEMENT = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight']);
const SENSITIVITY = 0.0021;

export function createInput({ element, touchControls, touchMode = false, getPlayer, onPause, onLockChange, onLockError, onSkip }) {
  const keys = new Set();
  const edges = [];
  let mode = 'ready';
  let fire = false;
  let aim = false;
  let lookX = 0;
  let lookY = 0;
  let locked = document.pointerLockElement === element;
  let pausing = false;
  const listeners = [];
  const touch = touchControls && createTouchInput({
    element, controls: touchControls, getPlayer,
    onEdge: edge => edges.push(edge), onCancel: clear, onCancelFire: clearFire, onPause: pause,
  });
  const listen = (target, type, fn) => {
    target.addEventListener(type, fn);
    listeners.push(() => target.removeEventListener(type, fn));
  };
  function clear() {
    touch?.clear();
    keys.clear();
    fire = false;
    aim = false;
    lookX = 0;
    lookY = 0;
    edges.length = 0;
    edges.push('cancel');
  }
  function clearFire() {
    for (let i = edges.length - 1; i >= 0; i--) {
      if (edges[i] === 'fireDown' || edges[i] === 'fireUp') edges.splice(i, 1);
    }
    edges.push('cancel');
  }
  function pause() {
    clear();
    if ((mode === 'playing' || mode === 'replay') && !pausing) {
      pausing = true;
      onPause?.();
    }
  }
  function active() {
    return !touchMode && mode === 'playing' && document.pointerLockElement === element;
  }
  function lockError() {
    if (touchMode) return;
    onLockError?.();
    pause();
  }
  listen(document, 'pointerlockchange', () => {
    const next = document.pointerLockElement === element;
    const wasLocked = locked;
    locked = next;
    if (touchMode) return;
    if (next) pausing = false;
    if (wasLocked && !next) pause();
    onLockChange?.(next);
  });
  listen(document, 'pointerlockerror', lockError);
  listen(window, 'blur', pause);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) {
      pause();
      if (document.pointerLockElement === element) document.exitPointerLock();
    }
  });
  listen(document, 'keydown', event => {
    if (mode === 'replay' && event.code === 'Space' && !event.repeat) {
      event.preventDefault();
      onSkip?.();
      return;
    }
    if (event.code === 'Escape' && (active() || (touchMode && mode === 'playing'))) {
      pause();
      if (document.pointerLockElement === element) document.exitPointerLock();
      return;
    }
    if (!active()) return;
    if (!MOVEMENT.has(event.code) && !EDGE_KEYS.has(event.code)) return;
    event.preventDefault();
    if (event.repeat || keys.has(event.code)) return;
    keys.add(event.code);
    const edge = EDGE_KEYS.get(event.code);
    if (edge) edges.push(edge);
  });
  listen(document, 'keyup', event => keys.delete(event.code));
  listen(document, 'mousemove', event => {
    if (!active()) return;
    lookX += event.movementX * SENSITIVITY;
    lookY -= event.movementY * SENSITIVITY;
  });
  listen(document, 'mousedown', event => {
    if (!touchMode && mode === 'replay' && event.button === 0) {
      onSkip?.();
      return;
    }
    if (!active()) return;
    if (event.button === 0 && !fire) {
      fire = true;
      edges.push('fireDown');
    }
    if (event.button === 2) aim = true;
  });
  listen(document, 'mouseup', event => {
    if (event.button === 0 && fire) {
      fire = false;
      if (active()) edges.push('fireUp');
    }
    if (event.button === 2) aim = false;
  });
  listen(element, 'contextmenu', event => event.preventDefault());
  return {
    read() {
      const command = touchMode && touch ? touch.read() : {
        forward: Number(keys.has('KeyW')) - Number(keys.has('KeyS')),
        right: Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
        lookX, lookY, aim, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        fire
      };
      lookX = 0;
      lookY = 0;
      return { ...command, edges: edges.splice(0) };
    },
    clear,
    setMode(next) {
      if (mode === next) return;
      mode = next;
      pausing = false;
      clear();
      touch?.setActive(touchMode && mode === 'playing');
      if (next !== 'playing' && next !== 'replay' && document.pointerLockElement === element) {
        document.exitPointerLock();
      }
    },
    setTouchMode(next) {
      if (touchMode === next) return;
      touchMode = next;
      clear();
      touch?.setActive(touchMode && mode === 'playing');
      if (touchMode && document.pointerLockElement === element) document.exitPointerLock();
    },
    lock() {
      if (touchMode) return;
      try {
        const request = element.requestPointerLock();
        if (request?.catch) request.catch(lockError);
        return request;
      } catch {
        lockError();
      }
    },
    dispose() {
      listeners.forEach(remove => remove());
      if (document.pointerLockElement === element) document.exitPointerLock();
      clear();
      touch?.dispose();
    }
  };
}

