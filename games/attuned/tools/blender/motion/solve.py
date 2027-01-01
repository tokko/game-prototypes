"""Turns pose channels (keys.py) into bone rotations on any two-armed rig.

Rotations are held as D: the turn of a bone against its rest pose, in the space of the model. A child that does
not move against its parent has the same D as the parent.

With `floor` nothing goes through the ground: where a sole, a hand or a held weapon would, the foot or the hand is
lifted by as much and the limb is solved again. The poses still decide how it looks; this only keeps them honest
between two keys and on a rig of other proportions. The rig's options say what touches the ground first:
  sole  how far behind the ankle and ahead of the ball the sole reaches, in metres; `paw` how far behind the ball,
        for a foot that stands on its toes alone
  tip   length of the last finger bone with its claw          elbow  half the thickness of the arm there
  held  {'L': [offset from the wrist at rest], 'R': ...} of the outermost points of a weapon
Where the right hand can hold a shaft: shaft  {'L': offset of the grip from the wrist at rest, 'R': the same, 'way': its direction}
"""
import numpy as np

from motion.quat import about, blend, euler, frame, inv, mul, slerp, turn, unit
from motion.rig import FINGERS

X, Y, Z = np.eye(3)
SPREAD = {'index': 7, 'middle': 1, 'ring': -4, 'little': -10}
OPEN = {'human': (6, 16, 26), 'claw': (-8, 34, 70)}
FIST = (72, 160, 235)
SPINE = (('spine', 0.3), ('chest', 0.35), ('upperChest', 0.35))
LIFTS = 5       # rounds of lifting; each one turns the limb a little, so the next one starts from a better place
SOFT = 0.03     # metres a fingertip may press into the ground


def dot(a, b):
    return (a * b).sum(-1, keepdims=True)


def square(v, axis):
    """The part of v that is square to the axis, as a unit vector."""
    return unit(v - dot(v, axis) * axis)


def two_bones(start, target, pole, a, b):
    """Directions of both bones and the hinge between them, the joint pushed towards the pole."""
    way = target - start
    far = np.linalg.norm(way, axis=-1, keepdims=True)
    line = way / np.maximum(far, 1e-6)
    d = np.clip(far, abs(a - b) * 1.05, (a + b) * 0.995)
    side = square(pole, line)
    cos = np.clip((a * a + d * d - b * b) / (2 * a * d), -1, 1)
    joint = start + line * cos * a + side * np.sqrt(1 - cos * cos) * a
    end = start + line * d
    return unit(joint - start), unit(end - joint), unit(np.cross(side, line)), joint, end, far - d


def rest_hinge(start, joint, end, pole):
    line = unit(end - start)
    off = joint - start - np.dot(joint - start, line) * line
    if np.linalg.norm(off) < 0.03 * np.linalg.norm(end - start):
        off = square(pole, line)
    return unit(np.cross(unit(off), line))


def limit(q, degrees):
    """The same rotation, but no larger than this."""
    q = np.where(q[..., 3:] < 0, -q, q)
    angle = 2 * np.degrees(np.arccos(np.clip(q[..., 3], -1, 1)))
    return slerp(np.array([0, 0, 0, 1.0]), q, np.minimum(1, degrees / np.maximum(angle, 1e-6)))


def smooth(a, b, v):
    u = np.clip((v - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def forearm_share(twist):
    """How much of the hand's turn the forearm takes: half, but nothing at 180 degrees, where left and right meet."""
    size = np.abs(twist)
    return np.sign(twist) * np.where(size < 150, size / 2, (180 - size) * 2.5)


class Solver:
    def __init__(self, rig, ch, floor=False):
        self.rig, self.ch, self.floor = rig, ch, floor
        self.n = len(ch['hips'])
        self.D, self.P = {}, {}
        self.short = {}

    def child(self, role, parent):
        """Position of a joint that hangs on a solved bone."""
        self.P[role] = self.P[parent] + turn(self.D[parent], self.rig.rest(role) - self.rig.rest(parent))
        return self.P[role]

    def below(self, points, depth=0.0):
        """How far the lowest point is under the ground: [(joint, offset from it at rest)]."""
        low = np.min([self.P[role][:, 1] + turn(self.D[role], offset)[:, 1] for role, offset in points], 0)
        return np.maximum(0, -depth - low)

    def run(self):
        rig, ch = self.rig, self.ch
        self.P['hips'] = rig.rest('hips') + ch['hips'] * rig.height
        self.D['hips'] = mul(about(X, ch['tumble']), euler(ch['turn']))
        parent = 'hips'
        for role, share in SPINE:
            self.child(role, parent)
            self.D[role] = mul(self.D[parent], euler(ch['spine'] * share))
            parent = role
        self.head()
        # Arms aim in a frame that turns with the chest but stays upright, unless the pose follows the chest.
        chest = self.D['upperChest']
        left = turn(chest, X)   # not its forward axis, which says nothing when the chest looks at the ground
        upright = about(Y, np.degrees(np.arctan2(-left[:, 2], left[:, 0])))
        self.reach = slerp(upright, chest, ch['follow'])
        for side, name in ((-1, 'R'), (1, 'L')) if 'haft' in ch else ((1, 'L'), (-1, 'R')):
            self.arm(side, name)
            if f'upperLeg{name}' in rig.roles:
                self.leg(side, name)
        if 'cloak1' in rig.roles:
            self.cloak()
        return self.P['hips'], {rig.bone(role): d for role, d in self.D.items() if role in rig.roles}

    def cloak(self):
        """Cloth on a bowed back falls towards the ground; under a lying body it stays where it is."""
        rig = self.rig
        hung = next(role for role in ('upperChest', 'hips') if rig.bone(role) == rig.parent[rig.bone('cloak1')])
        above = self.D[hung]
        upright = smooth(0.3, 0.75, turn(above, Y)[:, 1])
        plumb = mul(above, between(np.broadcast_to(Y, (self.n, 3)), turn(inv(above), Y)))
        for role, share, out in (('cloak1', 0.2, 0.7), ('cloak2', 0.55, 1)):
            self.D[role] = mul(slerp(above, plumb, upright * share), about(X, self.ch['trail'] * out))

    def head(self):
        ch, chest = self.ch, self.D['upperChest']
        look = euler(ch['head'])
        want = slerp(look, mul(chest, look), ch['follow'])
        bend = limit(mul(inv(chest), want), 80)
        self.D['neck'] = mul(chest, slerp(np.array([0, 0, 0, 1.0]), bend, np.full(self.n, 0.45)))
        self.D['head'] = mul(chest, bend)
        if 'jaw' in self.rig.roles:
            self.D['jaw'] = mul(self.D['head'], about(X, ch['jaw'] * 34))
        for side, name in ((1, 'L'), (-1, 'R')):
            if 'ear' + name in self.rig.roles:
                ears = ch['ears']
                self.D['ear' + name] = mul(self.D['head'], mul(about(Z, -side * ears[:, 1]), about(X, -ears[:, 0])))
            if 'hood' + name in self.rig.roles:
                hood = ch['hood']
                self.D['hood' + name] = mul(self.D['neck'], about(Y, -side * np.where(hood > 0, 28, 44) * hood))

    def arm(self, side, s):
        rig, ch, chest = self.rig, self.ch, self.D['upperChest']
        flip = np.array([side, 1, 1.0])
        hand = ch['hand' + s]
        # The collar bone gives way to where the hand goes: up with a raised arm, forward with a reach.
        up = ch['sh' + s][:, 0] + 26 * smooth(-0.1, 0.95, hand[:, 1])
        ahead = ch['sh' + s][:, 1] + 16 * smooth(0.35, 1.0, hand[:, 2]) - 14 * smooth(0.2, 0.9, -hand[:, 2]) \
            + 14 * smooth(0.1, 0.6, -hand[:, 0])
        self.child('shoulder' + s, 'upperChest')
        self.D['shoulder' + s] = mul(chest, mul(about(Z, side * up), about(Y, -side * ahead)))
        start = self.child('upperArm' + s, 'shoulder' + s)
        (u0, a), (l0, b) = rig.step('upperArm' + s, 'lowerArm' + s), rig.step('lowerArm' + s, 'hand' + s)
        target = start + turn(self.reach, hand * flip) * (a + b)
        if ('gnd' + s) in ch:
            target = target + (ch['gnd' + s] * flip - target) * ch['gw' + s][:, None]
        joined = self.join_shaft() if s == 'L' and 'haft' in ch else None
        high = smooth(-0.2, 0.7, hand[:, 1])[:, None]
        pole = np.array([0.45, -0.6, -0.7]) * (1 - high) + np.array([0.9, -0.2, 0.2]) * high
        if ('el' + s) in ch:
            pole = pole + (unit(ch['el' + s]) - pole) * ch[f'el{s}_on'][:, None]
        pole = unit(turn(self.reach, pole * flip))
        hinge0 = rest_hinge(*(rig.rest(r + s) for r in ('upperArm', 'lowerArm', 'hand')), -Z)
        for _ in range(LIFTS if self.floor or joined else 1):
            u, l, hinge, _, _, short = two_bones(start, target, pole, a, b)
            self.D['upperArm' + s] = mul(frame(u, hinge), inv(frame(u0, hinge0)))
            lower = mul(frame(l, hinge), inv(frame(l0, hinge0)))
            self.hand(side, s, l, l0, hinge, lower)
            if self.floor:
                self.child('lowerArm' + s, 'upperArm' + s)
                elbow = self.below([('lowerArm' + s, np.zeros(3))], -rig.options.get('elbow', 0.05))
                pole = pole + 8 * elbow[:, None] * Y    # an elbow first turns up, and only then takes the hand along
                target = target + np.max([self.hand_below(s), self.held_below(s), elbow / 2], 0)[:, None] * Y
            if joined:
                place, share = joined
                target = target + (place - self.P['handL'] - turn(self.D['handL'], rig.options['shaft']['L'])) * share
        self.note('hand' + s, short)

    def join_shaft(self):
        """Where the left hand grips the shaft that the right one holds, and how much it does."""
        rig, ch, q = self.rig, self.ch, self.D['handR']
        shaft, share = turn(q, rig.options['shaft']['way']), 1 - (1 - np.clip(ch['haft_on'], 0, 1)[:, None]) ** (1 / LIFTS)  # taken in LIFTS rounds
        place = self.P['handR'] + turn(q, rig.options['shaft']['R']) + shaft * ch['haft'][:, None]
        own = ch.get('aimL_on', np.zeros(self.n))
        on = ch['haft_on'][:, None]
        ch['aimL'] = shaft if 'aimL' not in ch else unit(ch['aimL'] * (1 - on) + shaft * on)
        ch['aimL_on'] = np.maximum(own, ch['haft_on'])
        return place, share

    def hand_below(self, s):
        points, tip = [], self.rig.options.get('tip', 0.06)
        for finger in FINGERS:
            for i in range(3):
                role = f'{finger}{i + 1}{s}'
                self.child(role, f'{finger}{i}{s}' if i else 'hand' + s)
                points.append((role, np.zeros(3)))
            points.append((role, turn(self.rig.rest_q[self.rig.bone(role)], Y) * tip))
        return self.below(points, SOFT)

    def held_below(self, s):
        points = self.rig.options.get('held', {}).get(s)
        return self.below([('hand' + s, p) for p in points]) if points else np.zeros(self.n)

    def hand(self, side, s, l, l0, hinge, lower):
        rig, ch = self.rig, self.ch
        f0 = unit(rig.rest('middle1' + s) - rig.rest('hand' + s))
        t0 = square(rig.rest('index1' + s) - rig.rest('little1' + s), f0)
        n0 = side * np.cross(f0, t0)
        flip = np.array([side, 1, 1.0])
        bend, twist, tilt = np.moveaxis(ch['wr' + s], -1, 0)
        free = turn(about(l, side * twist), side * hinge)
        q = frame(l, free)
        if ('palm' + s) in ch:
            palm = unit(turn(self.reach, ch['palm' + s] * flip))
            hint = turn(self.reach, Y)
            f = square(l + 0.3 * hint * smooth(0.6, 0.95, np.abs(dot(l, palm))), palm)
            f = turn(limit(between(l, f), 80), l)
            q = blend(q, frame(f, palm), ch[f'palm{s}_on'])
        if ('aim' + s) in ch:
            shaft = unit(ch['aim' + s] * flip)
            f = turn(limit(between(l, square(l + 0.001 * free, shaft)), 58), l)
            held = frame(f, side * np.cross(f, square(shaft, f)))
            if ('palm' + s) in ch:   # both: the shaft comes first, the palm says how the hand is turned around it
                n = square(palm, shaft)
                held = blend(held, frame(side * np.cross(shaft, n), n), ch[f'palm{s}_on'])
            q = blend(q, held, ch[f'aim{s}_on'])
        # Bending at the wrist, then towards the thumb; in the frame of the hand X points along the fingers, Y out of the palm.
        q = mul(q, mul(about(Z, bend), about(Y, side * tilt)))
        f, n = turn(q, X), turn(q, Y)
        hand = mul(q, inv(frame(f0, n0)))
        # Part of the turn of the hand happens along the forearm, or the wrist wrings like a cloth.
        rel = mul(inv(lower), hand)
        twist = 2 * np.degrees(np.arctan2((rel[:, :3] * l0).sum(-1), rel[:, 3]))
        self.D['lowerArm' + s] = mul(lower, about(l0, forearm_share((twist + 180) % 360 - 180)))
        self.D['hand' + s] = hand
        self.child('lowerArm' + s, 'upperArm' + s)
        self.child('hand' + s, 'lowerArm' + s)
        self.fingers(side, s, f, n, f0, n0)

    def fingers(self, side, s, f, n, f0, n0):
        rig, ch = self.rig, self.ch
        grip, spread = ch['grip' + s], ch['spread' + s]
        start = OPEN[rig.options.get('fingers', 'human')]
        hinge, hinge0 = np.cross(f, n), np.cross(f0, n0)
        for finger, angle in SPREAD.items():
            fan = side * -angle * (0.35 + 1.5 * spread) * (1 - 0.8 * grip)
            for i in range(3):
                role = f'{finger}{i + 1}{s}'
                following = f'{finger}{i + 2}{s}'
                d0 = rig.step(role, following)[0] if i < 2 else turn(rig.rest_q[rig.bone(role)], Y)
                lift = {'index': -4, 'little': 6}.get(finger, 0)
                curl = start[i] * (1 - 0.12 * spread) + lift * grip + (FIST[i] - start[i]) * grip
                q = mul(about(n, fan), about(hinge, curl))
                d0 = square(d0, hinge0)
                self.D[role] = mul(frame(turn(q, f), turn(about(n, fan), hinge)), inv(frame(d0, hinge0)))
        thumb0 = side * np.cross(n0, f0)
        for i, amount in enumerate((38, 62, 100)):
            role = f'thumb{i + 1}{s}'
            d0 = rig.step(role, f'thumb{i + 2}{s}')[0] if i < 2 else turn(rig.rest_q[rig.bone(role)], Y)
            axis = np.cross(d0, 0.7 * n0 - 0.7 * thumb0 + 0.3 * f0)
            self.D[role] = mul(self.D['hand' + s], about(axis, grip * amount - spread * 18))

    def leg(self, side, s):
        rig, ch, hips = self.rig, self.ch, self.D['hips']
        flip = np.array([side, 1, 1.0])
        start = self.child('upperLeg' + s, 'hips')
        (u0, a), (l0, b) = rig.step('upperLeg' + s, 'lowerLeg' + s), rig.step('lowerLeg' + s, 'foot' + s)
        ankle0, ball0 = rig.rest('foot' + s), rig.rest('toes' + s)
        ball = ball0 + ch['foot' + s] * flip * rig.height
        heel, out, roll = np.moveaxis(ch['ft' + s], -1, 0)
        # A leg on its toes folds and stretches at the hock as well.
        squash = 1 - np.linalg.norm(ball - start, axis=-1) / np.linalg.norm(ball0 - rig.rest('upperLeg' + s))
        heel = heel - rig.options.get('hock', 0) * np.clip(squash, -0.15, 0.45)
        yaw = mul(about(Y, side * out), about(Z, -side * roll))
        best = heel
        for extra in range(0, 66, 3):   # rise on the toes as far as the leg needs to reach
            ankle = ball + turn(mul(yaw, about(X, best)), ankle0 - ball0)
            lacks = np.linalg.norm(ankle - start, axis=-1) > (a + b) * 0.99
            best = np.where(lacks, heel + extra, best)
        foot = mul(yaw, about(X, best))
        ankle = ball + turn(foot, ankle0 - ball0)
        flat = mul(yaw, about(X, np.minimum(best, 0) + np.maximum(best - 62, 0)))

        air = ch['air'][:, None]
        loose = start + turn(hips, ch['leg' + s] * flip) * (a + b)
        ankle = ankle * (1 - air) + loose * air
        knee_out = ch['kn' + s][:, None]
        # On the ground the knee goes forward and, the lower the hips, up: beside the foot forward has no meaning.
        # In the air it follows the hips.
        level = np.clip((0.7 - dot(unit(start - ankle), Y)) / 0.6, 0, 1)
        kneel = ch['kneel' + s][:, None]
        ahead = turn(slerp(hips, yaw, np.full(self.n, 0.5)), Z) * (1, 0, 1)
        ahead = (unit(ahead) + (0.5 + 6 * level * (1 - kneel) - 2.0 * kneel) * Y) * (1 - air) + turn(hips, Z) * air
        pole = ahead * (1 - np.abs(knee_out)) + turn(hips, X * side) * knee_out
        hinge0 = rest_hinge(rig.rest('upperLeg' + s), rig.rest('lowerLeg' + s), ankle0, Z)
        for _ in range(LIFTS if self.floor else 1):
            u, l, hinge, _, _, short = two_bones(start, ankle, pole, a, b)
            self.D['upperLeg' + s] = mul(frame(u, hinge), inv(frame(u0, hinge0)))
            self.D['lowerLeg' + s] = mul(frame(l, hinge), inv(frame(l0, hinge0)))
            hanging = mul(self.D['lowerLeg' + s], about(X, ch['ft' + s][:, 0]))
            self.D['foot' + s] = slerp(foot, hanging, ch['air'])
            self.child('lowerLeg' + s, 'upperLeg' + s)
            self.child('foot' + s, 'lowerLeg' + s)
            self.child('toes' + s, 'foot' + s)
            self.D['toes' + s] = slerp(flat, self.D['foot' + s], ch['air'])
            if self.floor:
                ankle = ankle + self.below(self.sole(s))[:, None] * Y
        self.note('foot' + s, short * (1 - air))

    def sole(self, s):
        """Points under the foot at rest: heel, ball and toes, or the ends of a paw."""
        ankle, ball = self.rig.rest('foot' + s), self.rig.rest('toes' + s)
        behind, ahead = self.rig.options.get('sole', (0.055, 0.11))
        paw = self.rig.options.get('paw')
        heel = ('toes' + s, -ball[1] * Y - paw * Z) if paw else ('foot' + s, -ankle[1] * Y - behind * Z)
        return [heel, ('toes' + s, -ball[1] * Y), ('toes' + s, -ball[1] * Y + ahead * Z)]

    def note(self, what, short):
        worst = float(short.max())
        if worst > 0.03:
            self.short[what] = round(worst, 3)


def between(a, b):
    """Shortest rotation from direction a to direction b."""
    return unit(np.concatenate([np.cross(a, b), 1 + dot(a, b)], -1) + (0, 0, 0, 1e-9))
