// Periodic 16 km terrain. Heights are in metres. The sampling grid crosses both tile boundaries.
// AFMap is intentionally loaded in the worker: the same authored route masks
// drive terrain, props, and collision hints on the main thread.
try { if (typeof AFMap === 'undefined' && typeof importScripts === 'function') importScripts('/map.js') } catch (e) {}
const N=1024,M=N-1,H=new Float32Array(N*N),tex=new Uint8Array(N*N*4)
let seed=92551;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const field=Float32Array.from({length:512*512},()=>rnd()*2-1)
function n(x,y,f){
 x*=f;y*=f
 let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,m=f-1
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 let i=(a&m),j=(a+1&m),k=(b&m)*512,l=(b+1&m)*512
 return (field[i+k]*(1-u)+field[j+k]*u)*(1-v)+(field[i+l]*(1-u)+field[j+l]*u)*v
}
function soft(a,b,t){t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)}
function bell(x,y,w,h){return Math.exp(-(x*x/w/w+y*y/h/h))}
for(let j=0;j<N;j++){
 for(let i=0;i<N;i++){
 let x=i/N-.5,y=j/N-.5,
 u=x+.027*n(x,y,8)+.007*n(x,y,32)+.0025*n(x,y,64),
 v=y+.022*n(y,x,8)+.009*n(y,x,32)+.003*n(y,x,64)
 let r=n(u,v,8)*.62+n(u,v,16)*.32+n(u,v,32)*.17+n(x,y,64)*.083+n(x,y,128)*.04+n(x,y,256)*.02+n(x,y,512)*.011
 let a=.24+n(u,v,4)*.37+r*.84
 // Fjord cutting through the central massif, ringed by sheltered islands.
 let lake=bell(u,v,.095,.221)+.72*bell(u-.104,v-.08,.127,.117)+.87*bell(u+.125,v+.113,.14,.11)
 a+=.15-lake*.94 + .83*bell(u-.026,v+.05,.025,.032)+.88*bell(u+.051,v-.006,.035,.052)+.75*bell(u-.05,v-.076,.045,.031)
 a+=1.2*bell(u-.01,v+.023,.022,.036)+1.04*bell(u-.067,v-.036,.038,.019)+1.1*bell(u+.068,v+.105,.02,.024)+.91*bell(u-.134,v-.11,.026,.044)+1.27*bell(u+.015,v-.039,.019,.014)
 let crags=(1-Math.abs(n(u,v,8)))*.56+(1-Math.abs(n(u,v,16)))*.27+(1-Math.abs(n(x,y,32)))*.13+(1-Math.abs(n(x,y,64)))*.07
 let peaks=soft(.18,1.16,a+.11*n(x,y,4))*(crags*1300+48+90*Math.max(0,a-.76)+n(u,v,64)*70+n(x,y,128)*40)
 let z=a<0?a*214:a*270+peaks+soft(.1,.32,a)*(n(u,v,64)*23+n(u,v,128)*15+n(u,v,256)*9+n(x,y,512)*5)
 H[i+j*N]=z
 }
 if(j%96===0)postMessage({progress:Math.round(10+j/N*54)})
}
// Shape only the playable shelf, roads, settlement pads, and the waterfront.
// Long range relief from Amber Skies remains untouched outside the authored
// region, preserving the original mountain horizon and shader assumptions.
if(typeof AFMap!=='undefined'&&AFMap.height){
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=(i/N-.5)*16384,z=(j/N-.5)*16384,k=i+j*N
  H[k]=AFMap.height(x,z,H[k])
 }
}
const get=(i,j)=>H[(i&M)+((j&M)*N)]
for(let j=0;j<N;j++){
 for(let i=0;i<N;i++){
 let k=i+j*N,z=H[k],x=i/N,y=j/N
 let oc=0
 for(let d=2;d<172;d+=1+(d>>3)){
 let diff=get(i+Math.round(d*.37),j+d)-z-d*3.7
 oc=Math.max(oc,diff/(12+d*1.38))
 }
 let density=n(x,y,16)*.26+n(x,y,32)*.33+n(x,y,64)*.24+n(x,y,128)*.14+n(x,y,256)*.08
 let slope=Math.hypot(get(i+1,j)-get(i-1,j),get(i,j+1)-get(i,j-1))/32
 let forest=soft(5,22,z)*soft(785,480,z)*soft(1.3,.48,slope)*soft(-.28,.02,density+.08)
 if(typeof AFMap!=='undefined'&&AFMap.forestMask)forest*=AFMap.forestMask((x-.5)*16384,(y-.5)*16384)
 tex[k*4]=Math.min(255,oc*255);tex[k*4+1]=forest*255
 tex[k*4+2]=Math.max(0,Math.min(255,130+122*(n(x,y,32)*.55+n(y,x,64)*.36+n(x,y,128)*.3+n(x,y,256)*.22)))
 tex[k*4+3]=rnd()*255
 }
 if(j%96===0)postMessage({progress:Math.round(65+j/N*25)})
}
postMessage({H,tex},[H.buffer,tex.buffer])
