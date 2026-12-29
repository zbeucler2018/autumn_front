// Each check is a separate process: failures cannot contaminate later fixtures.
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const suite=process.argv[2]||'unit';
const suites={
 unit:['jeep-mounted-gun','pistol-viewmodel-assets','blast-exposure','vehicle-drive-envelope','vehicle-spawn-settle','viewmodel-attachments','road-material','vehicle-seat-skin','vehicle-seat-transitions','vehicle-seat-pose-transition','navigation-thin-obstacles','navigation-probe','infantry-polish','infantry-quality','tactics-contract','dynamic-hazards','crew-reservations','respawn-authorization','equipment-review','audio-lifecycle','aircraft-patrol-geometry','audio-routing','server-media','aircraft-ai','dynamics-contract','destruction-transforms','infantry-feel','effect-anchors','flight-regression','profile-contract','combat-correctness','physics-probe','infantry-physics','ai-awareness','recognition','vehicle-perception','squad-allocation','conquest-ai','conquest-economy','equipment','infantry-assets','viewmodel-assets'],
 browser:['sandbox-memory','gameplay'],
 integration:['jeep-articulation-live','stabilization-live','dynamics-proving-ground','optic-gpu-contact-live','weapon-transition-live','battle-audio-live','playtesting-live','road-material-live','road-physics-live','interior-canvas-state','vehicle-hold-position','buildings','infantry-movement-live','infantry-movement-quality-live','tactics-live','conquest-cycle-vehicles','review14-browser','destruction-navigation','destruction-live','infantry-optics','infantry-course-live','vehicle-ai-dynamics','vehicle-cannon','aerial-impact'],
 controls:['controller-native','bf3-mcon','deployment-browser','input-layout'],
};
if(!suites[suite])throw Error('Unknown suite: '+suite);
for(const d of ['webgl','infantry','combined-arms','equipment','overnight'])await mkdir(`artifacts/${d}`,{recursive:true});
const results=[];
for(const name of suites[suite]){
 const started=performance.now(),output=[];
 const result=await new Promise(resolveResult=>{
  const child=spawn(process.execPath,[`tests/${name}.mjs`],{cwd:resolve(import.meta.dirname,'..'),env:process.env,stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',x=>output.push(x.toString()));child.stderr.on('data',x=>output.push(x.toString()));
  const timer=setTimeout(()=>child.kill('SIGTERM'),suite==='unit'?120000:600000);
  child.on('error',e=>output.push(e.stack));child.on('close',(code,signal)=>{clearTimeout(timer);resolveResult({name,pass:code===0,code,signal,seconds:+((performance.now()-started)/1000).toFixed(2)})});
 });
 await writeFile(`artifacts/overnight/${name}.log`,output.join(''));results.push(result);console.log(`${result.pass?'PASS':'FAIL'} ${name} (${result.seconds}s)`);if(!result.pass)console.error(output.join('').slice(-5000));
}
await writeFile(`artifacts/overnight/suite-${suite}.json`,JSON.stringify({date:new Date().toISOString(),suite,results},null,2));
if(results.some(r=>!r.pass))process.exitCode=1;
