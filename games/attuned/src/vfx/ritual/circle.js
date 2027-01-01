// One planted ritual from the first cut of the circle to the last dead groove. It is drawn from the
// RitualView alone; events only add the moment in which something happens.
import { CIRCLE } from './disc.js';
import { CORE, SIGIL } from './glyphs.js';
import { ramp } from './skyrig.js';

const TURN = Math.PI * 2;
const DEAD = 10;                   // seconds the grooves outlast the light
const CRIMSON = '#C0283A';
const LIFE = { signal: '#F2C76A', palette: { core: '#FFF6DC', body: '#F2C76A', deep: '#B4762A', shadow: '#2A2622' } };
const DEATH = { signal: '#C9BFB2', palette: { core: '#EDE3CC', body: '#A79C90', deep: '#4A4440', shadow: '#1A1716' } };

/** Colours of the two parts of Dwell's residue, and whether it covers the ground between its cracks. */
const RESIDUE = {
  frost: ['#E8F6FF', '#8FBCE8', 1], fire: ['#FF7A1E', '#1A0E10', 0], storm: ['#FFE94A', '#1C1830', 0], stone: ['#9A8A74', '#4A3E34', 1],
  void: ['#D14BE6', '#08040E', 1], tide: ['#4FC0A0', '#0A2E2C', 1], life: ['#F2C76A', '#3C4A1A', 1], death: ['#8A8078', '#38332F', 1],
};

export function createCircle({ fx, disc, columns, orbs, rig }, view) {
  const { rng } = fx;
  const ashen = view.side === 'ashen';
  const kind = fx.actor(view.owner)?.kind;
  const { u, mesh } = disc;
  const sin = Math.sin(view.yaw);
  const cos = Math.cos(view.yaw);
  const handles = [];
  const pebbles = [];
  const seatParts = [];
  const flash = [0, 0, 0, 0, 0];
  const due = {};
  let line = 0;                    // share of the way between the old colour of the lines and the new
  let phase = '';
  let phaseAt = fx.now;
  let goneAt = null;
  let flicker = 0;
  let coin = null;
  let coinTurn = 0;
  let hem = null;
  let last = view;

  disc.used = true;
  mesh.visible = true;
  u.uAt.value.set(view.x, view.z, view.yaw, view.y);
  u.uLine.value.set('#000000');

  const at = (right, ahead) => ({ x: view.x - cos * right + sin * ahead, z: view.z + sin * right + cos * ahead });
  const seat = (i, r = CIRCLE.seats) => at(Math.sin((i * TURN) / 5) * r, Math.cos((i * TURN) / 5) * r);
  const ground = (p) => fx.ground(p.x, p.z);

  /** Colours of a sigil. The heron's two sides have their own. */
  const look = (sigil) => (sigil?.element === 'lifedeath' ? (sigil.side === 'death' ? DEATH : LIFE) : fx.elements[sigil?.element]);
  const own = () => {
    const actor = fx.actor(view.owner);
    return look({ element: actor?.element ?? last.dominant ?? 'fire', side: actor?.coin });
  };
  const mine = (sigil) => (sigil.element === 'lifedeath' ? sigil.side ?? 'life' : sigil.element);

  function every(key, rate, dt, run) {
    due[key] = (due[key] ?? 0) + rate * dt;
    for (let n = 0; due[key] >= 1 && n < 6; n++) {
      due[key]--;
      run();
    }
    if (due[key] > 1) due[key] = 0;
  }

  /** What an element does on its seat and around it for as long as the sigil stands. */
  function dress(i, sigil) {
    const p = seat(i);
    const y = ground(p);
    const tone = look(sigil);
    const parts = [];
    const keep = (part) => { if (part) parts.push(part); };
    if (sigil.type === 'strike') {
      const needle = columns.take();
      if (needle) keep({ column: needle, o: { kind: 'beam', x: p.x, y, z: p.z, r: 0.11, top: 0.015, h: 6, hex: tone.signal, to: tone.palette.deep, hot: '#FFFFFF', add: 0.75, speed: 2 } });
    }
    if (sigil.type === 'bind') {
      for (const side of [1, 4]) {
        const q = seat((i + side) % 5);
        const ribbon = fx.ribbon.take({ hex: tone.signal, to: tone.signal, width: 0.05, style: 'streak', bright: 1.5, add: 0.6, erode: 0.1 });
        for (let n = 0; n <= 16; n++) {
          const t = n / 16;
          ribbon.set(n, p.x + (q.x - p.x) * t, y + 0.06 + Math.sin(t * Math.PI), p.z + (q.z - p.z) * t, 0.05 * (0.5 + Math.sin(t * Math.PI)));
        }
        keep({ ribbon });
      }
    }
    if (sigil.element === 'stone') {
      keep({ solid: fx.solids.hold({ shape: 'rock', hex: '#8A8076', bright: 1.1 }), size: 0.5, x: p.x, y: y - 0.12, z: p.z, dir: [0, 1, 0] });
      for (let n = 0; n < 5; n++) {
        const a = (n / 5) * TURN + 0.4;
        keep({ solid: fx.solids.hold({ shape: 'wedge', hex: n % 2 ? '#8A8076' : '#6E6258' }), size: [0.3, rng.range(0.35, 0.6), 0.3], x: p.x + Math.sin(a) * 0.52, y: y - 0.05, z: p.z + Math.cos(a) * 0.52, dir: [Math.sin(a) * 0.2, 1, Math.cos(a) * 0.2] });
      }
    } else if (sigil.element === 'frost') {
      for (let n = 0; n < 9; n++) {
        const a = (n / 9) * TURN + rng.range(-0.2, 0.2);
        const h = rng.range(0.22, 0.6);
        keep({ solid: fx.solids.hold({ shape: 'spike', hex: n % 2 ? '#F2FAFF' : '#9AD4FF', bright: 1.15 }), size: [h * 0.6, h, h * 0.6], x: p.x + Math.sin(a) * 0.5, y: y - 0.03, z: p.z + Math.cos(a) * 0.5, dir: [Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35] });
      }
    } else if (mine(sigil) === 'life' || mine(sigil) === 'death') {
      const dead = mine(sigil) === 'death';
      for (let n = 0; n < 9; n++) {
        const a = (n / 9) * TURN + rng.range(-0.3, 0.3);
        const h = rng.range(0.5, 1.15);
        keep({ solid: fx.solids.hold({ shape: 'reed', hex: dead ? '#5A5048' : n % 3 ? '#D8D08A' : '#8FA04A', bright: 1.1 }), size: [1.3, h, 1.3], x: p.x + Math.sin(a) * 0.5, y: y - 0.03, z: p.z + Math.cos(a) * 0.5, dir: [Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3] });
      }
    }
    return { parts, born: fx.now, sigil };
  }

  function undress(entry) {
    for (const part of entry.parts) {
      part.column?.end();
      part.ribbon?.end();
      part.solid?.end();
    }
  }

  function showSeats(now, lit) {
    for (const entry of seatParts) {
      const grown = ramp(now - entry.born, 0.1, 0.45) * lit;
      for (const part of entry.parts) {
        if (part.column) {
          part.o.h = 6 * grown;
          part.o.alpha = grown * (0.8 + 0.2 * Math.sin(now * 10.5));
          part.column.set(part.o);
        } else if (part.solid) {
          const { size } = part;
          part.solid.set(part.x, part.y, part.z, part.dir, typeof size === 'number' ? size * grown : [size[0] * grown, size[1] * grown, size[2] * grown], 0.4);
        } else if (part.ribbon) part.ribbon.alpha = grown * (0.75 + 0.25 * Math.sin(now * 7));
      }
    }
  }

  /** Small things that go on at a seat. */
  function breathe(i, sigil, dt) {
    const p = seat(i);
    const y = ground(p) + 0.06;
    const tone = look(sigil);
    const key = `seat${i}`;
    switch (mine(sigil)) {
      case 'fire':
        every(key, 9, dt, () => fx.particles.put({ x: p.x + rng.range(-0.3, 0.3), y, z: p.z + rng.range(-0.2, 0.2), v: [0, rng.range(0.5, 1.1), 0], cell: 'tongue', align: 'up', turn: 0, pivot: 1, size: rng.range(0.2, 0.42), end: 0.4, life: 0.45, hex: '#ffffff', to: '#FF9A6A', bright: 1.4, imp: 2 }));
        break;
      case 'void':
        every(key, 7, dt, () => fx.particles.put({ x: p.x + rng.range(-0.35, 0.35), y, z: p.z + rng.range(-0.3, 0.3), v: [0, rng.range(0.6, 1.3), 0], cell: 'wisp', size: rng.range(0.3, 0.6), end: 1.5, life: 1, hex: '#3B1E5C', to: '#D14BE6', bright: 0.9, appear: 0.3, imp: 2 }));
        every(`${key}m`, 5, dt, () => fx.particles.put({ x: p.x + rng.range(-0.4, 0.4), y, z: p.z + rng.range(-0.4, 0.4), v: [0, rng.range(0.8, 1.8), 0], cell: 'dab', size: 0.05, life: 1.1, hex: tone.signal, bright: 1.8, add: 0.5, imp: 2 }));
        break;
      case 'storm':
        every(key, 3, dt, () => {
          const q = seat(rng.int(5));
          fx.bolt.strike({ ax: p.x, ay: y, az: p.z, bx: q.x, by: y + rng.range(0, 0.4), bz: q.z, width: 0.03, forks: 1, arch: 0.25, life: 0.06, after: 0.14, hex: '#FFE94A', halo: '#6A5CFF' });
        });
        break;
      case 'frost':
        every(key, 5, dt, () => fx.particles.put({ x: p.x + rng.range(-0.8, 0.8), y: y + rng.range(0.2, 1.4), z: p.z + rng.range(-0.8, 0.8), v: [0, -0.15, 0], cell: 'flake', size: rng.range(0.05, 0.11), life: 1.6, spin: 1, hex: '#F2FAFF', bright: 1.5, appear: 0.3, imp: 2 }));
        break;
      case 'stone':
        every(key, 4, dt, () => fx.particles.put({ x: p.x + rng.range(-0.6, 0.6), y, z: p.z + rng.range(-0.6, 0.6), v: [0, rng.range(0.3, 0.9), 0], cell: 'shard', size: rng.range(0.05, 0.12), life: 1.3, spin: 3, hex: '#C2AE8C', to: '#5A4A3C', imp: 2 }));
        break;
      case 'tide':
        every(key, 6, dt, () => fx.particles.put({ x: p.x + rng.range(-0.35, 0.35), y, z: p.z + rng.range(-0.35, 0.35), v: [0, rng.range(0.8, 1.7), 0], gravity: 1.2, cell: 'dab', size: rng.range(0.06, 0.13), life: 1, hex: '#A9DCCB', to: '#2F8F74', bright: 1.3, imp: 2 }));
        every(`${key}m`, 1.3, dt, () => fx.ring.pulse({ x: p.x, z: p.z, r: [0.05, 0.42], width: [0.05, 0.02], life: 0.9, hex: '#A9DCCB', alpha: 0.7, lift: 0.07 }));
        break;
      case 'death':
        every(key, 3, dt, () => fx.particles.put({ x: p.x + rng.range(-0.9, 0.9), y: y + 2, z: p.z + rng.range(-0.9, 0.9), v: [0.3, -0.7, 0.1], cell: 'leaf', size: rng.range(0.14, 0.24), life: 2.4, spin: 2, hex: '#8A5A34', to: '#4A4440', appear: 0.15, imp: 2 }));
        break;
      default:
        every(key, 3, dt, () => fx.particles.put({ x: p.x + rng.range(-0.5, 0.5), y, z: p.z + rng.range(-0.5, 0.5), v: [0, rng.range(0.4, 0.9), 0], cell: rng.next() < 0.4 ? 'feather' : 'dab', size: rng.next() < 0.4 ? 0.22 : 0.07, life: 1.8, spin: 1, hex: '#FFF6DC', to: '#F2C76A', bright: 1.3, appear: 0.15, imp: 2 }));
    }
  }

  function sync(now) {
    const { sigils } = last;
    while (seatParts.length > sigils.length) undress(seatParts.pop());
    for (let i = seatParts.length; i < sigils.length; i++) seatParts.push(dress(i, sigils[i]));
    for (let i = 0; i < 5; i++) {
      const s = sigils[i];
      const at4 = u.uSeats.value[i];
      if (!s) {
        at4.set(-1, 0, flash[i], 0);
        continue;
      }
      at4.set(SIGIL[s.type], ramp(now - s.t0, 0.08, 0.36), flash[i], s.element === 'void' ? 1 : 0);
      u.uTones.value[i].set(look(s).signal);
    }
  }

  /** Pebbles hang in the air from the third sigil on, and turn slowly about the circle. */
  function hang(now, n) {
    const wanted = n >= 3 ? (fx.low ? 8 : 10 + n * 3) : 0;
    while (pebbles.length < wanted) {
      const solid = fx.solids.hold({ shape: 'rock', hex: rng.next() < 0.5 ? '#6E6258' : '#4A4048' });
      if (!solid) break;
      pebbles.push({ solid, a: rng.next() * TURN, r: rng.range(2.6, 5.4), h: rng.range(0.3, 1.9), size: rng.range(0.08, 0.24), born: now, spin: rng.range(0.4, 1.5) });
    }
    for (const p of pebbles) {
      const a = p.a + now * 0.07;
      const x = view.x + Math.sin(a) * p.r;
      const z = view.z + Math.cos(a) * p.r;
      const lift = ramp(now - p.born, 0, 1.4) * p.h * (1 + 0.14 * (n - 3)) + 0.08 * Math.sin(now * 1.3 + p.a * 5);
      p.solid.set(x, fx.ground(x, z) + lift, z, [Math.sin(now * p.spin), 1, Math.cos(now * p.spin * 0.8)], p.size, now * p.spin);
    }
  }

  function carve(now, dt) {
    const k = (now - view.t0) / Math.max(0.01, view.until - view.t0);
    const a = ramp(k, 0.16, 0.68) * Math.PI;
    if (k > 0.14 && k < 0.7) {
      every('dirt', 90, dt, () => {
        const way = (rng.next() < 0.5 ? -1 : 1) * a;
        const p = at(Math.sin(way) * CIRCLE.trench, Math.cos(way) * CIRCLE.trench);
        const y = ground(p) + 0.1;
        fx.particles.put({ x: p.x, y, z: p.z, v: [rng.range(-1.4, 1.4), rng.range(1.5, 3.6), rng.range(-1.4, 1.4)], gravity: 9, cell: 'dab', size: rng.range(0.06, 0.14), life: 0.6, hex: '#4A3E34', imp: 3 });
        fx.particles.put({ x: p.x, y, z: p.z, v: [rng.range(-2, 2), rng.range(1, 4), rng.range(-2, 2)], gravity: 8, cell: 'spark', align: 'velocity', stretch: 0.2, thin: 2, size: 0.07, life: 0.4, hex: own().palette.core, to: own().signal, bright: 2, add: 0.5, imp: 3 });
      });
    }
    if (k > 0.66 && !due.flat) {
      due.flat = 1;
      for (let i = 0; i < 10; i++) {
        const p = seat(i / 2, i % 2 ? 2.7 : 1.4);
        fx.render.bend.stamp(p.x, p.z, 1.1, p.x - view.x, p.z - view.z, 'flat');
      }
    }
    return k;
  }

  /** Light of the lines and of the wall in the trench for this phase. */
  function strength(now) {
    if (goneAt !== null) return 0;
    if (last.phase === 'dwelling') return 0.55;
    if (last.phase === 'leaving') return 1 - (now - last.t0) / Math.max(0.01, last.until - last.t0);
    return 1;
  }

  return {
    id: view.id,
    get done() { return goneAt !== null && fx.now - goneAt > DEAD; },
    get view() { return last; },
    seat, at,

    flash(i) {
      flash[i] = 1;
      const s = last.sigils[i];
      if (!s) return;
      const p = seat(i);
      const tone = look(s);
      fx.ring.pulse({ x: p.x, z: p.z, r: [0.3, 1.1], width: [0.2, 0.02], life: 0.4, hex: tone.palette.core, to: tone.signal, bright: 1.5, add: 0.6, lift: 0.08 });
      fx.particles.burst({ n: 16, x: p.x, y: ground(p) + 0.15, z: p.z, disc: 0.3, cell: 'spark', align: 'velocity', stretch: 0.25, thin: 2, size: [0.05, 0.1], life: [0.3, 0.7], speed: [0.5, 2], up: [1.5, 4.5], gravity: 5, hex: tone.palette.core, to: tone.signal, bright: 1.9, add: 0.5, imp: 3 });
      fx.light.flash({ x: p.x, y: ground(p) + 1, z: p.z, hex: tone.signal, intensity: 22, range: 7, life: 0.35 });
    },

    /** The last sigil is knocked out. */
    crack(i) {
      const p = seat(i);
      flicker = 0.35;
      fx.solids.chunks({ shape: 'splinter', n: 12, x: p.x, y: ground(p) + 0.2, z: p.z, speed: [1, 3], up: [3, 7], size: [0.1, 0.26], hex: own().signal, bright: 1.3, life: [0.6, 1.2], imp: 3 });
      fx.decal.look({ x: p.x, z: p.z, r: 0.8, mask: 'cracks', hex: '#0B0710', life: 6, grow: 0.08 });
      fx.screen.shake('small');
    },

    burst() {
      const n = last.sigils.length;
      for (let i = 0; i < n; i++) fx.handles.after(i * 0.09, () => this.crack(i));
      fx.ring.pulse({ x: view.x, z: view.z, r: [0.5, 4], width: [0.9, 0.1], style: 'shock', life: 0.5, hex: '#FFFFFF', to: ashen ? CRIMSON : own().signal, add: 0.3 });
      fx.decal.look({ x: view.x, z: view.z, r: 3.4, mask: 'cracks', hex: '#0B0710', life: 8, grow: 0.15 });
    },

    /** `next` is null once the rules have forgotten the ritual. */
    update(next, dt) {
      const { now } = fx;
      if (next) last = next;
      else if (goneAt === null) {
        goneAt = now;
        for (const entry of seatParts.splice(0)) undress(entry);
        for (const p of pebbles.splice(0)) p.solid.end();
        hem?.end();
        coin?.end();
        hem = coin = null;
      }
      if (last.phase !== phase) {
        phase = last.phase;
        phaseAt = now;
      }
      const planting = phase === 'planting';
      const k = planting ? carve(now, dt) : 1;
      const lit = Math.max(0, strength(now));
      const n = last.sigils.length;
      const newest = last.sigils[n - 1];
      const tone = newest ? look(newest) : own();
      const gathering = phase === 'gathering' ? ramp(now, last.t0, last.until) : phase === 'striking' ? 1 : 0;
      flicker = Math.max(0, flicker - dt);
      for (let i = 0; i < 5; i++) flash[i] = Math.max(0, flash[i] - dt * 5);

      fx.rgb(tone.signal).forEach((v, i) => { target[i] = v; });
      line = Math.min(1, dt * 9);
      const c = u.uLine.value;
      const first = c.r + c.g + c.b < 1e-4;
      c.r += (target[0] - c.r) * (first ? 1 : line);
      c.g += (target[1] - c.g) * (first ? 1 : line);
      c.b += (target[2] - c.b) * (first ? 1 : line);
      u.uHot.value.set(tone.palette.core);

      const dead = goneAt === null ? 1 : 1 - ramp(now - goneAt, DEAD * 0.5, DEAD);
      u.uCut.value.set(planting ? ramp(k, 0.16, 0.68) : 1, planting ? ramp(k, 0.5, 0.84) : 1, planting ? ramp(k, 0.7, 1) : 1, dead);
      const count = (type) => last.sigils.reduce((sum, s) => sum + (s.type === type ? 1 : 0), 0);
      const grown = (type) => last.sigils.reduce((most, s) => (s.type === type ? Math.max(most, ramp(now - s.t0, 0.2, 1.1)) : most), 0);
      const left = last.ink.max > 0 ? 1 - last.ink.used / last.ink.max : 1;
      const dwelling = last.sigils.find((s) => s.type === 'dwell');
      u.uState.value.set(n ? left : 0, count('echo') * (goneAt === null ? 1 : 0), grown('dwell'), grown('bind'));
      const actor = fx.actor(view.owner);
      u.uMood.value.set(ashen ? 1 : 0, 1 - lit, gathering, kind === 'heron' ? -1 : CORE[actor?.element ?? 'fire'] ?? -1);
      let balance = 0;
      if (kind === 'heron' && n) {
        const death = last.sigils.filter((s) => s.side === 'death').length;
        balance = n >= 2 && Math.abs(n - 2 * death) <= 1 ? 3 : death * 2 > n ? 1 : 2;
      }
      const rest = RESIDUE[dwelling ? mine(dwelling) : 'fire'];
      u.uRest.value[0].set(rest[0]);
      u.uRest.value[1].set(rest[1]);
      const shiver = flicker > 0 && rng.next() < 0.5 ? 0.25 : 1;
      u.uFloor.value.set(rest[2], grown('strike'), balance, shiver);
      if (goneAt !== null) return;
      sync(now);
      showSeats(now, lit);
      if (dt <= 0) return;
      hang(now, lit > 0.3 && !planting ? n : 0);

      // The wall of light in the trench.
      const tall = (planting ? 0.25 * ramp(k, 0.6, 1) : 0.25 + 0.3 * n) * (1 + gathering * 0.25) * lit;
      hem ??= columns.take();
      hem?.set({
        kind: 'hem', x: view.x, y: 0, z: view.z, r: CIRCLE.trench, top: CIRCLE.trench + 0.05, h: tall, draped: true, speed: 1.1 + gathering,
        hex: tone.signal, to: ashen ? CRIMSON : tone.palette.deep === '#0E0816' ? tone.signal : tone.palette.deep, hot: tone.palette.core, alpha: lit * 0.95 * shiver, add: 0.45,
      });
      const height = 0.9 + 0.2 * n;
      fx.light.glow(view.x, view.y + height, view.z, tone.signal, (10 + 5 * n + 26 * gathering) * lit * (0.92 + 0.08 * Math.sin(now * 13)), 9 + 2 * n);

      // The heron's coin stands over the core and shows the side the next sigil takes.
      if (kind === 'heron' && lit > 0.3 && k > 0.8) {
        coin ??= orbs.take();
        coinTurn += ((actor?.coin === 'death' ? Math.PI : 0) - coinTurn) * Math.min(1, dt * 12);
        coin?.set({ kind: 'coin', x: view.x + sin * 0.7, y: view.y + 0.85, z: view.z + cos * 0.7, r: 0.26, turn: coinTurn + 0.35 * Math.sin(now * 1.2) + gathering * now * 14, hex: '#F2C76A', to: '#1A1716', hot: '#FFF6DC', alpha: lit });
      } else if (coin) {
        coin.end();
        coin = null;
      }

      last.sigils.forEach((s, i) => breathe(i, s, dt));
      if (n && lit > 0.3) {
        every('mote', 5 + 6 * n + 50 * gathering, dt, () => {
          const a = rng.next() * TURN;
          const r = CIRCLE.trench * (1 + rng.range(-0.06, 0.06));
          const x = view.x + Math.sin(a) * r;
          const z = view.z + Math.cos(a) * r;
          fx.particles.put({ x, y: fx.ground(x, z) + 0.1, z, v: [0, rng.range(0.8, 2.2) * (1 + gathering * 2), 0], cell: 'spark', align: 'velocity', thin: 2, stretch: 0.15, size: rng.range(0.04, 0.09), life: rng.range(0.7, 1.4), hex: tone.palette.core, to: tone.signal, bright: 1.7, add: 0.6, end: 0.3, imp: 2 });
        });
        // Dust and leaves circle it from the second sigil on, and are drawn in at the end.
        if (n >= 2) {
          every('leaf', 3 * n + 24 * gathering, dt, () => {
            const a = rng.next() * TURN;
            const r = rng.range(3.6, 6);
            const x = view.x + Math.sin(a) * r;
            const z = view.z + Math.cos(a) * r;
            const speed = 1.6 + 0.5 * n;
            const inward = gathering * 4;
            fx.particles.put({
              x, y: fx.ground(x, z) + rng.range(0.1, 1.2), z, v: [Math.cos(a) * speed - Math.sin(a) * inward, rng.range(0.2, 0.9), -Math.sin(a) * speed - Math.cos(a) * inward],
              cell: rng.next() < 0.7 ? 'leaf' : 'dab', size: rng.range(0.1, 0.2), life: rng.range(1.2, 2.2), spin: 2.5, hex: '#8A4A2A', to: '#4A3038', appear: 0.15, imp: 2,
            });
          });
        }
        if (n >= 2) every('mist', 1.6, dt, () => {
          const a = rng.next() * TURN;
          const x = view.x + Math.sin(a) * 3.9;
          const z = view.z + Math.cos(a) * 3.9;
          fx.cards.put({ x, y: fx.ground(x, z) + 0.35, z, v: [Math.cos(a) * 0.5, 0.06, -Math.sin(a) * 0.5], cell: 'wisp', align: 'up', turn: 0, thin: 2.4, size: rng.range(0.9, 1.5), end: 1.5, life: 2.6, hex: '#8A7280', to: '#5A4A5A', appear: 0.35, imp: 1 });
        });
      }
      // Five beams meet in a knot above the caster.
      if (n >= 5 && (phase === 'inscribing' || phase === 'drawing' || phase === 'gathering')) {
        handles.knot ??= { column: [], orb: orbs.take() };
        const top = view.y + 9;
        const grownAll = ramp(now - last.sigils[4].t0, 0.3, 1.2);
        for (let i = 0; i < 5; i++) {
          const p = seat(i);
          handles.knot.column[i] ??= fx.beam.take({ ax: p.x, ay: view.y, az: p.z, bx: p.x, by: view.y, bz: p.z, width: 0.01 });
          const signal = look(last.sigils[i]).signal;
          handles.knot.column[i].set({ ax: p.x, ay: ground(p), az: p.z, bx: p.x + (view.x - p.x) * grownAll, by: ground(p) + (top - ground(p)) * grownAll, bz: p.z + (view.z - p.z) * grownAll, width: 0.05, widthEnd: 0.1, hex: signal, core: '#FFFFFF', white: 1.6, add: 0.6, alpha: 0.85 });
        }
        handles.knot.orb?.set({ kind: 'knot', x: view.x, y: top, z: view.z, r: (0.5 + gathering * 0.35) * grownAll, hex: tone.signal, to: tone.palette.deep, hot: '#FFFFFF', alpha: grownAll });
      } else dropKnot();
      // A cataclysm takes the sky over from its circle.
      rig.offer({
        k: 1, weight: 0.3, dark: Math.min(0.42, 0.07 * n + 0.03) * lit * ramp(now - phaseAt + (n ? 1 : 0), 0, 1), tint: tone.signal, tintK: 0.05 * n * lit,
        swirl: n >= 2 ? { x: view.x + sin * 60, z: view.z + cos * 60, speed: 0.5 * n * lit, eye: n >= 3 ? 0.06 * n : 0.001 } : null,
      });
    },

    end() {
      for (const entry of seatParts.splice(0)) undress(entry);
      for (const p of pebbles.splice(0)) p.solid.end();
      dropKnot();
      hem?.end();
      coin?.end();
      hem = coin = null;
      mesh.visible = false;
      disc.used = false;
    },
  };

  function dropKnot() {
    if (!handles.knot) return;
    for (const beam of handles.knot.column) beam?.end();
    handles.knot.orb?.end();
    handles.knot = null;
  }
}
const target = [0, 0, 0];
