// Recipes by key (ARCHITECTURE.md 10). A key that nobody registered draws a plain ring in the
// element's colour, or the outline of the surface, and says so once.
export function createRegistry({ log, elements, surfaces }) {
  const recipes = new Map();

  const plain = {
    impact(fx, e) {
      if (e.x === undefined) return;
      const colour = elements[e.element]?.signal ?? '#E8DCC0';
      fx.ring.pulse({ x: e.x, z: e.z, r: [0.4, 1], width: 0.12, life: 0.5, hex: colour });
    },
    travel(fx, e, view) {
      const colour = elements[view?.element]?.signal ?? '#E8DCC0';
      const spec = { x: 0, z: 0, r: 0.5, width: 0.1, hex: colour };
      const ring = fx.ring.hold(spec);
      return {
        update(next, dt, at) {
          spec.x = at?.x ?? next.x ?? next.shape?.x ?? 0;
          spec.z = at?.z ?? next.z ?? next.shape?.z ?? 0;
          ring.set(spec);
        },
        end: () => ring.end(),
      };
    },
  };

  // A surface may hurt, so its whole shape shows even without a recipe of its own.
  const plainZone = {
    travel(fx, e, zone) {
      const { edge, damagePerS } = surfaces.kinds[zone.kind];
      const o = { shape: zone.shape, t0: zone.t0, until: zone.until, fade: 0.5, style: 'ground', hex: edge, to: edge, edge: 0.12, fill: damagePerS > 0 ? 0.35 : 0.12, alpha: 0.8 };
      const decal = fx.decal.hold('zone', o);
      return {
        update(now) {
          if (o.shape === now.shape && o.until === now.until) return;
          o.shape = now.shape;
          o.until = now.until;
          decal.set(o);
        },
        end: () => decal.end(),
      };
    },
  };

  return {
    register(key, recipe) {
      if (recipes.has(key)) throw new Error(`vfx recipe ${key} is registered twice`);
      recipes.set(key, recipe);
    },
    has: (key) => recipes.has(key),
    get(key) {
      const recipe = recipes.get(key);
      if (recipe) return recipe;
      log(`no recipe for ${key}: a plain mark stands in`);
      return key.startsWith('zone:') ? plainZone : plain;
    },
  };
}
