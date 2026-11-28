// Layout-derived helpers shared by the world builders: walkability, the
// camera occlusion sweep test and the smoothed road curve.
import { TAU } from '../toon.js';

const S = Math.SQRT1_2;

export function createSite(layout) {
  const { bounds, cliffs } = layout;

  function inCliff(x, z, margin = 0) {
    return cliffs.some(c => x > c.minX + margin && x < c.maxX - margin && z > c.minZ + margin && z < c.maxZ - margin);
  }

  // True when the ground point lies on (or within `margin` of) walkable ground.
  function nearWalkable(x, z, margin = 0.3) {
    if (x < bounds.minX - margin || x > bounds.maxX + margin || z < bounds.minZ - margin || z > bounds.maxZ + margin) return false;
    return !inCliff(x, z, margin);
  }

  // A world point (x,y,z) covers ground point G = (x - y/sqrt2, z - y/sqrt2).
  function covers(x, y, z, margin = 0.3) {
    return nearWalkable(x - S * y, z - S * y, margin);
  }

  // Cone-ish silhouette sample: base radius r at baseY to tip at height h.
  function sweepClear(x, z, baseY, h, r, margin = 0.3) {
    if (covers(x, baseY + h, z, margin)) return false;
    for (let level = 0; level <= 3; level++) {
      const y = baseY + h * (0.2 + level * 0.25);
      const radius = r * (1 - level * 0.25);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        if (covers(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius, margin)) return false;
      }
    }
    return true;
  }

  // Box sweep: footprint corners at height h.
  function boxClear(minX, maxX, minZ, maxZ, h, margin = 0.3) {
    for (const x of [minX, maxX]) for (const z of [minZ, maxZ]) if (covers(x, h, z, margin)) return false;
    return covers((minX + maxX) / 2, h, (minZ + maxZ) / 2, margin) === false;
  }

  // Road: Catmull-Rom through path, extended toward the camp and into the portal.
  const control = [{ x: -4.6, z: 5.6 }, { x: -3.6, z: 4.3 }, ...layout.path,
    { x: layout.portal.x, z: layout.portal.z - 0.55 }];
  const road = [];
  for (let i = 0; i < control.length - 1; i++) {
    const p0 = control[Math.max(0, i - 1)];
    const p1 = control[i];
    const p2 = control[i + 1];
    const p3 = control[Math.min(control.length - 1, i + 2)];
    const steps = Math.max(4, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / 0.08));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      road.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) });
    }
  }
  road.push(control[control.length - 1]);
  // Per-sample width wandering between 1.5 and 2.1.
  let acc = 0;
  for (let i = 0; i < road.length; i++) {
    if (i > 0) acc += Math.hypot(road[i].x - road[i - 1].x, road[i].z - road[i - 1].z);
    road[i].s = acc;
    road[i].w = 1.8 + 0.22 * Math.sin(acc * 1.3 + 0.7) + 0.08 * Math.sin(acc * 3.1);
  }

  function roadDistance(x, z) {
    let best = Infinity;
    let width = 1.8;
    for (let i = 0; i < road.length; i += 2) {
      const d = (road[i].x - x) ** 2 + (road[i].z - z) ** 2;
      if (d < best) { best = d; width = road[i].w; }
    }
    return { d: Math.sqrt(best), w: width };
  }

  function cliffEdgeDistance(x, z) {
    let best = Infinity;
    for (const c of cliffs) {
      const dx = Math.max(c.minX - x, 0, x - c.maxX);
      const dz = Math.max(c.minZ - z, 0, z - c.maxZ);
      best = Math.min(best, Math.hypot(dx, dz));
    }
    return best;
  }

  // Layout scenery obstacles (pines/rocks with a collision radius). Legacy
  // entries without radius/height are treated as low dressing, not obstacles.
  const obstacles = (layout.scenery || []).filter(e => Number.isFinite(e.radius) || Number.isFinite(e.height))
    .map(e => ({ ...e, radius: Number.isFinite(e.radius) ? e.radius : (e.kind === 'rock' ? 0.45 : 0.35) }));
  function onObstacle(x, z, pad = 0) {
    return obstacles.some(o => Math.hypot(x - o.x, z - o.z) < o.radius + pad);
  }

  return { obstacles, onObstacle, bounds, cliffs, inCliff, nearWalkable, covers, sweepClear, boxClear, road, roadDistance, cliffEdgeDistance };
}
