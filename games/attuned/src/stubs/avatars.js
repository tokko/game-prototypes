// Stand-in for src/chars: a capsule per actor with a nose for its facing, tinted by
// attunement and state. Same interface as ARCHITECTURE.md 4.5 and 7.
import * as THREE from 'three';
import { DT } from '../core/constants.js';
import { lerp, wrapAngle } from '../core/math.js';

const STATUS_TINT = {
  chill: '#14304A', frozen: '#2C5878', burn: '#C0501A', charge: '#8A7A10', cracked: '#6A5030',
  hollow: '#6A2078', soaked: '#10503E', wither: '#3A3A3A',
};

export async function createAvatars({ render, data }) {
  const avatars = new Map();
  const identity = data.palette.identity;

  function colourOf(view) {
    if (view.kind === 'wolf') return data.palette.coat[view.element]?.body ?? identity.wolf;
    if (identity[view.kind]) return identity[view.kind];
    if (view.kind === 'magister') return data.palette.ashen.dark;
    return view.kind === 'brute' ? data.palette.ashen.soot : data.palette.ashen.crimson;
  }

  function build(view) {
    const { r, h } = view;
    const root = new THREE.Group();
    root.userData.share = 'characters';
    const body = new THREE.Group();
    root.add(body);
    const material = render.makePaint({});
    const add = (geometry, mat, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      render.caster(mesh);
      body.add(mesh);
      return mesh;
    };
    const torso = h - r * 2 > 0.1 ? h - r * 2 : 0.1;
    add(new THREE.CapsuleGeometry(r, torso, 4, 12), material, 0, h / 2, 0);
    const nose = render.makePaint({});
    nose.color.set(view.side === 'party' ? data.palette.ring.friend : data.palette.ring.foe);
    add(new THREE.ConeGeometry(r * 0.45, r * 1.1, 8).rotateX(Math.PI / 2), nose, 0, h * 0.82, r + r * 0.35);
    const ears = view.kind === 'wolf' ? 0.22 : view.kind === 'minotaur' ? 0.32 : 0;
    for (const side of ears ? [-1, 1] : []) {
      add(new THREE.ConeGeometry(0.09, ears * 1.6, 6), material, side * r * 0.5, h, 0).rotation.z = -side * 0.4;
    }
    render.solid.add(root);

    // +X is the character's left hand.
    const sockets = {};
    const socket = (name, x, y, z) => {
      const node = new THREE.Object3D();
      node.name = name;
      node.position.set(x, y, z);
      body.add(node);
      sockets[name] = node;
    };
    socket('Cast_L', r + 0.1, h * 0.55, 0.25);
    socket('Cast_R', -r - 0.1, h * 0.55, 0.25);
    socket('Cast_Chest', 0, h * 0.68, r);
    socket('Head', 0, h * 0.9, 0);
    socket('Hips', 0, h * 0.48, 0);
    socket('Foot_L', 0.25, 0.05, 0);
    socket('Foot_R', -0.25, 0.05, 0);
    if (view.kind === 'wolf' || view.kind === 'minotaur') {
      socket('Eye_L', 0.09, h * 0.91, r);
      socket('Eye_R', -0.09, h * 0.91, r);
    }
    if (view.kind === 'naga') {
      for (let i = 1; i <= 26; i++) socket(`Tail_${i}`, 0, Math.max(0.1, h * 0.45 - i * 0.05), -i * 0.11);
      socket('Censer', -r - 0.2, h * 0.5, 0.2);
      socket('Tail_Tip', 0, 0.1, -3);
    }
    if (view.kind === 'heron') {
      socket('Beak_Tip', 0, h * 0.92, r + 0.4);
      socket('Lantern', 0.24, 1.3, 0.05);
      socket('Coin', 0, h * 0.68, r + 0.1);
      socket('Wing_L', 0.6, h * 0.65, -0.2);
      socket('Wing_R', -0.6, h * 0.65, -0.2);
    }
    if (view.side === 'ashen') {
      socket('Weapon', -r - 0.15, h * 0.55, 0.3);
      socket('Shield', r + 0.15, h * 0.55, 0.2);
      socket('Focus', 0, h * 0.7, r + 0.2);
    }

    const bones = ['Head', 'Cast_Chest', 'Hips', 'Cast_L', 'Cast_R', 'Foot_L', 'Foot_R'];
    const at = new THREE.Vector3();
    let frozen = 0;
    let fallen = 0;

    const avatar = {
      id: view.id,
      kind: view.kind,
      root,
      height: h,
      radius: r,
      sockets,
      socket(name, out = new THREE.Vector3()) {
        root.updateMatrixWorld();
        return (sockets[name] ?? sockets.Cast_Chest).getWorldPosition(out);
      },
      bonePoints(out) {
        bones.forEach((name, i) => avatar.socket(name, at).toArray(out, i * 3));
        return bones.length;
      },
      play() {},
      stop() {},
      has: () => false,
      freeze(seconds) { frozen = seconds; },
      update(actor, alpha, dt) {
        if (frozen > 0) {
          frozen -= dt;
          return;
        }
        root.position.set(lerp(actor.px, actor.x, alpha), lerp(actor.py, actor.y, alpha), lerp(actor.pz, actor.z, alpha));
        root.rotation.y = actor.pyaw + wrapAngle(actor.yaw - actor.pyaw) * alpha;
        const lying = actor.down || !actor.alive || actor.statuses.some((s) => s.id === 'knockdown');
        fallen = lying ? Math.min(1, fallen + (dt || DT) * 4) : 0;
        body.rotation.x = -fallen * (Math.PI / 2);
        body.position.y = fallen * r;
        root.scale.y = actor.act?.phase === 'tell' && actor.side === 'ashen' ? 1.06 : 1;
        material.color.set(colourOf(actor));
        const status = actor.statuses.findLast((s) => STATUS_TINT[s.id]);
        material.emissive.set(status ? STATUS_TINT[status.id] : '#000000');
        root.visible = actor.alive || fallen < 1;
      },
      dispose() {
        render.solid.remove(root);
        root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      },
    };
    return avatar;
  }

  return {
    update(s, alpha, dt) {
      const present = new Set();
      for (const actor of s.actors) {
        if (actor.kind === 'anchor') continue;
        present.add(actor.id);
        let avatar = avatars.get(actor.id);
        if (!avatar) {
          avatar = build(actor);
          avatars.set(actor.id, avatar);
        }
        avatar.update(actor, alpha, dt);
      }
      for (const [id, avatar] of avatars) {
        if (present.has(id)) continue;
        avatar.dispose();
        avatars.delete(id);
      }
    },
    get: (actorId) => avatars.get(actorId) ?? null,
    async preload() {},
  };
}
