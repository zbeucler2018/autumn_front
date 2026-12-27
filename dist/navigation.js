/* Central battlefield navigation: Recast rasterization + Detour path queries. */
(function(root){
'use strict';
let query,mesh;const stats={ready:false,buildMs:0,vertices:0,triangles:0,paths:0,failed:0};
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
  const start=performance.now(),M=module||await import(moduleURL);await M.init();
  const nx=Math.ceil((bounds.maxX-bounds.minX)/spacing),nz=Math.ceil((bounds.maxZ-bounds.minZ)/spacing),p=[],ix=[],blocked=[];
  const index=createObstacleIndex(map?.obstacles||[]),blockedAt=index.blockedAt;
  for(let z=0;z<=nz;z++)for(let x=0;x<=nx;x++){const wx=bounds.minX+x*spacing,wz=bounds.minZ+z*spacing,y=ground(wx,wz);p.push(wx,y,wz);blocked.push(blockedAt(wx,wz,y));}
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){const a=z*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;if(!blocked[a]&&!blocked[b]&&!blocked[c]&&!blocked[d])ix.push(a,c,b,b,c,d);}
  const result=M.generateSoloNavMesh(p,ix,{cs:1,ch:.2,walkableSlopeAngle:48,walkableHeight:9,walkableClimb:3,walkableRadius:1,maxEdgeLen:32,maxSimplificationError:1.3,minRegionArea:8,mergeRegionArea:20});
  if(!result.success)throw Error('Recast navmesh generation failed: '+result.error);
  query?.destroy();mesh?.destroy();mesh=result.navMesh;query=new M.NavMeshQuery(mesh);query.defaultQueryHalfExtents={x:8,y:12,z:8};
  Object.assign(stats,{ready:true,buildMs:performance.now()-start,vertices:p.length/3,triangles:ix.length/3,obstacleChecks:index.checks,obstacleBuckets:index.bucketCount});return stats;
 },
 findPath(start,end){if(!query)return [];stats.paths++;const v=p=>Array.isArray(p)?{x:p[0],y:p[1],z:p[2]}:{x:p.x,y:p.y,z:p.z};const result=query.computePath(v(start),v(end),{halfExtents:{x:12,y:15,z:12}});if(!result.success){stats.failed++;return [];}return result.path||[];},
 nearest(position){if(!query)return null;const r=query.findClosestPoint(position);return r.success?r.point:null;},
 dispose(){query?.destroy();mesh?.destroy();query=null;mesh=null;stats.ready=false;}
};root.AFNavigation=nav;
})(globalThis);
