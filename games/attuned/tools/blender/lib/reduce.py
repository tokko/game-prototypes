"""Blender: levels of detail for models made of many pieces. Each piece gets its own share of the triangles, so a
visor slit or a collar survives next to a large coat."""
import bmesh
import numpy as np

from lib.mesh import collapse, islands, triangles

TUFT = 10   # vertices of one tuft of lib.forge.tufts


def drop_small(obj, size):
    """Removes loose bits (buckles, studs) whose bounding box is smaller than `size` in every direction."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    doomed = []
    for island in islands(bm):
        co = np.array([v.co for v in island])
        if np.ptp(co, axis=0).max() < size:
            doomed += island
    if len(doomed) < len(bm.verts):
        bmesh.ops.delete(bm, geom=doomed, context='VERTS')
        bm.to_mesh(obj.data)
    bm.free()


def thin_tufts(obj, share):
    """Keeps some of the tufts, evenly around, and makes them larger."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    count = len(bm.verts) // TUFT
    kept = set(np.unique(np.linspace(0, count - 1, max(1, round(count * share))).astype(int)))
    grow = min(1.7, share ** -0.4)
    doomed = []
    for k in range(count):
        tuft = [bm.verts[i] for i in range(k * TUFT, (k + 1) * TUFT)]
        if k not in kept:
            doomed += tuft
            continue
        root = sum((v.co for v in tuft[:3]), tuft[0].co * 0) / 3
        for v in tuft:
            v.co = root + (v.co - root) * grow
    bmesh.ops.delete(bm, geom=doomed, context='VERTS')
    bm.to_mesh(obj.data)
    bm.free()


def shares(counts, importance, target):
    """Splits a number of triangles over pieces; nobody gets more than it has."""
    counts, importance = np.array(counts, float), np.array(importance, float)
    given = np.zeros(len(counts))
    open_ = np.ones(len(counts), bool)
    while open_.any():
        want = importance * counts ** 0.8 * open_
        part = want / want.sum() * (target - given[~open_].sum())
        full = open_ & (part >= counts)
        if not full.any():
            given[open_] = part[open_]
            break
        given[full], open_[full] = counts[full], False
    return np.maximum(given, np.minimum(counts, 8))


def reduce(objects, target, small, tufts):
    """objects may carry `importance` (default 1) and `tufts`; small: size of bits to drop; tufts: share to keep."""
    for obj in objects:
        if obj.get('tufts'):
            thin_tufts(obj, tufts)
        else:
            drop_small(obj, small)
    cut = [o for o in objects if not o.get('tufts')]   # a collapsed tuft is a sliver
    target -= sum(triangles(o) for o in objects if o.get('tufts'))
    for obj, wanted in zip(cut, shares([triangles(o) for o in cut], [o.get('importance', 1.0) for o in cut], target)):
        collapse(obj, round(wanted))
