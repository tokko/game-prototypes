"""A skeleton read from a GLB: names, parents, rest pose, and which bone plays which role."""
import numpy as np

from lib.glb import Glb
from motion.quat import inv, mul, turn, unit

FINGERS = ['index', 'middle', 'ring', 'little', 'thumb']


class Rig:
    def __init__(self, path, roles, options):
        nodes = Glb(path).json['nodes']
        parent_of = {c: i for i, n in enumerate(nodes) for c in n.get('children', ())}
        bones = {j for s in Glb(path).json['skins'] for j in s['joints']}
        order = []

        def visit(i):
            if i in bones:
                order.append(i)
            for c in nodes[i].get('children', ()):
                visit(c)

        for i in range(len(nodes)):
            if i not in parent_of:
                visit(i)
        self.names = [nodes[i]['name'] for i in order]
        self.index = {n: i for i, n in enumerate(self.names)}
        at = {node: i for i, node in enumerate(order)}
        self.parent = [at.get(parent_of.get(i), -1) for i in order]
        self.local_q = np.array([nodes[i].get('rotation', (0, 0, 0, 1)) for i in order], float)
        self.local_p = np.array([nodes[i].get('translation', (0, 0, 0)) for i in order], float)
        self.rest_q, self.rest_p = self.local_q.copy(), self.local_p.copy()
        for i, p in enumerate(self.parent):
            if p >= 0:
                self.rest_q[i] = mul(self.rest_q[p], self.local_q[i])
                self.rest_p[i] = self.rest_p[p] + turn(self.rest_q[p], self.local_p[i])
        self.roles = {role: name for role, name in roles.items() if name in self.index}
        self.options = options
        self.height = self.rest('hips')[1]

    def bone(self, role):
        return self.index[self.roles[role]]

    def rest(self, role):
        return self.rest_p[self.bone(role)]

    def step(self, a, b):
        """Rest direction and distance from one joint to the next."""
        d = self.rest(b) - self.rest(a)
        return unit(d), np.linalg.norm(d)

    def local(self, world):
        """{bone index: rotation of the bone against its rest, in model space} to {bone index: local rotation}."""
        out = {}
        for i, d in world.items():
            p = self.parent[i]
            up = p
            while up >= 0 and up not in world:
                up = self.parent[up]
            parent = mul(world[up], self.rest_q[p]) if up >= 0 else self.rest_q[p] if p >= 0 else np.array([0, 0, 0, 1.0])
            out[i] = mul(inv(parent), mul(d, self.rest_q[i]))
        return out


def finger_roles(pattern):
    """pattern('index', 2, 'L') gives the name of a finger bone."""
    return {f'{f}{n}{s}': pattern(f, n, s) for f in FINGERS for n in (1, 2, 3) for s in 'LR'}


def party_roles():
    roles = {r: r[0].upper() + r[1:] for r in ('hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'jaw')}
    for s in 'LR':
        for r in ('shoulder', 'upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot', 'toes', 'ear', 'hood'):
            roles[r + s] = f'{r[0].upper()}{r[1:]}_{s}'
    roles.update(finger_roles(lambda f, n, s: f'{f.capitalize()}{n}_{s}'))
    return roles


def ual_roles():
    roles = {'hips': 'pelvis', 'spine': 'spine_01', 'chest': 'spine_02', 'upperChest': 'spine_03', 'neck': 'neck_01',
             'head': 'Head'}
    names = {'shoulder': 'clavicle', 'upperArm': 'upperarm', 'lowerArm': 'lowerarm', 'hand': 'hand',
             'upperLeg': 'thigh', 'lowerLeg': 'calf', 'foot': 'foot', 'toes': 'ball'}
    for s in 'LR':
        roles.update({r + s: f'{n}_{s.lower()}' for r, n in names.items()})
    finger = {'little': 'pinky'}
    roles.update(finger_roles(lambda f, n, s: f'{finger.get(f, f)}_{n:02d}_{s.lower()}'))
    return roles
