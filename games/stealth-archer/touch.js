const ACTIONS = new Set(['crouch', 'bow', 'crossbow', 'knife', 'reload', 'interact', 'hush', 'blink', 'flash']);
const STICK_DEAD_ZONE = 0.1;

export function createTouchInput({ element, controls, getPlayer, onEdge, onCancel, onCancelFire, onPause }) {
  const pointers = new Map();
  const move = controls.querySelector('[data-touch="move"]');
  const knob = move.querySelector('.touch-knob');
  const aimButton = controls.querySelector('[data-touch="aim"]');
  const cancelButton = controls.querySelector('[data-touch="cancel"]');
  let active = false;
  let forward = 0;
  let right = 0;
  let lookX = 0;
  let lookY = 0;
  let fireLookX = 0;
  let fireLookY = 0;
  let aim = false;
  let sprint = false;
  let fire = false;

  function setStick(x, y, radius) {
    const length = Math.hypot(x, y);
    const travel = Math.min(1, length / radius);
    const motion = Math.max(0, (travel - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE));
    forward = length ? -y / length * motion : 0;
    right = length ? x / length * motion : 0;
    sprint = travel >= 0.92;
    const scale = length > radius ? radius / length : 1;
    move.style.setProperty('--stick-x', `${x * scale}px`);
    move.style.setProperty('--stick-y', `${y * scale}px`);
    move.classList.toggle('is-sprinting', sprint);
  }

  function setAim(next) {
    aim = next;
    aimButton.classList.toggle('is-active', aim);
    aimButton.setAttribute('aria-pressed', String(aim));
  }

  function release(id, pointer) {
    pointers.delete(id);
    if (pointer.target.hasPointerCapture(id)) pointer.target.releasePointerCapture(id);
    if (pointer.target !== element && pointer.kind !== 'aim') pointer.target.classList.remove('is-active');
  }

  function clear() {
    for (const [id, pointer] of pointers) release(id, pointer);
    lookX = 0;
    lookY = 0;
    fireLookX = 0;
    fireLookY = 0;
    fire = false;
    setAim(false);
    setStick(0, 0, 1);
    controls.classList.remove('is-drawing');
  }

  function cancelFire() {
    if (!fire) return;
    for (const [id, pointer] of pointers) {
      if (pointer.kind === 'fire') release(id, pointer);
    }
    fire = false;
    fireLookX = 0;
    fireLookY = 0;
    controls.classList.remove('is-drawing');
    onCancelFire();
  }

  function positionStick(event, pointer) {
    setStick(event.clientX - pointer.x, event.clientY - pointer.y, pointer.radius);
  }

  function down(event) {
    if (!active || (event.pointerType !== 'touch' && event.pointerType !== 'pen')) return;
    const target = event.currentTarget === element ? element : event.target.closest('[data-touch]');
    if (!target || target.disabled) return;
    event.preventDefault();
    const kind = target === element ? 'look' : target.dataset.touch;
    if (kind === 'pause') {
      onPause();
      return;
    }
    if (kind === 'cancel') {
      cancelFire();
      return;
    }
    if (pointers.has(event.pointerId) || [...pointers.values()].some(pointer => pointer.kind === kind)) return;
    const player = getPlayer();
    if (kind === 'fire' && player.weapon === 'bow' && (player.cooldown > 0 || !player.arrows)) return;

    const pointer = { kind, target, x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, pointer);
    target.setPointerCapture(event.pointerId);
    if (target !== element && kind !== 'aim') target.classList.add('is-active');

    if (kind === 'move') {
      const bounds = move.getBoundingClientRect();
      pointer.x = bounds.left + bounds.width / 2;
      pointer.y = bounds.top + bounds.height / 2;
      pointer.radius = Math.max(1, (bounds.width - knob.offsetWidth) / 2);
      positionStick(event, pointer);
    } else if (kind === 'fire') {
      fire = true;
      controls.classList.toggle('is-drawing', player.weapon === 'bow');
      onEdge('fireDown');
    } else if (kind === 'aim') {
      setAim(!aim);
    } else if (ACTIONS.has(kind)) {
      onEdge(kind);
    }
  }

  function nearCancel(x, y) {
    const bounds = cancelButton.getBoundingClientRect();
    const margin = 12;
    return bounds.width > 0 && bounds.height > 0
      && x >= bounds.left - margin && x <= bounds.right + margin
      && y >= bounds.top - margin && y <= bounds.bottom + margin;
  }

  function drag(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    if (pointer.kind === 'move') {
      positionStick(event, pointer);
    } else if (pointer.kind === 'look' || pointer.kind === 'fire') {
      const sensitivity = (pointer.kind === 'fire' ? 0.0025 : 0.0055) * (aim ? 0.7 : 1);
      const dx = (event.clientX - pointer.x) * sensitivity;
      const dy = (pointer.y - event.clientY) * sensitivity;
      if (pointer.kind === 'look') {
        lookX += dx;
        lookY += dy;
      } else if (!nearCancel(event.clientX, event.clientY)) {
        fireLookX += dx;
        fireLookY += dy;
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
  }

  function up(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    if (pointer.kind === 'fire' && document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-touch="cancel"]') === cancelButton) {
      cancelFire();
      return;
    }
    if (pointer.kind === 'look' || pointer.kind === 'fire') drag(event);
    release(event.pointerId, pointer);
    if (pointer.kind === 'move') setStick(0, 0, 1);
    if (pointer.kind === 'fire') {
      fire = false;
      controls.classList.remove('is-drawing');
      onEdge('fireUp');
    }
  }

  function cancel(event) {
    if (pointers.has(event.pointerId)) onCancel();
  }

  function viewportChanged() {
    if (active) onCancel();
  }

  function blockMenu(event) {
    if (active) event.preventDefault();
  }

  element.addEventListener('pointerdown', down);
  controls.addEventListener('pointerdown', down);
  controls.addEventListener('contextmenu', blockMenu);
  document.addEventListener('pointermove', drag);
  document.addEventListener('pointerup', up);
  document.addEventListener('pointercancel', cancel);
  document.addEventListener('lostpointercapture', cancel);
  window.addEventListener('resize', viewportChanged);
  screen.orientation?.addEventListener('change', viewportChanged);

  return {
    read() {
      controls.classList.toggle('is-drawing', fire && getPlayer().weapon === 'bow');
      const command = { forward, right, lookX: lookX + fireLookX, lookY: lookY + fireLookY, aim, sprint, fire };
      lookX = 0;
      lookY = 0;
      fireLookX = 0;
      fireLookY = 0;
      return command;
    },
    clear,
    setActive(next) {
      active = next;
    },
    dispose() {
      clear();
      element.removeEventListener('pointerdown', down);
      controls.removeEventListener('pointerdown', down);
      controls.removeEventListener('contextmenu', blockMenu);
      document.removeEventListener('pointermove', drag);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', cancel);
      document.removeEventListener('lostpointercapture', cancel);
      window.removeEventListener('resize', viewportChanged);
      screen.orientation?.removeEventListener('change', viewportChanged);
    },
  };
}
