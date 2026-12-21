"""Run in Blender before retarget.py. Only sample the motion of the CC0 rig."""
import bpy, os, math, json
from mathutils import Vector
os.chdir(os.path.dirname(os.path.abspath(__file__)))
data = {}
sources={
    'General':['Idle_A','Hit_A','Hit_B'],
    'Run':['Running_A','Running_B'],
    'Melee':['Melee_1H_Attack_'+s for s in ['Slice_Horizontal','Slice_Diagonal','Chop','Jump_Chop','Stab']]+['Melee_2H_Attack_Spin','Melee_2H_Attack_Spinning','Melee_Block'],
    'Extra':['Dodge_Forward']
}
for f, clips in sources.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=30
    bpy.ops.import_scene.gltf(filepath=os.path.abspath('motion/'+f+'.glb'))
    r=next(o for o in bpy.data.objects if o.type=='ARMATURE')
    ad=r.animation_data
    ad.use_nla=False
    rest={b.name:r.matrix_world@b.matrix_local for b in r.data.bones}
    data['base']={k:list(v.translation) for k,v in rest.items()}
    for track in ad.nla_tracks:
        if track.name not in clips:continue
        strip=track.strips[0]
        ad.action=strip.action
        ad.action_slot=strip.action_slot
        start,end=strip.action.frame_range
        frames=[]
        n=round(end-start)
        for i in range(n+1):
            t=start+i*(end-start)/n
            scene.frame_set(int(t),subframe=t-int(t))
            world={b.name:r.matrix_world@b.matrix for b in r.pose.bones}
            rotations={k:list(m.to_quaternion()@rest[k].to_quaternion().inverted()) for k,m in world.items()}
            frames.append({'r':rotations,'p':{k:list(m.translation) for k,m in world.items()}})
        data[track.name]=frames
        print('CLIP',track.name,n)
with open('motion/.cache.json','w') as out:json.dump(data,out)

