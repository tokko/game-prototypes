"""Build the ceiling woman's mesh data from a local MPFB CC0 data folder."""
import numpy as np, gzip,json,sys
from pathlib import Path
m=Path(sys.argv[1])
verts=[];faces={};g=''
for l in (m/'3dobjs/base.obj').read_text().splitlines():
 if l.startswith('v '):verts.append([float(x) for x in l.split()[1:]])
 if l.startswith('g '):g=l[2:];faces[g]=[]
 if l.startswith('f '):faces[g].append([int(i.split('/')[0])-1 for i in l.split()[1:]])
v=np.array(verts)
def morph(name,amount):
 with gzip.open(m/('targets/'+name+'.target.gz'),'rt') as f:
  for l in f:
   if not l or not l[0].isdigit():continue
   n,x,y,z=l.split();v[int(n)]+=np.array([float(x),float(y),float(z)])*amount
for age,frac in [('young',.67),('old',.33)]:
 morph('macrodetails/caucasian-female-'+age,frac)
 morph('macrodetails/universal-female-'+age+'-averagemuscle-minweight',.6*frac)
def idx(g):return np.array(sorted(set(i for f in faces[g] for i in f)))
def points(g):return v[idx(g)]
morph('cheek/l-cheek-volume-decr',.74)
morph('cheek/r-cheek-volume-decr',.74)
for k in 'lr':
 morph('cheek/'+k+'-cheek-bones-incr',.72)
 morph('eyes/'+k+'-eye-bag-incr',.55)
 morph('eyes/'+k+'-eye-height1-incr',.44)
 morph('eyes/'+k+'-eye-height2-incr',.45)
 morph('hands/'+k+'-hand-fingers-length-incr',.89)
 morph('hands/'+k+'-hand-fingers-distance-incr',.9)
morph('mouth/mouth-scale-horiz-incr',.45)
morph('head/head-scale-horiz-decr',.24)
def joint(name):return points('joint-'+name).mean(0)

import base64
weights=json.loads((m/'rigs/standard/weights.default.json').read_text())['weights']
def w(keys):
 out=np.zeros(len(v))
 for k in keys:
  for i,q in weights[k]:out[i]+=q
 return out
def normal(a):return a/np.linalg.norm(a)
def clamp(x):return np.clip(x,0,1)
def G(x,y,a,b,r,t):return np.exp(-((x-a)/r)**2-((y-b)/t)**2)
def paint(part,xyz):
 x,y,z=xyz.T
 h=np.abs(x)
 noise=np.random.default_rng(42).normal(0,.026,len(x))
 base=np.tile([.605,.512,.414],(len(x),1))
 if part=='head':
  base+=np.array([-.018,.033,.074])
  mask=clamp((z-1.0)*3)
  eye=G(h,y,.285,6.755,.235,.159)
  hollow=G(h,y,.43,6.28,.157,.296)
  brow=G(h,y,.312,6.91+.045*np.cos((h-.31)*11),.227,.034)
  lips=G(h,y,0,6.146-.035*h,.28,.09)
  tear=G(h,y,.241+(y-6.49)*.147,6.54,.026,.26)+G(h,y,.365-(y-6.36)*.084,6.515,.019,.184)
  base*=(1-mask*(eye*.91+hollow*.54+brow*.63+.41*tear))[:,None]
  base-=mask[:,None]*lips[:,None]*np.array([.26,.317,.284])
  # Shadow the skin under the fringe and the inside of the parted lips.
  base*=(1-.93*clamp((y-7.03+.23*h+.04*np.sin(x*11))*7))[:,None]
  base*=(1-.95*clamp((1.56-z)*14)*G(h,y,0,6.14,.28,.13))[:,None]
  base*=(1-.43*clamp((6.01-y)*5))[:,None]
  base*=(.73+.27*clamp((z-.8)*2.1))[:,None]
  base*=(1-.7*G(h,y,.119,6.348,.09,.04)*mask)[:,None]
 else:
  base*=(.91+.12*np.sin(x*5+y*7-z*2))[:,None]
 return (255*np.clip(base+noise[:,None],.01,.92)).astype('u1')
data={}
def export(part,keep,coords):
 quads=[f for f in faces['body'] if all(keep[i] for i in f)]
 unique=np.unique([i for f in quads for i in f])
 table={i:j for j,i in enumerate(unique)}
 tris=np.array([[table[q[0]],table[q[k]],table[q[k+1]]] for q in quads for k in range(1,len(q)-1)],dtype='<u2')
 p=coords[unique]
 color=paint(part,v[unique])
 def enc(arr):return base64.b64encode(arr.tobytes()).decode()
 data[part]=[enc(np.round(p*10000).astype('<i2')),enc(color),enc(tris)]
 print(part,len(unique),'vertices',len(tris),'faces',p.min(0).round(3),p.max(0).round(3))
x,y,z=v.T
head=(v-[0,6.68,.584])*[-.143,.144,-.142]
jaw=w(['jaw'])
head[:,1]-=jaw*.048
head[:,2]+=jaw*.008
head[:,0]*=1-.065*G(x,y,0,6.29,.94,.34)
export('head',y>5.65,head)
hand=joint('l-hand')
forward=normal(joint('l-finger-3-4')-hand)
side=joint('l-finger-5-1')-joint('l-finger-2-1')
right=normal(side-forward*(side@forward))
up=normal(np.cross(-forward,right))
local=(v-hand)@np.array([right,up,-forward]).T
palm=local*[.158,.085,.136]
palm[:,0]*=(1+.3*clamp(-local[:,2]-.75))
palm[:,1]=palm[:,1]*.92-.026
palm[:,1]=np.minimum(-.004,palm[:,1]+.028*clamp(-local[:,2]-.62))
export('hand',(x>3.54)&(local[:,2]<.19)&(y<2.1),palm)
ankle=joint('l-ankle')
knee=joint('l-knee')
leg=normal(knee-ankle)
side=normal(np.cross(leg,np.array([0,0,1.])))
calf=(v-ankle)@np.array([side,leg,np.cross(side,leg)]).T
export('calf',(x>.42)&(y<-3.52)&(y>-7.51),calf*[.125,.121,.121])
export('foot',(x>.56)&(y<-7.12),(v-ankle)*[-.114,-.115,.115])
print('eyes',(joint('l-eye')-[0,6.68,.584])*[-.143,.144,-.142])
(Path(__file__).resolve().parents[1]/'anatomy.js').write_text('// CC0 MakeHuman hm08. Original adult proportions and surface treatment for Night Maintenance.\nexport const anatomy='+json.dumps(data,separators=(',',':'))+';\n')
