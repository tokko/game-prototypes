// What a player is shown on the ground: the preview of the spell he aims and the orders he has queued
// (VISUAL 7.11 and 11.8). Everything is read anew each frame from the UI state and the snapshot.
import { palette } from '../data/palette.js';

const DOT = 0.06;
const DOT_EVERY = 0.4;
const QUEUED = 0.4;
const NO_SHAPE = Object.freeze({ type: 'multi', items: [] });

// Ticks inside the outline and further lines, by spell. `every` is metres for cross and plates, and a
// count around the middle for spokes and inward.
const DECOR = {
  ice_lance: { ticks: 'arrow' },
  rime_fan: { ticks: 'spokes', every: 9 },
  glissade: { ticks: 'plates', every: 0.6 },
  cinder_trio: { lines: 'curves' },
  flame_lash: { lines: 'sweep' },
  comet: { ticks: 'inward', every: 24 },
  phoenix_rush: { ticks: 'arrow', lines: 'wings' },
  arc: { lines: 'links' },
  ball_lightning: { lines: 'centre' },
  boltstep: { lines: 'zigzag' },
  boulder: { lines: 'throw' },
  spine_ridge: { ticks: 'cross', every: 12 / 9 },
  obelisk: { ticks: 'inward', every: 4 },
  quakestep: { ticks: 'inward', every: 12 },
  gravity_well: { ticks: 'inward', every: 12 },
  eclipse: { ticks: 'arrow' },
  riftwalk: { lines: 'hairline', feet: 2 },
  magma_maul: { ticks: 'spokes', every: 5 },
  kiln_roar: { feet: 2 },
  slag_barrage: { lines: 'throw', ticks: 'inward', every: 5 },
  horn_charge: { ticks: 'arrow', lines: 'wings' },
  bulwark: { lines: 'wall' },
  tidehook: { ticks: 'arrow' },
  riptide: { ticks: 'arrow' },
  mirrorpool: { ticks: 'inward', every: 4 },
  pour: { lines: 'throw' },
  pinions: { ticks: 'spokes', every: 9 },
  reedbed: { ticks: 'inward', every: 16 },
  moult: { lines: 'throw' },
};

/** The ground an ordered spell will cover, from its data: the simulation previews only what is aimed. */
function orderShape(spell, from, order) {
  const { preview: p, range } = spell;
  const x = order.x ?? from.x;
  const z = order.z ?? from.z;
  const yaw = order.yaw ?? Math.atan2(x - from.x, z - from.z);
  const reach = spell.kind.startsWith('dash') ? Math.min(range, Math.hypot(x - from.x, z - from.z)) : range;
  switch (p?.type) {
    case 'sector': return { type: 'sector', x: from.x, z: from.z, yaw, half: (p.arcDeg * Math.PI) / 360, r: range };
    case 'bulwark': return { type: 'sector', x, z, yaw, half: (p.arcDeg * Math.PI) / 360, r: p.r + 0.12, r0: p.r - 0.12 };
    case 'self': return { type: 'disc', x: from.x, z: from.z, r: p.r };
    case 'lane': case 'curves': case 'corridor': case 'hook':
      return { type: 'capsule', ax: from.x, az: from.z, bx: from.x + Math.sin(yaw) * reach, bz: from.z + Math.cos(yaw) * reach, r: p.w / 2 };
    default: return p?.r ? { type: 'disc', x, z, r: p.r } : null;
  }
}

export function createMarkers(fx) {
  const at = { x: 0, y: 0, z: 0 };
  const feet = { x: 0, y: 0, z: 0 };
  const aimed = { style: 'preview', alpha: 1, bright: 1.15 };
  const queued = { style: 'preview', alpha: QUEUED, bright: 1.15, shape: { type: 'multi', items: [] } };
  const tones = Object.fromEntries(Object.values(fx.elements).map((e) => [e.id, e.pale]));
  let aim = null;
  let orders = null;
  const lines = new Map();
  const rings = new Map();
  let frame = 0;

  /** A ribbon that lives as long as somebody asks for it every frame. */
  function lineOf(key, o) {
    let entry = lines.get(key);
    if (entry && entry.ribbon.serial !== entry.serial) entry = null;
    if (!entry) {
      const ribbon = fx.ribbon.take(o);
      entry = { ribbon, serial: ribbon.serial };
      lines.set(key, entry);
    }
    entry.mark = frame;
    entry.ribbon.used = 0;
    return entry.ribbon;
  }

  function ring(key, o) {
    let entry = rings.get(key);
    if (!entry) rings.set(key, entry = { handle: fx.ring.hold(o) });
    entry.mark = frame;
    entry.handle.set(o);
  }

  const dots = (hex, width = DOT / 2, every = DOT_EVERY, alpha = 1) => ({ style: 'dots', face: 'flat', hex, width, erode: every, bright: 1.35, alpha });
  const thin = (hex, width = 0.02, alpha = 0.7) => ({ style: 'streak', face: 'flat', hex, width, erode: 0, bright: 1.1, alpha });

  /** A line over the ground from a to b in `n` steps, `side(t)` metres beside the straight way. */
  function overGround(line, a, b, n, half, side) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz) || 1;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const s = side ? side(t) : 0;
      const x = a.x + dx * t - (dz / length) * s;
      const z = a.z + dz * t + (dx / length) * s;
      line.set(i, x, fx.ground(x, z) + 0.07, z, half);
    }
  }

  /** A thrown thing's way through the air. */
  function throughAir(line, a, b, apex, n = 20) {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      line.set(i, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + 1.2 * (1 - t) + apex * 4 * t * (1 - t), a.z + (b.z - a.z) * t, 0.025);
    }
  }

  const EXTRA = {
    curves(p, tone, end) {
      for (let i = -1; i <= 1; i++) overGround(lineOf(`aim ${i}`, thin(tone)), feet, end, 20, 0.02, (t) => i * 2.2 * t * (1 - t));
    },
    sweep(p, tone) {
      const { shape } = p;
      if (shape.type !== 'sector') return;
      const line = lineOf('aim sweep', thin(tone));
      for (let i = 0; i < 20; i++) {
        const a = shape.yaw + shape.half * (0.86 - (1.72 * i) / 19);
        const x = shape.x + Math.sin(a) * shape.r * 0.88;
        const z = shape.z + Math.cos(a) * shape.r * 0.88;
        line.set(i, x, fx.ground(x, z) + 0.07, z, 0.02);
        if (i === 19) fx.icons.chevron(x, fx.ground(x, z) + 0.08, z, a - Math.PI / 2, 0.3, tone);
      }
    },
    wings(p, tone, end) {
      const yaw = Math.atan2(end.x - feet.x, end.z - feet.z);
      for (let i = 0; i < 2; i++) {
        const d = 0.9 + i * 0.5;
        const x = end.x - Math.sin(yaw) * d;
        const z = end.z - Math.cos(yaw) * d;
        fx.icons.chevron(x, fx.ground(x, z) + 0.08, z, yaw, 0.55 - i * 0.12, tone);
      }
    },
    links(p, tone) {
      let from = null;
      p.targets.forEach((t, i) => {
        if (!fx.feet(t.id, at)) return;
        const to = { ...at };
        if (from) overGround(lineOf(`aim ${i}`, thin(tone)), from, to, 12, 0.02);
        from = to;
      });
    },
    centre(p, tone, end) { overGround(lineOf('aim centre', thin(tone)), feet, end, 16, 0.02); },
    hairline(p, tone, end) { overGround(lineOf('aim centre', thin(tone, 0.012)), feet, end, 16, 0.012); },
    zigzag(p, tone, end) {
      overGround(lineOf('aim zigzag', dots(tone, 0.05, 0.3)), feet, end, 13, 0.05, (t) => {
        const i = Math.round(t * 12);
        return i === 0 || i === 12 ? 0 : (i % 2 ? 0.55 : -0.55);
      });
      const target = p.targets.length && p.ok;
      if (target) ring('aim again', { x: end.x, z: end.z, r: p.shape.r ? p.shape.r + 0.25 : 2.75, width: 0.04, hex: tone, alpha: 0.7 });
    },
    throw(p, tone, end) { throughAir(lineOf('aim throw', thin(tone, 0.025)), feet, end, Math.min(3, Math.hypot(end.x - feet.x, end.z - feet.z) * 0.16)); },
    wall(p, tone) { wall(p.shape, tone, 0.7); },
  };

  /** Three chevrons that point the way a Bulwark faces, and the ember line from the hoof. */
  function wall(shape, tone, alpha) {
    if (shape?.yaw === undefined) return;
    for (let i = -1; i <= 1; i++) {
      const a = shape.yaw + i * shape.half * 0.62;
      const x = shape.x + Math.sin(a) * (shape.r + 0.45);
      const z = shape.z + Math.cos(a) * (shape.r + 0.45);
      fx.icons.chevron(x, fx.ground(x, z) + 0.08, z, a, 0.36, tone, alpha);
    }
  }

  function showAim(p) {
    const spell = fx.data.spells[p.spell];
    const caster = p.origin;
    if (!spell || !caster) return;
    const tone = tones[spell.element ?? fx.actor(fx.s.controlled)?.element] ?? '#E8DCC0';
    const decor = DECOR[spell.base ?? spell.id] ?? {};
    Object.assign(feet, caster);
    // Out of reach, out of mana: the same picture at half strength.
    aimed.alpha = p.ok ? 1 : 0.5;
    aimed.shape = p.shape ?? NO_SHAPE;
    aimed.hex = tone;
    aimed.ticks = decor.ticks;
    aimed.every = decor.every ?? 1;
    if (aim) aim.set(aimed);
    else aim = fx.decal.hold('preview', aimed);
    if (p.range > 0) ring('range', { x: feet.x, z: feet.z, r: p.range, width: 0.04, dash: 0.3, gap: 0.3, hex: tone, alpha: 0.5 });
    if (decor.feet) ring('feet', { x: feet.x, z: feet.z, r: decor.feet, width: 0.04, hex: tone, alpha: 0.7 });
    const { shape } = p;
    const end = p.landing ?? (shape?.type === 'capsule' ? { x: shape.bx, y: 0, z: shape.bz } : shape?.x !== undefined ? { x: shape.x, y: fx.ground(shape.x, shape.z), z: shape.z } : null);
    if (p.landing && spell.kind.startsWith('dash')) ring('landing', { x: end.x, z: end.z, r: 0.5, width: 0.05, hex: tone, alpha: 0.9 });
    if (decor.lines && end && shape) EXTRA[decor.lines](p, tone, end);
    for (let i = 0; i < p.targets.length; i++) {
      const { id, effect } = p.targets[i];
      const target = fx.actor(id);
      if (!target || !fx.feet(id, at)) continue;
      if (effect === 'mend') ring(`target ${i}`, { x: at.x, z: at.z, r: target.r + 0.35, width: 0.05, hex: tone, alpha: 0.9 });
      else fx.icons.bracket(at.x, at.y, at.z, target.r + 0.25, target.h + 0.25, tone, 0.9);
      if (effect === 'hold') ring(`target ${i}`, { x: at.x, z: at.z, r: target.r + 0.3, width: 0.3, style: 'pair', hex: tone, alpha: 0.8 });
    }
  }

  function showOrders(actor, shapes) {
    const hex = palette.identity[actor.kind];
    if (!hex || !fx.feet(actor.id, at)) return;
    const here = { x: at.x, y: at.y, z: at.z };
    let point = 0;
    const line = lineOf(`orders ${actor.id}`, dots(hex));
    for (let i = 0; i < actor.orders.length; i++) {
      const order = actor.orders[i];
      const spell = order.kind === 'cast' ? fx.data.spells[order.spell] : null;
      const target = order.targetId ? fx.actor(order.targetId) : null;
      const to = { x: order.x ?? here.x, y: 0, z: order.z ?? here.z };
      if (target && fx.feet(target.id, at)) Object.assign(to, at);
      const far = Math.hypot(to.x - here.x, to.z - here.z);
      // The path is one ribbon through all orders: seven points each.
      if (far > 0.5) {
        for (let k = point ? 1 : 0; k < 8; k++) {
          const x = here.x + ((to.x - here.x) * k) / 7;
          const z = here.z + ((to.z - here.z) * k) / 7;
          line.set(point++, x, fx.ground(x, z) + 0.08, z, DOT / 2);
        }
      }
      to.y = fx.ground(to.x, to.z);
      let high = 0.35;
      let beside = 0.55;
      if (order.kind === 'move') {
        ring(`order ${actor.id} ${i}`, { x: to.x, z: to.z, r: 0.6, width: 0.06, hex, bright: 1.3 });
        fx.icons.disc(to.x, to.y + 0.75, to.z, 0.3, 'move', hex);
        high = 0.75;
      } else if (order.kind === 'attack' && target) {
        fx.icons.bracket(to.x, to.y, to.z, target.r + 0.3, target.h + 0.3, hex, 1);
        high = target.h + 0.5;
        beside = 0;
      } else if (spell) {
        const shape = orderShape(spell, here, order);
        if (shape && shapes.length < 6) shapes.push({ ...shape, hex: tones[spell.element] });
        if (spell.kind === 'bulwark') wall(shape, tones.fire, QUEUED * 1.4);
        fx.icons.disc(to.x, to.y + (target ? target.h : 0) + 0.9, to.z, 0.5, spell.id, hex);
        high = (target ? target.h : 0) + 0.9;
        beside = 0.72;
      } else {
        const glyph = order.kind === 'shift' ? order.element : order.kind === 'ward' ? actor.ward.element : 'hold';
        // Several of them at one place stand side by side.
        to.x += 0.95 * i;
        fx.icons.disc(to.x, to.y + 0.4, to.z, 0.35, glyph, hex);
        high = 0.4;
      }
      fx.icons.number(to.x + beside, to.y + high + 0.35, to.z, i + 1, hex);
      if (order.kind === 'move' || (spell?.kind.startsWith('dash') && order.x !== undefined)) Object.assign(here, to);
    }
  }

  return {
    clear() {
      aim?.end();
      orders?.end();
      aim = orders = null;
      for (const entry of lines.values()) if (entry.ribbon.serial === entry.serial) entry.ribbon.end();
      for (const entry of rings.values()) entry.handle.end();
      lines.clear();
      rings.clear();
    },

    update(s, ui) {
      frame++;
      const preview = ui?.aiming?.preview;
      if (preview?.origin) showAim(preview);
      else if (aim) {
        aim.end();
        aim = null;
      }
      const shapes = queued.shape.items;
      shapes.length = 0;
      for (let i = 0; i < s.actors.length && s.actors[i].side === 'party'; i++) {
        if (s.actors[i].orders.length) showOrders(s.actors[i], shapes);
      }
      if (shapes.length) {
        if (orders) orders.set(queued);
        else orders = fx.decal.hold('preview', queued);
      } else if (orders) {
        orders.end();
        orders = null;
      }
      for (const [key, entry] of lines) {
        if (entry.mark === frame) continue;
        if (entry.ribbon.serial === entry.serial) entry.ribbon.end();
        lines.delete(key);
      }
      for (const [key, entry] of rings) {
        if (entry.mark === frame) continue;
        entry.handle.end();
        rings.delete(key);
      }
    },
  };
}
