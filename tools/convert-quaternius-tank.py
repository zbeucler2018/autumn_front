import bpy,sys,json,math,struct,base64, pathlib
from mathutils import Vector, Matrix
p=sys.argv[1]; out=sys.argv[2]; scale=float(sys.argv[3]) if len(sys.argv)>3 else .42
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=p); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
# convert source Blender x length, y width, z vertical -> game x width,y up,z forward (+Z is -Blender X)
def cv(v): return Vector((v.y,v.z,-v.x))
objs=[]
for o in bpy.context.scene.objects:
 if o.type=='MESH' and o.name!='Icosphere': objs.append(o)
# all hull min game y, center x based hull track geometry; choose root ground at min tracked below
pts=[]
for o in objs:
 e=o.evaluated_get(dg); m=e.to_mesh()
 if o.name in ('Tank_body','TrackMesh.R','TrackMesh.L'):
  pts.extend([cv(e.matrix_world@v.co) for v in m.vertices])
 e.to_mesh_clear()
y0=min(v.y for v in pts); x0=(min(v.x for v in pts)+max(v.x for v in pts))/2
print('raw root',x0,y0)
parts={'tankHull':[],'tankTurret':[],'tankBarrel':[]}
for o in objs:
 key='tankHull' if o.name.startswith(('Tank_body','TrackMesh')) else 'tankTurret' if o.name=='Tank_Turret' else 'tankBarrel' if o.name=='Tank_Gun' else None
 if not key: continue
 e=o.evaluated_get(dg); m=e.to_mesh(); mw=e.matrix_world.to_3x3()
 # polygon indices, source material
 for poly in m.polygons:
  n=cv(mw@poly.normal).normalized()
  # rough mat color
  mat=o.material_slots[poly.material_index].material if poly.material_index<len(o.material_slots) else None
  col=(.34,.38,.28)
  if mat:
   # Quaternius body materials carry white vertex-color placeholders in a few
   # glTF primitives. Keep the authored part contrast while giving those
   # placeholders the same olive/slate palette as the colored turret.
   name=mat.name.lower()
   if 'wheel' in name: col=(.055,.065,.040)
   elif 'dark' in name: col=(.070,.095,.050)
   elif 'detail' in name: col=(.12,.145,.075)
   elif 'light' in name: col=(.31,.37,.17)
   else: col=(.17,.22,.105)
  # glTF colors are linear; raw renderer consumes display-space RGB.
  def srgb(x): return 12.92*x if x<=.0031308 else 1.055*(max(0,x)**(1/2.4))-.055
  col=tuple(max(.12,min(1,srgb(x))) for x in col)
  vs=poly.vertices
  for i in range(1,len(vs)-1):
   for idx in (vs[0],vs[i],vs[i+1]):
    q=cv(e.matrix_world@m.vertices[idx].co); q=Vector(((q.x-x0)*scale,(q.y-y0)*scale,q.z*scale))
    parts[key].extend((q.x,q.y,q.z,n.x,n.y,n.z,*col))
 e.to_mesh_clear()
# derive bounds, ensure hull includes tracks
info={}
for k,a in parts.items():
 ps=[a[i:i+9] for i in range(0,len(a),9)]; xs=[q[0] for q in ps];ys=[q[1] for q in ps];zs=[q[2] for q in ps]
 info[k]={'triangles':len(ps)//3,'vertices':len(ps),'bounds':[max(xs)-min(xs),max(ys)-min(ys),max(zs)-min(zs)],'min':[min(xs),min(ys),min(zs)],'max':[max(xs),max(ys),max(zs)]}
 print(k,info[k])
 # pack
 b=struct.pack('<%sf'%len(a),*a); info[k]['payload']=base64.b64encode(b).decode()

# Also emit a deterministic patchable raw-model sidecar.
json.dump({'source':p,'scale':scale,'parts':parts,'info':info,'pivot':[0.0,1.62,1.19],'muzzleLocal':[0.0,1.65,4.33]},open(out,'w'))

# With --apply, update the checked-in raw model bank in the same deterministic
# pass. This keeps the release bake reproducible after convert-models.mjs has
# regenerated the other models; the older Zsky tank is never silently restored.
if '--apply' in sys.argv:
 import re
 model_path=pathlib.Path(__file__).resolve().parent.parent/'dist/models.js'
 text=model_path.read_text()
 payload_match=re.search(r'const AF_MODEL_PAYLOADS = (\{.*?\});',text,re.S)
 info_match=re.search(r'const AF_MODEL_INFO = (\{.*?\});',text,re.S)
 if not payload_match or not info_match:
  raise RuntimeError('dist/models.js does not contain model bank constants')
 payloads=json.loads(payload_match.group(1)); infos=json.loads(info_match.group(1))
 names=['tankHull','tankTurret','tankBarrel']
 for name in names: payloads[name]=info[name]['payload']
 # The full tank fallback is the exact concatenation used by the renderer's
 # shadow pass and any older call sites that still request modelBank.tank.
 payloads['tank']=base64.b64encode(b''.join(base64.b64decode(payloads[n]) for n in names)).decode()
 pivot=[0.0,1.62,1.19]; muzzle=[0.0,1.65,4.33]
 for name in names:
  src=info[name]
  infos[name]={k:v for k,v in src.items() if k!='payload'}
  infos[name].update(scale=1,offset=[0,0,0],pivot=pivot,muzzleLocal=muzzle)
 hull=infos['tankHull']; turret=infos['tankTurret']; barrel=infos['tankBarrel']
 infos['tank']={
  'triangles':hull['triangles']+turret['triangles']+barrel['triangles'],
  'vertices':hull['vertices']+turret['vertices']+barrel['vertices'],
  'bounds':hull['bounds'],'scale':1,'offset':[0,0,0],
  'pivot':pivot,'muzzleLocal':muzzle
 }
 text=text[:payload_match.start()]+'const AF_MODEL_PAYLOADS = '+json.dumps(payloads,separators=(',',':'))+';'+text[payload_match.end():]
 info_match=re.search(r'const AF_MODEL_INFO = (\{.*?\});',text,re.S)
 text=text[:info_match.start()]+'const AF_MODEL_INFO = '+json.dumps(infos,separators=(',',':'))+';'+text[info_match.end():]
 model_path.write_text(text)
 print('applied tank payloads to',model_path)

 # Keep the checked-in metadata in step with the active bank.  Only tank
 # entries are replaced here: the general converter owns jeep/boat and other
 # model metadata, so their existing provenance fields remain byte-for-byte
 # intact across a tank rebake.
 manifest_path=pathlib.Path(__file__).resolve().parent.parent/'dist/assets/models-manifest.json'
 manifest=json.loads(manifest_path.read_text()) if manifest_path.exists() else {'coordinateSystem':'+Z forward, +Y up, ground at y=0','models':{}}
 models=manifest.setdefault('models',{})
 provenance={
  'source':'assets/infantry-source/models/tank-animated-3.glb',
  'sourceTitle':'Quaternius Animated Tank 3',
  'author':'Quaternius',
  'sourcePage':'https://poly.pizza/m/FA5daiyZQq',
  'license':'CC0-1.0',
  'licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/',
  'bakeScale':scale,
  'axisTransform':'game=(source.y,source.z,-source.x)',
  'pose':'rest'
 }
 for name in names:
  src={k:v for k,v in infos[name].items() if k not in ('payload','bytes')}
  src['bytes']=src['vertices']*9*4
  src.update(provenance)
  src['pivot']=pivot
  src['muzzleLocal']=muzzle
  models[name]=src
 combined={k:v for k,v in infos['tank'].items() if k not in ('payload','bytes')}
 combined['bytes']=combined['vertices']*9*4
 combined.update(provenance)
 combined['parts']=names
 combined['pivot']=pivot
 combined['muzzleLocal']=muzzle
 models['tank']=combined
 manifest_path.parent.mkdir(parents=True,exist_ok=True)
 manifest_path.write_text(json.dumps(manifest,indent=2)+'\n')
 print('updated tank metadata in',manifest_path)
