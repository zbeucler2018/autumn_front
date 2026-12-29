#!/usr/bin/env node
/*
 * Bake the authored battlefield meshes into the tiny format consumed by the
 * classic WebGL renderer.  The converter deliberately has no runtime loader
 * dependency: glTF and OBJ are decoded once during the build and emitted as
 * base64 Float32Array payloads.
 *
 * Usage: node tools/convert-models.mjs
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';

const ROOT = resolve(dirname(import.meta.url.replace(/^file:\/\//, '')),'..');
const OUT = resolve(ROOT, 'dist/models.js');

const rgb = {
  black:[.035,.045,.05], dark:[.09,.11,.12], green:[.20,.27,.18], olive:[.31,.35,.22],
  yellow:[.67,.50,.16], grey:[.38,.42,.42], white:[.82,.82,.74], red:[.68,.12,.07],
  blue:[.10,.22,.28], wood:[.30,.18,.10], skin:[.36,.16,.10], uniform:[.20,.25,.16],
  metal:[.38,.42,.44]
};

function clampColor(c) { return c.map(v => Math.max(0, Math.min(1, Number(v) || 0))); }
// Blender MTL/glTF base colors are linear factors.  The preserved WebGL
// renderer consumes the same display-space colors as the original aircraft
// payload, so bake the transfer curve once during conversion.
function toDisplayColor(c) { return clampColor(c).map(v => v <= .0031308 ? 12.92*v : 1.055*Math.pow(v,1/2.4)-.055); }
function normal(a,b,c) {
  const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2];
  const X=c[0]-a[0], Y=c[1]-a[1], Z=c[2]-a[2];
  const n=[y*Z-z*Y,z*X-x*Z,x*Y-y*X], l=Math.hypot(...n)||1;
  return n.map(v=>v/l);
}
function pushTri(out,a,b,c,n,col) { out.push(...a,...n,...col,...b,...n,...col,...c,...n,...col); }
function transformPoint(m,p) { return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]; }
function transformNormal(m,n) {
  const q=[m[0]*n[0]+m[4]*n[1]+m[8]*n[2],m[1]*n[0]+m[5]*n[1]+m[9]*n[2],m[2]*n[0]+m[6]*n[1]+m[10]*n[2]],l=Math.hypot(...q)||1;
  return q.map(v=>v/l);
}
function mul(a,b) {
  const o=new Array(16).fill(0);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[r+c*4]+=a[r+k*4]*b[k+c*4];
  return o;
}
function nodeMatrix(n) {
  if(n.matrix) return n.matrix.slice();
  const t=n.translation||[0,0,0], s=n.scale||[1,1,1], q=n.rotation||[0,0,0,1];
  const [x,y,z,w]=q, x2=x+x,y2=y+y,z2=z+z, xx=x*x2,xy=x*y2,xz=x*z2, yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
  return [
    (1-(yy+zz))*s[0],(xy+wz)*s[0],(xz-wy)*s[0],0,
    (xy-wz)*s[1],(1-(xx+zz))*s[1],(yz+wx)*s[1],0,
    (xz+wy)*s[2],(yz-wx)*s[2],(1-(xx+yy))*s[2],0,
    t[0],t[1],t[2],1
  ];
}

function glbParts(buf) {
  if(buf.readUInt32LE(0)!==0x46546c67) throw new Error('not a GLB');
  const jsonLength=buf.readUInt32LE(12); const json=JSON.parse(buf.subarray(20,20+jsonLength).toString('utf8').trim());
  let off=20+jsonLength; while(off%4) off++;
  const binLength=buf.readUInt32LE(off), bin=buf.subarray(off+8,off+8+binLength);
  const component={5126:{size:4,read:(b,o)=>b.readFloatLE(o)},5123:{size:2,read:(b,o)=>b.readUInt16LE(o)},5125:{size:4,read:(b,o)=>b.readUInt32LE(o)},5121:{size:1,read:(b,o)=>b[o]}};
  const comps={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  function accessor(index) {
    const a=json.accessors[index], v=json.bufferViews[a.bufferView], c=component[a.componentType], n=comps[a.type], start=(v.byteOffset||0)+(a.byteOffset||0), stride=v.byteStride||c.size*n, out=[];
    for(let i=0;i<a.count;i++){ const row=start+i*stride; const value=[]; for(let k=0;k<n;k++) value.push(c.read(bin,row+k*c.size)); out.push(value); }
    return out;
  }
  const mats=(json.materials||[]).map(m=>{
    const p=m.pbrMetallicRoughness?.baseColorFactor;
    if(p) return toDisplayColor(p.slice(0,3));
    // The infantry GLB stores its fabric colors in image textures.  The raw
    // renderer has no texture sampler, so retain the authored material intent
    // with stable palette colors when a factor is absent.
    const n=(m.name||'').toLowerCase();
    if(n.includes('uniform olive'))return rgb.uniform;
    if(n.includes('uniform shadow'))return [.08,.11,.08];
    if(n.includes('tactical armor'))return [.16,.19,.18];
    if(n.includes('helmet shell'))return [.12,.16,.12];
    if(n.includes('hardware'))return [.28,.31,.29];
    if(n.includes('combat boot'))return [.10,.07,.05];
    return [.52,.53,.50];
  });
  const parents=new Array((json.nodes||[]).length).fill(-1);
  for(const n of json.nodes||[]) for(const c of n.children||[]) parents[c]=json.nodes.indexOf(n);
  const world=new Array((json.nodes||[]).length);
  function getWorld(i) { if(world[i]) return world[i]; const p=parents[i]; return world[i]=p<0?nodeMatrix(json.nodes[i]):mul(getWorld(p),nodeMatrix(json.nodes[i])); }
  const parts=[];
  for(const [ni,n] of (json.nodes||[]).entries()) if(n.mesh!=null) {
    const matrix=getWorld(ni), mesh=json.meshes[n.mesh];
    for(const prim of mesh.primitives||[]) {
      const positions=accessor(prim.attributes.POSITION), normals=prim.attributes.NORMAL!=null?accessor(prim.attributes.NORMAL):null;
      const indices=prim.indices!=null?accessor(prim.indices).map(x=>x[0]):positions.map((_,i)=>i), col=mats[prim.material||0]||[.52,.53,.50], out=[];
      for(let i=0;i+2<indices.length;i+=3) {
        const ia=indices[i],ib=indices[i+1],ic=indices[i+2];
        const a=transformPoint(matrix,positions[ia]),b=transformPoint(matrix,positions[ib]),c=transformPoint(matrix,positions[ic]);
        const n=normals?transformNormal(matrix,normals[ia]):normal(a,b,c);
        pushTri(out,a,b,c,n,col);
      }
      parts.push({name:mesh.name||n.name||'', data:out});
    }
  }
  return parts;
}

function parseMtl(text) {
  const out={}, lines=text.split(/\r?\n/); let name='default';
  for(const line of lines){const s=line.trim().split(/\s+/); if(s[0]==='newmtl'){name=s[1]||name;out[name]=[.52,.53,.50]} else if(s[0]==='Kd'&&s.length>=4) out[name]=toDisplayColor(s.slice(1,4).map(Number));}
  return out;
}
function parseObj(text,mtlText,transform,scale=1) {
  const vs=[], ns=[], faces=[], mtls=parseMtl(mtlText||''); let mat='default';
  for(const line of text.split(/\r?\n/)){const s=line.trim().split(/\s+/); if(!s[0]||s[0]==='#')continue;
    if(s[0]==='v')vs.push(s.slice(1,4).map(Number)); else if(s[0]==='vn')ns.push(s.slice(1,4).map(Number));
    else if(s[0]==='usemtl')mat=s[1]||mat; else if(s[0]==='f') faces.push({v:s.slice(1),mat});
  }
  const out=[]; const get=(token,which)=>{const q=token.split('/')[which];if(!q)return null; const i=Number(q);return (i<0?vs.length+i:i-1)};
  for(const face of faces){for(let i=1;i+1<face.v.length;i++){const ids=[0,i,i+1].map(k=>get(face.v[k],0));const a=transform(vs[ids[0]]).map(x=>x*scale),b=transform(vs[ids[1]]).map(x=>x*scale),c=transform(vs[ids[2]]).map(x=>x*scale); const nids=[0,i,i+1].map(k=>get(face.v[k],2)); const n=nids.every(x=>x!=null)?transform(ns[nids[0]]).map(v=>v/Math.hypot(...transform(ns[nids[0]]))):normal(a,b,c); pushTri(out,a,b,c,n,mtls[face.mat]||[.52,.53,.50]);}}
  return out;
}
// Tank source is a single OBJ object, but its cannon and upper turret are
// separate connected geometry islands. Keep the complete mesh for the
// existing renderer and emit shared-origin subsets for turret articulation.
function parseTankParts(text,mtlText,transform) {
  const vs=[],ns=[],faces=[],mtls=parseMtl(mtlText||''); let mat='default';
  for(const line of text.split(/\r?\n/)){const s=line.trim().split(/\s+/);if(!s[0]||s[0]==='#')continue;
    if(s[0]==='v')vs.push(s.slice(1,4).map(Number));else if(s[0]==='vn')ns.push(s.slice(1,4).map(Number));
    else if(s[0]==='usemtl')mat=s[1]||mat;else if(s[0]==='f')faces.push({v:s.slice(1),mat});
  }
  const out={all:[],hull:[],turret:[],barrel:[]};
  const get=(token,which)=>{const q=token.split('/')[which];if(!q)return null;const i=Number(q);return i<0?vs.length+i:i-1};
  for(const face of faces)for(let i=1;i+1<face.v.length;i++){
    const ids=[0,i,i+1].map(k=>get(face.v[k],0)), raw=ids.map(k=>vs[k]), p=raw.map(transform).map(v=>v.slice()),
      nids=[0,i,i+1].map(k=>get(face.v[k],2)), n=nids.every(x=>x!=null)?transform(ns[nids[0]]):normal(p[0],p[1],p[2]), col=mtls[face.mat]||[.52,.53,.50];
    const cx=(p[0][0]+p[1][0]+p[2][0])/3,cy=(p[0][1]+p[1][1]+p[2][1])/3,cz=(p[0][2]+p[1][2]+p[2][2])/3;
    const sx=Math.max(...p.map(v=>v[0]))-Math.min(...p.map(v=>v[0])),sy=Math.max(...p.map(v=>v[1]))-Math.min(...p.map(v=>v[1])),sz=Math.max(...p.map(v=>v[2]))-Math.min(...p.map(v=>v[2]));
    const row=[];pushTri(row,p[0],p[1],p[2],n,col);out.all.push(...row);
    // Two concentric slender forward runs in the source are the cannon and
    // its muzzle sleeve. The criterion excludes tracks and side details.
    const isBarrel=Math.abs(cx)<.25&&sx<.25&&sy<.25&&sz>.30&&cy>.65;
    // The upper, central shell is the turret. Exclude the barrel itself and
    // side tracks; both subsets retain the full vehicle origin below.
    const vertexMaxX=Math.max(...p.map(v=>Math.abs(v[0]))),vertexMaxZ=Math.max(...p.map(v=>Math.abs(v[2])));
    const isTurret=!isBarrel&&cy>.43&&Math.abs(cx)<.78&&Math.abs(cz)<1.30&&vertexMaxX<.92&&vertexMaxZ<1.30;
    if(isBarrel)out.barrel.push(...row);else if(isTurret)out.turret.push(...row);else out.hull.push(...row);
  }
  return out;
}
// Preserve authored wheel islands, including their tires and hubs. The spare
// remains part of the body. No replacement or overlapping wheel geometry.
function jeepParts(text,mtl,offset){
 const vertices=[],parent=[],header=[],faces=[];let material='default';
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
 for(const line of text.split(/\r?\n/)){
  const a=line.trim().split(/\s+/);
  if(a[0]==='v'){vertices.push(a.slice(1,4).map(Number));parent.push(parent.length);header.push(line);}
  else if(a[0]==='vn'||a[0]==='vt')header.push(line);
  else if(a[0]==='usemtl')material=a[1];
  else if(a[0]==='f'){const ids=a.slice(1).map(x=>Number(x.split('/')[0])-1);for(const i of ids.slice(1))parent[find(i)]=find(ids[0]);faces.push({ids,line,material});}
 }
 const groups=new Map();for(const f of faces){const id=find(f.ids[0]);if(!groups.has(id))groups.set(id,{faces:[],ids:new Set()});const g=groups.get(id);g.faces.push(f);for(const i of f.ids)g.ids.add(i);}
 const parts={jeepBody:[]},centers={};
 for(const g of groups.values()){
  const lo=[0,1,2].map(a=>Math.min(...[...g.ids].map(i=>vertices[i][a]))),hi=[0,1,2].map(a=>Math.max(...[...g.ids].map(i=>vertices[i][a]))),size=hi.map((v,i)=>v-lo[i]),center=hi.map((v,i)=>(v+lo[i])/2);
  const rolling=size[0]<.4&&size[1]>.85&&size[1]<1.05&&size[2]>.85&&size[2]<1.05&&hi[1]<0&&Math.abs(center[0])>.5;
  const name=rolling?'jeepWheel'+(center[2]>0?'F':'R')+(center[0]<0?'L':'R'):'jeepBody';
  if(rolling){if(parts[name])throw Error('Ambiguous jeep wheel island '+name);parts[name]=[];centers[name]=center.map((v,i)=>v+offset[i]);}
  parts[name].push(...g.faces);
 }
 if(Object.keys(centers).length!==4)throw Error('Expected four authored rolling wheel islands');
 return Object.fromEntries(Object.entries(parts).map(([name,faces])=>{
  const source=header.join('\n')+'\n'+faces.map(f=>'usemtl '+f.material+'\n'+f.line).join('\n'),data=parseObj(source,mtl,p=>p);
  for(let i=0;i<data.length;i+=9)for(let a=0;a<3;a++)data[i+a]+=offset[a];
  return[name,{data,info:{...bounds(data),center:centers[name]||[0,0,0],source:'connected OBJ geometry',offset,scale:1}}];
 }));
}
function centerAndGround(data,scale=1) {
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<data.length;i+=9){minX=Math.min(minX,data[i]);maxX=Math.max(maxX,data[i]);minY=Math.min(minY,data[i+1]);maxY=Math.max(maxY,data[i+1]);minZ=Math.min(minZ,data[i+2]);maxZ=Math.max(maxZ,data[i+2]);}
  const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
  for(let i=0;i<data.length;i+=9){data[i]=(data[i]-cx)*scale;data[i+1]=(data[i+1]-minY)*scale;data[i+2]=(data[i+2]-cz)*scale;}
  return {scale,offset:[-cx,-minY,-cz],bounds:[(maxX-minX)*scale,(maxY-minY)*scale,(maxZ-minZ)*scale]};
}
function flipZ(data) { for(let i=0;i<data.length;i+=9){data[i+2]*=-1;data[i+5]*=-1;} }
function base64(data) { const b=Buffer.from(new Float32Array(data).buffer); return b.toString('base64'); }
function bounds(data){let n=data.length/9;return {triangles:n/3,vertices:n};}

async function objAsset(file,mtl,transform,scale) {
  const data=parseObj(await readFile(resolve(ROOT,file),'utf8'),await readFile(resolve(ROOT,mtl),'utf8'),transform,scale);
  const info=centerAndGround(data); return {data,info:{...info,...bounds(data)}};
}
function sharedGround(parts,scale=1){
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const data of Object.values(parts))for(let i=0;i<data.length;i+=9){minX=Math.min(minX,data[i]);maxX=Math.max(maxX,data[i]);minY=Math.min(minY,data[i+1]);maxY=Math.max(maxY,data[i+1]);minZ=Math.min(minZ,data[i+2]);maxZ=Math.max(maxZ,data[i+2]);}
  const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,offset=[-cx,-minY,-cz];
  for(const data of Object.values(parts))for(let i=0;i<data.length;i+=9){data[i]=(data[i]-cx)*scale;data[i+1]=(data[i+1]-minY)*scale;data[i+2]=(data[i+2]-cz)*scale;data[i+3]*=1;data[i+4]*=1;data[i+5]*=1;}
  const inf=data=>{let ax=Infinity,bx=-Infinity,ay=Infinity,by=-Infinity,az=Infinity,bz=-Infinity;for(let i=0;i<data.length;i+=9){ax=Math.min(ax,data[i]);bx=Math.max(bx,data[i]);ay=Math.min(ay,data[i+1]);by=Math.max(by,data[i+1]);az=Math.min(az,data[i+2]);bz=Math.max(bz,data[i+2]);}return {...bounds(data),scale,offset,bounds:[bx-ax,by-ay,bz-az]};};
  return {offset,info:{hull:inf(parts.hull),turret:inf(parts.turret),barrel:inf(parts.barrel)}};
}
async function glbAsset(file,filter,transform=(p)=>p,scale=1) {
  const parts=glbParts(await readFile(resolve(ROOT,file))), selected=parts.filter(p=>filter(p.name));
  let data=[];for(const p of selected) data.push(...p.data);
  for(let i=0;i<data.length;i+=9){const p=transform(data.slice(i,i+3)), n=transform(data.slice(i+3,i+6)); data.splice(i,6,...p,...n);}
  const info=centerAndGround(data,scale); return {data,info:{...info,...bounds(data)}};
}
function soldierTransform(p){return [p[0],p[1],-p[2]];}
function weaponTransform(p){return [p[2],p[1],p[0]];}

const spec={};
spec.jeep=await objAsset('assets/third_party/zsky/source/Military_Vehicles_LP/OBJ/Jeep.obj','assets/third_party/zsky/source/Military_Vehicles_LP/OBJ/Jeep.mtl',p=>p,1.0);
Object.assign(spec,jeepParts(await readFile(resolve(ROOT,'assets/third_party/zsky/source/Military_Vehicles_LP/OBJ/Jeep.obj'),'utf8'),await readFile(resolve(ROOT,'assets/third_party/zsky/source/Military_Vehicles_LP/OBJ/Jeep.mtl'),'utf8'),spec.jeep.info.offset));
const tankSource=await readFile(resolve(ROOT,'assets/third_party/zsky/source/Military_Vehicles_LP/OBJ/Light_Tank.obj'),'utf8');
const tankParts=parseTankParts(tankSource,await readFile(resolve(ROOT,'assets/third_party/zsky/source/Military_Vehicles_LP/OBJ/Light_Tank.mtl'),'utf8'),p=>p);
const tankShared=sharedGround({hull:tankParts.hull,turret:tankParts.turret,barrel:tankParts.barrel},1.35);
spec.tank={data:tankParts.all,info:{...centerAndGround(tankParts.all,1.35),...bounds(tankParts.all)}};
for(const [key,name,pivot] of [['hull','tankHull',[0,0,0]],['turret','tankTurret',[0,1.95,.48]],['barrel','tankBarrel',[0,1.95,.48]]]){
  const d=tankParts[key]; // already normalized with the complete tank origin
  spec[name]={data:d,info:{...tankShared.info[key],pivot}};
}
spec.boat=await objAsset('assets/third_party/zsky/source/Military_Vehicles_LP/OBJ/MilitaryBoat.obj','assets/third_party/zsky/source/Military_Vehicles_LP/OBJ/MilitaryBoat.mtl',p=>p,.48);
spec.rifle=await objAsset('assets/third_party/quaternius_ultimate_guns/source/AssaultRifle_1.obj','assets/third_party/quaternius_ultimate_guns/source/AssaultRifle_1.mtl',weaponTransform,.92/3.104802);
spec.pistol=await objAsset('assets/third_party/quaternius_ultimate_guns/source/Pistol_1.obj','assets/third_party/quaternius_ultimate_guns/source/Pistol_1.mtl',weaponTransform,.28/1.819401);
// The authored LMG has a +90 degree X root transform.  After that transform
// its barrel is on world Z; flip that axis so the muzzle is the contract's +Z.
spec.lmg=await glbAsset('assets/models/weapons/lmg.glb',()=>true,p=>[p[0],p[1],-p[2]],.95/1.915);

const soldier=glbParts(await readFile(resolve(ROOT,'assets/models/characters/infantry_soldier.glb')));
const groups={soldierTorso:n=>/Torso|Backpack|Belt|Chest|PlateCarrier|Radio|VestPouch/.test(n),soldierHead:n=>/Head|Ear|Face|Goggle|Helmet|Neck/.test(n),soldierArm:n=>/^Left(Arm|Elbow|Forearm|Glove|TeamBand|UpperArm)/.test(n),soldierLeg:n=>/^Left(Boot|Knee|Shin|Thigh)/.test(n)};
// Every part shares the same infantry root.  Normalizing each part separately
// would put the head and limbs on the ground independently and would make
// articulation impossible.  Derive one common root offset from the complete
// transformed soldier, then apply it to every part.
let soldierAll=[];for(const p of soldier)soldierAll.push(...p.data);
for(let i=0;i<soldierAll.length;i+=9){const p=soldierTransform(soldierAll.slice(i,i+3)),n=soldierTransform(soldierAll.slice(i+3,i+6));soldierAll.splice(i,6,...p,...n);}
let sx0=Infinity,sx1=-Infinity,sy0=Infinity,sz0=Infinity,sz1=-Infinity;
for(let i=0;i<soldierAll.length;i+=9){sx0=Math.min(sx0,soldierAll[i]);sx1=Math.max(sx1,soldierAll[i]);sy0=Math.min(sy0,soldierAll[i+1]);sz0=Math.min(sz0,soldierAll[i+2]);sz1=Math.max(sz1,soldierAll[i+2]);}
const soldierRoot=[(sx0+sx1)/2,sy0,(sz0+sz1)/2];
const soldierPivot={soldierTorso:[0,.95,0],soldierHead:[0,1.55,0],soldierArm:[.42,1.25,.08],soldierLeg:[.17,.78,0]};
for(const [key,pred] of Object.entries(groups)){let d=[];for(const p of soldier.filter(x=>pred(x.name)))d.push(...p.data);const pivot=soldierPivot[key];for(let i=0;i<d.length;i+=9){const p=soldierTransform(d.slice(i,i+3)),n=soldierTransform(d.slice(i+3,i+6));d.splice(i,6,p[0]-soldierRoot[0]-pivot[0],p[1]-soldierRoot[1]-pivot[1],p[2]-soldierRoot[2]-pivot[2],n[0],n[1],n[2]);}spec[key]={data:d,info:{scale:1,offset:[-soldierRoot[0]-pivot[0],-soldierRoot[1]-pivot[1],-soldierRoot[2]-pivot[2]],pivot,...bounds(d)}};}

let manifest={};for(const [key,v] of Object.entries(spec))manifest[key]={...v.info,bytes:v.data.length*4};
let distributionManifest;
let payloads=Object.fromEntries(Object.entries(spec).map(([k,v])=>[k,base64(v.data)]));
// A bounded articulation bake must not regenerate unrelated, approved models.
// Existing payloads remain the source of truth for their separate pipelines.
if(process.argv.includes('--jeep-only')){
 const c=vm.createContext({Buffer});vm.runInContext(await readFile(OUT,'utf8'),c);
 const oldPayloads=vm.runInContext('AF_MODEL_PAYLOADS',c),oldInfo=vm.runInContext('AF_MODEL_INFO',c);
 const names=['jeepBody','jeepWheelFL','jeepWheelFR','jeepWheelRL','jeepWheelRR'];
 payloads={...oldPayloads,...Object.fromEntries(names.map(n=>[n,payloads[n]]))};
 const existing=JSON.parse(await readFile(resolve(ROOT,'dist/assets/models-manifest.json'),'utf8'));
 distributionManifest={...existing,models:{...existing.models,...Object.fromEntries(names.map(n=>[n,manifest[n]]))}};
 manifest={...oldInfo,...Object.fromEntries(names.map(n=>[n,manifest[n]]))};
}
const lines=[`/* Generated by tools/convert-models.mjs. Raw interleaved pos3 normal3 rgb3, meters. */`,`'use strict';`,`const AF_MODEL_PAYLOADS = ${JSON.stringify(payloads)};`,`const AF_MODEL_INFO = ${JSON.stringify(manifest)};`,`function afDecodeModel(s){const raw=typeof atob==='function'?atob(s):Buffer.from(s,'base64').toString('binary');const b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);return new Float32Array(b.buffer);}`,`const AFModels={load:async()=>Object.fromEntries(Object.keys(AF_MODEL_PAYLOADS).map(k=>[k,afDecodeModel(AF_MODEL_PAYLOADS[k])])),info:AF_MODEL_INFO};`,`globalThis.AFModels=AFModels;`,`if(typeof module!=='undefined')module.exports=AFModels;`];
await mkdir(dirname(OUT),{recursive:true}); await writeFile(OUT,lines.join('\n')+'\n');
await mkdir(resolve(ROOT,'dist/assets'),{recursive:true}); await writeFile(resolve(ROOT,'dist/assets/models-manifest.json'),JSON.stringify(distributionManifest||{coordinateSystem:'+Z forward, +Y up, ground at y=0',models:manifest},null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));
