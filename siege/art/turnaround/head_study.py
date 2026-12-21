"""Landmark blockout based on the front and left drawings, separate from game assets."""
from pathlib import Path
import bpy, math
from mathutils import Vector
root=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Shuolang-reference.blend'))
scene=bpy.context.scene
boards=bpy.data.collections['参考图 · 锁定']
boards.hide_render=True
sculpt=bpy.data.collections.new('素模 · 头部比例研究')
scene.collection.children.link(sculpt)
s=.4/123
d=.4/132
def clay(name,base):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*base,1)
    return mat
skin=clay('陶土',(.58,.42,.34))
line=clay('唇线',(.19,.097,.07))
def mesh(name,points,faces,mat):
    me=bpy.data.meshes.new(name)
    me.from_pydata(points,[],faces)
    me.materials.append(mat)
    ob=bpy.data.objects.new(name,me)
    sculpt.objects.link(ob)
    for p in me.polygons:p.use_smooth=True
    return ob
import runpy
point=runpy.run_path(str(root/'head_surface.py'))['point']
n=224
ys=[228+i*417/280 for i in range(281)]
pts=[point(y,2*math.pi*j/n) for y in ys for j in range(n)]
quads=[(i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n) for i in range(len(ys)-1) for j in range(n)]
quads.extend([tuple(range(n)),tuple(reversed(range(len(pts)-n,len(pts))))])
head=mesh('01 颅面 · 眼眶 / 颊面 / 下颌',pts,quads,skin)
for sign in (-1,1):
    pts=[];faces=[]
    for i in range(33):
        b=math.pi*(.001+.998*i/32)
        for j in range(64):
            a=2*math.pi*j/64
            x=math.sin(b)*math.cos(a)
            z=math.cos(b)
            y=math.sin(b)*math.sin(a)
            rim=math.exp(-((x*x+z*z-.67)/.18)**2)
            pts.append((sign*s*(166+24*x-12*y+11*z),d*(18*y+19*x-5*z-7*rim+11*g(x,.48)*g(z,.6)),s*(113+47*z)))
    for i in range(32):
        for j in range(64):
            f=(i*64+j,i*64+(j+1)%64,(i+1)*64+(j+1)%64,(i+1)*64+j)
            faces.append(f if sign<0 else f[::-1])
    mesh('02 耳廓',pts,faces,skin)
for i in range(1,4):scene.timeline_markers[i-1].camera.data.passepartout_alpha=1
bpy.context.view_layer.objects.active=head
head.select_set(True)
bpy.context.preferences.filepaths.save_version=0
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Shuolang-head-study.blend'))
# Render a geometry-only contact sheet in a temporary scene configuration.
scene.timeline_markers.clear()
for offset,angle in [(-1.43,0),(0,-.72),(1.43,-math.pi/2)]:
    for ob in list(sculpt.objects)[:3]:
        inst=ob.copy()
        inst.rotation_euler.z=angle
        inst.location.x=offset
        scene.collection.objects.link(inst)
sculpt.hide_render=True
camera=bpy.data.cameras.new('Preview')
cam=bpy.data.objects.new('Preview',camera)
scene.collection.objects.link(cam)
cam.location=(0,-7,.685)
cam.rotation_euler=(math.pi/2,0,0)
cam.data.type='ORTHO'
cam.data.ortho_scale=4.46
scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=4
scene.cycles.use_denoising=True
scene.render.resolution_x=1440
scene.render.resolution_y=526
scene.world.color=(.18,.16,.15)
for loc,power,size in [((-3,-4,5),440,3),((4,-3,2),170,4),((0,2,3),370,2)]:
    light=bpy.data.lights.new('Soft','AREA')
    light.energy=power
    light.shape='DISK'
    light.size=size
    lamp=bpy.data.objects.new('Soft',light)
    scene.collection.objects.link(lamp)
    lamp.location=loc
    lamp.rotation_euler=(Vector((0,0,.6))-lamp.location).to_track_quat('-Z','Y').to_euler()
scene.view_settings.view_transform='AgX'
scene.render.filepath=str(root/'04-form-study.png')
bpy.ops.render.render(write_still=True)
