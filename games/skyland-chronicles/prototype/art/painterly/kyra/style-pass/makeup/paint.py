"""Bake Kyra's three painted views into registered MPFB UV charts."""
from pathlib import Path
import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.interpolate import PchipInterpolator

HERE = Path(__file__).resolve().parent
N = 2048
data = np.load(HERE / 'skin-registry.npz')
q, faces, uv, chart = [data[k] for k in ('points', 'faces', 'uv', 'chart')]
front, three, profile = np.split(cv2.imread(str(HERE.parents[1] / 'head-fit.png'))[:,:,::-1].astype(float),3,axis=1)
assert front.shape == (724,724,3)
rng = np.random.default_rng(411)
base = np.array([222., 153., 128.])


def ramp(v, low, high):
    a = np.clip((v-low)/(high-low),0,1)
    return a*a*(3-2*a)


def bell(v, width):
    return np.exp(-(v/width)**2)


def mix(start, end, amount):
    return start+(end-start)*np.clip(amount,0,1)[...,None]


def sample(image, u, v):
    locations = np.column_stack((u,v)).astype(np.float32)
    return np.concatenate([cv2.remap(image, chunk[:,None,:],None,cv2.INTER_CUBIC,
                                     borderMode=cv2.BORDER_REPLICATE)[:,0]
                           for chunk in np.array_split(locations,1+len(locations)//29000)])


def atlas_positions():
    # Evaluate the shaped mesh in its own UV charts. Interpolate each corner
    # separately so shared anatomical vertices can have two texture seams.
    field = np.zeros((N,N,3), np.float32)
    for indices, coords in zip(faces[chart], uv[chart]):
        corners = coords*N-.5
        for tri in [[0,1,2], [0,2,3]]:
            a, b, c = corners[tri]
            lower = np.maximum(0,np.ceil(corners[tri].min(0)).astype(int))
            upper = np.minimum(N,np.floor(corners[tri].max(0)).astype(int)+1)
            if (upper<=lower).any():
                continue
            matrix = np.stack([b-a,c-a],axis=-1)
            if abs(np.linalg.det(matrix))<1e-8:
                continue
            yy,xx = np.mgrid[lower[1]:upper[1],lower[0]:upper[0]]
            s,t = np.einsum('ij,jkl->ikl',np.linalg.inv(matrix),np.stack([xx-a[0],yy-a[1]]))
            valid = (s>=-1e-6)&(t>=-1e-6)&(s+t<=1.000001)
            i,j,k = indices[tri]
            field[yy[valid],xx[valid]] = q[i]+s[valid,None]*(q[j]-q[i])+t[valid,None]*(q[k]-q[i])
    return field


def save(name, pixels):
    out = np.ascontiguousarray(pixels[::-1,:,::-1].clip(0,255).astype('uint8'))
    assert cv2.imwrite(str(HERE/name), out)


field = atlas_positions()
mask = field[:,:,2]>0
X,Y,Z = field[mask].astype(float).T
A = abs(X)
# Register the lid, tear duct, nose, mouth and chin to the measured panel.
# Exclude painted eye apertures. The UV paint owns the shadow and blush
# around the sculpted eye pieces.
u = 355.-X*2.58
v = np.interp(Z,[1470,1492,1499,1519,1529.3,1537,1547,1558,1586,1606,1645,1680],
                [590,548,527,481,456,438,412,394,311,262,161,80])
f = sample(front,u,v)
safe = np.interp(v,[100,145,192,241,281,364,402,451,479,501,518,545,570],
                  [0,0,96,123,136,135,125,115,95,76,45,12,0])
front_weight = ramp(abs(u-355),safe+5,safe-30)*ramp(Y,57,92)*ramp(Z,1493,1509)*ramp(Z,1653,1625)
orbital = ramp(abs(A-29),23,15)*ramp(abs(Z-1586),13,7.5)
brows = ramp(abs(A-30),28,22)*ramp(abs(Z-1602),13,7)
f = mix(f, np.array([209.,137.,116.]),.84*orbital)
f = mix(f, np.array([216.,144.,126.]),.96*brows)
f = mix(f, np.array([174.,104.,91.]),.30*bell(A-33,19)*bell(Z-1593,8))
f = mix(f, np.array([228.,161.,135.]),.63*bell(A-14,10)*bell(Z-1586,11))
f = mix(f, np.array([200.,121.,103.]),.33*bell(A,16)*bell(Z-1553,11))
# Keep the lip hue, recalibrating the crease to the fitted lip loops.
line = 1529.30 + 1.55*(A/21)**2 + .75*(X/21) + .62*bell(A-8,4)
lift = (2.65+.65*np.sign(X))*bell(A-21,10)*bell(Z-1530,12)
line += lift
f = mix(f, sample(front,u,v+2.55*lift),.88*ramp(A,9,19)*bell(Z-1530,10))
f = mix(f, np.array([192.,93.,86.]),.70*bell(Z-line,3)*ramp(A,22,18))
f = mix(f, np.array([143.,56.,63.]),.45*bell(Z-line,.56)*ramp(A,23,19))
f = mix(f, np.array([168.,71.,66.]),.39*bell(Z-line-3.1,2.1)*ramp(A,23,16))
f = mix(f, np.array([213.,114.,106.]),.41*bell(Z-line+4,2.2)*ramp(A,21,15))
f = mix(f, base, .94*ramp(A,26,32)*ramp(Z,1512,1488))
f = mix(f, base, ramp(abs(u-355),140,158)*ramp(Z,1600,1640))
# Side and 3/4 cheek patches follow the common ear root / nose coordinates.
# Pupil and brow pigment are excluded so their contours cannot reappear.
side_u = 78+(125-Y)*2.59
side = sample(profile,side_u,v)
side_weight = ramp(side_u,128,165)*ramp(side_u,317,282)*ramp(A,29,53)*ramp(v,317,367)*ramp(v,466,415)
three_u = 443 - .74*A*2.54 + .48*(Y-83)*2.54
three_fill = sample(three,three_u,v)
cheek_weight = ramp(A,25,48)*ramp(Y,30,67)*ramp(three_u,269,310)*ramp(v,329,369)*ramp(v,476,425)
ear = ramp(A,67,76)*ramp(Y,34,21)*ramp(Y,-20,1)*ramp(Z,1526,1541)*ramp(Z,1614,1596)
ear_fill = sample(profile,np.interp(Y,[-9,40],[418,329]),np.interp(Z,[1534,1596],[425,296]))
pigment = mix(base,side,.56*side_weight)
pigment = mix(pigment,three_fill,.78*cheek_weight)
pigment = mix(pigment,f,.89*front_weight)
pigment = mix(pigment,np.maximum(ear_fill, np.array([140.,72.,63.])),.60*ear)
pigment = mix(pigment,np.array([219.,113.,99.]),.15*bell(A-46,16)*bell(Z-1562,13)*ramp(Y,40,90))
# Suppress charcoal and grey backdrop bleed near the cheeks and hairline.
contamination = ramp(pigment[:,2]-pigment[:,0],-45,-7)*ramp(abs(Z-1528),10,23)
pigment = mix(pigment,base,contamination)

# Both gradients track the shaped orbital rim.
# All distances are in millimetres. Fade the colour out before the temple.
rim = data['rims'][0]
def lidline(rows):
    p = rim[rows]
    return np.interp(A,p[:,0],p[:,2])

upper_lid = lidline([7,6,5,4,3,2,1,0,27,26,25,24,23,22])
lower_lid = lidline(list(range(8,22)))
upper_lid += 4.9*ramp(A,43.5,53)
lower_lid += 5.2*ramp(A,44,55)
above,below = Z-upper_lid,lower_lid-Z
orbit = ramp(A,9,19)*ramp(A,55,43)*ramp(Y,58,87)
smoke = bell(above-1.6,6.4)*ramp(above,-3,1)
smoke += .71*bell(below-.6,3.8)*ramp(below,-2,.25)
pigment = mix(pigment,np.array([100.,30.,65.]),orbit*smoke*.94)
smoked_edge = bell(above-1.25,4.05)*ramp(above,-1.7,-.15)
smoked_edge += .6*bell(below,2.05)*ramp(below,-1.2,.1)
shade = mix(np.array([90.,30.,77.]),np.array([37.,13.,45.]),ramp(A,21,41))
pigment = mix(pigment,shade,smoked_edge*orbit)
# Outer fan, inner satin and narrow iridescent light on the mobile lid.
fan = ramp(A,31,44)*ramp(A,56,48)*ramp(Y,62,81)
pigment = mix(pigment,np.array([55.,17.,54.]),.84*fan*bell(Z-(1590+.46*(A-42)),4.6))
pigment = mix(pigment,np.array([239.,162.,174.]),.66*bell(A-24,8)*bell(above-2.85,1.30)*orbit)
pigment = mix(pigment,np.array([252.,186.,163.]),.65*bell(A-14,2.8)*bell(Z-1583,2.25)*ramp(Y,80,93))
pigment = mix(pigment,np.array([253.,194.,167.]),.42*bell(A-39,9)*bell(Z-1599.9,1.2)*orbit)
# Cool contour below a softly diffused highlight on the cheekbone.
malar = bell(A-47,15)*ramp(Y,40,86)
pigment = mix(pigment,np.array([141.,61.,74.]),.29*malar*bell(Z-(1550+.53*(A-42)),8.7))
pigment = mix(pigment,np.array([255.,192.,169.]),.39*malar*bell(Z-(1568+.31*(A-42)),3.45))

# Dark velvet wine follows the existing Cupid's bow and asymmetric smile.
# Sharpen the outer pigment at the vermillion edge without flattening folds.
def lip_curve(xx,zz):
    return PchipInterpolator(xx,zz)(np.clip(A,0,xx[-1]))

smirk = np.sign(X)*(.77*A/21+.65*bell(A-21,10))
top = lip_curve([0,2,5.5,8,12,16,19,21.8],[1536.7,1537.35,1538.55,1538.3,1537.2,1536,1535,1533.4])+smirk
bottom = lip_curve([0,5.5,9.5,14,17,19,21.8],[1519.35,1520,1521.65,1525,1527.6,1530.3,1533.45])+smirk
border = np.minimum(top-Z,Z-bottom)
coverage = ramp(border,-.59,.48)*ramp(A,22.7,21.3)*ramp(Y,95,103)
wine = mix(np.array([94.,13.,46.]),np.array([136.,24.,67.]),ramp(line-Z,-.5,1.7))
wine = mix(wine,np.array([53.,4.,28.]),.58*bell(border,.85)+.48*bell(Z-line,.74))
wine = mix(wine,np.array([190.,61.,100.]),.53*bell(A-5,8)*bell(Z-1524.7,2.45))
wine = mix(wine,np.array([244.,142.,161.]),.49*bell(X-4,4.75)*bell(Z-1524.4,.66))
wine += .14*(pigment-np.array([197.,95.,95.]))
pigment = mix(pigment,wine,coverage)
# Transfer the painted brow strokes between the matching inner and outer ends,
# with the arch itself bent around the fitted, moving brow ridge.
t = np.clip((A-10.0)/42.,0.,1.)
height = np.interp(t,[0,.15,.45,.68,.77,.84,.94,1],[1596.4,1598.3,1602,1604.2,1604.5,1603.8,1600.9,1598.7])
bu = np.where(X>0,330-(A-10)*2.75,382+(A-10)*2.57)
bv = np.interp(t,[0,.15,.45,.68,.77,.84,.94,1],[285,276,268,259,257.6,259,265,275])-(Z-height)*2.62
brush = sample(front,bu,bv)
stroke = ramp(brush[:,0],198,116)*ramp(abs(Z-height),6.6,4.3)*ramp(A,8.5,10)*ramp(A,53.8,51.5)*ramp(Y,57,80)
pigment = mix(pigment,brush*np.array([.85,.78,.85]),stroke)
albedo = np.empty((N,N,3),np.float32)
albedo[:] = base
albedo[mask] = pigment
distance, nearest = distance_transform_edt(~mask,return_indices=True)
gutter = (distance<9)&~mask
albedo[gutter] = albedo[nearest[0][gutter],nearest[1][gutter]]
noise = cv2.resize(rng.standard_normal((1300,1300)).astype('f'),(N,N),interpolation=cv2.INTER_CUBIC)
albedo += 1.22*noise[:,:,None]
save('Complexion.png',albedo)

# The reference iris has a dark upper third and a muted warm lower band.
yy,xx = (np.mgrid[:512,:512]-255.5)*39/512
radius = np.hypot(xx,yy)/6.44
angle = np.arctan2(yy,xx)
fibres = np.interp((angle+np.pi)*40, np.arange(254), rng.normal(size=254))
detail = sample(front, (432+xx*2.32).ravel(),(311-np.minimum(yy,0)*2.32).ravel()).reshape(512,512,3)
iris = np.array([137.,82.,171.])*(.98-.32*yy/6.44+.075*fibres)[:,:,None]
iris = mix(iris,detail,.36*ramp(radius,1,.77))
iris = mix(iris,np.array([51.,25.,60.]),ramp(radius+.008*fibres,.79,1))
iris = mix(iris,np.array([30.,15.,33.]),ramp(radius,.50,.40))
white = mix(np.array([219.,202.,194.]),np.array([164.,103.,96.]),.79*ramp(abs(xx),8,16))
iris = mix(iris,white,ramp(radius,.969,1.022))
iris *= (1-.24*ramp(yy,1,6.1))[:,:,None]
iris = mix(iris,np.array([254.,247.,245.]),.97*ramp(np.hypot(xx+1.4,yy-2.0),1.04,.62))
iris = mix(iris,np.array([212.,192.,205.]),.87*ramp(np.hypot(xx-1.6,yy+1.9),.51,.22))
save('Iris.png',iris)
