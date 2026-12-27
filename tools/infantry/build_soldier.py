"""Reproducible Blender 4.3 build: exact Mint mesh, fitted humanoid, UAL retarget,
rifle-specific two-hand IK layer, automatic weights + localized corrections, LODs.
Run with the repository-local bpy Python runtime documented in INFANTRY-PIPELINE.md.
"""
import bpy, math, json, struct, hashlib
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'dist/infantry';OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=24
bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/infantry-source/models/soldier-mint-static.glb'))
body=next(o for o in bpy.data.objects if o.type=='MESH');body.name='Mint_Approved_Soldier'
bpy.context.view_layer.objects.active=body;body.select_set(True);bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
zmin=min(v.co.z for v in body.data.vertices);zmax=max(v.co.z for v in body.data.vertices);scale=1.8/(zmax-zmin)
for v in body.data.vertices:v.co=Vector((v.co.x*scale,v.co.y*scale,(v.co.z-zmin)*scale))
body.data.update()
# Retain original camouflage UV texture; don't recolor entire bodies by team.
tex=next(n.image for m in body.data.materials if m and m.use_nodes for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and any(l.to_socket.name=='Base Color' for l in n.outputs['Color'].links))
tex.filepath_raw=str(OUT/'mint-albedo.png');tex.file_format='PNG';tex.save()
# Import the proven CC0 UAL source skeleton/actions; its mannequin is never shipped.
bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/infantry-source/models/universal-animations.glb'))
src=next(o for o in bpy.data.objects if o.type=='ARMATURE');src.name='UAL_Source'
for o in list(bpy.data.objects):
 if o.type=='MESH' and o!=body:bpy.data.objects.remove(o,do_unlink=True)
# Anatomical landmarks in Blender Z-up, forward -Y, measured against normalized Mint.
points={
 'pelvis':((0,.015,.91),(0,.005,1.03),None),
 'spine_01':((0,.005,1.03),(0,0,1.18),'pelvis'),
 'spine_02':((0,0,1.18),(0,0,1.32),'spine_01'),
 'spine_03':((0,0,1.32),(0,0,1.47),'spine_02'),
 'neck_01':((0,0,1.47),(0,-.015,1.57),'spine_03'),
 'Head':((0,-.015,1.57),(0,-.015,1.76),'neck_01')}
for side,sg in [('l',1),('r',-1)]:
 points.update({
 'clavicle_'+side:((sg*.035,0,1.44),(sg*.195,0,1.44),'spine_03'),
 'upperarm_'+side:((sg*.195,0,1.44),(sg*.29,-.005,1.16),'clavicle_'+side),
 'lowerarm_'+side:((sg*.29,-.005,1.16),(sg*.335,-.04,.91),'upperarm_'+side),
 'hand_'+side:((sg*.335,-.04,.91),(sg*.345,-.06,.78),'lowerarm_'+side),
 'thigh_'+side:((sg*.105,.015,.91),(sg*.135,-.025,.53),'pelvis'),
 'calf_'+side:((sg*.135,-.025,.53),(sg*.135,.005,.145),'thigh_'+side),
 'foot_'+side:((sg*.135,.005,.145),(sg*.135,-.16,.075),'calf_'+side),
 'ball_'+side:((sg*.135,-.16,.075),(sg*.135,-.24,.055),'foot_'+side)})
bpy.ops.object.select_all(action='DESELECT');armdata=bpy.data.armatures.new('Mint_Humanoid');rig=bpy.data.objects.new('Mint_Humanoid',armdata);bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
for name,(head,tail,parent) in points.items():
 b=armdata.edit_bones.new(name);b.head=head;b.tail=tail
 if parent:b.parent=armdata.edit_bones[parent]
 # Match source bone roll while fitting the actual A-pose limbs.
 b.align_roll(src.data.bones[name].matrix_local.to_3x3().col[2])
bpy.ops.object.mode_set(mode='OBJECT');rig.show_in_front=True
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
# Repair heat-weight leakage at rigid helmet/backpack, leg seams and open hands.
names=list(points);bones=[rig.data.bones[n] for n in names]
for v in body.data.vertices:
 x,y,z=v.co;weights={body.vertex_groups[g.group].name:g.weight for g in v.groups if g.weight>1e-5}
 allowed=None
 if z>1.57:allowed=['Head']
 elif z<.88 and abs(x)<.24:
  side='l' if x>=0 else 'r';allowed=[n+'_'+side for n in ['thigh','calf','foot','ball']]
 elif abs(x)>.285 and z<1.0:allowed=['hand_'+('l' if x>0 else 'r'),'lowerarm_'+('l' if x>0 else 'r')]
 elif y>.135 and z>1.02:allowed=['spine_02','spine_03']
 if allowed:
  weights={n:w for n,w in weights.items() if n in allowed}
 if not weights:
  choices=allowed or names
  def distance(n):
   b=rig.data.bones[n];a=b.head_local;d=b.tail_local-a;t=max(0,min(1,(v.co-a).dot(d)/d.length_squared));return (v.co-(a+d*t)).length
  ordered=sorted(choices,key=distance)[:2];weights={n:1/max(.005,distance(n))**4 for n in ordered}
 weights=dict(sorted(weights.items(),key=lambda i:i[1],reverse=True)[:4]);total=sum(weights.values())
 for g in list(v.groups):body.vertex_groups[g.group].remove([v.index])
 for n,w in weights.items():body.vertex_groups[n].add([v.index],w/total,'REPLACE')
# Source clip rotations -> target local joints at anatomical lengths. World-space
# orientation retarget avoids rest-pose T/A mismatch; hierarchy retains lengths.
rest={n:rig.data.bones[n].matrix_local.copy() for n in names};source_rest={n:src.data.bones[n].matrix_local.copy() for n in names}
# Sort topologically, since limb declarations can interleave legs and arms.
ordered=[]
def visit(n):
 p=points[n][2]
 if p and p not in ordered:visit(p)
 if n not in ordered:ordered.append(n)
for n in names:visit(n)
C=Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)))
def pose_matrix(head,quat):
 m=quat.to_matrix().to_4x4();m.translation=head;return m

def aim_bone(name,head,tail,roll_reference):
 # Map local bone Y to the desired limb axis, preserving rest roll as far as possible.
 direction=(tail-head).normalized();old=roll_reference.to_3x3();rot=old.col[1].rotation_difference(direction) @ old.to_quaternion();return pose_matrix(head,rot)

def two_bone(shoulder,hand,l1,l2,pole):
 axis=hand-shoulder;d=min(l1+l2-.006,max(.02,axis.length));direction=axis.normalized();a=(l1*l1-l2*l2+d*d)/(2*d);h=math.sqrt(max(.0001,l1*l1-a*a));p=(pole-shoulder);p=(p-direction*p.dot(direction)).normalized();return shoulder+direction*a+p*h

source_actions={a.name.removesuffix('_Armature'):a for a in bpy.data.actions}
clip_specs=[('idle','Idle_Loop',True),('walk','Walk_Loop',True),('jog','Jog_Fwd_Loop',True),('sprint','Sprint_Loop',True),('crouchIdle','Crouch_Idle_Loop',True),('crouchWalk','Crouch_Fwd_Loop',True),('jumpStart','Jump_Start',False),('jump','Jump_Loop',True),('land','Jump_Land',False),('death','Death01',False),('hit','Hit_Chest',False),('enter','Sitting_Enter',False),('exit','Sitting_Exit',False),('driving','Driving_Loop',True),('reload','Idle_Loop',False),('aim','Idle_Loop',True),('fire','Idle_Loop',False)]
clips={};anim=[];socket_frames=[];fps=24
# Weighted mesh sample used to place boot soles on ground without root motion.
verts=np.array([v.co[:] for v in body.data.vertices]);verts4=np.concatenate([verts,np.ones((len(verts),1))],axis=1)
weight_array=np.zeros((len(verts),len(names)))
for v in body.data.vertices:
 for g in v.groups:
  n=body.vertex_groups[g.group].name
  if n in names:weight_array[v.index,names.index(n)]=g.weight
invrest={n:rest[n].inverted() for n in names}
# Save a reusable authored armature with skin weights and subsequently baked actions.
retarget_actions=[]
for clip,source,loop in clip_specs:
 action=source_actions[source];src.animation_data_create();src.animation_data.action=action
 duration=(action.frame_range[1]-action.frame_range[0])/24
 if clip=='reload':duration=2.1
 if clip=='fire':duration=.22
 if clip=='aim':duration=2.5
 frames=max(2,round(duration*fps)+1);offset=len(anim);qprev={};target_action=bpy.data.actions.new('AF_'+clip);rig.animation_data_create();rig.animation_data.action=target_action
 # Source rest-pelvis height as root reference; all horizontal root motion removed.
 for frame in range(frames):
  sec=frame/fps;source_frame=(sec/duration)*(action.frame_range[1]-action.frame_range[0])+action.frame_range[0]
  bpy.context.scene.frame_set(int(source_frame),subframe=source_frame%1)
  posed={}
  for n in ordered:
   parent=points[n][2];sr=src.pose.bones[n].matrix;rot=sr.to_quaternion()
   if not parent:
    head=Vector(points[n][0]);head.z+=(sr.translation.z-source_rest[n].translation.z)*.96
   else:
    offset_local=rest[parent].inverted()@rest[n].translation
    head=posed[parent]@offset_local
   posed[n]=pose_matrix(head,rot)
  # Layer a two-handed rifle pose over locomotion, not a pistol animation.
  rifle=clip not in ['death','driving','enter','exit']
  chest=posed['spine_03'];weapon=chest.copy();weapon.translation=chest.translation+Vector((-.13,-.33,-.02))
  # Socket world uses forward -Y and Z up, independent of chest bone roll.
  base=Matrix.Translation(weapon.translation);lean=chest.to_quaternion() @ rest['spine_03'].to_quaternion().inverted();base=pose_matrix(weapon.translation,Quaternion((0,0,1),lean.to_euler('XYZ').z))
  if rifle:
   phase=sec/duration
   base.translation.z-=.13 if clip=='sprint' else 0
   lower=0
   if clip=='fire':base.translation.y+=.045*math.exp(-sec*22)
   right=base@Vector((0,.055,.015-lower));left=base@Vector((.02,-.25,.075-lower))
   if clip=='reload':
    # Magazine extraction, fresh magazine insertion, fore-end return.
    k=[(0,(.02,-.25,.075)),(.18,(.03,-.08,-.10)),(.36,(.02,-.04,-.40)),(.60,(.02,-.04,-.40)),(.78,(.03,-.08,-.10)),(1,(.02,-.25,.075))]
    for (a,v),(b,w) in zip(k,k[1:]):
     if a<=phase<=b:
      f=(phase-a)/(b-a);f=f*f*(3-2*f);left=base@Vector(tuple(v[i]+(w[i]-v[i])*f for i in range(3)));break
   for side,target,sg in [('r',right,-1),('l',left,1)]:
    upper='upperarm_'+side;lowerarm='lowerarm_'+side;hand='hand_'+side
    shoulder=posed[upper].translation;l1=(rest[lowerarm].translation-rest[upper].translation).length;l2=(rest[hand].translation-rest[lowerarm].translation).length
    elbow=two_bone(shoulder,target,l1,l2,shoulder+Vector((sg*.3,.10,-.38)))
    posed[upper]=aim_bone(upper,shoulder,elbow,rest[upper]);posed[lowerarm]=aim_bone(lowerarm,elbow,target,rest[lowerarm]);posed[hand]=aim_bone(hand,target,target+Vector((0,-.10,-.025)),rest[hand])
  # Keep soles (or the fallen body's lowest surface) on the physical ground.
  floor=0
  if True:
   ids=np.flatnonzero(verts[:,2]<.23) if clip!='death' else np.arange(len(verts));trans=np.zeros((len(ids),4))
   for j,n in enumerate(names):
    w=weight_array[ids,j]
    if np.any(w):trans+=(verts4[ids]@np.array(posed[n]@invrest[n]).T)*w[:,None]
   floor=float(trans[:,2].min())
   for m in posed.values():m.translation.z-=floor
   base.translation.z-=floor
  for n in names:
   parent=points[n][2];local_rest=rest[parent].inverted()@rest[n] if parent else rest[n];local_pose=posed[parent].inverted()@posed[n] if parent else posed[n];rig.pose.bones[n].matrix_basis=local_rest.inverted()@local_pose
  bpy.context.view_layer.update()
  # Store authored animation in Blender as well as compact runtime samples.
  for n in names:
   pb=rig.pose.bones[n];pb.rotation_mode='QUATERNION';pb.keyframe_insert('location',frame=frame);pb.keyframe_insert('rotation_quaternion',frame=frame)
   m=C@posed[n];q=m.to_quaternion();t=m.translation
   if n in qprev and q.dot(qprev[n])<0:q.negate()
   qprev[n]=q.copy();anim.extend([*t,q.x,q.y,q.z,q.w])
  # Weapon geometry has +Z forward in game space; Blender -Y front.
  gm=C@base@C.inverted();socket_frames.extend([float(gm[r][c]) for c in range(4) for r in range(4)])
 clips[clip]={'offset':offset,'frames':frames,'duration':(frames-1)/fps,'loop':loop,'source':source}
 retarget_actions.append(target_action);print('CLIP',clip,frames,flush=True)
# Export rest mesh with immutable shared buffers and Blender decimation LODs.
rig.animation_data.action=None
for p in rig.pose.bones:p.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
ibinds=[]
for n in names:
 m=(C@rest[n]).inverted();ibinds.extend([float(m[r][c]) for c in range(4) for r in range(4)])
lods=[]
for label,ratio in [('near',1),('mid',.28),('far',.065)]:
 obj=body.copy();obj.data=body.data.copy();bpy.context.collection.objects.link(obj);bpy.context.view_layer.objects.active=obj
 obj.modifiers.clear()
 if ratio<1:
  mod=obj.modifiers.new('LOD_Decimate','DECIMATE');mod.ratio=ratio;bpy.ops.object.modifier_apply(modifier=mod.name)
 mesh=obj.data;mesh.calc_loop_triangles();uv=mesh.uv_layers.active.data;rows=[]
 for tri in mesh.loop_triangles:
  for li in tri.loops:
   loopdata=mesh.loops[li];v=mesh.vertices[loopdata.vertex_index];co=C.to_3x3()@v.co;no=C.to_3x3()@loopdata.normal
   influences=sorted([(names.index(obj.vertex_groups[g.group].name),g.weight) for g in v.groups if obj.vertex_groups[g.group].name in names],key=lambda q:q[1],reverse=True)[:4]
   total=sum(w for j,w in influences) or 1
   js=[j for j,w in influences]+[0]*(4-len(influences));ws=[w/total for j,w in influences]+[0]*(4-len(influences))
   rows.append([*co,*no,*uv[li].uv,*js,*ws])
 arr=np.array(rows,dtype='<f4');unique,idx=np.unique(arr,axis=0,return_inverse=True);unique.astype('<f4').tofile(OUT/(label+'.vertices.bin'));idx.astype('<u4').tofile(OUT/(label+'.indices.bin'))
 lods.append({'name':label,'vertices':len(unique),'triangles':len(idx)//3,'vertexFile':label+'.vertices.bin','indexFile':label+'.indices.bin'});bpy.data.objects.remove(obj,do_unlink=True)
np.array(anim,dtype='<f4').tofile(OUT/'animations.bin');np.array(socket_frames,dtype='<f4').tofile(OUT/'sockets.bin')
manifest={'version':1,'height':1.8,'sourceSHA256':hashlib.sha256((ROOT/'assets/infantry-source/models/soldier-mint-static.glb').read_bytes()).hexdigest(),'fps':fps,'bones':names,'inverseBind':ibinds,'clips':clips,'lods':lods,'texture':'mint-albedo.png','stride':16,'animations':'animations.bin','sockets':'sockets.bin'}
(OUT/'soldier.json').write_text(json.dumps(manifest,separators=(',',':')))
report={'vertices':len(body.data.vertices),'triangles':sum(len(p.vertices)-2 for p in body.data.polygons),'height':1.8,'bones':len(names),'zeroWeightVertices':int(np.sum(weight_array.sum(axis=1)<.999)),'maxWeightError':float(np.abs(weight_array.sum(axis=1)-1).max()),'lods':lods,'clips':{k:v['frames'] for k,v in clips.items()}}
(ROOT/'artifacts/infantry/rig-build.json').write_text(json.dumps(report,indent=2))
# Reusable .blend includes fitted skeleton, normalized mesh and baked animations.
for a in retarget_actions:a.use_fake_user=True
bpy.data.objects.remove(src,do_unlink=True);rig.animation_data.action=retarget_actions[0];bpy.context.scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/infantry-source/mint-rigged.blend'))
print(json.dumps(report),flush=True)
