/* Desktop, controller and dual-stick touch share the same action state. */
const AFInput={keys:{},pressed:new Set(),mx:0,my:0,fire:false,aim:false,pad:{x:0,y:0,lookX:0,lookY:0},touch:{x:0,y:0},prior:[],touchLook:null,controller:false,padId:'',menuMode:null,menuFocus:null,navHeld:0,navTimer:0,crouchToggle:false,
 down(code){return !!this.keys[code]},take(code){let b=this.pressed.has(code);this.pressed.delete(code);return b},
 clear(){this.crouchToggle=false;if(globalThis.AFGame?.mode==='play')document.activeElement?.blur();this.keys={};this.pressed.clear();this.fire=this.aim=false;this.mx=this.my=0;this.touch.x=this.touch.y=0},
 lock(){if(this.controller)return;try{world.requestPointerLock?.()?.catch?.(()=>{})}catch{}},
 poll(dt){let p;try{p=[...navigator.getGamepads()].find(x=>x?.connected)}catch{}const a=this.pad;a.x=a.y=a.lookX=a.lookY=0;if(!p){this.padFire=this.padAim=false;for(let k of ['PadCrouch','PadSprint','PadBoost','PadBrake'])this.keys[k]=false;this.prior=[];if(this.connected&&globalThis.AFGame?.mode==='play'){pause();notice('CONTROLLER DISCONNECTED • RECONNECT TO RESUME',4)}this.connected=false;return;}
 this.connected=true;this.padId=p.id;
 const ax=i=>Math.abs(p.axes[i]||0)>.16?(Math.abs(p.axes[i])-.16)/.84*Math.sign(p.axes[i]):0;
 a.x=ax(0);a.y=-ax(1);a.lookX=ax(2);a.lookY=-ax(3);const b=p.buttons.map(x=>x.pressed||x.value>.3),edge=i=>b[i]&&!this.prior[i];
 if(b.some(Boolean)||p.axes.some(x=>Math.abs(x)>.25)){this.controller=true;document.body.dataset.input='controller';}
 if(this.controller&&globalThis.AFGame?.mode!=='play'){this.padFire=this.padAim=false;this.keys.PadCrouch=this.keys.PadSprint=this.keys.PadBoost=this.keys.PadBrake=false;this.menuPoll(dt,b,edge,p.axes);a.x=a.y=a.lookX=a.lookY=0;this.prior=b;return;}
 this.menuMode=null;document.querySelectorAll('.pad-focus').forEach(e=>e.classList.remove('pad-focus'));
 if(edge(1))this.crouchToggle=!this.crouchToggle;
 this.padFire=!!b[7];this.padAim=!!b[6];this.keys.PadCrouch=this.crouchToggle;this.keys.PadSprint=!!b[10];this.keys.PadBoost=!!b[4];this.keys.PadBrake=!!b[5];
 for(let [i,key] of [[0,'Space'],[2,'KeyR'],[3,'KeyF'],[8,'KeyC'],[9,'Escape'],[12,'Digit1'],[13,'Digit2'],[14,'Digit3'],[15,'KeyN']])if(edge(i))this.pressed.add(key);
 this.prior=b;
 },
 label(button){const ps=/dualsense|dualshock|playstation|054c/i.test(this.padId);return (ps?{a:'✕',b:'○',x:'□',y:'△',lt:'L2',rt:'R2',lb:'L1',rb:'R1',view:'Create',menu:'Options'}:{a:'A',b:'B',x:'X',y:'Y',lt:'LT',rt:'RT',lb:'LB',rb:'RB',view:'View',menu:'Menu'})[button]||button;},
 menuPoll(dt,b,edge,axes){
 const G=globalThis.AFGame;if(!G||!['menu','paused','ended'].includes(G.mode))return;
 const panel=document.getElementById(G.mode==='menu'?'deploy':G.mode==='paused'?'pausePanel':'result');
 const controls=[...panel.querySelectorAll('button,select,input')].filter(e=>!e.disabled&&e.getClientRects().length);
 if(!controls.length)return;
 if(this.menuMode!==G.mode||!controls.includes(this.menuFocus)){this.menuMode=G.mode;this.menuFocus=document.getElementById(G.mode==='menu'?'gameMode':G.mode==='paused'?'resume':'playAgain');if(!controls.includes(this.menuFocus))this.menuFocus=controls[0];this.navHeld=0;this.navTimer=0;}
 const vertical=b[12]||axes[1]<-.55?-1:b[13]||axes[1]>.55?1:0,horizontal=b[14]||axes[0]<-.55?-1:b[15]||axes[0]>.55?1:0,dir=vertical||horizontal*2;
 this.navTimer-=dt;const move=dir&&(dir!==this.navHeld||this.navTimer<=0);if(move){this.navTimer=dir!==this.navHeld?.35:.16;const el=this.menuFocus;if(!vertical&&(el.tagName==='SELECT'||el.type==='range')){if(el.tagName==='SELECT'){el.selectedIndex=(el.selectedIndex+horizontal+el.options.length)%el.options.length;el.dispatchEvent(new Event('change',{bubbles:true}));}else{el.value=Math.max(+el.min,Math.min(+el.max,+el.value+horizontal*(+el.step||.05)));el.dispatchEvent(new Event('input',{bubbles:true}));}}else this.menuFocus=controls[(controls.indexOf(el)+(vertical||horizontal)+controls.length)%controls.length];}this.navHeld=dir;
 document.querySelectorAll('.pad-focus').forEach(e=>e.classList.toggle('pad-focus',e===this.menuFocus));this.menuFocus.classList.add('pad-focus');if(document.activeElement!==this.menuFocus){this.menuFocus.focus({preventScroll:true});this.menuFocus.scrollIntoView({block:'nearest'});}
 if(edge(1)||edge(9)){if(G.mode==='paused')pause();else if(edge(9)&&G.mode==='menu')deploy();}
 else if(edge(0)){const el=this.menuFocus;if(el.tagName==='SELECT'){el.selectedIndex=(el.selectedIndex+1)%el.options.length;el.dispatchEvent(new Event('change',{bubbles:true}));}else if(el.tagName==='BUTTON')el.click();}
 },
 init(){
 window.addEventListener('keydown',e=>{this.controller=false;document.body.dataset.input='keyboard';if(e.target.matches('input,select'))return;if(['Space','Tab','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(!e.repeat)this.pressed.add(e.code);this.keys[e.code]=true});
 window.addEventListener('keyup',e=>this.keys[e.code]=false);window.addEventListener('blur',()=>this.clear());
 document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===world;if(!locked){this.fire=false;this.aim=false;if(!this.controller&&this.wasLocked&&globalThis.AFGame?.mode==='play'&&AFGame.player?.alive){this.pressed.delete('Escape');pause();}}this.wasLocked=locked;});
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===world){this.mx+=e.movementX;this.my+=e.movementY}else if(e.buttons===1&&e.target===world&&e.pointerType!=='touch'){this.mx+=e.movementX;this.my+=e.movementY}});
 world.addEventListener('mousedown',e=>{this.controller=false;document.body.dataset.input='keyboard';if(!globalThis.AFGame||AFGame.mode!=='play')return;this.lock();if(e.button===0)this.fire=true;if(e.button===2)this.aim=true});window.addEventListener('mouseup',e=>{if(e.button===0)this.fire=false;if(e.button===2)this.aim=false});window.addEventListener('contextmenu',e=>e.preventDefault());
 const stick=document.getElementById('moveStick');let id=null,origin;
 stick.onpointerdown=e=>{id=e.pointerId;origin=[e.clientX,e.clientY];stick.setPointerCapture(id)};
 stick.onpointermove=e=>{if(e.pointerId!==id)return;let x=e.clientX-origin[0],y=e.clientY-origin[1],l=Math.max(48,Math.hypot(x,y));this.touch.x=x/l;this.touch.y=-y/l;document.getElementById('moveNub').style.transform=`translate(${this.touch.x*38}px,${-this.touch.y*38}px)`};
 stick.onpointerup=stick.onpointercancel=()=>{id=null;this.touch.x=this.touch.y=0;document.getElementById('moveNub').style.transform=''};
 world.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){this.touchLook={id:e.pointerId,x:e.clientX,y:e.clientY};world.setPointerCapture(e.pointerId)}});
 world.addEventListener('pointermove',e=>{let t=this.touchLook;if(t&&t.id===e.pointerId){this.mx+=(e.clientX-t.x)*1.5;this.my+=(e.clientY-t.y)*1.5;t.x=e.clientX;t.y=e.clientY}});world.addEventListener('pointerup',()=>this.touchLook=null);
 for(let el of document.querySelectorAll('[data-action]')){let action=el.dataset.action;el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);if(action==='fire')this.fire=true;else if(action==='aim')this.aim=!this.aim;else{this.keys[action]=true;this.pressed.add(action)}};el.onpointerup=el.onpointercancel=()=>{if(action==='fire')this.fire=false;else this.keys[action]=false}}
 }
};
