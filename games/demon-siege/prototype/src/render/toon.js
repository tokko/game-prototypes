// Shared procedural toolkit for the world and actor views: seeded random,
// three-band toon materials with rim/lift/flash/glow patches, inverted-hull
// ink outlines, geometry merging, canvas textures and a pooled particle system.
// It holds no palette and no scene state; each view owns its own instances.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeOut = t => 1 - (1 - clamp(t)) ** 3;
export const damp = (current, target, rate, dt) => target + (current - target) * Math.exp(-rate * dt);
export const dampAngle = (current, target, rate, dt) => {
  let delta = (target - current) % TAU;
  if (delta > Math.PI) delta -= TAU;
  if (delta < -Math.PI) delta += TAU;
  return current + delta * (1 - Math.exp(-rate * dt));
};

export function rng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.pick = list => list[Math.floor(next() * list.length) % list.length];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}

export function hashSeed(...values) {
  let h = 2166136261;
  for (const value of values) {
    const n = Math.round(value * 1000) | 0;
    h ^= n;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export const col = hex => new THREE.Color(hex);

// --- materials ---------------------------------------------------------------

export function createGradientMap() {
  const data = new Uint8Array(32);
  for (let i = 0; i < 32; i++) data[i] = i < 16 ? 0 : i < 22 ? 128 : 255;
  const texture = new THREE.DataTexture(data, 32, 1, THREE.RedFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export function createRim() {
  return {
    color: { value: new THREE.Color('#9fc4ff') },
    dir: { value: new THREE.Vector3(0.6, 0.7, 0.2).normalize() },
  };
}

// MeshToonMaterial with: hard view-space rim band, per-material readability
// lift (emissive = albedo * lift), whole-body flash, tint (husk/burn), opacity
// and optional per-vertex unlit glow (attribute aGlow) scaled by glowGain.
export function toonMaterial({
  gradient, rim, rimStrength = 0, color = 0xffffff, vertexColors = true, map = null,
  glow = false, side = THREE.FrontSide, transparent = false, opacity = 1, lift = 0, rimEdge = 0.55,
} = {}) {
  const material = new THREE.MeshToonMaterial({ color, vertexColors, gradientMap: gradient, map, side, transparent, opacity });
  material.toneMapped = false;
  const u = {
    uRimColor: rim.color,
    uRimDir: rim.dir,
    uRimStrength: { value: rimStrength },
    uRimEdge: { value: rimEdge },
    uLift: { value: lift },
    uFlash: { value: new THREE.Color(1, 1, 1) },
    uFlashAmt: { value: 0 },
    uTint: { value: new THREE.Color(0, 0, 0) },
    uTintAmt: { value: 0 },
    uGlowGain: { value: 1 },
    uLitTint: { value: new THREE.Color(1, 1, 1) },
  };
  material.userData.u = u;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    if (glow) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uRimColor; uniform vec3 uRimDir; uniform float uRimStrength; uniform float uRimEdge; uniform float uLift;
uniform vec3 uFlash; uniform float uFlashAmt; uniform vec3 uTint; uniform float uTintAmt; uniform float uGlowGain; uniform vec3 uLitTint;
${glow ? 'varying float vGlow;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, uTint, uTintAmt);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.directDiffuse *= uLitTint;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * uLift;`)
      .replace('#include <opaque_fragment>', `{
  float rimBand = step(uRimEdge, 1.0 - normal.z) * step(0.15, dot(normal, normalize(uRimDir)));
  outgoingLight += uRimColor * rimBand * uRimStrength;
  ${glow ? 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * uGlowGain, vGlow);' : ''}
  outgoingLight = mix(outgoingLight, uFlash, uFlashAmt);
}
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => (glow ? 'ds-toon-glow' : 'ds-toon');
  return material;
}

export function basicMaterial(params = {}) {
  const material = new THREE.MeshBasicMaterial(params);
  material.toneMapped = false;
  return material;
}

export function inkMaterial(color) {
  return basicMaterial({ color, side: THREE.BackSide });
}

export function additiveMaterial(params = {}) {
  return basicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...params });
}

// --- geometry ----------------------------------------------------------------

export function flat(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  return g;
}

// Build a geometry from a flat triangle list of [x,y,z] arrays with face normals.
export function triangles(points, colors = null) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// parts: [{geo, color?, glow?}] -> one non-indexed geometry with position,
// normal, color and aGlow. A geometry that already has a color attribute
// keeps it unless a part color is given.
export function mergeParts(parts) {
  let total = 0;
  const prepared = parts.map(part => {
    let g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    total += g.attributes.position.count;
    return { ...part, g };
  });
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  const glow = new Float32Array(total);
  const tmp = new THREE.Color();
  let offset = 0;
  for (const part of prepared) {
    const g = part.g;
    const count = g.attributes.position.count;
    position.set(g.attributes.position.array.subarray(0, count * 3), offset * 3);
    normal.set(g.attributes.normal.array.subarray(0, count * 3), offset * 3);
    if (part.color === undefined && g.attributes.color) {
      color.set(g.attributes.color.array.subarray(0, count * 3), offset * 3);
    } else {
      tmp.set(part.color ?? 0xffffff);
      for (let i = 0; i < count; i++) {
        color[(offset + i) * 3] = tmp.r;
        color[(offset + i) * 3 + 1] = tmp.g;
        color[(offset + i) * 3 + 2] = tmp.b;
      }
    }
    glow.fill(part.glow ?? 0, offset, offset + count);
    offset += count;
    if (g !== part.geo) g.dispose();
    part.geo.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
  merged.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  merged.computeBoundingSphere();
  return merged;
}

// Inverted hull: weld by position, average area-weighted face normals and push
// every vertex out by `width` world units. Render with a BackSide ink material.
export function buildHull(geometry, width) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = g.attributes.position;
  const count = pos.count;
  const sums = new Map();
  const keys = new Array(count);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const faceNormals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    keys[i] = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
  }
  for (let i = 0; i + 2 < count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    b.sub(a);
    c.sub(a);
    b.cross(c);
    for (let k = 0; k < 3; k++) {
      faceNormals[(i + k) * 3] = b.x;
      faceNormals[(i + k) * 3 + 1] = b.y;
      faceNormals[(i + k) * 3 + 2] = b.z;
      let s = sums.get(keys[i + k]);
      if (!s) {
        s = new THREE.Vector3();
        sums.set(keys[i + k], s);
      }
      s.add(b);
    }
  }
  const out = new Float32Array(count * 3);
  const n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    n.copy(sums.get(keys[i]));
    if (n.lengthSq() < 1e-12) n.set(faceNormals[i * 3], faceNormals[i * 3 + 1], faceNormals[i * 3 + 2]);
    if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
    n.normalize();
    out[i * 3] = pos.getX(i) + n.x * width;
    out[i * 3 + 1] = pos.getY(i) + n.y * width;
    out[i * 3 + 2] = pos.getZ(i) + n.z * width;
  }
  if (g !== geometry) g.dispose();
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.BufferAttribute(out, 3));
  hull.computeBoundingSphere();
  return hull;
}

// Mesh + hull pair sharing a parent. Returns the solid mesh; hull is a child.
export function outlined(geometry, material, ink, width, hullGeometry = null) {
  const mesh = new THREE.Mesh(geometry, material);
  if (ink && width > 0) {
    const hull = new THREE.Mesh(hullGeometry ?? buildHull(geometry, width), ink);
    hull.name = 'hull';
    hull.castShadow = false;
    hull.receiveShadow = false;
    mesh.add(hull);
  }
  return mesh;
}

// Small primitive helpers used by both views.
export function between(a, b, r0, r1, sides = 8) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const length = start.distanceTo(end);
  const geometry = new THREE.CylinderGeometry(r1, r0, length, sides, 1);
  geometry.translate(0, length / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
  geometry.applyQuaternion(q);
  geometry.translate(start.x, start.y, start.z);
  return geometry;
}

export function ellipsoid(rx, ry, rz, at = [0, 0, 0], w = 14, h = 10) {
  const geometry = new THREE.SphereGeometry(1, w, h);
  geometry.scale(rx, ry, rz);
  geometry.translate(...at);
  return geometry;
}

export function box(sx, sy, sz, at = [0, 0, 0], rot = null) {
  const geometry = new THREE.BoxGeometry(sx, sy, sz);
  if (rot) geometry.rotateX(rot[0] || 0).rotateY(rot[1] || 0).rotateZ(rot[2] || 0);
  geometry.translate(...at);
  return geometry;
}

// --- canvas textures ---------------------------------------------------------

export function canvasTexture(width, height, draw, { srgb = true, repeat = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function glowTexture(size = 128, falloff = 1) {
  return canvasTexture(size, size, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25 * falloff, 'rgba(255,255,255,0.6)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.15)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });
}

export function ringTexture(size = 128, thickness = 0.12) {
  return canvasTexture(size, size, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    const mid = 1 - thickness * 1.5;
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(Math.max(0, mid - thickness), 'rgba(255,255,255,0)');
    g.addColorStop(mid, 'rgba(255,255,255,1)');
    g.addColorStop(Math.min(1, mid + thickness * 0.8), 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });
}

export function starTexture(size = 128, points = 4) {
  return canvasTexture(size, size, (ctx, w) => {
    const c = w / 2;
    const glow = ctx.createRadialGradient(c, c, 0, c, c, c * 0.5);
    glow.addColorStop(0, 'rgba(255,255,255,0.9)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const angle = (i / (points * 2)) * TAU - Math.PI / 2;
      const r = i % 2 === 0 ? c * 0.98 : c * 0.12;
      ctx.lineTo(c + Math.cos(angle) * r, c + Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
  });
}

export function runeTexture(size = 128) {
  return canvasTexture(size, size * 2, (ctx, w, h) => {
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = w * 0.08;
    ctx.lineWidth = w * 0.07;
    const cx = w / 2;
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.08);
    ctx.lineTo(w * 0.88, h * 0.5);
    ctx.lineTo(cx, h * 0.92);
    ctx.lineTo(w * 0.12, h * 0.5);
    ctx.closePath();
    ctx.stroke();
    ctx.lineWidth = w * 0.06;
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.24);
    ctx.lineTo(cx, h * 0.76);
    ctx.moveTo(cx - w * 0.18, h * 0.42);
    ctx.lineTo(cx, h * 0.5);
    ctx.lineTo(cx + w * 0.18, h * 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, h * 0.62, w * 0.05, 0, TAU);
    ctx.fill();
  });
}

// --- particles ---------------------------------------------------------------

// Pooled point sprites with per-particle colour, size and alpha. Sizes are in
// world units (orthographic camera), converted to pixels at render time.
export function createParticles({ count = 1200, texture, additive = true, renderOrder = 20 }) {
  const position = new Float32Array(count * 3);
  const colorAttr = new Float32Array(count * 3);
  const sizeAttr = new Float32Array(count);
  const alphaAttr = new Float32Array(count);
  const vel = new Float32Array(count * 3);
  const age = new Float32Array(count);
  const life = new Float32Array(count);
  const size0 = new Float32Array(count);
  const size1 = new Float32Array(count);
  const c0 = new Float32Array(count * 3);
  const c1 = new Float32Array(count * 3);
  const alpha0 = new Float32Array(count);
  const gravity = new Float32Array(count);
  const drag = new Float32Array(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colorAttr, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizeAttr, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphaAttr, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture }, uScale: { value: 100 } },
    vertexShader: `attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
uniform float uScale; varying vec3 vColor; varying float vAlpha;
void main() {
  vColor = aColor; vAlpha = aAlpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aAlpha > 0.0 ? aSize * uScale : 0.0;
}`,
    fragmentShader: `uniform sampler2D uMap; varying vec3 vColor; varying float vAlpha;
void main() {
  float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  material.toneMapped = false;
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = renderOrder;
  const buffer = new THREE.Vector2();
  points.onBeforeRender = (renderer, scene, camera) => {
    renderer.getDrawingBufferSize(buffer);
    const span = camera.isOrthographicCamera ? (camera.top - camera.bottom) / camera.zoom : 8.5;
    material.uniforms.uScale.value = buffer.y / span;
  };
  let cursor = 0;
  let alive = 0;
  const tmp = new THREE.Color();
  const tmp1 = new THREE.Color();

  function emit(p) {
    let index = -1;
    for (let k = 0; k < count; k++) {
      const i = (cursor + k) % count;
      if (age[i] >= life[i]) { index = i; break; }
    }
    if (index < 0) index = cursor;
    cursor = (index + 1) % count;
    const i = index;
    position[i * 3] = p.x; position[i * 3 + 1] = p.y; position[i * 3 + 2] = p.z;
    vel[i * 3] = p.vx || 0; vel[i * 3 + 1] = p.vy || 0; vel[i * 3 + 2] = p.vz || 0;
    age[i] = 0;
    life[i] = p.life || 0.5;
    size0[i] = p.size ?? 0.1;
    size1[i] = p.size1 ?? size0[i];
    tmp.set(p.color ?? 0xffffff);
    tmp1.set(p.color1 ?? p.color ?? 0xffffff);
    c0[i * 3] = tmp.r; c0[i * 3 + 1] = tmp.g; c0[i * 3 + 2] = tmp.b;
    c1[i * 3] = tmp1.r; c1[i * 3 + 1] = tmp1.g; c1[i * 3 + 2] = tmp1.b;
    alpha0[i] = p.alpha ?? 1;
    gravity[i] = p.gravity || 0;
    drag[i] = p.drag || 0;
    alive++;
  }

  function update(dt) {
    let live = 0;
    for (let i = 0; i < count; i++) {
      if (age[i] >= life[i]) {
        alphaAttr[i] = 0;
        continue;
      }
      live++;
      age[i] += dt;
      const k = Math.min(1, age[i] / life[i]);
      const d = Math.exp(-drag[i] * dt);
      vel[i * 3] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d - gravity[i] * dt; vel[i * 3 + 2] *= d;
      position[i * 3] += vel[i * 3] * dt;
      position[i * 3 + 1] += vel[i * 3 + 1] * dt;
      position[i * 3 + 2] += vel[i * 3 + 2] * dt;
      sizeAttr[i] = lerp(size0[i], size1[i], k);
      colorAttr[i * 3] = lerp(c0[i * 3], c1[i * 3], k);
      colorAttr[i * 3 + 1] = lerp(c0[i * 3 + 1], c1[i * 3 + 1], k);
      colorAttr[i * 3 + 2] = lerp(c0[i * 3 + 2], c1[i * 3 + 2], k);
      alphaAttr[i] = age[i] >= life[i] ? 0 : alpha0[i] * Math.min(1, k * 8) * (1 - k * k);
    }
    alive = live;
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aColor.needsUpdate = true;
    geometry.attributes.aSize.needsUpdate = true;
    geometry.attributes.aAlpha.needsUpdate = true;
  }

  return {
    points,
    emit,
    update,
    get alive() { return alive; },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

// Finite-lived effect objects (rings, flashes, ribbons). tick(k, age, dt) may
// return false to end early. Owned geometries/materials are disposed on end.
export function createEffects(parent) {
  const list = [];
  function add(object, life, tick, { ownGeometry = true, onEnd = null } = {}) {
    parent.add(object);
    list.push({ object, life, tick, age: 0, ownGeometry, onEnd });
    if (tick) tick(0, 0, 0);
    return object;
  }
  function end(entry) {
    entry.object.removeFromParent();
    entry.onEnd?.();
    entry.object.traverse(node => {
      if (entry.ownGeometry && node.geometry) node.geometry.dispose();
      if (node.material) (Array.isArray(node.material) ? node.material : [node.material]).forEach(m => m.dispose());
    });
  }
  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const entry = list[i];
      entry.age += dt;
      const k = Math.min(1, entry.age / entry.life);
      const keep = entry.tick ? entry.tick(k, entry.age, dt) : true;
      if (k >= 1 || keep === false) {
        end(entry);
        list.splice(i, 1);
      }
    }
  }
  function clear() {
    for (const entry of list) end(entry);
    list.length = 0;
  }
  return { add, update, clear, get size() { return list.length; } };
}

// Phase blend weights shared by both views so their lighting agrees:
// night = smoothstep over 3 s after night begins, dawn = ease-out over 4 s,
// day = smoothstep(0.1, 0.7, dawn phaseProgress). Frozen while dead.
export function createPhaseClock() {
  let phase = null;
  let elapsed = 0;
  const state = { night: 0, dawn: 0, day: 0, phase: 'dusk', elapsed: 0 };
  return function update(snapshot, dt) {
    if (snapshot.phase !== phase) {
      elapsed = phase === null && snapshot.phase !== 'dusk' ? 99 : 0;
      phase = snapshot.phase;
    }
    if (snapshot.outcome !== 'dead') elapsed += dt;
    state.phase = phase;
    state.elapsed = elapsed;
    state.night = phase === 'dusk' ? 0 : phase === 'night' ? smoothstep(0, 3, elapsed) : 1;
    state.dawn = phase === 'dawn' ? easeOut(elapsed / 4) : 0;
    state.day = phase === 'dawn' ? smoothstep(0.1, 0.7, snapshot.phaseProgress) : 0;
    return state;
  };
}

// Dispose everything reachable from a root plus any listed textures.
export function disposeTree(root, textures = []) {
  const geometries = new Set();
  const materials = new Set();
  root.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.material) (Array.isArray(node.material) ? node.material : [node.material]).forEach(m => materials.add(m));
  });
  geometries.forEach(g => g.dispose());
  materials.forEach(m => {
    for (const key of ['map', 'gradientMap', 'alphaMap']) if (m[key] && !textures.includes(m[key])) m[key].dispose();
    if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture && !textures.includes(u.value)) u.value.dispose();
    m.dispose();
  });
  textures.forEach(t => t.dispose());
  root.removeFromParent();
}
