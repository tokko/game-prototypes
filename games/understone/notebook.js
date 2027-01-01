const key = 'understone-field-map-v1';

export function createNotebook({ panel, canvas, close, pencil, flooded, undo, notes }) {
  const context = canvas.getContext('2d');
  let strokes = [];
  let draft = null;
  let pointer = null;
  let ink = 'pencil';
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved?.strokes)) strokes = saved.strokes;
    if (typeof saved?.notes === 'string') notes.value = saved.notes;
  } catch {
    // The notebook still works when storage is disabled.
  }

  function save() {
    try { localStorage.setItem(key, JSON.stringify({ strokes, notes: notes.value })); } catch {}
  }

  function draw(stroke) {
    context.strokeStyle = context.fillStyle = stroke.ink === 'water' ? '#28616d' : '#3b2e25';
    context.lineWidth = stroke.ink === 'water' ? 3.2 : 3.8;
    context.setLineDash(stroke.ink === 'water' ? [10, 7] : []);
    context.lineJoin = context.lineCap = 'round';
    context.beginPath();
    const [[firstX, firstY]] = stroke.points;
    if (stroke.points.length === 1) {
      context.arc(firstX, firstY, context.lineWidth / 2, 0, Math.PI * 2);
      context.fill();
      return;
    }
    context.moveTo(firstX, firstY);
    for (const [x, y] of stroke.points.slice(1)) context.lineTo(x, y);
    context.stroke();
  }

  function repaint() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of strokes) draw(stroke);
    if (draft) draw(draft);
    undo.disabled = !strokes.length;
  }

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * canvas.width / bounds.width;
    const y = (event.clientY - bounds.top) * canvas.height / bounds.height;
    return [Math.max(0, Math.min(canvas.width, Math.round(x))), Math.max(0, Math.min(canvas.height, Math.round(y)))];
  }

  function choose(mode) {
    ink = mode;
    pencil.setAttribute('aria-pressed', String(mode === 'pencil'));
    flooded.setAttribute('aria-pressed', String(mode === 'water'));
  }
  pencil.addEventListener('click', () => choose('pencil'));
  flooded.addEventListener('click', () => choose('water'));
  notes.addEventListener('input', save);
  undo.addEventListener('click', () => {
    strokes.pop();
    repaint();
    save();
  });
  canvas.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    draft = { ink, points: [point(event)] };
    repaint();
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const next = point(event), last = draft.points.at(-1);
    if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 2) return;
    draft.points.push(next);
    repaint();
  });
  function finish(event) {
    if (event.pointerId !== pointer) return;
    strokes.push(draft);
    draft = null;
    pointer = null;
    repaint();
    save();
  }
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('lostpointercapture', finish);
  close.addEventListener('click', () => panel.close());
  repaint();
  return panel;
}
