/* First-person ground-combat viewmodel.  Loaded after battle-render.js so the
 * authored arms use the renderer's normal interleaved mesh path. */
'use strict';
(function(){
  const TAU=Math.PI*2;
  const V=(x,y,z)=>[x,y,z];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>{const n=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/n,a[1]/n,a[2]/n]};
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const q=(a,b,c,d)=>[a,b,c,d];
  function tri(out,a,b,c,col){const n=norm(cross(sub(b,a),sub(c,a)));out.push(...a,...n,...col,...b,...n,...col,...c,...n,...col)}
  function face(out,a,b,c,d,col){tri(out,a,b,c,col);tri(out,a,c,d,col)}
  function box(out,cx,cy,cz,sx,sy,sz,col){
    const x=sx*.5,y=sy*.5,z=sz*.5;
    const p=[V(cx-x,cy-y,cz-z),V(cx+x,cy-y,cz-z),V(cx+x,cy+y,cz-z),V(cx-x,cy+y,cz-z),
      V(cx-x,cy-y,cz+z),V(cx+x,cy-y,cz+z),V(cx+x,cy+y,cz+z),V(cx-x,cy+y,cz+z)];
    face(out,p[0],p[1],p[2],p[3],col);face(out,p[5],p[4],p[7],p[6],col);
    face(out,p[4],p[0],p[3],p[7],col);face(out,p[1],p[5],p[6],p[2],col);
    face(out,p[3],p[2],p[6],p[7],col);face(out,p[4],p[5],p[1],p[0],col);
  }
  function cylinder(out,a,b,r,col,segments=8,r2=r){
    const axis=norm(sub(b,a)), ref=Math.abs(axis[1])<.9?V(0,1,0):V(1,0,0), u=norm(cross(axis,ref)), v=cross(axis,u), lo=[],hi=[];
    for(let i=0;i<segments;i++){const t=i/segments*TAU, cs=Math.cos(t),sn=Math.sin(t);lo.push([a[0]+(u[0]*cs+v[0]*sn)*r,a[1]+(u[1]*cs+v[1]*sn)*r,a[2]+(u[2]*cs+v[2]*sn)*r]);hi.push([b[0]+(u[0]*cs+v[0]*sn)*r2,b[1]+(u[1]*cs+v[1]*sn)*r2,b[2]+(u[2]*cs+v[2]*sn)*r2])}
    for(let i=0;i<segments;i++){const j=(i+1)%segments;face(out,lo[i],lo[j],hi[j],hi[i],col)}
    face(out,a,lo[segments-1],lo[0],a,col);face(out,b,hi[0],hi[segments-1],b,col);
  }
  function sphere(out,c,r,col){
    const rings=6,segs=10;
    for(let j=0;j<rings;j++){const a0=-Math.PI/2+j/rings*Math.PI,a1=-Math.PI/2+(j+1)/rings*Math.PI,lo=[],hi=[];
      for(let i=0;i<segs;i++){const t=i/segs*TAU;lo.push(V(c[0]+Math.cos(a0)*Math.cos(t)*r[0],c[1]+Math.sin(a0)*r[1],c[2]+Math.cos(a0)*Math.sin(t)*r[2]));hi.push(V(c[0]+Math.cos(a1)*Math.cos(t)*r[0],c[1]+Math.sin(a1)*r[1],c[2]+Math.cos(a1)*Math.sin(t)*r[2]))}
      for(let i=0;i<segs;i++){const k=(i+1)%segs;face(out,lo[i],lo[k],hi[k],hi[i],col)}
    }
  }
  function mesh(a){return new Float32Array(a)}
  function shrinkHands(a){for(let i=0;i<a.length;i+=9){a[i]*=.62;a[i+1]*=.72;a[i+2]*=.82;}return a;}
  const glove=[.34,.38,.39],gloveHi=[.47,.51,.50],seam=[.30,.36,.34],sleeve=[.075,.105,.14],sleeveHi=[.12,.16,.19];
  function makeHand(side){
    const a=[],sg=side<0?-1:1;
    // Each hand is built independently so reload can pull the support hand
    // away from the fore-end and return it to the grip in one continuous arc.
    const palm=[sg*.13,-.115,side<0?.17:-.12];
    sphere(a,palm,[.105,.125,.14],glove);sphere(a,[palm[0],palm[1]+.005,palm[2]+(side<0?.012:-.012)],[.07,.085,.145],gloveHi);
    const wrist=[sg*.18,-.235,side<0?.34:-.24];
    cylinder(a,wrist,[sg*.14,-.145,side<0?.20:-.14],.082,sleeveHi,9,.075);
    box(a,sg*.16,-.205,side<0?.27:-.19,.19,.035,.18,seam);
    // Four articulated fingers are intentionally separate rounded pieces;
    // their stagger makes the grip read at the small first-person scale.
    for(let i=0;i<4;i++){
      const xx=sg*(.075+i*.035), yy=-.12+(i%2)*.012, zz=side<0?.085+i*.026:-.055-i*.018;
      if(side<0)cylinder(a,[xx,yy,zz],[xx,yy-.012,zz+.105],.018,gloveHi,7,.016);
      else cylinder(a,[xx,yy,zz],[xx,yy-.018,zz-.10],.018,gloveHi,7,.016);
      sphere(a,[xx,yy-.02,zz+(side<0?.105:-.10)],[.021,.018,.022],gloveHi);
    }
    // Thumb crosses the hand toward the weapon's centerline.
    const tx=sg*.045,tz=side<0?.105:-.015;
    cylinder(a,[sg*.12,-.08,tz],[tx,-.105,tz+(side<0?.055:-.05)],.026,gloveHi,8,.021);
    // Cuff stitching and a small wrist plate supply readable material edges.
    box(a,sg*.18,-.235,side<0?.34:-.24,.145,.012,.14,seam);
    return mesh(a);
  }
  function makeSleeve(side){
    const a=[],sg=side<0?-1:1,z=side<0?.17:-.12;
    cylinder(a,[sg*.35,-.68,-.65],[sg*.16,-.17,z-.04],.13,sleeve,10,.09);
    cylinder(a,[sg*.16,-.17,z-.04],[sg*.13,-.115,z],.09,sleeveHi,10,.075);
    return mesh(a);
  }
  const handL=shrinkHands(makeHand(-1)),handR=shrinkHands(makeHand(1)),sleeveL=shrinkHands(makeSleeve(-1)),sleeveR=shrinkHands(makeSleeve(1));
  // Original attachment geometry: hollow apertures, clamping feet, protective
  // hoods, adjustment turrets and recessed screw heads. Rifle/arms stay intact.
  function ring(out,y,z,r,wall,depth,color,segments=16){
    for(let i=0;i<segments;i++){const a=i/segments*TAU,b=(i+1)/segments*TAU;
      const p=(t,rr,zz)=>[Math.cos(t)*rr,y+Math.sin(t)*rr,zz];
      face(out,p(a,r,z),p(b,r,z),p(b,r,z+depth),p(a,r,z+depth),color);
      face(out,p(b,r-wall,z),p(a,r-wall,z),p(a,r-wall,z+depth),p(b,r-wall,z+depth),color.map(v=>v*.66));
      face(out,p(a,r-wall,z),p(b,r-wall,z),p(b,r,z),p(a,r,z),color.map(v=>v*1.3));
      face(out,p(a,r,z+depth),p(b,r,z+depth),p(b,r-wall,z+depth),p(a,r-wall,z+depth),color);
    }
  }
  const OPTIC_SIGHT_HEIGHT={red:.382,holo:.391,scope:.397};
  function makeOptic(kind){
    const a=[],dark=[.12,.15,.17],edge=[.26,.29,.28],metal=[.38,.40,.36],height=OPTIC_SIGHT_HEIGHT[kind];
    box(a,0,.326,-.035,.057,.018,.16,dark);box(a,0,.343,-.035,.038,.022,.11,edge);
    for(const x of [-.031,.031])for(const z of [-.085,.025])cylinder(a,[x,.331,z],[x*1.12,.331,z],.007,metal,8);
    if(kind==='red'){
      ring(a,height,-.095,.038,.006,.065,dark,14);ring(a,height,-.098,.040,.005,.008,edge,14);
      cylinder(a,[.035,height,-.055],[.054,height,-.055],.013,dark,12);box(a,0,.353,-.06,.043,.032,.05,dark);
      box(a,-.032,height+.01,-.05,.005,.009,.021,metal);
    }else if(kind==='holo'){
      box(a,0,.35,-.055,.084,.026,.11,dark);
      const outline=[[-.046,-.036],[.046,-.036],[.048,.023],[.034,.042],[-.034,.042],[-.048,.023]];
      for(let i=0;i<outline.length;i++){const j=(i+1)%outline.length,point=(k,inner,z)=>[outline[k][0]*(inner?.82:1),height+outline[k][1]*(inner?.80:1),z];
       face(a,point(i,false,-.076),point(j,false,-.076),point(j,false,-.034),point(i,false,-.034),dark);
       face(a,point(i,true,-.076),point(j,true,-.076),point(j,false,-.076),point(i,false,-.076),edge);
       face(a,point(j,true,-.076),point(i,true,-.076),point(i,true,-.034),point(j,true,-.034),dark);
      }
      box(a,0,height-.036,-.055,.091,.012,.042,dark);
      box(a,.036,.355,-.11,.027,.018,.015,metal);box(a,-.036,.355,-.11,.027,.018,.015,dark);
    }else{
      ring(a,height,-.15,.052,.008,.19,dark,20);ring(a,height,-.158,.057,.007,.015,edge,20);ring(a,height,.025,.054,.007,.025,edge,20);
      for(const z of [-.09,-.005]){ring(a,height,z,.056,.004,.014,metal,16);box(a,0,.35,z,.044,.035,.017,dark);}
      cylinder(a,[0,height+.043,-.045],[0,height+.071,-.045],.017,dark,14);cylinder(a,[.043,height,-.045],[.069,height,-.045],.017,dark,14);
      for(let j=0;j<5;j++)box(a,0,height+.072,-.057+j*.006,.022,.002,.002,metal);
    }
    return mesh(a);
  }
  const opticMeshes={red:makeOptic('red'),holo:makeOptic('holo'),scope:makeOptic('scope')};
  // The rifle and the procedural optics use the same game-local axes, but the
  // rail is not at the optic's old hard-coded y=.326 origin.  Measure the
  // authored receiver that is actually shipped, then mount every attachment
  // from the measured rail plane.  This keeps the correction tied to the
  // approved asset rather than hiding a mismatch with a universal camera
  // offset.
  function bounds(raw,filter){
    const b=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity];
    if(!raw)return b;
    for(let i=0;i<raw.length;i+=9){
      const p=[raw[i],raw[i+1],raw[i+2]];
      if(filter&&!filter(p))continue;
      b[0]=Math.min(b[0],p[0]);b[1]=Math.max(b[1],p[0]);b[2]=Math.min(b[2],p[1]);b[3]=Math.max(b[3],p[1]);b[4]=Math.min(b[4],p[2]);b[5]=Math.max(b[5],p[2]);
    }
    return b;
  }
  function rifleRail(){
    const raw=globalThis.AFViewAssets?.rifleBody;
    if(!raw)throw new Error('AFViewAssets.rifleBody is required for the rifle receiver socket');
    // The continuous receiver rail spans x=±.02 and z=-.10..+.025.  The
    // narrower rear sight at z<-.10 is deliberately excluded from the mount
    // plane, so the socket describes the actual flat attachment surface.
    const b=bounds(raw,p=>Math.abs(p[0])<=.0225&&p[2]>=-.102&&p[2]<=.026&&p[1]>.255);
    if(!Number.isFinite(b[3]))throw new Error('Rifle receiver rail footprint is missing from authored rifle body');
    return{top:b[3],center:[(b[0]+b[1])*.5,(b[4]+b[5])*.5],bounds:b};
  }
  function opticBase(raw){
    const b=bounds(raw,p=>p[1]<=.36);
    if(!Number.isFinite(b[2]))throw new Error('Optic attachment base is missing from authored optic mesh');
    return{bottom:b[2],center:[(b[0]+b[1])*.5,(b[4]+b[5])*.5],bounds:b};
  }
  const rail=rifleRail(),opticBases=Object.fromEntries(Object.entries(opticMeshes).map(([id,raw])=>[id,opticBase(raw)]));
  const attachmentSockets=Object.fromEntries(Object.entries(opticBases).map(([id,base])=>{
    const dx=rail.center[0]-base.center[0],dz=rail.center[1]-base.center[1];
    // z alignment is measured from the rail/optic footprints.  It is tiny for
    // the current authored assets but remains explicit for future attachments.
    const dy=rail.top-base.bottom;
    return[id,{id,position:[dx,dy,dz],orientation:[0,0,0],modelScale:[1,1,1],railTop:rail.top,baseBottom:base.bottom,railCenter:rail.center,baseCenter:base.center,sightHeight:OPTIC_SIGHT_HEIGHT[id]+dy,raw:{railTop:rail.top,baseBottom:base.bottom,position:[dx,dy,dz]}}];
  }));
  const reloadKeys=[[0,'hip',[0,0,0]],[.17,'reach',[0,0,0]],[.34,'extract',[0,-.22,0]],[.51,'low',[-.055,-.30,-.04]],[.65,'extract',[0,-.22,0]],[.80,'reach',[0,0,0]],[1,'hip',[0,0,0]]];
  function reloadPose(progress){
    for(let i=1;i<reloadKeys.length;i++){const a=reloadKeys[i-1],b=reloadKeys[i];if(progress<=b[0]){let t=clamp((progress-a[0])/(b[0]-a[0]));t=t*t*(3-2*t);return{a:a[1],b:b[1],t,mag:a[2].map((v,j)=>mix(v,b[2][j],t))};}}
    return{a:'hip',b:'hip',t:0,mag:[0,0,0]};
  }
  function morphArm(r,side,a,b,t){
    r._afDynamicArms??={};let c=r._afDynamicArms[side];
    if(!c){const data=new Float32Array(a),mesh=r.meshOf(data);r.gl.bindVertexArray(mesh.id);const buffer=r.gl.getVertexAttrib(0,r.gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);c=r._afDynamicArms[side]={data,mesh,buffer};}
    for(let i=0;i<a.length;i++)c.data[i]=mix(a[i],b[i],t);
    r.gl.bindBuffer(r.gl.ARRAY_BUFFER,c.buffer);r.gl.bufferSubData(r.gl.ARRAY_BUFFER,0,c.data);return c.mesh;
  }
  function cached(r,key,raw){r._afViewMeshes??={};return r._afViewMeshes[key]||(r._afViewMeshes[key]=r.meshOf(raw))}
  function drawVM(G,camera){
    if(!this.battleP||!G?.player)return;
    // This cache belongs to one life/seat, even when the weapon was not drawn
    // while dead or aboard. Exit transitions also cover skipped vehicle draws.
    const actor=G.player,old=this._afViewState;
    if(!old||old.player!==actor||old.spawnedAt!==actor.spawnedAt||old.vehicle!==G.vehicle||old.transitionAt!==actor.transitionAt)
      this._afViewState={player:actor,spawnedAt:actor.spawnedAt,vehicle:G.vehicle,transitionAt:actor.transitionAt,weapon:G.weapon?.model,changedAt:-100,sprint:0,lastTime:G.time};
    if(!actor.alive||G.vehicle||G.mode==='menu')return;
    const gl=this.gl,p=this.battleP;gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(p.id);
    gl.uniform3fv(p.eye,camera.o);gl.uniformMatrix3fv(p.view,false,camera.m.flat());gl.uniform2f(p.screen,gl.canvas.width,gl.canvas.height);gl.uniform1f(p.F,.77*gl.canvas.height);gl.uniform3fv(p.jet,[0,-10000,0]);
    const player=G.player,weapon=G.weapon||{},duration=Math.max(.001,Number(weapon.reloadTime)||1),rem=Math.max(0,Number(player.reload)||0),progress=rem>0?clamp(1-rem/duration):0,reload=rem>0?Math.sin(Math.PI*progress):0;
    const opticId=weapon.model==='rifle'?(G.optic||'iron'):'iron',optic=globalThis.AFEquipment?.optics[opticId],mounted=optic&&opticId!=='iron';
    const feel=G.afInfantry||{},sway=feel.sway||[0,0,0],ads=clamp(Number(G.ads)||0)*(1-reload),momentum=clamp(feel.momentum??Math.min(1,(Number(player.speed)||0)/6.4)),phase=Number(player.walk)||0;
    // At eye relief the scope's optical image fills its circular eyepiece;
    // do not render the physical tube a second time inside that image.
    if(opticId==='scope'&&ads>.94)return;
    const vs=this._afViewState??={weapon:weapon.model,changedAt:-100,sprint:0};if(vs.weapon!==weapon.model){vs.weapon=weapon.model;vs.changedAt=G.time;}
    const frameDt=Math.max(0,Math.min(.1,Number(G.time)-Number(vs.lastTime??G.time)));vs.lastTime=Number(G.time);
    vs.sprint=mix(vs.sprint,momentum>.78&&rem===0?1:0,1-Math.exp(-10*frameDt));
    const changing=Math.exp(-Math.max(0,G.time-vs.changedAt)*16),recoil=Number(G.recoil)||0,bobX=Math.sin(phase)*.008*momentum*(1-ads*.8),bobY=Math.abs(Math.cos(phase))*.008*momentum*(1-ads*.8);
    // The authored rear sight (~.297m) and front post (.319m) share the
    // camera sightline with a small fixed weapon pitch, without floating sights.
    const socket=mounted?attachmentSockets[opticId]:null;
    const sightHeight=socket?.sightHeight||optic?.height||.305;
    // Sidearm sightline measured from the shipped mesh's rear/front posts.
    const sights=weapon.sights,sightPitch=sights?-Math.atan2(sights.front[1]-sights.rear[1],sights.front[2]-sights.rear[2]):.0;
    const pistolEye=sights?-(sights.rear[1]*Math.cos(sightPitch)+sights.rear[2]*Math.sin(sightPitch)):-.19;
    const off=[mix(.18,0,ads)+bobX-reload*.03+sway[0],mix(-.41,weapon.model==='pistol'?pistolEye:weapon.model==='lmg'?-.325:mounted?-sightHeight:-.305,ads)+bobY-recoil*.055+reload*.24-vs.sprint*.10-changing*.22+sway[1]-Number(feel.recoilKick||0)*.025,mix(.50,opticId==='scope'?.29:.58,ads)+reload*.12-recoil*.075];
    const pitch=(Number(player.pitch)||0)-recoil*.10+reload*.18-vs.sprint*.19+ads*(sights?sightPitch:mounted?0:-.05)-Number(feel.recoilKick||0)*.045,roll=mix(-.085,0,ads)+reload*.52-vs.sprint*.12+sway[2]+Number(feel.recoilYaw||0),mat=axes((Number(player.heading)||0)-.10*(1-ads),pitch,roll),root=local(camera.o,camera.m,off);
    const muzzle=local(root,mat,[0,weapon.model==='pistol'?.15:.25,weapon.model==='pistol'?.14:.46]),md=add(muzzle,camera.o,-1),mz=dot(md,camera.m[2]);G.weaponMuzzleScreen=[glass.width/2+dot(md,camera.m[0])*.77*glass.height/mz,glass.height/2-dot(md,camera.m[1])*.77*glass.height/mz];
    const authored=globalThis.AFViewAssets,authoredRifle=authored?.rifle&&(!weapon.model||weapon.model==='rifle'),authoredPistol=authored?.pistolArms&&weapon.model==='pistol';
    const gun=authoredRifle?cached(this,'authoredRifleBody',authored.rifleBody||authored.rifle):(this.modelBank?.[weapon.model]||this.modelBank?.rifle);
    if(gun)this.object(gun,root,mat,[1.08,1.04,1.01]);
    if(authoredRifle&&mounted&&opticMeshes[opticId]){
      const mount=socket?.position||[0,0,0];
      this.object(cached(this,'optic-'+opticId,opticMeshes[opticId]),local(root,mat,mount),mat,[1,1,1]);
    }
    const authoredArms=authoredRifle?authored.arms:(authoredPistol?authored.pistolArms:null);
    if(authoredArms){
      const pistolPrefix=authoredPistol?'pistol-':'';
      const pose=rem>0?reloadPose(progress):{a:'hip',b:'ads',t:ads,mag:[0,0,0]};
      const poseA=authoredArms[pistolPrefix+pose.a]?pistolPrefix+pose.a:pose.a;
      const poseB=authoredArms[pistolPrefix+pose.b]?pistolPrefix+pose.b:pose.b;
      for(const side of ['left','right']){
        const arm=morphArm(this,side,authoredArms[poseA][side],authoredArms[poseB][side],pose.t);
        this.object(arm,root,mat,[1,1,1]);
      }
      const magVisible=authoredRifle&&(rem<=0||progress<.34||progress>.66);
      if(authored.rifleMagazine&&magVisible)this.object(cached(this,'authoredMagazine',authored.rifleMagazine),local(root,mat,pose.mag),mat,[1.08,1.04,1.01]);
    }else{
      const draw=(raw,key,d)=>{const o=local(root,mat,d);this.object(cached(this,key,raw),o,mat,[1,1,1])};
      draw(sleeveL,'sleeveL',[.025-reload*.045,.19-reload*.10,.12]);
      draw(sleeveR,'sleeveR',[-.025+reload*.035,.18-reload*.08,-.02]);
      draw(handL,'handL',[.025-reload*.07,.19-reload*.10,.12-reload*.015]);
      draw(handR,'handR',[-.025+reload*.06,.18-reload*.075,-.02+reload*.025]);
    }

  }
  if(typeof Renderer!=='undefined')Renderer.prototype.drawWeapon=drawVM;
  globalThis.AFViewmodel={drawWeapon:drawVM,reloadPose,opticMeshes,attachmentSockets,
    weaponAttachmentReport(){return{rail,opticBases,sockets:attachmentSockets,method:'Measured AFViewAssets.rifleBody receiver rail against each optic base; all values in rifle-local metres'}}};
  if(typeof module!=='undefined')module.exports=globalThis.AFViewmodel;
})();
