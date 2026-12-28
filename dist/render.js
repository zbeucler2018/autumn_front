'use strict'
const sin=Math.sin,cos=Math.cos,pi=Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,
 add=(a,b,f=1)=>[a[0]+f*b[0],a[1]+f*b[1],a[2]+f*b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{let l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]},
 vMix=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
function axes(h,p,r){
 let R=[cos(h),0,-sin(h)],U=[-sin(h)*sin(p),cos(p),-cos(h)*sin(p)]
 return [R.map((x,i)=>x*cos(r)-U[i]*sin(r)),U.map((x,i)=>x*cos(r)+R[i]*sin(r)),[sin(h)*cos(p),sin(p),cos(h)*cos(p)]]
}
function local(o,m,v){return add(add(add(o,m[0],v[0]),m[1],v[1]),m[2],v[2])}
const shaderHead=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec3 eye,jet;
uniform mat3 view,model;
uniform vec2 screen;
uniform float T,F;
uniform sampler2D heightMap,biome,noiseMap,atlas;
const vec3 sun=vec3(.341,.211,.916);
vec4 project(vec3 p){
 vec3 v=(p-eye)*view;
 return vec4(v.xy*2.*F/screen,v.z*1.000023-.4,v.z);
}
vec2 tile(vec2 p){return (p+8.)/16384.+.5;}
float height(vec2 p){
 vec2 g=p/16.+512.;ivec2 a=ivec2(floor(g));vec2 f=fract(g);
 float h00=texelFetch(heightMap,a&ivec2(1023),0).r;
 float h10=texelFetch(heightMap,(a+ivec2(1,0))&ivec2(1023),0).r;
 float h01=texelFetch(heightMap,(a+ivec2(0,1))&ivec2(1023),0).r;
 float h11=texelFetch(heightMap,(a+ivec2(1))&ivec2(1023),0).r;
 return mix(mix(h00,h10,f.x),mix(h01,h11,f.x),f.y);
}
float n(vec2 p){return textureLod(noiseMap,(p+.5)/256.,0.).r;}
float sat(float x){return clamp(x,0.,1.);}
vec3 rgb(float a,float b,float c){return vec3(a,b,c)/255.;}
float shadow(vec3 pos){
 if(jet.y < -9000.)return 1.;
 float h=jet.y-pos.y;
 if(h<0.||h>900.)return 1.;
 vec3 diff=pos-jet+sun*h/sun.y;
 vec3 p=diff*model;
 float wing=step(abs(p.x),6.6)*step(-4.6,p.z)*step(p.z,5.-abs(p.x)*1.08);
 float body=step(abs(p.x),1.88)*step(-7.4,p.z)*step(p.z,10.-abs(p.x)*2.);
 float tail=step(abs(p.x),4.)*step(-8.,p.z)*step(p.z,-4.1-abs(p.x)*.6);
 return 1.-max(max(wing,body),tail)*.58*(1.-h/900.);
}
vec3 haze(vec3 c,vec3 pos){
 c*=shadow(pos);
 vec3 d=pos-eye;float l=length(d);float f=1.-exp(-max(0.,l-260.)*.000232);
 vec3 h=mix(rgb(154.,151.,202.),rgb(255.,184.,151.),pow(max(dot(normalize(d),sun),0.),6.)*.76);
 return mix(c,h,f);
}
float cloudShadow(vec2 p){
 return smoothstep(.62,.84,n((p-vec2(T*6.,1100.))/940.)*.72+.28*n(p/370.));
}
`
const frag=`out vec4 outColor;
float bayer(){
 const float b[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
 return (b[(int(gl_FragCoord.x)&3)+4*(int(gl_FragCoord.y)&3)]-7.5)/16.;
}
vec3 stepColor(vec3 c){return floor(c*38.+.5+.63*bayer())/38.;}
`
const skyV=`out vec2 uv;
void main(){uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(uv,1.,1.);}`
const skyF=frag+`in vec2 uv;
void main(){
 vec3 d=normalize(view*vec3(uv*screen/(2.*F),1.));
 float h=max(0.,d.y),a=max(dot(d,sun),0.);
 vec3 c=mix(rgb(255.,179.,136.),rgb(179.,143.,192.),smoothstep(.035,.39,h));
 c=mix(c,rgb(65.,83.,153.),smoothstep(.29,.85,h));
 c+=vec3(.046,.125,.026)*pow(a,12.);
 float g=distance(d,sun);
 c=mix(c,rgb(255.,212.,118.),.78*exp(-g*6.));
 if(d.y>.01){
  vec2 p=d.xz/(h+.025)*vec2(1.9,7.)+vec2(T*.004,0.);
  float w=.53*n(p)+.27*n(p*2.8)+.13*n(p*6.)+.07*n(p*15.);
  w+=.036*sin(99.*h);
  float q=smoothstep(.06,.18,h)*(1.-smoothstep(.33,.82,h));
  if(w>.548)c=mix(c,w>.63?rgb(255.,201.,157.):rgb(255.,162.,150.),q*(w>.63?.66:.32));
 }
 c+=vec3(.1,.092,.043)*exp(-g*12.);
 if(g<.072)c=mix(rgb(255.,217.,114.),rgb(255.,255.,213.),smoothstep(.14,.26,h));
 if(d.y<.035)c=mix(c,rgb(217.,150.,170.),1.-smoothstep(-.03,.035,d.y));
 outColor=vec4(stepColor(c),1.);
}`
const terrainV=`layout(location=0)in vec3 grid;
out vec3 pos;
out vec3 norm;
void main(){
 float s=grid.z;
 vec2 p=floor(eye.xz/256.)*256.+grid.xy*s;
 float h=height(p);
 if(max(abs(grid.x),abs(grid.y))==48.){
  vec2 off=mod(abs(grid.xy),2.)*s;
  h=(height(p-off)+height(p+off))*.5;
 }
 pos=vec3(p.x,h,p.y);
 norm=normalize(vec3(height(p-vec2(16,0))-height(p+vec2(16,0)),32.,height(p-vec2(0,16))-height(p+vec2(0,16))));
 gl_Position=project(pos);
}`
const terrainF=frag+`in vec3 pos,norm;
uniform sampler2D roadMask;
uniform vec4 roadBounds;
void main(){
 vec2 p=pos.xz;
 vec3 normal=normalize(norm);
 vec4 b=texture(biome,tile(p));
 float sh=max(b.x*.92,cloudShadow(p)*.56);
 float h=pos.y,gr=n(p/14.)*.46+n(p/5.)*.27+n(p/48.)*.27;
 float rock=smoothstep(.26,.48,1.-normal.y+(gr-.5)*.48);
 float snow=smoothstep(785.,872.,h+(gr-.55)*240.+normal.y*140.);
 float light=dot(normal,sun)+(gr-.5)*.41;
 float a=(1.-sh)*(.32+smoothstep(-.12,.73,light)*.72);
 a=floor(a*5.+.5+bayer()*.43)/5.;
 vec3 col=mix(rgb(109.,144.,105.),rgb(211.,191.,99.),floor(gr*5.)/4.);
 vec3 forest=mix(rgb(133.,55.,54.),rgb(235.,124.,38.),smoothstep(.32,.72,b.z));
 forest=mix(forest,rgb(44.,77.,77.),smoothstep(.62,.68,gr*.53+.47*n(p/71.)));
 col=mix(col,forest,b.y*.97);
 col=mix(col,rgb(164.,134.,129.)+floor(gr*5.)*.047,max(rock,smoothstep(470.,780.,h+gr*87.)));
 col=mix(col,rgb(255.,236.,209.),snow);
 col=mix(rgb(255.,211.,142.),col,smoothstep(3.,10.,h+gr*3.));
 // Road coverage changes albedo only: geometry, normals and terrain LOD stay identical.
 vec2 roadUV=(p-roadBounds.xy)/roadBounds.zw;
 vec3 road=texture(roadMask,roadUV).rgb;
 road*=step(0.,roadUV.x)*step(0.,roadUV.y)*step(roadUV.x,1.)*step(roadUV.y,1.);
 float roadGrain=.93+floor(gr*5.)*.035;
 col=mix(col,rgb(117.,103.,98.)*roadGrain,road.r);
 col=mix(col,rgb(52.,53.,67.)*roadGrain,road.g);
 col=mix(col,rgb(211.,191.,141.),road.b);
 vec3 shade=mix(col*vec3(.54,.5,.72),rgb(73.,68.,114.),.41);
 shade=mix(shade,rgb(195.,190.,228.),snow*.82);
 col=mix(shade,col*vec3(1.17,1.02,.89),a);
 col*=1.-b.y*.22*(1.-smoothstep(970.,1830.,distance(eye.xz,p)));
 if(h<7.)col=mix(mix(rgb(217.,163.,127.),rgb(255.,223.,158.),a),col,road.r);
 outColor=vec4(stepColor(haze(col,pos)),1.);
}`
const waterV=`out vec3 pos;
void main(){
 vec2 p=vec2((gl_VertexID&1)==1?1.:-1.,gl_VertexID>=2?1.:-1.)*17700.+eye.xz;
 pos=vec3(p.x,0.,p.y);gl_Position=project(pos);
}`
const waterF=frag+`in vec3 pos;
float bed(vec2 p){vec2 a=floor(p/16.)*16.,u=fract(p/16.);return mix(mix(height(a),height(a+vec2(16,0)),u.x),mix(height(a+vec2(0,16)),height(a+16.),u.x),u.y);}
void main(){
 vec2 p=pos.xz;vec3 v=pos-eye;
 float dist=length(v);v/=dist;
 float d=-bed(p);
 vec2 k=p/vec2(29.,5.);
 float w=n(k+vec2(T*.39,T*.47))*.56+n(k*2.7-vec2(T*.48,T*.73))*.44;
 float nearMix=1.-smoothstep(55.,310.,dist);
 float ripple=n(p/vec2(3.6,.64)+vec2(.3,T*1.7));
 w=mix(w,.55*w+.45*ripple,nearMix);
 float b=n(p/vec2(170.,37.))*.58+.42*w;
 vec3 c=mix(rgb(68.,205.,183.),rgb(19.,125.,158.),smoothstep(0.,31.,d));
 c=mix(c,rgb(27.,59.,106.),smoothstep(22.,91.,d+b*14.));
 c+=vec3(.034,.081,.107)*(floor(b*5.)-2.)*.51;
 c=mix(c,rgb(233.,175.,185.),pow(1.-abs(v.y),5.)*.57);
 c*=1.-cloudShadow(p)*.17;
 float angle=length(normalize(v.xz)-normalize(sun.xz));
 float sw=angle/(.044+.154*abs(v.y))+3.2*smoothstep(.55,.95,abs(v.y));
 float beam=exp(-sw*sw*.49);
 c=mix(c,rgb(255.,153.,93.),beam*.62);
 if(w>.67-.27*beam && sw<1.15+(w-.5)*3.)c=w>.73-.17*beam?rgb(255.,243.,164.):rgb(255.,190.,95.);
 if(w>.848 || (nearMix>.4 && ripple>.904 && w>.68))c=rgb(255.,248.,211.);
 if(jet.y<21.){
 vec3 wake=(pos-jet)*model;
 float f=1.-smoothstep(6.,21.,jet.y);
 float ridge=abs(abs(wake.x)-4.+wake.z*.22);
 float wave=(1.-smoothstep(.22,2.6,ridge))*smoothstep(-87.,-14.,wake.z)*(1.-smoothstep(-6.,1.,wake.z));
 c=mix(c,rgb(205.,248.,249.),f*wave*(.28+w*.78));
 }
 if(d<.35+w*.9+.67*sin(T*2.+b*9.) || (d<3.5 && sin(d*3.+T*2.+w*4.)>.72)) c=rgb(210.,246.,215.);
 outColor=vec4(stepColor(mix(c*shadow(pos),rgb(199.,151.,177.),1.-exp(-max(0.,dist-770.)*.000144))),1.);
}`
function makeAtlas(){
 const c=document.createElement('canvas');c.width=512;c.height=512
 const g=c.getContext('2d')
 let seed=54458;function r(){seed=seed*16807%2147483647;return seed/2147483647}
 function blob(cx,cy,w,h,clr,k=0){
 for(let y=-Math.floor(h);y<=h;y++){
 let z=Math.sqrt(1-y*y/h/h)*w
 g.fillStyle=clr;g.fillRect(Math.round(cx-z),Math.round(cy+y),Math.round(2*z)+1,1)
 }}
 let pals=[['#572b49','#912e3b','#cc4131','#f76931','#ffb344'],['#6d3240','#ac4624','#e8791c','#ffad26','#ffdd66'],['#562636','#92273d','#c72633','#e64731','#ff8352'],['#192741','#1c3b46','#295750','#50775a','#99954e']]
 for(let i=0;i<32;i++){
 let p=pals[i>>3];g.save();g.translate(i%16*32,Math.floor(i/16)*40)
 g.fillStyle='#4d2b32';g.fillRect(14,20,3,20)
 if(i<24){
 blob(15,19,12,14,p[0])
 for(let u=0;u<29;u++){
 let y=30-u*.9,x=15+(r()-.5)*Math.sin((y+1)/34*pi)*18,
 rad=3+r()*3,k=Math.floor(clamp((30-y)*.08+r()*1.8-.9,0,2))
 blob(x,y,rad,rad*.9,p[k]);blob(x+1,y-2,rad*.84,rad*.77,p[k+1])
 blob(x+1,y-3,rad*.62,rad*.39,p[k+2])
 }
 }else{
 for(let y=34;y>1;y-=4){
 for(let l=0;l<7;l++){
 let w=y*.28-l*.83+r()*2
 if(w>0){g.fillStyle=p[l>3?2:0];g.fillRect(15-w,y-l,2*w,1);g.fillStyle=p[l>2?3:1];g.fillRect(15,y-l,w,1)}
 }}
 }
 g.restore()
 }
 for(let i=0;i<8;i++){
 g.save();g.translate(i%2*256,100+Math.floor(i/2)*100)
 let pal=['#ae86a8','#d48fa3','#f7a397','#ffbd96','#ffdea2']
 for(let y=0;y<25;y++){
 let x=36+r()*182,h=(.48+.52*Math.sin((x-36)/182*pi))*(13+r()*23)
 let cy=80-h*.97
 for(let l=4;l>=0;l--)blob(x+l,cy-l*h*.123,33,h,pal[l])
 }
 for(let k=0;k<35;k++)blob(15+r()*221,81+r()*10,5+r()*9,1+r()*2,pal[k%3])
 g.restore()
 }
 return c
}
const treeV=`
layout(location=0)in vec3 tree;
layout(location=1)in vec4 variety;
layout(location=2)in vec3 details;

out vec2 uv;
out vec3 at;
out float light,fade;
void main(){
 vec2 p=tree.xz;
 float h=tree.y;
 vec4 rn=variety;
 vec4 b=vec4(details.xy,details.z,1.);
 float d=length(p-eye.xz);
 // Complementary ordered coverage crossfades physical crowns into the atlas.
 float aerial=smoothstep(30.,60.,eye.y-height(eye.xz));
 fade=(abs(p.x)<850.&&abs(p.y)<650.)?mix(smoothstep(230.,270.,d),1.,aerial):1.;
 vec2 tc=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
 float kind=b.z+.45*(rn.a-.5);
 float index=kind<.245||h>445.||rn.g<.11?3.:(kind>.565?1.:(kind<.415?2.:0.));
 float sprite=index*8.+floor(rn.r*7.99);
 uv=(vec2(mod(sprite,16.)*32.,floor(sprite/16.)*40.)+vec2(1.)+vec2(tc.x,1.-tc.y)*vec2(30.,38.))/512.;
 float size=(19.+rn.g*15.)*(1.-smoothstep(1350.,1820.,d));
 at=vec3(p.x,h+size*.34,p.y);
 vec3 right=normalize(vec3(view[2].z,0.,-view[2].x)+vec3(.00001,0.,0.));
 vec3 up=normalize(cross(view[2],right));
 vec3 pos=at+right*(tc.x-.5)*size*(index==3.?.78:.88)+up*(tc.y-.5)*size;
 light=1.-max(b.x*.75,cloudShadow(p)*.43);
 gl_Position=project(pos);
}`
const treeF=frag+`in vec2 uv;in vec3 at;in float light,fade;
void main(){vec4 c=texture(atlas,uv);if(c.a<.5||1.-fade>bayer()+.5)discard;
 vec3 col=mix(c.rgb*vec3(.42,.43,.62)+rgb(30.,26.,55.),c.rgb,light);
 outColor=vec4(stepColor(haze(col,at)),1.);
}`
// Close forest counterparts use real faceted geometry while the atlas remains
// responsible for distant woodland. Instances are culled on the CPU to keep
// the near-field draw under a few hundred trees at a time.
const vegetationV=`layout(location=0)in vec3 position;
layout(location=1)in vec3 norm;
layout(location=2)in vec3 color;
layout(location=3)in vec4 instance;
layout(location=4)in float heading;
uniform float vegetationKind;out vec3 tint,baseColor,worldPos,worldNorm;out float patchRadius,nearCoverage;
void main(){
 float c=cos(heading),s=sin(heading);
 vec3 q=position*instance.w;
 q.xz=vec2(q.x*c-q.z*s,q.x*s+q.z*c);
 nearCoverage=(1.-smoothstep(230.,270.,length(instance.xz-eye.xz)))*(1.-smoothstep(30.,60.,eye.y-height(eye.xz)));worldPos=instance.xyz+q;patchRadius=length(position.xz/vec2(1.,.62));if(vegetationKind>2.5)worldPos.y=height(worldPos.xz)+.065;
 worldNorm=normalize(vec3(norm.x*c-norm.z*s,norm.y,norm.x*s+norm.z*c));
 baseColor=color;
 float lit=dot(worldNorm,sun);
 float band=floor(clamp(lit*.58+.56+worldNorm.y*.16,0.,1.)*5.+.5)/5.;
 tint=color*mix(vec3(.49,.48,.68),vec3(1.18,1.04,.90),band);
 gl_Position=project(worldPos);
}`
const vegetationF=frag+`uniform float vegetationKind;in vec3 tint,baseColor,worldPos,worldNorm;in float patchRadius,nearCoverage;
void main(){
 if(vegetationKind<1.5&&nearCoverage<bayer()+.5)discard;
 // Quantized multi-scale noise reads as painted leaf clusters at game scale;
 // it also keeps every instanced crown from becoming one flat color blob.
 float grain=.58*n(worldPos.xz*1.7+vec2(worldPos.y*.11))+.29*n(worldPos.xz*4.8-vec2(worldPos.y*.07))+.13*n(worldPos.xz*13.);
 float leaf=vegetationKind<1.5?step(.45,baseColor.r+baseColor.g):0.;
 float fleck=floor(grain*5.)/5.;
 vec3 leafCol=mix(tint*vec3(.60,.66,.80),tint*vec3(1.14,1.08,.88),step(.47,fleck));
 leafCol*=mix(.76,1.,smoothstep(-.22,.42,worldNorm.y));
 float barkBand=step(.5,fract(worldPos.x*2.4+worldPos.z*1.8+n(worldPos.xz*2.3)*.22+sin(worldPos.y*.23)*.12));
 vec3 bark=tint*mix(.82,1.10,barkBand)+vec3(.018,.012,.025)*max(worldNorm.y,0.);
 vec3 cover=tint*mix(.78,1.16,step(.52,grain));
 float isCover=step(1.5,vegetationKind)*(1.-step(2.5,vegetationKind));
 vec3 col=mix(bark,leafCol,leaf);
 col=mix(col,cover,isCover);
 if(vegetationKind>2.5){float alpha=nearCoverage*(1.-smoothstep(.52,1.12,patchRadius))*.27*mix(.55,1.,step(.42,grain));outColor=vec4(haze(vec3(.24,.22,.36),worldPos),alpha);return;}outColor=vec4(stepColor(haze(col,worldPos)),1.);
}`
const cloudV=`
out vec2 uv;
out vec3 at,cp;
void main(){
 vec2 cell=vec2(gl_InstanceID%12,gl_InstanceID/12)-6.+floor((eye.xz-vec2(T*6.,0.))/1750.);
 vec4 rn=textureLod(noiseMap,(cell+.5)/256.,0.);
 vec2 p=(cell+rn.rg)*1750.+vec2(T*6.,0.);
 at=vec3(p.x,940.+rn.b*590.,p.y);
 vec2 tc=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
 int i=int(rn.a*7.99);
 uv=(vec2(float(i%2)*256.,100.+float(i/2)*100.)+vec2(tc.x,1.-tc.y)*vec2(255.,99.))/512.;
 float size=460.+rn.a*1050.;
 vec3 right=normalize(vec3(view[2].z,0.,-view[2].x)+vec3(.00001,0.,0.));
 vec3 up=normalize(cross(view[2],right));
 cp=at+right*(tc.x-.5)*size+up*(tc.y-.5)*size*.34;gl_Position=project(cp);
}`
const cloudF=frag+`in vec2 uv;in vec3 at,cp;
void main(){vec4 c=texture(atlas,uv);if(c.a<.5)discard;
 float d=length(at-eye);float a=smoothstep(85.,385.,d)*(1.-smoothstep(6000.,8900.,d));
 if(a<.04)discard;
 vec3 col=mix(c.rgb,rgb(255.,180.,148.),sat(d*.00009));
 vec3 v=normalize(cp-eye);
 float g=distance(v,sun);
 col+=vec3(.26,.18,.08)*(1.-smoothstep(.045,.23,g));
 if(g<.072)col=mix(col,rgb(255.,243.,168.),.53);
 outColor=vec4(stepColor(col*shadow(cp)),a);}
`
const jetV=`layout(location=0)in vec3 position;
layout(location=1)in vec3 norm;
layout(location=2)in vec3 color;
out vec3 tint;
uniform vec3 origin;
uniform float outline;
void main(){
 vec3 p=origin+model*position;
 vec3 normal=model*norm;
 vec3 d=normalize(eye-p);
 float lit=dot(normal,sun);
 float a=floor(5.*sat(lit*.64+.5+normal.y*.24))/5.;
 vec3 c=color*mix(vec3(.54,.58,.78),vec3(1.28,1.13,.99),a)+vec3(.04,.032,.065);
 c+=vec3(.42,.28,.12)*smoothstep(.95,.998,dot(reflect(-d,normal),sun));
 c+=vec3(.16,.08,.04)*step(.15,lit)*step(abs(dot(d,normal)),.26);
 if(color.r>.9&&color.g>.32)c=max(c,color);
 tint=outline>0.?rgb(32.,28.,48.):c;
 gl_Position=project(p);
 if(outline>0.){
 vec3 local=(p-origin)*view;
 gl_Position.xy+=normalize(local.xy+vec2(.0001))*outline*gl_Position.w/screen*2.;
 gl_Position.z+=.121;
 }
}`
const jetF=frag+`in vec3 tint;void main(){outColor=vec4(stepColor(tint),1.);}`
class Renderer{
 constructor(canvas,H,biome,aircraft){
 const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})
 if(!gl)throw Error('WebGL 2 required. Please enable hardware acceleration.')
 let vao=()=>{let v=gl.createVertexArray();gl.bindVertexArray(v);return v}
 function buffer(arr,sizes){
 let id=vao(),b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW)
 let stride=sizes.reduce((a,b)=>a+b),offset=0
 sizes.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,offset*4);offset+=n})
 return {id,count:arr.length/stride}
 }
 function program(v,f){
 let id=gl.createProgram()
 for(let [src,type] of [[v,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
 let shader=gl.createShader(type);gl.shaderSource(shader,shaderHead+src);gl.compileShader(shader)
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
 gl.attachShader(id,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(id)
 if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id))
 gl.useProgram(id)
 let p={id}
 for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){let name=gl.getActiveUniform(id,i).name;p[name]=gl.getUniformLocation(id,name)}
 ;['heightMap','biome','noiseMap','atlas'].forEach((a,i)=>{if(p[a])gl.uniform1i(p[a],i)})
 return p
 }
 function texture(i,data,s,filter,format=gl.RGBA){
 gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 if(s)gl.texImage2D(gl.TEXTURE_2D,0,format,s,s,0,i?gl.RGBA:gl.RED,i?gl.UNSIGNED_BYTE:gl.FLOAT,data)
 else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,data)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
 }
 this.makeBuffer=buffer;this.makeProgram=program;this.mounts=aircraft.mounts;let seed=1467;texture(0,H,1024,gl.NEAREST,gl.R32F);texture(1,biome,1024,gl.LINEAR)
 texture(2,Uint8Array.from({length:256*256*4},()=>((seed=seed*16807%2147483647)%256)),256,gl.LINEAR)
 texture(3,makeAtlas(),0,gl.NEAREST)
 this.sky=program(skyV,skyF);this.land=program(terrainV,terrainF);this.water=program(waterV,waterF);this.trees=program(treeV,treeF);this.clouds=program(cloudV,cloudF);this.jet=program(jetV,jetF)
 this.roadMaterial=AFRoads.install(gl,this.land,globalThis.AFMap);
 this.biome=biome
 this.vegetation=null
 this.groves=new Map()
 this.treesData=new Float32Array(4*10*22000)
 this.vaTrees=buffer(this.treesData,[3,4,3])
 this.treeBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
 let corners=new Uint32Array(6*22000)
 for(let i=0;i<22000;i++)corners.set([4*i,4*i+1,4*i+2,4*i+1,4*i+2,4*i+3],i*6)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,corners,gl.STATIC_DRAW)
 let grid=[],idx=[]
 this.patches=[]
 for(let s=16;s<=256;s*=2){
 let start=grid.length/3
 for(let j=-48;j<=48;j++)for(let i=-48;i<=48;i++)grid.push(i,j,s)
 for(let v=-48;v<48;v+=24)for(let u=-48;u<48;u+=24){
 if(s>16&&Math.max(Math.abs(v+12),Math.abs(u+12))<24)continue
 this.patches.push({x:(u+12)*s,z:(v+12)*s,r:17*s,offset:idx.length*2})
 for(let j=v;j<v+24;j++)for(let i=u;i<u+24;i++){
 let k=start+(j+48)*97+i+48
 idx.push(k,k+1,k+97,k+1,k+98,k+97)
 }
 }}
 this.grid=buffer(grid,[3])
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW)
 this.meshes=[aircraft.body,...aircraft.missiles].map(m=>buffer(m,[3,3,3]))
 this.setupFX(program,buffer)
 globalThis.AFRenderer=this
 }
 grove(a,b){
 let key=a+','+b,g=this.groves.get(key)
 if(g)return g
 let seed=Math.imul(a,17257)^Math.imul(b,32707)^29404
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 let list=[]
 for(let i=0;i<20;i++)for(let j=0;j<20;j++){
 let x=(a*20+i+r())*12,z=(b*20+j+r())*12,h=ground(x,z)
 let k=(((Math.round(x/16)+512)&1023)+(((Math.round(z/16)+512)&1023)<<10))*4
 let B=this.biome
 let u=r(),v=r(),w=r(),q=r()
 if(h>5&&B[k+1]>(.07+.91*w)*255)list.push(x,h,z,u,v,w,q,B[k]/255,1,B[k+2]/255)
 }
 g=new Float32Array(list);this.groves.set(key,g);return g
 }
 attachVegetation(data){
  const gl=this.gl,groups=[]
  const p=(this.vegetationProgram||(this.vegetationProgram=(()=>{
   let id=gl.createProgram()
   for(let [src,type] of [[vegetationV,gl.VERTEX_SHADER],[vegetationF,gl.FRAGMENT_SHADER]]){
    let shader=gl.createShader(type);gl.shaderSource(shader,shaderHead+src);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(id,shader);gl.deleteShader(shader)
   }
   gl.linkProgram(id);if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id))
   gl.useProgram(id);let out={id};for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){let name=gl.getActiveUniform(id,i).name;out[name]=gl.getUniformLocation(id,name)};['heightMap','biome','noiseMap','atlas'].forEach((name,i)=>{if(out[name])gl.uniform1i(out[name],i)});return out
  })()))
  for(const geometry of data.geometries){
   const vao=gl.createVertexArray();gl.bindVertexArray(vao)
   const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geometry),gl.STATIC_DRAW)
   const stride=9*4;for(const [loc,size,off] of [[0,3,0],[1,3,12],[2,3,24]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride,off)}
   const ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(Math.max(1,data.capacity)*5),gl.DYNAMIC_DRAW)
   gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,20,0);gl.vertexAttribDivisor(3,1)
   gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,1,gl.FLOAT,false,20,16);gl.vertexAttribDivisor(4,1)
   groups.push({vao,ib,vertexCount:geometry.length/9,instances:data.instances[groups.length],cover:groups.length===4,shadow:groups.length===5,scratch:new Float32Array(Math.max(1,data.capacity)*5)})
  }
  gl.bindVertexArray(null);this.vegetation={program:p,groups,range:data.range||270,stats:data.stats||{}}
 }
 drawVegetation(cam,s,w,h){
  const v=this.vegetation;if(!v)return
  const gl=this.gl,p=v.program,dir=cam.m[2],range=v.range,range2=range*range
  gl.useProgram(p.id);if(p.eye)gl.uniform3fv(p.eye,cam.o);if(p.view)gl.uniformMatrix3fv(p.view,false,cam.m.flat());if(p.screen)gl.uniform2f(p.screen,w,h);if(p.F)gl.uniform1f(p.F,cam.f*h);if(p.T)gl.uniform1f(p.T,s.time);if(p.jet)gl.uniform3fv(p.jet,s.isJet?s.o:[0,-10000,0]);if(p.model)gl.uniformMatrix3fv(p.model,false,s.m.flat())
  let total=0
  for(const group of v.groups){
   if(group.cover){if(cam.o[1]-ground(cam.o[0],cam.o[2])>35)continue;const cell=Math.floor(cam.o[0]/10)+','+Math.floor(cam.o[2]/10);if(group.cell!==cell){group.cell=cell;group.instances=AFVegetation.coverAt(cam.o[0],cam.o[2]);v.stats.cover=group.instances.length}}
   let n=0,src=group.instances,dst=group.scratch,groupRange=group.cover?70:range,groupRange2=groupRange*groupRange
   for(const q of src){
    const dx=q[0]-cam.o[0],dz=q[2]-cam.o[2],d2=dx*dx+dz*dz
    if(d2>groupRange2)continue
    if(dx*dir[0]+dz*dir[2]<-35)continue
    const k=n*5;dst[k]=q[0];dst[k+1]=q[1];dst[k+2]=q[2];dst[k+3]=q[3];dst[k+4]=q[4];n++
   }
   if(!n)continue
   if(p.vegetationKind)gl.uniform1f(p.vegetationKind,group.shadow?3:group.cover?2:1)
   if(group.shadow){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}gl.bindVertexArray(group.vao);gl.bindBuffer(gl.ARRAY_BUFFER,group.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,dst.subarray(0,n*5));gl.drawArraysInstanced(gl.TRIANGLES,0,group.vertexCount,n);if(group.shadow){gl.disable(gl.BLEND);gl.depthMask(true)}total+=n
  }
  gl.bindVertexArray(null);v.stats.visible=total;v.stats.lastRange=range
 }
 forest(cam,aspect){
 let gl=this.gl,D=this.treesData,count=0,[x,y,z]=cam.o,dir=cam.m[2],cs=Math.cos(Math.atan(Math.hypot(1,aspect)*.5/cam.f)+.03)
 if(y>3000)return
 if(this.groves.size>640)this.groves.clear()
 let midX=Math.floor(x/240),midZ=Math.floor(z/240)
 for(let a=midX-8;a<=midX+8;a++)for(let b=midZ-8;b<=midZ+8;b++){
 let dx=a*240+120-x,dz=b*240+120-z
 if(dx*dx+dz*dz>2000*2000)continue
 if(dx*dir[0]+dz*dir[2]+Math.max((850-y)*dir[1],-y*dir[1])+330<cs*Math.hypot(dx,dz))continue
 let g=this.grove(a,b)
 for(let j=0;j<g.length;j+=10){
 let px=g[j]-x,py=g[j+1]+12-y,pz=g[j+2]-z
 if((px*px+pz*pz<100*100 && y-ground(x,z)<45 && Math.abs(g[j])<850 && Math.abs(g[j+2])<650)||px*px+pz*pz>1820*1820||px*dir[0]+py*dir[1]+pz*dir[2]+25<cs*Math.sqrt(px*px+py*py+pz*pz))continue
 if(count>=D.length)break
 for(let l=0;l<10;l++)D[count+l]=D[count+l+10]=D[count+l+20]=D[count+l+30]=g[j+l]
 count+=40
 }}
 if(!count)return
 gl.bindVertexArray(this.vaTrees.id);gl.bindBuffer(gl.ARRAY_BUFFER,this.treeBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,count)
 gl.drawElements(gl.TRIANGLES,count/40*6,gl.UNSIGNED_INT,0)
 }
 draw(s,cam,fx){
 const gl=this.gl,w=gl.canvas.width,h=gl.canvas.height
 let view=cam.m.flat(),model=s.m.flat()
 let use=p=>{
 gl.useProgram(p.id)
 if(p.eye)gl.uniform3fv(p.eye,cam.o)
 if(p.view)gl.uniformMatrix3fv(p.view,false,view)
 if(p.model)gl.uniformMatrix3fv(p.model,false,model)
 if(p.screen)gl.uniform2f(p.screen,w,h)
 if(p.F)gl.uniform1f(p.F,cam.f*h)
 if(p.T)gl.uniform1f(p.T,s.time)
 if(p.jet)gl.uniform3fv(p.jet,s.isJet?s.o:[0,-10000,0])
 }
 gl.viewport(0,0,w,h);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT)
 gl.bindVertexArray(null);use(this.sky);gl.drawArrays(gl.TRIANGLES,0,3)
 use(this.land);gl.bindVertexArray(this.grid.id);
 let direction=cam.m[2],cs=Math.cos(Math.atan(Math.hypot(w/h,1)*.5/cam.f))
 let ox=Math.floor(cam.o[0]/256)*256-cam.o[0],oz=Math.floor(cam.o[2]/256)*256-cam.o[2]
 for(let P of this.patches){
 let x=P.x+ox,z=P.z+oz,y=-cam.o[1]
 if(x*direction[0]+z*direction[2]+(y+(direction[1]>0?1600:-500))*direction[1]+P.r*1.65<cs*Math.hypot(x,z))continue
 gl.drawElements(gl.TRIANGLES,3456,gl.UNSIGNED_SHORT,P.offset)
 }
 gl.bindVertexArray(null);use(this.water);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
 use(this.trees);this.forest(cam,w/h);gl.bindVertexArray(null)
 this.drawVegetation(cam,s,w,h)
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);use(this.clouds);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,144);gl.disable(gl.BLEND)
 if(cam.show){
 use(this.jet)
 gl.uniform3fv(this.jet.origin,s.o)
 for(let size of [.91,0]){
 gl.uniform1f(this.jet.outline,size)
 this.meshes.forEach((m,i)=>{if(!i||s.slots[i-1]<=0){gl.bindVertexArray(m.id);gl.drawArrays(gl.TRIANGLES,0,m.count)}})
 }}
 if(fx.shots.length){
 use(this.jet);gl.uniform1f(this.jet.outline,0)
 for(let m of fx.shots){
 let h=Math.atan2(m.dir[0],m.dir[2]),p=Math.asin(clamp(m.dir[1],-1,1)),basis=axes(h,p,m.bank)
 let origin=local(m.p,basis,this.mounts[m.slot].map(x=>-x))
 gl.uniformMatrix3fv(this.jet.model,false,basis.flat());gl.uniform3fv(this.jet.origin,origin)
 let missile=this.meshes[m.slot+1];gl.bindVertexArray(missile.id);gl.drawArrays(gl.TRIANGLES,0,missile.count)
 }}
 if(this.drawBattle)this.drawBattle(s,cam,use);
 this.renderFX(s,cam,fx,use)
 }
}
