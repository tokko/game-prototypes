"""Reference sections and hm08 skin over the gameplay joint tree. All distances in metres."""
import numpy as np


def unit(x):
    return x / np.linalg.norm(x)


def ease(a, b, x):
    u = np.clip((x-a)/(b-a), 0, 1)
    return u*u*(3-2*u)


def spline(x, ticks, values):
    """Cubic Hermite interpolation with monotone slopes, constant beyond the end knots."""
    t, y = np.array(ticks), np.array(values)
    d = np.diff(y) / np.diff(t)
    slope = np.r_[d[0], np.where(d[1:]*d[:-1] > 0, 2*d[1:]*d[:-1]/np.where(abs(d[1:]+d[:-1]) > 1e-10, d[1:]+d[:-1], 1), 0), d[-1]]
    i = np.clip(np.searchsorted(t, x)-1, 0, len(t)-2)
    span = t[i+1]-t[i]
    u = np.clip((x-t[i])/span, 0, 1)
    return ((1-u)**2*((1+2*u)*y[i]+u*span*slope[i])
            + u*u*((3-2*u)*y[i+1]+(u-1)*span*slope[i+1]))


# Source height, fitted height, source medial/lateral half-width, target medial/lateral,
# source forward/rear extent, target forward/rear extent, in mm. Positive Z is posterior.
# The front target axis is sheet pixel 404.5. The side ankle axis is pixel 873.
SECTIONS = [
    (   0,   0,126,209,120,222,-190, 12,-188, 54),
    (  10,  14,126,209,121,221,-190, 12,-188, 55),
    (  30,  38,133,201,125,209,-141, 13,-145, 55),
    (  70,  86,140,189,123,185, -74,  9, -71, 41),
    ( 110, 142,140,188,124,182, -55,  7, -39, 41),
    ( 170, 214,134,190,115,184, -53, 13, -40, 47),
    ( 230, 273,122,196,100,193, -58, 24, -53, 56),
    ( 290, 336,107,201, 80,200, -65, 32, -65, 70),
    ( 330, 380,100,203, 70,203, -70, 35, -72, 72),
    ( 370, 423, 98,200, 70,201, -74, 32, -75, 66),
    ( 410, 471, 93,193, 72,186, -77, 24, -82, 47),
    ( 450, 525, 80,183, 62,166, -99,  7,-101, 24),
    ( 470, 550, 74,178, 53,165,-106,  2,-108, 20),
    ( 490, 576, 69,175, 49,162,-110,  1,-109, 20),
    ( 530, 623, 61,171, 43,165,-116,  6,-121, 26),
    ( 590, 695, 45,173, 29,177,-126, 18,-146, 41),
    ( 650, 761, 29,180, 13,187,-132, 25,-158, 47),
    ( 710, 833, 16,180,  4,191,-129, 33,-166, 48),
    ( 730, 856, 13,179,  3,189,-127, 43,-166, 58),
    ( 750, 878,  0,178,  0,187,-124, 58,-163, 77),
    ( 790, 924,  0,174,  0,177,-114, 82,-158, 91),
    ( 830, 967,  0,168,  0,161,-111, 91,-148, 88),
    ( 870,1004,  0,157,  0,150,-118, 84,-152, 74),
    ( 910,1040,  0,145,  0,133,-122, 55,-154, 48),
    ( 950,1077,  0,128,  0,111,-125, 29,-152, 22),
    ( 990,1114,  0,108,  0, 89,-121, 16,-149, 16),
    (1010,1135,  0,105,  0, 85,-122, 14,-151, 17),
    (1030,1161,  0,105,  0, 87,-125, 16,-154, 20),
    (1050,1192,  0,108,  0, 98,-129, 21,-161, 25),
    (1070,1223,  0,111,  0,109,-133, 27,-161, 36),
    (1090,1247,  0,127,  0,118,-175, 33,-180, 48),
    (1110,1265,  0,142,  0,124,-186, 41,-187, 56),
    (1150,1291,  0,152,  0,127,-194, 59,-192, 67),
    (1170,1306,  0,148,  0,126,-182, 66,-183, 71),
    (1190,1322,  0,144,  0,123,-166, 71,-170, 73),
    (1210,1338,  0,141,  0,122,-151, 74,-150, 73),
    (1230,1350,  0,142,  0,124,-136, 75,-127, 73),
    (1250,1360,  0,150,  0,135,-121, 75,-111, 72),
    (1270,1371,  0,158,  0,147,-106, 72,-100, 70),
    (1290,1383,  0,126,  0,120, -90, 67, -84, 66),
    (1310,1397,  0,132,  0,125, -74, 58, -69, 62),
    (1330,1411,  0, 99,  0, 98, -65, 42, -57, 57),
    (1350,1428,  0, 63,  0, 61, -66, 28, -48, 49),
    (1370,1455,  0, 46,  0, 44, -72, 20, -48, 38),
    (1390,1481,  0, 44,  0, 43,-123, 13,-102, 34),
    (1410,1502,  0, 46,  0, 46,-134, 11,-106, 39),
    (1450,1545,  0, 76,  0, 77,-147, 18,-119, 53),
    (1490,1587,  0, 82,  0, 83,-139, 41,-111, 81),
    (1530,1630,  0, 68,  0, 70,-136, 43,-108, 83),
    (1595.785,1700,0,60,  0, 62,-110, 30, -82, 70),
]


def fit(base, marks, faces, source, groups):
    x, y, z = base.T
    count = len(base)
    table = np.array(SECTIONS, dtype=float).T / 1000
    h, H, inner, outer, I, O, front, back, F, B = table
    sx, sz = (O-I)/(outer-inner), (B-F)/(back-front)
    tx, tz = I-inner*sx, F-front*sz
    # Keep one scale over the visible face and skull to avoid contour kinks.
    sz[h>=1.37] = np.interp(h[h>=1.37], [1.37,1.39,1.45,1.49], [.94,.99,1.04,1.06])
    tz[h>=1.37] = np.interp(h[h>=1.37], [1.37,1.39,1.45,1.49], [.019,.022,.032,.037])
    def body_map(points):
        u, v, w = points.T
        return np.stack((u*spline(v,h,sx)+np.sign(u)*spline(v,h,tx),
                         spline(v,h,H), w*spline(v,h,sz)+spline(v,h,tz)), axis=-1)
    q = body_map(base)
    # Continuous fabric bridges fine surface features and the centre front and back seams.
    adj = np.asarray(faces, dtype=int)
    edges = np.vstack([adj[:,[i,i-1]] for i in range(4)])
    a, b = edges.T
    degree = np.maximum(1, np.bincount(a, minlength=count))
    def relax(pts, weight, iterations):
        for _ in range(iterations):
            mean = np.stack([np.bincount(a, weights=v[b], minlength=count)/degree for v in pts.T], axis=1)
            pts += (mean-pts)*weight[:,None]
    X, Y, Z = q.T
    # Smooth the underbust transition without moving the rib cage or waist.
    front_panel = ease(-.065,-.127,Z)*ease(.16,.12,abs(X))*ease(1.158,1.222,Y)*ease(1.39,1.31,Y)
    q[:,2] -= .046*np.exp(-(X/.055)**2)*np.exp(-((Y-1.28)/.059)**2)*front_panel
    q[:,2] += .005*np.exp(-((abs(X)-.091)/.014)**2-((Y-1.293)/.012)**2)*front_panel
    # Soften the lower suit and its navel and seat indentations.
    lower = ease(.878,.911,Y)*ease(1.104,1.001,Y)*ease(.075,.018,abs(X))
    smooth = ease(.836,.889,Y)*ease(1.20,1.084,Y)*ease(.063,.021,abs(X))
    front_rise = np.exp(-(X/.060)**2-((Y-.895)/.043)**2)*ease(-.026,-.091,Z)
    q[:,2] -= .009*lower*ease(-.080,-.126,Z)+.029*front_rise
    q[:,1] -= .011*front_rise
    q[:,2] += .015*lower*ease(.026,.066,Z)
    relax(q, .46*smooth + .37*front_panel, 4)
    relax(q, .29*front_panel*ease(.044,.018,abs(abs(X)-.09))*ease(.05,.022,abs(Y-1.29)), 4)
    # Settle the extra fabric across the upper valley, preserving the paired contours.
    q[:,2] -= .008*front_panel*np.exp(-((Y-1.292)/.045)**2)
    q[:,2] += .004*front_panel
    # The taut suit spans the inframammary crease, with a shallower centre
    # valley and a gradual change of slope into the upper abdominal plane.
    lower_panel = ease(1.171,1.212,Y)*ease(1.303,1.248,Y)*ease(-.048,-.109,Z)*ease(.134,.098,abs(X))
    q[:,2] -= .017*lower_panel*np.exp(-((abs(X)-.070)/.040)**2-((Y-1.225)/.035)**2)
    relax(q, .46*lower_panel, 5)
    relax(q, .30*front_panel, 2)
    # Return the smoothed envelope to the sheet's 190 mm anterior projection
    # and approximately 125 mm lateral extent before the volume operation.
    correction = ease(1.165,1.23,Y)*ease(1.375,1.325,Y)
    q[:,2] += .0121*ease(-.110,-.184,Z)*correction
    q[:,0] *= 1+.038*ease(-.050,-.121,Z)*correction*ease(.16,.129,abs(X))
    # Prevent any residual local point on the fitted suit.
    for sign in (-1,1):
        m = (X*sign>.055)&(X*sign<.117)&(Y>1.246)&(Y<1.322)&(Z<-.172)
        xx, yy = X[m]*sign-.073, Y[m]-1.282
        design = np.stack([np.ones_like(xx), xx, yy, xx*xx, xx*yy, yy*yy], axis=1)
        approximation = design @ np.linalg.lstsq(design, Z[m], rcond=None)[0]
        Z[m] += (approximation-Z[m])*ease(.041,.015,np.hypot(xx-.017,yy-.009))
    joints = {"hip": ((0,1.003,-.014), None), "spine": ((0,1.003,-.014),"hip"),
              "head": ((0,1.481,.001),"spine")}
    W = {}
    sides = [(1,"R","l"), (-1,"L","r")]
    arm_total = np.zeros(count)
    clav_total = np.zeros(count)
    for s, label, side in sides:
        suffix = "."+side.upper()
        def weight(*prefix):
            return sum(w for name,w in source.items() if name.endswith(suffix) and name.startswith(prefix))
        def mark(name):
            return marks[side+"-"+name]
        def joint(name, p, parent):
            joints[name+"_"+label] = (tuple(p),parent)
        thigh, knee, ankle = body_map(np.array([mark(k) for k in ("upper-leg","knee","ankle")]))
        # Place hip slightly anterior to the MPFB pivot. Keep a positive knee pole.
        thigh[2] = -.016
        knee[2] = -.046
        ankle[2] = .002
        joint("thigh", thigh, "hip")
        joint("shin", knee, "thigh_"+label)
        joint("foot", ankle, "shin_"+label)
        joint("patella", knee, "thigh_"+label)
        joint("fold", knee, "thigh_"+label)
        wt, wk, wo = weight("upperleg"), weight("lowerleg"), weight("foot","toe")
        # A small separation at the native second and third toe web.
        web = np.exp(-((abs(q[:,0])-.170)/.009)**2-((q[:,2]+.147)/.010)**2)
        q[:,0] += s*.0027*web*(weight("toe3")-weight("toe2"))
        # A rigid sole right up to the heel. Split the compression and extension loops.
        rigid = ease(.121,.072,q[:,1])
        wo += wk*rigid
        wk *= 1-rigid
        leg = wt+wk
        signed = np.clip((q[:,1]-knee[1])/.082,-1,1)
        bend = (1-abs(signed))*leg
        inner_knee = ease(-.064,-.012,q[:,2])
        W["thigh_"+label] = np.maximum(0,signed)*leg
        W["shin_"+label] = np.maximum(0,-signed)*leg
        W["patella_"+label] = bend*(1-inner_knee)
        W["fold_"+label] = bend*inner_knee
        W["foot_"+label] = wo
        # The sheet's relaxed A-rest, with the forearm in slight forward flexion.
        A, E, P = np.array([mark(k) for k in ("shoulder","elbow","hand")])
        shoulder = np.array([s*.147,1.344,-.010])
        elbow = np.array([s*.207,1.134,-.019])
        wrist = np.array([s*.306,.930,-.070])
        joint("upper", shoulder, "spine")
        joint("mantle", shoulder, "spine")
        joint("fore", elbow, "upper_"+label)
        joint("hand", wrist, "fore_"+label)
        def triad(down, span):
            d = unit(down)
            r = unit(span-d*span.dot(d))
            return np.stack([d,r,np.cross(d,r)], axis=0)
        def map_segment(start, end, target_a, target_b, radii):
            v = np.array([0,0,1.])
            frame = triad(end-start,v)
            target = triad(target_b-target_a,v)
            axial, wide, deep = ((base-start)@frame.T).T
            u = axial/np.linalg.norm(end-start)
            radius = spline(u, [0,.24,.52,.79,1], radii)
            return target_a + np.stack([u*np.linalg.norm(target_b-target_a),wide*radius,deep*radius],axis=1)@target
        wu, wf = weight("upperarm"), weight("lowerarm")
        wp = weight("wrist","metacarpal","finger")
        wc = weight("clavicle","shoulder")
        arm = wu+wf+wp
        arm_total += arm
        # Map palm using the MCP line as the transverse axis. Keep the thumb web and
        # individual phalanges, while rotating the palm inward from MPFB's stock rest.
        frame = triad(mark("finger-3-1")-P, mark("finger-5-1")-mark("finger-2-1"))
        hand_basis = triad(np.array([s*.122,-1,-.114]), np.array([s*.11,0,1.]))
        hand_transform = frame.T @ np.diag([1.088,1.07,1.09]) @ hand_basis
        def palm(points):
            return (points-P)@hand_transform+wrist
        phalanx = {}
        for digit in range(1,6):
            parent = "hand_"+label
            for part in range(1,4):
                name = ("thumb_"+label if digit==1 else f"finger_{label}_{digit-2}")
                if part>1:
                    name += "_"+str(part)
                joints[name] = (tuple(palm(mark(f"finger-{digit}-{part}"))),parent)
                parent = name
                phalanx[name] = source[f"finger{digit}-{part}"+suffix]
        upper = map_segment(A,E,shoulder,elbow,[.97,.986,1.042,1.032,1.008])
        fore = map_segment(E,P,elbow,wrist,[1.008,1.105,1.094,1.08,1.10])
        # Blend the shoulder cap in the same frame as the clavicle. Attenuate radial
        # correction toward the spine to preserve a continuous trapezius surface.
        cap = wc*ease(.041,.165,abs(x))*.67
        q = q*(1-arm-cap)[:,None] + upper*(wu+cap)[:,None]+fore*wf[:,None]+palm(base)*wp[:,None]
        # Use the mantle socket as the intermediate scapular influence, retaining
        # its shoulder-centred pivot and parent. Spread the bend over the deltoid.
        proximal = ease(.137,.025, np.linalg.norm(q-shoulder,axis=1))
        mantle = wc*ease(.032,.122,abs(x))
        take = wu*proximal*.52
        W["upper_"+label] = wu-take
        W["mantle_"+label] = mantle+take
        W["fore_"+label] = wf
        W["hand_"+label] = np.maximum(0,wp-sum(phalanx.values()))
        W.update(phalanx)
        clav_total += mantle
    other = np.maximum(0,1-sum(W.values()))
    head = ease(1.413,1.498,q[:,1])
    hip = ease(1.126,.95,q[:,1])
    W.update(head=head*other, spine=(1-hip-head)*other, hip=hip*other)
    # Keep the transition to the deltoid and elbows round across the new bind pose.
    X,Y,Z = q.T
    cap = ease(.085,.136,abs(X))*ease(1.205,1.284,Y)*ease(1.445,1.397,Y)
    elbow = ease(.078,.039,abs(Y-1.133))*arm_total
    relax(q, .28*cap+.31*elbow, 3)
    # Cover the MPFB temple-to-neck transition as one continuous surface.
    relax(q, .22*ease(1.402,1.432,Y)*ease(1.483,1.456,Y), 2)
    # Use the edges shared by the clay and fabric faces for the top of the collar.
    # To keep native indices, flatten this existing loop instead of splitting it.
    collar = (q[adj,1].mean(axis=1)>1.463)
    high = np.zeros(count,dtype=bool)
    low = np.zeros(count,dtype=bool)
    high[adj[collar]] = True
    low[adj[~collar]] = True
    rim = high & low
    q[rim,1] = 1.463
    q[high & ~low,1] = np.maximum(1.465,q[high & ~low,1])
    q[low & ~high,1] = np.minimum(1.461,q[low & ~high,1])
    q[:,1] -= q[:,1].min()
    joints["braidRoot"] = ((-.017,1.535,.092),"head")
    for i in range(6):
        joints[f"braid_{i}"] = ((-.017,1.535-i*.065,.113+i*.008), "braidRoot" if i==0 else f"braid_{i-1}")
    for s, label, _ in sides:
        parent = "hip"
        for i in range(4):
            name = f"hem_{label}_{i}"
            joints[name] = ((s*(.099+i*.022),.976-i*.155,.098+i*.023), parent)
            parent = name
    # Retain exactly four normalized influences, as required by the WebGL consumer.
    names = list(W)
    values = np.maximum(0,np.array(list(W.values())).T)
    cutoff = np.argsort(-values,axis=1,kind="stable")[:,4:]
    np.put_along_axis(values,cutoff,0,axis=1)
    values[values<.0001] = 0
    assert np.min(values.sum(axis=1)) > .90
    values /= values.sum(axis=1)[:,None]
    return q, joints, dict(zip(names,values.T)), arm_total


def add_volume(q, faces, arms, target_ratio=1.25, soften_underbust=False, gather_metres=0, soft_tissue=False):
    # A smooth elliptical chest wall behind the paired anterior panels. The seat of
    # the wall is anchored to the sternum, upper chest and upper abdomen. The
    # difference of signed tetrahedral sums excludes the entire unchanged body.
    X,Y,Z = q.T
    front = spline(Y, [1.184,1.215,1.245,1.29,1.326,1.365,1.385],
                      [-.161,-.157,-.148,-.135,-.128,-.104,-.083])
    wall = front + .042*(X/.112)**2
    mask = ease(1.19,1.238,Y)*ease(1.374,1.333,Y)*ease(.14,.11,abs(X))*ease(-.053,-.110,Z)*(1-arms)
    depth = np.maximum(0, wall-Z)*mask
    flatten = q.copy()
    flatten[:,2] += depth
    f = np.array(faces, dtype=int)
    tri = np.vstack([f[:,[0,1,2]], f[:,[0,2,3]]])
    tri = tri[np.max(depth[tri],axis=1)>0]
    def integral(p):
        a,b,c = p[tri].transpose((1,0,2))
        return np.sum(a*np.cross(b,c))/6*1e6
    offset = integral(flatten)
    def volume(p):
        return integral(p)-offset
    baseline = volume(q)
    # A local 3-axis expansion about the two fitted centres, softened through the
    # midline and ribs. Solve by volume rather than treating a depth increase as volume.
    direction = np.stack([.98*(X-np.sign(X)*.061)*ease(.002,.047,abs(X)),
                          (Y-1.281)*.90,-.88*np.maximum(.032,depth)],axis=1)
    direction *= (ease(.0,.037,depth)*mask)[:,None]
    # Keep the expansion gradual at the lower junction and along each side.
    edges = np.vstack([f[:,[i,i-1]] for i in range(4)])
    a,b = edges.T
    degree = np.maximum(1,np.bincount(a,minlength=len(q)))
    for _ in range(4):
        mean = np.stack([np.bincount(a,weights=v[b],minlength=len(q))/degree for v in direction.T],axis=1)
        direction += (mean-direction)*.48
        direction[depth<=0] = 0
    support = q.copy()
    if soften_underbust:
        # Carry the lower cup into the ribcage over a broader band. The volume
        # solve compensates at the apex against the original chest-wall proxy.
        lower_cup = np.exp(-((Y-1.228)/.029)**2-((abs(X)-.070)/.045)**2)
        support[:,2] -= .012 * lower_cup * mask * ease(.0,.022,depth)
    # Gather the two supported cups toward the sternum. Fade the shift at the
    # midline and ribcage so the local envelope remains continuous.
    gather = ease(.010,.060,abs(X)) * ease(.140,.105,abs(X)) * ease(.0,.036,depth)
    gather *= np.exp(-((Y-1.277)/.055)**2) * (1-arms)
    support[:,0] -= gather_metres * gather * np.sign(X)
    lo, hi = 0., .45
    for _ in range(40):
        m = (lo+hi)*.5
        if volume(support+m*direction) < baseline*target_ratio:
            lo = m
        else:
            hi = m
    result = support+hi*direction
    if soft_tissue:
        # Fair the actual front surface, including its transition into the ribs.
        # Keep the lateral coordinates so the supported center spacing is retained.
        region = ease(1.191,1.230,Y)*ease(1.373,1.338,Y)*ease(.140,.105,abs(X))
        region *= ease(.0,.030,depth)*ease(.0,.023,abs(X))*(1-arms)
        for _ in range(13):
            adjacent_z = np.bincount(a, weights=result[b,2], minlength=len(q))/degree
            result[:,2] += .56*region*(adjacent_z-result[:,2])

        # Ease back the apex and put the displaced volume into the broader root,
        # leaving a softer slope above the cup and a rounded lower transition.
        apex = np.exp(-((abs(X)-.062)/.043)**2-((Y-1.287)/.041)**2)
        result[:,2] += .004*apex*region
        outer_fade = 1-.64*ease(.086,.135,abs(X))
        root_bands = .55+.60*np.exp(-((Y-1.236)/.031)**2)+.55*np.exp(-((Y-1.330)/.028)**2)
        root = region*(1-.42*apex)*outer_fade*root_bands
        lo, redistribute = -.028, .048
        for _ in range(40):
            m = (lo+redistribute)*.5
            redistributed = result.copy()
            redistributed[:,2] -= m*root
            if volume(redistributed) < baseline*target_ratio:
                lo = m
            else:
                redistribute = m
        result[:,2] -= redistribute*root
    assert baseline>0 and abs(volume(result)/baseline-target_ratio)<1e-6
    return result, dict(reference_cm3=baseline, fitted_cm3=volume(result), fraction=volume(result)/baseline,
                        bisection_scale=hi, max_offset_mm=float(np.linalg.norm(result-q,axis=1).max()*1000))
