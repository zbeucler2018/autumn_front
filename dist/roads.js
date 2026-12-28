/* Ordinary roads are material on the existing terrain, never raised ribbons.
 * X/Z metres; RGB mask = shoulder / asphalt / paint coverage. No dependencies. */
(function(root){
 'use strict';
 function segment(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(length*length))):0;return{distance:Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t),along:t*length,length};}
 function nearest(road,x,z){let best={distance:Infinity,along:0},length=0;for(let i=1;i<road.points.length;i++){const q=segment([x,z],road.points[i-1],road.points[i]);if(q.distance<best.distance)best={distance:q.distance,along:length+q.along};length+=q.length;}return best;}
 function build(map={roads:[]},{airstrip=true,maxSize=2048}={}){
  const roads=(map.roads||[]).map((r,i)=>{
   // A graded causeway remains terrain. A bridge/deck needs an independent
   // render/collider implementation; silently painting one would be dishonest.
   if(r.elevated||r.bridge||r.deck||r.deckHeight!=null||r.elevation!=null)throw Error('Unsupported elevated road: '+(r.name||i)+'; supply a physical deck implementation outside AFRoads');
   if(!Number.isFinite(r.width)||r.width<=0||r.points?.length<2||!r.points.every(p=>p.length===2&&p.every(Number.isFinite)))throw Error('Invalid terrain road: '+(r.name||i));
   return{name:r.name||'road '+i,width:r.width,asphaltWidth:r.width*.86,points:r.points.map(p=>p.slice()),paint:r.paint!==false};
  });
  if(airstrip){const x=-520,z=-275,h=.78,dx=Math.sin(h)*110,dz=Math.cos(h)*110;roads.push({name:'airstrip',width:26,asphaltWidth:26*.86,points:[[x-dx,z-dz],[x+dx,z+dz]],paint:true});}
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  for(const r of roads)for(const [x,z]of r.points){const pad=r.width/2+4;minX=Math.min(minX,x-pad);maxX=Math.max(maxX,x+pad);minZ=Math.min(minZ,z-pad);maxZ=Math.max(maxZ,z+pad);}
  if(!roads.length){minX=minZ=0;maxX=maxZ=1;}
  const spanX=maxX-minX,spanZ=maxZ-minZ,scale=Math.min(2,maxSize/Math.max(spanX,spanZ));
  return{roads,bounds:[minX,minZ,spanX,spanZ],width:Math.max(1,Math.ceil(spanX*scale)),height:Math.max(1,Math.ceil(spanZ*scale)),paintWidth:.5,dash:[4.8,6.2],junctionMargin:1};
 }
 // Analytic geometric reference (binary coverage, before canvas antialiasing).
 // Used by tests, tools and map inspection, not a second terrain-height model.
 function sample(plan,x,z){let shoulder=0,asphalt=0,paint=0;const near=plan.roads.map(r=>nearest(r,x,z));
  plan.roads.forEach((r,i)=>{const q=near[i];if(q.distance<=r.width/2)shoulder=1;if(q.distance<=r.asphaltWidth/2)asphalt=1;
   if(r.paint&&q.distance<=plan.paintWidth/2&&q.along%11<4.8&&!near.some((n,j)=>j!==i&&n.distance<=plan.roads[j].asphaltWidth/2+plan.junctionMargin))paint=1;
  });return[shoulder,asphalt,paint];
 }
 function rasterize(plan,makeCanvas=()=>document.createElement('canvas')){
  const canvas=makeCanvas();canvas.width=plan.width;canvas.height=plan.height;const ctx=canvas.getContext('2d');
  const [x,z,w,h]=plan.bounds,sx=plan.width/w,sy=plan.height/h;
  function setup(c){c.setTransform(sx,0,0,sy,-x*sx,-z*sy);c.lineJoin='round';c.lineCap='round';}
  function stroke(c,r,width,color){c.strokeStyle=color;c.lineWidth=width;c.beginPath();r.points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();}
  ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);setup(ctx);
  for(const r of plan.roads)stroke(ctx,r,r.width,'#f00');
  for(const r of plan.roads)stroke(ctx,r,r.asphaltWidth,'#ff0');
  // Build each road's paint separately, then erase every crossing road's
  // carriageway. This suppresses markings at T/X joins and merged approaches.
  const paint=makeCanvas();paint.width=canvas.width;paint.height=canvas.height;const pc=paint.getContext('2d');
  for(const r of plan.roads){if(!r.paint)continue;pc.setTransform(1,0,0,1,0,0);pc.clearRect(0,0,paint.width,paint.height);setup(pc);pc.globalCompositeOperation='source-over';pc.setLineDash(plan.dash);pc.lineCap='butt';stroke(pc,r,plan.paintWidth,'#00f');pc.setLineDash([]);pc.lineCap='round';pc.globalCompositeOperation='destination-out';for(const other of plan.roads)if(other!==r)stroke(pc,other,other.asphaltWidth+plan.junctionMargin*2,'#000');ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='lighter';ctx.drawImage(paint,0,0);}
  ctx.globalCompositeOperation='source-over';paint.width=paint.height=1;return canvas;
 }
 function install(gl,program,map){const plan=build(map),canvas=rasterize(plan),texture=gl.createTexture();gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,texture);
  // DOM canvas upload is explicitly unflipped; increasing texture V means +Z.
  const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.useProgram(program.id);gl.uniform1i(program.roadMask,5);gl.uniform4fv(program.roadBounds,plan.bounds);gl.activeTexture(gl.TEXTURE0);canvas.width=canvas.height=1;return{plan,texture};
 }
 root.AFRoads={build,sample,nearest,rasterize,install};
})(globalThis);
