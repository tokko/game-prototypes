"""Deterministic cel painter for the Demon Siege comparison pieces.

A small orthographic z-buffer painter at the game's fixed camera (45 degrees
elevation, 45 degrees azimuth): forms are ellipsoids, lofted tubes and curved
sheets with painted material regions; the result is shaded in three hard bands
with cast shadows, a rim band and ink contours, like the runtime's toon look.
Comparison art only: nothing here is loaded by the game.
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

S2 = 0.7071067811865476
R = np.array([S2, 0.0, -S2])          # screen right
U = np.array([-0.5, S2, -0.5])        # screen up
V = np.array([0.5, S2, 0.5])          # toward the camera
PPU_GAME = 900.0 / 8.5                # pixels per screen unit at 1600 x 900


def lin(hexstr):
    h = hexstr.lstrip('#')
    c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float64) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(a):
    a = np.clip(a, 0.0, 1.0)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - 0.055)


def unit(v):
    v = np.asarray(v, dtype=np.float64)
    return v / (np.linalg.norm(v) or 1.0)


def rot_y(deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rot_x(deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rot_z(deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def frame(axis_y, hint=(1, 0, 0)):
    """Orthonormal basis (columns x, y, z) with y along axis_y and x near hint."""
    y = unit(axis_y)
    x = np.asarray(hint, dtype=np.float64)
    x = x - y * np.dot(x, y)
    if np.linalg.norm(x) < 1e-6:
        x = np.array([0.0, 0.0, 1.0]) - y * y[2]
    x = unit(x)
    z = np.cross(x, y)
    return np.stack([x, y, z], axis=1)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def catmull(points, n):
    """Sample a Catmull-Rom curve through points; returns (m, 3) points and (m,) parameter 0..1."""
    p = np.asarray(points, dtype=np.float64)
    if len(p) == 2:
        t = np.linspace(0, 1, n)[:, None]
        return p[0] + (p[1] - p[0]) * t, t[:, 0]
    ext = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    seg = len(p) - 1
    out = []
    per = max(2, int(np.ceil(n / seg)))
    for i in range(seg):
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        ts = np.linspace(0, 1, per, endpoint=(i == seg - 1))
        for t in ts:
            out.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out = np.array(out)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
    return out, d / (d[-1] or 1.0)


class Canvas:
    def __init__(self, x0, x1, y0, y1, ppu, materials):
        self.x0, self.x1, self.y0, self.y1, self.ppu = x0, x1, y0, y1, ppu
        self.W = int(round((x1 - x0) * ppu))
        self.H = int(round((y1 - y0) * ppu))
        self.depth = np.full((self.H, self.W), -1e9, dtype=np.float32)
        self.nrm = np.zeros((self.H, self.W, 3), dtype=np.float32)
        self.mat = np.full((self.H, self.W), -1, dtype=np.int16)
        self.grp = np.full((self.H, self.W), -1, dtype=np.int16)
        self.materials = materials                       # list of dicts: name, hex, kind
        self.index = {m['name']: i for i, m in enumerate(materials)}
        self.M = np.eye(3)
        self.T = np.zeros(3)
        self._stack = []
        self._groups = {}

    # --- transforms -------------------------------------------------------
    def push(self, rot=None, pivot=(0, 0, 0), move=(0, 0, 0)):
        self._stack.append((self.M.copy(), self.T.copy()))
        rot = np.eye(3) if rot is None else rot
        pivot = np.asarray(pivot, dtype=np.float64)
        # local p -> rot (p - pivot) + pivot + move, then the parent transform
        t_local = pivot - rot @ pivot + np.asarray(move, dtype=np.float64)
        self.T = self.M @ t_local + self.T
        self.M = self.M @ rot

    def pop(self):
        self.M, self.T = self._stack.pop()

    def world(self, p):
        return np.asarray(p, dtype=np.float64) @ self.M.T + self.T

    def local(self, pw):
        return (pw - self.T) @ np.linalg.inv(self.M).T      # M may carry a uniform scale

    def m(self, name):
        return self.index[name]

    def g(self, name):
        return self._groups.setdefault(name, len(self._groups))

    # --- primitives ---------------------------------------------------------
    def ellipsoid(self, c, radii, mat, grp, rot=None, matfn=None, clip=None):
        rot = np.eye(3) if rot is None else rot
        A = self.M @ rot @ np.diag(np.broadcast_to(np.asarray(radii, dtype=np.float64), (3,)))
        cw = self.M @ np.asarray(c, dtype=np.float64) + self.T
        ex = np.linalg.norm(A.T @ R)
        ey = np.linalg.norm(A.T @ U)
        cx, cy, dz = cw @ R, cw @ U, cw @ V
        i0 = max(0, int(np.floor((cx - ex - self.x0) * self.ppu)))
        i1 = min(self.W, int(np.ceil((cx + ex - self.x0) * self.ppu)) + 1)
        j0 = max(0, int(np.floor((self.y1 - (cy + ey)) * self.ppu)))
        j1 = min(self.H, int(np.ceil((self.y1 - (cy - ey)) * self.ppu)) + 1)
        if i1 <= i0 or j1 <= j0:
            return
        dx = (self.x0 + (np.arange(i0, i1) + 0.5) / self.ppu - cx)[None, :]
        dy = (self.y1 - (np.arange(j0, j1) + 0.5) / self.ppu - cy)[:, None]
        Ai = np.linalg.inv(A)
        aR, aU, aV = Ai @ R, Ai @ U, Ai @ V
        q0 = dx[..., None] * aR + dy[..., None] * aU
        a = aV @ aV
        b = 2.0 * (q0 @ aV)
        cc = np.einsum('...k,...k->...', q0, q0) - 1.0
        disc = b * b - 4 * a * cc
        hit = disc > 0
        if not hit.any():
            return
        t = (-b + np.sqrt(np.where(hit, disc, 0.0))) / (2 * a)
        d = (t + dz).astype(np.float32)
        sub = (slice(j0, j1), slice(i0, i1))
        hit &= d > self.depth[sub]
        if not hit.any():
            return
        q = q0[hit] + t[hit][:, None] * aV
        mats = mat
        if matfn is not None or clip is not None:
            pw = cw + q @ A.T
            pl = self.local(pw)
            if clip is not None:
                keep = clip(pl, q)
                idx = np.argwhere(hit)
                drop = idx[~keep]
                hit[drop[:, 0], drop[:, 1]] = False
                q, pl = q[keep], pl[keep]
                if not len(q):
                    return
            if matfn is not None:
                mats = matfn(pl, q)
        n = q @ Ai
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        self.depth[sub][hit] = d[hit]
        self.nrm[sub][hit] = n
        self.mat[sub][hit] = mats
        self.grp[sub][hit] = grp

    def loft(self, points, radii, mat, grp, side=(1, 0, 0), matfn=None, samples=24, density=0.07, axial=0.9):
        """Tube through points. radii: per point scalar or (rx, rz); matfn(pl, u) with u in 0..1."""
        pts = np.asarray(points, dtype=np.float64)
        rad = np.asarray(radii, dtype=np.float64)
        if rad.ndim == 0:
            rad = np.full((len(pts), 2), float(rad))
        elif rad.ndim == 1:
            rad = np.stack([rad, rad], axis=1)
        length = np.linalg.norm(np.diff(pts, axis=0), axis=1).sum()
        rmin = max(0.004, float(rad.min()))
        count = int(np.clip(np.ceil(length / (density * max(rmin, 0.012))), 8, 1200))
        curve, u = catmull(pts, max(count, samples))
        ctrl_u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        ctrl_u /= ctrl_u[-1] or 1.0
        rx = np.interp(u, ctrl_u, rad[:, 0])
        rz = np.interp(u, ctrl_u, rad[:, 1])
        tang = np.gradient(curve, axis=0)
        for k in range(len(curve)):
            basis = frame(tang[k], side)
            ra = max(rx[k], rz[k]) * axial
            fn = None
            if matfn is not None:
                uk = float(u[k])
                fn = (lambda pl, q, uk=uk: matfn(pl, uk))
            self.ellipsoid(curve[k], (rx[k], ra, rz[k]), mat, grp, rot=basis, matfn=fn)

    def ring(self, center, rx, rz, tube, mat, grp, tilt=None, matfn=None, n=96, yfn=None):
        """Closed band around an ellipse in the XZ plane (belt, cuff)."""
        tube = np.broadcast_to(np.asarray(tube, dtype=np.float64), (2,))
        tilt = np.eye(3) if tilt is None else tilt
        c = np.asarray(center, dtype=np.float64)
        for k in range(n):
            a = 2 * np.pi * k / n
            p = np.array([np.sin(a) * rx, 0.0 if yfn is None else yfn(a), np.cos(a) * rz])
            out = unit([np.sin(a) * rz, 0, np.cos(a) * rx])
            tan = np.array([out[2], 0, -out[0]])
            basis = tilt @ np.stack([out, np.array([0, 1.0, 0]), tan], axis=1)
            fn = None if matfn is None else (lambda pl, q, a=a: matfn(pl, a))
            self.ellipsoid(c + tilt @ p, (tube[1], tube[0], max(tube) * 1.6), mat, grp, rot=basis, matfn=fn)

    def tris(self, P, mat, grp, normals=None, uvs=None, matfn=None, backmat=None):
        """Triangles in local space. P (n,3,3). matfn(uv, back) -> ids; backmat for faces seen from behind."""
        P = np.asarray(P, dtype=np.float64)
        Pw = P @ self.M.T + self.T
        if normals is None:
            fn = np.cross(Pw[:, 1] - Pw[:, 0], Pw[:, 2] - Pw[:, 0])
            fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
            Nw = np.repeat(fn[:, None, :], 3, axis=1)
        else:
            Nw = np.asarray(normals, dtype=np.float64) @ self.M.T
        sx = (Pw @ R - self.x0) * self.ppu
        sy = (self.y1 - Pw @ U) * self.ppu
        sd = Pw @ V
        for k in range(len(Pw)):
            x, y, d = sx[k], sy[k], sd[k]
            i0 = max(0, int(np.floor(x.min()))); i1 = min(self.W, int(np.ceil(x.max())) + 1)
            j0 = max(0, int(np.floor(y.min()))); j1 = min(self.H, int(np.ceil(y.max())) + 1)
            if i1 <= i0 or j1 <= j0:
                continue
            area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
            if abs(area) < 1e-9:
                continue
            px = (np.arange(i0, i1) + 0.5)[None, :]
            py = (np.arange(j0, j1) + 0.5)[:, None]
            w0 = ((x[1] - px) * (y[2] - py) - (x[2] - px) * (y[1] - py)) / area
            w1 = ((x[2] - px) * (y[0] - py) - (x[0] - px) * (y[2] - py)) / area
            w2 = 1.0 - w0 - w1
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not inside.any():
                continue
            dd = (w0 * d[0] + w1 * d[1] + w2 * d[2]).astype(np.float32)
            sub = (slice(j0, j1), slice(i0, i1))
            inside &= dd > self.depth[sub]
            if not inside.any():
                continue
            a0, a1, a2 = w0[inside], w1[inside], w2[inside]
            n = a0[:, None] * Nw[k, 0] + a1[:, None] * Nw[k, 1] + a2[:, None] * Nw[k, 2]
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            back = (n @ V) < 0
            n[back] *= -1
            mats = mat
            if matfn is not None and uvs is not None:
                uv = a0[:, None] * uvs[k, 0] + a1[:, None] * uvs[k, 1] + a2[:, None] * uvs[k, 2]
                mats = matfn(uv, back)
            elif backmat is not None:
                mats = np.where(back, backmat, mat)
            self.depth[sub][inside] = dd[inside]
            self.nrm[sub][inside] = n
            self.mat[sub][inside] = mats
            self.grp[sub][inside] = grp

    def surf(self, fn, nu, nv, mat, grp, matfn=None, backmat=None, flat=False, flip=False):
        """Curved sheet: fn(u, v) -> point for u, v in 0..1 (arrays). Smooth normals unless flat.
        The front is the side cross(du, dv) points to; flip swaps it."""
        u = np.linspace(0, 1, nu)
        v = np.linspace(0, 1, nv)
        uu, vv = np.meshgrid(u, v, indexing='ij')
        P = fn(uu, vv)                                    # (nu, nv, 3)
        du = np.gradient(P, axis=0)
        dv = np.gradient(P, axis=1)
        N = np.cross(du, dv) * (-1.0 if flip else 1.0)
        N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12
        tri, nrm, uvs = [], [], []
        for i in range(nu - 1):
            for j in range(nv - 1):
                for (a, b, c) in (((i, j), (i + 1, j), (i + 1, j + 1)), ((i, j), (i + 1, j + 1), (i, j + 1))):
                    tri.append([P[a], P[b], P[c]])
                    nrm.append([N[a], N[b], N[c]])
                    uvs.append([[uu[a], vv[a]], [uu[b], vv[b]], [uu[c], vv[c]]])
        self.tris(np.array(tri), mat, grp, normals=None if flat else np.array(nrm), uvs=np.array(uvs), matfn=matfn, backmat=backmat)

    def ground(self, y=0.0):
        """Ground plane across the whole canvas."""
        gid = self.m('ground')
        sx = self.x0 + (np.arange(self.W) + 0.5) / self.ppu
        sy = self.y1 - (np.arange(self.H) + 0.5) / self.ppu
        # p = sx R + sy U + t V with p.y = y
        t = (y - sy[:, None] * U[1] - sx[None, :] * R[1]) / V[1]
        t = np.broadcast_to(t, (self.H, self.W)).astype(np.float32)
        hit = t > self.depth
        self.depth[hit] = t[hit]
        self.nrm[hit] = (0, 1, 0)
        self.mat[hit] = gid
        self.grp[hit] = self.g('ground')

    # --- shading ------------------------------------------------------------
    def positions(self):
        sx = self.x0 + (np.arange(self.W) + 0.5) / self.ppu
        sy = self.y1 - (np.arange(self.H) + 0.5) / self.ppu
        return sx[None, :, None] * R + sy[:, None, None] * U + self.depth[..., None] * V

    def cast_shadow(self, L, reach=0.9, thick=0.34, bias=0.02, contact=None):
        """Shadows from the key light: a short march through the depth buffer for the
        forms themselves, and a forward projection of every form pixel onto the ground."""
        pos = self.positions()
        ground_id = self.m('ground')
        obj = (self.mat >= 0) & (self.mat != ground_id)
        occ = np.zeros((self.H, self.W), dtype=bool)
        jj, ii = np.nonzero(obj)
        P = pos[jj, ii]
        hit = np.zeros(len(P), dtype=bool)
        for dist in np.arange(0.02, reach, 0.012):
            q = P + L * dist
            ix = np.floor((q @ R - self.x0) * self.ppu).astype(np.int64)
            iy = np.floor((self.y1 - q @ U) * self.ppu).astype(np.int64)
            ok = (ix >= 0) & (ix < self.W) & (iy >= 0) & (iy < self.H)
            ixc = np.clip(ix, 0, self.W - 1)
            iyc = np.clip(iy, 0, self.H - 1)
            gap = self.depth[iyc, ixc] - q @ V
            hit |= ok & (gap > bias) & (gap < thick) & (self.mat[iyc, ixc] != ground_id)
        occ[jj, ii] = hit
        if contact is not None:
            # sheet-style: one flat contact shape under the figure instead of a projected shadow
            g = self.mat == ground_id
            shapes = [contact] if np.ndim(contact[0]) == 0 else contact
            for cx, cz, rx, rz in shapes:
                occ |= g & (((pos[..., 0] - cx) / rx) ** 2 + ((pos[..., 2] - cz) / rz) ** 2 < 1.0)
            return occ
        # ground: project each form pixel along the light onto y = 0
        G = P - L * (P[:, 1] / L[1])[:, None]
        ix = np.floor((G @ R - self.x0) * self.ppu).astype(np.int64)
        iy = np.floor((self.y1 - G @ U) * self.ppu).astype(np.int64)
        ok = (ix >= 0) & (ix < self.W) & (iy >= 0) & (iy < self.H)
        splat = np.zeros((self.H + 1, self.W + 1), dtype=bool)
        for oy in (0, 1):
            for ox in (0, 1):
                splat[iy[ok] + oy, ix[ok] + ox] = True
        splat = splat[:self.H, :self.W]
        r = max(1, int(round(self.ppu / PPU_GAME * 0.7)))
        splat = ndi.binary_closing(splat, structure=np.ones((3, 3), bool), iterations=r)
        splat = ndi.binary_opening(splat, structure=np.ones((3, 3), bool), iterations=r)
        splat = ndi.gaussian_filter(splat.astype(np.float32), 1.6 * r) > 0.5      # round the stepped edge
        occ |= splat & (self.mat == ground_id)
        return occ

    def shade(self, light):
        """Returns linear RGB (H, W, 3) plus the emissive layer."""
        mats = self.materials
        base = np.array([lin(m['hex']) for m in mats])
        kind = [m.get('kind', 'lit') for m in mats]
        ground_id = self.m('ground')
        mid = np.clip(self.mat, 0, len(mats) - 1)
        alb = base[mid]
        n = self.nrm.astype(np.float64)
        L = unit(light['key_dir'])
        ndl = n @ L
        t0, t1 = light.get('bands', (0.0, 0.38))
        band = np.where(ndl < t0, 0.0, np.where(ndl < t1, light.get('mid', 0.5), 1.0))
        occ = self.cast_shadow(L, contact=light.get('contact'))
        band = np.where(occ, 0.0, band)
        w = 0.5 * n[..., 1] + 0.5
        hemi = light['gnd'] * (1 - w[..., None]) + light['sky'] * w[..., None]
        irr = light['key'] * band[..., None] + hemi
        lift_of = np.array([light.get('lift', 0.0) if kind[i] not in ('ground', 'emit') else 0.0 for i in range(len(mats))])
        col = alb * (irr + lift_of[mid][..., None])
        # hard specular for metal and hair
        H = unit(L + V)
        ndh = n @ H
        spec_thr = np.array([{'metal': 0.90, 'hair': 0.955, 'gloss': 0.97}.get(kind[i], 2.0) for i in range(len(mats))])
        spec = (ndh > spec_thr[mid]) & (band > 0)
        spec_col = alb * 0.45 + 0.55 * light.get('spec', np.array([1.0, 1.0, 1.0])) * np.maximum(light['key'].max(), 0.35)
        col = np.where(spec[..., None], np.maximum(col, spec_col), col)
        # rim band in view space
        nv = np.stack([n @ R, n @ U, n @ V], axis=-1)
        rim_dir = unit(light['rim_dir'])
        rim = ((1.0 - nv[..., 2]) >= light.get('rim_edge', 0.55)) & ((nv @ rim_dir) > 0.15)
        rim &= (self.mat >= 0) & (self.mat != ground_id)
        col = col + rim[..., None] * light['rim'] * light.get('rim_strength', 1.0)
        # unlit materials and ground
        emit = np.zeros_like(col)
        for i, k in enumerate(kind):
            if k == 'emit':
                sel = self.mat == i
                col[sel] = base[i] * mats[i].get('gain', 1.0)
                emit[sel] = base[i]
        g = self.mat == ground_id
        col[g] = np.where(occ[g][:, None], lin(light['ground_shadow']), lin(light['ground_lit']))
        col[self.mat < 0] = lin(light['ground_lit'])
        return col, emit

    def ink_masks(self, depth_jump=0.045):
        ground_id = self.m('ground')
        obj = (self.mat >= 0) & (self.mat != ground_id)
        noink = np.array([bool(m.get('noink')) for m in self.materials] + [False])   # last entry serves id -1
        sil = np.zeros_like(obj)
        inner = np.zeros_like(obj)
        seam = np.zeros_like(obj)
        for axis in (0, 1):
            a = [slice(None), slice(None)]
            b = [slice(None), slice(None)]
            a[axis] = slice(0, -1)
            b[axis] = slice(1, None)
            a, b = tuple(a), tuple(b)
            oa, ob = obj[a], obj[b]
            e_sil = oa != ob
            both = oa & ob
            e_in = both & ((self.grp[a] != self.grp[b]) | (np.abs(self.depth[a] - self.depth[b]) > depth_jump))
            e_seam = both & (self.mat[a] != self.mat[b]) & ~e_in & ~(noink[self.mat[a]] | noink[self.mat[b]])
            for mask, e in ((sil, e_sil), (inner, e_in), (seam, e_seam)):
                mask[a] |= e
                mask[b] |= e
        return obj, sil, inner, seam

    def render(self, light, ink='#1a1016', widths=(2.3, 1.5, 0.9), scale_px=1.0, glow=0.55):
        """Returns a float sRGB image (H, W, 3) at canvas resolution. widths are in final 1x pixels."""
        col, emit = self.shade(light)
        obj, sil, inner, seam = self.ink_masks()
        emissive_ids = [i for i, m in enumerate(self.materials) if m.get('kind') == 'emit']
        is_emit = np.isin(self.mat, emissive_ids)
        inkc = lin(ink)
        k = self.ppu / PPU_GAME * scale_px
        cover = np.zeros(obj.shape, dtype=bool)
        for mask, wpx in ((sil, widths[0]), (inner, widths[1]), (seam, widths[2])):
            if mask.any():
                cover |= ndi.distance_transform_edt(~mask) <= (wpx * k / 2.0)
        # keep thin glowing strips readable: seams never overdraw emissive pixels
        cover &= ~(is_emit & ~(ndi.distance_transform_edt(~sil) <= widths[0] * k / 2.0))
        col[cover] = inkc
        if glow > 0 and emit.any():
            sigma = 0.035 * self.ppu
            halo = np.stack([ndi.gaussian_filter(emit[..., c], sigma) for c in range(3)], axis=-1)
            col = col + halo * glow
        return to_srgb(col)


def save(img, path, factor):
    """Box-downsample a float sRGB image by an integer factor (in linear light) and save as PNG."""
    a = np.where(img <= 0.04045, img / 12.92, ((img + 0.055) / 1.055) ** 2.4)
    h, w = a.shape[0] // factor * factor, a.shape[1] // factor * factor
    a = a[:h, :w].reshape(h // factor, factor, w // factor, factor, 3).mean(axis=(1, 3))
    out = (to_srgb(a) * 255.0 + 0.5).astype(np.uint8)
    Image.fromarray(out, 'RGB').save(path)
    return out


# Lighting rigs. Values are effective linear multipliers (Three intensity / pi).
def night_light(lift):
    return {
        'key_dir': (0.46, 0.79, -0.41), 'key': 0.4615 * lin('#c6c6ff'),
        'sky': 0.2706 * lin('#c4b9ff'), 'gnd': 0.2706 * lin('#ab99a4'),
        'rim': lin('#9fc4ff'), 'rim_dir': (0.6, 0.7, 0.2), 'rim_strength': 0.6, 'lift': lift,
        'ground_lit': '#86686c', 'ground_shadow': '#533d43', 'spec': lin('#cfd8ff'),
    }


def neutral_light(contact=None):
    """Sheet-style light: base colour on everything that faces the light, one shadow tone."""
    key_dir = -0.58 * R - 0.06 * U + 0.82 * V     # from the camera side, a little left and low: short shadows
    return {
        'key_dir': key_dir, 'key': 0.50 * lin('#fff6ea'),
        'sky': 0.56 * lin('#f3eef4'), 'gnd': 0.50 * lin('#e2cfc8'),
        'rim': lin('#fff4e0') * 0.0, 'rim_dir': (-0.6, 0.7, 0.2), 'rim_strength': 0.0, 'lift': 0.0,
        'ground_lit': '#cbc2be', 'ground_shadow': '#b3aaab', 'spec': lin('#ffffff'), 'bands': (0.06, 0.06),
        'contact': contact,
    }
