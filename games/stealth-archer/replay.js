import { MathUtils, Vector3 } from 'three';

const TICKS_PER_SECOND = 60;
const HOLD_SECONDS = 0.72;

function mixPosition(a, b, weight) {
  return {
    x: MathUtils.lerp(a.x, b.x, weight),
    y: MathUtils.lerp(a.y, b.y, weight),
    z: MathUtils.lerp(a.z, b.z, weight),
  };
}

function mixGuard(guard, next, weight) {
  const turn = Math.atan2(Math.sin(next.yaw - guard.yaw), Math.cos(next.yaw - guard.yaw));
  return {
    ...guard,
    ...mixPosition(guard, next, weight),
    yaw: guard.yaw + turn * weight,
    distance: MathUtils.lerp(guard.distance, next.distance, weight),
    speed: MathUtils.lerp(guard.speed, next.speed, weight),
  };
}

export function createReplay({ shot, frames, impact, traceWorld }) {
  const first = frames[0];
  const last = frames.at(-1);
  const tickSpan = last.snapshot.tick - first.snapshot.tick;
  const distance = Math.hypot(last.pos.x - first.pos.x, last.pos.y - first.pos.y, last.pos.z - first.pos.z);
  if (tickSpan < 5 || distance < 3.2) return null;

  const flightSeconds = MathUtils.clamp(tickSpan / TICKS_PER_SECOND / 0.24, 0.95, 2.45);
  const duration = flightSeconds + HOLD_SECONDS;
  const target = last.snapshot.guards.find(guard => guard.id === impact.targetId);
  const tip = new Vector3();
  const direction = new Vector3();
  const side = new Vector3();
  const anchor = new Vector3();
  const desired = new Vector3();
  const position = new Vector3();
  const look = new Vector3();
  const player = first.snapshot.player;
  const originalView = new Vector3(player.x, player.y + player.eyeHeight, player.z);
  let hasSafePosition = false;
  let time = 0;
  let contact = false;

  function placeCamera(tick) {
    anchor.copy(tip).addScaledVector(direction, -0.07);
    let hit = traceWorld(anchor, desired, tick);

    if (hit?.t === 0) {
      // The visual wheel can sweep over the tip between collision ticks. Find a clear ray origin.
      for (const lateral of [0, -0.28, 0.28, -0.65, 0.65]) {
        anchor.copy(tip).addScaledVector(direction, -0.32).addScaledVector(side, lateral);
        anchor.y += 0.14;
        hit = traceWorld(anchor, desired, tick);
        if (hit?.t !== 0) break;
      }
    }

    if (hit?.t === 0) {
      if (!hasSafePosition || traceWorld(position, position, tick)) position.copy(originalView);
      return;
    }

    const clearance = 0.1 / Math.max(0.1, anchor.distanceTo(desired));
    const travel = hit ? Math.max(0, hit.t - clearance) : 1;
    position.lerpVectors(anchor, desired, travel);
    hasSafePosition = true;
  }

  return {
    advance(dt) {
      time = Math.min(duration, time + dt);
      const progress = Math.min(1, time / flightSeconds);
      const poseOffset = Math.max(0, time - flightSeconds) * TICKS_PER_SECOND;
      const reachedContact = progress === 1 && !contact;
      contact = progress === 1;

      // The final few ticks run slower, while the path and collision tick remain the recorded ones.
      const flight = progress + 0.48 * progress * (1 - progress) * progress;
      const tick = first.snapshot.tick + tickSpan * flight;
      const index = Math.min(frames.length - 2, Math.floor(flight * tickSpan));
      const a = frames[index];
      const b = frames[index + 1];
      const weight = MathUtils.clamp(tick - a.snapshot.tick, 0, 1);
      const pos = mixPosition(a.pos, b.pos, weight);
      const vel = mixPosition(a.vel, b.vel, weight);
      const snapshot = contact ? {
        ...last.snapshot,
        guards: last.snapshot.guards.map(guard => guard.id === impact.targetId
          ? { ...guard, poseTick: last.snapshot.tick + poseOffset }
          : guard),
      } : {
        ...a.snapshot,
        tick,
        guards: a.snapshot.guards.map((guard, i) => mixGuard(guard, b.snapshot.guards[i], weight)),
        projectiles: [
          ...a.snapshot.projectiles.filter(projectile => projectile.id !== shot.id),
          { id: shot.id, weapon: shot.weapon, pos, vel },
        ],
      };

      tip.copy(pos);
      direction.copy(vel).normalize();
      side.set(-direction.z, 0, direction.x).normalize();
      const impactFraming = MathUtils.smoothstep(progress, 0.78, 1);
      const settle = MathUtils.smoothstep(poseOffset / TICKS_PER_SECOND, 0, HOLD_SECONDS);
      desired.copy(tip).addScaledVector(direction, -MathUtils.lerp(1.16, 1.65, impactFraming) + settle * 0.2);
      desired.addScaledVector(side, MathUtils.lerp(0.5, 0.67, impactFraming) + settle * 0.38);
      desired.y += MathUtils.lerp(0.31, 0.39, impactFraming) + settle * 0.13;
      placeCamera(tick);

      look.copy(tip).addScaledVector(direction, MathUtils.lerp(0.4, 0.3, progress));
      look.y += 0.08;
      if (contact && target) {
        look.x = MathUtils.lerp(look.x, target.x, settle * 0.62);
        look.z = MathUtils.lerp(look.z, target.z, settle * 0.62);
        look.y = MathUtils.lerp(look.y, target.y + 0.54, settle * 0.78);
      }

      return { snapshot, position, look, poseOffset, reachedContact, finished: time >= duration };
    },
  };
}
