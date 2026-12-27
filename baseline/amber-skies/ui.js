const icons={
 plane:'M11 1H13V3H14V9H16V11H19V13H22V17L14 14V19L17 21V23L12 22L7 23V21L10 19V14L2 17V13H5V11H8V9H10V3H11Z',
 sliders:'M2 5H5V3H10V5H22V7H10V9H5V7H2ZM2 11H14V9H19V11H22V13H19V15H14V13H2ZM2 17H7V15H12V17H22V19H12V21H7V19H2Z',
 mute:'M2 9H6L12 4V20L6 15H2ZM15 9L17 8L19 10L21 8L23 9L20 12L23 15L21 16L19 14L17 16L15 15L18 12Z',
 sound:'M2 9H6L12 4V20L6 15H2ZM14 9L16 7Q20 12 16 17L14 15Q17 12 14 9M18 5L20 4Q27 12 20 20L18 19Q24 12 18 5',
 full:'M2 2H10V5H5V10H2ZM14 2H22V10H19V5H14ZM19 14H22V22H14V19H19ZM2 14H5V19H10V22H2Z',
 camera:'M2 6H7L9 3H15L17 6H22V20H2ZM12 8A5 5 0 1 0 12 18A5 5 0 1 0 12 8M12 10A3 3 0 1 0 12 16A3 3 0 1 0 12 10',
 pause:'M5 3H10V21H5ZM14 3H19V21H14Z',
 close:'M4 6L6 4L12 10L18 4L20 6L14 12L20 18L18 20L12 14L6 20L4 18L10 12Z',
 boost:'M3 9L12 2L21 9V14L12 7L3 14ZM3 17L12 10L21 17V22L12 15L3 22Z',
 missile:'M22 2L21 8L13 16L12 21L9 18L6 20L4 18L6 15L3 12L8 11L16 3Z'
}
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="'+icons[name]+'"/></svg>'}
for(let el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
function logo(){
 const font={
 A:[62,127,99,99,127,127,99,99,99],M:[99,119,127,127,107,99,99,99,99],B:[126,127,99,99,126,99,99,127,126],
 E:[127,127,96,96,126,96,96,127,127],R:[126,127,99,99,126,124,110,103,99],S:[63,127,96,96,62,3,3,127,126],
 K:[99,103,110,124,120,124,110,103,99],I:[127,127,28,28,28,28,28,127,127]
 }
 const c=$('logo').getContext('2d'),points=[]
 for(let l=0;l<2;l++)[...['AMBER','SKIES'][l]].forEach((ch,i)=>{
 font[ch].forEach((bits,y)=>{for(let j=0;j<7;j++)if(bits&(64>>j)){
 let x=21+32*i+j*4-Math.floor((y+l*10)*.78),yy=9+l*40+y*4
 points.push([x,yy,l,y])
 }})
 })
 for(let [off,w,color] of [[7,4,'#181a34'],[4,3,'#8d3c48'],[1,3,'#24213b']]){
 c.fillStyle=color
 for(let [x,y] of points)c.fillRect(x-w,y+off-w,4+w*2,4+w*2)
 }
 for(let [x,y,l,k] of points){
 c.fillStyle=l?['#ffdc70','#ffbf50','#ffa13a','#ff8735','#f9652a'][Math.floor(k/2)]:['#fffde3','#fffde3','#fff2cb','#ffe5ae','#ffcf83'][Math.floor(k/2)]
 c.fillRect(x,y,4,4)
 if(k===0){c.fillStyle=l?'#fff49c':'#ffffff';c.fillRect(x,y,4,1)}
 }
 c.fillStyle='#fff1ba'
 for(let i=0;i<3;i++){c.fillRect(178-i*2,30+i*5,19-i*5,2)}
}
logo()
let priorButtons=[],menuIndex=-1,stickId=null,stickStart=[0,0]
function showTouch(){
 let visible=opts.touch==='On'||(opts.touch==='Auto'&&!pad.active&&(touchUsed||navigator.maxTouchPoints||matchMedia('(pointer:coarse)').matches))
 document.body.classList.toggle('touch',!!visible)
}
function storePrefs(){
 try{localStorage.setItem('amber-skies-opt',JSON.stringify(opts))}catch{}
}
function page(p){
 stickId=null
 mode=p;document.body.dataset.page=p;menuIndex=-1;clearInput()
 if(document.activeElement?.blur)document.activeElement.blur()
 document.querySelector('.focus')?.classList.remove('focus')
 if(p==='flight'){showTouch();previous=performance.now()}
 if(p==='title'){reset();opts.camera=s.camera}
}
function play(){
 reset();page('flight')
 $('hint').textContent=pad.active?'Left stick to fly   ·   Y camera   ·   Menu to pause':document.body.classList.contains('touch')?'Drag the stick to take control':'WASD or drag to fly   ·   Shift boost   ·   Space fire   ·   C camera'
}
function audio(){
 opts.sound=sound.enable(!opts.sound);refresh()
}
function fullscreen(){
 try{let p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
 p?.catch(()=>{$('full').hidden=$('screen').hidden=true})}catch{}
}
function settings(){
 page(mode==='title'?'options':'pause')
 $('heading').textContent=mode==='options'?'Settings':'Flight paused'
 $('resume').textContent=mode==='options'?'Done':'Resume'
 tab(false);refresh()
}
function back(){
 if(mode==='options')page('title')
 else if(mode==='pause'){page('flight');cam=null}
 else if(mode==='flight')settings()
}
function tab(inputs){
 $('inputs').hidden=!inputs;$('flight').hidden=inputs
 $('flightTab').classList.toggle('on',!inputs);$('inputTab').classList.toggle('on',inputs)
 $('scroll').scrollTop=0
}
function updateQuality(){
 scale=opts.quality==='Eco'?238:opts.quality==='High'?420:340;resize(scale);elapsed=frames=0
}
function refresh(){
 for(let id of ['assist','sound','invert','practice','touch','sensitivity','camera','quality']){
 let v=opts[id]
 $(id).querySelector('b').textContent=id==='camera'?['Chase','Cockpit','Tactical'][v]:id==='sensitivity'?Math.round(v*100)+'%':typeof v==='boolean'?v?'On':'Off':v
 }
 $('audio').innerHTML=icon(opts.sound?'sound':'mute')
 $('audio').setAttribute('aria-label',opts.sound?'Mute sound':'Enable sound')
 $('screen').querySelector('b').textContent=document.fullscreenElement?'Exit':'Enter'
 $('full').hidden=$('screen').hidden=!document.fullscreenEnabled
 storePrefs()
}
function cycle(key,list){
 opts[key]=list[(list.indexOf(opts[key])+1)%list.length]
 refresh()
}
function uiReady(){
 updateQuality();refresh();page('title')
}
Object.entries({
 play,settings,full:fullscreen,screen:fullscreen,change:()=>camera(),pause:settings,close:back,resume:back,quit:()=>page('title'),reset:play,
 flightTab:()=>tab(false),inputTab:()=>tab(true),sound:audio,audio,roll,
 touch:()=>{cycle('touch',['Auto','On','Off']);showTouch()},sensitivity:()=>cycle('sensitivity',[.72,1,1.26,1.5]),
 camera:()=>{camera();refresh()},quality:()=>{cycle('quality',['Auto','Eco','Standard','High']);updateQuality()},
 practice:()=>{cycle('practice',[false,true]);if(mode==='pause'){fx.targets=[];s.score=0;s.practice=opts.practice
 if(s.practice)for(let i=0;i<6;i++){let a=s.heading+((i%3)-1)*.3,d=930+Math.floor(i/3)*820;fx.target(s.x+sin(a)*d,s.z+cos(a)*d)}}},
 assist:()=>cycle('assist',[false,true]),invert:()=>cycle('invert',[false,true])
}).forEach(([k,f])=>$(k).onclick=f)
document.addEventListener('fullscreenchange',refresh)
window.addEventListener('resize',()=>{resize(scale);if(mode==='pause'&&cam)draw()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='flight')settings()})
window.addEventListener('blur',clearInput)
window.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 let k=e.code
 if(k==='Tab')return
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)&&mode==='flight')e.preventDefault()
 if(e.repeat)return
 if(k==='Escape'||k==='KeyP')return back()
 if(mode==='loading')return
 if(mode==='title'&&k==='Enter'&&document.activeElement===document.body)return play()
 if(mode!=='flight')return
 if(k==='KeyC')camera()
 if(k==='KeyR')roll()
 if(k==='KeyM')audio()
 if(k==='KeyF')fullscreen()
 if(k==='KeyH'){s.auto=!s.auto;notice(s.auto?'AUTO FLIGHT':'MANUAL FLIGHT')}
 keys[k]=true
 if(k==='Space')fx.fire()
})
window.addEventListener('keyup',e=>{keys[e.code]=false})
function hold(id,key){
 let el=$(id)
 el.onpointerdown=e=>{
 e.preventDefault();if(mode!=='flight')return;el.setPointerCapture(e.pointerId)
 el.classList.add('held')
 if(key)keys[key]=true;else{trigger=true;fx.fire()}
 }
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>{el.classList.remove('held');if(key)keys[key]=false;else trigger=false}
}
for(let [id,k] of Object.entries({boost:'ShiftLeft',faster:'KeyT',slower:'KeyG',left:'KeyQ',right:'KeyE',shoot:null}))hold(id,k)
function steer(e){
 if(e.pointerType==='mouse'&&mode==='flight'&&e.currentTarget===world)trigger=!!(e.buttons&2)
 if(e.pointerId!==stickId)return
 let dx=e.clientX-stickStart[0],dy=e.clientY-stickStart[1],r=stickStart[2],d=Math.max(r,Math.hypot(dx,dy))
 touch.x=dx/d;touch.y=-dy/d
 $('nub').style.transform='translate('+touch.x*r+'px,'+(-touch.y*r)+'px)'
}
world.addEventListener('mousedown',e=>{if(mode==='flight'&&e.button===2){trigger=true;fx.fire()}})
window.addEventListener('mouseup',e=>{if(e.button===2)trigger=false})
function startStick(e){
 if(mode!=='flight')return
 let el=e.currentTarget
 if(e.pointerType==='touch'){touchUsed=true;showTouch()}
 el.setPointerCapture(e.pointerId)
 if(e.buttons&2){trigger=true;fx.fire();return}
 if(stickId!==null)return
 let b=el.getBoundingClientRect()
 stickId=e.pointerId;stickStart=el===world?[e.clientX,e.clientY,Math.min(110,innerHeight*.19)]:[b.left+b.width/2,b.top+b.height/2,b.width*.38]
 steer(e)
}
function endStick(e){
 if(e.pointerId===stickId){touch.x=touch.y=0;stickId=null;$('nub').style.transform=''}
 if(e.currentTarget===world&&e.pointerType==='mouse')trigger=false
}
for(let el of [world,$('stick')]){
 el.onpointerdown=startStick;el.onpointermove=steer;el.onpointerup=el.onpointercancel=el.onlostpointercapture=endStick
}
world.onwheel=e=>{if(mode==='flight'){s.auto=false;s.throttle=clamp(s.throttle-Math.sign(e.deltaY)*.06)}}
function navigate(delta,activate=false){
 let buttons=[...document.querySelectorAll(mode==='title'?'#main button,#tools button':'#panel button')].filter(e=>e.offsetWidth&&e.offsetHeight)
 if(!buttons.length)return
 if(menuIndex<0)menuIndex=0;else menuIndex=(menuIndex+buttons.length+delta)%buttons.length
 let b=buttons[menuIndex]
 document.querySelector('.focus')?.classList.remove('focus')
 b.classList.add('focus');b.scrollIntoView({block:'nearest'})
 if(activate)b.click()
}
let padSeen=-1,lastMove=0
function readPad(g){
 if(!g||g.connected===false){
 if(padSeen!==-1){Object.assign(pad,{x:0,y:0,yaw:0,power:0,boost:false,fire:false,active:false});padSeen=-1;priorButtons=[];showTouch()}
 return
 }
 if(padSeen!==g.index){priorButtons=[];padSeen=g.index}
 const axis=i=>{let f=g.axes[i]||0;return Math.abs(f)<.15?0:Math.sign(f)*Math.pow((Math.abs(f)-.15)/.85,1.23)}
 let btns=g.buttons.map(b=>b.pressed||b.value>.26),down=i=>btns[i]&&!priorButtons[i]
 Object.assign(pad,{x:axis(0),y:-axis(1),yaw:axis(2),power:Number(!!btns[5])-Number(!!btns[4])-axis(3),boost:btns[6]||btns[0],fire:btns[7]||btns[1]})
 if(!pad.active&&(btns.some(Boolean)||pad.x||pad.y||pad.yaw)){pad.active=true;showTouch()}
 if(down(9)){if(mode==='title')play();else back()}
 else if(mode==='flight'){
 if(down(3))camera()
 if(down(2))roll()
 if(down(8))play()
 if(down(7))fx.fire()
 }else if(mode!=='loading'){
 if(down(1))back()
 else if(down(0))navigate(0,true)
 else{
 let move=(btns[13]||btns[15]||pad.y<-.6||pad.x>.6)?1:(btns[12]||btns[14]||pad.y>.6||pad.x<-.6)?-1:0
 if(move&&performance.now()-lastMove>190){navigate(move);lastMove=performance.now()}
 if(!move)lastMove=0
 }}
 priorButtons=btns
}
function poll(){
 if(navigator.getGamepads)try{
 let list=navigator.getGamepads(),g=null
 for(let item of list)if(item?.connected){g=item;break}
 readPad(g)
 }catch{readPad(null)}
 if(mode==='flight'&&(!s.auto||s.time>7.3||s.camera===1)&&$('hint').textContent)$('hint').textContent=''
}
