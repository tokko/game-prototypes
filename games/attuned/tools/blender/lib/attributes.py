"""Custom vertex attributes of the wolf, _chest, _manet, _maneh, and _chest for the Magister (TECH.md 7.4)."""
import heapq

import bmesh
import numpy as np
from mathutils.kdtree import KDTree

from lib.mesh import card_rows, dominant_bones, islands, positions, vertex_uv

LIMBS = {
    'arm': ('UpperArm_', 'LowerArm_', 'Hand_', 'Index', 'Middle', 'Ring', 'Little', 'Thumb'),
    'leg': ('UpperLeg_', 'LowerLeg_', 'Foot_', 'Toes_'),
}
PARTY = {**LIMBS, 'upperChest': 'UpperChest', 'chest': 'Chest', 'hips': 'Hips', 'elbow': 'LowerArm_L', 'knee': 'LowerLeg_L'}
ASHEN = {'arm': ('upperarm_', 'lowerarm_', 'hand_', 'index', 'middle', 'ring', 'pinky', 'thumb'),
         'leg': ('thigh_', 'calf_', 'foot_', 'ball_', 'Cloak_'),
         'upperChest': 'spine_03', 'chest': 'spine_02', 'hips': 'pelvis', 'elbow': 'lowerarm_l', 'knee': 'calf_l'}
JOINT_VALUE = 0.70   # value at the elbow and at the knee; 1 at the claws
MANE_TIP = 0.92      # beyond 0.72, so mane tips keep the old coat during Afterglow


def tree_of(points):
    tree = KDTree(len(points))
    for i, p in enumerate(points):
        tree.insert(p, i)
    tree.balance()
    return tree


def write(obj, name, values):
    data = obj.data
    if name in data.attributes:
        data.attributes.remove(data.attributes[name])
    data.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(values, np.float32))


def limb_weight(obj, prefixes):
    index = {g.index for g in obj.vertex_groups if g.name.startswith(prefixes)}
    return np.array([sum(g.weight for g in v.groups if g.group in index) for v in obj.data.vertices])


def surface_distance(obj, rig, names):
    """Dijkstra over the edges from the upper chest. Loose shells (head, ruff, claws) hang on their nearest vertex."""
    co = positions(obj)
    bone = rig.data.bones[names['upperChest']]
    centre = np.array((bone.head_local + bone.tail_local) / 2)
    links = [[] for _ in co]
    for e in obj.data.edges:
        a, b = e.vertices
        d = float(np.linalg.norm(co[a] - co[b]))
        links[a].append((b, d))
        links[b].append((a, d))
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    shells = sorted(([v.index for v in s] for s in islands(bm)), key=len, reverse=True)
    bm.free()
    joined = list(shells[0])
    for shell in shells[1:]:
        tree = tree_of(co[joined])
        for i in shell:
            _, j, d = tree.find(co[i])
            links[i].append((joined[j], d))
            links[joined[j]].append((i, d))
        joined += shell
    dist = np.full(len(co), np.inf)
    heap = []
    for i, name in enumerate(dominant_bones(obj)):
        if name in (names['upperChest'], names['chest']):
            dist[i] = np.linalg.norm(co[i] - centre)
            heap.append((dist[i], i))
    heapq.heapify(heap)
    while heap:
        d, i = heapq.heappop(heap)
        if d > dist[i]:
            continue
        for j, step in links[i]:
            if d + step < dist[j]:
                dist[j] = d + step
                heapq.heappush(heap, (dist[j], j))
    return dist - dist.min(), links


def chest_values(obj, rig, names):
    """0 at the chest, JOINT_VALUE at elbows and knees, 1 at claws and toes: the front reaches all four together."""
    dist, links = surface_distance(obj, rig, names)
    co = positions(obj)
    bones = rig.data.bones

    def at_joint(name):
        near = np.linalg.norm(co - np.array(bones[name].head_local), axis=1)
        return dist[near < near.min() + 0.04].mean()

    arm, leg = (limb_weight(obj, names[k]) for k in ('arm', 'leg'))
    elbow, knee = at_joint(names['elbow']), at_joint(names['knee'])
    claw, toe = dist[arm > 0.9].max(), dist[leg > 0.9].max()
    on_arm = np.interp(dist, [0, elbow, claw], [0, JOINT_VALUE, 1])
    on_leg = np.interp(dist, [0, knee, toe], [0, JOINT_VALUE, 1])
    hip, shoulder = bones[names['hips']].head_local.z, bones[names['upperChest']].tail_local.z
    up = np.clip((co[:, 2] - hip) / (shoulder - hip), 0, 1)
    slope = JOINT_VALUE * (up / elbow + (1 - up) / knee)
    value = arm * on_arm + leg * on_leg + np.clip(1 - arm - leg, 0, 1) * np.minimum(dist * slope, JOINT_VALUE)
    for _ in range(6):
        value = np.array([(value[i] + sum(value[j] for j, _ in n)) / (1 + len(n)) for i, n in enumerate(links)])
    value -= value.min()
    return value / value.max()


class ChestField:
    """Looks up the values of the full body for any other mesh or level."""

    def __init__(self, body, rig, names=PARTY):
        self.values = chest_values(body, rig, names)
        self.tree = tree_of(positions(body))

    def sample(self, points):
        out = []
        for p in points:
            near = self.tree.find_n(p, 3)
            weights = [1 / (d + 1e-4) for _, _, d in near]
            out.append(sum(self.values[i] * w for (_, i, _), w in zip(near, weights)) / sum(weights))
        return np.array(out)


def mane_attributes(obj, heights):
    """Per vertex: 0 at a lock's root to 1 at its tip, the tier of the root, the root's position.

    Fur tufts on arms and legs count as body: their tip value is 0.
    """
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv = vertex_uv(bm)
    bones = dominant_bones(obj)
    tip, tier = np.zeros(len(bm.verts)), np.zeros(len(bm.verts))
    root = np.zeros((len(bm.verts), 3))
    low, high = heights
    limbs = LIMBS['arm'] + LIMBS['leg'] + ('Hips',)
    for card in islands(bm):
        lines = card_rows(card, uv)
        start = sum((v.co for v in lines[0]), lines[0][0].co * 0) / len(lines[0])
        level = min(4, max(0, int(5 * (start.z - low) / (high - low))))
        is_mane = not bones[lines[0][0].index].startswith(limbs)
        v0, v1 = uv[lines[0][0]].y, uv[lines[-1][0]].y
        for line in lines:
            for v in line:
                root[v.index] = start
                if is_mane:
                    tip[v.index] = (uv[v].y - v0) / (v1 - v0)
                    tier[v.index] = level
    bm.free()
    return tip, tier, root
