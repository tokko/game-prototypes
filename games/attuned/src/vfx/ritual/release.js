// From the moment the line is fixed to the last of the aftermath. Every cataclysm runs on this one
// clock: gathering, the held breath, the strike, the aftermath. What it looks like stands in its own
// file of cataclysms/, as { mood, blow, gather, breath, strike, after, mark }.
import { createStage } from './stage.js';
import { ease, ramp } from './skyrig.js';

const ORDER = { white: 'white', invert: 'invert', woodcut: 'woodcut', dark: 'dark' };

export function createRelease(tools, recipe, event, view) {
  const { fx, rig, clock } = tools;
  const owner = fx.actor(event.actor);
  const sigils = view?.sigils ?? [];
  const has = (type) => sigils.reduce((n, s) => n + (s.type === type ? 1 : 0), 0);
  const row = fx.data.cataclysms[event.cataclysm];
  const n = Math.max(1, sigils.length);
  const c = createStage(tools, {
    id: event.id, actor: event.actor, kind: owner?.kind, ashen: (view?.side ?? owner?.side) === 'ashen', n, size: (1 - 0.12 * (5 - n)) * (owner?.side === 'ashen' ? 0.6 : 1),
    bites: has('strike'), binds: has('bind'), dwells: has('dwell'), echoes: has('echo'),
    dominant: event.dominant ?? row.pair[0], undertone: event.undertone, footprint: event.footprint,
    from: { x: owner?.x ?? view.x, z: owner?.z ?? view.z, y: owner?.y ?? view.y, yaw: owner?.yaw ?? view.yaw },
  });
  const began = fx.now;
  let strikeAt = event.strikeAt;
  let struck = 0;
  let firstAt = null;
  let broken = null;
  const mood = { k: 0, ahead: c.ahead };
  const { ground, sky } = row;
  c.breathing = false;
  c.mood = mood;

  function blow(p) {
    const b = recipe.blow ?? {};
    if (p.first) {
      firstAt = fx.now;
      const [kind, frames] = b.flash ?? ['white', 2];
      if (frames) fx.screen.flash(ORDER[kind], frames + (b.fixed ? 0 : Math.min(2, c.bites)));
      if (!c.ashen && owner && fx.s.controlled === owner.id) clock?.slow(fx.data.tuning.camera.feel.slowFactor, fx.data.tuning.camera.feel.slowDur);
    }
    if (b.shake !== null) fx.screen.shake(p.first ? b.shake ?? 'large' : 'medium');
    if (b.grass && p.first) c.grass(b.grass);
    if (b.ring) c.shock((b.reach ?? 34) * c.size * p.k, b.ring[0], b.ring[1], { dust: b.dust, x: p.x, z: p.z, life: b.ringLife });
    if (b.light) fx.light.flash({ x: p.x, y: p.y + 5, z: p.z, hex: b.light, intensity: 120, range: c.r * 5, life: 1.2 });
    if (b.debris) c.throwUp(b.debris.n * (1 + 0.25 * c.bites) * p.k, b.debris);
  }

  return {
    id: event.id,
    c,
    get done() {
      if (broken !== null) return fx.now - broken > 0.6;
      return firstAt === null ? fx.now > strikeAt + 4 : fx.now > firstAt + Math.max(ground, sky);
    },

    breath() {
      c.breathing = true;
      recipe.breath?.(c);
    },

    strike(e) {
      // A Chain strikes its corners one by one; an Echo repeats everything, smaller.
      const own = e.shape !== c.shape && c.form === 'chain';
      const steps = c.footprint.steps.length;
      const again = Math.floor(e.index / steps);
      const p = {
        x: e.x, y: e.y, z: e.z, index: e.index, first: struck === 0, again, k: again ? 0.6 : 1, shape: e.shape,
        r: own ? 3.5 : c.r, event: e,
      };
      struck++;
      c.breathing = false;
      blow(p);
      if (own) {
        c.x = p.x;
        c.z = p.z;
        c.y = p.y;
      }
      recipe.strike?.(c, p);
      if (p.first) recipe.mark?.(c, ground);
    },

    broke() { if (firstAt === null) broken = fx.now; },

    update(dt) {
      const { now } = fx;
      const m = { ...recipe.mood, ...(firstAt !== null && recipe.mood?.after) };
      let share;
      if (firstAt === null) share = ramp(now, began, began + (strikeAt - began) * 0.72);
      else share = 1 - ease((now - firstAt - (m.hold ?? 1)) / Math.max(0.5, sky));
      if (broken !== null) share *= Math.max(0, 1 - (now - broken) / 0.6);
      Object.assign(mood, { swirl: null, window: null, bodies: null, fog: null, light: null, dark: 0, tintK: 0, power: 1, dir: null, lightK: 0.8 }, m, { k: share });
      const k = firstAt === null ? Math.min(1, (now - began) / Math.max(0.01, strikeAt - began)) : 1;
      if (firstAt === null) {
        if (!c.breathing && broken === null) recipe.gather?.(c, k, dt);
      } else recipe.after?.(c, now - firstAt, dt, ground);
      recipe.sky?.(c, mood, k, firstAt === null ? -1 : now - firstAt);
      if (share > 0.002) rig.offer(mood);
      c.step();
    },

    end() {
      recipe.end?.(c);
      c.end();
    },
  };
}
