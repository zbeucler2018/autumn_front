"""Bake the CC0 WRAD first-person arms and rifle into the renderer's raw mesh format.

The runtime renderer has no texture or skinning sampler, so this keeps the
authored WRAD topology and bakes a handful of armature poses to interleaved
position/normal/display-color arrays.  Run with the repository-local bpy
runtime described in the field brief.
"""
import base64, json, math, struct
from pathlib import Path
import bpy
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist' / 'viewmodel-assets.js'
ARM_FILE = ROOT / 'assets/infantry-source/models/wrad-arms.glb'
RIFLE_FILE = ROOT / 'assets/infantry-source/models/rifle.glb'

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def imported(path):
    bpy.ops.import_scene.gltf(filepath=str(path))

def color_for(name):
    n = (name or '').lower()
    if 'dark' in n: return [0.16, 0.20, 0.18]
    if 'light' in n: return [0.48, 0.52, 0.44]
    if 'main' in n: return [0.30, 0.34, 0.27]
    return [0.28, 0.32, 0.27]

def mesh_data(obj, scale=1.0, mapper=lambda p: p, colors=None):
    deps = bpy.context.evaluated_depsgraph_get()
    e = obj.evaluated_get(deps)
    me = e.to_mesh()
    out=[]
    for poly in me.polygons:
        col = (colors or {}).get(poly.material_index, [0.30,0.34,0.27])
        for li in poly.loop_indices:
            loop = me.loops[li]
            p = mapper(e.matrix_world @ me.vertices[loop.vertex_index].co)
            n = mapper(e.matrix_world.to_3x3() @ loop.normal)
            if not hasattr(p, 'x'): p = Vector(p)
            if not hasattr(n, 'x'): n = Vector(n)
            n.normalize()
            out.extend([p.x*scale,p.y*scale,p.z*scale,n.x,n.y,n.z,*col])
    e.to_mesh_clear()
    return out

def arm_pose(arm, name):
    pistol=name.startswith('pistol-')
    for b in arm.pose.bones:
        b.rotation_mode='XYZ'; b.rotation_euler=(0,0,0); b.location=(0,0,0)
    # WRAD ships articulated finger chains in the authored armature. Curl the
    # chains around the rifle instead of replacing them with primitive hands.
    for side in ('r','l'):
        for finger in ('index','middle','ring','pinky'):
            for segment in (1,2,3):
                curl=(.35 if finger=='index' and side=='r' else .62) if segment==1 else .78
                if pistol: curl=(.55 if finger=='index' and side=='r' else 1.20) if segment==1 else (1.20 if segment==2 else .80)
                arm.pose.bones[f'finger_{finger}{segment}.{side}'].rotation_euler=(0,0,curl*(1 if side=='r' else -1)*(-1 if pistol else 1))
        for segment in (1,2,3):
            arm.pose.bones[f'finger_thumb{segment}.{side}'].rotation_euler=(.10,0,(-.8 if pistol else .25)*(1 if side=='r' else -1))
    # Fit the actual WRAD upperarm/forearm/wrist chain to the two rifle
    # sockets.  Coordinates here are game-local X-right/Y-up/Z-forward,
    # converted back to Blender's X/Y/Z-up source space in decimetres.
    def src(g): return Vector((g[0]*10,-g[2]*10,g[1]*10))
    def aim(rest_bone,head,tail):
        direction=(tail-head).normalized(); old=rest_bone.matrix_local.to_3x3()
        rot=old.col[1].rotation_difference(direction) @ old.to_quaternion()
        m=rot.to_matrix().to_4x4();m.translation=head;return m
    def elbow(a,b,l1,l2,pole):
        axis=b-a;d=min(l1+l2-.02,max(.02,axis.length));direction=axis.normalized()
        along=(l1*l1-l2*l2+d*d)/(2*d);height=math.sqrt(max(.0001,l1*l1-along*along))
        p=pole-a;p=(p-direction*p.dot(direction)).normalized()
        return a+direction*along+p*height
    # All coordinates share the rifle's origin. The wrist trajectory and the
    # separately extracted authored magazine use the same reload key times.
    pistol=name.startswith('pistol-')
    pose_name=name[7:] if pistol else name
    left=(0,.15,.12)
    if pose_name=='reach': left=(0,.035,-.025)
    if pose_name=='extract': left=(0,-.185,-.025)
    if pose_name=='low': left=(-.055,-.265,-.065)
    tuck=.025 if pose_name=='ads' else 0
    if pistol:
        # The decoded pistol's lower rear grip envelope is x=+-0.025,
        # y=0..0.075, z=-0.14..-0.06. Palm contacts sit at its measured
        # frame center near z=-.105; rifle targets leave hands too far forward.
        # Tuck changes the shoulder/elbow pole only. These contacts are in
        # pistol-local space and must remain fixed during ADS and animation.
        grip=(.040,.065,-.105)
        support=(-.040,.060,-.105)
        if pose_name=='reach': support=(-.012,.035,-.105)
        if pose_name=='extract': support=(-.018,.025,-.105)
        if pose_name=='low': support=(-.015,.005,-.105)
        targets={
          'r':(src((.12-tuck,-.20,-.06)),src(grip),src((.23-tuck,-.36,.03))),
          'l':(src((-.14+tuck,-.18,-.10)),src(support),src((-.25+tuck,-.34,.0))) }
    else:
        targets={
          'r':(src((.15-tuck,-.22,-.08)),src((0,.11,-.13)),src((.25-tuck,-.38,.05))),
          'l':(src((-.16+tuck,-.19,-.12)),src(left),src((-.26+tuck,-.35,.01))) }
    for side in ('r','l'):
        shoulder,hand,pole=targets[side]
        # Targets describe palm contact; the authored wrist is 6cm behind it.
        wrist_rotation=None
        if pistol:
            # Orient the authored palm from its actual wrist/knuckle plane.
            # A shortest-arc wrist aim leaves the rifle palm facing down;
            # the pistol needs index above pinky and fingers wrapping its sides.
            rb=arm.data.bones
            forward=(rb[f'finger_middle1.{side}'].head_local-rb[f'wrist.{side}'].head_local).normalized()
            across=rb[f'finger_index1.{side}'].head_local-rb[f'finger_pinky1.{side}'].head_local
            across=(across-forward*across.dot(forward)).normalized()
            tf=src((0,-.25,1)).normalized();ta=src((0,1,.25)).normalized()
            source_basis=Matrix((forward,across,forward.cross(across))).transposed()
            target_basis=Matrix((tf,ta,tf.cross(ta))).transposed()
            rotation=target_basis @ source_basis.transposed()
            wrist_rotation=rotation @ rb[f'wrist.{side}'].matrix_local.to_3x3()
            palm=(rb[f'finger_middle1.{side}'].head_local-rb[f'wrist.{side}'].head_local)*.55
            hand-=rotation @ palm
        else:
            hand-=src((0,.012,.06))
        upper=f'bicep.{side}';lower=f'forearm.{side}';wrist=f'wrist.{side}'
        l1=(arm.data.bones[lower].head_local-arm.data.bones[upper].head_local).length
        l2=(arm.data.bones[wrist].head_local-arm.data.bones[lower].head_local).length
        e=elbow(shoulder,hand,l1,l2,pole)
        # Convert desired armature-space matrices into pose-local bases.  A
        # direct pose-bone.matrix assignment fights the parent rest matrices;
        # this keeps the measured WRAD upperarm/forearm lengths intact.
        rest={b.name:b.matrix_local.copy() for b in arm.data.bones}
        posed={n:rest[n].copy() for n in rest}
        posed[upper]=aim(arm.data.bones[upper],shoulder,e)
        posed[lower]=aim(arm.data.bones[lower],e,hand)
        posed[wrist]=aim(arm.data.bones[wrist],hand,hand+Vector((0,-.8,.15)))
        if wrist_rotation is not None:
            posed[wrist]=wrist_rotation.to_4x4();posed[wrist].translation=hand
        order=[]
        def visit(n):
            p=arm.data.bones[n].parent
            if p and p.name not in order:visit(p.name)
            if n not in order:order.append(n)
        for n in (upper,lower,wrist):visit(n)
        for n in order:
            p=arm.data.bones[n].parent
            local_rest=rest[p.name].inverted()@rest[n] if p else rest[n]
            local_pose=posed[p.name].inverted()@posed[n] if p else posed[n]
            arm.pose.bones[n].matrix_basis=local_rest.inverted()@local_pose

def bake_arms():
    reset(); imported(ARM_FILE)
    arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
    obj=next(o for o in bpy.context.scene.objects if o.name=='arms_mesh')
    # WRAD is authored in decimetre-like units; 0.1 gives natural shoulder
    # width and keeps the real hand proportions in the existing viewmodel.
    result={}
    for name in ('hip','ads','reach','extract','low'):
        arm_pose(arm,name)
        bpy.context.view_layer.update()
        # Blender's glTF importer presents WRAD in Z-up.  Autumn Front uses
        # X-right, Y-up, Z-forward, so preserve the authored width and convert
        # the complete arm chain instead of compensating with draw-time squash.
        raw=mesh_data(obj,.1,lambda p:[p.x,p.z,-p.y], {0:[.24,.29,.25]})
        # Keep the authored topology, but split the two arms at triangle
        # boundaries.  The renderer can then place each wrist independently
        # around the rifle receiver while retaining the full WRAD forearms.
        left=[]; right=[]
        # Classify by the untouched WRAD vertex positions.  Posed wrists can
        # cross the centreline, so using the evaluated triangle centroid here
        # would leak triangles between the two independently drawn arms.
        rest_cx=[]
        for poly in obj.data.polygons:
            cx=sum(obj.data.vertices[v].co.x for v in poly.vertices)/len(poly.vertices)
            rest_cx.extend([cx] * max(1,len(poly.loop_indices)//3))
        for ti,i in enumerate(range(0,len(raw),27)):
            tri=raw[i:i+27]
            cx=rest_cx[ti] if ti<len(rest_cx) else (tri[0]+tri[9]+tri[18])/3
            (left if cx<0 else right).extend(tri)
        result[name]={'left':left,'right':right}
    return result

def bake_pistol_arms():
    """Bake WRAD poses against the compact pistol's own grip contacts."""
    reset(); imported(ARM_FILE)
    arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
    obj=next(o for o in bpy.context.scene.objects if o.name=='arms_mesh')
    result={}
    for name in ('pistol-hip','pistol-ads','pistol-reach','pistol-extract','pistol-low'):
        arm_pose(arm,name)
        bpy.context.view_layer.update()
        raw=mesh_data(obj,.1,lambda p:[p.x,p.z,-p.y], {0:[.24,.29,.25]})
        left=[]; right=[]; rest_cx=[]
        for poly in obj.data.polygons:
            cx=sum(obj.data.vertices[v].co.x for v in poly.vertices)/len(poly.vertices)
            rest_cx.extend([cx] * max(1,len(poly.loop_indices)//3))
        for ti,i in enumerate(range(0,len(raw),27)):
            tri=raw[i:i+27]
            cx=rest_cx[ti] if ti<len(rest_cx) else (tri[0]+tri[9]+tri[18])/3
            (left if cx<0 else right).extend(tri)
        result[name]={'left':left,'right':right}
    return result

def bake_rifle():
    reset(); imported(RIFLE_FILE)
    obj=next(o for o in bpy.context.scene.objects if o.type=='MESH')
    mats={i:color_for(m.name) for i,m in enumerate(obj.data.materials)}
    raw=mesh_data(obj,1.0,lambda p:[p.y,p.z,p.x],mats)
    xs=raw[0::9]; ys=raw[1::9]; zs=raw[2::9]
    cx=(min(xs)+max(xs))/2; cy=min(ys); cz=(min(zs)+max(zs))/2; scale=.92/(max(zs)-min(zs))
    for i in range(0,len(raw),9):
        raw[i]=(raw[i]-cx)*scale;raw[i+1]=(raw[i+1]-cy)*scale;raw[i+2]=(raw[i+2]-cz)*scale
        # Recompute the transformed normal basis consistently with z-forward.
        # mesh_data already mapped normals through the same Y/Z/X basis as
        # positions; do not apply a second component swap here.
    return raw

def encode(v):
    return base64.b64encode(struct.pack('<%sf'%len(v),*v)).decode()

def split_magazine(raw):
    # Authored mesh components share positions even at UV/normal seams.
    triangles=[raw[i:i+27] for i in range(0,len(raw),27)]
    parent=list(range(len(triangles)))
    def find(a):
        while parent[a]!=a:
            parent[a]=parent[parent[a]];a=parent[a]
        return a
    seen={}
    for i,t in enumerate(triangles):
        for k in (0,9,18):
            key=tuple(round(x*1e5) for x in t[k:k+3])
            if key in seen:parent[find(i)]=find(seen[key])
            else:seen[key]=i
    groups={}
    for i,t in enumerate(triangles):groups.setdefault(find(i),[]).append(i)
    selected=None
    for ids in groups.values():
        v=[triangles[i][k:k+3] for i in ids for k in (0,9,18)]
        lo=[min(p[j] for p in v) for j in range(3)];hi=[max(p[j] for p in v) for j in range(3)]
        if hi[0]-lo[0]<.04 and hi[1]-lo[1]>.15 and hi[2]-lo[2]<.12 and hi[1]<.21:
            assert selected is None,'Ambiguous rifle magazine component'
            selected=set(ids)
    assert selected is not None and len(selected)==124,'Authored rifle magazine changed'
    return ([x for i,t in enumerate(triangles) if i not in selected for x in t],
            [x for i,t in enumerate(triangles) if i in selected for x in t])

arms=bake_arms(); pistol_arms=bake_pistol_arms(); rifle=bake_rifle(); body,mag=split_magazine(rifle)
pistol_contacts={'pistol-hip':[-.040,.060,-.105],'pistol-ads':[-.040,.060,-.105],'pistol-reach':[-.012,.035,-.105],'pistol-extract':[-.018,.025,-.105],'pistol-low':[-.015,.005,-.105]}
payload={'arms':{k:{side:encode(v) for side,v in sides.items()} for k,sides in arms.items()},'pistolArms':{k:{side:encode(v) for side,v in sides.items()} for k,sides in pistol_arms.items()},'rifle':encode(rifle),'rifleBody':encode(body),'rifleMagazine':encode(mag)}
meta={'arms':{k:{'triangles':(len(v['left'])+len(v['right']))//27,'scale':.1,'split':True,'basis':'x,z,-y','ik':'bicep/forearm/wrist'} for k,v in arms.items()},'pistolArms':{k:{'triangles':(len(v['left'])+len(v['right']))//27,'scale':.1,'split':True,'basis':'x,z,-y','ik':'weapon-specific grip/support contacts','grip':[.040,.065,-.105],'supportGrip':pistol_contacts[k]} for k,v in pistol_arms.items()},'rifle':{'triangles':len(rifle)//27,'bodyTriangles':len(body)//27,'magazineTriangles':len(mag)//27,'length':.92,'axis':'+Z','grip':[0,.11,-.13],'supportGrip':[0,.15,.12],'magazine':[0,.035,-.025],'frontSight':[0,.319,.28]}}
OUT.write_text("/* Generated by tools/viewmodel-bake.py; CC0 WRAD arms + Quaternius rifle. */\n'use strict';\nconst AF_VIEWMODEL_PAYLOADS="+json.dumps(payload,separators=(',',':'))+";\nconst AF_VIEWMODEL_INFO="+json.dumps(meta,separators=(',',':'))+";\nfunction afDecodeVM(s){const b=typeof atob==='function'?atob(s):Buffer.from(s,'base64').toString('binary'),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Float32Array(u.buffer)}\nconst AFViewAssets={arms:Object.fromEntries(Object.entries(AF_VIEWMODEL_PAYLOADS.arms).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([side,data])=>[side,afDecodeVM(data)]))])),rifle:afDecodeVM(AF_VIEWMODEL_PAYLOADS.rifle),rifleBody:afDecodeVM(AF_VIEWMODEL_PAYLOADS.rifleBody),rifleMagazine:afDecodeVM(AF_VIEWMODEL_PAYLOADS.rifleMagazine),info:AF_VIEWMODEL_INFO};\nglobalThis.AFViewAssets=AFViewAssets;if(typeof module!=='undefined')module.exports=AFViewAssets;\n")
# Keep the generated asset's existing compact format, while adding a second
# decoded arm bank for the pistol-specific pose solve above.
generated=OUT.read_text()
generated=generated.replace("rifle:afDecodeVM(AF_VIEWMODEL_PAYLOADS.rifle),", "pistolArms:Object.fromEntries(Object.entries(AF_VIEWMODEL_PAYLOADS.pistolArms).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([side,data])=>[side,afDecodeVM(data)]))])),rifle:afDecodeVM(AF_VIEWMODEL_PAYLOADS.rifle),")
OUT.write_text(generated)
print(json.dumps(meta))
