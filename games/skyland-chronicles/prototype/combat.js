import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const forward = yaw => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
const yawTo = (x, z) => Math.atan2(-x, -z);
const turn = (a, b, amount) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, amount);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const center = a => ({
  x: a.x, y: a.y + (a.role === 'dragon' ? 6.5 : 1.05), z: a.z
});
const durations = { sword: .64, shoot: .32, cast: .72 };

export function createCombat(scene) {
  let actors = new WeakMap(), shots = [], effects = [];
  let action = '', elapsed = 0, fired = false, hurt = 0, guard = false;
  let entryGuard = 0, entryOpponent = null, entryClash = false;
  let wardClock = 0;
  const root = new THREE.Group();
  root.name = 'Combat effects';
  scene.add(root);

  const orbGeo = new THREE.IcosahedronGeometry(1, 1);
  const sparkGeo = new THREE.OctahedronGeometry(1);
  const ringGeo = new THREE.TorusGeometry(1, .018, 5, 48);
  const trailGeo = new THREE.ConeGeometry(1, 1, 6);
  const up = new THREE.Vector3(0, 0, -1), direction = new THREE.Vector3();
  const handPos = new THREE.Vector3();
  const axisY = new THREE.Vector3(0, 1, 0), beamDir = new THREE.Vector3();

  function material(color, opacity = 1) {
    return new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
  }
  function mesh(group, geometry, mat) {
    const m = new THREE.Mesh(geometry, mat);
    group.add(m);
    return m;
  }
  function removeVisual(item) {
    if (!item.visual) return;
    root.remove(item.visual);
    const mats = new Set();
    item.visual.traverse(m => { if (m.material) mats.add(m.material); });
    for (const mat of mats) mat.dispose();
    item.visual = null;
  }
  const shield = new THREE.Group();
  root.add(shield);
  const wardPoint = (r, a) => new THREE.Vector3(
    Math.cos(a) * r * 1.36 * (1 + .10 * Math.sin(a) * r),
    Math.sin(a) * r * 1.30, -.62 * (1 - r * r)
  );
  const wardGeo = new THREE.BufferGeometry(), positions = [], indices = [];
  for (let r = 0; r <= 16; r++) for (let j = 0; j <= 64; j++) {
    const radius = r / 16, a = j / 64 * Math.PI * 2, v = wardPoint(radius, a);
    positions.push(v.x, v.y, v.z);
    if (r && j) {
      const k = r * 65 + j;
      indices.push(k - 66, k - 65, k, k - 66, k, k - 1);
    }
  }
  wardGeo.setIndex(indices);
  wardGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const shellMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      clock: { value: 0 },
      cobalt: { value: new THREE.Color(0x1742c8) },
      azure: { value: new THREE.Color(0x398bff) },
      ice: { value: new THREE.Color(0x84e8ff) },
      violet: { value: new THREE.Color(0x9b66f4) }
    },
    vertexShader: `
      varying vec3 localPos;
      varying vec3 viewNormal;
      varying vec3 viewDir;
      void main() {
        localPos = position;
        vec3 n = normalize(vec3(1.24 * position.x / 1.8496, 1.24 * position.y / 1.69, -1.0));
        viewNormal = normalize(normalMatrix * n);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        viewDir = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float clock;
      uniform vec3 cobalt, azure, ice, violet;
      varying vec3 localPos;
      varying vec3 viewNormal;
      varying vec3 viewDir;
      void main() {
        vec2 uv = localPos.xy / vec2(1.36, 1.30);
        float radius = length(uv);
        float facing = abs(dot(normalize(viewNormal), normalize(viewDir)));
        float fresnel = pow(1.0 - clamp(facing, 0.0, 1.0), 2.0);
        float edge = smoothstep(.83, 1.0, radius);
        float height = smoothstep(-1.08, -.12, localPos.y);
        float tintShift = .5 + .5 * sin(uv.x * 2.0 + uv.y * 2.5 + clock * .12);
        vec3 tint = mix(cobalt, azure, .30 + .18 * tintShift);
        tint = mix(tint, ice, clamp(fresnel * 1.2 + edge * .55, 0.0, 1.0));
        float farSide = 1.0 - .68 * smoothstep(.20, 1.05, uv.x);
        float alpha = (.25 + fresnel * .12 + edge * .055) * height * farSide;
        gl_FragColor = vec4(tint, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  mesh(shield, wardGeo, shellMat);
  const rimPoints = [];
  for (let i = 0; i <= 48; i++) rimPoints.push(wardPoint(1, Math.PI * (-.26 + 1.52 * i / 48)));
  const rimCurve = new THREE.CatmullRomCurve3(rimPoints);
  for (const [radius, opacity] of [[.005, .80], [.014, .18], [.032, .05]]) {
    const geo = new THREE.TubeGeometry(rimCurve, 64, radius, 6, false);
    const uv = geo.attributes.uv, rgba = [];
    const color = new THREE.Color(radius < .02 ? 0xb5f5ff : 0x4abaff);
    for (let i = 0; i < uv.count; i++) {
      const t = uv.getX(i), a = Math.PI * (-.26 + 1.52 * t);
      const lower = clamp((Math.sin(a) * 1.30 + 1.30) / 1.02);
      const near = .10 + .90 * (1 - Math.cos(a)) / 2;
      const fade = Math.min(1, t * 7, (1 - t) * 7) * lower * near;
      rgba.push(color.r, color.g, color.b, Math.max(0, fade));
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    mesh(shield, geo, mat);
  }
  function star(group, color, size, coreColor = 0xfff5dc) {
    const g = new THREE.Group(); group.add(g);
    const bright = material(color), white = material(coreColor);
    mesh(g, sparkGeo, white).scale.set(size * .14, size * .14, size * .14);
    for (const a of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const ray = mesh(g, sparkGeo, bright);
      const length = Math.abs(Math.sin(a * 2)) > .5 ? size * .58 : size;
      ray.scale.set(size * .065, length, size * .06);
      ray.rotation.z = a;
    }
    return g;
  }
  function flare(group, color, size) {
    const g = new THREE.Group(); group.add(g);
    const gold = material(color), white = material(0xfff8e5);
    mesh(g, sparkGeo, white).scale.setScalar(size * .20);
    const lengths = [1, .53, .83, .43, .95, .60, .75, .40];
    for (let i = 0; i < lengths.length; i++) {
      const a = i * Math.PI / 4 + .20;
      const ray = mesh(g, sparkGeo, gold);
      ray.scale.set(size * .045, size * lengths[i], size * .045);
      ray.rotation.z = a;
    }
    return g;
  }
  shield.visible = false;

  function effect(kind, pos, color, extra = {}) {
    effects.push({ kind, x: pos.x, y: pos.y, z: pos.z, color, age: 0,
      life: kind === 'clash' ? .25 :
        kind === 'flash' || kind === 'muzzle' ? .16 : .55, ...extra });
  }
  function state(e) {
    let s = actors.get(e);
    if (!s) {
      s = { x: e.x, z: e.z, clock: 0, wind: 0, cooldown: .5, hit: 0,
        death: e.hp <= 0 ? 1 : 0, engaged: false,
        seed: e.x * .31 + e.z * .17, yaw: e.yaw || 0 };
      actors.set(e, s);
    }
    return s;
  }
  function damage(e, amount) {
    if (e.hp <= 0) return;
    e.hp = Math.max(0, e.hp - amount);
    const s = state(e);
    s.hit = .26;
    if (!e.hp) {
      s.wind = 0;
      s.death = 0;
    }
    effect('impact', center(e), e.role === 'dragon' ? 0xffa34f : 0xcd77ff);
  }
  function canSee(space, a, b) {
    return !space.clear || space.clear(a, b);
  }
  function targetFor(p, enemies, space, angle, range, bossRange = 38) {
    const f = forward(p.yaw), pitch = p.pitch || 0;
    const cp = Math.cos(pitch), dy = Math.sin(pitch);
    let best = null, score = Infinity;
    const origin = center(p);
    for (const e of enemies) {
      if (e.hp <= 0 || !['bandit', 'dragonkin', 'dragon'].includes(e.role)) continue;
      const c = center(e), dx = c.x - origin.x, vy = c.y - origin.y, dz = c.z - origin.z;
      const d = Math.hypot(dx, vy, dz);
      if (d > (e.role === 'dragon' ? bossRange : range) || d < .001) continue;
      const dot = (dx * f.x * cp + vy * dy + dz * f.z * cp) / d;
      const tolerance = angle + (e.role === 'dragon' ? .75 * Math.asin(Math.min(.4, 5.5 / d)) : 0);
      if (dot < Math.cos(tolerance) || !canSee(space, origin, c)) continue;
      const value = (1 - dot) * 18 + d * .035;
      if (value < score) { best = e; score = value; }
    }
    return best;
  }
  function launch(from, to, yaw, pitch, speed, amount, kind, owner, source = null) {
    let dx, dy, dz;
    if (to) {
      dx = to.x - from.x; dy = to.y - from.y; dz = to.z - from.z;
    } else {
      const f = forward(yaw);
      dx = f.x * Math.cos(pitch); dy = Math.sin(pitch); dz = f.z * Math.cos(pitch);
    }
    const n = Math.hypot(dx, dy, dz) || 1;
    shots.push({ x: from.x, y: from.y, z: from.z, start: kind === 'breath' || kind === 'shoot' ? { ...from } : null,
      vx: dx / n * speed, vy: dy / n * speed, vz: dz / n * speed,
      amount, kind, owner, source, age: 0, life: kind === 'breath' ? 4 : 2.2 });
  }
  function dragonMouth(e) {
    const f = forward(e.yaw || 0);
    return { x: e.x + f.x * 14.5, y: e.y + 11.86, z: e.z + f.z * 14.5 };
  }
  function mouthPosition(e, out) {
    const mouth = e.body?.root?.getObjectByName('dragon-mouth');
    if (!mouth) return false;
    mouth.getWorldPosition(out);
    return true;
  }
  function inGuard(p, source) {
    if (!guard || !source) return false;
    const dx = source.x - p.x, dz = source.z - p.z, d = Math.hypot(dx, dz) || 1;
    const f = forward(p.yaw);
    return (dx * f.x + dz * f.z) / d > .05;
  }
  function enemyStrike(e, p, space) {
    if (p.hp <= 0 || !canSee(space, center(e), center(p))) return;
    const d = distance(e, p), reach = e.role === 'dragon' ? 11 : 2.15;
    if (d > reach || Math.abs(e.y - p.y) > 2.2) return;
    if (inGuard(p, e)) {
      effect('impact', center(p), 0x75ddff);
      damage(e, e.role === 'dragon' ? 3 : 7);
    } else {
      p.hp = Math.max(0, p.hp - (e.role === 'dragon' ? 19 : 10));
      hurt = .34;
      effect('impact', center(p), 0xff7064);
    }
  }
  function updateEnemy(e, p, space, dt) {
    const s = state(e);
    e.speed = 0;
    if (e.hp <= 0) {
      s.death = Math.min(1, s.death + dt * 1.5);
      e.action = 'fall'; e.phase = s.death;
      return;
    }
    s.clock += dt;
    s.cooldown = Math.max(0, s.cooldown - dt);
    s.hit = Math.max(0, s.hit - dt);
    const boss = e.role === 'dragon', d = distance(e, p);
    const homeDistance = Math.hypot(e.x - s.x, e.z - s.z);
    const sameFloor = Math.abs(e.y - p.y) < (boss ? 8 : 3);
    if (p.hp <= 0 || !sameFloor || homeDistance > 25) s.engaged = false;
    else if (d < (boss ? 40 : 13) && canSee(space, center(e), center(p))) s.engaged = true;
    if (d > (boss ? 50 : 23)) s.engaged = false;
    if (s.hit > 0) {
      e.action = 'hurt'; e.phase = 1 - s.hit / .26;
      return;
    }
    if (s.wind > 0) {
      const duration = boss ? 1.25 : .85;
      const old = s.wind;
      s.wind = Math.max(0, s.wind - dt);
      e.action = 'fight'; e.phase = 1 - s.wind / duration;
      if (old > duration * .29 && s.wind <= duration * .29) {
        if (s.ranged) {
          const c = boss ? dragonMouth(e) : center(e);
          launch(c, center(p), e.yaw, 0, boss ? 13 : 11, boss ? 18 : 8,
            boss ? 'breath' : 'enemy', 'enemy', e);
          effect('flash', c, boss ? 0xffa34f : 0xff5d80, boss ? { mouth: e } : {});
        } else enemyStrike(e, p, space);
      }
      if (!s.wind) s.cooldown = boss ? 2 : 1.2;
      return;
    }
    if (s.engaged) {
      if (boss) {
        const desired = yawTo(p.x - e.x, p.z - e.z);
        const delta = Math.atan2(Math.sin(desired - s.yaw), Math.cos(desired - s.yaw));
        e.yaw = turn(e.yaw || 0, s.yaw + clamp(delta, -.24, .24), dt * .7);
      } else e.yaw = turn(e.yaw || 0, yawTo(p.x - e.x, p.z - e.z), dt * 5);
      const ranged = boss || (e.role === 'dragonkin' && d > 3.2);
      const reach = boss ? 38 : ranged ? 12 : 1.85;
      if (d < reach && s.cooldown <= 0 && canSee(space, center(e), center(p))) {
        s.ranged = ranged;
        s.wind = boss ? 1.25 : .85;
        e.action = 'fight'; e.phase = 0;
        if (boss || ranged) effect('charge', boss ? dragonMouth(e) : center(e),
          boss ? 0xffa34f : 0xff5d80, boss ? { mouth: e } : {});
        return;
      }
      if (!boss && d > (ranged ? 7 : 1.55)) {
        const f = forward(e.yaw), speed = e.role === 'dragonkin' ? 2.1 : 1.8;
        const ox = e.x, oz = e.z;
        space.move(e, f.x * speed * dt, f.z * speed * dt);
        e.speed = Math.hypot(e.x - ox, e.z - oz) / dt;
      }
    } else if (!boss) {
      const a = s.seed + s.clock * .24;
      const tx = s.x + Math.sin(a) * 2.1, tz = s.z + Math.cos(a) * 2.1;
      const dx = tx - e.x, dz = tz - e.z, dHome = Math.hypot(dx, dz);
      if (dHome > .18) {
        e.yaw = turn(e.yaw || 0, yawTo(dx, dz), dt * 3);
        const step = Math.min(dHome, .7 * dt), ox = e.x, oz = e.z;
        space.move(e, dx / dHome * step, dz / dHome * step);
        e.speed = Math.hypot(e.x - ox, e.z - oz) / dt;
      }
    }
    e.action = e.speed > .05 ? 'walk' : 'idle';
    e.phase = 0;
  }
  function segmentHit(a, b, c, radius) {
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
    const t = clamp(((c.x - a.x) * x + (c.y - a.y) * y + (c.z - a.z) * z) /
      (x * x + y * y + z * z || 1));
    return Math.hypot(a.x + x * t - c.x, a.y + y * t - c.y, a.z + z * t - c.z) <= radius ? t : null;
  }
  function updateShots(p, enemies, space, dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], a = { x: s.x, y: s.y, z: s.z };
      const b = { x: s.x + s.vx * dt, y: s.y + s.vy * dt, z: s.z + s.vz * dt };
      s.age += dt;
      let victim = null, hitTime = Infinity;
      const candidates = s.owner === 'player' ? enemies : [p];
      for (const e of candidates) {
        if (e.hp <= 0 || (e !== p && !['bandit', 'dragonkin', 'dragon'].includes(e.role))) continue;
        const t = segmentHit(a, b, center(e), e.role === 'dragon' ? 5.5 : .55);
        if (t !== null && t < hitTime) { victim = e; hitTime = t; }
      }
      const clear = canSee(space, a, b);
      if (victim && clear) {
        const pos = { x: a.x + (b.x - a.x) * hitTime, y: a.y + (b.y - a.y) * hitTime,
          z: a.z + (b.z - a.z) * hitTime };
        if (victim === p && inGuard(p, s.source)) {
          effect('impact', pos, 0x75ddff);
          const source = s.source;
          if (source && source.hp > 0 && enemies.includes(source)) {
            const c = center(source), dx = c.x - pos.x, dy = c.y - pos.y, dz = c.z - pos.z;
            const n = Math.hypot(dx, dy, dz) || 1, speed = Math.hypot(s.vx, s.vy, s.vz);
            s.x = pos.x; s.y = pos.y; s.z = pos.z;
            s.vx = dx / n * speed; s.vy = dy / n * speed; s.vz = dz / n * speed;
            s.owner = 'player'; s.kind = 'cast'; s.source = null; s.age = 0;
            removeVisual(s);
            continue;
          }
        } else if (victim === p) {
          p.hp = Math.max(0, p.hp - s.amount); hurt = .34;
          effect('impact', pos, 0xff7064);
        } else damage(victim, s.amount);
      } else if (clear && s.age < s.life) {
        s.x = b.x; s.y = b.y; s.z = b.z;
        continue;
      } else if (!clear) effect('impact', a, s.owner === 'player' ? 0xcd77ff : 0xffa34f);
      removeVisual(s);
      shots.splice(i, 1);
    }
  }
  function tick(p, enemies, input, space, dt, time) {
    hurt = Math.max(0, hurt - dt);
    guard = false;
    if (p.hp > 0) {
      if (action) {
        elapsed += dt;
        if (!fired && elapsed >= durations[action] * (action === 'sword' ? .43 : action === 'cast' ? .4 : .14)) {
          fired = true;
          if (action === 'sword') {
            const f = forward(p.yaw);
            for (const e of enemies) {
              if (e.hp <= 0 || !['bandit', 'dragonkin', 'dragon'].includes(e.role)) continue;
              const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || .001;
              if (d <= (e.role === 'dragon' ? 7.5 : 2.1) &&
                  (dx * f.x + dz * f.z) / d > .25 && Math.abs(e.y - p.y) < 1.8 &&
                  canSee(space, center(p), center(e))) {
                damage(e, 18);
                if (entryClash && e === entryOpponent) state(e).hit = 0;
                if (!entryClash) {
                  effect('clash', { x: p.x + f.x * 1.35, y: p.y + 1.45,
                    z: p.z + f.z * 1.35 }, 0xffca72, { blade: true });
                }
              }
            }
            entryClash = false; entryOpponent = null;
          } else {
            const target = targetFor(p, enemies, space, action === 'cast' ? .36 : input.aim ? .32 : .19, 28);
            const f = forward(p.yaw), from = { x: p.x + f.x * .45, y: p.y + 1.35, z: p.z + f.z * .45 };
            launch(from, target ? center(target) : null, p.yaw, p.pitch || 0,
              action === 'cast' ? 20 : 37, action === 'cast' ? 26 : 12, action, 'player');
            effect('muzzle', from, action === 'cast' ? 0xaf71ff : 0xe59aff,
              { hand: true, sidearm: action === 'shoot', yaw: p.yaw });
          }
        }
        if (elapsed >= durations[action]) { action = ''; elapsed = 0; fired = false; }
      }
      entryGuard = Math.max(0, entryGuard - dt);
      if (input.sword || input.cast || input.shoot) entryGuard = 0;
      if (!action && hurt <= 0) {
        if ((input.guard || entryGuard > 0) && (p.mana || 0) > 0) guard = true;
        else if (input.sword) action = 'sword';
        else if (input.cast && p.mana >= 22) { action = 'cast'; p.mana -= 22; }
        else if (input.shoot) action = 'shoot';
        if (action) { elapsed = 0; fired = false; }
      }
      p.mana = clamp(p.mana + (guard ? -5 : 8) * dt, 0, 100);
    } else {
      action = ''; elapsed = 0; fired = false;
    }
    for (const e of enemies) updateEnemy(e, p, space, dt);
    updateShots(p, enemies, space, dt);
    wardClock = guard ? wardClock + dt : 0;
    if (hurt > 0 && p.hp > 0) { p.action = 'hurt'; p.phase = 1 - hurt / .34; }
    else if (action) { p.action = action; p.phase = clamp(elapsed / durations[action]); }
    else if (guard) { p.action = 'guard'; p.phase = 0; }
    else if (input.aim && p.hp > 0) { p.action = 'aim'; p.phase = 0; }
    else { p.action = 'idle'; p.phase = 0; }
    for (let i = effects.length - 1; i >= 0; i--) {
      effects[i].age += dt;
      if (effects[i].age >= effects[i].life) { removeVisual(effects[i]); effects.splice(i, 1); }
    }
    return p.hp > 0 ? targetFor(p, enemies, space, .40, 30, 40) : null;
  }

  // A small radial texture supplies the soft halo around otherwise faceted effects.
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const r = Math.hypot((x + .5) / 32 - 1, (y + .5) / 32 - 1);
    const i = (y * 64 + x) * 4;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
    pixels[i + 3] = Math.round(255 * Math.pow(Math.max(0, 1 - r), 2));
  }
  const haloTexture = new THREE.DataTexture(pixels, 64, 64, THREE.RGBAFormat);
  haloTexture.needsUpdate = true;
  function halo(group, color, size) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTexture, color, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    sprite.scale.set(size, size, 1);
    group.add(sprite);
    return sprite;
  }
  // The mansion's gallery volleys are staged to meet the raised ward.
  const gallery = [
    { source: [-84.28, 6.15, -53.43], angle: .68, delay: 0, flight: .72, color: 0xffae38 },
    { source: [-71.70, 6.15, -53.43], angle: .55, delay: .07, flight: .65, color: 0xffc04b },
    { source: [-78.30, 5.00, -53.04], angle: .44, delay: .29, flight: .82, color: 0xc36dff }
  ].map(spec => {
    const beam = new THREE.Group(), impact = new THREE.Group();
    root.add(beam, impact);
    mesh(beam, new THREE.CylinderGeometry(.022, .003, 1, 6), material(spec.color));
    mesh(beam, new THREE.CylinderGeometry(.075, .005, 1, 8), material(spec.color, .26));
    flare(impact, spec.color, .19);
    halo(impact, spec.color, .39);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.73 + .3, shard = mesh(impact, sparkGeo, material(spec.color, .8));
      shard.position.set(Math.cos(a) * (.22 + i * .025), Math.sin(a) * (.22 + i * .025), 0);
      shard.rotation.z = a - Math.PI / 2;
      shard.scale.set(.009, .042, .009);
    }
    beam.visible = impact.visible = false;
    return { ...spec, source: new THREE.Vector3(...spec.source), beam, impact };
  });
  const endpoint = new THREE.Vector3(), head = new THREE.Vector3(), tail = new THREE.Vector3();
  function galleryPoint(out, from, to, t) {
    out.lerpVectors(from, to, t);
    out.y += Math.sin(t * Math.PI) * .28;
  }
  function renderGallery(p) {
    const active = guard && p.hp > 0 && Math.hypot(p.x + 76.9, p.z + 45.5) < 15 &&
      Math.abs(p.y) < 3;
    for (const g of gallery) {
      g.beam.visible = g.impact.visible = false;
      if (!active) continue;
      const age = wardClock % 1.65 - g.delay, t = age / g.flight;
      if (t < 0 || t > 1 + .24 / g.flight) continue;
      endpoint.copy(wardPoint(.99, Math.PI * g.angle));
      shield.localToWorld(endpoint);
      if (t > 0) {
        const headT = Math.min(1, t);
        const tailT = t <= 1 ? Math.max(0, t - .055) :
          .945 + clamp((age - g.flight) / .24) * .055;
        galleryPoint(head, g.source, endpoint, headT);
        galleryPoint(tail, g.source, endpoint, tailT);
        beamDir.subVectors(head, tail);
        const length = beamDir.length();
        if (length > .01) {
          g.beam.visible = true;
          g.beam.position.copy(tail).addScaledVector(beamDir, .5);
          g.beam.quaternion.setFromUnitVectors(axisY, beamDir.normalize());
          g.beam.scale.set(1, length, 1);
        }
      }
      if (t > 1) {
        g.impact.visible = true;
        g.impact.position.copy(endpoint);
        g.impact.scale.setScalar(Math.max(0, 1 - (age - g.flight) / .24));
      }
    }
  }

  function enter(kind, p, enemies) {
    action = ''; elapsed = 0; fired = false; hurt = 0; guard = false;
    entryGuard = 0; entryOpponent = null; entryClash = false;
    const f = forward(p.yaw);
    if (kind === 'sword') {
      action = 'sword'; elapsed = durations.sword * .43;
      entryClash = true;
      let nearest = null, best = 16;
      for (const e of enemies) {
        const d = distance(p, e);
        if (e.hp > 0 && e.role === 'bandit' && Math.abs(e.y - p.y) < 3 && d < best) {
          nearest = e; best = d;
        }
      }
      if (nearest) {
        entryOpponent = nearest;
        nearest.x = p.x + f.x * 1.40 - f.z * 1.12;
        nearest.z = p.z + f.z * 1.40 + f.x * 1.12;
        nearest.yaw = yawTo(p.x - nearest.x, p.z - nearest.z);
        const s = state(nearest);
        s.x = nearest.x; s.z = nearest.z; s.hit = 0; s.wind = .425;
        s.engaged = true; s.ranged = false; s.cooldown = 0;
        nearest.action = 'fight'; nearest.phase = .5; nearest.speed = 0;
      }
      effect('clash', { x: p.x + f.x * 1.15 - f.z * .57, y: p.y + 1.63,
        z: p.z + f.z * 1.15 + f.x * .57 }, 0xffca72, { age: .025, blade: true });
    } else if (kind === 'shoot') {
      action = 'shoot'; elapsed = durations.shoot * .14; fired = true;
      const from = { x: p.x + f.x * .9, y: p.y + 1.35, z: p.z + f.z * .9 };
      let target = null, best = Infinity;
      const pitch = p.pitch || 0, cp = Math.cos(pitch), dy = Math.sin(pitch);
      for (const e of enemies) {
        if (e.hp <= 0 || !['bandit', 'dragonkin', 'dragon'].includes(e.role)) continue;
        const c = center(e), dx = c.x - p.x, vy = c.y - p.y - 1.05, dz = c.z - p.z;
        const d = Math.hypot(dx, vy, dz);
        const dot = (dx * f.x * cp + vy * dy + dz * f.z * cp) / (d || 1);
        const range = e.role === 'dragon' ? 38 : 28;
        const tolerance = .32 + (e.role === 'dragon' ? .75 * Math.asin(Math.min(.4, 5.5 / (d || 1))) : 0);
        if (d < range && dot > Math.cos(tolerance) && d < best) { target = c; best = d; }
      }
      launch(from, target, p.yaw, pitch, 37, 12, 'shoot', 'player');
      effect('muzzle', from, 0xe59aff,
        { hand: true, sidearm: true, yaw: p.yaw, age: .025, life: .16 });
    } else if (kind === 'guard') {
      guard = true; entryGuard = 1.3; wardClock = .75;
    }
    p.action = action || (guard ? 'guard' : 'idle');
    p.phase = action ? clamp(elapsed / durations[action]) : 0;
  }
  function shotVisual(s) {
    const g = new THREE.Group(), enemy = s.owner === 'enemy';
    const color = enemy ? (s.kind === 'breath' ? 0xff813d : 0xff5186) : 0xb96cff;
    const core = material(color), white = material(0xffe6ff);
    const body = mesh(g, orbGeo, core);
    const size = s.kind === 'breath' ? .48 : s.kind === 'cast' ? .19 : s.kind === 'shoot' ? .035 : .075;
    body.scale.set(size, size, size * 1.8);
    const tip = mesh(g, sparkGeo, white);
    tip.scale.set(size * .55, size * .55, size * 1.65);
    const tail = mesh(g, trailGeo, material(color, .48));
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = size * 3.2;
    tail.scale.set(size * .8, size * 6, size * .8);
    halo(g, color, size * (s.kind === 'shoot' ? 5 : 9));
    root.add(g);
    s.visual = g;
  }
  function effectVisual(e) {
    const g = new THREE.Group(), mat = material(e.color);
    if (e.kind === 'muzzle' || e.kind === 'clash') {
      if (e.kind === 'muzzle') {
        star(g, 0xd27aff, .085, 0xf4d4ff);
        for (const [radius, length, color] of [[.055, .48, 0xd15dff], [.024, .39, 0xf3d5ff]]) {
          const tongue = mesh(g, trailGeo, material(color));
          tongue.rotation.x = -Math.PI / 2;
          tongue.position.z = -length / 2;
          tongue.scale.set(radius, length, radius);
        }
        halo(g, 0xb95dff, .45);
      } else {
        flare(g, e.color, .105);
        halo(g, e.color, .18);
        halo(g, 0xb959ff, .13);
        for (let i = 0; i < 5; i++) {
          const spark = mesh(g, sparkGeo, mat);
          const a = 1.65 + i * .43;
          spark.userData.vector = new THREE.Vector3(Math.cos(a), Math.sin(a), Math.sin(a * 2) * .25).normalize();
          spark.name = 'spark';
        }
      }
    } else {
      const ring = mesh(g, ringGeo, mat);
      ring.name = 'ring';
      const count = e.kind === 'charge' ? 6 : 9;
      for (let i = 0; i < count; i++) {
        const spark = mesh(g, sparkGeo, mat);
        const a = i * 2.399963;
        const y = 1 - 2 * (i + .5) / count, r = Math.sqrt(1 - y * y);
        spark.userData.vector = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        spark.name = 'spark';
      }
      halo(g, e.color, e.kind === 'flash' ? 1.35 : 1);
    }
    root.add(g);
    e.visual = g;
  }
  function render(p, hero, time) {
    shield.visible = guard && p.hp > 0;
    if (shield.visible) {
      const f = forward(p.yaw);
      const leftX = -Math.cos(p.yaw), leftZ = Math.sin(p.yaw);
      shield.position.set(p.x + f.x * .95 - leftX * .58, p.y + 1.22,
        p.z + f.z * .95 - leftZ * .58);
      shield.rotation.order = 'YXZ';
      shield.rotation.set(-.34, p.yaw + .38, .40);
      shellMat.uniforms.clock.value = time;
      const pulse = 1 + Math.sin(time * 10) * .025;
      shield.scale.set(pulse * 1.04, pulse * .79, pulse);
    }
    renderGallery(p);
    for (const s of shots) {
      if (!s.visual) shotVisual(s);
      const g = s.visual;
      g.position.set(s.x, s.y, s.z);
      if (s.kind === 'shoot' && s.start && hero?.root) {
        const sidearm = hero.root.getObjectByName('aether-sidearm');
        if (sidearm && !s.visualOffset) {
          handPos.set(0, .048, -.18);
          sidearm.localToWorld(handPos);
          s.visualOffset = handPos.clone().sub(new THREE.Vector3(s.start.x, s.start.y, s.start.z));
        }
        if (s.visualOffset) g.position.addScaledVector(s.visualOffset, Math.max(0, 1 - s.age / .10));
        g.visible = s.age > .055;
      } else g.visible = true;
      if (s.kind === 'breath' && s.source && s.start) {
        if (!s.visualOffset && mouthPosition(s.source, handPos)) {
          s.visualOffset = handPos.clone().sub(new THREE.Vector3(s.start.x, s.start.y, s.start.z));
        }
        if (s.visualOffset) g.position.addScaledVector(s.visualOffset, Math.max(0, 1 - s.age / .35));
      }
      direction.set(s.vx, s.vy, s.vz).normalize();
      g.quaternion.setFromUnitVectors(up, direction);
    }
    for (const e of effects) {
      if (!e.visual) effectVisual(e);
      const g = e.visual, t = clamp(e.age / e.life);
      g.position.set(e.x, e.y, e.z);
      if (e.mouth && mouthPosition(e.mouth, handPos)) g.position.copy(handPos);
      if (e.hand && hero?.hand) {
        const f = forward(e.yaw || 0);
        const sidearm = e.sidearm && hero.root?.getObjectByName('aether-sidearm');
        if (sidearm) {
          handPos.set(0, .048, -.18);
          g.position.copy(sidearm.localToWorld(handPos));
          g.position.x += f.x * .08; g.position.z += f.z * .08;
        } else {
          hero.hand.getWorldPosition(handPos);
          g.position.copy(handPos);
          g.position.x += f.x * .23; g.position.z += f.z * .23;
        }
      }
      if (e.blade && hero?.root) {
        const blade = hero.root.getObjectByName('sword');
        if (blade && ((p.action === 'sword' && p.phase <= .48) || !g.userData.contact)) {
          handPos.set(0, .77, 0);
          g.position.copy(blade.localToWorld(handPos));
          g.userData.contact = g.position.clone();
        } else if (g.userData.contact) {
          g.position.copy(g.userData.contact);
        }
      }
      if (e.kind === 'muzzle' || e.kind === 'clash') {
        g.rotation.y = e.yaw || 0;
        for (const child of g.children) if (child.name === 'spark') {
          const v = child.userData.vector;
          child.position.copy(v).multiplyScalar(.14 + t * .44);
          child.quaternion.setFromUnitVectors(axisY, v);
          child.scale.set(.009 * (1 - t), .045 * (1 - t), .009 * (1 - t));
        }
      } else {
        g.scale.setScalar(e.kind === 'charge' ? .45 + t * 1.3 : 1);
        for (const child of g.children) {
          if (child.name === 'ring') {
            const r = .1 + t * (e.kind === 'flash' ? .45 : .65);
            child.scale.setScalar(r);
            child.rotation.y = t * 1.4;
          } else if (child.name === 'spark') {
            const v = child.userData.vector;
            child.position.copy(v).multiplyScalar(.08 + t * .85);
            child.quaternion.setFromUnitVectors(up, v);
            child.scale.set(.025 * (1 - t), .12 * (1 - t), .025 * (1 - t));
          }
        }
      }
      const mats = new Set();
      g.traverse(m => { if (m.material) mats.add(m.material); });
      for (const mat of mats) {
        if (mat.userData.baseOpacity === undefined) mat.userData.baseOpacity = mat.opacity;
        mat.opacity = mat.userData.baseOpacity * (1 - t);
      }
    }
  }
  function reset() {
    for (const s of shots) removeVisual(s);
    for (const e of effects) removeVisual(e);
    shots = []; effects = []; actors = new WeakMap();
    action = ''; elapsed = 0; fired = false; hurt = 0; guard = false;
    entryGuard = 0; entryOpponent = null; entryClash = false;
    shield.visible = false;
  }
  return { tick, render, reset, enter };
}
