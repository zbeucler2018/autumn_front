"""Bake retained CC0 Kenney GLBs into the existing position/normal/color format."""
import bpy,json,base64,struct
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1];out={};meta={}
for f in sorted((ROOT/'assets/buildings-source').glob('*.glb')):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));verts=[]
 for o in list(bpy.context.scene.objects):
  if o.type!='MESH':continue
  mesh=o.data;mesh.calc_loop_triangles()
  for tri in mesh.loop_triangles:
   mat=mesh.materials[tri.material_index] if mesh.materials else None;col=list(mat.diffuse_color[:3]) if mat else [.4,.3,.24]
   if mat and mat.use_nodes:
    bs=next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if bs:col=list(bs.inputs['Base Color'].default_value[:3])
   # sRGB material appearance, gently restrained for the world palette.
   col=[max(.04,min(.85,c**(1/2.2)*.85)) for c in col]
   for vi in tri.vertices:
    p=o.matrix_world@mesh.vertices[vi].co;n=o.matrix_world.to_3x3()@tri.normal
    verts.extend([p.x,p.z,-p.y,n.x,n.z,-n.y,*col])
 points=[verts[i:i+3] for i in range(0,len(verts),9)];lo=[min(p[k] for p in points) for k in range(3)];hi=[max(p[k] for p in points) for k in range(3)]
 # Models use one unit per metre; root all at the bottom center.
 for i in range(0,len(verts),9):verts[i]-=(lo[0]+hi[0])/2;verts[i+1]-=lo[1];verts[i+2]-=(lo[2]+hi[2])/2
 out[f.stem]=base64.b64encode(struct.pack('<'+'f'*len(verts),*verts)).decode();meta[f.stem]={'size':[hi[k]-lo[k] for k in range(3)],'triangles':len(verts)//27}
(ROOT/'dist/furniture.js').write_text('/* Kenney Furniture Kit, CC0; see assets/buildings-source/provenance.json. */\nglobalThis.AFFurniture=Object.fromEntries(Object.entries('+json.dumps(out)+').map(([k,v])=>[k,new Float32Array(Uint8Array.from(atob(v),c=>c.charCodeAt(0)).buffer)]));\n')
(ROOT/'assets/buildings-source/bake.json').write_text(json.dumps(meta,indent=2));print(json.dumps(meta))
