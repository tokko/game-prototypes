"""Three sampled body-study clips in the existing Y-up gameplay frame."""
from math import sin, cos, pi, sqrt, radians
from mathutils import Vector, Quaternion, Matrix
import numpy as np
import bpy

X = Vector((1,0,0))
Y = Vector((0,1,0))
Z = Vector((0,0,1))
DOWN = -Y
STRIDE = 1.094


def ease(a,b,x):
    t = min(1,max(0,(x-a)/(b-a)))
    return t*t*(3-2*t)


def rot(x=0,y=0,z=0):
    return Quaternion(Y,y) @ Quaternion(X,x) @ Quaternion(Z,z)


def walk_foot(u):
    # Heel landing, flat plant, toe roll, swing-through and heel preparation.
    duty = .56
    if u <= duty:
        pitch = .126*(1-ease(0,.109,u))-.368*ease(.378,duty,u)
        return STRIDE*(u-.257), pitch, 0
    v = (u-duty)/(1-duty)
    s = ease(0,1,v)
    pitch = -.368*(1-s) - .335*sin(pi*v)**2 + .126*s
    # Match the translation tangent on both sides of the contact interval.
    return STRIDE*(u-.257-s), pitch, .068*sin(pi*v)**2


def animate(rig, joints, q):
    p = {n:Vector(pos) for n,(pos,parent) in joints.items()}
    supports = {s:q[(q[:,0]*s>0)&(q[:,1]<.053)] for s in (-1,1)}

    def pose(name,t):
        phase = 2*pi*t
        walk = name=="Walk"
        reach = ease(.035,.70,t) if name=="Raise" else 0
        breath = sin(phase) if name=="Idle" else 0
        pelvic = rot()
        translation = Vector((-.006+.003*breath,-.008+.0015*breath,0))
        chest = rot(-.001-.009*breath,.019+.009*breath,.009)
        head = rot(.008+.004*breath,-.024-.012*breath,-.009)
        if walk:
            pelvic = rot(.004,.126*cos(phase-.11),-.028*sin(phase+.09))
            translation = Vector((.033*sin(phase-.04),-.042+.029*sin(phase-.13)**2,0))
            chest = rot(.055,-.252*cos(phase-.30),.049*sin(phase-.07))
            head = rot(-.047,.098*cos(phase-.30),-.017*sin(phase-.16))
        elif reach:
            translation.x -= .013*reach
            chest = rot(-.038*reach,.019-.056*reach,.009+.019*reach)
            head = rot(.008-.104*reach,-.024+.25*reach,-.009-.046*reach)
        rotations = {"hip":pelvic,"spine":chest,"head":head}
        shifts = {"hip":translation}
        for s, label in ((1,"R"),(-1,"L")):
            key = "_"+label
            def limb(n):
                return p[n+key]
            u = (t + (.5 if s==-1 else 0))%1
            alpha = 2*pi*u
            # Rigid contact surface, including the actual asymmetry of the MPFB sole.
            target = limb("foot").copy()
            foot = rot()
            if walk:
                z,pitch,lift = walk_foot(u)
                foot = rot(pitch,-s*.035)
                transformed = (supports[s]-np.array(limb("foot")))@np.array(foot.to_matrix()).T
                # During toe-off, compensate the horizontal roll about the load point.
                pivot = Vector((0,-limb("foot").y,.033 if pitch>=0 else -.183))
                shift = foot@pivot-pivot
                target = Vector((s*.084-shift.x,-transformed[:,1].min()+lift,z-shift.z))
            else:
                target.z += -.019*s
                target.x = s*.135
            start = p["hip"]+translation+pelvic@(limb("thigh")-p["hip"])
            d = target-start
            a = limb("shin")-limb("thigh")
            b = limb("foot")-limb("shin")
            dist = d.length
            if dist > a.length+b.length+1e-5:
                raise RuntimeError(f"Unreachable foot {name} {u:.4f}, excess {(dist-a.length-b.length)*1000:.2f} mm")
            d.normalize()
            pole = Vector((s*.104,0,-1))
            pole = (pole-d*pole.dot(d)).normalized()
            axial = (a.length_squared-b.length_squared+dist*dist)/(2*dist)
            knee = d*axial+pole*sqrt(max(0,a.length_squared-axial*axial))
            femur = a.rotation_difference(knee)
            tibia = b.rotation_difference(target-start-knee)
            rotations["thigh"+key] = pelvic.inverted()@femur
            bend = femur.inverted()@tibia
            rotations["shin"+key] = bend
            rotations["foot"+key] = tibia.inverted()@foot
            middle = Quaternion().slerp(bend,.5)
            rotations["patella"+key] = middle
            rotations["fold"+key] = middle
            shifts["fold"+key] = middle@Vector((0,0,.026*sin(.5*bend.angle)**2))
            # The mantle and humeral head translate together over an elevating
            # clavicle, with a shallower rotation on the scapular skin.
            amount = reach if s==1 else 0
            swing = cos(alpha-.22) if walk else 0
            flex = -.068-.332*swing+.009*breath
            spread = radians(15.7 if walk else 14.5) + (.016*sin(alpha-.16) if walk else 0)
            elbow = .225+(.16-.095*swing if walk else 0)
            spread_fore = radians(16.7 if walk else 17)
            if amount:
                flex = flex*(1-amount)-.178*amount
                spread += (radians(149.5)-spread)*amount
                spread_fore += (radians(151)-spread_fore)*amount
                elbow += .29*sin(pi*amount) + (.117-.225)*amount
            shift = Vector((-s*.022*amount,.065*amount+.0012*breath,-.009*amount))
            shifts["upper"+key] = shifts["mantle"+key] = shift
            du = (limb("fore")-limb("upper")).normalized()
            df = (limb("hand")-limb("fore")).normalized()
            # Flexion is applied in the local scapular plane throughout abduction.
            up = rot(z=s*spread) @ rot(x=flex*(1-amount)+.155*amount)
            low = rot(z=s*spread_fore) @ rot(x=flex*(1-amount)+.155*amount+elbow)
            qu = up@DOWN.rotation_difference(du).inverted()
            qf = low@DOWN.rotation_difference(df).inverted()
            rotations["upper"+key] = qu
            rotations["mantle"+key] = rot(x=flex*.20,z=s*(1.008*amount-.015))
            rotations["fore"+key] = qu.inverted()@qf
            palm = rot(z=s*(.054+.024*swing+(radians(148)-.054)*amount))@rot(x=.055+flex+elbow*.55+.25*amount)
            rotations["hand"+key] = qf.inverted()@palm@rot(x=-.108,z=-s*.12)
            for i in range(4):
                curl = (.054+.032*i+.026*breath)*(1-amount)
                for k,scale in [("",1),("_2",1.24),("_3",.51)]:
                    rotations[f"finger_{label}_{i}"+k] = rot(z=-s*curl*scale)
        return rotations, shifts

    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 0,120
    rig.animation_data_create()
    basis = Matrix.Rotation(pi/2,3,"X").to_quaternion()
    space = {b.name:b.matrix_local.to_quaternion().inverted()@basis for b in rig.data.bones}
    for b in rig.pose.bones:
        b.rotation_mode = "QUATERNION"
    for name,length,step in [("Idle",120,4),("Walk",30,1),("Raise",60,2)]:
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        rig.animation_data.action = action
        previous = {}
        for frame in range(0,length+1,step):
            angles, shifts = pose(name,frame/length)
            for n, angle in angles.items():
                b = rig.pose.bones[n]
                r = space[n]@angle@space[n].inverted()
                if n in previous and previous[n].dot(r)<0:
                    r.negate()
                previous[n] = r
                b.rotation_quaternion = r
                b.keyframe_insert(data_path="rotation_quaternion",frame=frame,group=n)
                if n in shifts:
                    b.location = space[n]@shifts[n]
                    b.keyframe_insert(data_path="location",frame=frame,group=n)
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for curve in bag.fcurves:
                        for k in curve.keyframe_points:
                            k.interpolation = "LINEAR"
    rig.animation_data.action = None
    for b in rig.pose.bones:
        b.matrix_basis.identity()
    scene.frame_set(0)
