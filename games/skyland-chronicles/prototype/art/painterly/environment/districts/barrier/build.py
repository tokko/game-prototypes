"""Build the dry street and roof galleries under the Great Barrier.

Run with Blender 5.3.1 --background --factory-startup --python build.py.
Coordinates below are game metres. The room fronts and bridge faces look +Z.
"""

import math
import random
from pathlib import Path

import bpy


OUTPUT = Path(__file__).resolve().parent
PALETTE = (0x4F3B70, 0x564178, 0x4A3965, 0x604879, 0x563C6C)
TRIM = (0x705482, 0x765980, 0x664A76, 0x856286)
PAVERS = (0x685878, 0x655375, 0x5D5274, 0x786783, 0x635676, 0x74617A)
GOLD = 0xBC8656


def srgb_linear(value):
    value /= 255
    return value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4


def rgba(color):
    return tuple(srgb_linear((color >> shift) & 255) for shift in (16, 8, 0)) + (1,)


def material(name, roughness, metallic=0, emission=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    pigment = nodes.new('ShaderNodeVertexColor')
    pigment.layer_name = 'Paint'
    mat.node_tree.links.new(pigment.outputs['Color'], shader.inputs['Base Color'])
    if emission is not None:
        color, strength = emission
        shader.inputs['Emission Color'].default_value = rgba(color)
        shader.inputs['Emission Strength'].default_value = strength
    return mat


class Kit:
    def __init__(self, seed):
        self.seed = random.Random(seed)
        self.positions = []
        self.faces = []
        self.surfaces = []

    def mesh(self, positions, faces, color, finish=0):
        start = len(self.positions)
        self.positions.extend((x, -z, y) for x, y, z in positions)
        pigment = rgba(color)
        for face in faces:
            self.faces.append(tuple(start + i for i in face))
            variation = self.seed.uniform(.9, 1.07) if finish == 0 else 1
            self.surfaces.append((finish, tuple(c * variation for c in pigment[:3]) + (1,)))

    def profile(self, contour, back, front, color, finish=0):
        length = len(contour)
        vertices = [(x, y, z) for z in (back, front) for x, y in contour]
        faces = [tuple(reversed(range(length))), tuple(range(length, 2 * length))]
        faces.extend((i, (i+1) % length, (i+1) % length+length, i+length) for i in range(length))
        self.mesh(vertices, faces, color, finish)

    def block(self, x, y, z, width, height, depth, color, bevel=.036, finish=0):
        w, h, d = width/2, height/2, depth/2
        if bevel == 0:
            self.profile([(x-w,y-h),(x+w,y-h),(x+w,y+h),(x-w,y+h)],z-d,z+d,color,finish)
            return
        bevel = min(bevel, w*.32, h*.32, d*.32)
        # Blunt edges catch warm local light in a separate plane from each major face.
        corners = [(-w+bevel,-d), (w-bevel,-d), (w,-d+bevel), (w,d-bevel),
                   (w-bevel,d), (-w+bevel,d), (-w,d-bevel), (-w,-d+bevel)]
        vertices = []
        for yy, inset in ((-h, bevel), (-h+bevel, 0), (h-bevel, 0), (h, bevel)):
            for dx, dz in corners:
                vertices.append((x+math.copysign(abs(dx)-inset,dx), y+yy, z+math.copysign(abs(dz)-inset,dz)))
        faces = [tuple(range(8)), tuple(reversed(range(24, 32)))]
        for layer in range(3):
            for i in range(8):
                a, b = 8*layer+i, 8*layer+(i+1)%8
                faces.append((a,a+8,b+8,b))
        self.mesh(vertices, faces, color, finish)

    def slab(self, x, z, width, depth, color):
        w,d = width/2,depth/2
        bevel=.021
        outline=[(-w+bevel,-d), (w-bevel,-d), (w,-d+bevel), (w,d-bevel),
                 (w-bevel,d), (-w+bevel,d), (-w,d-bevel), (-w,-d+bevel)]
        vertices=[(x+math.copysign(abs(dx)-inset,dx),y,z+math.copysign(abs(dz)-inset,dz))
                  for y,inset in ((-.037,0),(.011,.013)) for dx,dz in outline]
        faces=[(i,i+8,(i+1)%8+8,(i+1)%8) for i in range(8)]
        faces.append(tuple(reversed(range(8,16))))
        self.mesh(vertices,faces,color)

    def panel(self, xmin, xmax, ymin, ymax, back, front, color):
        if xmax-xmin > .001 and ymax-ymin > .001:
            self.profile([(xmin,ymin),(xmax,ymin),(xmax,ymax),(xmin,ymax)],back,front,color)

    def output(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.positions, [], self.faces)
        mesh.update()
        for mat in MATERIALS:
            mesh.materials.append(mat)
        pigment = mesh.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='CORNER')
        mesh.color_attributes.active_color = pigment
        for polygon, (finish, color) in zip(mesh.polygons, self.surfaces):
            polygon.material_index = finish
            for i in polygon.loop_indices:
                pigment.data[i].color = color
        asset = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(asset)
        # Resolve consistent outward normals before glTF culling and rough shading.
        bpy.context.view_layer.objects.active = asset
        asset.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        asset.select_set(False)


def arch(x, spring, half_width, rise, segments=11):
    return [(x+half_width*math.cos(math.pi-i*math.pi/segments),
             spring+rise*math.sin(math.pi-i*math.pi/segments)) for i in range(segments+1)]


def ring(kit, inner, outer, back, front, colors):
    for i, (a, b) in enumerate(zip(inner, inner[1:])):
        kit.profile([a,b,outer[i+1],outer[i]], back, front, colors[i % len(colors)])


def opening(kit, x, bottom, spring, width, rise, front, timber=False):
    # The wall has an inset opening with a rough bronze/timber sash behind its stone reveal.
    half_width = width/2
    inner = arch(x,spring,half_width,rise)
    lip = arch(x,spring,half_width+.13,rise+.13)
    outer = arch(x,spring+.025,half_width+.33,rise+.29)
    back_pane = front-.29
    pane = [(x-half_width,bottom),(x+half_width,bottom)] + list(reversed(inner))
    if timber:
        kit.profile(pane,back_pane-.05,back_pane,0x775044)
        for offset in (-.58,-.34,0,.34,.58):
            y= spring+(rise-.08)*math.sqrt(1-(offset/half_width)**2)
            kit.block(x+offset,(bottom+y)/2,back_pane+.004,.026,y-bottom,.02,0x503839,0)
        kit.block(x,(bottom+spring)/2,back_pane+.028,width-.05,.11,.08,0x693E38,.015)
        kit.block(x+.33,1.08+bottom,back_pane+.12,.105,.094,.1,GOLD,.012,1)
    else:
        for i in range(len(inner)-1):
            a,b = inner[i:i+2]
            # Small pane tones create warmer glass low in each window without painting glow onto stone.
            kit.profile([(a[0],bottom),(b[0],bottom),b,a],back_pane-.02,back_pane,
                        (0xF5A351,0xF7B75D,0xF0A459,0xFFC476)[i%4],2)
        kit.block(x,(bottom+spring+rise)/2,back_pane+.025,.076,spring+rise-bottom,.1,0x5F423E,.016)
        kit.block(x,spring-.08,back_pane+.025,width,.082,.1,0x5F423E,.014)
    ring(kit,inner,lip,back_pane,front+.075,[0x382846,0x463150,0x4F3550])
    ring(kit,lip,outer,front-.05,front+.18,TRIM)
    for side in (-1,1):
        kit.block(x+side*(half_width+.227),(bottom+spring)/2,front+.015,.21,spring-bottom,.37,0x61496E,.035)
    kit.block(x,bottom-.045,front-.09,width+.4,.12,.63,0x72597B,.035)
    return inner


def bay(kit, x, width, level, height, front, wall_color, door=False, plaza=False):
    floor = level+.10 if door else level+(.66 if not plaza else .58)
    spring = level + (1.92 if door else 1.62)
    half_width = .79 if door else (.92 if plaza else .79)
    rise = .79 if door else .73
    inner = opening(kit,x,floor,spring,2*half_width,rise,front,door)
    xl, xr, yhigh = x-width/2, x+width/2, level+height
    back = front-.39
    kit.panel(xl,inner[0][0],level,yhigh,back,front,wall_color)
    kit.panel(inner[-1][0],xr,level,yhigh,back,front,wall_color)
    kit.panel(inner[0][0],inner[-1][0],level,floor,back,front,wall_color)
    for i, (a,b) in enumerate(zip(inner,inner[1:])):
        kit.profile([a,b,(b[0],yhigh),(a[0],yhigh)],back,front,wall_color)
    # Modular verticals separate shop bays in the close foreground.
    kit.block(xl+.04,level+height/2,front+.03,.20,height,.24,0x65486F,.037)
    for y in (level+.27, level+height-.13):
        kit.block(xl+.13,y,front+.11,.36,.19,.3,0x755779,.026)


def building(name, height, floors, seed):
    kit = Kit(seed)
    w, d = 10.8, 8.5
    z = d/2
    for side in (-1,1):
        kit.block(side*(w/2-.15),height/2,-.18,.30,height,d-.34,PALETTE[seed%5],.1)
    kit.block(0,height/2,-z+.14,w-.22,height,.3,PALETTE[(seed+2)%5],.08)
    kit.block(0,height-.15,0,w,.3,d,0x443352,.08)
    kit.block(0,.15,z+.016,w+.31,.28,.54,0x635171,.046)
    brow = height/floors
    for floor in range(floors):
        for i, x in enumerate((-3.6,0,3.6)):
            bay(kit,x,3.6,floor*brow,brow,z,PALETTE[(seed+floor+i)%len(PALETTE)],floor==0 and i==1,i!=1)
        line = (floor+1)*brow
        kit.block(0,line-.115,z+.09,w+.45,.19,.65,0x684A73,.043)
        kit.block(0,line-.235,z+.057,w+.36,.048,.53,0x89647B,.011)
    kit.block(0,height+.083,0,w+.57,.235,d+.55,0x6E5279,.08)
    kit.block(0,height+.205,z+.1,w+.6,.10,.46,0x805B7F,.024)
    # Broken roof silhouettes follow the reference's irregular scaffold galleries.
    roof = height+.26
    for i,x in enumerate((-4.55,-1.55,1.55,4.55)):
        h = (1.58,1.42,1.76,1.52)[i] + .1*floors
        kit.block(x,roof+h/2,z-.39,.226,h,.245,0x624765,.035)
        kit.block(x,roof+h+.015,z-.39,.273,.13,.278,0x765078,.018)
    for y in (roof+.37,roof+1.12):
        kit.block(0,y,z-.39,9.21,.12,.16,0x503956,.02)
    for i,x in enumerate((-4.53,4.53)):
        kit.block(x,roof+.93,z-1.6,.18,.17,2.52,0x63445D,.027)
        kit.block(x,roof+.57,z-2.85,.19,1.15,.215,0x55395B,.028)
    kit.output(name)


def bridge():
    kit = Kit(83)
    height, spring = 12.2, 5.5
    inner = arch(0,spring,6.42,5.18,20)
    detail = arch(0,spring,6.65,5.48,20)
    outer = arch(0,spring,7.05,5.85,20)
    def panel_row(contour, top, front):
        for a,b in zip(contour,contour[1:]):
            kit.profile([a,b,(b[0],top),(a[0],top)],-1.65,front,0x56416D)
    for x in (-7.15,7.15):
        kit.block(x,height/2,0,2.22,height,3.3,0x50406B,.13)
        kit.block(x,.53,0,2.8,1.06,3.48,0x604972,.10)
        for y in (3.4,6.15,9.16):
            opening(kit,x,y,y+.92,.67,.40,1.65)
    panel_row(inner,height-.28,1.65)
    ring(kit,inner,detail,-1.75,1.74,[0x685178,0x5A456D,0x704F7A])
    ring(kit,detail,outer,-1.83,1.81,TRIM)
    kit.block(0,height-.13,0,16,.25,3.3,0x634D77,.071)
    for z in (-1.68,1.68):
        kit.block(0,height+.16,z,16.45,.17,.23,0x7C607D,.035)
        kit.block(0,height+1.02,z,16.43,.17,.17,0x77567C,.023)
        kit.block(0,height+.58,z,16.13,.09,.11,0x5D486C,.014)
        for i in range(9):
            x=(i-4)*1.99
            kit.block(x,height+.61,z,.17,1.27,.23,0x674A75,.027)
            kit.block(x,height+1.24,z,.24,.13,.27,0x83637F,.025)
    kit.output('BarrierBridge')


def street():
    kit = Kit(109)
    for row in range(8):
        z=-6+(row+.5)*1.5
        dividers=[-6] + [-6+i*1.50+(0 if row%2==0 else .52)+kit.seed.uniform(-.14,.14)
                         for i in range(1,8)] + [6]
        for i, (left,right) in enumerate(zip(dividers,dividers[1:])):
            color = PAVERS[(row+3*i)%len(PAVERS)]
            width = right-left
            kit.slab((left+right)/2,z,width-.022,1.474,color)
    kit.output('BarrierStreetTiles')


def lantern():
    kit = Kit(33)
    kit.block(0,0,.065,.30,.79,.13,0x865E48,.05,1)
    kit.block(0,.29,.48,.18,.125,.94,GOLD,.035,1)
    kit.profile([(-.073,-.03),(.073,.25),(.073,.33),(-.073,.20)],.11,.8,0xA97A56,1)
    kit.block(0,.16,.89,.075,.29,.075,GOLD,.018,1)
    for index in range(8):
        a = math.tau/8*index
        b = a+math.tau/8
        vertices = []
        for height,radius in ((-.54,.151),(-.39,.245),(-.16,.208),(-.02,.118)):
            vertices.extend([(radius*math.cos(t),height,.89+radius*math.sin(t)) for t in (a,b)])
        kit.mesh(vertices,[(0,1,3,2),(2,3,5,4),(4,5,7,6)],(0xFFBD5F,0xF7A547,0xFFD173)[index%3],3)
    kit.block(0,-.52,.89,.258,.103,.25,0x9E633E,.045,1)
    kit.block(0,-.008,.89,.22,.115,.22,GOLD,.047,1)
    kit.output('BarrierLantern')


bpy.ops.wm.read_factory_settings(use_empty=True)
MATERIALS = [material('Dry violet stone',.88),material('Aged brass',.56,.29),
             material('Amber window glass',.46,emission=(0xEE9D44,.78)),
             material('Amber lantern glass',.40,emission=(0xFFC360,1.5))]
building('BarrierHouseLow',4.4,1,14)
building('BarrierHouseTall',7.5,2,18)
bridge()
street()
lantern()
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT/'BarrierDistrict.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUTPUT/'barrier.glb'),export_format='GLB',export_vertex_color='ACTIVE')
