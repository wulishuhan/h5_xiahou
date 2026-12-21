"""Blender head and outfit reference stage. Source PNGs remain unmodified."""
import bpy
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='朔狼 · 造型校准'
scene.render.resolution_x=scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
scene.render.fps=24
scene.frame_start=1
scene.frame_end=10
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.64,.59,.56)
images=[]
for name in ['01-head-orthographic.png','02-head-angles.png','03-body-orthographic.png']:
    im=bpy.data.images.load(str(root/name))
    im.pack()
    images.append(im)
def collection(title):
    c=bpy.data.collections.new(title)
    scene.collection.children.link(c)
    return c
boards=collection('参考图 · 锁定')
cams=collection('正交相机 · 帧 1 至 10')
def board(i,title,idx,rect,px,chin,unit_px):
    im=images[idx]
    w,h=im.size
    l,t,r,b=rect
    # Same physical eye-to-chin distance on front and side. Side axis is at the ear.
    s=(.4 if idx<2 else 2.4)/unit_px
    name=f'{i:02d}  {title}'
    pivot=Vector((0 if i<3 else (i-2)*5,0,0))
    side=i==2
    right=Vector((0,1,0) if side else (1,0,0))
    normal=Vector((1,0,0) if side else (0,-1,0))
    up=Vector((0,0,1))
    coords=[(l,b),(r,b),(r,t),(l,t)]
    vertices=[pivot-2*normal+right*((x-px)*s)+up*((chin-y)*s) for x,y in coords]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],[(0,1,2,3)])
    uv=mesh.uv_layers.new()
    for j,(x,y) in enumerate(coords):uv.data[j].uv=(x/w,1-y/h)
    ob=bpy.data.objects.new(name,mesh)
    boards.objects.link(ob)
    ob.hide_select=True
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    nodes.clear()
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=im
    nodes.active=tex
    emit=nodes.new('ShaderNodeEmission')
    output=nodes.new('ShaderNodeOutputMaterial')
    mat.node_tree.links.new(tex.outputs[0],emit.inputs[0])
    mat.node_tree.links.new(emit.outputs[0],output.inputs['Surface'])
    mesh.materials.append(mat)
    cam=bpy.data.cameras.new(name)
    cam.type='ORTHO'
    cam.ortho_scale=max(r-l,b-t)*s*1.015
    obj=bpy.data.objects.new(name,cam)
    cams.objects.link(obj)
    obj.location=pivot+normal*4+right*((l+r-2*px)*s/2)+up*((2*chin-t-b)*s/2)
    obj.rotation_euler=(-normal).to_track_quat('-Z','Y').to_euler()
    scene.timeline_markers.new(name,frame=i).camera=obj
    if i==1:scene.camera=obj
board(1,'头部正面',0,(0,0,683,724),351,645,123)
board(2,'左脸侧面 · 有疤',0,(683,0,1468,724),1032,642,132)
board(3,'头部背面',0,(1468,0,2172,724),1814,645,123)
board(4,'左脸斜面 · 有疤',1,(0,0,627,620),226,531,104)
board(5,'右脸斜面',1,(627,0,1254,620),1054,531,104)
board(6,'右脸侧面',1,(0,620,627,1254),370,1161,113)
board(7,'后侧',1,(627,620,1254,1254),794,1160,110)
board(8,'全身正面',2,(0,0,610,887),350,870,861)
board(9,'全身侧面',2,(610,0,1174,887),856,870,861)
board(10,'全身背面',2,(1174,0,1774,887),1430,870,861)
scene.frame_set(1)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.region_3d.view_perspective='CAMERA'
        space.overlay.show_overlays=False
        space.shading.type='SOLID'
        space.shading.light='FLAT'
        space.shading.color_type='TEXTURE'
        space.shading.show_specular_highlight=False
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Shuolang-reference.blend'))
bpy.ops.wm.open_mainfile(filepath=str(root/'Shuolang-reference.blend'))
scene=bpy.context.scene
assert all(img.packed_file for img in bpy.data.images if img.source=='FILE')
for i in range(1,11):
    scene.frame_set(i)
    assert scene.camera.name.startswith(f'{i:02d}'),scene.camera.name
print('Verified ten camera markers and embedded sources.')

