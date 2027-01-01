"""Builds characters. Run with the system Python (numpy, scipy, Pillow); it calls Blender for the meshes.

python tools/blender/build.py --kind wolf [--steps model,clips]
"""
import argparse
import importlib
import subprocess
import sys

import numpy as np

import ashen_paint
import coat
import party_pack
from ashen_kinds import ASHEN, OUTLINE, SHARED
from party_kinds import PARTY
from motion.pack import write
from motion.quat import turn
from motion.rig import Rig, party_roles, ual_roles
from paths import BLENDER, CHARS, ENEMIES, HERE, WORK, work


def blender(script, *args):
    command = [BLENDER, '-b', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1',
               '-P', f'{HERE}/{script}', '--', *args]
    done = subprocess.run(command, capture_output=True, text=True)
    lines = [line for line in done.stdout.splitlines() if line.startswith(('LEVEL', 'Error', 'Traceback'))]
    print('\n'.join(lines))
    if done.returncode:
        sys.exit(done.stdout[-3000:] + done.stderr[-3000:])


def model(kind):
    raw = work('raw', kind, 'x')[:-2]
    if kind in ASHEN:
        blender('ashen_model.py', kind, raw)
        ashen_paint.pack(kind, raw)
        return
    blender('party_model.py', kind, raw)
    party_pack.pack(kind, raw)
    if PARTY[kind]['coat']:
        coat.build(raw)
    if kind == 'naga':
        blender('naga_tail.py', f'{CHARS}/naga.tail.json')


def held(kinds):
    """What these types hold, as the solver wants it: the outline of each weapon, seen from the wrist at rest."""
    out = {'L': [], 'R': []}
    for kind in kinds:
        rig = Rig(f'{ENEMIES}/{kind}.E0.glb', ual_roles(), {})
        for socket, node in ASHEN[kind]['weapons'].items():
            at = rig.index[socket]
            side = 'L' if rig.rest_p[at][0] > 0 else 'R'
            out[side] += [rig.rest_p[at] + turn(rig.rest_q[at], p) - rig.rest(f'hand{side}') for p in OUTLINE[node]]
    return out


def shaft(kind):
    """Where a shaft lies in both hands, seen from the wrists at rest."""
    rig = Rig(f'{ENEMIES}/{kind}.E0.glb', ual_roles(), {})
    right, left = rig.index['Weapon'], rig.index['Shield']
    return {'R': rig.rest_p[right] - rig.rest('handR'), 'L': rig.rest_p[left] - rig.rest('handL'),
            'way': turn(rig.rest_q[right], np.array([0, 1.0, 0]))}


def clips(kind):
    """`ashen` are the clips all Ashen share, made on the Reaver's skeleton."""
    table = importlib.import_module(f'motion.clips.{kind}').clips()
    if kind in PARTY:
        target, model, options = f'{CHARS}/{kind}', f'{CHARS}/{kind}.L0.glb', PARTY[kind]['motion']
        roles = party_roles()
    else:
        body = 'reaver' if kind == 'ashen' else kind
        target, model, roles = f'{ENEMIES}/{kind}', f'{ENEMIES}/{body}.E0.glb', ual_roles()
        options = {'held': held(SHARED if kind == 'ashen' else [kind]), 'shaft': shaft(body)}
        if kind != 'ashen':   # their cloaks hang from different bones
            roles |= {'cloak1': 'Cloak_1', 'cloak2': 'Cloak_2'}
    notes, size = write(target, kind, Rig(model, roles, options), table, base='idle')
    print(f'{kind}: {len(table)} clips, {size} bytes', *notes, sep='\n  ')


def weapons(_):
    raw = work('raw', 'weapons', 'x')[:-2]
    blender('weapons_model.py', raw)
    ashen_paint.pack_weapons(raw)


STEPS = {'model': model, 'clips': clips, 'weapons': weapons}

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--kind', required=True)
    parser.add_argument('--steps', default='model')
    options = parser.parse_args()
    print('working directory', WORK)
    for step in options.steps.split(','):
        STEPS[step](options.kind)
