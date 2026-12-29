/* Continuous interiors. The same structural parts produce visible mesh, Rapier
   colliders and Recast input. Furniture: Kenney CC0, provenance retained. */
(function(root){
 const B=root.AFBuildings={buildings:[],doors:[],navPositions:[],navIndices:[]};
 const transform=(b,x,y,z)=>[b.x+Math.cos(b.heading)*x+Math.sin(b.heading)*z,b.baseY+y,b.z-Math.sin(b.heading)*x+Math.cos(b.heading)*z];
 B.point=(b,p)=>transform(b,...p);
 // A sloping rail uses one authored box transform for rendering, collision
 // and navigation. y remains the unrotated box base, as for all other parts.
 B.partMesh=function(p){const a=[];AFScene.helpers.box(a,p.x,p.y,p.z,p.w,p.h,p.d,p.color);if(p.pitch){const c=Math.cos(p.pitch),s=Math.sin(p.pitch),cy=p.y+p.h/2;for(let i=0;i<a.length;i+=9){const y=a[i+1]-cy,z=a[i+2]-p.z,ny=a[i+4],nz=a[i+5];a[i+1]=cy+c*y-s*z;a[i+2]=p.z+s*y+c*z;a[i+4]=c*ny-s*nz;a[i+5]=s*ny+c*nz;}}return a;};
 B.prepare=function(ground){
  if(B.buildings.length)return;
  for(const b of AFMap.buildings.filter(b=>['inn','farmhouse'].includes(b.id))){
   b.enterable=true;b.baseY=Math.max(...[-1,1].flatMap(x=>[-1,1].map(z=>{const p=transform({...b,baseY:0},x*b.w/2,0,z*b.d/2);return ground(p[0],p[2])})))+.12;b.parts=[];b.decor=[];b.destructibles=[];b._meshRevision=0;b._meshCacheKey=-1;b._meshCache=null;B.buildings.push(b);
   AFMap.obstacles=AFMap.obstacles.filter(o=>!(o.kind==='building'&&o.x===b.x&&o.z===b.z));
   const {box,C}=AFScene.helpers,w=b.w,d=b.d,h=6.6,level=3.2,doorW=3;
   const part=(x,y,z,ww,hh,dd,color=C.plaster,solid=true,meta={})=>{const p={x,y,z,w:ww,h:hh,d:dd,color,...meta};(solid?b.parts:b.decor).push(p);if(solid){const q=transform(b,x,y,z);p.obstacle={x:q[0],y:q[1],z:q[2],w:ww,h:hh,d:dd,heading:b.heading,kind:'interior',navGeometry:true,building:b.id,part:p};if(p.pitch){const sh=Math.sin(b.heading/2),ch=Math.cos(b.heading/2),sp=Math.sin(p.pitch/2),cp=Math.cos(p.pitch/2);p.obstacle.rotation={x:ch*sp,y:sh*cp,z:-sh*sp,w:ch*cp};}if(!meta.destructible)AFMap.obstacles.push(p.obstacle);}return p;};
   const breakable=(id,x,y,z,ww,hh,dd,color=C.plaster,kind='wall')=>{const p=part(x,y,z,ww,hh,dd,color,true,{destructible:true,destructionId:id,destructionKind:kind});b.destructibles.push(p);return p;};
   part(0,-.22,0,w,.22,d,C.stoneLight);
   // Upper floor leaves a real stairwell along the east wall.
   part(-1.5,level-.22,0,w-3,.22,d,C.woodLight);
   part(w/2-1.5,level-.22,-d/2+.8,3,.22,1.6,C.woodLight);
   part(w/2-1.5,level-.22,d/2-.8,3,.22,1.6,C.woodLight);
   // Front/back elevations: doors and window openings have no invisible fills.
   for(const z of [-d/2,d/2]){
    part(0,2.55,z,w,.65,.32);part(0,6,z,w,.6,.32);
    for(const side of [-1,1]){
     const x=side*(doorW/2+(w-doorW)/4),ww=(w-doorW)/2;
     part(x,0,z,ww,1,.32);part(x,2.3,z,ww,.25,.32);
     for(const xx of [side*(doorW/2+.3),side*(w/2-.3)])part(xx,1,z,.6,1.3,.32);
     part(x,level,z,ww,.85,.32);part(x,5.5,z,ww,.5,.32);
     for(const xx of [side*(doorW/2+.3),side*(w/2-.3)])part(xx,level+.85,z,.6,1.45,.32);
    }
    part(0,level,z,doorW,2.8,.32);
    const door={id:'door-'+b.id+'-'+z,b,x:-doorW/2,z,y:0,w:doorW,h:2.5,open:true,angle:Math.PI/2,goal:Math.PI/2,health:70};door.obstacle={kind:'wood-door',door};B.doors.push(door);
    // Entry landing and broad shallow steps meet varying terrain.
    const p=transform(b,0,0,z+Math.sign(z)*3.2),drop=Math.max(.2,b.baseY-ground(p[0],p[2]));
    for(let i=0;i<8;i++)part(0,-drop,z+Math.sign(z)*(3.2-i*.4),3.6,(i+1)*drop/8,.45,C.stoneLight);
   }
   for(const x of [-w/2,w/2]){part(x,0,0,.32,1,d);part(x,2.3,0,.32,.9,d);part(x,level,0,.32,.85,d);part(x,5.5,0,.32,1.1,d);for(const z of [-d/2,-d/4,0,d/4,d/2]){part(x,1,z,.32,1.3,.65);part(x,4.05,z,.32,1.45,.65);}}
   // A dividing wall with wide interior doorway, on both floors.
   for(const y of [0,level]){breakable('wall-'+(y?'upper':'lower')+'-a',-w/2+1.25,y,0,2.5,2.6,.22,C.plaster,'wall');breakable('wall-'+(y?'upper':'lower')+'-b',-w/2+3.75,y,0,2.5,2.6,.22,C.plaster,'wall');part(0,y+2.6,0,w-5,.35,.22);}
   // Window panes and a waist-high cover are authored as small stateful pieces.
   // They remain ordinary Rapier boxes until a destruction event removes them.
   for(const side of [-1,1])for(const floor of [0,level])for(const z of [-2,2])breakable(`glazing-${side<0?'west':'east'}-${floor?'upper':'lower'}-${z<0?'south':'north'}`,side*(w/2+.01),floor+1.32,z,.16,1.45,1.05,C.window,'glazing');
   breakable('cover-crate',2.15,0,1.55,1.8,.9,1.1,C.woodLight,'cover');
   // Sixteen 20 cm risers, aligned visible contact geometry.
   for(let i=0;i<16;i++)part(w/2-1.45,0,-3.5+i*.5,2.25,(i+1)*.2,.5,C.woodLight);
   const railX=w/2-2.65,startZ=-3.5,endZ=4,railStart=1.05,railEnd=4.05;
   for(let i=0;i<10;i++){
    const t=i/9,z=startZ+(endZ-startZ)*t,tread=Math.min(level,(Math.floor((z+3.75)/.5)+1)*.2),top=railStart+(railEnd-railStart)*t;
    part(railX,tread,z,.09,top-tread,.09,C.wood,true,{railing:true});
   }
   const rise=railEnd-railStart,run=endZ-startZ;
   part(railX,(railStart+railEnd)/2-.06,(startZ+endZ)/2,.13,.12,Math.hypot(rise,run)+.12,C.wood,true,{railing:true,pitch:-Math.atan2(rise,run)});
   // Wainscot, exposed ceiling joists, lintels and sill boards.
   for(const y of [.78,level+.7])for(const x of [-w/2+.2,w/2-.2])part(x,y,0,.08,.08,d-.4,C.wood,false);
   for(const z of [-4,-2,2,4])part(0,6.25,z,w,.20,.22,C.wood,false);
   for(const z of [-d/2,d/2])for(const x of [-w*.3,w*.3])for(const y of [.97,level+.82])part(x,y,z,w*.27,.09,.6,C.trim,false);
   b.furniture=[['table',-3.5,0,-2.6,0,2.3],['chair',-3.5,0,-1.5,0,2.2],['chair',-3.5,0,-3.8,Math.PI,2.2],['radio',-3.8,.76,-2.6,.2,1.6],['books',-3,.76,-2.6,0,2],['bookcaseOpen',-w/2+.65,0,2.5,Math.PI/2,2.4],['lampRoundTable',-4.1,.76,-2.7,0,1.4],['bedSingle',-w/2+1.6,level,2.5,0,2],['table',-3.5,level,-2.7,0,2.3],['chair',-3.5,level,-1.6,0,2.2],['books',-3.5,level+.76,-2.7,0,2]];
   for(const [kind,x,y,z,heading,scale] of b.furniture)if(['table','bookcaseOpen','bedSingle'].includes(kind)){const sizes={table:[1.9,.74,1],bookcaseOpen:[.6,2.1,1],bedSingle:[1.14,.75,2.25]}[kind];const p=transform(b,x,y,z);AFMap.obstacles.push({x:p[0],y:p[1],z:p[2],w:sizes[0],h:sizes[1],d:sizes[2],heading:b.heading+heading,kind:'furniture',navGeometry:true});}
   // Structures feed Recast as complete box triangle soup, including ceilings.
   for(const p of b.parts){B.appendNav(b,B.partMesh(p));}
  }
 };
 B.contains=function(b,p,pad=0){const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.heading),s=Math.sin(b.heading);return Math.abs(c*dx-s*dz)<b.w/2+pad&&Math.abs(s*dx+c*dz)<b.d/2+pad;};
 B.appendNav=function(b,a){for(let i=0;i<a.length;i+=9){const p=transform(b,a[i],a[i+1],a[i+2]);B.navIndices.push(B.navPositions.length/3);B.navPositions.push(...p);}};
 B.mesh=function(b){const key=b._meshRevision||0;if(b._meshCache&&b._meshCacheKey===key)return b._meshCache;const {box,roof,C}=AFScene.helpers,a=[];for(const p of [...b.parts,...b.decor])if(!p.destroyed)a.push(...B.partMesh(p));roof(a,b.w+.7,b.d+.7,6.6,3,C.roof,C.roofLit);
  for(const [name,x,y,z,h,scale] of b.furniture){const m=AFFurniture[name],c=Math.cos(h),s=Math.sin(h);for(let i=0;i<m.length;i+=9)a.push(x+(m[i]*c+m[i+2]*s)*scale,y+m[i+1]*scale,z+(-m[i]*s+m[i+2]*c)*scale,m[i+3]*c+m[i+5]*s,m[i+4],-m[i+3]*s+m[i+5]*c,...m.slice(i+6,i+9));}return b._meshCache=new Float32Array(a),b._meshCacheKey=key,b._meshCache;};
 B.doorPose=function(d){const h=d.b.heading+d.angle,p=transform(d.b,d.x,d.y,d.z);return {p:[p[0]+Math.cos(h)*d.w/2,p[1]+d.h/2,p[2]-Math.sin(h)*d.w/2],h};};
  B.init=function(){const {box,C}=AFScene.helpers;for(const d of B.doors){let a=[];box(a,d.w/2,0,0,d.w,d.h,.14,C.wood);box(a,d.w*.85,1.2,-.11,.11,.1,.18,C.trim);for(const x of [.3,1.65])box(a,x,.3,-.08,1,.85,.025,C.woodLight);d.mesh=new Float32Array(a);const q=B.doorPose(d);AFPhysics.createStaticBox(d.id,q.p,[d.w/2,d.h/2,.07],q.h,d.obstacle);}AFPhysics.step();};
 B.nearest=function(e,max=3){return B.doors.filter(d=>!d.destroyed&&(()=>{const q=B.doorPose(d);return Math.hypot(e.x-q.p[0],e.y-q.p[1],e.z-q.p[2])<max})()).sort((a,b)=>{const p=B.doorPose(a).p,q=B.doorPose(b).p;return Math.hypot(e.x-p[0],e.z-p[2])-Math.hypot(e.x-q[0],e.z-q[2])})[0];};
 B.interact=function(e){const d=B.nearest(e);if(!d)return false;d.open=!d.open;d.goal=d.open?Math.PI/2:0;notice((d.open?'OPENING':'CLOSING')+' DOOR',1);return true;};
 B.update=function(dt,G){for(const d of B.doors){if(d.destroyed)continue;if(!d.open&&G.entities.some(e=>!e.player&&e.alive&&!e.vehicle&&Math.hypot(e.x-d.b.x,e.z-d.b.z)<14&&Math.hypot(e.x-B.doorPose(d).p[0],e.z-B.doorPose(d).p[2])<3)){d.open=true;d.goal=Math.PI/2;}
   if(Math.abs(d.angle-d.goal)<.001)continue;const old=d.angle;d.angle+=Math.sign(d.goal-d.angle)*Math.min(dt*2.5,Math.abs(d.goal-d.angle));const q=B.doorPose(d);const occupied=G.entities.some(e=>e.alive&&!e.vehicle&&Math.hypot(e.x-q.p[0],e.z-q.p[2])<.6);if(occupied){d.angle=old;continue;}AFPhysics.setPosition(d.id,q.p,{x:0,y:Math.sin(q.h/2),z:0,w:Math.cos(q.h/2)});
 }};
 B.draw=function(r,camera){for(const d of B.doors){if(d.destroyed||Math.hypot(d.b.x-camera.o[0],d.b.z-camera.o[2])>500)continue;const p=transform(d.b,d.x,d.y,d.z);r.object(d.mesh,p,axes(d.b.heading+d.angle,0,0));}};
 if(typeof Renderer!=='undefined'){const draw=Renderer.prototype.drawBattle;Renderer.prototype.drawBattle=function(state,camera,use){draw.call(this,state,camera,use);if(this.battleP){use(this.battleP);B.draw(this,camera);}};}
})(globalThis);
