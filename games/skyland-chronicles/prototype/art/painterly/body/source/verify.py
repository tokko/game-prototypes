"""Read the actual exported skin and sample its planted sole, loop seams and raised arm."""
import json
from pathlib import Path
import struct
import sys
import numpy as np
from scipy.spatial.transform import Rotation

HERE = Path(__file__).resolve().parent


def read(path):
    data = path.read_bytes()
    size = struct.unpack_from("<I",data,12)[0]
    return json.loads(data[20:20+size]),data[28+size:]


def hierarchy(doc):
    nodes = doc["nodes"]
    return {nodes[c]["name"]:n["name"] for n in nodes for c in n.get("children",[]) if c in doc["skins"][0]["joints"]}


def verify(path):
    doc, blob = read(path)
    installed, _ = read(HERE.parents[2]/"characters"/"kyra.glb")
    assert hierarchy(installed)==hierarchy(doc)
    skin, nodes = doc["skins"][0],doc["nodes"]
    index = {n["name"]:i for i,n in enumerate(nodes)}
    parents = {child:i for i,n in enumerate(nodes) for child in n.get("children",[])}
    def accessor(i):
        a = doc["accessors"][i]
        buf = doc["bufferViews"][a["bufferView"]]
        dtype = {5126:"<f4",5125:"<u4",5123:"<u2",5121:"u1"}[a["componentType"]]
        width = {"SCALAR":1,"VEC3":3,"VEC4":4,"MAT4":16}[a["type"]]
        assert "byteStride" not in buf
        off = buf.get("byteOffset",0)+a.get("byteOffset",0)
        return np.frombuffer(blob,dtype=dtype,offset=off,count=width*a["count"]).reshape(-1,width)
    rest_t = np.array([n.get("translation",[0,0,0]) for n in nodes],dtype=float)
    rest_q = np.array([n.get("rotation",[0,0,0,1]) for n in nodes],dtype=float)
    ibm = accessor(skin["inverseBindMatrices"]).reshape(-1,4,4).transpose(0,2,1)
    all_j,all_p,all_w = [],[],[]
    count = 0
    for mesh in doc["meshes"]:
        for primitive in mesh["primitives"]:
            attrs = primitive["attributes"]
            all_p.append(accessor(attrs["POSITION"]))
            all_j.append(accessor(attrs["JOINTS_0"]))
            all_w.append(accessor(attrs["WEIGHTS_0"]))
            count += len(accessor(primitive["indices"]))//3
    P, J, W = [np.vstack(v) for v in (all_p,all_j,all_w)]
    assert np.isfinite(P).all() and np.isfinite(W).all() and W.min()>=0 and J.max()<len(skin["joints"])
    print("bones, vertices, triangles, weight error",len(skin["joints"]),len(P),count,np.max(abs(W.sum(1)-1)))
    order = []
    def visit(i):
        order.append(i)
        for j in nodes[i].get("children",[]):
            visit(j)
    for i in range(len(nodes)):
        if i not in parents:
            visit(i)
    def world(t,r):
        pose = np.tile(np.eye(4),(len(nodes),1,1))
        pose[:,:3,3] = t
        pose[:,:3,:3] = Rotation.from_quat(r).as_matrix()
        for i in order:
            if i in parents:
                pose[i] = pose[parents[i]]@pose[i]
        return pose
    def deform(pose,idx=slice(None)):
        m = pose[skin["joints"]]@ibm
        blend = np.einsum("ni,nijk->njk",W[idx],m[J[idx]])
        return np.einsum("nij,nj->ni",blend[:,:3,:3],P[idx])+blend[:,:3,3]
    bind = deform(world(rest_t,rest_q))
    print("bind error mm",np.linalg.norm(bind-P,axis=1).max()*1000)
    print("bind bounds",bind.min(0),bind.max(0))
    for clip in doc["animations"]:
        name = clip["name"]
        samplers = clip["samplers"]
        ts = accessor(samplers[0]["input"]).ravel()
        frames = len(ts)
        t = np.tile(rest_t,(frames,1,1))
        r = np.tile(rest_q,(frames,1,1))
        for channel in clip["channels"]:
            a = channel["target"]
            samp = samplers[channel["sampler"]]
            value = accessor(samp["output"])
            if len(value)!=frames:
                # The exporter collapses near-constant tracks to their end keys.
                times = accessor(samp["input"]).ravel()
                assert len(value)==2 and np.max(abs(value[0]-value[1]))<.001
                value = np.stack([np.interp(ts,times,c) for c in value.T],axis=1)
            if a["path"]=="rotation":
                r[:,a["node"]] = value
            elif a["path"]=="translation":
                t[:,a["node"]] = value
            else:
                assert np.allclose(value,1)
        poses = [world(tt,rr) for tt,rr in zip(t,r)]
        start,finish = deform(poses[0]),deform(poses[-1])
        drift = np.linalg.norm(finish-start,axis=1).max()
        print(name, "seconds",ts[0],ts[-1],"endpoint delta mm",drift*1000,"Y max",finish[:,1].max())
        if name=="Raise":
            shoulder,elbow,wrist = [poses[-1][index[key],:3,3] for key in ["upper_R","fore_R","hand_R"]]
            v = elbow-shoulder
            print("  held upper angle",np.degrees(np.arccos(-v[1]/np.linalg.norm(v))),"shoulder",shoulder,"wrist",wrist)
            print("  held delta from 1.4s mm",np.max(abs(finish-deform(poses[42])))*1000)
        for s in [1,-1]:
            sole = np.where((P[:,1]<.065)&(P[:,0]*s>0))[0]
            cycles = []
            for frame in range(frames-1):
                for part in (0,.25,.5,.75):
                    # Normalized shortest-arc interpolation differs from slerp only
                    # at sub-frame scale. All authored samples have the same sign.
                    assert np.einsum("ij,ij->i",r[frame],r[frame+1]).min()>0
                    a = t[frame]*(1-part)+t[frame+1]*part
                    b = r[frame]*(1-part)+r[frame+1]*part
                    ft = deform(world(a,b),sole)
                    u = ((frame+part)/(frames-1)+(.5 if s==-1 else 0))%1
                    cycles.append([u,ft[:,1].min(),ft[:,2].mean()-1.094*u,ft[:,0].mean()])
            cycles = np.array(cycles)
            print("  side",s,"floor mm min/max",np.round(cycles[:,1].min()*1000,3),np.round(cycles[:,1].max()*1000,3))
            if name=="Walk":
                on = cycles[(cycles[:,0]>=.134)&(cycles[:,0]<=.366)]
                print("    flat contact Y/Z/X ranges mm",np.round(np.ptp(on[:,1:],axis=0)*1000,4))
                print("    full stance abs floor mm",np.round(np.max(abs(cycles[cycles[:,0]<.56,1]))*1000,3))


if __name__=="__main__":
    verify(Path(sys.argv[1]) if len(sys.argv)>1 else HERE.parent/"kyra-base.glb")
