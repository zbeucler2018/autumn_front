/* Mint + UAL character runtime. Shared indexed LOD meshes, GPU skinning,
   in-place motion, quaternion crossfades and distance-throttled poses. */
const AFCharacters={
 async load(renderer){
  const req=async path=>{const r=await fetch('infantry/'+path);if(!r.ok)throw Error('Character asset '+path+': '+r.status);return r;};
  const m=this.manifest=await(await req('soldier.json')).json();this.count=m.bones.length;
  [this.frames,this.sockets]=await Promise.all([m.animations,m.sockets].map(async f=>new Float32Array(await(await req(f)).arrayBuffer())));
  this.inverse=m.bones.map((_,i)=>new Float32Array(m.inverseBind.slice(i*16,i*16+16)));
  const gl=renderer.gl;this.meshes=await Promise.all(m.lods.map(async lod=>{
   const [vertices,indices]=await Promise.all([lod.vertexFile,lod.indexFile].map(async f=>await(await req(f)).arrayBuffer()));
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
   const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
   let offset=0;[3,3,2,4,4].forEach((size,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,64,offset*4);offset+=size;});return{vao,count:indices.byteLength/4,triangles:lod.triangles};
  }));
  const img=new Image();img.src='infantry/'+m.texture;await img.decode();this.texture=gl.createTexture();gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
  renderer.characterP=renderer.makeProgram(`layout(location=0)in vec3 position;layout(location=1)in vec3 normal;layout(location=2)in vec2 uv;layout(location=3)in vec4 joints;layout(location=4)in vec4 weights;
  uniform mat4 bones[${this.count}];uniform vec3 origin;uniform float shadowPass;out vec3 pos,norm;out vec2 texcoord;
  void main(){mat4 skin=bones[int(joints.x)]*weights.x+bones[int(joints.y)]*weights.y+bones[int(joints.z)]*weights.z+bones[int(joints.w)]*weights.w;pos=origin+model*(skin*vec4(position,1.)).xyz;norm=normalize(model*mat3(skin)*normal);texcoord=uv;if(shadowPass>.5){for(int i=0;i<2;i++){float h=max(0.,pos.y-height(pos.xz));pos-=sun*h/sun.y;}pos.y=height(pos.xz)+.07;}gl_Position=project(pos);}`,frag+`in vec3 pos,norm;in vec2 texcoord;uniform sampler2D uniformTex;uniform float faction,shadowPass;
  void main(){if(shadowPass>.5){if(pos.y<.1)discard;outColor=vec4(rgb(58.,54.,91.),.28);return;}vec3 c=texture(uniformTex,texcoord).rgb;float cloth=step(c.r*1.04,c.g)*step(c.b*1.15,c.g);c=mix(c,c*vec3(1.12,.99,.85),cloth*faction);float a=floor(5.*sat(dot(normalize(norm),sun)*.64+.5+norm.y*.24))/5.;c=c*mix(vec3(.54,.58,.78),vec3(1.28,1.13,.99),a)+vec3(.04,.032,.065);outColor=vec4(stepColor(haze(c,pos)),1.);}`);
  gl.useProgram(renderer.characterP.id);gl.uniform1i(renderer.characterP.uniformTex,4);this.ready=true;this.stats={draws:0,triangles:0,poses:0,lods:[0,0,0]};
 },
 state(e,t){if(e.animationOverride)return[e.animationOverride,(e.animationTime??t)];if(e.alive===false)return['death',Math.max(0,t-(e.deadAt??e.time))];if((e.transition==='enter'||e.transition==='exit')&&t-e.transitionAt<this.manifest.clips[e.transition].duration)return[e.transition,t-e.transitionAt];if(e.vehicle)return['driving',t];if(e.reload>0)return['reload',(t-(e.reloadStarted??t))];if(e.hitAt!=null&&t-e.hitAt<.18)return['hit',t-e.hitAt];if(e.grounded===false){const air=t-(e.jumpedAt??t);return air<.14?['jumpStart',air]:['jump',air-.14];}if(e.landedAt&&t-e.landedAt<.20)return['land',t-e.landedAt];const speed=e.speed||0;if(e.crouch)return[speed>.15?'crouchWalk':'crouchIdle',speed>.15?(e.walk||0)/2.6/1.4:t];if(speed>5.2)return['sprint',(e.walk||0)/2.6/6.4];if(speed>2.8)return['jog',(e.walk||0)/2.6/3.4];if(speed>.15)return['walk',(e.walk||0)/2.6/1.5];if(t-(e.lastShot??-100)<.16)return['fire',t-e.lastShot];return[e.target?'aim':'idle',t];},
 sample(name,time,out){const clip=this.manifest.clips[name]||this.manifest.clips.idle;const t=clip.loop?((time%clip.duration)+clip.duration)%clip.duration:Math.max(0,Math.min(clip.duration,time)),f=t*this.manifest.fps,a=Math.floor(f),b=Math.min(clip.frames-1,a+1),u=f-a,stride=this.count*7,A=clip.offset+a*stride,B=clip.offset+b*stride;const q=glMatrix.quat;
  for(let j=0;j<this.count;j++){let k=j*7;for(let c=0;c<3;c++)out[k+c]=mix(this.frames[A+k+c],this.frames[B+k+c],u);q.slerp(out.subarray(k+3,k+7),this.frames.subarray(A+k+3,A+k+7),this.frames.subarray(B+k+3,B+k+7),u);}
  return{clip,a,b,u};
 },
  pose(e,t,distance){const {mat4,quat}=glMatrix;let cache=e._character;if(!cache)cache=e._character={next:-1,pose:new Float32Array(this.count*7),previous:new Float32Array(this.count*7),matrices:new Float32Array(this.count*16),socket:new Float32Array(16),world:mat4.create(),state:null};
  if(t<cache.next&&cache.state)return cache;cache.next=t+1/(distance<35?60:distance<110?20:8);this.stats.poses++;
  const [name,time]=this.state(e,t);if(name!==cache.state){cache.previous.set(cache.pose);cache.blendAt=t;cache.blend=cache.state!=null;cache.state=name;}
  const sampled=this.sample(name,time,cache.pose),alpha=Math.min(1,(t-cache.blendAt)/.16);
  if(cache.blend&&alpha<1)for(let j=0;j<this.count;j++){let k=j*7;for(let c=0;c<3;c++)cache.pose[k+c]=mix(cache.previous[k+c],cache.pose[k+c],alpha);quat.slerp(cache.pose.subarray(k+3,k+7),cache.previous.subarray(k+3,k+7),cache.pose.subarray(k+3,k+7),alpha);}
  if(name==='driving'&&e.seatWorld)this.seatIK(cache.pose);
  for(let j=0;j<this.count;j++){let k=j*7;mat4.fromRotationTranslation(cache.world,cache.pose.subarray(k+3,k+7),cache.pose.subarray(k,k+3));mat4.multiply(cache.matrices.subarray(j*16,j*16+16),cache.world,this.inverse[j]);}
  const start=sampled.clip.offset/(this.count*7)*16;for(let k=0;k<16;k++)cache.socket[k]=mix(this.sockets[start+sampled.a*16+k],this.sockets[start+sampled.b*16+k],sampled.u);
  return cache;
 },
 seatIK(pose){
  // The authored driving loop places the boots below the Jeep footwell. Solve
  // each thigh/calf chain in the animation's local Y/Z plane and lift the
  // ankle endpoint into the measured footwell while retaining bone lengths.
  const sides=[['thigh_l','calf_l','foot_l','ball_l'],['thigh_r','calf_r','foot_r','ball_r']];
  for(const [hipName,kneeName,ankleName,ballName] of sides){
   const h=this.manifest.bones.indexOf(hipName),k=this.manifest.bones.indexOf(kneeName),a=this.manifest.bones.indexOf(ankleName),b=this.manifest.bones.indexOf(ballName),hp=h*7,kp=k*7,ap=a*7,bp=b*7;
   const H=[pose[hp],pose[hp+1],pose[hp+2]],K=[pose[kp],pose[kp+1],pose[kp+2]],A=[pose[ap],pose[ap+1],pose[ap+2]],B=[pose[bp],pose[bp+1],pose[bp+2]],target=[A[0],A[1]+.27,A[2]];
   const l1=Math.hypot(K[1]-H[1],K[2]-H[2]),l2=Math.hypot(A[1]-K[1],A[2]-K[2]),dy=target[1]-H[1],dz=target[2]-H[2],d=Math.max(.001,Math.hypot(dy,dz)),q=Math.min(d,l1+l2-.001),alongY=dy/d,alongZ=dz/d,proj=(l1*l1-l2*l2+q*q)/(2*q),height=Math.sqrt(Math.max(0,l1*l1-proj*proj)),sign=((K[1]-H[1])*(-alongZ)+(K[2]-H[2])*alongY)>=0?1:-1;
   pose[kp+1]=H[1]+alongY*proj+(-alongZ)*height*sign;pose[kp+2]=H[2]+alongZ*proj+alongY*height*sign;pose[ap+1]=target[1];pose[ap+2]=target[2];pose[bp+1]+=target[1]-A[1];pose[bp+2]+=target[2]-A[2];
  }
  for(const [upper,lower,hand] of [['upperarm_l','lowerarm_l','hand_l'],['upperarm_r','lowerarm_r','hand_r']])for(const n of [upper,lower,hand]){const i=this.manifest.bones.indexOf(n)*7;pose[i+2]+=.11;}
 },
 draw(renderer,e,t,camera,use,shadow=false){if(!this.ready)return;const distance=Math.hypot(e.x-camera.o[0],e.y-camera.o[1],e.z-camera.o[2]);if(distance>420)return;if(dot([e.x-camera.o[0],e.y-camera.o[1],e.z-camera.o[2]],camera.m[2])<-2)return;
  const cache=this.pose(e,t,distance),lod=distance<32?0:distance<110?1:2,mesh=this.meshes[shadow?Math.max(1,lod):lod],gl=renderer.gl,p=renderer.characterP;
  use(p);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.activeTexture(gl.TEXTURE0);
  const feet=e.y-(e.crouch?.54:.9),defaultOrigin=[e.x,feet,e.z],defaultBasis=axes(e.heading||0,0,0),basis=e.characterBasis||defaultBasis;const pelvis=e.seatWorld&&cache.pose?[cache.pose[0],cache.pose[1],cache.pose[2]]:null;const origin=e.characterOrigin||(pelvis?(globalThis.AFSeats?.characterOrigin({position:e.seatWorld,basis},pelvis)||local(e.seatWorld,basis,pelvis.map(v=>-v))):defaultOrigin);gl.uniform3fv(p.origin,origin);gl.uniformMatrix3fv(p.model,false,basis.flat());gl.uniformMatrix4fv(p['bones[0]'],false,cache.matrices);gl.uniform1f(p.faction,e.team===1?1:0);gl.uniform1f(p.shadowPass,shadow?1:0);gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);renderer.renderStats.drawCalls++;renderer.renderStats.triangles+=mesh.triangles;if(!shadow){this.stats.draws++;this.stats.triangles+=mesh.triangles;this.stats.lods[lod]++;}
  if(!shadow&&distance<170&&e.alive!==false&&!['enter','exit','driving','death'].includes(cache.state)){use(renderer.battleP);const w=cache.socket,wm=[[w[0],w[1],w[2]],[w[4],w[5],w[6]],[w[8],w[9],w[10]]],worldBasis=wm.map(v=>local([0,0,0],basis,v)),position=local(origin,basis,[w[12],w[13],w[14]]);const mesh=e.weapon==='lmg'?renderer.modelBank.lmg:e.weapon==='pistol'?renderer.modelBank.pistol:(this.rifleMesh||(this.rifleMesh=renderer.meshOf(AFViewAssets.rifle))),offset=e.weapon==='pistol'?[0,-.04,.07]:e.weapon==='lmg'?[0,-.09,.14]:[0,-.12,.17];renderer.object(mesh,local(position,worldBasis,offset),worldBasis,[1,1,1]);}
 }
};
// The player-loop feel adapter publishes the same locomotion label used by
// first-person sway. Consume it only for locomotion states; hit, reload, jump,
// landing, transition and death clips keep their higher-priority reactions.
const afCharacterState = AFCharacters.state;
AFCharacters.state = function (e, t) {
  const base = afCharacterState.call(this, e, t), l = e?._afLocomotion;
  if (!l || e.alive === false || e.vehicle || e.reload > 0 || e.hitAt != null && t - e.hitAt < .18 || e.grounded === false || e.landedAt && t - e.landedAt < .20) return base;
  const locomotion = ['idle', 'walk', 'jog', 'sprint', 'crouchIdle', 'crouchWalk'].includes(l.name) && this.manifest?.clips?.[l.name] ? l.name : base[0];
  return [locomotion, locomotion === base[0] ? base[1] : l.phase];
};
