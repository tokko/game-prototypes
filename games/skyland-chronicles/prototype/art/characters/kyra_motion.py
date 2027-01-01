"""Kyra's editable Blender action library and two independently skinned riding-coat panels.
Coordinates are in the game's Y-up authoring space, facing -Z.
"""
import bpy
from math import sin, cos, pi, sqrt
from mathutils import Vector, Quaternion, Euler, Matrix

SIDES = [(1, 'R'), (-1, 'L')]
DOWN = Vector((0, -1, 0))
Y = Vector((0, 1, 0))
X = Vector((1, 0, 0))

def coat_bones(joints):
    for side, label in SIDES:
        parent = 'hip'
        for i in range(4):
            name = f'hem_{label}_{i}'
            joints[name] = ((side * (.099 + i * .022), .90 - i * .155, .095 + .023*i), parent)
            parent = name

def riding_coat(mesh, material, lining):
    # The upper edge follows the belt around the hip. The cut widens and turns
    # towards the viewer below the seat, revealing two separate satin facings.
    silk = material('Garnet twill', (.29,.008,.102), .01, .61)
    lit = material('Raised raspberry fold', (.377,.015,.154), .02, .54)
    dim = material('Mulberry fold', (.191,.004,.065), 0, .66)
    hem = material('Wine silk edging', (.281,.008,.087), .04, .48)
    columns = [0,.07,.17,.27,.39,.5,.61,.74,.85,.92,.975,1.]
    for side,label in SIDES:
        def weights(p):
            k = min(3,max(0,(.872-p[1])/.155))
            a=min(2,int(k)); t=k-a
            pin = min(1,max(0,(p[1]-.759)/.104))
            return {'hip':pin,f'hem_{label}_{a}':(1-t)*(1-pin),f'hem_{label}_{a+1}':t*(1-pin)}
        v=[]; f=[]; bands=[]; cols=len(columns)
        for i in range(22):
            t=i/21
            for j,u in enumerate(columns):
                # Wrap from the centre back around each hip to the front vent.
                # The top follows the belt seam. Release the outer corner only
                # below the widest part of the hip, clear of the advancing leg.
                a=u*2.88
                root_x=.162*sin(a)
                waist=.959-side*.318*root_x
                y=waist*(1-t)+(.50-.117*u+.031*sin(u*pi*1.35+.84*side))*t
                widen=min(1,t/.225)
                roll=min(1,max(0,(t-.09)/.91))
                x0=(.162+.031*widen)*sin(a-.38*widen*u)
                x=side*(.001+x0*(1-roll)+(.037+.286*u+.034*sin(u*pi))*roll)
                z=(.117+.029*widen)*cos(a-.38*widen*u)*(1-roll)
                z+=(.216-.274*u*u)*roll+.044*sin(pi*roll)
                z+=.032*sin(u*2.15*pi-.07+.92*t)*sin(pi*u)*widen
                v.append((x,y,z))
                if i and j:
                    n=i*cols+j
                    face=(n-cols-1,n-1,n,n-cols)
                    f.append(face if side>0 else tuple(reversed(face)))
                    bands.append(4 if i==21 or j==11 else 2 if j>=9 else 1 if j<=3 else 0)
        obj=mesh('Coat_'+label,v,f,silk,weights,0,.005)
        for m in [lit,dim,lining,hem]:obj.data.materials.append(m)
        for face in obj.data.polygons:
            face.use_smooth=False
            face.material_index=bands[face.index] if face.index<len(f) else 3 if face.index<2*len(f) else 4

def rot(x=0,y=0,z=0):
    return Euler((x,y,z),'ZYX').to_quaternion()

def bend_leg(start, end, outward, yaw, heel):
    # Solve the knee in a pole plane with the measured thigh and calf lengths.
    d = end - start
    dist=min(.74994,max(.08,d.length)); d.normalize()
    pole=Vector((outward,.12,-1))
    pole=(pole-d*d.dot(pole)).normalized()
    u=(.395**2-.355**2+dist**2)/(2*dist)
    upper = d*u+pole*sqrt(max(0,.395**2-u*u))
    thigh=DOWN.rotation_difference(upper)
    shin=DOWN.rotation_difference(d*dist-upper)
    foot=Quaternion(Y,yaw)@Quaternion(X,-heel)
    return thigh,thigh.inverted()@shin,shin.inverted()@foot

def cafe_contact(q,translation,hips):
    # The supporting elbow lies where the upper arm and the curled glove can
    # both reach the tabletop. Intersect their two circles on the contact plane.
    torso=q['spine']
    chin=hips+torso@(Vector((0,.54,0))+q['head']@Vector((-.009,.022,-.048)))
    for side,label in SIDES:
        upper='upper_'+label
        s=hips+torso@(Vector((side*.178,.414,0))+translation[upper])
        plane=.81 if side<0 else .819
        centre=Vector((s.x,plane,s.z))
        reach=sqrt(max(0,.252**2-(s.y-plane)**2))
        if side<0:
            flat=Vector((chin.x,plane,chin.z))-centre
            length=flat.length
            flat.normalize()
            radius2=max(0,.314**2-(chin.y-plane)**2)
            along=min(reach,max(-reach,(reach*reach-radius2+length*length)/(2*length)))
            e=centre+flat*along+Vector((flat.z,0,-flat.x))*sqrt(max(0,reach*reach-along*along))
            fore=DOWN.rotation_difference((chin-e).normalized())
            wrist=Quaternion()
        else:
            e=centre+Vector((.98,0,.199))*reach
            fore=DOWN.rotation_difference(Vector((-.31,-.129,-.942)))
            wrist=fore.inverted()@Quaternion(X,pi/2-.021)
        arm=DOWN.rotation_difference((e-s).normalized())
        q[upper]=torso.inverted()@arm
        q['fore_'+label]=arm.inverted()@fore
        q['hand_'+label]=wrist

def pose_at(name,t):
    # t spans one complete cycle. Each planted ankle stays still in world space
    # over its support interval. The toe rolls off before the knee swings forward.
    phase=2*pi*t
    walk=name in ('Walk','Run')
    run=name=='Run'
    airborne=name in ('Jump','Chute')
    dip=sin(pi*t)**2
    body=(-.035,.035,.01)
    head=(.015,-.03,0)
    sway=0
    hips=Vector((-.006,.919+.003*sin(phase),0))
    if name=='Idle':
        hips.x=-.018+.003*sin(phase)
        body=(-.035,.053,.034+.006*sin(phase))
        head=(.018,-.054,-.032)
    if walk:
        hips.x=.036*sin(phase+.19)
        hips.y=(.78 if run else .856)+(.052 if run else .031)*(1-cos(2*phase))*.5
        sway=.185*cos(phase)
        body=(-.27 if run else -.086,-.376*cos(phase-.22),-.072*sin(phase+.11))
        head=(.19 if run else .058,.173*cos(phase),.044*sin(phase))
    elif name=='Ride':
        hips=Vector((0,.927,-.15)); body=(-.253,-.22,-.13+.012*sin(phase)); head=(.095,-.43,.017)
    elif name=='Sit':
        hips=Vector((-.019,.586,-.088)); body=(-.36,-.09,.025); head=(.127,-.565+.018*sin(phase),-.049)
    elif name=='Strike':
        hips=Vector((.022,.884-.126*dip,-.067*dip))
        sway=.185-.365*t
        body=(-.14-.197*dip,-.96+1.77*t,-.082+.077*t); head=(.24*dip,.62-1.11*t,.02)
    elif name=='Ward':
        hips=Vector((-.045,.728+.009*sin(phase),-.081))
        body=(-.44,.52,.085); head=(.304,-.38,-.041)
    elif name in ('Aim','Shot'):
        kick=sin(pi*min(1,t*3)) if name=='Shot' else 0
        hips=Vector((-.021,.899,0)); body=(-.09+.077*kick,-.29,-.025); head=(.10,-.09,.025)
    elif name=='Cast':
        hips=Vector((-.01,.883-.04*dip,0)); body=(-.12-.13*dip,.25-.76*dip,.046); head=(.15,.04,0)
    elif name=='Hurt':
        hips.y-=.08*dip; body=(.14*dip,.17*dip,-.14*dip); head=(-.23*dip,-.23*dip,.11*dip)
    elif airborne:
        body=(-.16 if name=='Jump' else -.07,0,.043*sin(phase)); head=(.08,0,0)
    pelvis=Quaternion(Y,sway)
    q={'hip':pelvis,'spine':rot(*body),'head':rot(*head)}
    translation={'hip':hips-Vector((0,.927,0))}
    for side,label in SIDES:
        u=(t+(0 if side==1 else .5))%1
        cycle=2*pi*u
        toe=0; height=0
        px=side*.128; pz=-.038*side; yaw=-side*.072; pole=side*.11
        if walk:
            length=.369 if run else .306
            duty=.41 if run else .56
            if u<duty:
                pz=length*(2*u/duty-1.)
                toe=(.53 if run else .48)*max(0,(u/duty-.63)/.37)**1.55
            else:
                s=(u-duty)/(1-duty)
                pz=length*cos(pi*s)
                height=(.20 if run else .115)*sin(pi*s)**1.5
                toe=(.53 if run else .48)*(1-s)**3+(.74 if run else .42)*sin(pi*s)**2
            px=side*(.096+.010*sin(cycle))
            yaw=-.06*side
        elif name=='Strike':
            px=.406 if side==1 else -.401; pz=(-.39 if side==1 else .317)*(.47+.53*dip)
            yaw=-.49 if side==1 else .76; pole=side*1.52
            if side<0: toe=.22*dip
        elif name=='Ward':
            px=.263 if side==1 else -.235; pz=.385 if side==1 else -.478
            toe=.66 if side==1 else 0; pole=.32*side
        elif name in ('Aim','Shot','Cast'):
            px=.195*side; pz=side*.123
        elif name=='Ride':
            px=.119*side; pz=-.155-.065*side
        if name=='Sit':
            legs=(rot(1.43,0,side*.084),rot(-1.54),rot(.11))
        elif airborne:
            legs=(rot(.64 if side==1 else -.29,0,.09*side),rot(-.91 if side==1 else -.36),rot(-.3))
        else:
            ankle=Vector((px,.085*cos(toe)+.161*sin(toe)+height,pz))
            start=hips+pelvis@Vector((.087*side,-.092,0))
            legs=bend_leg(start,ankle,pole,yaw,toe)
        for part,angle in zip(('thigh','shin','foot'),legs):
            q[f'{part}_{label}']=pelvis.inverted()@angle if part=='thigh' else angle
        mid=Quaternion().slerp(legs[1],.50)
        q['patella_'+label]=mid
        q['fold_'+label]=mid
        translation['fold_'+label]=mid@Vector((0,0,.033*sin(legs[1].angle*.5)**2))
        shoulder=(.04 if side==1 else -.06,.025*side,.107*side)
        elbow=.20; wrist=-.074; finger=.194; spread=.003
        if walk:
            swing=cos(cycle-.18)
            shoulder=(-.209-(.746 if run else .455)*swing,.235*side,side*(.17+.046*sin(cycle)))
            elbow=(1.10 if run else .51)-.136*swing
            wrist=-.135;finger=.448 if run else .292;spread=.005
        if name=='Idle':
            shoulder=(.05-.021*sin(phase) if side==1 else -.09+.027*sin(phase),.025*side,side*(.21+.014*cos(phase)))
            elbow=.169 if side==1 else .27
        if name=='Ride':
            translation['upper_'+label]=Vector((0,-.039,0))
            shoulder=(.45,0,.13) if side==1 else (-.06,.04,-.125)
            if side==1:elbow=1.05; wrist=-1.42;finger=.03
        elif name=='Sit':
            translation['upper_'+label]=Vector((0,0,-.023 if side<0 else .048))
            finger=.078;spread=.012
        elif name=='Ward':
            shoulder=(1.10,-.15,-.59) if side<0 else (-.21,-.16,.33)
            elbow=.42 if side<0 else .58
            if side<0:finger=-.11; spread=.245
        elif name=='Strike':
            shoulder=(1.13+1.04*dip,-.67+1.45*t,.36) if side==1 else (.56,.58,-.52)
            elbow=.71 if side==1 else 1.24; wrist=-.21
        elif name=='Cast':
            shoulder=(.33+1.29*dip,.14,.23) if side==1 else (-.35,.17,-.37)
            elbow=.87-.68*dip if side==1 else .40
            if side==1:finger=-.10; spread=.21; wrist=.36*dip
        elif name in ('Shot','Aim') and side==1:
            shoulder=(1.74+.14*kick,-.14,.11);elbow=.32
        elif airborne:
            shoulder=(.27,.05,side*(.91 if name=='Chute' else .48));elbow=.34
        elif name=='Hurt': shoulder=(.65*dip,0,side*.25);elbow=.76*dip
        q['upper_'+label]=rot(*shoulder)
        # Rigid hinged plates only follow the first part of the deltoid arc.
        axis=q['upper_'+label]@DOWN
        lift=1+axis.y
        if name!='Sit':
            translation['upper_'+label]=translation.get('upper_'+label,Vector())+Vector((0,.019*lift,.009*axis.z))
        q['mantle_'+label]=rot(.32*axis.z,-side*axis.z*.22,side*lift*.32)
        translation['mantle_'+label]=translation.get('upper_'+label,Vector())+Vector((0,.007*lift,.021*axis.z))
        q['fore_'+label]=rot(elbow)
        q['hand_'+label]=rot(wrist,(-.63 if walk or name=='Idle' else -.16)*side,.046*side)
        grip=(name in ('Strike','Shot','Aim','Ward') and side==1) or (name=='Sit' and side<0)
        for i in range(4):
            curl=(.965 if grip else finger+.044*i)
            if name in ('Ride','Sit') and side==1:curl=-.102+.022*i
            if i==0 and name in ('Shot','Aim'):curl=.34
            stem=f'finger_{label}_{i}'
            q[stem]=rot(-curl*.93,0,side*(i-1.5)*(spread-.096))
            q[stem+'_2']=rot(-curl*1.31)
            q[stem+'_3']=rot(-curl*.72)
        thumb='thumb_'+label
        q[thumb]=rot(-.22 if grip else -.06,side*(.94 if grip else .24),side*(.38 if grip else .10))
        q[thumb+'_2']=rot(.07 if grip else -.08,side*(.62 if grip else .08),.14*side)
        q[thumb+'_3']=rot(.25 if grip else .02,.17*side)
        # Wind rolls from the hip down. Advancing legs release the cloth,
        # trailing legs lift it, and the two edges settle at different rates.
        lift=.10; gust=-.067; wave=.037
        if walk:
            lift=(.34 if run else .087)+(.30 if run else .182)*max(0,-cos(cycle-.55))
            wave=.14 if run else .118; gust=-.25-.223*sin(phase-.54)
        elif name=='Ward':
            lift=.4 if side==1 else .48; gust=.64 if side==1 else .86; wave=.053
        elif name=='Strike':
            lift=.28+(.31 if side==1 else .49)*dip; gust=-.83*sin(pi*t)-.21; wave=.141
        elif name=='Chute':
            lift=.88; wave=.159; gust=.05
        elif name=='Ride':
            lift=.14; gust=-.32; wave=.078
        elif name=='Jump':
            lift=.56; gust=-.14; wave=.101
        for i in range(4):
            lag=phase-i*.59+side*.61
            fold=sin(lag)*wave
            turn=side*.049 if i==0 else .009*side
            swing=gust*(.74,.35,.08,-.09)[i]
            q[f'hem_{label}_{i}']=rot(-lift*(.83,.42,.04,-.23)[i]+fold*.51,
                side*wave*cos(lag)*.81, turn+swing+fold*.66)
    # Head turn initiates the plait motion. Its weighted tip follows later.
    sweep=-.18
    if name=='Ward': sweep=.701
    elif name=='Strike': sweep=-.3-.946*sin(pi*t)
    elif name=='Shot':sweep=-.28+.07*sin(phase)
    elif walk: sweep=-.19+.228*sin(phase-.62)
    elif name=='Ride':sweep=-.23
    q['braidRoot']=rot(-.089 if walk else -.092,0,sweep)
    for i in range(6):
        wave=phase-i*.55
        q[f'braid_{i}']=rot(-.030+(.067 if walk else .023)*sin(wave),
                              .025*sin(wave+.5),-.006+.076*cos(wave)*(1 if walk else .59)+(.118 if name=='Strike' and i>=3 else 0))
    if name=='Sit':cafe_contact(q,translation,hips)
    return q,translation

def animate(rig):
    scene=bpy.context.scene
    scene.render.fps=30
    scene.frame_start=1; scene.frame_end=61
    rig.animation_data_create()
    actions=[]
    # Each clip is an ordinary editable Blender action on this exact armature.
    basis=Matrix.Rotation(pi/2,3,'X').to_quaternion()
    space={b.name:b.matrix_local.to_quaternion().inverted()@basis for b in rig.data.bones}
    for b in rig.pose.bones:b.rotation_mode='QUATERNION'
    for name,length in [('Idle',60),('Walk',24),('Run',18),('Ride',60),('Ward',36),
                        ('Strike',20),('Cast',22),('Shot',10),('Aim',42),('Hurt',10),
                        ('Sit',60),('Chute',32),('Jump',22)]:
        action=bpy.data.actions.new(name)
        action.use_fake_user=True
        actions.append(action); rig.animation_data.action=action
        previous={}
        for frame in range(0,length+1,2):
            q,move=pose_at(name,frame/length)
            for b in rig.pose.bones:
                n=b.name; basis=space[n]
                a=basis@q.get(n,Quaternion())@basis.inverted()
                if n in previous and previous[n].dot(a)<0:a.negate()
                previous[n]=a
                b.rotation_quaternion=a
                b.keyframe_insert(data_path='rotation_quaternion',frame=1+frame,group=n)
                if n in ('hip','upper_R','upper_L','mantle_R','mantle_L','fold_R','fold_L'):
                    b.location=basis@move.get(n,Vector())
                    b.keyframe_insert(data_path='location',frame=1+frame,group=n)
        # Interpolate small rotations through the shortest arc during sampling.
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for curve in bag.fcurves:
                        for k in curve.keyframe_points:k.interpolation='LINEAR'
    rig.animation_data.action=None
    for b in rig.pose.bones:b.matrix_basis.identity()
    scene.frame_set(1)
    return actions
