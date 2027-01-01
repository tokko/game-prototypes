"""Fit Kyra's MPFB hm08 topology to her game armature. Run from kyra.py."""
from pathlib import Path
import bpy, json, math
import numpy as np
from mathutils import Vector
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
from bl_ext.blender_org import mpfb

HERE = Path(__file__).resolve().parent
DATA = Path(mpfb.__file__).parent / 'data'

def build_base():
    config = json.loads((HERE / 'kyra-body.json').read_text())
    obj = HumanService.create_human(mask_helpers=False, detailed_helpers=True,
        extra_vertex_groups=True, feet_on_ground=True, scale=.1, macro_detail_dict=config['macro'])
    for target, weight in config['modifiers'].items():
        TargetService.load_target(obj,TargetService.target_full_path(target),weight=weight)
    for mod in obj.modifiers:
        mod.show_viewport=False
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    ev = obj.evaluated_get(dg)
    co = np.array([tuple(obj.matrix_world @ v.co) for v in ev.data.vertices])[:,[0,2,1]]
    groups = {g.name:[] for g in obj.vertex_groups}
    for v in obj.data.vertices:
        for g in v.groups:
            if g.weight > .5: groups[obj.vertex_groups[g.group].name].append(v.index)
    body = set(groups['body'])
    faces = [list(reversed(p.vertices[:])) for p in obj.data.polygons if all(i in body for i in p.vertices)]
    bpy.data.objects.remove(obj,do_unlink=True)
    weights = json.loads((DATA / 'rigs/standard/weights.default.json').read_text())['weights']
    return co, groups, faces, weights

def unit(v):
    return v / np.linalg.norm(v)

def retarget(joints):
    """Retain the hm08 edge loops and deform groups, including all three phalanges."""
    co, groups, faces, weights = build_base()
    count = len(groups['body'])
    base = co[:count].copy()
    x,y,z = base.T
    sides = ((1,'l','R'),(-1,'r','L'))
    def joint(name):
        return co[groups['joint-'+name]].mean(0)
    def weight(*names):
        arr = np.zeros(count)
        for name in names:
            for i, value in weights[name]:
                if i < count: arr[i] += value
        return arr
    def transition(a,b,t):
        u = np.clip((t-a)/(b-a),0,1)
        return u*u*(3-2*u)
    def bell(t,width):
        return np.exp(-(t/width)**2)
    q = base.copy()
    # Align the pelvis, rib cage, clavicles and neck independently of the face.
    q[:,1] = np.interp(y,[0,.066,.468,.829,.935,1.015,1.15,1.262,1.39,1.5966],
                         [.012,.085,.44,.835,.963,1.076,1.225,1.341,1.477,1.697])
    q[:,2] += np.interp(y,[0,.8,.93,1.016,1.15,1.26,1.36,1.39,1.59],
                          [.025,.016,.036,.047,.034,.021,.036,.052,.054])
    q[:,0] *= np.interp(y,[0,.8,.93,1.016,1.15,1.26,1.35,1.39,1.46,1.53],
                          [1,1.03,1.04,1.09,1.0,1.13,1.03,1.03,1.105,1.105])
    # Sculpt the malar ridge, tapered jaw, chin projection and eye aperture.
    cheek = bell(abs(x)-.042,.016)*bell(y-1.465,.018)*transition(-.063,-.11,z)
    q[:,2] -= .0037*cheek + .001*bell(y-1.402,.014)*bell(x,.031)*transition(-.08,-.11,z)
    q[:,0] *= 1-.297*bell(y-1.406,.026)*transition(-.02,-.085,z)
    sockets = bell(abs(x)-.029,.025)*bell(y-1.490,.015)*transition(-.09,-.119,z)
    q[:,0] += .275*(abs(x)-.029)*np.sign(x)*sockets
    q[:,1] += (.39*(y-1.490)+.139*(abs(x)-.029))*sockets
    q[:,2] += .0028*bell(y-1.459,.012)*bell(x,.013)*transition(-.12,-.15,z)
    q[:,1] += .0037*bell(abs(x)-.02,.009)*bell(y-1.43,.008)*transition(-.08,-.115,z)
    q[:,2] += .0018*bell(y-1.43,.015)*bell(x,.027)*transition(-.11,-.13,z)
    q[:,1]+= .0055*bell(y-1.388,.026)*transition(-.061,-.113,z)
    q[:,2]-= .001*bell(y-1.464,.013)*bell(abs(x)-.044,.015)*transition(-.091,-.117,z)
    q[:,2]+= .0022*bell(abs(x)-.011,.005)*bell(y-1.466,.017)*transition(-.095,-.124,z)
    # Carry the buccal plane forward to meet the lip corners. Shorten the
    # bridge vertically without flattening the silhouette of the nose tip.
    q[:,2]-=.0046*bell(abs(x)-.036,.025)*bell(y-1.438,.021)*transition(-.058,-.118,z)
    q[:,1]+=.0064*bell(y-1.453,.018)*bell(x,.023)*transition(-.092,-.132,z)
    q[:,1]+=.0037*bell(y-1.432,.012)*bell(x,.021)*transition(-.11,-.126,z)
    q[:,1]+=.0013*bell(x+.019,.01)*bell(y-1.43,.009)*transition(-.09,-.125,z)
    # Shape the turn from malar ridge to temple and the nose sidewall.
    q[:,2]-=.0023*bell(y-1.465,.011)*bell(abs(x)-.042,.016)*transition(-.065,-.117,z)
    q[:,0]*=1-.104*bell(y-1.463,.019)*bell(x,.014)*transition(-.088,-.134,z)
    # Dressed rest shape. Lift and gather medially with a shallow lower cradle.
    chest = bell(y-1.145,.092)*transition(-.077,-.16,z)*transition(.16,.135,abs(x))
    shape = np.zeros_like(q)
    shape[:,0] = -.022*np.sign(x)*chest*transition(.002,.059,abs(x))
    shape[:,1] = .026*chest
    shape[:,2] = -.011*chest + .006*chest*bell(y-1.156,.022)*bell(abs(x)-.114,.022)
    q += shape
    # The arm and leg rest transforms use measured joint centres and preserve
    # the radial contour in the plane perpendicular to each segment.
    influence = {}
    back = {}
    def place(source,a,b,start,end,radius=1):
        axis=unit(b-a)
        delta=source-a
        across=unit(np.cross(axis,[0,0,-1]))
        normal=np.cross(axis,across)
        t=(delta@axis)/np.linalg.norm(b-a)
        return start + np.outer(t,end-start) + np.column_stack((delta@across,np.zeros(count),delta@normal))*radius
    for s,k,label in sides:
        suffix='.'+k.upper()
        def pair(n):
            return weight(n+'01'+suffix,n+'02'+suffix)
        def limb(n):
            return np.array(joints[n+'_'+label][0])
        def mark(n):
            return joint(k+'-'+n)
        upper,fore,hand = [limb(n) for n in ('upper','fore','hand')]
        shoulder,elbow,wrist = [mark(n) for n in ('shoulder','elbow','hand')]
        thigh,shin,foot = [limb(n) for n in ('thigh','shin','foot')]
        femur,knee,ankle = [mark(n) for n in ('upper-leg','knee','ankle')]
        wu,wf=pair('upperarm'),pair('lowerarm')
        wt,wk=pair('upperleg'),pair('lowerleg')
        wp=weight(*[n for n in weights if n.startswith(('finger','metacarpal','wrist')) and n.endswith(suffix)])
        wo=weight(*[n for n in weights if n.startswith(('foot','toe')) and n.endswith(suffix)])
        # Rotate each palm into a relaxed grip, using the index and little
        # knuckles for the transverse axis. This also locates the thumb web.
        mid=mark('finger-3-1')
        down=unit(mid-wrist)
        side=mark('finger-5-1')-mark('finger-2-1')
        span=unit(side-down*side.dot(down))*s
        front=np.cross(down,span)
        axes=np.column_stack((span,-down,front))
        def palm(p):
            return ((p-wrist)@axes)*np.array([1.115,1.007,1.077])+hand
        phalanx={}
        for digit in range(1,6):
            parent='hand_'+label
            for part in range(1,4):
                name=('thumb_'+label if digit==1 else f'finger_{label}_{digit-2}')
                if part>1:name += '_'+str(part)
                joints[name]=(tuple(palm(mark(f'finger-{digit}-{part}'))),parent)
                parent=name
                phalanx[name]=weight(f'finger{digit}-{part}'+suffix)
        wpalm=wp-sum(phalanx.values())
        # Balance shared MPFB bend loops as one surface across joints.
        total=wu+wf+wp+wt+wk+wo
        q=q*np.maximum(0,1-total[:,None])
        for amount,coords in [(wu,place(base,shoulder,elbow,upper,fore,.96)),
                              (wf,place(base,elbow,wrist,fore,hand,.97)),
                              (wp,palm(base)),(wt,place(base,femur,knee,thigh,shin,.98)),
                              (wk,place(base,knee,ankle,shin,foot,.97)),(wo,base-ankle+foot)]:
            q+=coords*amount[:,None]
        # Separate the patella from the soft fold behind the knee. Both turn
        # through half the angle. Only the rear fold moves out in compression.
        signed=np.clip((q[:,1]-.44)/.079,-1,1)
        bend=(1-np.abs(signed))*(wt+wk)
        inner=transition(-.017,.043,q[:,2])
        for prefix,field in [('patella_',1-inner),('fold_',inner)]:
            joints[prefix+label]=(tuple(shin),'thigh_'+label)
            influence[prefix+label]=bend*field
        thigh_share=wt+wk
        wt=np.maximum(0,signed)*thigh_share
        wk=np.maximum(0,-signed)*thigh_share
        q[:,0]+=(q[:,0]-shin[0])*bend*.07
        q[:,2]-=.006*(1-inner)*bend
        q[:,2]+=.002*bend*inner
        # The sleeve's underarm field terminates on the rib cage. Hanging
        # cloth remains at the shoulder if the arm rotates above horizontal.
        anchor=transition(.088,.169,abs(q[:,0]))
        wu=wu*(1-transition(1.235,1.31,q[:,1])*(1-anchor))
        cuff=bell(q[:,1]-.853,.032)*(wp+wf)
        q[:,0]+=(q[:,0]-hand[0])*.19*cuff
        q[:,2]*=1+.22*cuff
        # Add seam allowance around the deltoid and elbow instead of
        # stretching the shoulder cap down to meet the arm.
        elbow_band=bell(q[:,1]-1.089,.06)*(wu+wf)
        sleeve=bell(q[:,1]-1.271,.077)*wu
        q[:,0]+=(q[:,0]-upper[0])*(.19*elbow_band+.20*sleeve)
        q[:,2]*=1+.22*elbow_band+.21*sleeve
        influence.update({'upper_'+label:wu,'fore_'+label:wf,'hand_'+label:wpalm,
                          'thigh_'+label:wt,'shin_'+label:wk,'foot_'+label:wo,**phalanx})
        back[label]=wu+wf+wp
    other=np.clip(1-sum(influence.values()),0,1)
    head=transition(1.332,1.394,y)
    hip=transition(1.03,.916,y)
    influence.update(head=head*other,spine=(1-hip-head)*other,hip=hip*other)
    # Smooth the front rise of the trousers across the hip-to-thigh loops.
    bridge=bell(q[:,0],.047)*bell(q[:,1]-.766,.062)
    q[:,1]+=.019*bridge
    q[:,2]+=.014*bridge*transition(-.006,-.066,q[:,2])
    # Blend the neck into the trapezius, leaving clearance for the rigid plates.
    base_neck=transition(1.33,1.403,q[:,1])*transition(1.495,1.447,q[:,1])
    q[:,2]-=base_neck*.027*transition(-.031,.057,q[:,2])
    q[:,0]*=1-.176*base_neck
    # Recess concealed skin below the shoulder yoke and the back neckline.
    back_panel=transition(1.245,1.297,q[:,1])*transition(1.447,1.401,q[:,1])*transition(.005,.071,q[:,2])
    q[:,2]-=.023*back_panel
    cap=transition(.049,.109,abs(q[:,0]))*transition(1.302,1.402,q[:,1])
    q[:,1]-=.036*cap
    q[:,2]*=1-.185*cap
    # Shorten the painted lip height, keeping the natural cupid's bow.
    lips=bell(q[:,1]-1.519,.021)*bell(q[:,0],.035)*transition(-.06,-.082,q[:,2])
    q[:,1]-=.49*lips*(q[:,1]-1.523)
    q[:,0]*=1-.105*lips
    # Keep the seam pinned to the spine under the open neckline.
    arms=back['L']+back['R']
    return q,shape,groups,faces,influence,arms

def skin_and_tailoring(fit,rig,mesh,material,curve,blend,swatches):
    from mathutils.bvhtree import BVHTree
    q,shape,groups,faces,influence,arms = fit
    skin,wine,leather,navy,gold,gown,plum,gown_hi,lip,lash,hair = swatches
    x,y,z=q.T
    lip_ids=set(groups['lips'])
    ear_ids=set(groups['ears'])
    # Use the continuous skin and actual mouth loops. The fitted sleeve and
    # glove both use the same bend loops as the hand and deltoid.
    matlist=[skin,lip,material('Lower lip',(.58,.127,.105)),leather,wine,navy,
             material('Ear blush',(.61,.235,.145)),material('Lip crease',(.307,.063,.053)),hair]
    visible=[]; roles=[]; torso=[]; face_geo=[]
    for f in faces:
        xx,h,d=q[f].mean(0)
        arm=arms[f].mean()
        if arm<.20 and .88<h<1.38:torso.append(f)
        if h>1.49 and d<-.012:face_geo.append(f)
        if h>1.286 and h<1.416 and d>.031 and abs(xx)<.135 and arm<.20:continue
        if arm>.22 or (arm>.034 and abs(xx)>.115 and h>1.283 and d>-.077):
            m=3 if h<.87 else 4
        elif h<.31:continue
        elif h<1.005:m=3
        elif h<1.192:continue
        elif h>1.635 or (h>1.56 and d>.026):m=8
        elif sum(i in lip_ids for i in f)>=3:
            m=7 if abs(h-1.523)<.00035 else (1 if h>1.523 else 2)
        elif sum(i in ear_ids for i in f)>2:m=6
        else:m=0
        if arm<.35 and 1.18<h<1.308 and d<-.062 and h<1.207+.045*math.sin(min(abs(xx)/.085,1)*math.pi/2):
            continue
        visible.append(f);roles.append(m)
    used=sorted(set(i for f in visible for i in f))
    local={old:i for i,old in enumerate(used)}
    body=mesh('Common_Kyra',q[used],[[local[j] for j in f] for f in visible],skin)
    for m in matlist[1:]:body.data.materials.append(m)
    for p,m in zip(body.data.polygons,roles):
        p.material_index=m
        p.use_smooth=m in (0,1,2,6,7)
    for bone,values in influence.items():
        group=body.vertex_groups.new(name=bone)
        for i in np.flatnonzero(values>.0001):
            if i in local:group.add([local[i]],min(1.0,values[i]),'REPLACE')
    mod=body.modifiers.new('MPFB joint weights','ARMATURE');mod.object=rig;body.parent=rig
    # Save the fitted shape in the editable master. The GLB uses the dressed rest.
    basis=body.shape_key_add(name='Basis')
    supported=body.shape_key_add(name='corset_shaping')
    for i,src in enumerate(used):
        dx,dy,dz=shape[src]
        basis.data[i].co-=Vector((dx,-dz,dy))
    supported.value=1
    # Keep the face and the open neckline softly graded in diffuse game light.
    tint=body.data.color_attributes.new(name='Complexion',type='BYTE_COLOR',domain='POINT')
    def gauss(t,w):return math.exp(-(t/w)**2)
    for i,idx in enumerate(used):
        a,b,c=q[idx];a=abs(a)
        tone=np.array([.738,.389,.25])
        shade=blush=0
        if b>1.47 and c<-.015:
            blush=.234*gauss(a-.049,.021)*gauss(b-1.553,.016)
            shade=.23*gauss(b-1.59,.01)*gauss(a-.031,.021)
            shade+=.22*gauss(b-1.484,.012)+.23*gauss(b-1.543,.003)*gauss(a,.014)
            shade+=.080*gauss(a-.052,.016)*gauss(b-1.54-.37*(a-.04),.009)
            shade+=.155*gauss(a-.011,.004)*gauss(b-1.558,.014)
            shade+=.14*gauss(a-.071,.014)*gauss(b-1.554,.073)
            shade+=.107*gauss(b-1.517,.002)*gauss(a,.016)
        elif b>1.12:
            shade=.23*gauss(b-1.436,.028)
            if c<-.069:
                shade+=.26*gauss(a,.017)*gauss(b-1.281,.052)
                shade+=.12*gauss(b-1.354-.08*a,.008)
                blush=.11*gauss(b-1.302,.063)
        tone*=np.array([1-.79*shade,(1-shade)*(1-blush),(1-.82*shade)*(1-.65*blush)])
        tint.data[i].color=(*tone,1)
    color=skin.node_tree.nodes.new('ShaderNodeVertexColor');color.layer_name='Complexion'
    skin.node_tree.links.new(color.outputs['Color'],skin.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    # Retain this skinned object as its own editable piece. Joining it to props
    # would discard its garment shapekey and vertex colour data.
    body.name='Kyra'
    anatomy=BVHTree.FromPolygons(q.tolist(),torso)
    head=BVHTree.FromPolygons(q.tolist(),face_geo)
    def forehead(a,h):
        hit=head.ray_cast((a,h,-.27),(0,0,1),.26)[0]
        return hit.z if hit else -.038
    fitted_eyes(q,forehead,mesh,material,curve,lash,hair)
    def bodice_weights(p):
        return blend(p[1],'spine','hip',1.045,.082)
    # Intersect radial panel seams with Kyra's supported anatomy. Below the
    # cup, bridge the free space down to the waist like a boned cuirass.
    def neckline(a,dress):
        f=max(0,math.cos(a))
        return 1.315-.054*f**.52 + .030*gauss(abs(a)-.48,.35)-.033*gauss(a,.201)+(.013 if dress else 0)
    def panel(a,h):
        front=math.cos(a); dx=math.sin(a);dz=-front
        hit=anatomy.ray_cast((dx*.30,h,dz*.30),(-dx,0,-dz),.30)[0]
        rx=np.interp(h,[.91,.975,1.076,1.155,1.24,1.34],[.157,.143,.119,.14,.161,.163])
        rz=np.interp(h,[.91,.975,1.076,1.155,1.24,1.34],[.109,.097,.086,.115,.132,.095])
        dist=1/math.sqrt((dx/rx)**2+(dz/rz)**2)
        if hit:
            fitted=math.hypot(hit.x,hit.z)
            if abs(dx)>.88:fitted=min(fitted,dist+.013)
            dist=max(dist,fitted)
        return dist+.0095
    for name,base,trim,dress in [('Normal',navy,gold,False),('Dress',gown,gown_hi,True)]:
        n=56;angles=[(i/n*2-1)*math.pi for i in range(n)]
        rows=[.908,.965,1.021,1.074,1.121,1.154,1.184,1.209]
        v=[];f=[];cols=[]
        for a in angles:
            top=neckline(a,dress)
            ys=rows+[1.209+(top-1.209)*u for u in [.35,.68,1.]]
            ds=[panel(a,h) for h in ys]
            for i in range(4,8):
                t=(ys[i]-ys[3])/(ys[8]-ys[3])
                ds[i]=max(ds[i],ds[3]*(1-t)+ds[8]*t)
            cols.append(ds)
        # Fair the panel edges at the underarm, where the base has an armpit fold.
        ds=np.array(cols)
        for _ in range(2):
            ds=np.maximum(ds-.002,(np.roll(ds,-1,0)+np.roll(ds,1,0)+2*ds)/4)
        for i,a in enumerate(angles):
            top=neckline(a,dress)
            for h,r in zip(rows+[1.209+(top-1.209)*u for u in [.35,.68,1.]],ds[i]):
                u=math.sin(a)*r
                if h<=.975:
                    # Each corset panel ends directly beneath the diagonal belt.
                    foot=.946-.318*u
                    h=foot+(1.021-foot)*(h-.908)/.113
                    r=panel(a,h)
                    u=math.sin(a)*r
                v.append((u,h,-math.cos(a)*r))
        for i in range(n):
            for j in range(10):
                u=i*11+j;w=((i+1)%n)*11+j
                f.append((u,u+1,w+1,w))
        panel_obj=mesh(name+'_Bodice',v,f,base,bodice_weights,0,.003)
        for p in panel_obj.data.polygons:p.use_smooth=False
        edge=[(a*1.003,h+.0003,d*1.003) for a,h,d in v[10::11] if d<-.084]
        curve(name+'_Facing',edge,.0044,trim,bodice_weights,res=2)
        for i in [3,n-3,n//2-5,n//2+5]:
            curve(name+'_Dart',[(x*1.014,h,z*1.014) for x,h,z in v[i*11:i*11+11]],.002,trim,bodice_weights,res=1)
    return body,anatomy

def fitted_eyes(q,forehead,mesh,material,curve,lash,hair):
    """Anchor a curved corneal surface and ink to the actual hm08 eyelid loops."""
    upper=[13360,13365,13363,13364,13369,13371,13359,13352,13353,13358,13357,13356,13355,13354,13377]
    lower=[13360,13361,13362,13378,13367,13368,13370,13372,13373,13374,13366,13379,13375,13376,13377]
    # Paint the iris, limbal ring and catchlight in local corneal coordinates.
    eye=material('Amethyst iris',(.77,.72,.66),0,.41)
    size=256
    y,x=(np.mgrid[:size,:size]+.5)/size-.5
    x*=.042;y*=.042
    r=np.hypot(x,y)/.0078
    lum=np.clip(.53-65*y,0,1)*(.78+.14*np.sin(29*np.arctan2(y,x)+4*r))
    rgb=np.zeros((size,size,4));rgb[:,:,3]=1
    rgb[:,:,:3]=np.array([.821,.757,.713])[None,None,:]*(1-.29*np.clip(y/.007,0,1))[:,:,None]
    for c in range(3):
        chan=rgb[:,:,c]
        chan[r<1]=(.12,.068,.14)[c]
        chan[r<.84]=(.205,.118,.24)[c]+(.396,.30,.416)[c]*lum[r<.84]
        chan[r<.47]=(.067,.041,.092)[c]
        chan[np.hypot(x+.0024,y-.0021)<.00125]=1.
        chan[np.hypot(x-.0022,y+.0036)<.0006]=.9
    tex=bpy.data.images.new('Amethyst eye paint',size,size,alpha=True)
    tex.pixels.foreach_set(rgb.astype('f').ravel());tex.pack()
    pic=eye.node_tree.nodes.new('ShaderNodeTexImage');pic.image=tex
    bsdf=eye.node_tree.nodes.get('Principled BSDF')
    eye.node_tree.links.new(pic.outputs['Color'],bsdf.inputs['Base Color'])
    eye.node_tree.links.new(pic.outputs['Color'],bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value=.17
    brow=material('Aubergine brow',(.068,.008,.052),0,.76)
    for s in (-1,1):
        up=q[upper].copy();lo=q[lower].copy()
        up[:,0]*=s;lo[:,0]*=s
        centre=(up[7]+lo[6])*.5
        cx=s*.0306;cy=centre[1]+.00058
        contour=np.concatenate((up,lo[-2:0:-1]))
        v=[(cx,cy,centre[2]-.0025)];f=[]
        n=len(contour)
        for t in [.36,.67,.91,1.005]:
            for p in contour:
                a=(1-t)*np.array(v[0])+t*p
                a[2]-=.0032*t*(1-t)
                v.append(tuple(a))
        for i in range(n):
            j=(i+1)%n
            f.append((0,i+1,j+1))
            for k in range(3):
                a=k*n+1;f.append((i+a,i+a+n,j+a+n,j+a))
        if s<0:f=[face[::-1] for face in f]
        obj=mesh('Common_Cornea',v,f,eye,'head')
        uv=obj.data.uv_layers.new(name='Iris')
        for loop in obj.data.loops:
            a,b,d=v[loop.vertex_index]
            uv.data[loop.index].uv=((a-cx)/.042+.5,(b-cy)/.042+.5)
        ridge=[(a,b+.0003,c-.00104) for a,b,c in up]
        ridge+=[(s*.051,cy+.004,forehead(s*.051,cy+.004)-.001)]
        curve('Common_Lash',ridge,.00174,lash,'head',[.09,.12,.19,.31,.51,.73,.85,1,1.02,1.06,1.06,1.02,.92,.78,.62,.045],res=2)
        curve('Common_Lower_lash',[(a,b,c-.00055) for a,b,c in lo[7:]],.00064,brow,'head',[.06,.15,.25,.61,.8,.9,.95,1],res=2)
        path=[(.012,1.5975,.00245),(.019,1.5985,.0031),(.032,1.601,.0033),(.041,1.603,.0028),(.047,1.602,.00185),(.055,1.597,.00015)]
        v=[];f=[]
        for i,(a,b,w) in enumerate(path):
            h=b+(.0012 if s>0 else 0)*i/len(path)
            for d in (-w,w):
                v.append((a*s,h+d,forehead(a*s,h+d)-.0024))
            if i:f.append((i*2-2,i*2-1,i*2+1,i*2))
        mesh('Common_Brow',v,f if s>0 else [p[::-1] for p in f],brow,'head',0,.0007)
