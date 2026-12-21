"""Fit and bake KayKit motion to the existing Shuolang meshes, Blender 5.3."""
import bpy, os, json, sys
from math import sqrt, pi, sin, cos
from mathutils import Vector as V, Quaternion as Q, Matrix as M
os.chdir(os.path.dirname(os.path.abspath(__file__)))
with open('motion/.cache.json') as src:
    clips=json.load(src)
base={k:V(v) for k,v in clips.pop('base').items()}
chibi='--chibi' in sys.argv
model='shuolang-q' if chibi else 'shuolang'
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(model+'.blend'))
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.render.fps=30
objects=[o for o in scene.objects if o.type=='MESH']
transforms={o.name:o.matrix_world.copy() for o in objects}
rig=bpy.data.objects.new('Shuolang',bpy.data.armatures.new('Shuolang'))
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.data.display_type='STICK'
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
parents={}
heads={}
correction={}
def bone(name, parent, head, tip, src=None):
    b=rig.data.edit_bones.new(name)
    b.head=head
    b.tail=tip
    heads[name]=V(head)
    parents[name]=parent
    if parent:b.parent=rig.data.edit_bones[parent]
    if src:
        correction[name]=(V(tip)-V(head)).rotation_difference(base[src]-base[name])
    else:correction[name]=Q()
def origin(k):return transforms[k].translation.copy()
pelvis,waist,thorax=(.915,1.043,1.238) if chibi else (1.158,1.31,1.55)
bone('hips',None,(0,0,pelvis),(0,0,waist))
bone('spine','hips',(0,0,waist),(0,0,thorax))
bone('chest','spine',(0,0,thorax),origin('head'))
bone('head','chest',origin('head'),(0,0,2.28))
sides=[('.r',-1,'R'),('.l',1,'L')]
for s,side,l in sides:
    cuff=V((side*141,-44,729-394))/306
    fist=V((side*142,-55,729-417))/306
    ankle=V((side*81,side*10,729-675))/306
    if chibi:
        cuff=V((side*159,-42,729-465))/306
        fist=V((side*165,-55,729-499))/306
        ankle=V((side*81,side*9,729-675))/306
    bone('upperarm'+s,'chest',origin('arm'+l),origin('wrist'+l),'lowerarm'+s)
    bone('lowerarm'+s,'upperarm'+s,origin('wrist'+l),cuff,'wrist'+s)
    bone('hand'+s,'lowerarm'+s,cuff,fist,'handslot'+s)
    correction['hand'+s]=(fist-cuff).rotation_difference(V((side,0,0)))
    bone('upperleg'+s,'hips',origin('leg'+l),origin('shin'+l),'lowerleg'+s)
    bone('lowerleg'+s,'upperleg'+s,origin('shin'+l),ankle,'foot'+s)
    bone('foot'+s,'lowerleg'+s,ankle,ankle+V((0,-.175,-.128)))
D=V((-.45,-.886,.113)).normalized()
bone('Grip','hand.r',origin('regalia'),origin('regalia')+D*.7)
# Align the long axis to the original handslot Y and the cutting edge to X.
normal=D.cross(V((0,0,-1))).normalized()
up=D.cross(normal).normalized()
gripRest=M((up,D,normal)).transposed()
gripDest=M(((1,0,0),(0,-1,0),(0,0,-1))).transposed()
correction['Grip']=(gripDest@gripRest.transposed()).to_quaternion()
bpy.ops.object.mode_set(mode='OBJECT')
rests={b.name:b.matrix_local.to_quaternion() for b in rig.data.bones}
for b in rig.pose.bones:b.rotation_mode='QUATERNION'
def ramp(v,start,end):
    u=min(1,max(0,(v-start)/(end-start)))
    return u*u*(3-2*u)
def mix(a,b,w):return [(a,1-w),(b,w)]
def weights(name,v):
    x,y,z=v
    s='.'+name[-1].lower()
    if name in ('head','plume'):return [('head',1)]
    if name in ('regalia','grasp'):return [('Grip',1)]
    if chibi:
        if name=='body':
            if z<1.11:return mix('hips','spine',ramp(z,.97,1.105))
            return mix('spine','chest',ramp(z,1.11,1.29))
        if name=='skirt':
            w=ramp(z,1.01,.61)*.88
            a=ramp(x,-.144,.144)
            return [('hips',1-w),('upperleg.l',w*a),('upperleg.r',w*(1-a))]
        if name in ('mantle','ribbons'):
            return mix('chest','hips',.56*ramp(z,1.31,.5))
        if name.startswith('leg'):return mix('upperleg'+s,'lowerleg'+s,ramp(z,.56,.39))
        if name.startswith('shin'):return mix('lowerleg'+s,'foot'+s,ramp(z,.24,.147))
        if name.startswith('arm'):return mix('upperarm'+s,'lowerarm'+s,ramp(z,1.18,1.044))
        if name.startswith('wrist'):
            if z>1:return mix('upperarm'+s,'lowerarm'+s,ramp(z,1.18,1.044))
            return mix('lowerarm'+s,'hand'+s,ramp(z,.9,.824))
        if name.startswith('guard'):return mix('chest','upperarm'+s,.21)
        return [('chest',1)]
    if name=='body':
        if z<1.42:return mix('hips','spine',ramp(z,1.24,1.4))
        return mix('spine','chest',ramp(z,1.42,1.65))
    if name=='skirt':
        w=ramp(z,1.18,.72)*.71
        a=ramp(x,-.15,.15)
        return [('hips',1-w),('upperleg.l',w*a),('upperleg.r',w*(1-a))]
    if name.startswith('leg'):return mix('upperleg'+s,'lowerleg'+s,ramp(z,.66,.48))
    if name.startswith('shin'):return mix('lowerleg'+s,'foot'+s,ramp(z,.25,.144))
    if name.startswith('arm'):return mix('upperarm'+s,'lowerarm'+s,ramp(z,1.52,1.377))
    if name.startswith('wrist'):
        if z>1.30:return mix('upperarm'+s,'lowerarm'+s,ramp(z,1.52,1.377))
        return mix('lowerarm'+s,'hand'+s,ramp(z,1.14,1.065))
    if name=='guardL':return mix('chest','upperarm.l',.22+.57*ramp(z,1.74,1.51))
    return [('chest',1)]
for ob in objects:
    name=ob.name
    tr=transforms[name]
    if name=='regalia':tr=tr@M.Scale(1.17,4)
    ob.parent=rig
    ob.matrix_parent_inverse=M.Identity(4)
    ob.matrix_basis=M.Identity(4)
    ob.data.transform(tr)
    groups={}
    for v in ob.data.vertices:
        for key,w in weights(name,v.co):
            if w<=0:continue
            if key not in groups:groups[key]=ob.vertex_groups.new(name=key)
            groups[key].add([v.index],w,'REPLACE')
    mod=ob.modifiers.new('Shuolang skin','ARMATURE')
    mod.object=rig
    ob.data.update()
print('Bound', len(objects),'meshes to',len(parents),'bones')
# Solve the leg chains in world space. Source proportions are deliberately
# cartoony, so a rotation-only transfer makes both feet skate above the floor.
def solve(clip,i,data):
    src={k:V(v) for k,v in data['p'].items()}
    rot={k:Q(q) for k,q in data['r'].items()}
    R={k:rot['handslot.r' if k=='Grip' else k]@C for k,C in correction.items()}
    run=clip.startswith('Running')
    jump='Jump' in clip
    dodge='Dodge' in clip
    hit=clip.startswith('Hit')
    # Reorient the whole fist and grip as a pair for the long, upswept blade.
    # Retain the original swing but prevent the edge from crossing the face.
    sprint=clip=='Running_B'
    if run or hit or clip=='Idle_A':
        axis=R['Grip']@D
        if run:
            target=V((-.28,-1,axis.z*(.43 if sprint else .55)-.25))
        elif hit:
            target=V((axis.x-.2,axis.y,axis.z*.56-.14))
        else:
            target=V((-.45,-1,-.2))
        turn=axis.rotation_difference(target)
        for k in ['Grip','hand.r']:R[k]=turn@R[k]
    if clip=='Melee_1H_Attack_Chop':
        # Load the shoulders before the overhead strike, follow down through the waist.
        load=ramp(i,1,13)*(1-ramp(i,15,18))
        drop=ramp(i,16,20)*(1-ramp(i,22,32))
        lean=Q((1,0,0),-.16*load+.34*drop)
        twist=Q((0,0,1),-.34*load+.23*drop)
        for k in ['spine','chest','upperarm.l','upperarm.r','lowerarm.l','lowerarm.r','hand.l','hand.r','Grip']:
            R[k]=lean@twist@R[k]
    if hit:
        recoil=ramp(i,0,4)*(1-ramp(i,5,len(clips[clip])-2))
        R['head']=Q((1,0,0),-.21*recoil)@R['head']
        R['chest']=Q((0,0,1),(.25 if clip=='Hit_A' else -.15)*recoil)@R['chest']
    offset=src['hips']-base['hips']
    motion=V((offset.x*1.3,offset.y*(.18 if dodge else 1.44 if hit else .73),0))
    # Reconstruct height from hip movement and the most extended planted leg.
    motion.z=(offset.z+.015)*(1.55 if jump else 1.63 if run else 2.02)
    if chibi:
        motion.x*=.84
        motion.y*=.77
        motion.z*=.78
    if run:
        # Smooth, two-beat centre of mass. Never lower the pelvis abruptly
        # when a swinging foot goes from unreachable to grounded.
        beat=(i-(4.3 if sprint else 4))*pi/6
        motion.z=(1.044 if sprint else 1.056)-(.073 if sprint else .058)*cos(beat)-heads['hips'].z
        if chibi:motion.z=(.835 if sprint else .844)-(.065 if sprint else .055)*cos(beat)-pelvis
    # Blade arcs in world space. Keys specify hip and chest yaw, lean, hand
    # bearing and elevation, blade bearing and elevation, COM depth and lunge.
    slash=chibi and 'Slice_' in clip
    if slash:
        cut=clip.endswith('Horizontal')
        ready=(-18,-29,9,-34,-38,-55,9,.064,.01)
        crossed=(24,54,22,42,-9,111,18,.14,.14)
        keys=[(0,ready),(6,(-32,-63,15,-111,-29,-137,-23,.145,-.042)),
          (10,(7,16,21,-4,-7,-1,-6,.108,.093)),(15,crossed),
          (22,(21,44,18,34,-13,119,26,.128,.124)),(41,ready)] if cut else [
          (0,crossed),(7,(31,66,11,46,7,136,57,.076,.042)),
          (12,(-4,-4,24,-3,-9,4,-6,.133,.13)),
          (17,(-29,-44,24,-75,-34,-112,-25,.174,.105)),(22,(-28,-49,19,-84,-31,-121,-14,.14,.066)),(30,ready)]
        for (a,start),(b,end) in zip(keys,keys[1:]):
            if i<=b:
                f=(i-a)/(b-a)
                f=.65*f+.35*ramp(f,0,1) if a in (6,7,10,12) else ramp(f,0,1)
                h,c,l,az,el,yaw,pitch,drop,step=[x+(y-x)*f for x,y in zip(start,end)]
                break
        rad=pi/180
        def aim(angle,elev):
            a,e=angle*rad,elev*rad
            return V((sin(a)*cos(e),-cos(a)*cos(e),sin(e)))
        def twist(deg):return Q((0,0,1),deg*rad)
        R['hips']=twist(h)
        R['spine']=Q((1,0,0),l*.012)@twist((h+c)*.5)
        R['chest']=Q((1,0,0),l*rad)@twist(c)
        R['head']=twist(c*.15)@Q((1,0,0),.085)
        for side in ['.l','.r']:
            upper,lower,palm=[k+side for k in ('upperarm','lowerarm','hand')]
            right=side=='.r'
            flex=10+min(1,abs(az)/50)*27
            u=aim(az-flex*.51,el-flex*.65) if right else aim(78+c*1.1,-32)
            v=aim(az+flex*.46,el+flex*.62) if right else aim(26+c*1.35,6)
            R[upper]=(heads[lower]-heads[upper]).rotation_difference(u)
            R[lower]=(heads[palm]-heads[lower]).rotation_difference(v)
            R[palm]=R[lower]
        d=aim(yaw,pitch)
        edge=aim(yaw+90 if cut else yaw-90,18 if cut else -37)
        side=edge.cross(d).normalized()
        R['Grip']=(M((d.cross(side),d,side)).transposed()@gripRest.transposed()).to_quaternion()
        R['hand.r']=R['lowerarm.r'].slerp(R['Grip'],.49)
        motion=V((-.04*sin(c*rad),-step,-drop))
    if chibi and run:
        sway=sin(i*pi/12)
        R['chest']=Q((1,0,0),.13)@Q((0,0,1),.20*sway)@R['chest']
        R['head']=Q((0,1,0),.055*sway)@R['head']
        # Follow the footfall with a small delayed counter-rotation of the head and free elbow.
        lag=sin((i-2)*pi/12)
        R['head']=Q((0,0,1),-.093*lag)@R['head']
        R['lowerarm.l']=Q((1,0,0),-.16*lag)@R['lowerarm.l']
        pull=Q((0,0,1),-.82+.24*lag)
        for k in ('Grip','hand.r'):R[k]=pull@R[k]
        R['upperarm.r']=Q((1,0,0),.32)@R['upperarm.r']
    if chibi and hit:
        snap=ramp(i,0,3)*(1-ramp(i,4,14))
        lag=ramp(i,2,6)*(1-ramp(i,6,18))
        R['chest']=Q((1,0,0),-.26*snap+.19*lag)@R['chest']
        R['head']=Q((0,0,1),(.45 if clip=='Hit_B' else -.32)*lag)@Q((1,0,0),-.23*lag)@R['head']
        motion.z-=.086*lag
    feet={}
    for s,sign,l in sides:
        key='foot'+s
        ankle=heads[key]
        foot=src[key]
        # Use the actual toe/heel footprint in the two rigs for ground contact.
        floor=min((R[key]@V((x,y,-ankle.z))).z for x in (-.065,.065) for y in (-.224,.09))
        if chibi:
            floor=min((R[key]@V((x,y,-ankle.z))).z for x in (-.087,.087) for y in (-.272,.129))
        source_floor=min((rot[key]@V((x,y,-base[key].z))).z for x in (-.071,.071) for y in (-.18,.086))
        lift=max(0,foot.z+source_floor-.006)
        if not (run or jump or dodge):lift*=.62
        travel=(foot.y-src['hips'].y)*1.92+motion.y
        lift*=1.4 if jump else 2.1
        if run:
            # In the planted interval local negative travel cancels world
            # movement. 4.46 is the distance per full stride in motion.js.
            phase=(i-(16 if sign<0 else 4)-(.3 if sprint else 0)+12)%24-12
            free=ramp(abs(phase),2.2,4.8)
            travel=(1-free)*phase*4.46/24+free*foot.y*1.79
            lift=free*max(.1,lift*.78)
        if chibi:
            travel*=.798 if run else .78
            lift*=.78
        goal=V((foot.x*1.22+sign*.025,travel,-floor+lift))
        if slash:
            R[key]=Q((0,0,1),sign*.32)
            goal=V((sign*.315,sign*.225,ankle.z))
            lift=0
        hip=heads['hips']+R['hips']@(heads['upperleg'+s]-heads['hips'])
        a=(heads['lowerleg'+s]-heads['upperleg'+s]).length
        b=(ankle-heads['lowerleg'+s]).length
        line=goal-hip-motion
        if not run and lift<.04:
            maximum=goal.z+sqrt(max(.14,(a+b-.007)**2-line.x**2-line.y**2))-hip.z
            motion.z=min(motion.z,maximum)
        feet[s]=(goal,hip,a,b)
    for s,sign,l in sides:
        hi,lo='upperleg'+s,'lowerleg'+s
        goal,hip,a,b=feet[s]
        hip+=motion
        axis=(goal-hip).normalized()
        dist=min(a+b-.003,max(abs(a-b)+.004,(goal-hip).length))
        bend=V((.06*sign,-1,0)) if run else R['foot'+s]@V((.12*sign,-1,0))
        pole=(bend-axis*axis.dot(bend)).normalized()
        along=(a*a-b*b+dist*dist)/(2*dist)
        knee=hip+axis*along+pole*sqrt(max(0,a*a-along*along))
        for key,restvec,wanted in [(hi,heads[lo]-heads[hi],knee-hip),(lo,heads['foot'+s]-heads[lo],hip+axis*dist-knee)]:
            R[key]=(R[key]@restvec).rotation_difference(wanted)@R[key]
    return motion,R
rig.animation_data_create()
actions={}
for title,frames in clips.items():
    action=bpy.data.actions.new(title)
    actions[title]=action
    action.use_fake_user=True
    rig.animation_data.action=action
    prev={}
    poses=[solve(title,i,data) for i,data in enumerate(frames)]
    for i,(offset,delta) in enumerate(poses):
        for k,parent in parents.items():
            b=rig.pose.bones[k]
            if not parent:
                b.location=rests[k].inverted()@offset
                b.keyframe_insert(data_path='location',frame=i,group=k)
            before=delta[parent] if parent else Q()
            q=(rests[k].inverted()@before.inverted()@delta[k]@rests[k]).normalized()
            if k in prev and prev[k].dot(q)<0:q.negate()
            prev[k]=q.copy()
            b.rotation_quaternion=q
            b.keyframe_insert(data_path='rotation_quaternion',frame=i,group=k)
    print('Baked',title,len(poses))
rig.animation_data.action=actions['Running_A']
scene.frame_start=0
scene.frame_end=24
scene.frame_set(3)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(model+'-rig.blend'))
# Only reduce the mesh in the playable build. Keep fully editable weights in the .blend.
for ob in objects:
    if chibi and ob.name in ('head','guardR','body','grasp'):continue
    mod=ob.modifiers.new('Field detail','DECIMATE')
    mod.ratio=.73 if ob.name in ('head','regalia') else .35
    if chibi and ob.name in ('skirt','collar','wristL','wristR'):mod.ratio=.69
    mod.use_collapse_triangulate=True
    ob.modifiers.move(1,0)
    bpy.context.view_layer.objects.active=ob
    bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.data.validate()
    ob.data.update()
bpy.context.view_layer.objects.active=rig
rig.animation_data.action=None
for b in rig.pose.bones:b.matrix_basis=M.Identity(4)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=os.path.abspath(model+'-rig.glb'),export_format='GLB',export_yup=True,export_apply=True,
    export_animations=True,export_skins=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_optimize_animation_size=True)
