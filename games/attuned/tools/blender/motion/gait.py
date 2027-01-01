"""Feet of a walk or run. In stance a foot moves back at exactly the speed of the ground, so it cannot slide."""
import numpy as np

from motion.keys import curve, mirror, pose


def feet(dur, speed, height, duty, front=0.4, out=0.0, lift=0.22, kick=0.35, heel=(-6, 48, 74, 10), toe_out=4):
    """Returns extra(t) for pack.clip. The left foot lands at t = 0, the right one half a cycle later.

    duty: share of the cycle on the ground      front: share of the ground travel that lies ahead of the hips
    out: side offset in hip heights             lift: how high the foot swings, in hip heights
    kick: how far it trails after leaving       heel: heel angle at landing, leaving, highest, before landing
    """
    travel = speed * dur * duty / height
    ahead, behind = travel * front, -travel * (1 - front)
    drift = -speed * dur * (1 - duty) / height    # speed of the ground per swing

    def one(phase):
        phase = phase % 1
        stance = phase < duty
        s = np.clip(phase / duty, 0, 1)
        u = np.clip((phase - duty) / (1 - duty), 0, 1)
        z_swing = ((2 * u ** 3 - 3 * u ** 2 + 1) * behind + (u ** 3 - 2 * u ** 2 + u) * drift * kick
                   + (3 * u ** 2 - 2 * u ** 3) * ahead + (u ** 3 - u ** 2) * drift * 0.25)
        z = np.where(stance, ahead + (behind - ahead) * s, z_swing)
        y = np.where(stance, 0, lift * np.sin(np.pi * u ** 0.85) ** 1.2)
        land, leave, top, late = heel
        pitch = np.where(stance,
                         curve([(0, land, 'flow'), (0.16, 0, 'flow'), (0.5, 4, 'flow'), (1, leave, 'in')], s, False, 1)[:, 0],
                         curve([(0, leave, 'flow'), (0.28, top, 'flow'), (0.8, late, 'flow'), (1, land, 'flow')], u, False, 1)[:, 0])
        still = np.zeros_like(y)
        return np.stack([still + out, y, z], -1), np.stack([pitch, still + toe_out, still], -1)

    def extra(t):
        (left, turn_left), (right, turn_right) = one(t / dur), one(t / dur + 0.5)
        return {'footL': left, 'footR': right, 'ftL': turn_left, 'ftR': turn_right}
    return extra


def cycle(dur, contact, down, passing, flight):
    """Keys of one loop from four poses of its left half; the right half is their mirror image."""
    half = [(0, contact), (0.12, down), (0.25, passing), (0.38, flight)]
    keys = [(s * dur, pose(p)) for s, p in half] + [((0.5 + s) * dur, mirror(p)) for s, p in half]
    return keys + [(dur, pose(contact))]
