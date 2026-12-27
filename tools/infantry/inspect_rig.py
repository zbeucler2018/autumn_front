import bpy,json,math
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path('assets/infantry-source/models/soldier-mint-static.glb').resolve()))
mesh=next(o for o in bpy.data.objects if o.type=='MESH')
print('MINT',mesh.name,mesh.dimensions[:],mesh.rotation_euler[:],len(mesh.data.vertices),len(mesh.data.polygons))
# inspection render, not delivery art
bpy.context.scene.render.engine='CYCLES';bpy.context.scene.cycles.samples=16
bpy.context.scene.world=bpy.data.worlds.new('World');bpy.context.scene.world.use_nodes=True;bpy.context.scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.45,.45,.45,1)
bpy.ops.object.light_add(type='AREA',location=(2,-3,4));bpy.context.object.data.energy=250;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=4
bpy.ops.object.camera_add(location=(2,-4,1.5));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.2;bpy.context.scene.camera=cam
bpy.context.scene.render.resolution_x=700;bpy.context.scene.render.resolution_y=700;bpy.context.scene.render.resolution_percentage=100
bpy.context.scene.render.filepath=str(Path('artifacts/infantry/mint-source.png').resolve());bpy.ops.render.render(write_still=True)
bpy.ops.import_scene.gltf(filepath=str(Path('assets/infantry-source/models/universal-animations.glb').resolve()))
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
print('ARMATURE',arm.name,arm.matrix_world,arm.dimensions[:]);print('BONES',json.dumps({b.name:{'head':list(b.head_local),'tail':list(b.tail_local),'parent':b.parent.name if b.parent else None} for b in arm.data.bones}))
print('ACTIONS',[(a.name,list(a.frame_range)) for a in bpy.data.actions])
Path('artifacts/infantry/ual-bones.json').write_text(json.dumps({b.name:{'head':list(b.head_local),'tail':list(b.tail_local),'parent':b.parent.name if b.parent else None} for b in arm.data.bones},indent=2))
