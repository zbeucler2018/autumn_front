// Run only after all other game browser captures/tests have closed.
import {chromium} from 'playwright';import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
if(process.env.AF_EXCLUSIVE_GPU!=='1')throw Error('Reserve the GPU and set AF_EXCLUSIVE_GPU=1 before benchmarking.');
await mkdir('artifacts/overnight',{recursive:true});
const browser=await chromium.launch({headless:false,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--enable-precise-memory-info']});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],results=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
try{
 // Replace only the test page's profiler response so both builds use identical
 // bounded instrumentation; the approved checkout/server files stay untouched.
 await page.route('**/profile.js',route=>route.fulfill({path:'dist/profile.js',contentType:'application/javascript'}));
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8788');await page.waitForFunction(()=>globalThis.AFGame?.ready,null,{timeout:90000});await page.bringToFront();
 // Older builds expose some adapters as lexical globals. Alias the same objects
 // for identical test-page instrumentation; no simulation behavior is replaced.
 await page.evaluate(()=>{if(typeof AFPhysics!=='undefined')globalThis.AFPhysics??=AFPhysics;if(typeof AFNavigation!=='undefined')globalThis.AFNavigation??=AFNavigation;if(typeof AFEquipment!=='undefined')globalThis.AFEquipment??=AFEquipment;});
 if(!await page.evaluate(()=>typeof globalThis.AFProfile?.install==='function'))await page.addScriptTag({path:'dist/profile.js'});
 await page.evaluate(()=>AFProfile.install());
 await page.click('#deployInfantry');await page.evaluate(async()=>{await sound.enable(true);await sound.ctx.resume();});
 const gpu=await page.evaluate(()=>{const gl=renderer.gl,e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)});
 const scenarios=process.env.AF_GROUND_VIEW==='1'?[{name:'ground-frontline-64',count:64,groundView:true}]:[{name:'conquest-24',count:24},{name:'conquest-32',count:32},{name:'conquest-64',count:64},{name:'fighter',count:24,jet:true}];
 const selected=process.env.AF_ONLY_SCENARIO?scenarios.filter(s=>s.name===process.env.AF_ONLY_SCENARIO):scenarios;if(!selected.length)throw Error('Unknown AF_ONLY_SCENARIO');
 for(const scenario of selected){
  await page.evaluate(scenario=>{AFGame.gameMode='conquest';setupMatch(scenario.count);deploy(scenario.jet?'jet':undefined);AFInput.controller=true;document.exitPointerLock?.();AFGame.mode='play';AFInput.clear();if(scenario.jet){const v=AFGame.vehicle;if(v?.type!=='jet')throw Error('Fighter fixture failed to deploy');v.y=1600;v.pitch=0;AFPhysics.setPosition(v.id,[v.x,v.y,v.z]);}if(!scenario.jet)openDeployment(true);if(scenario.groundView){const normalCamera=cameraStep;cameraStep=function(dt){normalCamera(dt);cam.o=[-25,ground(-25,40)+1.7,40];cam.m=axes(Math.atan2(25,20),0,0);cam.f=.67;s.focal=cam.f*glass.height;};}},scenario);
  // Conquest samples begin after the initial advance, during live fighting.
  await page.waitForTimeout(scenario.jet?10000:90000);if(scenario.jet&&!await page.evaluate(()=>AFGame.vehicle?.type==='jet'&&AFGame.vehicle.alive&&AFGame.mode==='play'))throw Error('Fighter lost before profiling');
  await page.evaluate(()=>{AFProfile.install();AFProfile.reset();AFGame.frameTimes=[];globalThis.perfOvernight={samples:[],timer:setInterval(()=>{const G=AFGame;perfOvernight.samples.push({time:G.elapsed,alive:G.entities.filter(e=>e.alive).length,activeNPCs:G.entities.filter(e=>!e.player&&e.alive).length,vehicles:G.vehicles.filter(v=>v.alive&&v.occupant).length,resolution:[world.width,world.height],heap:performance.memory?.usedJSHeapSize,audioVoices:sound.voices,audioState:sound.ctx?.state,playerVehicle:G.vehicle?.type,playerAlive:G.player.alive,mode:G.mode});},1000)};});
  await page.waitForTimeout(55000);
  const sample=await page.evaluate(()=>{clearInterval(perfOvernight.timer);const frames=AFGame.frameTimes.slice(),sorted=frames.slice().sort((a,b)=>a-b),n=frames.length,percentile=p=>sorted[Math.min(n-1,Math.floor(n*p))];return {frames:n,mean:frames.reduce((a,b)=>a+b,0)/n,p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:sorted.at(-1),over20ms:frames.filter(x=>x>20).length,over33ms:frames.filter(x=>x>33.334).length,over50ms:frames.filter(x=>x>50).length,cpu:AFProfile.report(),samples:perfOvernight.samples,mode:AFGame.mode,playerVehicle:AFGame.vehicle?.type,camera:{origin:cam.o.slice(),focal:cam.f},nav:{...AFNavigation.stats}};});
  if(scenario.jet&&sample.samples.some(s=>s.playerVehicle!=='jet'||!s.playerAlive||s.mode!=='play'))throw Error('Fighter sample contains non-flight frames');results.push({...scenario,...sample});await page.screenshot({path:`artifacts/overnight/perf-${scenario.name}.png`});console.log(JSON.stringify({scenario:scenario.name,p50:sample.p50,p95:sample.p95,p99:sample.p99,frames:sample.frames}));
 }
 const report={testedLabel:process.env.AF_BUILD_LABEL||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),gpu,viewport:[1280,800],method:'Exclusive headed Chromium real-time RAF. Identical profiler response supplied to both test pages; approved files unchanged. Audio enabled. Ninety-second Conquest warmup (ten seconds for flight), then55-second sample per scenario. Conquest spectator and player jet initialized at1600 m, level pitch, then unmodified normal flight simulation with neutral controls; every flight sample asserts a live occupied fighter. AF_GROUND_VIEW selects a separate64-slot camera-only observer at infantry eye height beside the central objective, without moving or protecting actors. No simulation acceleration. CPU timings are inclusive; draw is submission CPU, not GPU execution. Active/resolution/heap sampled each second. No physical mobile/controller benchmark.',errors,results};await writeFile(process.env.QA_REPORT||'artifacts/overnight/performance.json',JSON.stringify(report,null,2));if(errors.length||results.some(r=>r.frames<100||r.samples.some(s=>s.audioVoices<0||s.audioVoices>36)))process.exitCode=1;
}finally{await browser.close()}
