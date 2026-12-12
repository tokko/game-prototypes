export const DT = 1 / 60;
export const MACH_ONE = 343;
export const ROAD_END = 5400;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const approach = (a, b, step) => a + clamp(b - a, -step, step);
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
export const roadX = z => Math.sin(z / 560) * 112 + Math.sin(z / 232) * 27;
export function heightAt(x, z) {
  const distance = Math.abs(x - roadX(z));
  const slope = clamp((distance - 105) / 650, 0, 1.6);
  const ridge = 310 + 108 * Math.sin(z / 360 + Math.sign(x - roadX(z))) + 65 * Math.cos(z / 192);
  return 7 * Math.sin(z / 410) + slope ** 1.4 * (ridge + 52 * Math.sin(x / 180 + z / 230));
}
const look = (yaw, pitch) => ({
  x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch),
});
function groundTarget(kind, i, distance, offset) {
  const z = -distance, x = roadX(z) + offset;
  return { id: kind + '-' + i, kind, x, y: heightAt(x, z) + (kind === 'tank' ? 2.4 : 1.15), z,
    hp: kind === 'tank' ? 6 : 1 };
}
const targets = () => [
  { id: 'wing-1', kind: 'air', x: -90, y: 205, z: -1650, hp: 4, phase: 0 },
  { id: 'wing-2', kind: 'air', x: 180, y: 250, z: -2050, hp: 4, phase: 2.4 },
  groundTarget('tank', 1, 3740, 12),
  groundTarget('tank', 2, 4100, -13),
  groundTarget('infantry', 1, 3640, 27),
  groundTarget('infantry', 2, 3692, -25),
  groundTarget('infantry', 3, 3844, 36),
  groundTarget('infantry', 4, 3980, -27),
];
const duration = { lift: 0.9, launch: 0.85, brake: 2, deploy: 1.12 };
const destination = { lift: 'vtol', launch: 'jet', brake: 'vtol', deploy: 'walker' };
const lockTime = 0.72;
const weaponDelay = { rotary: 0.14, missile: 1.65, cannon: 1.55 };

function terrainBlocks(x, y, z, endX, endY, endZ) {
  const steps = Math.ceil(Math.hypot(endX - x, endY - y, endZ - z) / 24);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (heightAt(x + (endX - x) * t, z + (endZ - z) * t) > y + (endY - y) * t) return true;
  }
  return false;
}

export function createSimulation() {
  const p = { x: 0, y: 3.75, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0,
    mode: 'walker', transition: null, grounded: true, mach: false, impact: 0, gait: 0,
    hull: 100, afterburner: false };
  const enemies = targets();
  const convoy = { z: -3460, hp: 100 };
  const cooldown = { rotary: 0, missile: 0, cannon: 0 };
  const missiles = [];
  let nextMissile = 0, lockId = null, lockHeld = 0;
  let time = 0, outcome = '', radar = 0, alert = 0, secured = false;
  const events = [];
  function change(mode) {
    if (p.transition || mode === p.mode) return;
    if (p.mode === 'walker') {
      p.transition = { kind: 'lift', t: 0, queue: mode === 'jet' };
      p.grounded = false;
    } else if (p.mode === 'jet') {
      p.transition = { kind: 'brake', t: 0, queue: mode === 'walker',
        seconds: Math.max(duration.brake, .54 + Math.hypot(p.vx, p.vz) / 124) };
    } else if (mode === 'jet') {
      p.transition = { kind: 'launch', t: 0, queue: false };
    } else {
      p.transition = { kind: 'deploy', t: 0, queue: false };
    }
    events.push({ type: p.transition.kind, x: p.x, y: p.y, z: p.z });
  }
  function selectTarget(weapon) {
    const facing = look(p.yaw, p.pitch);
    let best = null, score = -Infinity;
    const tracking = weapon === 'missile';
    const range = p.mode === 'walker' ? 390 : tracking ? 950 : weapon === 'cannon' ? 620 : 420;
    for (const e of enemies) {
      if (!e.hp || (e.kind === 'air' && time < 5)) continue;
      const dx = e.x - p.x, dy = e.y - p.y, dz = e.z - p.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance > range || (tracking && e.kind === 'infantry')) continue;
      const along = dx * facing.x + dy * facing.y + dz * facing.z;
      if (along <= 0) continue;
      const lateral = Math.sqrt(Math.max(0, distance * distance - along * along));
      const radius = e.kind === 'air' ? 10 : e.kind === 'tank' ? 3.8 : 1.15;
      if (tracking ? along < distance * .978 : lateral > radius + distance * .007) continue;
      const quality = tracking ? along / Math.max(1, distance) - distance / 28000 : -along;
      if (quality <= score || terrainBlocks(p.x, p.y, p.z, e.x, e.y, e.z)) continue;
      best = e;
      score = quality;
    }
    return best;
  }
  function damage(enemy, amount) {
    enemy.hp = Math.max(0, enemy.hp - amount);
    if (!enemy.hp) events.push({ type: 'destroy', kind: enemy.kind, x: enemy.x, y: enemy.y, z: enemy.z });
  }
  function step(input) {
    events.length = 0;
    if (outcome) return [];
    time += DT;
    if (input.mode) change(input.mode);
    const transition = p.transition;
    const kind = transition?.kind;
    const phaseDuration = kind ? transition.seconds ?? duration[kind] : 0;
    const gear = kind ? Math.min(1, transition.t / phaseDuration) : 1;
    const clearance = p.y - heightAt(p.x, p.z);
    const jet = (p.mode === 'jet' && kind !== 'brake') || kind === 'launch';
    const walking = p.mode === 'walker' && kind !== 'lift';
    const flightSpeed = Math.hypot(p.vx, p.vy, p.vz);
    const highSpeed = clamp((flightSpeed - 135) / 365, 0, 1);
    const yawRate = jet ? 1.08 - .78 * highSpeed : kind === 'brake' ? .56 : 3.8;
    const pitchRate = jet ? .91 - .59 * highSpeed : 3.2;
    const yawChange = clamp(input.lookYaw || 0, -yawRate * DT, yawRate * DT);
    p.yaw = wrap(p.yaw + yawChange);
    const pitchLimit = jet ? 1.09 : 0.73;
    p.pitch = clamp(p.pitch + clamp(input.lookPitch || 0, -pitchRate * DT, pitchRate * DT), -pitchLimit, pitchLimit);
    const strafe = jet ? 0 : (input.lateral || 0);
    if (jet && input.lateral) {
      p.roll = wrap(p.roll + input.lateral * (2.7 - .95 * highSpeed) * DT);
    } else {
      const bank = jet ? clamp(yawChange / DT * .24, -.43, .43) : strafe * (walking ? .04 : .17);
      p.roll = wrap(p.roll + clamp(wrap(bank - p.roll), -2.35 * DT, 2.35 * DT));
    }
    const heading = look(p.yaw, 0);
    const planted = p.grounded && (walking || kind === 'deploy');
    p.afterburner = Boolean(jet && input.boost);
    let targetSpeed = 0, accel = 42, goalVy = 0, falling = false;
    if (kind === 'lift') {
      targetSpeed = 5 * gear;
      goalVy = clearance < 20 ? 29 * Math.min(1, gear * 2.5) : 0;
    } else if (kind === 'brake') {
      targetSpeed = 0;
      accel = 35 + 91 * clamp(transition.t / .62, 0, 1);
    } else if (kind === 'deploy' || (walking && !p.grounded)) {
      targetSpeed = 0;
      accel = 5;
      falling = !kind || gear > 0.34;
    } else if (jet) {
      targetSpeed = p.afterburner ? 515 : input.move < 0 ? 92 : input.move > 0 ? 235 : 175;
      accel = targetSpeed > flightSpeed ? (p.afterburner ? 99 : 74) : input.move < 0 ? 78 : 32;
    } else if (walking) {
      targetSpeed = (input.move || 0) * 23;
    } else {
      targetSpeed = (input.move || 0) * 62;
      goalVy = (input.vertical || 0) * 43;
    }
    if (jet) {
      const horizontal = Math.hypot(p.vx, p.vz);
      const courseYaw = horizontal > 3 ? Math.atan2(p.vx, -p.vz) : p.yaw;
      const coursePitch = flightSpeed > 12 ? Math.atan2(p.vy, horizontal) : p.pitch;
      const pitchResponse = pitchRate * .7 + clamp(1 - flightSpeed / 90, 0, 1) * 1.8;
      const course = look(courseYaw + clamp(wrap(p.yaw - courseYaw), -yawRate * .77 * DT, yawRate * .77 * DT),
        coursePitch + clamp(p.pitch - coursePitch, -pitchResponse * DT, pitchResponse * DT));
      const speed = approach(flightSpeed, targetSpeed, accel * DT);
      p.vx = course.x * speed;
      p.vy = course.y * speed;
      p.vz = course.z * speed;
    } else {
      const sideSpeed = kind || (walking && !planted) ? 0 : strafe * (walking ? 20 : 49);
      const diagonal = Math.max(1, Math.hypot(input.move || 0, strafe));
      const vx = (heading.x * targetSpeed - heading.z * sideSpeed) / diagonal;
      const vz = (heading.z * targetSpeed + heading.x * sideSpeed) / diagonal;
      const acceleration = Math.min(1, accel * DT / Math.max(0.001, Math.hypot(vx - p.vx, vz - p.vz)));
      p.vx += (vx - p.vx) * acceleration;
      p.vz += (vz - p.vz) * acceleration;
      if (falling) p.vy = Math.max(-118, p.vy - 68 * DT);
      else if (kind !== 'deploy') p.vy = approach(p.vy, goalVy, (kind === 'brake' ? 58 : 100) * DT);
    }
    p.x += p.vx * DT;
    p.z += p.vz * DT;
    p.y = Math.min(820, p.y + p.vy * DT);
    const ground = heightAt(p.x, p.z);
    const supported = walking || kind === 'deploy';
    const feet = walking ? 3.75 : kind === 'deploy' ? 1.85 + 1.9 * gear : 1.85;
    p.impact = Math.max(0, p.impact - DT);
    if (planted || p.y <= ground + feet) {
      const power = -p.vy;
      p.y = ground + feet;
      p.vy = 0;
      if (!p.grounded && supported && power > 4) {
        p.hull -= Math.max(0, power - 54) * .68 + Math.max(0, Math.hypot(p.vx, p.vz) - 25) * .48;
        p.impact = 0.65;
        events.push({ type: 'impact', power, x: p.x, y: ground, z: p.z });
      } else if ((jet || kind === 'brake') && kind !== 'launch') {
        if (clearance > feet + .1) p.hull -= Math.max(0, power - 22) * .62;
        p.hull -= Math.max(0, Math.hypot(p.vx, p.vz) - 55) * .57 * DT;
        p.vx *= 0.985;
        p.vz *= 0.985;
      }
      p.grounded = supported;
    } else {
      p.grounded = false;
    }
    if (walking && p.grounded) p.gait += Math.hypot(p.vx, p.vz) * DT * 0.58;
    if (transition) {
      transition.t += DT;
      const safeToHover = Math.hypot(p.vx, p.vz) <= 23 && Math.abs(p.vy) <= 15;
      if (transition.t >= phaseDuration && (kind !== 'brake' || safeToHover)) {
        p.mode = destination[kind];
        p.transition = null;
        if (transition.queue) change(kind === 'lift' ? 'jet' : 'walker');
      }
    }
    const speed = Math.hypot(p.vx, p.vy, p.vz);
    if (!p.mach && speed >= MACH_ONE) {
      p.mach = true;
      events.push({ type: 'mach', x: p.x, y: p.y, z: p.z });
    } else if (p.mach && speed < MACH_ONE - 16) p.mach = false;
    for (const e of enemies) {
      if (e.kind !== 'air' || !e.hp) continue;
      const a = time * 0.34 + e.phase;
      e.x = roadX(e.z) + Math.cos(a) * 265;
      e.y = 215 + Math.sin(a) * 88;
      e.z = (e.phase ? -2200 : -1730) + Math.sin(a) * 295;
      if (radar > 0.68 && Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < 510) p.hull -= 2.4 * DT;
    }
    const radarZ = -2630, radarX = roadX(radarZ) + 380;
    const radarY = heightAt(radarX, radarZ) + 45;
    let exposed = Math.hypot(radarX - p.x, radarZ - p.z) < 2550 && clearance > 14;
    for (let i = 1; exposed && i < 13; i++) {
      const t = i / 13;
      if (heightAt(p.x + (radarX - p.x) * t, p.z + (radarZ - p.z) * t) + 5 > p.y + (radarY - p.y) * t) exposed = false;
    }
    radar = approach(radar, exposed ? 1 : 0, DT * (exposed ? 0.4 : 0.72));
    if (radar > 0.9) alert = Math.min(alert + DT, 40);
    const candidate = selectTarget('missile');
    if (candidate?.id !== lockId) {
      lockId = candidate?.id ?? null;
      lockHeld = 0;
    }
    if (candidate) lockHeld = Math.min(lockTime, lockHeld + DT);
    for (const m of missiles) {
      const target = enemies.find(e => e.id === m.target && e.hp);
      if (target) {
        const distance = Math.hypot(target.x - m.x, target.y - m.y, target.z - m.z);
        const steer = Math.min(1, 4.1 * DT);
        m.dx += ((target.x - m.x) / Math.max(1, distance) - m.dx) * steer;
        m.dy += ((target.y - m.y) / Math.max(1, distance) - m.dy) * steer;
        m.dz += ((target.z - m.z) / Math.max(1, distance) - m.dz) * steer;
        if (distance < (target.kind === 'air' ? 13 : 7)) {
          damage(target, target.kind === 'air' ? 2 : 3);
          if (target.hp) events.push({ type: 'missile-hit', x: m.x, y: m.y, z: m.z });
          m.life = 0;
          continue;
        }
      }
      const distance = 590 * DT / Math.max(.1, Math.hypot(m.dx, m.dy, m.dz));
      m.x += m.dx * distance;
      m.y += m.dy * distance;
      m.z += m.dz * distance;
      m.life -= DT;
      if (m.y <= heightAt(m.x, m.z)) m.life = 0;
    }
    for (let i = missiles.length - 1; i >= 0; i--) {
      if (missiles[i].life <= 0) missiles.splice(i, 1);
    }
    for (const weapon of Object.keys(cooldown)) cooldown[weapon] = Math.max(0, cooldown[weapon] - DT);
    if (input.weapon || input.fire) {
      const weapon = input.weapon || 'rotary';
      if (weapon === 'missile' && (!candidate || lockHeld < lockTime || cooldown.missile > 0)) {
        events.push({ type: 'weapon-blocked', reason: cooldown.missile > 0 ? 'Missile reloading' : 'Hold target in sight for missile lock' });
      } else if (cooldown[weapon] === 0) {
        const facing = look(p.yaw, p.pitch);
        cooldown[weapon] = weaponDelay[weapon];
        if (weapon === 'missile') {
          missiles.push({ id: ++nextMissile, target: lockId, x: p.x, y: p.y, z: p.z,
            dx: facing.x, dy: facing.y, dz: facing.z, life: 3.2 });
          events.push({ type: 'fire', weapon, x: p.x, y: p.y, z: p.z });
        } else {
          const shot = selectTarget(weapon);
          if (shot) damage(shot, weapon === 'rotary' ? 1 : shot.kind === 'tank' ? 3 : 2);
          const range = weapon === 'rotary' ? 420 : 620;
          const end = shot || { x: p.x + facing.x * range, y: p.y + facing.y * range, z: p.z + facing.z * range };
          events.push({ type: 'fire', weapon, x: p.x, y: p.y, z: p.z, end: { x: end.x, y: end.y, z: end.z } });
        }
      }
    }
    const airThreats = enemies.filter(e => e.hp && e.kind === 'air').length;
    const roadThreats = enemies.filter(e => e.hp && e.kind !== 'air').length;
    const nearConvoy = Math.hypot(p.x - roadX(convoy.z), p.z - convoy.z) < 260;
    if (nearConvoy && walking && p.grounded) secured = true;
    if (secured && roadThreats) convoy.hp -= DT * (0.25 + 0.16 * roadThreats);
    if (airThreats === 0 && roadThreats === 0 && secured) convoy.z -= 102 * DT;
    if (convoy.z < -ROAD_END) outcome = 'rescued';
    if (p.hull <= 0 || convoy.hp <= 0 || Math.abs(p.x) > 1720 || p.z < -6750 || p.z > 1300) outcome = 'failed';
    return events.slice();
  }
  function snapshot() {
    return { player: { ...p, transition: p.transition && { ...p.transition,
      progress: Math.min(1, p.transition.t / (p.transition.seconds ?? duration[p.transition.kind])) } },
      enemies: enemies.map(e => ({ ...e })), convoy: { ...convoy, x: roadX(convoy.z), secured },
      radar, alert, outcome, time, target: lockId, lock: lockHeld / lockTime,
      missiles: missiles.map(({ id, x, y, z }) => ({ id, x, y, z })),
    };
  }
  return { step, snapshot };
}
