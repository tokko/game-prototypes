"""For those whose stance has channels that the shared tables know nothing of, first of all a second hand on the shaft."""
from motion.keys import pose


def loose(stand, names=('haft',)):
    """The stance without the second hand on the shaft (or the channels in `names`), for tables that move the hands one by one."""
    return {k: v for k, v in stand.items() if k not in names}


def keep_hold(made, stand, names=('haft',)):
    """Puts those channels back wherever the shared tables stand as he does."""
    def join(p):
        same = all(p.get(k) == stand[k] for k in ('handL', 'handR', 'aimR')) and not p.get('gwL')
        return pose(p, **{k: stand[k] for k in names}) if same else p
    return {name: let_go({**c, 'keys': [(t, join(p), *ease) for t, p, *ease in c['keys']]}) for name, c in made.items()}


def let_go(c, until=0.2):
    """A left hand that is thrown off the shaft opens in front of the chest first: the straight way out is through it."""
    keys = c['keys']
    if 'haft' not in keys[0][1] or 'haft' in keys[1][1]:
        return c
    late = [(t, p if t > until else {k: v for k, v in p.items() if k != 'handL'}, *ease) for t, p, *ease in keys[1:]]
    way = [(0.035, {'part': 1, 'haft': None}), (0.06, {'part': 1, 'handL': (-0.10, -0.35, 0.82)}), (0.13, {'part': 1, 'handL': (0.54, -0.04, 0.74)})]
    return {**c, 'keys': [keys[0], *sorted(late + way, key=lambda k: k[0])]}
