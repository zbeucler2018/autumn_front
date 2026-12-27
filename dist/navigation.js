/* Central battlefield navigation: Recast rasterization + Detour path queries. */
(function(root){
'use strict';
let query,mesh;const stats={ready:false,buildMs:0,vertices:0,triangles:0,paths:0,failed:0};
const nav={stats,
 async init({ground,map=root.AFMap,bounds={minX:-850,maxX:850,minZ:-650,maxZ:650},spacing=4,moduleURL='/vendor/navigation.mjs',module}={}){
  const start=performance.now(),M=module||await import(moduleURL);await M.init();
  const nx=Math.ceil((bounds.maxX-bounds.minX)/spacing),nz=Math.ceil((bounds.maxZ-bounds.minZ)/spacing),p=[],ix=[],blocked=[];
  const obstacles=map?.obstacles||[];
  function blockedAt(x,z,y){if(y<1.5)return true;return obstacles.some(o=>{const c=Math.cos(o.heading||0),s=Math.sin(o.heading||0),dx=x-o.x,dz=z-o.z;return Math.abs(c*dx-s*dz)<o.w/2+1 && Math.abs(s*dx+c*dz)<o.d/2+1;});}
  for(let z=0;z<=nz;z++)for(let x=0;x<=nx;x++){const wx=bounds.minX+x*spacing,wz=bounds.minZ+z*spacing,y=ground(wx,wz);p.push(wx,y,wz);blocked.push(blockedAt(wx,wz,y));}
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){const a=z*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;if(!blocked[a]&&!blocked[b]&&!blocked[c]&&!blocked[d])ix.push(a,c,b,b,c,d);}
  const result=M.generateSoloNavMesh(p,ix,{cs:1,ch:.2,walkableSlopeAngle:48,walkableHeight:9,walkableClimb:3,walkableRadius:1,maxEdgeLen:32,maxSimplificationError:1.3,minRegionArea:8,mergeRegionArea:20});
  if(!result.success)throw Error('Recast navmesh generation failed: '+result.error);
  query?.destroy();mesh?.destroy();mesh=result.navMesh;query=new M.NavMeshQuery(mesh);query.defaultQueryHalfExtents={x:8,y:12,z:8};
  Object.assign(stats,{ready:true,buildMs:performance.now()-start,vertices:p.length/3,triangles:ix.length/3});return stats;
 },
 findPath(start,end){if(!query)return [];stats.paths++;const v=p=>Array.isArray(p)?{x:p[0],y:p[1],z:p[2]}:{x:p.x,y:p.y,z:p.z};const result=query.computePath(v(start),v(end),{halfExtents:{x:12,y:15,z:12}});if(!result.success){stats.failed++;return [];}return result.path||[];},
 nearest(position){if(!query)return null;const r=query.findClosestPoint(position);return r.success?r.point:null;},
 dispose(){query?.destroy();mesh?.destroy();query=null;mesh=null;stats.ready=false;}
};root.AFNavigation=nav;
})(globalThis);
