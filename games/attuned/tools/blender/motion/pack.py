"""Samples clips on a rig and writes <name>.clips.json and .bin (ARCHITECTURE.md 9.3, details in ../README.md)."""
import json

import numpy as np

from motion.keys import channels
from motion.quat import continuous, inv, mul, turn
from motion.solve import Solver

UPPER = ('spine', 'chest', 'upperChest', 'neck', 'head', 'jaw', 'ear', 'hood', 'shoulder', 'upperArm', 'lowerArm', 'hand',
         'index', 'middle', 'ring', 'little', 'thumb')


def clip(layer, keys, loop=False, rate=None, events=(), waves=(), extra=None, speed=None, floor=None):
    """keys: [(time, pose, ease)]; extra(t) may give whole channels, for feet that follow a rule.

    floor: nothing goes through the ground (solve.py). On for whole-body clips; off where the game lifts the origin.
    """
    return {'floor': layer == 'full' if floor is None else floor,
            'layer': layer, 'keys': keys, 'loop': loop, 'dur': keys[-1][0], 'events': events, 'waves': waves,
            'extra': extra, 'speed': speed, 'rate': rate or (15 if loop else 30)}


def solve(rig, c, at):
    ch = channels(c['keys'], at, c['loop'], c['waves'])
    if c['extra']:
        ch.update(c['extra'](at))
    solver = Solver(rig, ch, c['floor'])
    hips, world = solver.run()
    return hips, rig.local(world), solver


def write(path, kind, rig, clips, base):
    """base: name of the clip whose first frame the additive clips are measured from."""
    bones, tracks, table, blob, notes = [], {}, {}, bytearray(), []
    upper = {rig.bone(r) for r in rig.roles if r.startswith(UPPER)}
    reference = solve(rig, clips[base], np.zeros(1))[1] if base in clips else None

    for name, c in clips.items():
        frames = max(2, round(c['dur'] * c['rate']) + 1)
        at = np.linspace(0, c['dur'], frames)
        hips, local, solver = solve(rig, c, at)
        if c['loop']:   # the last frame is the first one again
            hips[-1] = hips[0]
            for q in local.values():
                q[-1] = q[0]
        if solver.short:
            notes.append(f'{name}: out of reach by {solver.short} m')
        masked = c['layer'] in ('upper', 'add')
        rows = []
        for i in sorted(local):
            q = local[i]
            if masked and i not in upper:
                continue
            still = rig.local_q[i]
            if c['layer'] == 'add':
                q, still = mul(inv(reference[i][0]), q), np.array([0, 0, 0, 1.0])
            off = 2 * np.degrees(np.arccos(np.clip(np.abs((q * still).sum(-1)), 0, 1))).max()
            if off < 0.5 and c['layer'] != 'upper':
                continue
            if i not in tracks:
                tracks[i] = len(bones)
                bones.append(rig.names[i])
            rows.append((tracks[i], continuous(q)))
        start = len(blob)
        if not masked:
            parent = rig.parent[rig.bone('hips')]
            back = inv(rig.rest_q[parent])
            blob += (turn(back, hips - rig.rest_p[parent])).astype('<f4').tobytes()
        for _, q in rows:
            blob += np.round(q * 32767).astype('<i2').tobytes()
        blob += b'\0' * (-len(blob) % 4)
        table[name] = {'dur': round(c['dur'], 4), 'loop': c['loop'], 'layer': c['layer'],
                       **({'speed': round(c['speed'], 3)} if c['speed'] else {}), 'frames': frames, 'offset': start,
                       'tracks': [r[0] for r in rows], 'hips': not masked,
                       'events': [{'t': round(t, 4), 'name': n} for t, n in c['events']]}
    roles = {r: n for r, n in rig.roles.items() if not r.startswith(('index', 'middle', 'ring', 'little', 'thumb'))}
    text = {'kind': kind, 'rate': 30, 'hipsRest': [round(float(v), 5) for v in rig.local_p[rig.bone('hips')]],
            'bones': bones, 'roles': roles, 'clips': table}
    with open(path + '.clips.json', 'w', encoding='utf8') as file:
        json.dump(text, file, separators=(',', ':'))
    with open(path + '.clips.bin', 'wb') as file:
        file.write(blob)
    return notes, len(blob)
