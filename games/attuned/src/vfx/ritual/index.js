// Rituals as seen: the circle and its line from the snapshot, the cataclysm from its events
// (VISUAL.md 8). A cataclysm outlives its ritual, so releases are kept here until their mark is gone.
import { CATACLYSMS } from './cataclysms/index.js';
import { createCircle } from './circle.js';
import { createColumns } from './columns.js';
import { createDiscs } from './disc.js';
import { createGear } from './gear.js';
import { createMarks } from './marks.js';
import { createOrbs } from './orbs.js';
import { createPreview } from './preview.js';
import { createProps } from './props.js';
import { createRelease } from './release.js';
import { createSkyRig } from './skyrig.js';
import { createStrips } from './strips.js';

const CIRCLES = 4;

export async function createRitual({ fx, render, assets, world, clock }) {
  const gear = await createGear({ render, world, assets });
  const { low } = fx;
  const tools = {
    fx, clock, rig: createSkyRig(fx), props: createProps({ render }),
    marks: createMarks(gear, low), strips: createStrips(gear, low), columns: createColumns(gear, low), orbs: createOrbs(gear),
  };
  const discs = createDiscs(gear, { count: CIRCLES, low });
  const circles = new Map();
  const previews = new Map();
  const releases = [];
  const views = new Map();

  const releaseOf = (id) => releases.findLast((r) => r.id === id);

  function circleOf(view) {
    let circle = circles.get(view.id);
    if (circle) return circle;
    let disc = discs.find((d) => !d.used);
    if (!disc) {
      // The oldest dead circle gives way to the new one.
      const oldest = [...circles.values()].find((c) => !views.has(c.id));
      if (!oldest) return null;
      oldest.end();
      circles.delete(oldest.id);
      disc = discs.find((d) => !d.used);
    }
    circle = createCircle({ ...tools, disc }, view);
    circles.set(view.id, circle);
    return circle;
  }

  const on = {
    'ritual.plant': () => fx.screen.shake('small'),
    'ritual.sigil': (e) => {
      const circle = circles.get(e.id);
      if (circle) fx.handles.after(0.36, () => circle.flash(e.index));
    },
    'ritual.crack': (e) => circles.get(e.id)?.crack(e.index),
    'ritual.gather': (e) => {
      const recipe = CATACLYSMS[e.cataclysm];
      if (!recipe || !e.footprint) return;
      // Two aftermaths at most: a third one clears the first.
      while (releases.length > 2) releases.shift().end();
      releases.push(createRelease(tools, recipe, e, views.get(e.id) ?? fx.s.rituals.find((r) => r.id === e.id)));
    },
    'ritual.breath': (e) => releaseOf(e.id)?.breath(),
    'ritual.strike': (e) => releaseOf(e.id)?.strike(e),
    'ritual.broken': (e) => {
      circles.get(e.id)?.burst();
      releaseOf(e.id)?.broke();
    },
  };

  return {
    event(e) { on[e.type]?.(e); },

    update(s, alpha, dt, ui) {
      gear.uniforms.uNow.value = fx.now;
      views.clear();
      for (const view of s.rituals) {
        views.set(view.id, view);
        circleOf(view);
      }
      for (const [id, circle] of circles) {
        circle.update(views.get(id) ?? null, dt);
        if (!circle.done) continue;
        circle.end();
        circles.delete(id);
      }
      for (const view of s.rituals) {
        const stroke = ui?.stroke && view.owner === s.controlled && view.phase === 'drawing' ? ui.stroke : null;
        const shown = (stroke ? stroke.count : view.lineCount) > 0 && (view.phase === 'drawing' || view.phase === 'gathering');
        if (shown && !previews.has(view.id)) previews.set(view.id, createPreview(tools, view));
        if (shown) previews.get(view.id).update(view, stroke, dt);
      }
      for (const [id, preview] of previews) {
        const phase = views.get(id)?.phase;
        if (phase === 'drawing' || phase === 'gathering') continue;
        preview.end();
        previews.delete(id);
      }
      for (let i = releases.length - 1; i >= 0; i--) {
        releases[i].update(dt);
        if (!releases[i].done) continue;
        releases[i].end();
        releases.splice(i, 1);
      }
      tools.rig.update();
      for (const pool of [tools.marks, tools.strips, tools.columns, tools.orbs]) pool.update();
    },

    clear() {
      for (const list of [circles, previews]) {
        for (const item of list.values()) item.end();
        list.clear();
      }
      for (const release of releases.splice(0)) release.end();
      tools.rig.clear();
      for (const pool of [tools.marks, tools.strips, tools.columns, tools.orbs]) {
        pool.clear();
        pool.update();
      }
    },
  };
}
