"""Skyland citizens: editable Blender clothing, anatomy and deformation meshes.

Run with Blender 5.3 in background/factory-startup. Coordinates in the modelling
functions are the game's metres, Y up / -Z forward; conversion happens at mesh
creation. Bodies use the runtime's 18 joints plus two independently posed wrists.
Col is linear vertex colour. UV.x stores a wardrobe region for instance palettes:
0 fixed, 1 skin, 2 coat, 3 accent, 4 trousers, 6 moving coat/skirt.
"""
import bpy, math, os
from mathutils import Vector
from mathutils.kdtree import KDTree

OUT = os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0

GOLD='#dbaa53'; WHITE='#e5d6c6'; BOOT='#352733'
ROLE = {
 'greg': dict(build=1.25,skin='#dca075',coat='#48346c',accent='#863460',sleeveless=True,armor=True),
 'ghost': dict(build=.88,skin='#d7a07d',coat='#285363',accent='#676074',suit=True,tails=True),
 'kendall': dict(build=.92,skin='#e5ae86',coat='#363478',accent='#725292',suit=True,tails=True),
 'mother': dict(build=.87,skin='#ddb28e',coat='#784276',accent='#a9568e',female=True,skirt=True,shawl=True),
 'marissa': dict(build=.82,skin='#f0bca5',coat='#3d4699',accent='#6467b5',female=True,skirt=True,child=True),
 'anton': dict(build=1.57,skin='#d49268',coat='#6b303c',accent='#8b4346',sleeveless=True),
 'ford': dict(build=1.06,skin='#98694f',coat='#34314f',accent='#56506f',suit=True,tails=True,officer=True),
 'raynard': dict(build=1.16,skin='#d49672',coat='#74314b',accent='#492737',sleeveless=True,bracer=True),
 'darius': dict(build=1.15,skin='#bc805c',coat='#86503d',accent='#426c6a',rolled=True,sash=True),
 'markus': dict(build=1.2,skin='#ba8566',coat='#294b5a',accent='#4f7480',suit=True,tails=True),
 'june': dict(build=1.03,skin='#d7a17e',coat='#70203e',accent='#a43e66',female=True,skirt=True),
 'colonel': dict(build=1.12,skin='#c99c80',coat='#303469',accent='#85345d',officer=True,tails=True,sash=True),
 'farmer': dict(coat='#564363',accent='#aa4c79',rolled=True,apron=True),
 'farmer_female': dict(build=1.13,skin='#e4b79a',coat='#564363',accent='#aa4c79',female=True,skirt=True,rolled=True,apron=True),
 'porter': dict(coat='#423752',accent='#97633e',rolled=True,straps=True),
 'worker': dict(coat='#b3783d',accent='#5d4b68',rolled=True,straps=True),
 'seller': dict(coat='#74463e',accent='#d1ac85',female=True,skirt=True,apron=True,rolled=True),
 'shopkeeper': dict(coat='#643954',accent='#88627b',rolled=True,suit=True),
 'vendor': dict(coat='#3e696a',accent='#9e7148',female=True,tails=True,straps=True),
 'gentleman': dict(coat='#405f91',accent='#86728d',suit=True,tails=True),
 'lady': dict(coat='#944c87',accent='#e1afc5',female=True,skirt=True),
 'clerk': dict(coat='#3e566b',accent='#789496',female=True,suit=True,tails=True,straps=True),
 'dockhand': dict(build=1.12,coat='#395e72',accent='#8b3c66',female=True,rolled=True,sash=True),
 'apprentice': dict(coat='#887591',accent='#ab795d',rolled=True,straps=True),
 'artisan': dict(build=1.16,coat='#514563',accent='#93553e',rolled=True,apron=True),
 'guard': dict(coat='#383e83',accent='#9a92b1',armor=True,tails=True),
 'musketeer': dict(coat='#3b3b76',accent='#ad976c',tails=True,officer=True),
 'bandit': dict(build=1.3,skin='#c88c6a',coat='#624037',accent='#9b3b64',sleeveless=True,sash=True,bracer=True),
 'mage': dict(coat='#443a73',accent='#6f67aa',skirt=True,shawl=True),
}
NAMES=['hips','chest','head','leftArm','leftElbow','rightArm','rightElbow','leftThigh','leftKnee','rightThigh','rightKnee','hem','weapon','cargo','leftCane','leftFoot','rightFoot','pickedMushroom','leftHand','rightHand']

def xyz(p): return (p[0],-p[2],p[1])
def clamp(x): return max(0,min(1,x))
def ease(x): x=clamp(x); return x*x*(3-2*x)
def mixweights(a,b,t):
    t=clamp(t); out={k:v*(1-t) for k,v in a.items()}
    for k,v in b.items(): out[k]=out.get(k,0)+v*t
    return {k:v for k,v in out.items() if v>.00001}
def rgb(h):
    sr=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in sr)
def catmull(rows, subdivisions=3):
    result=[]
    for i in range(len(rows)-1):
        a,b,c,d=rows[max(0,i-1)],rows[i],rows[i+1],rows[min(len(rows)-1,i+2)]
        for j in range(subdivisions):
            t=j/subdivisions
            result.append(tuple(.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t) for k in range(len(b))))
    return result+[rows[-1]]

class Sculpture:
    def __init__(self): self.v=[];self.f=[];self.colors=[];self.reg=[];self.w=[]
    def vertex(self,p,color,region,weights,shade=1):
        i=len(self.v);self.v.append(xyz(p));self.colors.append(tuple(c*shade for c in rgb(color))+(1,));self.reg.append(region);self.w.append(weights(p) if callable(weights) else weights);return i
    def loft(self,rows,color,region,weights,n=20,fold=0,cap=True,smooth=True):
        # rows: height, half-width, depth, center-x, center-z. Dense sections
        # retain sculpted hips, deltoids, forearms and ankle contours under skinning.
        rows=catmull(rows,3) if smooth else rows
        start=len(self.v)
        for j,(y,rx,rz,cx,cz) in enumerate(rows):
            for i in range(n):
                a=i*math.tau/n;f=1+fold*math.cos(a*8+.2)
                self.vertex((cx+math.sin(a)*rx*f,y,cz-math.cos(a)*rz*f),color,region,weights,1+.018*math.cos(a*3))
            if j:
                for i in range(n):
                    a=start+(j-1)*n+i;b=start+(j-1)*n+(i+1)%n;c=b+n;d=a+n
                    self.f.append((a,d,c,b))
        if cap:
            self.f.append(tuple(start+i for i in range(n)))
            self.f.append(tuple(start+(len(rows)-1)*n+i for i in reversed(range(n))))
    def tube(self,points,radii,color,region,weights,n=8):
        start=len(self.v)
        for j,p in enumerate(points):
            tangent=Vector(points[min(j+1,len(points)-1)])-Vector(points[max(0,j-1)])
            tangent.normalize();u=tangent.cross(Vector((0,0,1)))
            if u.length<.01: u=tangent.cross(Vector((1,0,0)))
            u.normalize();v=tangent.cross(u).normalized()
            for i in range(n):
                a=i*math.tau/n;q=Vector(p)+(u*math.cos(a)+v*math.sin(a))*radii[j]
                self.vertex(q,color,region,weights)
            if j:
                for i in range(n): self.f.append((start+(j-1)*n+i,start+(j-1)*n+(i+1)%n,start+j*n+(i+1)%n,start+j*n+i))
        self.f.append(tuple(start+i for i in reversed(range(n))));self.f.append(tuple(start+(len(points)-1)*n+i for i in range(n)))
    def patch(self,rows,color,region,weights,thick=.006):
        # Ruled cloth pattern with a real rolled edge, front and lining surfaces.
        starts=[]
        for zoffset in (0,thick):
            start=len(self.v);starts.append(start)
            for row in rows:
                for p in row:self.vertex((p[0],p[1],p[2]+zoffset),color,region,weights)
            n=len(rows[0]);m=len(rows)
            for j in range(m-1):
                for i in range(n-1):
                    q=(start+j*n+i,start+j*n+i+1,start+(j+1)*n+i+1,start+(j+1)*n+i)
                    self.f.append(q if zoffset==0 else tuple(reversed(q)))
        n=len(rows[0]);m=len(rows);edge=list(range(n))+[j*n+n-1 for j in range(1,m)]+list(range((m-1)*n+n-2,(m-1)*n-1,-1))+[j*n for j in reversed(range(1,m-1))]
        for a,b in zip(edge,edge[1:]+edge[:1]):self.f.append((starts[0]+a,starts[1]+a,starts[1]+b,starts[0]+b))
    def fitted_union(self,source,color,region,weights,voxel=.014,transfer=False):
        # Blender voxel union joins the seat/thighs and tailored shoulder seams.
        # Reassign analytical deformation weights after remeshing, keeping the
        # exported surface continuous instead of hiding intersections with caps.
        mesh=bpy.data.meshes.new('Fitted cloth working mesh');mesh.from_pydata(source.v,[],source.f);mesh.update()
        obj=bpy.data.objects.new('Fitted cloth working surface',mesh);bpy.context.collection.objects.link(obj)
        bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
        remesh=obj.modifiers.new('Join fitted garment volumes','REMESH');remesh.mode='VOXEL';remesh.voxel_size=voxel;remesh.use_smooth_shade=True
        bpy.ops.object.modifier_apply(modifier=remesh.name)
        smooth=obj.modifiers.new('Relax sewn joins','SMOOTH');smooth.factor=.55;smooth.iterations=3
        bpy.ops.object.modifier_apply(modifier=smooth.name)
        reduce=obj.modifiers.new('Game cloth topology','DECIMATE');reduce.ratio=.42
        bpy.ops.object.modifier_apply(modifier=reduce.name)
        evaluated=obj.data;start=len(self.v)
        tree=None
        if transfer:
            tree=KDTree(len(source.v))
            for i,p in enumerate(source.v):tree.insert(p,i)
            tree.balance()
        for v in evaluated.vertices:
            weight=weights
            if tree:
                merged={}
                for co,index,distance in tree.find_n(v.co,4):
                    influence=1/max(.0001,distance)**2
                    for bone,value in source.w[index].items():merged[bone]=merged.get(bone,0)+value*influence
                strongest=sorted(merged.items(),key=lambda item:item[1],reverse=True)[:4];total=sum(value for bone,value in strongest)
                weight={bone:value/total for bone,value in strongest}
            self.vertex((v.co.x,v.co.z,-v.co.y),color,region,weight)
        if transfer:
            neighbors=[[] for v in evaluated.vertices]
            for edge in evaluated.edges:
                a,b=edge.vertices;neighbors[a].append(b);neighbors[b].append(a)
            for iteration in range(5):
                before=self.w[start:];after=[]
                for i,adjacent in enumerate(neighbors):
                    merged={bone:value*.65 for bone,value in before[i].items()}
                    if adjacent:
                        for j in adjacent:
                            for bone,value in before[j].items():merged[bone]=merged.get(bone,0)+value*.35/len(adjacent)
                    strongest=sorted(merged.items(),key=lambda item:item[1],reverse=True)[:4];total=sum(value for bone,value in strongest)
                    after.append({bone:value/total for bone,value in strongest})
                self.w[start:]=after
        for f in evaluated.polygons:self.f.append(tuple(start+i for i in f.vertices))
        bpy.data.objects.remove(obj,do_unlink=True)
        if evaluated.users==0:bpy.data.meshes.remove(evaluated)
        if mesh!=evaluated and mesh.users==0:bpy.data.meshes.remove(mesh)
    def object(self,name,rig):
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(self.v,[],self.f);mesh.update()
        obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
        col=mesh.color_attributes.new(name='Col',type='FLOAT_COLOR',domain='POINT')
        for i,c in enumerate(self.colors):col.data[i].color=c
        uv=mesh.uv_layers.new(name='WardrobeRegion')
        for loop in mesh.loops:uv.data[loop.index].uv=(self.reg[loop.vertex_index],0)
        for poly in mesh.polygons:poly.use_smooth=True
        groups=[obj.vertex_groups.new(name=rig.name+'__'+n) for n in NAMES]
        for i,weights in enumerate(self.w):
            for bone,w in weights.items():groups[bone].add([i],w,'REPLACE')
        mesh.materials.append(MAT)
        mod=obj.modifiers.new('Continuous garment deformation','ARMATURE');mod.object=rig
        obj.parent=rig
        # Mesh data is authored in world bind coordinates, armature object identity.
        obj['body_contract']='Skyland20 / Y-up rest after glTF conversion'
        return obj

MAT=bpy.data.materials.new('Citizen vertex colour');MAT.use_nodes=True
nodes=MAT.node_tree.nodes;bs=nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.86
attr=nodes.new('ShaderNodeVertexColor');attr.layer_name='Col';MAT.node_tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])

def skeleton(role,b):
    shoulder=.207*b
    data=[[-1,0,.9,0],[0,0,.19,0],[1,0,.315,0],[1,-shoulder,.265,0],[3,-.015,-.27,0],[1,shoulder,.265,0],[5,.015,-.27,0],[0,-.095*b,-.035,0],[7,0,-.39,0],[0,.095*b,-.035,0],[9,0,-.39,0],[0,0,0,0],[6,.015,-.295,-.015],[1,0,-.08,-.34],[4,-.015,-.295,-.015],[8,0,-.395,0],[10,0,-.395,0],[6,.015,-.295,-.015]]
    data += [[4,-.015,-.295,-.015],[6,.015,-.295,-.015]]
    ad=bpy.data.armatures.new(role);rig=bpy.data.objects.new(role,ad);bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    locations=[]
    for i,(parent,x,y,z) in enumerate(data):
        p=Vector((x,y,z))+(locations[parent] if parent>=0 else Vector((0,0,0)));locations.append(p)
        bone=ad.edit_bones.new(role+'__'+NAMES[i]);bone.head=xyz(p);bone.tail=xyz(p+Vector((0,.08,0)))
        if parent>=0:bone.parent=ad.edit_bones[role+'__'+NAMES[parent]]
    bpy.ops.object.mode_set(mode='OBJECT');rig.select_set(False)
    return rig

def author(role,s):
    s=dict(build=.95,skin='#d3a181',**s) if 'build' not in s and 'skin' not in s else {'build':.95,'skin':'#d3a181',**s}
    b=s['build']*1.1;sh=.207*b;cloth=s['coat'];trim=s['accent'];skin=s['skin'];female=s.get('female');child=s.get('child');suit=s.get('suit');bare=s.get('sleeveless');rolled=s.get('rolled');skirt=s.get('skirt');bandit=role=='bandit'
    pants=cloth if suit else '#393243';g=Sculpture();trousers=Sculpture();coat_shell=Sculpture()
    def torso(p): return mixweights({0:1},{1:1},ease((p[1]-.91)/.31))
    def neck(p): return mixweights({1:1},{2:1},ease((p[1]-1.34)/.065))
    # A full pelvis under the coat, rounded across the lower abdomen and seat.
    if not skirt:trousers.loft([(.725,.11*b,.086,0,.008),(.79,.158*b,.115,0,.009),(.86,.172*b,.127,0,.01),(.94,.16*b,.115,0,0),(1.01,.151*b,.108,0,0)],pants,4,torso,n=24)
    # Contoured chest with a soft waist and continuous back; no detached belt join.
    waist=.148 if female else .157
    coat_shell.loft([(.84,.165*b,.116,0,.004),(.94,waist*b,.112,0,0),(1.035,waist*b,.112,0,0),(1.15,.183*b,.132,0,-.006 if female else 0),(1.255,.205*b,.137,0,-.005),(1.315,.211*b,.124,0,0),(1.36,.188*b,.102,0,.004),(1.395,.128*b,.077,0,.008),(1.409,.082,.062,0,.009)],cloth,2,torso,n=28)
    g.loft([(1.33,.077,.066,0,.012),(1.365,.068,.061,0,.012),(1.39,.057,.055,0,.013),(1.405,.05,.052,0,.014),(1.425,.049,.05,0,.014)],skin,1,neck,n=24)
    # A fitted neckband seats the neck within the collar instead of a hard cap.
    g.loft([(1.37,.078,.067,0,.009),(1.395,.074,.064,0,.01),(1.415,.064,.057,0,.012)],WHITE if suit else trim,0 if suit else 3,torso,n=24,cap=False)
    # Trouser legs have fuller seats and thighs, cloth folds above knees, and
    # continuous weights across the knee rather than separate joint caps.
    for side in (-1,1):
        x=side*.095*b;thigh=7 if side<0 else 9;knee=thigh+1;foot=15 if side<0 else 16
        def leg(p,thigh=thigh,knee=knee,foot=foot):
            y=p[1]
            w=mixweights({knee:1},{thigh:1},ease((y-.405)/.15))
            w=mixweights(w,{0:1},ease((y-.76)/.155)*.92)
            return mixweights({foot:1},w,ease((y-.095)/.09))
        rx=.103*b if bandit else .092*b
        legrows=[(.095,.059,.067,x,0),(.235,.064,.073,x,0),(.39,.074*b,.08,x,0),(.475,.078*b,.083,x,-.007),(.545,.089*b,.092,x,-.002),(.63,rx,.107,x,.002),(.75,rx*1.1,.116,x,.008),(.83,.105*b,.117,x,.006),(.9,.088*b,.094,x,0)]
        if skirt:legrows=legrows[:4 if child else 3]
        (g if skirt else trousers).loft(legrows,pants,4,leg,n=20,fold=.025 if not suit else .008)
        # Sculpted boot last: broad rounded toe, inset ankle, flat bevelled sole.
        bootwide=max(.98,min(1.15,b));bootlong=1.05 if bandit or role in ('greg','anton') else 1.04
        ankle=.068*bootwide;calf=(.07 if bandit else .075)*b
        g.loft([(.014,.083*bootwide,.144*bootlong,x,-.048),(.03,.092*bootwide,.153*bootlong,x,-.049),(.069,.09*bootwide,.15*bootlong,x,-.05),(.108,.083*bootwide,.124*bootlong,x,-.034),(.15,ankle,.084,x,.002),(.21,calf*.94,.08,x,.005),(.3 if not suit else .195,calf,.086,x,.005)],BOOT,0,leg,n=24)
        g.loft([(.009,.086*bootwide,.149*bootlong,x,-.049),(.018,.094*bootwide,.157*bootlong,x,-.049),(.038,.093*bootwide,.156*bootlong,x,-.049)],'#251e2b',0,{foot:1},n=24,smooth=False)
        if not suit:
            g.loft([(.26,calf*.98,.084,x,.005),(.278,calf*1.1,.094,x,.005),(.326,calf*1.12,.096,x,.005),(.344,calf*1.04,.089,x,.005)],'#665049',0,leg,n=24)
            g.tube([(x-.055,.135,-.075),(x,.145,-.097),(x+.055,.135,-.075)],[.012,.013,.012],'#80604d',0,leg)
    if not skirt:
        def pantsweight(p):
            side=-1 if p[0]<0 else 1;thigh=7 if side<0 else 9;knee=thigh+1;foot=15 if side<0 else 16;y=p[1]
            w=mixweights({knee:1},{thigh:1},ease((y-.405)/.15))
            seat=max(ease((y-.755)/.15),ease((y-.68)/.16)*(1-ease(abs(p[0])/(.105*b))))
            w=mixweights(w,torso(p),seat)
            return mixweights({foot:1},w,ease((y-.095)/.09))
        g.fitted_union(trousers,pants,4,pantsweight,.014)
    # Each complete sleeve/arm is one weighted surface. Shoulder caps overlap the
    # torso and feather to its chest bone, keeping raised arms joined to the body.
    for side in (-1,1):
        upper=3 if side<0 else 5;lower=upper+1;x=side*sh
        def arm(p,upper=upper,lower=lower,side=side):
            w=mixweights({lower:1},{upper:1},ease((p[1]-1.035)/.115))
            chest=ease((p[1]-1.285)/.13)*(.28+.62*ease((sh+.025-abs(p[0]))/.14))
            return mixweights(w,{1:1},chest)
        muscle=(.061 if bandit else .068)*min(b,1.52) if bare else .071*b
        rows=[(.812,.034*b,.035,x+side*.029,0),(.85,.041*b,.043,x+side*.027,0),(.94,.055*b,.06,x+side*.022,0),(1.02,.055*b,.061,x+side*.018,0),(1.085,.051*b,.061,x+side*.015,-.002),(1.16,muscle*.91,.073,x+side*.01,0),(1.255,muscle,.078,x+side*.004,0),(1.335,.075*b,.078,x-side*.005,0),(1.385,.059*b,.063,x-side*.034*b,0),(1.414,.031*b,.035,x-side*.068*b,.003)]
        if bandit:rows=[(y,rx*(.88 if y>1.3 else .94 if y>1.05 else .95),rz*(.9 if y>1.05 else .95),cx,cz) for y,rx,rz,cx,cz in rows]
        if bare:
            g.loft(rows,skin,1,arm,n=20)
        elif rolled:
            g.loft(rows[:5]+[(1.12,.06*b,.063,x+side*.012,0)],skin,1,arm,n=20)
            g.loft([(1.08,.063*b,.067,x+side*.015,0),(1.14,.074*b,.078,x+side*.011,0),(1.245,.085*b,.087,x+side*.005,0),(1.34,.08*b,.081,x,0),(1.395,.044*b,.043,x-side*.02,0)],WHITE,0,arm,n=20,fold=.023)
            g.loft([(1.075,.07*b,.073,x+side*.015,0),(1.09,.078*b,.081,x+side*.015,0),(1.13,.078*b,.082,x+side*.013,0),(1.145,.071*b,.075,x+side*.012,0)],'#d9c6b5',0,arm,n=20)
        else:
            sleeve=trim if role=='mother' else cloth
            if child:rows[0]=(.812,.052*b,.049,x+side*.029,0)
            (g if role=='mother' else coat_shell).loft(rows,sleeve,3 if role=='mother' else 2,arm,n=20,fold=.013)
            g.loft([(.818,.046*b,.047,x+side*.027,0),(.839,.05*b,.051,x+side*.027,0),(.866,.05*b,.052,x+side*.027,0)],GOLD if suit or child or s.get('officer') else trim,0 if suit or child or s.get('officer') else 3,arm,n=20)
            if suit:g.loft([(.796,.038*b,.04,x+side*.029,0),(.824,.039*b,.042,x+side*.029,0)],WHITE,0,arm,n=16)
        if s.get('bracer') or s.get('armor'):
            bracer=[(.83,.043*b,.046,x+side*.027,0),(.89,.052*b,.056,x+side*.023,0),(.935,.053*b,.058,x+side*.021,0)] if bandit else [(.83,.043*b,.046,x+side*.027,0),(.92,.059*b,.063,x+side*.022,0),(.97,.062*b,.065,x+side*.02,0)]
            g.loft(bracer,cloth if s.get('armor') else '#573e3b',2 if s.get('armor') else 0,arm,n=16)
        # Palm, knuckle arch, four tapered fingers and a separate opposed thumb.
        hx=x+side*.03;hw=min(1.1 if bandit else 1.25,b)
        wrist=18 if side<0 else 19
        def handweight(p,wrist=wrist,lower=lower):return mixweights({wrist:1},{lower:1},ease((p[1]-.785)/.07))
        g.loft([(.735,.038*hw,.025,hx,-.008),(.765,.042*hw,.03,hx,-.004),(.8,.036*hw,.032,hx,0),(.83,.032*hw,.032,hx,0),(.855,.032*hw,.033,hx,0)],skin,1,handweight,n=20)
        gripping=bandit or (side==(-1 if role in ('kendall','markus') else 1) and role in ('kendall','markus','gentleman','musketeer','mage'))
        for f in range(4):
            fx=hx+(f-1.5)*.019*hw;length=[.065,.077,.073,.056][f]
            p=[(fx,.756,-.012),(fx,.735,-.018),(fx,.756-length*.68,-.033),(fx,.756-length,-.047)]
            if gripping:p=[(fx,.756,-.008),(fx,.727,-.027),(fx,.735,-.057),(fx,.76,-.063)]
            if bandit:
                fy=.748+f*.022
                p=[(hx+side*.034,fy,-.006),(hx+side*.037,fy,-.034),(hx+side*.018,fy,-.058),(hx-side*.011,fy,-.052)]
            elif role=='greg' and side<0:p=[(px+(f-1.5)*.01*j/3,py,pz) for j,(px,py,pz) in enumerate(p)]
            g.tube(p,[.0115*hw,.011*hw,.0096*hw,.005*hw],skin,1,{wrist:1},n=8)
        thumb=[(hx-side*.028,.817,0),(hx-side*.035,.797,-.025),(hx-side*.012,.78,-.058),(hx+side*.008,.774,-.054)] if bandit else [(hx-side*.028,.8,-.003),(hx-side*.047,.777,-.017),(hx-side*.053,.751,-.039),(hx-side*.04,.742,-.052)]
        g.tube(thumb,[.016*hw,.014*hw,.011*hw,.006],skin,1,{wrist:1},n=8)
        if suit or child or s.get('officer'):
            g.patch([[(side*.11*b,1.407,-.06),(side*.2*b,1.38,-.1)],[(side*.17*b,1.36,-.112),(side*.255*b,1.355,-.077)],[(side*.19*b,1.335,-.106),(side*.24*b,1.33,-.073)]],cloth,2,arm)
            g.patch([[(side*.11*b,1.409,-.064),(side*.2*b,1.383,-.104)],[(side*.125*b,1.39,-.079),(side*.216*b,1.369,-.098)]],GOLD,0,arm,thick=.004)
    def coatweight(p):
        if bare or rolled or role=='mother':return torso(p)
        side=-1 if p[0]<0 else 1;upper=3 if side<0 else 5;lower=upper+1
        w=mixweights({lower:1},{upper:1},ease((p[1]-1.035)/.115))
        chest=ease((p[1]-1.285)/.13)*(.28+.62*ease((sh+.025-abs(p[0]))/.14))
        w=mixweights(w,{1:1},chest)
        lateral=ease((abs(p[0])-.18*b)/(.055*b))
        return mixweights(torso(p),w,lateral)
    coat_start=len(g.v)
    g.fitted_union(coat_shell,cloth,2,coatweight,.013,transfer=True)
    for i in range(coat_start,len(g.v)):
        x,z,y=g.v[i];p=(x,y,-z)
        core=ease((.17*b-abs(x))/(.045*b))*ease((y-.92)/.1)
        if y<1.3:g.w[i]=mixweights(g.w[i],torso(p),core)
    # Tailored open coats and skirts are continuous curved fabric panels, fitted
    # at the waist and progressively assigned to the hem control below the hips.
    def hemw(p):
        follow=.3 if bandit else .07 if skirt else .18
        cloth_weights={11:1-follow,7 if p[0]<0 else 9:follow}
        return mixweights(torso(p),cloth_weights,ease((1.0-p[1])/.27))
    if skirt:
        hem=.37 if child else .13 if role=='lady' else .17
        flare=.255 if child else .32 if female else .29
        rows=[(hem,flare,flare*.66,0,.005),(.34,flare*.94,flare*.64,0,0),(.55,.245*b,.16,0,0),(.73,.204*b,.141,0,0),(.89,.168*b,.116,0,0),(.99,.148*b,.108,0,0)]
        g.loft(rows,cloth,6,hemw,n=32,fold=.045,cap=False)
        g.loft([(hem,.255 if child else flare,.17 if child else flare*.66,0,.005),(hem+.027,(.255 if child else flare)*.996,(.17 if child else flare*.66)*.996,0,.005)],GOLD if child else trim,0 if child else 3,hemw,n=32,fold=.045,smooth=False,cap=False)
        # Colour-blocked front gore follows the skirt curve rather than floating.
        front=[]
        for y,rx,rz,cx,cz in catmull(rows,2):
            front.append([(math.sin(a)*rx*(1+.045*math.cos(a*8+.2)),y,cz-math.cos(a)*rz*(1+.045*math.cos(a*8+.2))-.003) for a in (-.35,-.18,0,.18,.35)])
        g.patch(front,trim,3,hemw,thick=.002)
        if child:g.tube([(0,y,-rz*1.046-.006) for y,rx,rz,cx,cz in rows],[.008]*len(rows),GOLD,0,hemw)
    elif s.get('tails') or bandit:
        bottom=.39 if role=='kendall' else .43 if role=='markus' else .62 if role=='guard' else .66 if bandit else .48
        for side in (-1,1):
            panel=[]
            for j in range(8):
                t=j/7;y=.99+(bottom-.99)*t;rx=(.16+(.12 if suit or s.get('officer') else .09)*t)*b;rz=.112+.05*t
                row=[]
                for i in range(15):
                    a=side*(.22+(math.pi-.32)*i/14)
                    edge=.075*math.sin(i*math.pi/14)*t*t
                    row.append((math.sin(a)*rx,y-edge, -math.cos(a)*rz))
                panel.append(row)
            g.patch(panel,cloth,6,hemw,thick=.01)
            if suit or s.get('officer'):
                g.tube([r[0] for r in panel],[.009]*len(panel),GOLD,0,hemw)
                g.tube(panel[-1],[.009]*len(panel[-1]),GOLD,0,hemw)
    # Waistband follows the same deforming surface as the waist underneath.
    belt=trim if s.get('sash') or role=='mother' else GOLD if child else '#654739'
    g.loft([(.94,.158*b,.12,0,0),(.955,.161*b,.123,0,0),(.988,.158*b,.122,0,0),(1.003,.154*b,.116,0,0)],belt,3 if s.get('sash') else 0,torso,n=28)
    if s.get('sash'):
        g.patch([[(.07,.978,-.13),(.13,.974,-.13)],[(.095,.84,-.154),(.16,.84,-.148)],[(.11,.63,-.17),(.17,.61,-.155)]],trim,3,hemw)
    # Front dress construction: shirt bib, curved lapels, waistcoat, seams.
    if suit:
        g.patch([[(-.065,1.405,-.07),(0,1.414,-.073),(.065,1.405,-.07)],[(-.09,1.32,-.139),(0,1.32,-.148),(.09,1.32,-.139)],[(-.04,1.17,-.135),(0,1.17,-.146),(.04,1.17,-.135)]],WHITE,0,torso)
        g.patch([[(-.08,1.27,-.147),(0,1.18,-.15),(.08,1.27,-.147)],[(-.08,1.1,-.123),(0,1.1,-.13),(.08,1.1,-.123)],[(-.065,.98,-.119),(0,.965,-.125),(.065,.98,-.119)]],trim,3,torso)
        g.patch([[(-.014,1.38,-.105),(.014,1.38,-.105)],[(-.021,1.30,-.154),(.021,1.30,-.154)],[(0,1.245,-.151),(.003,1.245,-.151)]],trim,3,torso)
    if not s.get('shawl') and not s.get('apron'):
        for side in (-1,1):
            rows=[[(side*.062,1.406,-.069),(side*.139*b,1.38,-.102)],[(side*.033,1.31,-.146),(side*.159*b,1.332,-.128)],[(side*.034,1.18,-.147),(side*.09,1.265,-.145)]]
            g.patch(rows,trim if child else cloth,3 if child else 2,torso,thick=.008)
            if suit or child or s.get('officer'):g.tube([r[1] for r in rows],[.009,.009,.007],GOLD,0,torso)
    # Fine back seams stay on the garment; no raised diamond 'backpacks'.
    for side in (-1,1):
        g.tube([(side*.12*b,1.33,.102),(side*.105*b,1.18,.129),(side*.085*b,1.01,.113)],[.0035,.0035,.003],trim,3,torso,n=6)
    if s.get('apron'):
        g.patch([[(-.106,1.31,-.137),(0,1.31,-.149),(.106,1.31,-.137)],[(-.104,.99,-.124),(0,.99,-.13),(.104,.99,-.124)],[(-.15,.75,-.162),(0,.75,-.174),(.15,.75,-.162)],[(-.175,.44,-.177),(0,.435,-.187),(.175,.44,-.177)]],trim,3,hemw)
        for side in (-1,1):g.tube([(side*.095,1.29,-.143),(side*.13,1.405,-.03),(side*.11,1.23,.139)],[.013,.014,.014],trim,3,torso,n=6)
        g.patch([[(-.07,.76,-.18),(.07,.76,-.18)],[(-.068,.66,-.183),(.068,.66,-.183)]],cloth,2,hemw,thick=.004)
    if s.get('straps'):
        for side in (-1,1):g.tube([(side*.09*b,.99,-.127),(side*.14*b,1.3,-.122),(side*.145*b,1.39,.005),(side*.12*b,1.12,.143)],[.013,.013,.014,.013],'#79513d',0,torso,n=6)
    if s.get('shawl'):
        # One continuous broad wrap, shoulder-fitted, with a diagonal folded edge.
        rows=[]
        for j in range(8):
            t=j/7;row=[]
            for i in range(33):
                a=i*math.tau/32;rx=(.09*(1-t)+.25*b*t);rz=.069*(1-t)+.147*t
                y=1.41-.27*t-.11*t*math.sin(a+.7)
                row.append((math.sin(a)*rx,y,-math.cos(a)*rz))
            rows.append(row)
        g.patch(rows,trim,3,torso,thick=.008)
        g.patch([[(x,y+.035,z-.002) for x,y,z in rows[-1]],[(x,y,z-.002) for x,y,z in rows[-1]]],GOLD,0,torso,thick=.004)
        g.tube([(-.18*b,1.13,-.145),(-.07,1.22,-.16),(.07,1.3,-.14),(.19*b,1.36,-.065)],[.007]*4,'#e6bf82',0,torso,n=8)
    if s.get('armor'):
        for j in range(3):
            y=1.31-j*.097;w=(.173-j*.019)*b
            g.patch([[(-w,y,-.132),(0,y+.016,-.163),(w,y,-.132)],[(-w*.86,y-.065,-.14),(0,y-.095,-.175),(w*.86,y-.065,-.14)]],['#67518f','#554474','#6b5b8d'][j] if role=='greg' else ['#aaa0be','#8c82a7','#736d98'][j],0,torso,thick=.015)
        for side in (-1,1):g.loft([(1.31,.089*b,.091,side*sh,0),(1.37,.098*b,.098,side*sh,0),(1.405,.062*b,.069,side*sh,0)],trim,3,{3 if side<0 else 5:1},n=12)
    # Buttons are shallow discs rather than protruding blocks.
    if suit or s.get('officer'):
        for j in range(3):
            y=1.16-j*.065;z=-.15 if j==0 else -.132
            g.tube([(0,y,z+.004),(0,y,z-.005)],[.009,.009],GOLD,0,torso,n=10)
    rig=skeleton(role,b);obj=g.object('Body_'+role,rig)
    obj['canonical_build']=s['build'];obj['canonical_coat']=cloth;obj['canonical_accent']=trim;obj['canonical_skin']=skin
    return obj

objects=[author(role,s) for role,s in ROLE.items()]
bpy.context.scene['asset']='Skyland Chronicles R5 authored body collection'
bpy.context.scene['head_contract']='Head_<role>, neck local origin; attach runtime y=1.405'
bpy.context.scene['runtime']='20 joints; runtime IK and separate wrists for family, sword, open palms and crop contacts'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'people.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'people.glb'),export_format='GLB',export_yup=True,export_skins=True,export_animations=False,export_all_influences=False,export_attributes=False,export_extras=True,export_materials='EXPORT',export_normals=True,export_texcoords=True,export_all_vertex_colors=True)
print('PEOPLE_EXPORT',len(objects),'bodies',sum(len(o.data.vertices) for o in objects),'vertices')
