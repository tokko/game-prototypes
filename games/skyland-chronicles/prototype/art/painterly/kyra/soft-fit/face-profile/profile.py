"""Re-register the sagittal profile on Kyra's existing editable portrait key."""
from pathlib import Path
import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / 'style-pass/makeup/Makeup.blend'
bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
bpy.context.preferences.filepaths.save_version = 0
body = bpy.data.objects['KyraFit']
key = body.data.shape_keys.key_blocks['Kyra | portrait landmarks']
base = np.array([vertex.co[:] for vertex in key.data])*1000
x,y,z = base.T
ax = abs(x)


def ease(v, first, last):
    a = np.clip((v-first)/(last-first),0,1)
    return a*a*(3-2*a)


def soft(v, width):
    return np.exp(-(v/width)**2)


def curve(samples):
    height, depth = np.array(samples).T
    dy = np.gradient(depth, height)
    dy[1:-1] *= np.diff(depth)[1:]*np.diff(depth)[:-1]>0
    dy[[0,-1]] = 0
    i = np.clip(np.searchsorted(height,z)-1,0,len(height)-2)
    width = height[i+1]-height[i]
    t = np.clip((z-height[i])/width,0,1)
    return depth[i]+(depth[i+1]-depth[i])*t*t*(3-2*t)+width*t*(1-t)*((1-t)*dy[i]-t*dy[i+1])


# The 724-pixel profile panel places cornea (152,311), ear canal
# (344,366) and menton (151,550) at about 2.3 px/mm. Its nose is 76 px
# ahead of the eye, lip 51 px and chin 30 px. On the existing native
# portrait, the corneal surface is 98.6 mm forward in Blender's +Y.
# Interpolate the measured residual at the turn of each plane, in mm.
sagittal = curve([
    (1478,0),(1485,-2.0),(1492,-1.7),(1499,-1.5),(1505,-1.9),
    (1510,-2.4),(1514,-.5),(1518,1.9),(1523,2.65),(1529,1.5),
    (1536.5,2.85),(1540,1.85),(1545,.55),(1549,3.8),(1553,5.55),
    (1559,6.35),(1565,3.2),(1571,1.3),(1577,-.3),(1585,-1.9),
    (1590,-1.3),(1596,1.3),(1601,2.45),(1609,.75),(1617,-.65),
    (1626,-1.65),(1634,-.85),(1640,0)])

# The chin, lip cup, nasal planes and forehead occupy different widths.
# The tear duct, socket, scalp border and complete neck remain locked.
width = np.interp(z,[1480,1505,1532,1545,1556,1573,1586,1592,1601,1624,1640],
                    [34,34,27,17,16,12,10,12,30,38,28])
mid = np.exp(-(ax/width)**2.4)
front = ease(y,62,99)
socket_lock = ease(ax,9,13)*ease(z,1570,1580)*ease(z,1602,1591)
dy = sagittal*mid*front*(1-socket_lock)
# Transition from the malar ridge to the recessed lower cheek, allowing
# the mouth to project past the surrounding midface in the oblique view.
malar = 1.65*soft(ax-39,15)*soft(z-1565,11)
buccal = -2.35*soft(ax-40,16)*soft(z-1532,18)
dy += (malar+buccal)*ease(y,42,83)*ease(z,1485,1506)*ease(z,1577,1567)
# Sweep the underside of the jaw up towards the angle, clear of the neck.
under = 4.65*soft(y-73,15)*soft(z-1483,9)*ease(ax,39,12)*ease(y,58,69)
angle = 3.8*soft(ax-43,14)*soft(y-53,21)*soft(z-1499,13)*ease(y,18,40)
dz = (under+angle)*ease(z,1479,1484)*ease(z,1528,1511)
fixed = (z<1479)|(z>=1640)|(y<=18)|(ax>=64)
dy[fixed] = dz[fixed] = 0
new = base.copy()
new[:,1] += dy
new[:,2] += dz
# The eye region remains mechanically aligned with the inserts.
near = (ax>=13)&(ax<53)&(z>=1580)&(z<1591)
assert np.max(abs(dy[near])) < 1e-6
assert np.array_equal(new[fixed],base[fixed])
assert np.max(abs(dy)) < 6.5 and np.max(abs(dz)) < 5
assert len(body.data.vertices)==13380 and len(body.data.polygons)==13378
assert all(k.value==1 for k in body.data.shape_keys.key_blocks[1:])
assert all(bpy.data.images[n].packed_file for n in ('Complexion.png','Iris.png'))
key.data.foreach_set('co',(new/1000).astype(np.float32).ravel())
for name,index in [('Brow',220),('Root',133),('Bridge',5063),('Tip',297),
                   ('Upper lip',455),('Lower lip',496),('Fold',724),('Chin',5162),('Under chin',991)]:
    print(name,index,'y/z in mm',base[index,1:].round(2),new[index,1:].round(2))
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'Makeup.blend'),compress=True)
