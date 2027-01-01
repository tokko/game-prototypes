"""Skyland Chronicles original head sculpts. Blender 5.3, CPU authoring.

Source coordinates are Three.js Y-up, forward -Z, neck-base origin. The
conversion to Blender is (x, -z, y); the GLB exporter restores that contract.
Run with --background --factory-startup --python-exit-code 1 --python faces.py.
Optional -- --preview makes a temporary CPU portrait board after export.
"""
import bpy
import math
import os
import sys
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
REPORT = Path(os.environ['TEMP']) / 'skyland-chronicles-source-1599534' / 'faces.md'
SCALE = 1.20
GOLD = '#e6b45e'

# Named colours preserve people.js. Regional heads use its canonical variant 0;
# region IDs allow runtime variants to tint skin/hair without tinting eyes.
ROLES = {
 'greg': dict(skin='#dca075', hair='#d6a440', style='braids', beard='full', eyes='#4995d6', wide=1.08, stern=.65),
 'ghost': dict(skin='#d7a07d', hair='#51404d', style='swept', beard='moustache', narrow=.93, worry=1),
 'kendall': dict(skin='#e5ae86', hair='#c99541', style='quiff', glasses=True, eyes='#3e95d8', smile=1.15, narrow=.95),
 'mother': dict(skin='#ddb28e', hair='#b6b0bd', style='bun', female=True, old=True, smile=1.1, narrow=.96),
 'marissa': dict(skin='#f0bca5', hair='#282234', style='braid', female=True, child=True, eyes='#348bd1', smile=1.2),
 'anton': dict(skin='#d49268', hair='#7c3926', style='crop', beard='full', wide=1.08, stern=.85),
 'ford': dict(skin='#98694f', hair='#797888', style='crop', beard='goatee', old=True, stern=.65),
 'raynard': dict(skin='#d49672', hair='#372b31', style='bald', wide=1.04, stern=1, smile=-.7, teeth=True),
 'darius': dict(skin='#bc805c', hair='#302833', style='bun', beard='full', smile=1, teeth=True),
 'markus': dict(skin='#ba8566', hair='#342934', style='bald', stern=.4, wide=1.04),
 'june': dict(skin='#d7a17e', hair='#62233e', style='updo', female=True, smile=.25, stern=.45, pearls=True),
 'colonel': dict(skin='#c99c80', hair='#a6a3b6', style='swept', beard='full', old=True, stern=.45),
 'farmer': dict(style='swept', beard='full', cap=True, smile=.3),
 'porter': dict(style='crop', beard='full', cap=True, wide=1.06, smile=.25),
 'worker': dict(style='crop', beard='full', narrow=.95),
 'seller': dict(style='swept', female=True, bonnet=True, smile=.7, wide=1.04),
 'shopkeeper': dict(style='swept', beard='moustache', smile=.15),
 'vendor': dict(style='twobuns', female=True, smile=.4, narrow=.96),
 'gentleman': dict(style='quiff', beard='full', smile=.2),
 'lady': dict(style='bun', female=True, hat=True, pearls=True, smile=.4),
 'clerk': dict(style='bun', female=True, glasses=True, smile=.2),
 'dockhand': dict(hair='#aaa6b4', style='crop', female=True, stern=.35, wide=1.04),
 'apprentice': dict(hair='#a35532', style='curls', goggles=True, smile=.5, narrow=.96),
 'artisan': dict(hair='#b9adb3', style='swept', old=True, beard='moustache', smile=.4, wide=1.04),
 'guard': dict(style='crop', helmet=True, female=True, stern=.5),
 'musketeer': dict(hair='#be9248', style='swept', beard='full', stern=.4),
 'bandit': dict(skin='#c88c6a', hair='#30272e', style='messy', beard='stubble', stern=1.4, smile=-1, teeth=True, wide=1.06),
 'mage': dict(style='swept', beard='full', hood=True, old=True),
}

def rgb(value):
    if not isinstance(value, str):
        return value
    c = [int(value[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)

def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return tuple(x * (1-t) + y*t for x, y in zip(a,b))

class Sculpt:
    def __init__(self):
        self.v, self.f, self.c, self.reg, self.smooth = [], [], [], [], []

    def mesh(self, verts, faces, color, region=0, smooth=True):
        start = len(self.v)
        self.v.extend(verts)
        self.c.extend([rgb(color)] * len(verts) if isinstance(color, str) or isinstance(color, tuple) else color)
        self.reg.extend([region] * len(verts))
        self.f.extend(tuple(start+i for i in face) for face in faces)
        self.smooth.extend([smooth] * len(faces))

    def oval(self, center, radii, color, region=0, n=16, m=10, smooth=True):
        if radii[2] <= .0035:
            verts=[(center[0],center[1],center[2]-radii[2])]
            faces=[]
            for ring in (.55,1):
                for i in range(n):
                    a=i*2*math.pi/n
                    verts.append((center[0]+radii[0]*ring*math.cos(a),center[1]+radii[1]*ring*math.sin(a),center[2]-radii[2]*math.sqrt(1-ring*ring)))
            for i in range(n):
                j=(i+1)%n
                faces.extend([(0,1+j,1+i),(1+i,1+j,1+n+j,1+n+i)])
            self.mesh(verts,faces,color,region,smooth)
            return
        verts, faces = [], []
        for j in range(m+1):
            a = math.pi*j/m
            for i in range(n):
                t = 2*math.pi*i/n
                verts.append((center[0]+radii[0]*math.sin(a)*math.sin(t), center[1]+radii[1]*math.cos(a), center[2]+radii[2]*math.sin(a)*math.cos(t)))
        for j in range(m):
            for i in range(n):
                a=j*n+i; b=j*n+(i+1)%n
                faces.append((a,b,b+n,a+n))
        self.mesh(verts, faces, color, region, smooth)

    def tube(self, points, radii, color, region=0, sides=7, smooth=True):
        verts, faces = [], []
        for j, p in enumerate(points):
            tangent = Vector(points[min(j+1,len(points)-1)])-Vector(points[max(0,j-1)])
            tangent.normalize()
            ref = Vector((0,0,1)) if abs(tangent.z)<.88 else Vector((0,1,0))
            u=tangent.cross(ref).normalized(); v=tangent.cross(u).normalized()
            radius = radii[j] if isinstance(radii, list) else radii
            for i in range(sides):
                a=2*math.pi*i/sides
                verts.append(tuple(Vector(p)+radius*(math.cos(a)*u+math.sin(a)*v)))
        for j in range(len(points)-1):
            for i in range(sides):
                a=j*sides+i; b=j*sides+(i+1)%sides
                faces.append((a,b,b+sides,a+sides))
        faces.extend([tuple(reversed(range(sides))), tuple((len(points)-1)*sides+i for i in range(sides))])
        self.mesh(verts, faces, color, region, smooth)

    def lock(self, points, width, depth, color, region=2, angular=False):
        """Tapered scalp-rooted swept lock, with a longitudinal carved ridge."""
        # A short Catmull-Rom sweep avoids the old straight-stacked hair silhouette.
        curve=[]
        for j in range(len(points)-1):
            a,b,c,d=[Vector(points[max(0,min(k,len(points)-1))]) for k in (j-1,j,j+1,j+2)]
            for k in range(3):
                t=k/3
                curve.append(tuple(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)))
        if not angular:
            points=curve+[points[-1]]
        verts, faces = [], []
        for j,p in enumerate(points):
            t=j/(len(points)-1)
            taper=max(.025, math.sin(math.pi*(.13+.87*t))**.65)
            tangent=Vector(points[min(j+1,len(points)-1)])-Vector(points[max(j-1,0)])
            tangent.normalize()
            out=Vector((p[0],p[1]-.19,p[2])).normalized()
            u=tangent.cross(out).normalized()
            out=u.cross(tangent).normalized()
            for i in range(6):
                a=2*math.pi*i/6
                verts.append(tuple(Vector(p)+u*(math.cos(a)*width*taper)+out*(math.sin(a)*depth*taper)))
        for j in range(len(points)-1):
            for i in range(6):
                a=j*6+i;b=j*6+(i+1)%6
                faces.append((a,b,b+6,a+6))
        faces.extend([tuple(reversed(range(6))), tuple((len(points)-1)*6+i for i in range(6))])
        self.mesh(verts,faces,color,region,False)

def build_head(role, s):
    q=Sculpt()
    skin=s.setdefault('skin','#d3a181'); hair=s.setdefault('hair','#3a2a2a')
    female=s.get('female',False); child=s.get('child',False)
    family=role in ('kendall','mother','marissa')
    bandit=role=='bandit'
    stern=s.get('stern',0); smile=s.get('smile',.05); worry=s.get('worry',0)
    width=s.get('wide',s.get('narrow',1))
    jaw=(.073 if female else .086)*width
    # Cross sections: chin, mandibular angle, zygoma, temple, frontal and parietal.
    sections=[(0,.04537,.041667,.011667),(.020,.04537,.041667,.011667),(.035,.04537,.041667,.011667),(.048,.044,.037,.015),(.065,.045,.033,.017),
      (.085,jaw*.82,.063,.003),(.11,jaw,.071,.007),(.14,.095*width,.076,.007),
      (.165,.104*width,.082,.007),(.19,.099*width,.081,.009),(.215,.101*width,.088,.008),
      (.24,.105*width,.094,.008),(.265,.101*width,.092,.012),(.29,.084*width,.081,.014),
      (.308,.054*width,.057,.014),(.319,.012,.014,.014)]
    if child:
        sections=[(y, w*(1.025 if y>.12 else .92 if y>.04 else 1),d,z) for y,w,d,z in sections]
    nose_scale=.70 if female or child else .88
    nose_sections=[(.213,.009,0),(.194,.012,.007),(.177,.015,.018),(.160,.020,.027),(.151,.023,.018),(.144,.015,0)]
    if child:
        nose_sections=[(.208,.009,0),(.194,.011,.005),(.178,.014,.011),(.159,.019,.019),(.152,.021,.013),(.147,.015,0)]
    def section(y):
        for a,b in zip(sections,sections[1:]):
            if a[0]<=y<=b[0]:
                t=(y-a[0])/(b[0]-a[0]);return tuple(a[i]*(1-t)+b[i]*t for i in range(1,4))
        return sections[0][1:] if y<sections[0][0] else sections[-1][1:]
    def surface(x,y):
        w,d,z=section(y)
        u=min(1,abs(x/w))
        planes=[(0,1),(.26,.98),(.60,.83),(.85,.48),(1,0)]
        front=0
        for a,b in zip(planes,planes[1:]):
            if a[0]<=u<=b[0]:front=a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]);break
        socket=.003*math.exp(-((abs(x)-.045)/.025)**2-((y-.188)/.018)**2)
        cheek=-.0025*math.exp(-((abs(x)-.067)/.022)**2-((y-.165)/.017)**2)
        muzzle=-.003*math.exp(-(x/.032)**2-((y-.108)/.021)**2)
        nasal=0
        for a,b in zip(nose_sections,nose_sections[1:]):
            if b[0]<=y<=a[0]:
                t=(y-b[0])/(a[0]-b[0]);nw=(b[1]*(1-t)+a[1]*t)*nose_scale;nd=(b[2]*(1-t)+a[2]*t)*nose_scale
                if abs(x)<nw:nasal=nd*max(0,math.cos(x/nw*math.pi/2))**.8
                break
        return z-d*front+socket+cheek+muzzle-nasal
    verts=[]; colors=[]; faces=[]
    angles=sorted(set([i*2*math.pi/24 for i in range(24)]+[v%(2*math.pi) for v in (-.20,-.11,-.055,.055,.11,.20)]))
    n=len(angles)
    ys=sorted(set([0,.020,.035,.048,.065,.085,.11,.14,.165,.19,.215,.265,.308,.319]+[p[0] for p in nose_sections]))
    for y in ys:
        w,d,z=section(y)
        for a in angles:
            x=math.sin(a)*w
            zz=surface(x,y) if math.cos(a)>=0 else z-d*math.cos(a)
            verts.append((x,y,zz))
            blush=.12*math.exp(-((abs(x)-.068)/.024)**2-((y-.141)/.029)**2)*max(0,math.cos(a))
            skin_color=mix(skin,'#bf786b',blush)
            if bandit and math.cos(a)>0:
                top=.087+.044*abs(math.sin(a))
                stubble=.35*max(0,min(1,(top-y)/.025))*max(0,min(1,(y-.035)/.025))*math.cos(a)**.3
                skin_color=mix(skin_color,hair,stubble)
            colors.append(skin_color)
    for j in range(len(ys)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,a+n,b+n,b))
    faces.extend([tuple(reversed(range(n))),tuple((len(ys)-1)*n+i for i in range(n))])
    q.mesh(verts,faces,colors,1)
    # One continuous skin loft joins nape, underside and jaw. A separate closed
    # chin cap and hard-normal cheek strip created the gray band in raised heads.
    # Ears have a helix silhouette, a nested concha and a front tragus.
    for side in (-1,1):
        ex=side*(.101*width)
        q.oval((ex,.16,.008),(.013,.028,.016),skin,1)
        q.oval((ex+side*.004,.163,-.007),(.006,.017,.003),mix(skin,'#8e4f48',.22),1,12,8)
        q.oval((ex-side*.004,.152,-.010),(.004,.009,.005),skin,1,10,7)
    eye_y=.179 if not child else .179
    eye_w=.028 if family else .0285
    eye_h=.013 if family and not child else .015 if child else .013
    eye_x=.044 if not child else .045
    for side in (-1,1):
        ex=side*eye_x
        def ep(t, r=1):
            xx=ex+eye_w*math.cos(t)*r
            yy=eye_y+eye_h*math.sin(t)*r*(.88+.12*abs(math.sin(t)))
            yy+=stern*(abs(xx)-eye_x)*.16
            if family:
                yy+=.0022*r*abs(math.cos(t))
                if math.sin(t)<0: yy+=.002*abs(math.sin(t))*r
            if bandit:
                yy-=.002*max(0,math.sin(t))*r
            return (xx,yy,surface(xx,yy)-.001-.002*(1-r*r))
        ev=[ep(0,0)]+[ep(i*2*math.pi/24) for i in range(24)]
        q.mesh(ev,[(0,1+i,1+(i+1)%24) for i in range(24)],'#ded2bd')
        ey=eye_y+(.0025 if family else -.0005 if bandit else 0)
        ez=surface(ex,ey)-.0035
        iris=s.get('eyes','#795d43'); ir=.0105 if family and not child else .012 if child else .010
        ih=min(ir*1.08,eye_h*(.72 if bandit else .80 if family else 1.08))
        q.oval((ex,ey,ez), (ir,ih,.0006), '#34303b',n=16,m=8)
        q.oval((ex,ey,ez-.0006), (ir*.82,ih*.86,.0004),iris,n=16,m=8)
        q.oval((ex,ey,ez-.0010), (ir*(.51 if family else .46),ih*.65,.0003),'#211d2b',n=12,m=8)
        q.oval((ex-.0024,ey+.003,ez-.0014),(.0013,.0013,.0002),'#fff4db',n=8,m=6)
        upper=[ep(math.pi*i/12) for i in range(13)]
        lower=[ep(math.pi+math.pi*i/12) for i in range(13)]
        q.tube(upper,.0021 if family else .0025, mix(skin,'#925748',.08),1,6)
        q.tube(lower,.0016 if family else .0021,skin,1,6)
        q.tube([(x,y+.0005,z-.001) for x,y,z in upper],.0008 if family else .0011,mix(hair,'#211d2b',.35),2,5)
        brow=[]
        for i in range(7):
            t=i/6; xx=side*(.018+.056*t)
            yy=eye_y+.028+.008*math.sin(math.pi*t)+stern*(t-.5)*.021+worry*(.5-t)*.021
            if family: yy-=.002*math.sin(math.pi*t)+.003*t+.002
            if bandit: yy-=.009
            brow.append((xx,yy,surface(xx,yy)-.003))
        radii=[.006,.0075,.0078,.0068,.0057,.004,.0015] if bandit else [.0042,.0058,.006,.0054,.0046,.0032,.0014] if not female else [.0028,.004,.0045,.0041,.0033,.0023,.001]
        brow_color=mix(hair,'#554655',.40) if role=='mother' else hair
        q.tube(brow,radii,brow_color,2,5,False)
        if s.get('old'):
            pts=[]
            for i in range(6):
                xx=ex-.022+i*.008; yy=eye_y-.021-.003*math.sin(i*math.pi/5)
                pts.append((xx,yy,surface(xx,yy)-.001))
            q.tube(pts,.0009,mix(skin,'#815c57',.24),1,5)
    # Nose bridge, tip and wings are vertices of the face itself, not an overlay.
    for side in (-1,1):
        x=side*.013*nose_scale; y=.151 if child else .150
        q.oval((x,y,surface(x,y)-.001),(.0032,.0015,.0006),mix(skin,'#653d3b',.35),1,10,6)
    # A lip seam follows the muzzle surface, with a restrained lower-lip plane.
    mouth_w=.043 if bandit else .0345 if family else .032
    def mouth(t):
        x=t*mouth_w; y=(.119 if child else .118)+smile*(.011 if family else .008)*t*t
        if stern>.8: y+=.003*t
        return x,y,surface(x,y)-.002
    seam=[mouth(-1+2*i/16) for i in range(17)]
    if s.get('teeth'):
        mv=[]
        for i in range(17):
            t=-1+2*i/16;x,y,z=mouth(t)
            gap=(.015 if bandit else .009)*(1-t*t)
            mv.extend([(x,y+.002,z-.001),(x,y-gap,z-.001)])
        q.mesh(mv,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(16)],'#653e43')
        tv=[]
        for i in range(13):
            t=-.89+1.78*i/12;x,y,z=mouth(t)
            tv.extend([(x,y+.0003,z-.002),(x,y-(.0105*max(.35,1-t*t) if bandit else .0038*(1-t*t)),z-.002)])
        q.mesh(tv,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(12)],'#e5d7bd')
    q.tube(seam,.0027 if bandit else .0016,'#94534f' if role!='june' else '#873f52',0,6)
    lip=[]
    for i in range(9):
        t=-.8+1.6*i/8;x,y,z=mouth(t)
        lip.append((x,y-(.016 if bandit else .005)*(1-t*t),z-.001))
    q.tube(lip,[.0007,.0013,.0018,.0022,.0023,.0022,.0018,.0013,.0007],mix(skin,'#c27870',.30),1,6)
    if family:
        for side in (-1,1):
            pts=[]
            for x,y in [(side*.0345,.131),(side*.036,.135),(side*.036,.138)]:
                pts.append((x,y,surface(x,y)-.0018))
            q.tube(pts,[.0012,.001,.0005],mix(skin,'#9b6158',.36),1,5)
    if s.get('beard'):
        kind=s['beard']
        if kind=='full':
            # Jaw-rooted beard follows the chin rather than a floating flat plaque.
            for side in (-1,1):
                q.lock([(side*.093,.166,.003),(side*.092,.122,-.031),(side*.074,.083,-.066),(side*.036,.058,-.068),(side*.010,.052,-.066)],.017,.010,hair)
            for i in range(7):
                x=(i-3)*.011
                q.lock([(x,.082,surface(x,.082)-.001),(x,.065,-.076),(x*.8,.047,-.060)],.012,.009,mix(hair,'#8c7564',.05*(i%3)))
        elif kind=='goatee':
            q.lock([(0,.086,-.080),(0,.064,-.086),(0,.042,-.067)],.026,.009,hair)
        # Stubble is a feathered colour on the continuous skin mesh above, not a
        # second jaw shell whose edge can intersect or cast a detached stripe.
        for side in (-1,1):
            if kind=='stubble':continue
            size=1.4 if role=='artisan' else 1
            q.lock([(side*.003,.126,-.091),(side*.020,.121,-.091),(side*.037*size,.116,-.080),(side*.044*size,.122 if role=='artisan' else .112,-.069)],(.0045 if bandit else .007)*size,.003 if bandit else .006,hair)
    style=s.get('style','swept')
    if s.get('helmet') or s.get('hood'):
        style='bald'
    if style!='bald':
        # A fitted cap is hidden beneath long scalp-rooted carved locks. Its front
        # edge follows the hairline, leaving both brows and forehead unobscured.
        hv=[];hf=[]; hn=32
        for j in range(9):
            for i in range(hn):
                a=2*math.pi*i/hn
                bottom=.270 if math.cos(a)>.5 else .178 if math.cos(a)<-.3 else .207
                theta=(1-j/9)*math.acos((bottom-.222)/.105)
                yy=.222+.108*math.cos(theta)
                w,d,cz=section(min(yy,.319))
                xx=(w+.005)*math.sin(a)
                zz=surface(w*math.sin(a),min(yy,.319))-.006 if math.cos(a)>=0 else cz-(d+.005)*math.cos(a)
                hv.append((xx,yy,zz))
        for j in range(8):
            for i in range(hn):
                a=j*hn+i;b=j*hn+(i+1)%hn;hf.append((a,a+hn,b+hn,b))
        hf.append(tuple(8*hn+i for i in range(hn)))
        q.mesh(hv,hf,hair,2,False)
        if role=='greg':
            for i in range(5):
                x=(i-2)*.032
                q.lock([(x,.259,-.081),(x*.9,.315,-.059),(x*.8,.327,.017),(x*.94,.289,.084),(x,.213,.108)],.025,.018,mix(hair,'#dec77d',.045*(i%3)))
        elif role=='kendall':
            # A broad boyish wedge rises into a graphic side-swept quiff.
            for i in range(3):
                off=i*.033
                q.lock([(-.082,.258,.005+off),(-.055,.304,-.057+off),(.015,.334,-.057+off),(.080,.313,-.014+off),(.060,.274,.063+off)],.039,.024,mix(hair,'#f3d688',.055*(2-i)),angular=True)
            for side in (-1,1):
                q.lock([(side*.076,.287,.025),(side*.106,.247,.037),(side*.095,.200,.068)],.027,.016,hair,angular=True)
            q.lock([(-.062,.282,.076),(0,.308,.112),(.071,.261,.096),(0,.188,.113)],.037,.018,hair,angular=True)
        elif bandit:
            # Uneven crown clumps, hooked fringe and outward nape tufts break the
            # neatly groomed side-part silhouette at confrontation camera size.
            locks=[
              ([(.042,.287,-.045),(.013,.335,-.077),(-.055,.302,-.101),(-.091,.232,-.062)],.038,.025),
              ([(-.051,.287,.008),(-.025,.338,-.025),(.041,.317,-.061),(.098,.267,-.041)],.040,.026),
              ([(.016,.299,.043),(.073,.329,.040),(.113,.292,.012),(.136,.295,-.005)],.030,.022),
              ([(-.038,.286,.041),(-.095,.312,.023),(-.124,.287,-.003),(-.140,.291,-.030)],.029,.021),
              ([(.080,.258,.068),(.119,.241,.077),(.137,.248,.055)],.027,.019),
              ([(-.081,.254,.059),(-.117,.233,.070),(-.140,.244,.056)],.026,.018),
              ([(.052,.239,.102),(.092,.203,.110),(.124,.201,.108)],.027,.020),
              ([(-.057,.244,.102),(-.101,.206,.109),(-.130,.216,.119)],.028,.018),
              ([(0,.279,.106),(.037,.232,.129),(.076,.199,.126)],.032,.020),
            ]
            for i,(pts,w,d) in enumerate(locks):
                q.lock(pts,w*1.14,d*1.08,mix(hair,'#826471',.05*(i%3)),angular=True)
        elif role=='mother':
            # Loose center-parted waves gather below the occiput into a low bun.
            for side in (-1,1):
                for i in range(3):
                    off=i*.018
                    q.lock([(side*.008,.312,.012+off),(side*.041,.293,-.074+off),(side*.091,.248,-.053+off),(side*.105,.195,.027+off),(side*.052,.173,.112)],.031,.020,mix(hair,'#e1d8e6',.06*(i%3)))
                q.lock([(side*.103,.226,-.005),(side*.116,.191,-.012),(side*.109,.151,.018),(side*.098,.153,.045)],.011,.008,mix(hair,'#e1d8e6',.1))
        elif child:
            # A broad low fringe and soft temple locks, with the braid rooted low.
            for i in range(3):
                off=i*.020
                q.lock([(.047-off,.289,-.055+off),(.008-off,.318,-.079+off),(-.060-off*.65,.277,-.084+off*.4),(-.102,.213,-.032),(-.097,.151,.059)],.034,.024,mix(hair,'#796081',.065*(i%3)))
            q.lock([(.042,.307,-.040),(.083,.270,-.052),(.108,.214,-.010),(.099,.159,.059)],.029,.022,hair)
            for side in (-1,1):
                q.lock([(side*.080,.248,.075),(side*.104,.195,.093),(side*.070,.137,.116)],.033,.021,hair)
        elif style=='crop':
            for i in range(7):
                x=(i-3)*.022
                q.lock([(x,.278,-.062),(x-.014,.319,-.035),(x-.024,.319,.035),(x-.025,.284,.086)],.023,.014,mix(hair,'#c7a58d',.04*(i%3)))
        else:
            # Side part: each lock grows from the crown and sweeps into the temple.
            high=.018 if style in ('quiff','updo') else .004
            for i in range(3):
                off=i*.025
                q.lock([(.054-off,.284+high,-.036+off*.7),(.020-off,.316+high,-.061+off*.45),(-.041-off*.65,.295+high,-.073+off*.35),(-.086-off*.32,.255,-.048),(-.104,.219+off*.3,-.011)],.034,.022,mix(hair,'#c8b3a5',.045*(i%3)))
            for side in (-1,1):
                for j in range(3):
                    q.lock([(side*.046,.308,.025+j*.021),(side*.091,.275,.023+j*.028),(side*.107,.227,.041+j*.024),(side*(.097+(.022 if style=='messy' else 0)),.185+j*.014,.068+j*.021)],.031,.020,mix(hair,'#a48b91',.035*(j%3)))
        if style in ('bun','updo','twobuns'):
            buns=[(-.10,.257,.081),(.10,.257,.081)] if style=='twobuns' else [(0,.178,.128)] if role=='mother' else [(0,.305 if style=='updo' else .202,.116)]
            for cx,cy,cz in buns:
                for j in range(7):
                    a=j*2*math.pi/7
                    q.lock([(cx+.026*math.cos(a),cy+.026*math.sin(a),cz-.015),(cx+.052*math.cos(a),cy+.052*math.sin(a),cz+.020),(cx+.037*math.cos(a+.6),cy+.037*math.sin(a+.6),cz+.054),(cx,cy,cz+.056)],.026,.015,mix(hair,'#b1a3b5',.04*(j%3)))
        if style in ('braid','braids'):
            strands=[(-.082,.071),(.082,.071),(0,.108)] if style=='braids' else [(0,.112)]
            for bx,bz in strands:
                for j in range(6):
                    yy=.213-j*.036; rad=.025-j*.0023
                    for side in (-1,1):
                        q.lock([(bx+side*rad*.55,yy+.018,bz),(bx+side*rad,yy,bz+.015),(bx-side*rad*.4,yy-.026,bz+.021)],rad,.015,mix(hair,'#af9483',.055*((j+int(side))%3)))
                q.lock([(bx,.022,bz+.019),(bx,.006,bz+.021),(bx,-.015,bz+.023)],.012,.009,hair)
                q.tube([(bx,.013,bz+.020),(bx,.006,bz+.021)],.012,GOLD,0,8)
        if style=='curls':
            for j in range(7):
                a=j*2*math.pi/7
                q.lock([(.063*math.sin(a),.286,.06*math.cos(a)),(.09*math.sin(a),.317,.08*math.cos(a)),(.105*math.sin(a),.273,.092*math.cos(a)),(.074*math.sin(a),.256,.07*math.cos(a))],.025,.019,mix(hair,'#d4a266',.12*(j%2)))
    if s.get('glasses'):
        for side in (-1,1):
            ex=side*.045
            pts=[]
            for i in range(25):
                a=2*math.pi*i/24
                # Kendall wears a gently squared frame; clerk wears oval wire.
                cx=math.copysign(abs(math.cos(a))**(.5 if role=='kendall' else 1),math.cos(a))
                sy=math.copysign(abs(math.sin(a))**(.5 if role=='kendall' else 1),math.sin(a))
                x=ex+.031*cx;y=eye_y+.021*sy
                pts.append((x,y,surface(x,y)-.014))
            q.tube(pts,.0022,'#443451' if role=='kendall' else GOLD,0,6)
            q.tube([(side*.076,eye_y+.009,surface(side*.076,eye_y)-.014),(side*.111,eye_y+.008,.001)],.0018,'#443451',0,6)
        q.tube([(-.014,eye_y+.002,-.092),(0,eye_y+.008,-.099),(.014,eye_y+.002,-.092)],.0018,'#443451',0,6)
    if s.get('cap'):
        q.oval((0,.295,.015),(.116,.046,.104),'#8f6c55',3,20,7,False)
        q.oval((0,.274,-.084),(.094,.008,.054),'#73513e',3,20,5,False)
        q.tube([(-.10,.278,-.028),(0,.286,-.091),(.10,.278,-.028)],.005,'#5d443c',3,6)
    if s.get('bonnet'):
        q.oval((0,.278,.037),(.119,.071,.104),'#d0aa81',3,20,8,False)
        for side in (-1,1):
            q.lock([(side*.034,.318,-.055),(side*.095,.285,-.058),(side*.114,.23,-.025)],.028,.012,'#e1bd92',3)
            q.lock([(0,.202,.128),(side*.045,.218,.14),(side*.052,.184,.146),(0,.196,.132)],.022,.008,'#d0aa81',3)
    if s.get('hat'):
        # A shaped elliptical brim, with a rising asymmetric edge and narrow crown.
        hv=[];hf=[]
        for j,r in enumerate((.47,1)):
            for i in range(32):
                a=2*math.pi*i/32
                hv.append((.184*r*math.sin(a),.291+.018*math.sin(a)*r,.015+.145*r*math.cos(a)))
        for i in range(32):hf.append((i,(i+1)%32,32+(i+1)%32,32+i))
        q.mesh(hv,hf,'#7757a0',3,False)
        q.oval((0,.314,.016),(.089,.047,.076),'#a582bd',3,20,7,False)
        for i in range(3):q.lock([(-.078,.318,.04),(-.12-i*.011,.35+i*.012,.05),(-.16-i*.012,.371+i*.013,.055)],.013,.003,GOLD,0)
    if s.get('goggles'):
        for side in (-1,1):
            q.oval((side*.042,.282,-.110),(.028,.024,.009),GOLD,0,12,6,False)
            q.oval((side*.042,.282,-.119),(.020,.017,.003),'#7599b5',0,12,6)
        q.tube([(-.016,.282,-.113),(.016,.282,-.113)],.0035,GOLD,0,6)
    if s.get('hood'):
        for side in (-1,1):
            q.lock([(0,.34,.015),(side*.094,.30,-.04),(side*.128,.199,-.014),(side*.095,.075,.035)],.039,.028,'#443a73',3)
        q.oval((0,.227,.072),(.123,.117,.072),'#443a73',3,16,8,False)
    if s.get('helmet'):
        # This role wears enclosed armour: the helmet replaces hidden facial
        # geometry, rather than leaving a second skin shell intersecting it.
        q=Sculpt()
        q.tube([(0,0,.012),(0,.065,.012),(0,.13,.012)],.052,'#44345f',3,12)
        q.oval((0,.246,.018),(.123,.103,.108),'#625184',3,12,6,False)
        for side in (-1,1):
            q.mesh([(0,.201,-.112),(side*.113,.222,-.061),(side*.109,.083,-.025),(0,.035,-.080)],[(0,1,2),(0,2,3)],'#44345f',3,False)
            q.mesh([(side*.010,.219,-.115),(side*.084,.231,-.083),(side*.066,.204,-.101),(side*.020,.199,-.116)],[(0,1,2,3)],'#f5bc50',0,False)
        q.lock([(0,.322,-.047),(0,.276,-.102),(0,.233,-.115)],.008,.008,GOLD,0)
    if s.get('pearls'):
        for side in (-1,1):
            q.tube([(side*.116,.138,-.003),(side*.117,.118,-.003)],.0026,GOLD,0,6)
            q.oval((side*.117,.112,-.003),(.008,.010,.007),'#eee0cc',0,10,7)
    if role in ('mother','marissa'):
        for side in (-1,1):
            q.lock([(side*.105,.214,.018),(side*.119,.232,.014),(side*.126,.215,.014),(side*.106,.209,.017)],.011,.005,GOLD,0)
    if s.get('cap') or s.get('bonnet') or s.get('hat'):
        # Headwear owns the crown envelope; compress only covered hair, preserving
        # face, brow, fringe roots, nape and side locks below the brim.
        q.v=[(x,.240+(y-.240)*.20,z) if r==2 and y>.240 else (x,y,z) for (x,y,z),r in zip(q.v,q.reg)]
    factor=1.04 if child else 1
    # Conversion has determinant +1; preserve outward winding of source shapes.
    mesh=bpy.data.meshes.new('Sculpt_'+role)
    mesh.from_pydata([(x*SCALE*factor*.9,-z*SCALE,((y+.015*(1-min(1,max(0,(y-.05)/.12)))) if child and y>.02 else y)*SCALE*factor) for x,y,z in q.v],[],q.f)
    mesh.update()
    ob=bpy.data.objects.new('Head_'+role,mesh);bpy.context.collection.objects.link(ob)
    colors=mesh.color_attributes.new(name='Col',type='FLOAT_COLOR',domain='POINT')
    for i,c in enumerate(q.c):colors.data[i].color=(*c,1)
    region=mesh.attributes.new(name='_FACE_REGION',type='FLOAT',domain='POINT')
    for i,r in enumerate(q.reg):region.data[i].value=r
    for p,smooth in zip(mesh.polygons,q.smooth):p.use_smooth=smooth
    for rid,name in ((1,'Skin'),(2,'Hair'),(3,'Headwear'),(0,'Eyes_and_details')):
        group=ob.vertex_groups.new(name=name);inds=[i for i,r in enumerate(q.reg) if r==rid]
        if inds:group.add(inds,1,'REPLACE')
    mesh.materials.append(MATERIAL)
    ob['role']=role;ob['skin_srgb']=skin;ob['hair_srgb']=hair
    ob['origin_contract']='neck base; Three Y-up / front -Z; place at body y=1.405'
    # Recalculate coherent winding on all disconnected, closed component islands.
    bpy.context.view_layer.objects.active=ob;ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
    ob.select_set(False)
    return ob

bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for unused in list(bpy.data.materials):
    bpy.data.materials.remove(unused)
bpy.context.preferences.filepaths.save_version=0
MATERIAL=bpy.data.materials.new('Skyland_Head_VertexColor');MATERIAL.use_nodes=True
nodes=MATERIAL.node_tree.nodes;shader=nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.82
color=nodes.new('ShaderNodeVertexColor');color.layer_name='Col'
MATERIAL.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
heads=[build_head(role,dict(spec)) for role,spec in ROLES.items()]
bpy.ops.export_scene.gltf(filepath=str(ROOT/'faces.glb'),export_format='GLB',export_yup=True,export_attributes=True,export_all_vertex_colors=True,export_materials='EXPORT',export_extras=True)
# The editable source opens as a labelled object gallery. Mesh coordinates stay
# neck-local; GLB nodes were exported at identity immediately above.
for i,ob in enumerate(heads):
    ob.location=((i%7)*.5,0,(3-i//7)*.55)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'faces.blend'))
rows=[]
for ob in heads:
    ob.data.calc_loop_triangles()
    lo=[min(v.co[i] for v in ob.data.vertices) for i in range(3)]
    hi=[max(v.co[i] for v in ob.data.vertices) for i in range(3)]
    rows.append(f"| {ob.name} | {len(ob.data.vertices)} | {len(ob.data.loop_triangles)} | {hi[0]-lo[0]:.3f} | {lo[2]:.3f}..{hi[2]:.3f} | {ob['skin_srgb']} | {ob['hair_srgb']} |")
REPORT.write_text('# Skyland face delivery\n\nOriginal Blender Python mesh authoring, no vendor assets or generated images. References: art/turnarounds/03-14, art/reviews/round-4/04,05,10 and round-4.md; target 10. Scripted Blender 5.3.1 factory startup; CPU only.\n\nContract: 28 Head_<role> static meshes; local neck-base origin; Three Y-up, front -Z. Place at (0,1.405,0) and weight to head bone. Col exports COLOR_0; linear RGB. _FACE_REGION: 0 fixed detail, 1 skin, 2 hair, 3 headwear. Regional bases follow people.js variant 0. Tints may be applied as component-wise linear target/base ratios for skin and hair. Named roles should retain colours. Marissa is normalized and the whole actor retains height scaling.\n\nEditable meshes include anatomical vertex groups and open in a spaced gallery. GLB nodes are at identity for consumer cloning. No textures, external dependencies or blend backups.\n\n| Mesh | Vertices | Triangles | Width m | Y range m | Skin sRGB | Hair sRGB |\n|---|---:|---:|---:|---|---|---|\n'+'\n'.join(rows)+'\n\nStatus: exported candidate; CPU portrait inspection pending. Engine integration and game-frame acceptance belong to people/coordinator.\n',encoding='utf-8')
print('FACES_EXPORTED',len(heads),'meshes',sum(len(o.data.loop_triangles) for o in heads),'triangles',ROOT/'faces.glb')

if '--preview' in sys.argv or '--preview-all' in sys.argv:
    all_heads='--preview-all' in sys.argv
    selected=list(ROLES) if all_heads else ['kendall','mother','marissa','greg','ghost','bandit','june','raynard']
    for ob in heads:ob.hide_render=True
    for i,role in enumerate(selected):
        ob=bpy.data.objects['Head_'+role];ob.hide_render=False
        ob.location=((i%4-1.5)*.46,0,((6 if all_heads else 1)-i//4)*.50)
        ob.rotation_euler.z=math.radians(-18 if i%4!=3 else -50)
        if not all_heads and role in ('kendall','mother','marissa'):
            ob.rotation_euler.z=-.87;ob.rotation_euler.x=.18
        elif not all_heads and role=='bandit':
            ob.rotation_euler.x=-.15
    scene=bpy.context.scene
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=24
    scene.cycles.use_denoising=True
    scene.render.resolution_x=1400;scene.render.resolution_y=2600 if all_heads else 820;scene.render.resolution_percentage=100
    scene.world.color=(.22,.22,.22)
    scene.view_settings.view_transform='Standard'
    def aim(ob,p):ob.rotation_euler=(Vector(p)-ob.location).to_track_quat('-Z','Y').to_euler()
    target_y=1.73 if all_heads else .46
    bpy.ops.object.camera_add(location=(0,3.8,target_y+.12));cam=bpy.context.object;aim(cam,(0,0,target_y));cam.data.type='ORTHO';cam.data.ortho_scale=3.75 if all_heads else 1.93;scene.camera=cam
    for name,loc,power,size in [('Key',(-1.5,2.1,2.6),170,2),('Fill',(1.8,1.3,1),90,2),('Rim',(0,-1.3,2),150,1.4)]:
        if all_heads:loc=(loc[0],loc[1],loc[2]+1.2)
        bpy.ops.object.light_add(type='AREA',location=loc);lamp=bpy.context.object;lamp.name=name;lamp.data.energy=power*(.65 if all_heads else 1);lamp.data.shape='DISK';lamp.data.size=size*(2 if all_heads else 1);aim(lamp,(0,0,target_y))
    scene.render.filepath=str(REPORT.with_name('faces-preview.png'))
    bpy.ops.render.render(write_still=True)
    print('FACES_PREVIEW',scene.render.filepath)
