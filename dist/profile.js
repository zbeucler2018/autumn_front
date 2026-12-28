/* Bounded inclusive CPU timings. RAF cadence and GPU duration are separate. */
(function(root){
 const limit=3600,samples=new Map();
 function record(name,ms){let a=samples.get(name);if(!a){a={values:new Float64Array(limit),count:0,total:0,max:0};samples.set(name,a);}a.values[a.count%limit]=ms;a.count++;a.total+=ms;a.max=Math.max(a.max,ms);}
 function wrap(owner,key,name=key){const original=owner?.[key];if(typeof original!=='function'||original._afProfile)return;const wrapped=function(...args){const start=performance.now();try{return original.apply(this,args);}finally{if(['play','deployment'].includes(root.AFGame?.mode))record(name,performance.now()-start);}};wrapped._afProfile=true;owner[key]=wrapped;}
 root.AFProfile={reset(){samples.clear();},report(){return Object.fromEntries([...samples].map(([name,a])=>{const s=Array.from(a.values.subarray(0,Math.min(a.count,limit))).sort((x,y)=>x-y);return [name,{count:a.count,sampled:s.length,total:a.total,mean:a.total/a.count,p50:s[Math.floor(s.length*.5)],p95:s[Math.floor(s.length*.95)],p99:s[Math.floor(s.length*.99)],max:a.max}];}));},install(){
  wrap(typeof sound!=='undefined'?sound:null,'update','audio.update');wrap(typeof fx!=='undefined'?fx:null,'update','effects.update');
  for(const name of ['updateAI','updateVehicles','updateObjectives','simStep','draw'])wrap(root,name);
  for(const [object,keys] of [['AFPhysics',['step','moveCharacter','raycast','sweepSphere']],['AFAwareness',['stepBot']],['AFNavigation',['findPath','nearest']],['AFVehicleAI',['update']],['AFEquipment',['update']],['AFBuildings',['update']],['AFDestruction',['update']],['AFAircraftAI',['update']]])for(const key of keys)wrap(root[object],key,object+'.'+key);
 }};root.AFProfile.install();
})(globalThis);
