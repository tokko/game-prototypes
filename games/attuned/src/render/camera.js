// The follow camera of VISUAL.md 3.3. yaw is the heading it looks along, pitch is negative looking
// down. It never decides anything; it follows the snapshot.
import * as THREE from 'three';
import { DT } from '../core/constants.js';
import { angleDelta, clamp, damp, lerp, wrapAngle } from '../core/math.js';
import { blend, createBoom, createPose, turnTo } from './boom.js';

const DEG = Math.PI / 180;
const DRAWING = ['planting', 'inscribing', 'drawing'];
const RELEASE = ['gathering', 'striking'];
const ROAM_LEFT = 0.395;         // of the frame's width: where the wolf walks on a desktop
const TURN = 6 * DEG;            // at most, so that `ahead` on the keys stays ahead in the picture

/** Reads a curve of rows [distance, pitch, ...] at a place counted in rows. */
function along(rows, at) {
  const i = clamp(Math.floor(at), 0, rows.length - 2);
  const t = clamp(at - i, 0, 1);
  return rows[i].map((v, k) => lerp(v, rows[i + 1][k], t));
}

export function createCamera({ world, data }) {
  const T = data.tuning.camera;
  const camera = new THREE.PerspectiveCamera(T.roam.fovDeg, 16 / 9, 0.3, 1600);
  const boom = createBoom({ world, tuning: data.tuning });
  let pinned = null;
  let snap = true;
  let cut = true;                  // did the last frame jump to a new place?
  let wheel = 0;                   // rows away from the preset
  let tilt = 0;
  let idle = 0;                    // seconds without a touch on the camera
  let pulled = 0;
  let heading = Math.PI;           // where the player looks; cam.yaw differs while a ritual shows itself
  let release = 0;                 // share of the witness view
  let aside = 0;                   // share of the turn that puts the one it follows in his place
  let punch = { fov: 0, left: 0, dur: 1 };
  let shake = { size: 0, left: 0, dur: 1 };
  let phone = false;
  const pivot = new THREE.Vector3();
  const follow = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const chest = new THREE.Vector3();
  const panned = new THREE.Vector3();
  const state = { distance: 10, pitch: -20 * DEG, fov: 50, lift: T.roam.pivot, ahead: 0, shoulder: 0 };
  const eased = Object.keys(state);
  const aim = new THREE.Euler();
  const own = createPose();
  const witness = createPose();
  const shown = createPose();
  const turn = { yaw: 0, pitch: 0 };

  const cam = {
    mode: 'roam',
    yaw: Math.PI,
    pitch: -20 * DEG,
    orbit(dx, dy) {
      heading = wrapAngle(heading + dx);
      tilt = clamp(tilt + dy, -40 * DEG, 16 * DEG);
      idle = 0;
      pulled = 0;
    },
    zoom(d) {
      wheel = clamp(wheel + d, -2, 3);
      idle = 0;
    },
    pan(dx, dz) {
      panned.x = clamp(panned.x + dx, -T.ritual.pan, T.ritual.pan);
      panned.z = clamp(panned.z + dz, -T.ritual.pan, T.ritual.pan);
    },
    shake(size, s) { shake = { size: Math.min(size, T.shakeMaxDeg), left: s, dur: s }; },
    punch(fovDeg, s) { punch = { fov: fovDeg, left: s, dur: s }; },
    setMode(mode, args = null) {
      pinned = mode === 'auto' && !args ? null : { ...args, ...(mode !== 'auto' && { preset: mode }) };
      cam.mode = pinned?.preset ?? mode;
      heading = args?.yaw ?? cam.yaw;
      cam.yaw = heading;
      panned.set(0, 0, 0);
      wheel = 0;
      tilt = 0;
      snap = true;
    },
  };

  const engaged = (s, me, within) => s.actors.filter((a) => a.side === 'ashen' && a.alive && a.engaged
    && Math.hypot(a.x - me.x, a.z - me.z) < within);

  function preset(s, me, ritual) {
    if (pinned?.preset) return pinned.preset;
    if (RELEASE.includes(ritual?.phase)) return 'witness';
    if (DRAWING.includes(ritual?.phase)) return 'ritual';
    return s.mode === 'fight' || engaged(s, me, T.fight.within).length ? 'fight' : 'roam';
  }

  /** Distance, pitch and field of view of a preset with the player's wheel and tilt on top. */
  function framing(name) {
    if (name === 'ritual') {
      const [distance, pitch, fov] = along(T.ritual.wheel, 1 + wheel * 0.5);
      return { distance, pitch: pitch * DEG + tilt, fov, lift: 0, ahead: T.ritual.ahead, shoulder: 0 };
    }
    const row = (name === 'fight' ? 2 : 1) + wheel;
    const [distance, pitch] = along(T.wheel, clamp(row, 0, T.wheel.length - 1));
    const near = clamp((distance - T.roam.distance) / (T.fight.distance - T.roam.distance), 0, 1);
    return {
      distance, pitch: pitch * DEG + tilt, fov: lerp(T.roam.fovDeg, T.fight.fovDeg, near),
      lift: T.roam.pivot, ahead: name === 'fight' ? 0 : T.roam.ahead, shoulder: name === 'fight' ? 0 : T.roam.shoulder,
    };
  }

  /** While roaming, a landmark near the middle of the view draws the eye a little. */
  function landmarkPull(name, dt) {
    idle += dt;
    if (name !== 'roam' || pinned || idle < T.landmarkAfter || Math.abs(pulled) >= T.landmarkPullDeg * DEG) return;
    let best = T.landmarkWithinDeg * DEG;
    let turn = 0;
    for (const mark of Object.values(world.landmarks)) {
      const dx = mark.x - pivot.x;
      const dz = mark.z - pivot.z;
      if (dx * dx + dz * dz < 900) continue;
      const off = angleDelta(heading, Math.atan2(dx, dz));
      if (Math.abs(off) < best) {
        best = Math.abs(off);
        turn = off;
      }
    }
    const step = clamp(turn, -T.landmarkRateDeg * DEG * dt, T.landmarkRateDeg * DEG * dt);
    pulled += step;
    heading = wrapAngle(heading + step);
  }

  function update(s, alpha, dt) {
    const me = s.actors.find((a) => a.id === s.controlled) ?? s.actors[0];
    if (!me) return;
    const ritual = me.ritual ? s.rituals.find((r) => r.id === me.ritual) : null;
    const name = preset(s, me, ritual);
    if (name !== cam.mode && !pinned) wheel = 0;
    cam.mode = name;
    landmarkPull(name, dt);

    // The draw view goes on under the witness view until that has taken over.
    const under = name !== 'witness' || pinned ? name : ritual.phase === 'gathering' ? 'ritual' : 'fight';
    const f = framing(under);
    if (pinned?.distance !== undefined) f.distance = pinned.distance;
    if (pinned?.pitch !== undefined) f.pitch = pinned.pitch;
    if (pinned?.fov !== undefined) f.fov = pinned.fov;
    if (phone) {
      f.distance *= T.phone.distance;
      f.fov += T.phone.fovAddDeg;
    }
    // Left of the middle he leaves room for the others and, on a phone, for the thumbs in the corners.
    // A scene that gives its own heading keeps it on a desktop: there its landmarks are composed.
    const placed = (phone ? pinned?.x === undefined && (name === 'roam' || name === 'fight') : !pinned && name === 'roam') ? 1 : 0;
    aside = snap ? placed : damp(aside, placed, 3 / T.fight.blend, dt);
    const x = pinned?.x ?? lerp(me.px, me.x, alpha);
    const y = pinned?.y ?? lerp(me.py, me.y, alpha);
    const z = pinned?.z ?? lerp(me.pz, me.z, alpha);
    // The view slides over the circle and in the pause; afterwards it comes back to the one it follows.
    if (under !== 'ritual' && !s.paused && !pinned) panned.multiplyScalar(Math.exp((-3 / T.spring) * dt));
    chest.set(x + panned.x, y + T.roam.pivot, z + panned.z);
    goal.set(chest.x, y, chest.z);
    if (name === 'fight' && !pinned) {
      // The view leans towards the enemies, so that they stay in the frame.
      const foes = engaged(s, me, 18);
      const lean = foes.length ? 0.22 / foes.length : 0;
      for (const foe of foes) {
        goal.x += (foe.x - me.x) * lean;
        goal.z += (foe.z - me.z) * lean;
      }
    }
    cut = snap;
    const settled = snap || release === 1;
    if (settled) {
      follow.copy(goal);
      Object.assign(state, f);
    } else {
      follow.lerp(goal, 1 - Math.exp((-3 / T.spring) * dt));
      for (const key of eased) state[key] = damp(state[key], f[key], 3 / T.fight.blend, dt);
    }
    boom.follow({ ...state, yaw: heading, from: chest, feet: y, goal: follow }, dt, settled, own, pivot);

    const centre = name === 'witness' ? ritual?.footprint?.centre : null;
    release = pinned ? 0 : boom.release(centre && ritual, s.time + (alpha - 1) * DT, dt, snap ? 0 : release);
    if (centre) {
      // The caster himself, also where a scene pins the camera to another place.
      chest.set(lerp(me.px, me.x, alpha), lerp(me.py, me.y, alpha) + T.roam.pivot, lerp(me.pz, me.z, alpha));
      boom.witness(chest, chest.y - T.roam.pivot, centre, heading, witness);
      if (pinned) release = 1;
    }
    blend(own, witness, release, chest, shown);
    cam.yaw = shown.yaw;
    cam.pitch = shown.pitch;
    if (release === 1) {
      heading = witness.yaw;
      tilt = 0;
      panned.set(0, 0, 0);
    }
    camera.position.set(shown.x, Math.max(shown.y, world.groundY(shown.x, shown.z) + T.ground), shown.z);
    goal.copy(follow).y += T.roam.pivot;
    if (phone) turnTo(own, camera.aspect, goal, T.phone.anchorX, T.phone.anchorY, turn);
    else turnTo(own, camera.aspect, goal, ROAM_LEFT, undefined, turn);
    const share = aside * (1 - release);
    aim.set(shown.pitch + turn.pitch * share, shown.yaw + clamp(turn.yaw, -TURN, TURN) * share + Math.PI, 0, 'YXZ');
    camera.quaternion.setFromEuler(aim);
    snap = false;

    if (shake.left > 0) {
      shake.left -= dt;
      const k = shake.size * DEG * Math.max(0, shake.left / shake.dur);
      camera.rotateX(Math.sin(s.time * 97) * k);
      camera.rotateY(Math.sin(s.time * 71 + 1) * k);
    }
    let { fov } = shown;
    if (punch.left > 0) {
      punch.left -= dt;
      fov += punch.fov * Math.max(0, punch.left / punch.dur);
    }
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  return {
    camera,
    cam,
    pivot,
    get cut() { return cut; },
    update,
    resize(width, height) {
      camera.aspect = width / height;
      phone = height < 500;
      camera.updateProjectionMatrix();
    },
  };
}
