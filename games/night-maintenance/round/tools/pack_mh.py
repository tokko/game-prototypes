"""Pack a UE 5.9 MetaHuman FBX export as the visible parts of the ceiling woman.
Run in Blender 5.3 with --python pack_mh.py -- <folder with Head.fbx and Body.fbx> <anatomy.js>.
"""
import base64, json, sys
from pathlib import Path
import bpy, numpy as np

source, output=map(Path,sys.argv[sys.argv.index('--')+1:])
parts={}
for part in ['Head','Body']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.fbx_import(filepath=str(source/(part+'.fbx')))
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type!='MESH': continue
        name=o.name.split('_')[-1]
        if (part,name) not in [('Head','LOD2'),('Head','LOD4'),('Body','LOD1')]: continue
        m=o.data
        p=np.array([o.matrix_world@v.co for v in m.vertices])
        f=np.array([list(t.vertices) for t in m.loop_triangles if t.material_index==0])
        weights={}
        if part=='Body':
            for group in o.vertex_groups:
                if not group.name.endswith('_l'):continue
                q=np.array([sum(w.weight for w in v.groups if w.group==group.index) for v in m.vertices])
                if q.max()>.05:weights[group.name]=q
        parts[part+name]=dict(v=p,f=f,**weights)

data={}
def pack(arr):
    return base64.b64encode(arr.tobytes()).decode('ascii')

def emit(name,points,faces,keep,colors):
    tri=faces[keep[faces].all(axis=1)]
    ids,indices=np.unique(tri.ravel(),return_inverse=True)
    p=points[ids]
    rgb=np.round(255*np.clip(colors[ids],.009,.88)).astype('u1')
    data[name]=[pack(np.round(p*10000).astype('<i2')),pack(rgb),pack(indices.astype('<u2'))]
    print(name,len(ids),len(tri),p.min(0).round(3),p.max(0).round(3))

def sat(x):return np.clip(x,0,1)
def unit(v):return v/np.linalg.norm(v)

for lod,part in [(2,'head'),(4,'distant')]:
    mesh=parts[f'HeadLOD{lod}']
    # Model-space distances from the centre of the eyes, in millimetres.
    x,z,y=mesh['v'].T*1000
    y=y-1581.6
    h=abs(x)
    front=sat((-z-54)/33)
    def g(cx,cy,w,t):return np.exp(-((h-cx)/w)**2-((y-cy)/t)**2)*front
    hollow=g(43,-42,16,24)
    lid=g(30,0,17,10)
    cheek=g(48,-18,14,12)
    mouth=g(0,-64+.005*h*h,22,7)
    # Recess cheeks, sharpen the chin and part the lips slightly.
    shape=np.stack((-x*(1-.09*hollow-.065*g(29,-89,26,18)),
                    y+6.6+1.6*np.tanh(y/3)*lid-2.9*sat((-64-y)*.68)*g(0,-75,29,25),
                    z+20+6*hollow-1.6*cheek),axis=1)*[.00134,.00135,.00131]
    eye=g(30,0,20,13)
    brow=g(32,16-((h-34)*.092)**2,19,3.8)
    crease=g(25,-12,14,4)
    nostril=g(9,-43,5,3.6)
    tear=g(25+.06*y,-22,2.1,25)+g(36-.083*y,-18,1.3,17)
    jaw=sat((-y-81)/32)
    shadow=sat((y-39+.28*h+.11*x)/21)
    # Cool ashen skin with uneven capillaries and water-darkened sockets.
    rgb=np.tile([.528,.455,.379],(len(x),1))
    rgb-=hollow[:,None]*[.144,.109,.072]
    rgb+=cheek[:,None]*[.046,.03,.021]
    rgb-=mouth[:,None]*[.23,.27,.198]
    rgb*=(1-sat(.86*eye+.72*brow+.46*crease+.93*nostril+.42*tear))[:,None]
    rgb*=((1-.93*shadow)*(1-.68*jaw))[:,None]
    rgb*=((.65+.35*front)*(1-.88*g(0,-64,21,3.5)))[:,None]
    rgb+=np.random.default_rng(413).normal(0,.015,(len(x),1))
    emit(part,shape,mesh['f'],y>-85-37*sat((-z-41)/34),rgb)

body=parts['BodyLOD1']
v=body['v']
x,y,z=v.T
rgb=np.tile([.454,.363,.291],(len(x),1))
rgb*=(.92+.094*np.sin(x*52+y*46+z*13)+.043*np.cos(y*73-z*103))[:,None]
# Spread the fingers from the relaxed bind pose, weighted through the webs.
wrist=[.43314,-.14594,.98489]
axis=unit([.04181,-.05202,-.04636])
side=np.array([.00476,.05143,-.02708])
right=unit(side-axis*(axis@side))
p=(v-wrist)@np.stack((right,np.cross(-axis,right),-axis)).T
a,b,c=p.T
palm=p*[1.42,.83,1.45]
palm[:,1]-=.025
for digit,dx,dy,dz in [('thumb',-.051,.050,.001),('index',-.032,.028,-.003),
                       ('middle',-.012,.024,-.01),('ring',.009,.022,-.005),('pinky',.025,.022,.003)]:
    w=sum(body[k] for k in body if k.startswith(digit+'_'))
    reach=sat((-c-.046)/(.041 if digit=='thumb' else .094))
    palm+=(w*reach)[:,None]*[dx,-dy,dz]
palm[:,1]=np.minimum(-.001,palm[:,1]+.01*sat((-c-.075)*17))
hand_color=rgb*(1-.46*sat((-c-.09)*17))[:,None]
emit('hand',palm,body['f'],(x>.31)&(c<.016),hand_color)
ankle=[.131,-.006,.078]
axis=unit([-.017,-.011,.38])
side=unit(np.cross(axis,[0,-1,0]))
calf=(v-ankle)@np.stack((side,axis,np.cross(side,axis))).T
emit('calf',calf*[1.05,1.19,1.05],body['f'],(x>.03)&(z>.062)&(z<.48)&(y>-.062-.14*(z-.073)),rgb)
emit('foot',(v-ankle)[:,[0,2,1]]*[-1.03,-1.03,-1.09],body['f'],(x>.03)&(z<.099),rgb)
output.write_text('// Night Maintenance. Adapted UE 5.9 MetaHuman geometry, packed by tools/pack_mh.py.\nexport const anatomy='+json.dumps(data,separators=(',',':'))+';\n')
