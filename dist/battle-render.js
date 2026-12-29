/* Multi-entity extension to the original Amber Skies renderer. */
Renderer.prototype.setupBattle=function(scene,models){
 const gl=this.gl;this.modelBank={};this.meshCache=new Map();
 this.meshOf=raw=>{if(!raw)return null;if(raw.id)return raw;let m=this.meshCache.get(raw);if(!m){m=this.makeBuffer(raw,[3,3,3]);this.meshCache.set(raw,m)}return m};
 for(const [k,v] of Object.entries(models))if(v?.length)this.modelBank[k]=this.meshOf(v);
 globalThis.AFVehicleView?.configureJeepGun?.(models.lmg);
 const box=(x,y,z,w,h,d,c)=>{const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2,n=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],q=[[[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]],[[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[x0,y0,z0]],[[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0]],[[x0,y0,z1],[x0,y0,z0],[x1,y0,z0],[x1,y0,z1]],[[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[x0,y0,z1]],[[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[x1,y0,z0]]],out=[];for(let f=0;f<6;f++){for(const tri of [[0,1,2],[0,2,3]])for(const i of tri)out.push(...q[f][i],...n[f],...c);}return out};
 this.jeepMountMesh=this.meshOf(box(0,1.32,-.58,.34,.92,.34,[.12,.13,.15]));
 this.battleP=this.makeProgram(`layout(location=0)in vec3 position;layout(location=1)in vec3 norm;layout(location=2)in vec3 color;
 uniform vec3 origin,colorMul;uniform float wind;out vec3 tint;out vec3 pos;out float masonry;
 void main(){vec3 vertex=position;if(wind>.5)vertex.z+=sin(T*3.+position.x*2.8)*position.x*.09;pos=origin+model*vertex;masonry=float(color.r>.44&&color.r<.70&&abs(color.g-color.b)<.065);vec3 normal=normalize(model*norm);float lit=dot(normal,sun);float a=floor(5.*sat(lit*.64+.5+normal.y*.24))/5.;vec3 c=color*colorMul*mix(vec3(.54,.58,.78),vec3(1.28,1.13,.99),a)+vec3(.04,.032,.065);tint=c;gl_Position=project(pos);}`,frag+`in vec3 tint,pos;in float masonry;void main(){vec3 c=tint;float grain=n(pos.xz*2.5+pos.y*.3);c*=.94+.12*grain;
 if(masonry>.5){float row=floor(pos.y/.26);vec2 uv=vec2((abs(pos.x)+abs(pos.z))/.58+mod(row,2.)*.5,pos.y/.26);vec2 f=fract(uv);float mortar=max(step(f.x,.035),step(f.y,.075));c=mix(c,c*.77+vec3(.03),mortar*.65);c*=.94+.12*n(floor(uv)*3.);}
 outColor=vec4(stepColor(haze(c,pos)),1.);}`);
 this.shadowP=this.makeProgram(`layout(location=0)in vec3 position;uniform vec3 origin;out vec3 pos;
 void main(){vec3 p=origin+model*position;for(int i=0;i<2;i++){float h=max(0.,p.y-height(p.xz));p-=sun*h/sun.y;}p.y=height(p.xz)+.10;pos=p;gl_Position=project(p);}`,frag+`in vec3 pos;void main(){if(pos.y<.1)discard;outColor=vec4(rgb(58.,54.,91.),.25);}`);
 const cells=new Map();
 for(let ob of scene.staticObjects){let mesh=ob.mesh;if(!mesh?.length)continue;let o=ob.o||[0,0,0],m=ob.m||axes(0,0,0),key=Math.floor(o[0]/80)+','+Math.floor(o[2]/80);let cell=cells.get(key);if(!cell){cell={data:[],x:Math.floor(o[0]/80)*80+40,z:Math.floor(o[2]/80)*80+40};cells.set(key,cell)}for(let i=0;i<mesh.length;i+=9){let p=local(o,m,mesh.slice(i,i+3)),n=local([0,0,0],m,mesh.slice(i+3,i+6));cell.data.push(...p,...n,...mesh.slice(i+6,i+9));}}
 this.cells=[...cells.values()].map(c=>({x:c.x,z:c.z,mesh:this.meshOf(c.data)}));
 this.renderStats={staticCells:this.cells.length,drawCalls:0,triangles:0};
};
Renderer.prototype.object=function(mesh,o,m,color=[1,1,1],shadow=false){
 if(!mesh)return;mesh=this.meshOf(mesh);const gl=this.gl,p=shadow?this.shadowP:this.battleP;
 if(p.wind)gl.uniform1f(p.wind,mesh.wind||0);gl.uniform3fv(p.origin,o);gl.uniformMatrix3fv(p.model,false,m.flat());if(p.colorMul)gl.uniform3fv(p.colorMul,color);gl.bindVertexArray(mesh.id);gl.drawArrays(gl.TRIANGLES,0,mesh.count);this.renderStats.drawCalls++;this.renderStats.triangles+=mesh.count/3;
};
Renderer.prototype.drawBattle=function(state,camera,use){
 if(!this.battleP||!globalThis.AFGame)return;const G=AFGame,gl=this.gl;this.renderStats.drawCalls=0;this.renderStats.triangles=0;AFCharacters.stats={draws:0,triangles:0,poses:0,lods:[0,0,0]};
 const visible=this.cells.filter(c=>Math.hypot(c.x-camera.o[0],c.z-camera.o[2])<1550);
 const ents=G.entities.filter(e=>e.alive&&Math.hypot(e.x-camera.o[0],e.z-camera.o[2])<1100&&(e!==G.player||G.vehicle)&&!e.vehicle&&!(G.characterTransitions||[]).some(t=>t.actor===e));
 const vehicles=G.vehicles.filter(e=>Math.hypot(e.x-camera.o[0],e.z-camera.o[2])<5000);
 use(this.shadowP);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LESS);
 for(const c of visible)if(Math.hypot(c.x-camera.o[0],c.z-camera.o[2])<450)this.object(c.mesh,[0,0,0],axes(0,0,0),undefined,true);
 for(const e of ents)if(Math.hypot(e.x-camera.o[0],e.z-camera.o[2])<85)AFCharacters.draw(this,e,state.time,camera,use,true);use(this.shadowP);
 for(const e of vehicles)if(Math.hypot(e.x-camera.o[0],e.z-camera.o[2])<400){let mesh=e.type==='soldier'?this.modelBank.soldierTorso:e.type==='jet'?this.meshes[0]:this.modelBank[e.type];this.object(mesh,[e.x,e.y,e.z],axes(e.heading||0,0,0),undefined,true)}
 gl.disable(gl.BLEND);gl.depthFunc(gl.LEQUAL);use(this.battleP);
 for(const c of visible)this.object(c.mesh,[0,0,0],axes(0,0,0));
 for(const e of vehicles){if(e===G.vehicle&&G.cameraMode===1)continue;const basis=axes(e.heading,e.pitch||0,e.roll||0),color=e.alive?[1,1,1]:[.28,.25,.34];if(e.type==='jet'){this.object(this.meshes[0],[e.x,e.y,e.z],basis,color);if(e.alive)for(let i=0;i<4;i++)if(e.slots[i]<=0)this.object(this.meshes[i+1],[e.x,e.y,e.z],basis,color)}else if(e.type==='tank'&&this.modelBank.tankHull){const aim=e===G.vehicle?playerVehicleAim(e).dir:null,t=globalThis.AFVehicleView?.transforms(e,aim);if(t){this.object(this.modelBank.tankHull,[e.x,e.y,e.z],t.basis,color);this.object(this.modelBank.tankTurret,t.turretOrigin,t.turretBasis,color);this.object(this.modelBank.tankBarrel,t.barrelOrigin,t.barrelBasis,color);}}else {this.object(this.modelBank[e.type],[e.x,e.y,e.z],basis,color);if(e.type==='jeep'&&e.alive){this.object(this.jeepMountMesh,[e.x,e.y,e.z],basis,[1,1,1]);const aim=e===G.vehicle?playerVehicleAim(e).dir:null,gun=globalThis.AFVehicleView?.jeepGun(e,aim);if(gun&&this.modelBank.lmg)this.object(this.modelBank.lmg,gun.origin,gun.gunBasis,[.82,.78,.70]);}}}
 for(const e of ents){AFCharacters.draw(this,e,state.time,camera,use)}
 for(const v of vehicles)if(v.alive&&v.occupant&&!(v===G.vehicle&&G.cameraMode===1)&&!(G.characterTransitions||[]).some(e=>e.actor===v.occupant)){
  const seated=AFSeats.renderEntity(v,v.occupant);if(seated){AFCharacters.draw(this,seated,state.time,camera,use);v.occupant._seatedCharacter=seated._character;}}
 for(const e of G.characterTransitions||[]){const moved=AFSeats.transitionEntity(e,G.time);if(moved){AFCharacters.draw(this,moved,state.time,camera,use);e._character=moved._character;}}
 for(const e of G.corpses)AFCharacters.draw(this,e,state.time,camera,use);use(this.battleP);
 // Objective masts are small authored geometry; flag state is drawn by UI markers.
};
Renderer.prototype.drawWeapon=function(G,camera){
 if(!this.battleP||!G.player?.alive||G.vehicle||G.mode==='menu')return;let gl=this.gl,p=this.battleP;gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(p.id);
 gl.uniform3fv(p.eye,camera.o);gl.uniformMatrix3fv(p.view,false,camera.m.flat());gl.uniform2f(p.screen,gl.canvas.width,gl.canvas.height);gl.uniform1f(p.F,.77*gl.canvas.height);gl.uniform3fv(p.jet,[0,-10000,0]);
 const ads=G.ads,walk=Math.min(1,G.player.speed/4),phase=G.player.walk||0,reload=G.player.reload>0?Math.sin(Math.PI*(1-G.player.reload/G.weapon.reloadTime)):0;
 const off=[mix(.27,0,ads)+Math.sin(phase)*.015*walk,mix(-.31,-.08,ads)+Math.abs(Math.cos(phase))*.018*walk-G.recoil*.06-reload*.23,.94-G.recoil*.06];
 const pos=local(camera.o,camera.m,off),mat=axes(G.player.heading,G.player.pitch-G.recoil*.10-reload*.6,0);
 this.object(this.modelBank[G.weapon.model],pos,mat);
};
