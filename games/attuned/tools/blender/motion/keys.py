"""Pose tables over time. A clip is a list of (time, pose, ease); a pose names only the channels it sets.

`el`, `palm`, `aim` and `haft` are optional: a key without them returns to the automatic elbow and to `wr`.
A key with `part` only adds a few channels to its neighbours: optional ones it leaves out go on, None lets one go.

Channels (lengths in hip heights `H`, arm lengths `A`; angles in degrees; x is outwards, so left and right mirror):
  hips  [left, up, forward] H      turn [pitch, yaw, roll] of the hips      tumble  extra pitch, may pass 180
  spine [pitch, yaw, roll] over three joints, against the hips
  head  [pitch, yaw, roll] in the room: 0 looks ahead whatever the body does
  follow  0: head level and arms in a frame that only turns with the chest; 1: both follow the chest (lying, tumbling)
  sh_   [up, forward] of the shoulder, on top of what the arm asks for
  hand_ [out, up, forward] A from the shoulder, in the frame above                el_ where the elbow points, or left out
  gnd_  [out, up, forward] in metres in the room, for a hand on the ground or on a line; used as far as `gw_` is 1
  wr_   [bend, twist, side]: towards the palm, palm down, towards the thumb; 0 has the thumb on top of a level forearm
  palm_ where the palm faces, in the frame above, instead of the twist             aim_ direction of a held shaft, in the room;
        with both the shaft goes along `aim` and `palm` turns the hand around it
  haft  the left hand holds the shaft in the right one, so many metres further up it (negative: towards its foot)
  grip_ 0 open to 1 fist           spread_ 0 to 1
  foot_ [out, up, forward] H from the rest place     ft_ [heel up, yaw out, roll]     kn_ how far the knee points out
  kneel_ 1 for a knee on the ground
  leg_  [out, up, forward] in leg lengths from the hip joint, in the frame of the hips; used as far as `air` is 1
  jaw   opening            ears  [back, out]           hood  1 spread, 0 as modelled, -1 flat along the neck
  trail degrees a cloak or a coat tail streams out behind, clear of the legs

Ease of the way INTO a key: flow (smooth through the keys), in, in3, out, out3, io, lin, back (overshoot), hold.
"""
import numpy as np

DEFAULTS = {
    'hips': (0, 0, 0), 'turn': (0, 0, 0), 'tumble': 0, 'spine': (0, 0, 0), 'head': (0, 0, 0), 'follow': 0,
    'sh': (0, 0), 'hand': (0.25, -0.9, 0.1), 'wr': (0, 0, 0), 'grip': 0.35, 'spread': 0, 'gw': 0,
    'foot': (0, 0, 0), 'ft': (0, 0, 0), 'kn': 0.15, 'kneel': 0, 'leg': (0.1, -0.95, 0), 'air': 0, 'jaw': 0, 'ears': (0, 0), 'hood': 0, 'trail': 0,
}
SIDED = ('sh', 'hand', 'el', 'wr', 'aim', 'palm', 'gnd', 'gw', 'grip', 'spread', 'foot', 'ft', 'kn', 'kneel', 'leg')
OPTIONAL = ('el', 'palm', 'aim', 'haft')
LAG = {'wr': 0.018, 'palm': 0.012, 'aim': 0.012, 'grip': 0.03, 'head': 0.02, 'ears': 0.05, 'hood': 0.03}

EASES = {
    'lin': lambda u: u,
    'in': lambda u: u ** 2, 'in3': lambda u: u ** 3,
    'out': lambda u: 1 - (1 - u) ** 2, 'out3': lambda u: 1 - (1 - u) ** 3.2,
    'io': lambda u: u * u * (3 - 2 * u),
    'back': lambda u: 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2,
    'hold': lambda u: np.where(u >= 1, 1.0, 0.0),
}


def sides(pose):
    """`hand` stands for both sides, `handL` for one."""
    out = {}
    for name, value in pose.items():
        for key in ((name + 'L', name + 'R') if name in SIDED else (name,)):
            if name in SIDED or key not in out or name[-1] in 'LR':
                out[key] = value
    for name, value in pose.items():
        if name not in SIDED:
            out[name] = value
    return out


def pose(*parts, **channels):
    """Joins poses; later ones win. Single channels can be given by name. A stance starts from DEFAULTS."""
    out = {}
    for part in (*parts, channels):
        out.update(sides(part))
    return out


def mirror(p):
    """The same pose for the other side."""
    out = {}
    for name, value in sides(p).items():
        if name[-1] in 'LR' and name[:-1] in SIDED:
            out[name[:-1] + ('R' if name[-1] == 'L' else 'L')] = value
        elif name in ('turn', 'spine', 'head'):
            out[name] = (value[0], -value[1], -value[2])
        elif name == 'hips':
            out[name] = (-value[0], value[1], value[2])
        else:
            out[name] = value
    return out


def base_name(channel):
    return channel[:-1] if channel[-1] in 'LR' and channel[:-1] in SIDED else channel


def tangents(t, v, stops):
    """Slopes for smooth keys that never overshoot (Fritsch and Carlson), flat at stops."""
    d = np.diff(v, axis=0) / np.diff(t)[:, None]
    m = np.zeros_like(v)
    for i in range(1, len(t) - 1):
        a, b = d[i - 1], d[i]
        h0, h1 = t[i] - t[i - 1], t[i + 1] - t[i]
        w0, w1 = 2 * h1 + h0, h1 + 2 * h0
        same = a * b > 0
        safe = np.where(same, w0 / np.where(same, a, 1) + w1 / np.where(same, b, 1), 1)
        m[i] = np.where(same & ~stops[i], (w0 + w1) / safe, 0)
    return m


def curve(keys, at, loop, dur):
    """keys: [(t, value, ease)] of one channel."""
    keys = sorted(keys, key=lambda k: k[0])
    if loop:
        before = [(k[0] - dur, *k[1:]) for k in keys if k[0] < dur]
        after = [(k[0] + dur, *k[1:]) for k in keys if k[0] > 0]
        keys = before + [k for k in keys if k[0] < dur or not any(o[0] == 0 for o in keys)] + \
            [k for k in after if k[0] >= dur]
        if not any(abs(k[0] - dur) < 1e-9 for k in keys):
            first = next((k for k in keys if k[0] == 0), None)
            if first:
                keys.append((dur, *first[1:]))
        keys = sorted({k[0]: k for k in keys}.values(), key=lambda k: k[0])
    t = np.array([k[0] for k in keys])
    v = np.array([np.atleast_1d(k[1]) for k in keys], float)
    if len(t) == 1:
        return np.repeat(v, len(at), 0)
    eases = [k[2] for k in keys]
    stops = [eases[i] != 'flow' or (i + 1 < len(eases) and eases[i + 1] != 'flow') for i in range(len(eases))]
    m = tangents(t, v, stops)
    at = np.clip(at, t[0], t[-1])
    i = np.clip(np.searchsorted(t, at, 'right') - 1, 0, len(t) - 2)
    h = t[i + 1] - t[i]
    u = ((at - t[i]) / h)
    out = np.empty((len(at), v.shape[1]))
    for n, (k, w) in enumerate(zip(i, u)):
        ease = eases[k + 1]
        if ease == 'flow':
            w2, w3 = w * w, w ** 3
            out[n] = ((2 * w3 - 3 * w2 + 1) * v[k] + (w3 - 2 * w2 + w) * h[n] * m[k]
                      + (3 * w2 - 2 * w3) * v[k + 1] + (w3 - w2) * h[n] * m[k + 1])
        else:
            out[n] = v[k] + (v[k + 1] - v[k]) * EASES[ease](w)
    return out


def split_reach(v):
    v = np.asarray(v, float)
    length = np.linalg.norm(v)
    return (*(v / max(length, 1e-6)), length)


def channels(keys, at, loop=False, waves=()):
    """Samples a pose table. Returns {channel: array over time}; `aim` channels only where a key sets them.

    waves: (channel, component, amplitude, turns per loop, phase 0 to 1) added on top, for breathing and sway.
    """
    dur = keys[-1][0]
    keys = [(k[0], sides(k[1]), k[2] if len(k) > 2 else 'flow') for k in keys]
    named = {name for _, p, _ in keys for name in p} - {'part'}
    wanted = {name: DEFAULTS[name] for name in DEFAULTS if name not in SIDED}
    wanted.update({name + s: DEFAULTS[name] for name in SIDED if name in DEFAULTS for s in 'LR'})
    out = {}
    for name in sorted(named | set(wanted)):
        base = base_name(name)
        found = [(t, p[name], e) for t, p, e in keys if p.get(name) is not None] or [(0, wanted[name], 'flow')]
        moment = at - LAG.get(base, 0)
        if base in ('hand', 'leg'):
            found = [(t, split_reach(v), e) for t, v, e in found]
        value = curve(found, moment if loop else np.maximum(moment, 0), loop, dur)
        if base in ('hand', 'leg'):
            way = value[:, :3] / np.linalg.norm(value[:, :3], axis=1, keepdims=True)
            value = way * value[:, 3:]
        out[name] = value
        if base in OPTIONAL:
            weight = [(t, float(p.get(name) is not None), e) for t, p, e in keys if name in p or 'part' not in p]
            out[name + '_on'] = curve(weight, moment if loop else np.maximum(moment, 0), loop, dur)
    for name, part, amount, turns, phase in waves:
        both = [name + 'L', name + 'R'] if name in SIDED else [name]
        for key in both:
            out[key] = out[key].copy()
            out[key][:, part] += amount * np.sin(2 * np.pi * (turns * at / dur + phase))
    return {k: v[:, 0] if v.shape[1] == 1 else v for k, v in out.items()}
