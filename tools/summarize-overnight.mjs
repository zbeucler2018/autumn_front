// Curate measurements from local test artifacts without publishing machine logs.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const read=async name=>JSON.parse(await readFile(`artifacts/overnight/${name}.json`,'utf8'));
const matches=[];
for(const name of ['integrated-ground-64','integrated-air-ground-64','integrated-patrol-64','integrated-final-64']){
 const r=await read(name),last=r.samples.at(-1);
 matches.push({name,commit:r.commit,method:r.method,pass:r.pass,ended:r.ended,slots:r.count,wallSeconds:r.wallSeconds,simulationSeconds:last.time,tickets:last.tickets,activeByTeam:r.active,reinforcements:last.respawns,eliminations:r.result.roster.reduce((n,e)=>n+e.kills,0),soldierDeaths:r.result.roster.reduce((n,e)=>n+e.deaths,0),ownershipChanges:r.result.changes,aircraft:r.result.aircraftAI,groundVehicles:r.result.vehicleAI,restart:r.restart,timeline:name==='integrated-final-64'?r.samples.map(({time,tickets,owners,contested,alive,vehicles,squads,aircraftAI})=>({time,tickets,owners,contested,alive,vehicles,squads,aircraftAI})):undefined,remoteBoardings:r.result.remoteBoardings??null,ammoErrors:r.result.ammoErrors??null,errors:r.errors});
}
const performance=[];
for(const build of ['approved','development','approved-ground','development-ground']){
 const r=await read(`performance-${build}`);
 performance.push({build,commit:r.testedLabel,gpu:r.gpu,viewport:r.viewport,method:r.method,errors:r.errors,scenarios:r.results.map(s=>({name:s.name,slots:s.count,frames:s.frames,mean:s.mean,p50:s.p50,p95:s.p95,p99:s.p99,max:s.max,over20ms:s.over20ms,over33ms:s.over33ms,over50ms:s.over50ms,cpu:s.cpu,resolutions:[...new Set(s.samples.map(x=>x.resolution.join('×')))],activeNPCs:[Math.min(...s.samples.map(x=>x.activeNPCs)),Math.max(...s.samples.map(x=>x.activeNPCs))],heapBytes:[Math.min(...s.samples.map(x=>x.heap)),Math.max(...s.samples.map(x=>x.heap))],audioVoices:[Math.min(...s.samples.map(x=>x.audioVoices||0)),Math.max(...s.samples.map(x=>x.audioVoices||0))],mode:s.mode,playerVehicle:s.playerVehicle,camera:s.camera}))});
}
const suites=[];
for(const name of ['unit','browser','integration','controls'])suites.push(await read(`suite-${name}`));
await mkdir('dist/reports',{recursive:true});
await writeFile('dist/reports/overnight-validation.json',JSON.stringify({generated:new Date().toISOString(),matches,performance,suites,audioLifecycle:await read('audio-lifecycle-evidence'),limitations:['Approved-build negative audio counters reflect its duplicate-ended accounting bug, not literal active sound counts. Final development counters are validated within0–36.','CPU durations are inclusive; draw is CPU submission, not GPU execution.','Virtual gamepad and mobile WebKit checks are not physical MCON or iPhone tests.','Controlled footage discloses setup fixtures; only the real-time matches are autonomous without arranged targets.']},null,2));
console.log('Wrote curated overnight validation evidence.');
