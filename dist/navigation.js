/* Central battlefield navigation: Recast rasterization + Detour path queries. */
(function(root){
'use strict';
let query,mesh,navModule,navGround;const interiors=[];const stats={ready:false,buildMs:0,vertices:0,triangles:0,paths:0,failed:0,destructionRebuilds:0};
// Fixed grid broad phase: preserve the exact rotated footprint test while
// avoiding every terrain vertex testing every tree in the 16 km world.
function createObstacleIndex(obstacles,cellSize=32){
 const buckets=new Map();let checks=0;
 for(const o of obstacles){const c=Math.cos(o.heading||0),s=Math.sin(o.heading||0),w=o.w/2+1,d=o.d/2+1,ex=Math.abs(c)*w+Math.abs(s)*d,ez=Math.abs(s)*w+Math.abs(c)*d,entry={x:o.x,z:o.z,c,s,w,d};
  for(let x=Math.floor((o.x-ex)/cellSize);x<=Math.floor((o.x+ex)/cellSize);x++)for(let z=Math.floor((o.z-ez)/cellSize);z<=Math.floor((o.z+ez)/cellSize);z++){const key=x+','+z;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(entry);}
 }
 return {get checks(){return checks;},bucketCount:buckets.size,blockedAt(x,z,y){if(y<1.5)return true;const local=buckets.get(Math.floor(x/cellSize)+','+Math.floor(z/cellSize));if(!local)return false;for(const o of local){checks++;const dx=x-o.x,dz=z-o.z;if(Math.abs(o.c*dx-o.s*dz)<o.w&&Math.abs(o.s*dx+o.c*dz)<o.d)return true;}return false;}};
}
const nav={stats,createObstacleIndex,
 async init({ground,map=root.AFMap,bounds={minX:-850,maxX:850,minZ:-650,maxZ:650},spacing=4,moduleURL='/vendor/navigation.mjs',module}={}){
  const start=performance.now(),M=module||await import(moduleURL);navModule=M;navGround=ground;await M.init();
  const nx=Math.ceil((bounds.maxX-bounds.minX)/spacing),nz=Math.ceil((bounds.maxZ-bounds.minZ)/spacing),p=[],ix=[],blocked=[];
  const index=createObstacleIndex([...(map?.obstacles||[]).filter(o=>!o.navGeometry),...(root.AFBuildings?.buildings||[])]),blockedAt=index.blockedAt;
  for(let z=0;z<=nz;z++)for(let x=0;x<=nx;x++){const wx=bounds.minX+x*spacing,wz=bounds.minZ+z*spacing,y=ground(wx,wz);p.push(wx,y,wz);blocked.push(blockedAt(wx,wz,y));}
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){const a=z*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;if(!blocked[a]&&!blocked[b]&&!blocked[c]&&!blocked[d])ix.push(a,c,b,b,c,d);}

  // Vertex-only masking can miss a narrow trunk between the 4 m samples.
  // Rasterize the actual solid as well, so Recast sees its occupied spans and
  // applies normal agent-radius erosion without removing whole terrain cells.
  for(const o of map?.obstacles||[]){
   const radius=Math.hypot(o.w,o.d)/2;
   if(o.navGeometry||!o.h||o.x+radius<bounds.minX||o.x-radius>bounds.maxX||o.z+radius<bounds.minZ||o.z-radius>bounds.maxZ)continue;
   const base=o.y??ground(o.x,o.z),c=Math.cos(o.heading||0),s=Math.sin(o.heading||0),first=p.length/3;
   for(const y of [base-.1,base+o.h])for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const lx=x*o.w/2,lz=z*o.d/2;p.push(o.x+c*lx+s*lz,y,o.z-s*lx+c*lz);}
   for(const j of [0,1,2,0,2,3,4,7,6,4,6,5,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0])ix.push(first+j);
  }
  const result=M.generateSoloNavMesh(p,ix,{cs:1,ch:.2,walkableSlopeAngle:48,walkableHeight:9,walkableClimb:3,walkableRadius:1,maxEdgeLen:32,maxSimplificationError:1.3,minRegionArea:8,mergeRegionArea:20});
  if(!result.success)throw Error('Recast navmesh generation failed: '+result.error);
  query?.destroy();mesh?.destroy();mesh=result.navMesh;query=new M.NavMeshQuery(mesh);query.defaultQueryHalfExtents={x:8,y:12,z:8};
  for(const local of interiors){local.query.destroy();local.mesh.destroy();}interiors.length=0;
  for(const b of root.AFBuildings?.buildings||[]){
   const lp=[],li=[],extent=16,step=.5,n=extent*2/step;
   for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){const px=b.x-extent+x*step,pz=b.z-extent+z*step;lp.push(px,ground(px,pz),pz);}
   for(let z=0;z<n;z++)for(let x=0;x<n;x++){const a=z*(n+1)+x;li.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}
   for(const part of b.parts)if(!part.destroyed){const a=[];AFScene.helpers.box(a,part.x,part.y,part.z,part.w,part.h,part.d,part.color);for(let j=0;j<a.length;j+=9){li.push(lp.length/3);lp.push(...AFBuildings.point(b,[a[j],a[j+1],a[j+2]]));}}
   const built=M.generateSoloNavMesh(lp,li,{cs:.2,ch:.1,walkableSlopeAngle:48,walkableHeight:18,walkableClimb:4,walkableRadius:2,maxEdgeLen:12,maxSimplificationError:.8,minRegionArea:4,mergeRegionArea:8});
   if(!built.success)throw Error('Interior navigation failed: '+b.id);const lq=new M.NavMeshQuery(built.navMesh);lq.defaultQueryHalfExtents={x:2,y:2,z:2};const pp=AFBuildings.point(b,[0,0,-b.d/2-5]);interiors.push({b,query:lq,mesh:built.navMesh,portal:{x:pp[0],y:ground(pp[0],pp[2]),z:pp[2]}});
  }
  Object.assign(stats,{interiors:interiors.length,ready:true,buildMs:performance.now()-start,vertices:p.length/3,triangles:ix.length/3,obstacleChecks:index.checks,obstacleBuckets:index.bucketCount});return stats;
 },
 rebuildBuilding(b){
  if(!navModule||!navGround||!b)return Promise.resolve(null);
  const old=interiors.findIndex(x=>x.b===b);if(old<0)return Promise.resolve(null);
  const M=navModule,extent=16,step=.5,n=extent*2/step,lp=[],li=[];
  for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){const px=b.x-extent+x*step,pz=b.z-extent+z*step;lp.push(px,navGround(px,pz),pz);}
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){const a=z*(n+1)+x;li.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);}
  for(const part of b.parts)if(!part.destroyed){const a=[];AFScene.helpers.box(a,part.x,part.y,part.z,part.w,part.h,part.d,part.color);for(let j=0;j<a.length;j+=9){li.push(lp.length/3);lp.push(...AFBuildings.point(b,[a[j],a[j+1],a[j+2]]));}}
  const build=()=>M.generateSoloNavMesh(lp,li,{cs:.2,ch:.1,walkableSlopeAngle:48,walkableHeight:18,walkableClimb:4,walkableRadius:2,maxEdgeLen:12,maxSimplificationError:.8,minRegionArea:4,mergeRegionArea:8});
  return Promise.resolve().then(build).then(result=>{if(!result.success)throw Error('Interior navigation failed: '+b.id);const oldLocal=interiors[old];oldLocal.query.destroy();oldLocal.mesh.destroy();const q=new M.NavMeshQuery(result.navMesh);q.defaultQueryHalfExtents={x:2,y:2,z:2};const pp=AFBuildings.point(b,[0,0,-b.d/2-5]);interiors[old]={b,query:q,mesh:result.navMesh,portal:{x:pp[0],y:navGround(pp[0],pp[2]),z:pp[2]}};stats.destructionRebuilds++;return true;});
 },
 findPath(start,end){if(!query)return [];stats.paths++;const v=p=>Array.isArray(p)?{x:p[0],y:p[1],z:p[2]}:{x:p.x,y:p.y,z:p.z},a=v(start),b=v(end);const inside=p=>interiors.find(l=>AFBuildings.contains(l.b,p,1));const from=inside(a),to=inside(b);const path=(q,s,e,half)=>{const r=q.computePath(s,e,{halfExtents:half||{x:2,y:2,z:2}});return r.success?r.path||[]:[];};
  let points=[];if(from&&from===to)points=path(from.query,a,b);
  else{const s=from?from.portal:a,e=to?to.portal:b;if(from)points.push(...path(from.query,a,from.portal));points.push(...path(query,s,e,{x:12,y:15,z:12}));if(to)points.push(...path(to.query,to.portal,b));}
  if(!points.length)stats.failed++;return points;},
 nearest(position){if(!query)return null;const r=query.findClosestPoint(position);return r.success?r.point:null;},
 dispose(){query?.destroy();mesh?.destroy();query=null;mesh=null;stats.ready=false;}
};root.AFNavigation=nav;
})(globalThis);
