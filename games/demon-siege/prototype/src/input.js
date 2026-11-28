import * as THREE from 'three';

const ELEMENTS = [
  { id: 'water', x: -126, y: 0 },
  { id: 'cold', x: 126, y: 0 }
];

export function createInput({ canvas, camera, ui }) {
  const raycaster = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pointer = new THREE.Vector2();
  const held = new Set();
  const queued = [];
  const drawing = [];
  let lastAim = { x: 0, z: 0 };
  let radial = null;
  let wallGesture = false;
  let closed = false;

  function worldAt(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const point = raycaster.ray.intersectPlane(ground, new THREE.Vector3());
    if (!point) return lastAim;
    lastAim = { x: point.x, z: point.z };
    return lastAim;
  }

  function pointInElement(clientX, clientY, entry) {
    return Math.hypot(clientX - radial.x - entry.x, clientY - radial.y - entry.y) < 42;
  }

  function onPointerDown(event) {
    if (closed || event.target.closest('#restart')) return;
    canvas.focus({ preventScroll: true });
    worldAt(event.clientX, event.clientY);
    if (event.button === 2) {
      event.preventDefault();
      const selected = new Set();
      const anchor = ui.showRadial(event.clientX, event.clientY, selected);
      radial = { ...anchor, selected };
      return;
    }
    if (event.button !== 0) return;

    if (radial) return;
    if (held.has('ShiftLeft') || held.has('ShiftRight')) {
      wallGesture = true;
      drawing.length = 0;
      drawing.push({ ...lastAim });
      ui.showTrail(event.clientX, event.clientY, event.clientX, event.clientY);
      return;
    }
    if (ui.isPrepared()) queued.push({ type: 'bolt', target: { ...lastAim } });
    else queued.push({ type: 'sword' });
  }

  function onPointerMove(event) {
    if (closed) return;
    worldAt(event.clientX, event.clientY);
    if (radial) {
      for (const element of ELEMENTS) {
        if (pointInElement(event.clientX, event.clientY, element)) radial.selected.add(element.id);
      }
      ui.showRadial(radial.x, radial.y, radial.selected);
      ui.showTrail(radial.x, radial.y, event.clientX, event.clientY);
    }
    if (wallGesture) {
      if (Math.hypot(lastAim.x - drawing[drawing.length - 1].x, lastAim.z - drawing[drawing.length - 1].z) > 0.48) drawing.push({ ...lastAim });
      ui.showTrailFromWorld(drawing, camera, canvas);
    }
  }

  function onPointerUp(event) {
    if (event.button === 2 && radial) {
      if (radial.selected.has('water') && radial.selected.has('cold')) queued.push({ type: 'compose', elements: ['water', 'cold'] });
      else ui.feedback('Trace Water and Cold to prepare Ice.', 'hint');
      radial = null;
      ui.hideRadial();
      ui.hideTrail();
      return;
    }
    if (event.button === 0 && wallGesture) {
      worldAt(event.clientX, event.clientY);
      if (drawing.length && Math.hypot(lastAim.x - drawing[drawing.length - 1].x, lastAim.z - drawing[drawing.length - 1].z) > 0.18) drawing.push({ ...lastAim });
      if (drawing.length > 1) queued.push({ type: 'wall', points: drawing.map(({ x, z }) => ({ x, z })) });
      else ui.feedback('Drag a longer line to shape the ice wall.', 'hint');
      wallGesture = false;
      drawing.length = 0;
      ui.hideTrail();
    }
  }

  function onKeyDown(event) {
    if (closed || event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!held.has(event.code) && event.code === 'Space') queued.push({ type: 'sword' });
    if (!held.has(event.code) && event.code === 'Escape') {
      const cancelingGesture = Boolean(radial) || wallGesture;
      radial = null;
      wallGesture = false;
      drawing.length = 0;
      ui.hideRadial();
      ui.hideTrail();
      if (!cancelingGesture) queued.push({ type: 'clearSpell' });
    }
    held.add(event.code);
  }

  function onKeyUp(event) { held.delete(event.code); }
  function onBlur() {
    held.clear();
    radial = null;
    wallGesture = false;
    drawing.length = 0;
    ui.hideRadial();
    ui.hideTrail();
  }
  function preventContextMenu(event) { event.preventDefault(); }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('contextmenu', preventContextMenu);

  function moveVector() {
    const forwardAmount = Number(held.has('KeyW') || held.has('ArrowUp')) - Number(held.has('KeyS') || held.has('ArrowDown'));
    const sideAmount = Number(held.has('KeyD') || held.has('ArrowRight')) - Number(held.has('KeyA') || held.has('ArrowLeft'));
    const forward = camera.getWorldDirection(new THREE.Vector3());
    forward.y = 0;
    forward.normalize();
    const right = camera.getWorldDirection(new THREE.Vector3()).cross(new THREE.Vector3(0, 1, 0)).normalize();
    const x = forward.x * forwardAmount + right.x * sideAmount;
    const z = forward.z * forwardAmount + right.z * sideAmount;
    const length = Math.hypot(x, z) || 1;
    return { x: x / length, z: z / length };
  }

  return {
    commands() {
      const actions = queued.splice(0);
      return [{ type: 'move', ...moveVector() }, { type: 'aim', ...lastAim }, ...actions];
    },
    preview(sim) { return wallGesture && drawing.length > 1 ? sim.previewWall(drawing) : null; },
    close() {
      if (closed) return;
      closed = true;
      onBlur();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('contextmenu', preventContextMenu);
    }
  };
}
