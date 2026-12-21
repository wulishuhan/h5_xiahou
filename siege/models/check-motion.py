"""Check both run cycles and weapon skin in the saved Blender file."""
import os,bpy,sys
chibi='--chibi' in sys.argv
from mathutils import Vector as V
bpy.ops.wm.open_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'shuolang-q-rig.blend' if chibi else 'shuolang-rig.blend'))
r=bpy.data.objects['Shuolang']
assert len(r.pose.bones)==17 and len(bpy.data.actions)==14
for mesh in (o for o in bpy.context.scene.objects if o.type=='MESH'):
    assert mesh.modifiers[0].object==r
    for v in mesh.data.vertices:
        assert abs(sum(g.weight for g in v.groups)-1)<.0001
        if mesh.name=='regalia':
            assert mesh.vertex_groups[v.groups[0].group].name=='Grip' and v.groups[0].weight==1
for title in ['Running_A','Running_B']:
    r.animation_data.action=bpy.data.actions[title]
    heights=[]
    first={}
    contact={'.l':[],'.r':[]}
    for i in range(25):
        bpy.context.scene.frame_set(i)
        heights.append(r.pose.bones['hips'].head.z)
        for bone in r.pose.bones:
            if i==0:first[bone.name]=bone.matrix.copy()
            if i==24:
                assert (bone.head-first[bone.name].translation).length<.002, bone.name
                assert abs(bone.matrix.to_quaternion().dot(first[bone.name].to_quaternion()))>.999
        for s,center in [('.l',4),('.r',16)]:
            b=r.pose.bones['foot'+s]
            world=b.matrix@b.bone.matrix_local.inverted()
            sole=min((world@(b.bone.head_local+V((x,y,-.176)))).z for x in (-.065,.065) for y in (-.224,.09))
            if chibi:sole=min((world@(b.bone.head_local+V((x,y,-.176)))).z for x in (-.087,.087) for y in (-.272,.129))
            assert sole>-.008
            if abs(i-center)<=1:
                assert sole<.012
                contact[s].append(b.head.y-i*4.46/24*(.798 if chibi else 1))
    change=max(abs(a-b) for a,b in zip(heights,heights[1:]))
    assert change<.04
    drift=max(max(values)-min(values) for values in contact.values())
    assert drift<.01
    print(title,'max pelvis step',round(change,4),'mid-stance drift',round(drift,4))
