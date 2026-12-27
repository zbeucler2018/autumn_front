let H,renderer,aircraft=buildJet(),s={},world=document.querySelector('#world'),glass=document.querySelector('#glass'),ctx=glass.getContext('2d')
function ground(x,z){
 x=x/16+512;z=z/16+512
 let i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j
 let a=i&1023,b=(i+1)&1023,c=(j&1023)*1024,d=((j+1)&1023)*1024
 return mix(mix(H[a+c],H[b+c],u),mix(H[a+d],H[b+d],u),v)
}
function init(){
 s={x:-630,y:355,z:-1960,heading:0,pitch:0,roll:-.2,speed:154,g:1,agl:355,throttle:.72,burn:false,ammo:4,time:0,fuel:1,ground,warning:'',slots:[0,0,0,0]}
}
function matrices(){
 s.o=[s.x,s.y,s.z];s.m=axes(s.heading,s.pitch,s.roll)
}
let screenLeftOffset=0
function resize(h=340){
 let ratio=clamp(innerWidth/Math.max(1,innerHeight),.3,4)
 world.height=h;world.width=Math.round(h*ratio)
 glass.height=680;glass.width=Math.round(680*ratio)
 screenLeftOffset=(parseFloat(getComputedStyle(document.body).paddingLeft)||0)*glass.width/Math.max(innerWidth,1)
}
let worker=new Worker('world.js')
worker.onerror=()=>{$('log').textContent='Terrain loading failed. Reload to retry.'}
world.addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='flight')settings();$('error').hidden=false;$('error').textContent='Restoring graphics…'})
world.addEventListener('webglcontextrestored',()=>location.reload())
worker.onmessage=({data})=>{
 if(!data.H){document.querySelector('#progress').style.width=data.progress+'%';return}
 H=data.H;worker.terminate();renderer=new Renderer(world,H,data.tex,aircraft);init();resize();document.querySelector('#log').textContent='';start()
}
const sound=new JetSound(),$=id=>document.getElementById(id),keys={},touch={x:0,y:0},pad={x:0,y:0,yaw:0,power:0,boost:false,fire:false,active:false}
let mode='loading',fx,cam,opts={assist:true,sound:false,invert:false,touch:'Auto',quality:'Auto',sensitivity:1,practice:false,camera:0}
try{Object.assign(opts,JSON.parse(localStorage.getItem('amber-skies-opt')||'{}'),{sound:false})}catch{}
let clock=0,noticeText='',noticeEnd=0,trigger=false,autoH=0,autoP=0,crash=0,previous=0,scale=340,elapsed=0,frames=0,touchUsed=false
function notice(message,t=2){noticeText=message;noticeEnd=s.time+t}
function reset(){
 init()
 Object.assign(s,{x:-1640,z:-1040,y:272,heading:.036,pitch:0,roll:-.07,speed:146,camera:opts.camera,practice:opts.practice,score:0,auto:true,twist:0,twistDir:1,bank:0,turn:0,rate:0,paused:false})
 fx=new Effects();crash=0;noticeEnd=0
 autoH=s.heading;autoP=s.pitch
 if(s.practice){
 fx.target(-1450,370);fx.target(-670,1230);fx.target(172,976);fx.target(1270,1710);fx.target(2260,2000);fx.target(200,2810)
 }
 matrices();s.agl=s.y-Math.max(0,ground(s.x,s.z));cam=null
 clearInput()
}
function clearInput(){
 for(let k in keys)keys[k]=false
 touch.x=touch.y=0;trigger=false
 if($('nub'))$('nub').style.transform=''
}
function lockOn(){
 if(!s.practice)return null
 let best=null,score=.875
 for(let q of fx.targets)if(!q.dead){
 let diff=add(q.o,s.o,-1),range=Math.hypot(...diff)
 let rank=dot(s.m[2],diff)/range-range*.000009
 if(rank>score&&range<3850){score=rank;best=q}
 }
 return best
}
function roll(){
 if(!s.twist&&!crash&&mode==='flight'){s.twist=.0001;s.twistDir=s.bank<-.05?-1:1;s.auto=false}
}
function camera(id=(s.camera+1)%3){
 s.camera=opts.camera=id
 notice(['CHASE','COCKPIT','TACTICAL'][id],1.05)
}
function dtStep(dt){
 if(crash>0){
 crash-=dt
 if(crash<=0){reset();notice('AIRBORNE',1.6)}
 return
 }
 let key=(...codes)=>codes.some(k=>keys[k])?1:0
 let x=clamp(key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+touch.x+pad.x,-1,1)
 let y=clamp(key('KeyW','ArrowUp')-key('KeyS','ArrowDown')+touch.y+pad.y,-1,1)*(opts.invert?-1:1)
 let yaw=key('KeyE')-key('KeyQ')+pad.yaw,th=key('Equal','KeyT','PageUp')-key('Minus','KeyG','PageDown')+pad.power
 let boost=key('ShiftLeft','ShiftRight')||pad.boost
 if((x||y||yaw||th||boost||trigger||pad.fire||keys.Space)&&s.auto){s.auto=false;noticeEnd=0}
 s.time+=dt
 s.throttle=clamp(s.throttle+dt*th*.49);s.burn=!!boost
 let prevSpin=s.roll-s.bank,rate=1-Math.exp(-4.7*dt)
 s.bank=mix(s.bank,x*1.22,rate)
 let spin=0
 if(s.twist){
 s.twist+=dt*.86
 if(s.twist>=1)s.twist=0
 spin=s.twistDir*2*pi*(s.twist*s.twist*(3-2*s.twist))
 }
 s.roll=s.bank+spin
 s.turn=mix(s.turn,(sin(s.bank)*.71+yaw*.39)*opts.sensitivity,rate)
 s.heading+=s.turn*dt
 let speed=s.burn?345:77+150*s.throttle
 s.speed=mix(s.speed,speed,1-Math.exp(-(s.burn?.94:.63)*dt))
 s.fuel=Math.max(.01,s.fuel-dt*(s.burn?.00077:.00021))
 let target=y*.94*opts.sensitivity
 let safe=opts.assist||s.auto
 let hd=sin(s.heading),hz=cos(s.heading),rise=-1.55
 if(safe)for(let i=1;i<=16;i++){
 let l=i*s.speed*.123,level=ground(s.x+hd*l,s.z+hz*l)
 let a=Math.atan2(Math.max(0,level)-s.y+(level>1?36:5),l)
 rise=Math.max(rise,a)
 }
 let pitch=s.pitch,des=mix(s.rate,target,1-Math.exp(-6.3*dt))
 if(!y&&Math.abs(pitch)<.053)des-=pitch*.3*dt*6.3
 if(s.auto)des=clamp((Math.max(.005,rise+.04)-pitch)*1.6,-.35,.6)
 s.rate=des
 s.pitch=clamp(s.pitch+des*dt,-1.37,1.37)
 if(safe&&rise>s.pitch){
 s.pitch=Math.min(1.42,mix(s.pitch,rise,1-Math.exp(-6.8*dt)))
 if(s.rate<0)s.rate*=.87
 }
 s.g=mix(s.g,clamp(1+(s.pitch-pitch)/dt*s.speed/42+Math.abs(s.turn)*s.speed/61,-3,9),rate)
 matrices()
 s.x+=s.m[2][0]*s.speed*dt;s.z+=s.m[2][2]*s.speed*dt;s.y+=s.m[2][1]*s.speed*dt
 if(spin||prevSpin){
 let right=sin(spin)-sin(prevSpin),lift=cos(prevSpin)-cos(spin)
 s.x+=8*right*hz;s.z-=8*right*hd;s.y+=8*lift
 }
 let floor=ground(s.x,s.z),limit=Math.max(floor,0)
 if(safe)s.y=Math.max(s.y,limit+(floor>4?24:4))
 if(s.y>4350){s.y=4350;s.pitch=Math.min(s.pitch,0);s.rate=Math.min(0,s.rate);matrices()}
 s.agl=s.y-limit;s.o=[s.x,s.y,s.z]
 s.warning=s.agl<(floor>0?50:13)&&s.pitch<-.02?'PULL UP':s.y>4250?'CEILING':''
 if(!safe&&s.agl<2){
 fx.impact(s.x,s.z);crash=1.24;notice('FLIGHT RESET',2)
 }
 if(trigger||keys.Space||pad.fire)fx.fire()
 fx.update(dt)
}
function cameraStep(dt){
 let h=s.heading,p=s.pitch,r=s.roll,aspect=world.width/world.height
 let fp=s.camera===1,top=s.camera===2,title=mode==='title'||mode==='options'
 let focus=Math.min(1,aspect/1.29),distance=fp?0:top?166:39
 let a=1-Math.exp(-dt*6)
 autoH=mix(autoH,h,a);autoP=mix(autoP,p,a)
 let travel=top?-1.28:clamp(mix(autoP,p,.58)-.35,-1.51,1.49)
 let heading=mix(autoH,h,.41)
 let rel=axes(heading,travel,0)[2].map(x=>-distance*x)
 let pitch=top?-1.24:clamp(travel+.193,-1.48,1.48),bank=top?0:sin(s.bank)*.31,zoom=(top?1.25:.94)*focus
 if(fp){heading=h;pitch=p;bank=r;rel=local([0,0,0],s.m,[0,1.47,3.25]);zoom=.91*Math.min(1.08,Math.max(.64,aspect/1.2))}
 if(title){
 let portrait=aspect<1.07
 heading=-.04;pitch=-.147;bank=0;zoom=.94*Math.min(1,aspect/1.2)
 let m=axes(heading,pitch,0)
 rel=local([0,0,0],m,[portrait?0:-4.9*Math.min(aspect,2.35),portrait?2.74:1.08,-(portrait?24.5:21.3)])
 }
 let blend=cam&&cam.id!==s.camera&& !title
 if(blend)cam.ease=1
 if(!cam||title)cam={rel,heading,pitch,bank,zoom,ease:0}
 if(cam.ease>0){
 cam.ease=Math.max(0,cam.ease-dt*2.04)
 let f=clamp(dt*8+Math.pow(1-cam.ease,2))
 rel=vMix(cam.rel,rel,f);heading=mix(cam.heading,heading,f);pitch=mix(cam.pitch,pitch,f);bank=mix(cam.bank,bank,f);zoom=mix(cam.zoom,zoom,f)
 }
 let o=add(s.o,rel)
 if(!fp&&!title)o[1]=Math.max(3,o[1],ground(o[0],o[2])+5)
 cam={id:s.camera,rel,o,m:axes(heading,pitch,bank),heading,pitch,bank,f:zoom,zoom,ease:cam.ease,show:title||(!fp&&Math.hypot(...rel)>13)}
 s.focal=zoom*glass.height
}
function project(p){
 let d=add(p,cam.o,-1),z=dot(cam.m[2],d)
 if(z<.2)return null
 return [glass.width/2+dot(cam.m[0],d)*s.focal/z,glass.height/2-dot(cam.m[1],d)*s.focal/z]
}
function draw(){
 renderer.draw(s,cam,fx)
 let w=glass.width,h=glass.height
 ctx.clearRect(0,0,w,h)
 if(mode==='title'||mode==='options')return
 if(s.camera===1){ctx.save();ctx.globalAlpha=1-cam.ease;drawCockpit(ctx,w,h,s);ctx.restore()}
 else overlay(w,h)
 if(s.practice)markers(w,h)
 if(s.time<noticeEnd||crash)tag(noticeText,w/2,h*.125,16)
 if(crash){ctx.fillStyle='rgba(26,23,41,'+(1-crash/1.24)+')';ctx.fillRect(0,0,w,h)}
}
function tag(text,x,y,sz){
 ctx.save();ctx.font='bold '+sz+'px monospace';ctx.textAlign='center';let width=ctx.measureText(text).width
 ctx.fillStyle='#172035c4';ctx.fillRect(x-width/2-11,y-sz,22+width,sz*1.6)
 ctx.fillStyle='#fff6d1';ctx.fillText(text,x,y+sz*.07);ctx.restore()
}
function markers(w,h){
 let lock=lockOn()
 ctx.save()
 for(let q of fx.targets){
 if(q.dead)continue
 let d=Math.hypot(...add(q.o,s.o,-1)),p=project(q.o)
 if(!p||d>4400||s.camera===1&&p[1]>h*.57)continue
 let [x,y]=p,b=q===lock?13:8
 ctx.strokeStyle=q===lock?'#ffdf63':'#ff9065';ctx.shadowColor='#562437';ctx.shadowBlur=3;ctx.lineWidth=2.5
 ctx.beginPath();ctx.moveTo(x-b,y);ctx.lineTo(x,y-b);ctx.lineTo(x+b,y);ctx.lineTo(x,y+b);ctx.closePath();ctx.stroke()
 if(q===lock){ctx.font='bold 14px monospace';ctx.textAlign='center';ctx.fillStyle='#fff5b1';ctx.fillText('LOCK   '+Math.round(d)+' M',x,y-b-9)}
 }
 ctx.restore()
 tag(s.score+' PTS',w/2,39,17)
}
function overlay(w,h){
 ctx.save()
 let safeInset=screenLeftOffset
 let x=27+safeInset,y=43
 ctx.shadowColor='#191c33';ctx.shadowBlur=4;ctx.shadowOffsetY=2;ctx.fillStyle='#fff7dc'
 function text(t,x,y,sz,col='#fff8df'){ctx.fillStyle=col;ctx.font='bold '+sz+'px monospace';ctx.fillText(t,x,y)}
 function read(x,v,u){
 text(v,x,y,24);let p=x+ctx.measureText(v).width+6;text(u,p,y,14);return p+ctx.measureText(u).width+21
 }
 if(w<710){x=read(x,Math.round(s.speed*3.6),'KM/H');read(x,Math.round(s.agl),'M');text('MSL '+s.ammo,27,73,16)}
 else {
 x=read(x,Math.round(s.speed*3.6),'KM/H');x=read(x,Math.round(s.y),'M');text('MSL',x,y,15)
 for(let i=0;i<4;i++){
 ctx.fillStyle=s.slots[i]>0?'#312e4155':'#ffe797';ctx.fillRect(x+39+i*10,27,5,16);ctx.fillRect(x+37+i*10,39,9,4)
 }
 text((s.burn?'AB':'THR')+' '+Math.round(100*s.throttle)+'%',27+safeInset,69,15,s.burn?'#ffbb59':'#fff8df')
 text('RAD '+Math.round(s.agl)+' M',146+safeInset,69,15)
 }
 if(s.camera===2){
 for(let i=0;i<36;i++){let dx=((i*10-s.heading*180/pi+9000+180)%360-180)*5
 if(Math.abs(dx)<126)text(i===0?'N':String(i*10),w/2+dx-8,h-33,15)}
 }
 if(s.warning)tag(s.warning,w/2,146,18)
 ctx.restore()
}
function demo(dt){
 s.practice=false;clock+=dt;s.time+=dt
 Object.assign(s,{x:-1410,z:-540,y:305+sin(clock*.41)*7,heading:.99+.07*sin(clock*.24),roll:-.24+.07*cos(clock*.46),pitch:.026,burn:true})
 matrices()
}
function start(){
 reset();if(typeof uiReady==='function')uiReady()
 requestAnimationFrame(loop)
}
function loop(now){
 let delta=clamp((now-previous)*.001,.001,.1);previous=now
 if(typeof poll==='function')poll()
 if(mode==='title'||mode==='options')demo(delta)
 if(mode==='flight'){
 for(let left=delta;left>0;left-=1/75)dtStep(Math.min(left,1/75))
 }
 s.paused=mode!=='flight';sound.update(s)
 if(!s.paused||mode==='title'||mode==='options'||!cam){
 if(s.paused&&cam&&now-(loop.lastDraw||0)<(mode==='options'?130:32)){requestAnimationFrame(loop);return}
 loop.lastDraw=now
 cameraStep(delta);draw()
 if(mode==='flight'&&opts.quality==='Auto'){
 elapsed+=delta;frames++
 if(elapsed>2.75){
 let fps=frames/elapsed,adjust=fps<36?-34:fps>56?17:0
 let wanted=clamp(scale+adjust,222,340)
 if(scale!==wanted){scale=wanted;world.height=scale;world.width=Math.round(scale*glass.width/glass.height)}
 elapsed=frames=0
 }
 }
 }
 requestAnimationFrame(loop)
}
