/* Desktop, controller and dual-stick touch share the same action state. */
const AFInput={keys:{},pressed:new Set(),mx:0,my:0,fire:false,aim:false,pad:{x:0,y:0,lookX:0,lookY:0},touch:{x:0,y:0},prior:[],touchLook:null,
 down(code){return !!this.keys[code]},take(code){let b=this.pressed.has(code);this.pressed.delete(code);return b},
 clear(){this.keys={};this.pressed.clear();this.fire=this.aim=false;this.mx=this.my=0;this.touch.x=this.touch.y=0},
 lock(){try{world.requestPointerLock?.()?.catch?.(()=>{})}catch{}},
 poll(dt){let p;try{p=[...navigator.getGamepads()].find(x=>x?.connected)}catch{}const a=this.pad;a.x=a.y=a.lookX=a.lookY=0;if(!p){this.padFire=this.padAim=false;for(let k of ['PadCrouch','PadSprint','PadBoost','PadBrake'])this.keys[k]=false;this.prior=[];return;}
 const ax=i=>Math.abs(p.axes[i]||0)>.16?(Math.abs(p.axes[i])-.16)/.84*Math.sign(p.axes[i]):0;
 a.x=ax(0);a.y=-ax(1);a.lookX=ax(2);a.lookY=-ax(3);const b=p.buttons.map(x=>x.pressed||x.value>.3),edge=i=>b[i]&&!this.prior[i];
 this.padFire=!!b[7];this.padAim=!!b[6];this.keys.PadCrouch=!!b[1];this.keys.PadSprint=!!b[10];this.keys.PadBoost=!!b[4];this.keys.PadBrake=!!b[5];
 for(let [i,key] of [[0,'Space'],[1,'ControlLeft'],[2,'KeyR'],[3,'KeyF'],[8,'KeyC'],[9,'Escape'],[12,'Digit1'],[13,'Digit2'],[14,'Digit3']])if(edge(i))this.pressed.add(key);
 this.prior=b;
 },
 init(){
 window.addEventListener('keydown',e=>{if(e.target.matches('input,select'))return;if(['Space','Tab','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(!e.repeat)this.pressed.add(e.code);this.keys[e.code]=true});
 window.addEventListener('keyup',e=>this.keys[e.code]=false);window.addEventListener('blur',()=>this.clear());
 document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===world;if(!locked){this.fire=false;this.aim=false;if(this.wasLocked&&globalThis.AFGame?.mode==='play'&&AFGame.player?.alive){this.pressed.delete('Escape');pause();}}this.wasLocked=locked;});
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===world){this.mx+=e.movementX;this.my+=e.movementY}else if(e.buttons===1&&e.target===world&&e.pointerType!=='touch'){this.mx+=e.movementX;this.my+=e.movementY}});
 world.addEventListener('mousedown',e=>{if(!globalThis.AFGame||AFGame.mode!=='play')return;this.lock();if(e.button===0)this.fire=true;if(e.button===2)this.aim=true});window.addEventListener('mouseup',e=>{if(e.button===0)this.fire=false;if(e.button===2)this.aim=false});window.addEventListener('contextmenu',e=>e.preventDefault());
 const stick=document.getElementById('moveStick');let id=null,origin;
 stick.onpointerdown=e=>{id=e.pointerId;origin=[e.clientX,e.clientY];stick.setPointerCapture(id)};
 stick.onpointermove=e=>{if(e.pointerId!==id)return;let x=e.clientX-origin[0],y=e.clientY-origin[1],l=Math.max(48,Math.hypot(x,y));this.touch.x=x/l;this.touch.y=-y/l;document.getElementById('moveNub').style.transform=`translate(${this.touch.x*38}px,${-this.touch.y*38}px)`};
 stick.onpointerup=stick.onpointercancel=()=>{id=null;this.touch.x=this.touch.y=0;document.getElementById('moveNub').style.transform=''};
 world.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){this.touchLook={id:e.pointerId,x:e.clientX,y:e.clientY};world.setPointerCapture(e.pointerId)}});
 world.addEventListener('pointermove',e=>{let t=this.touchLook;if(t&&t.id===e.pointerId){this.mx+=(e.clientX-t.x)*1.5;this.my+=(e.clientY-t.y)*1.5;t.x=e.clientX;t.y=e.clientY}});world.addEventListener('pointerup',()=>this.touchLook=null);
 for(let el of document.querySelectorAll('[data-action]')){let action=el.dataset.action;el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);if(action==='fire')this.fire=true;else if(action==='aim')this.aim=!this.aim;else{this.keys[action]=true;this.pressed.add(action)}};el.onpointerup=el.onpointercancel=()=>{if(action==='fire')this.fire=false;else this.keys[action]=false}}
 }
};
