// Stream ribbons, rings, trails and soft-edged particle quads in one draw.
Renderer.prototype.setupFX=function(program,buffer){
 const gl=this.gl
 this.fxP=program(`layout(location=0)in vec3 point;layout(location=1)in vec2 tc;layout(location=2)in vec4 color;
 out vec2 uv;out vec4 col;
 void main(){gl_Position=project(point);uv=tc;col=color;}`,frag+`
 in vec2 uv;in vec4 col;
 void main(){
 float r=length(uv);if(r>1.)discard;
 vec3 c=col.rgb;
 if(r>.78)c*=.86;
 else if(r>.0&&uv.y>.34)c+=.069;
 outColor=vec4(stepColor(c),col.a);
 }`)
 this.pool=new Float32Array(9*6*5200)
 this.fxVA=buffer(this.pool,[3,2,4]);this.stream=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
}
globalThis.AFWeaponProjectiles={launchMissile(request){return globalThis.AFEffects?.launchMissile(request)??false}}
Renderer.prototype.renderFX=function(s,cam,fx,use){
 let gl=this.gl,V=this.pool,k=0
 gl.bindVertexArray(this.fxVA.id);gl.bindBuffer(gl.ARRAY_BUFFER,this.stream)
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
 use(this.fxP)
 function vert(p,x,y,c,a){
 V[k++]=p[0];V[k++]=p[1];V[k++]=p[2];V[k++]=x;V[k++]=y;V[k++]=(c>>16)/255;V[k++]=((c>>8)&255)/255;V[k++]=(c&255)/255;V[k++]=a
 }
 function quad(a,b,c,d,col,alpha,t=0){
 if(k+54>V.length)return
 vert(a,-t,-t,col,alpha);vert(b,t,-t,col,alpha);vert(c,t,t,col,alpha)
 vert(a,-t,-t,col,alpha);vert(c,t,t,col,alpha);vert(d,-t,t,col,alpha)
 }
 const corners=this.corners||(this.corners=Array.from({length:4},()=>[0,0,0]))
 function ball(p,r,c,a=1,h=r){
 if(a<.02||r<.001)return
 let R=cam.m[0],U=cam.m[1]
 for(let i=0;i<3;i++){
 let left=p[i]-R[i]*r,right=p[i]+R[i]*r,t=U[i]*h
 corners[0][i]=left-t;corners[1][i]=right-t;corners[2][i]=right+t;corners[3][i]=left+t
 }
 quad(corners[0],corners[1],corners[2],corners[3],c,a,1)
 }
 function streak(p,q,r,c,a=1,end=r){
 let R=cam.m[0],U=cam.m[1]
 let dx=dot(p,R)-dot(q,R),dy=dot(p,U)-dot(q,U),l=Math.hypot(dx,dy)||1
 for(let i=0;i<3;i++){
 let v=(U[i]*dx-R[i]*dy)/l
 corners[0][i]=p[i]-v*r;corners[1][i]=p[i]+v*r;corners[2][i]=q[i]+v*end;corners[3][i]=q[i]-v*end
 }
 quad(corners[0],corners[1],corners[2],corners[3],c,a)
 }
 function ring(p,r,w,c,alpha,land=false){
 let point=(a,r)=>{let x=p[0]+sin(a)*r,z=p[2]+cos(a)*r;return [x,land?Math.max(0,ground(x,z))+2:.85,z]}
 let a=point(0,r),b=point(0,r+w)
 for(let i=1;i<=44;i++){
 let t=i*pi/22,u=point(t,r),v=point(t,r+w)
 quad(a,b,v,u,c,alpha);a=u;b=v
 }}
 for(let e of fx.blast){
 let t=e.t,p=e.p,sc=e.scale||1
 if(e.water){
 if(t<4)for(let i=0;i<3;i++)ring(p,Math.max(1,(98*Math.sqrt(t)-i*14)*sc),(5-i)*sc,0xe3fffc,.87*(1-t/4))
 }else if(!e.airborne){
 if(t<1.4)ring(p,136*t*sc,4*sc,0xffdea8,.84-t*.58,true)
 if(t<14)for(let i=1;i<6;i++)ring(p,i*6*sc,7*sc,0x332335,.79-t*.054,true)
 }
 }
 for(let e of fx.dust){
 let a=1-e.t/e.life
 let r=e.r*(1+e.grow*(1-a))
 ball(e.p,r,e.c,a*e.alpha,e.stretch*r)
 }
 for(let e of fx.blast){
 let t=e.t,p=e.p,sc=e.scale||1
 if(t<.22)ball(add(p,[0,14*sc,0]),(1-t/.22)*75*sc,0xfff5c5,.94)
 if(!e.water&&t<1.45){
 for(let i=0;i<14;i++){
 let r=(.34+Math.min(t*3,1))*(1-t/1.45),a=i*5.7
 let o=add(p,[cos(a)*23*r,12+29*t+14*sin(i*8),sin(a)*25*r].map(n=>n*sc))
 ball(o,(14+i%5*3)*r*sc,i%2?0xe84c10:0xff8220,.95)
 ball(add(o,cam.m[2],-3*sc),13*r*sc,t<.54?0xfff699:0xffb928,.97)
 }}
 }
 if(s.practice)for(let p of fx.targets)if(!p.dead){
 let o=p.o
 ring(o,22,4,0xff6936,1,true);ring(o,15,4,0xfbf7cd,1,true)
 streak(o,add(o,[0,16,0]),4.5,0x323452)
 ball(add(o,[0,16,0]),7,0xff4723);ball(add(o,[0,16,0]),3,0xfff5b9)
 }
 for(let m of fx.shots){
 if(m.t<.1)continue
 let back=add(m.p,m.dir,-2.07)
 streak(back,add(back,m.dir,-9),.66,0xff6c26,1,.04)
 streak(back,add(back,m.dir,-6),.4,0xfff6be,1,.04);ball(back,.59,0xfffdc6)
 }
 if(s.isJet && s.camera!==1){
 for(let i=0;i<2;i++){
 let trail=fx.trails[i],p=local(s.o,s.m,aircraft.tips[i])
 for(let j=trail.length-1;j>=0;j--){
 let q=trail[j],a=1-(s.time-q.t)/.91
 if(a>0)streak(p,q.p,Math.max(.052,.0017*dot(add(p,cam.o,-1),cam.m[2])),0xf6f6fa,a*.64)
 p=q.p
 }
 let origin=local(s.o,s.m,aircraft.nozzles[i]),dir=s.m[2]
 let len=(s.burn?5.6:.75+s.throttle*.88)*(1+.11*sin(73*s.time+i))
 ball(origin,.98,s.burn?0xff9d69:0xff5b1c,.18)
 let tip=add(origin,dir,-len)
 streak(origin,tip,.69,0xff602a,.38,.04)
 streak(origin,tip,.46,0xffb636,.97,.019)
 streak(origin,add(origin,dir,-len*.8),.32,0xfff7a0,.94,.033)
 for(let j=0;j<24;j++){
 let f=j/24,r=(s.burn?.54:.34)*(1-f*.87)
 let o=add(origin,dir,-f*len)
 ball(o,r*1.21,s.burn?(j>6?0xbc7ad9:0xff6923):0xff5d1e,.24-f*.14)
 ball(o,r,s.burn?0xffbe47:0xff963c,1-f*.57)
 ball(o,r*.65,0xffffdc,s.burn?1:.62)
 }
 streak(origin,add(origin,dir,-len*.83),.27,0xfffacc,.9,.02)
 }}
 gl.bufferSubData(gl.ARRAY_BUFFER,0,V,0,k)
 gl.drawArrays(gl.TRIANGLES,0,k/9);gl.depthMask(true);gl.disable(gl.BLEND)
}
class Effects{
 constructor(){
 this.shots=[];this.dust=[];this.trails=[[],[]];this.blast=[];this.targets=[];this.last=-10
 globalThis.AFEffects=this
 }
 puff(p,vel,r,life,c,grow=1,alpha=1,gravity=0,stretch=1){
 if(this.dust.length<(c===0xffe8d1?620:1120))this.dust.push({p,vel,r,t:0,life,c,grow,alpha,gravity,stretch})
 }
 target(x,z){this.targets.push({o:[x,Math.max(0,ground(x,z))+3,z],dead:false})}
 impact(x,z,scale=1,height){
 const firstDust=this.dust.length;
 let y=ground(x,z),surface=Math.max(y,0),airborne=Number.isFinite(height)&&height>surface+3,water=y<0&&!airborne,p=[x,Math.max(surface+1,Number.isFinite(height)?height:surface+1),z],R=Math.random
 sound.effect(water?'water':'land',Math.hypot(x-s.x,z-s.z,s.y-p[1]))
 this.blast.push({p,t:0,water,scale,airborne})
 if(this.blast.length>9)this.blast.shift()
 if(water)for(let i=0;i<55;i++){
 let a=R()*6.28,v=R()*95+20
 this.puff(p.slice(),[cos(a)*v,30+R()*144,sin(a)*v],1+R()*1.5,2,0xe8fcff,.2,1,122,1.7)
 }
 if(!water)for(let i=0;i<16;i++){
 let a=R()*6.28,v=65+R()*62
 this.puff(p.slice(),[v*cos(a),R()*99+36,v*sin(a)],2+R()*2,1.8,0xffc151,-.45,1,96,1.82)
 }
 for(let i=0;i<95;i++){
 let a=i*2.4,r=R(),v=5+66*r
 if(water){
 this.puff(p.slice(),[v*cos(a),37+124*(1-r)+R()*44,v*sin(a)],3+R()*7,1.4+R()*1.6,i%3?0xe1fcff:0x87cce7,.61,.99,145,1+R()*1.6)
 }else{
 if(i<37)this.puff(p.slice(),[v*cos(a)*.86+8,26+R()*72,v*sin(a)*.86],8+R()*11,2+R()*3,i%2?0x484154:0x6a5360,1.68,1)
 else this.puff(p.slice(),[v*cos(a),R()*103,v*sin(a)],1.4+R()*2,1+R(),i%2?0xff6424:0xffdb61,-.23,1,85,1.56)
 }}
 for(let i=firstDust;i<this.dust.length;i++){let d=this.dust[i];d.r*=scale;d.vel=d.vel.map(v=>v*scale);d.gravity*=scale;}
 if(s.practice)for(let q of this.targets)if(!q.dead&&Math.hypot(q.o[0]-x,q.o[2]-z)<110){
 q.dead=true;s.score+=100;sound.effect('hit');notice(this.targets.every(t=>t.dead)?'RANGE CLEAR   /   '+s.score+' PTS':'DIRECT HIT   +100')
 }
 }
 fire(){
 let i=s.slots.findIndex(t=>t<=0)
 if(i<0||s.time-this.last<.31)return
 this.last=s.time;s.slots[i]=5.5;s.ammo--
 let p=local(s.o,s.m,aircraft.mounts[i]),d=s.m[2].slice(),target=lockOn()
 this.shots.push({p,dir:d,t:0,target,slot:i,bank:s.roll,initial:s.speed,source:globalThis.AFGame?combatSource(AFGame.vehicle||AFGame.player):null});sound.effect('launch')
 }
 launchMissile(request){
  if(!request?.target?.alive||!Array.isArray(request.origin)||!Array.isArray(request.direction))return false
  this.shots.push({p:request.origin.slice(),dir:unit(request.direction),t:0,target:request.target,slot:Number.isInteger(request.slot)&&request.slot>=0?request.slot:0,bank:0,initial:request.speed||520,source:request.source||null,damage:request.damage||0,blastRadius:request.blastRadius||0,ttl:request.ttl||14,team:request.team,aircraft:true})
  sound.effect('launch',0,request.origin);return true
 }
 update(dt){
 let t=s.time
 for(let i=0;i<4;i++)if(s.slots[i]>0&&(s.slots[i]-=dt)<=0){s.ammo++;sound.effect('reload')}
 for(let i=0;i<2;i++){
 let list=this.trails[i]
 if(!list.length||t-list.at(-1).t>.022)list.push({t,p:local(s.o,s.m,aircraft.tips[i])})
 if(list.length&&t-list[0].t>.92)list.shift()
 if(s.isJet&&s.speed>65&&s.y<19&&ground(s.x,s.z)<0&&Math.random()<dt*45){
 let p=add(local(s.o,s.m,aircraft.tips[i]),s.m[2],4);p[1]=.18
 this.puff(p,[s.m[0][0]*(i?19:-19),27-s.y*.8,s.m[0][2]*(i?19:-19)],.78,.86,0xd5fafa,2.5,.81,45,1.45)
 }}
 for(let i=this.dust.length-1;i>=0;i--){
 let e=this.dust[i]
 e.t+=dt;e.vel[1]-=dt*e.gravity
 for(let j=0;j<3;j++)e.p[j]+=e.vel[j]*dt
 if(e.t>=e.life||e.p[1]<-.4){this.dust[i]=this.dust.at(-1);this.dust.pop()}
 }
 for(let i=this.blast.length-1;i>=0;i--)if((this.blast[i].t+=dt)>14)this.blast.splice(i,1)
 for(let i=this.shots.length-1;i>=0;i--){
 let m=this.shots[i];m.t+=dt
 if(m.t<.14){m.dir[1]-=.4*dt;m.dir=unit(m.dir)}
 else if(m.target){let q=m.target.o||[m.target.x,m.target.y,m.target.z];m.dir=unit(vMix(m.dir,unit(add(q,m.p,-1)),1-Math.exp(-6*dt)))}
 else {m.dir[1]-=(.28+Math.max(0,m.dir[1]))*dt;m.dir=unit(m.dir)}
 let v=Math.min(590,m.initial+6+600*Math.max(0,m.t-.1)),old=m.p
 m.p=add(m.p,m.dir,v*dt)
 if(m.t>.12){
 let step=this.dust.length>390?11:6
 for(let j=0;j<Math.ceil(dt*v/step);j++)this.puff(add(old,m.dir,j*step-3),[2,2,0],.72+Math.random()*.45,1.02,0xffe8d1,2.95,.58)
 }
 let [x,y,z]=m.p
 let query=globalThis.AFGame&&AFPhysics.ready?AFPhysics.sweepSphere(old,add(m.p,old,-1),.22,[m.source?.id,m.source?.creditActor?.id]):null;
 if(query){x=query.point.x;y=query.point.y;z=query.point.z;m.p=[x,y,z];}
 let targetPoint=m.target?.o||[m.target?.x,m.target?.y,m.target?.z],targetHit=!!(m.damage&&m.target?.alive&&targetPoint&&Math.hypot(...add(m.p,targetPoint,-1))<12)
 // Practice rounds have a visual target point but no damage/alive contract.
 // Keep their established proximity impact while AI rounds use damageable targets.
 let practiceHit=!!(m.target&&!m.damage&&targetPoint&&Math.hypot(...add(m.p,targetPoint,-1))<12)
 if(query?.entity===m.target)targetHit=true
 if(query||y<=Math.max(0,ground(x,z))+1||targetHit||practiceHit){
 if(targetHit){
  if(m.aircraft&&globalThis.AFAircraftAI?.stats)globalThis.AFAircraftAI.stats.hits++;
  if(m.damage>0&&typeof damageEntity==='function')damageEntity(m.target,m.damage,m.source)
 }
 this.impact(x,z,m.source,y);this.shots.splice(i,1)
 }else if(m.t>(m.ttl||14))this.shots.splice(i,1)
 }
 }
}
