import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:false,args:['--no-sandbox','--use-gl=angle','--use-angle=gl']});
const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));let report;
try {
 await page.goto((process.env.AF_URL||'http://127.0.0.1:8787'));await page.waitForFunction(()=>AFGame.ready,{timeout:90000});
 report=await page.evaluate(()=>{
  const obs=AFMap.obstacles,points=[];let state=987654321;const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<12000;i++)points.push([-850+rand()*1700,-650+rand()*1300]);
  const old=(x,z)=>obs.some(o=>{const c=Math.cos(o.heading||0),s=Math.sin(o.heading||0),dx=x-o.x,dz=z-o.z;return Math.abs(c*dx-s*dz)<o.w/2+1&&Math.abs(s*dx+c*dz)<o.d/2+1;});
  let start=performance.now();const reference=points.map(([x,z])=>old(x,z));const linearMs=performance.now()-start;
  start=performance.now();const index=AFNavigation.createObstacleIndex(obs);const actual=points.map(([x,z])=>index.blockedAt(x,z,10));const indexedMs=performance.now()-start;
  const mismatches=actual.reduce((n,b,i)=>n+(b!==reference[i]),0);
  return {pass:mismatches===0,obstacles:obs.length,points:points.length,mismatches,linearMs,indexedMs,speedup:linearMs/Math.max(indexedMs,.01),indexedChecks:index.checks,buckets:index.bucketCount,navigation:{...AFNavigation.stats}};
 });report.errors=errors;
} catch(e){report={pass:false,error:e.stack,errors};}
await writeFile('artifacts/webgl/qa-navigation-map.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();if(!report.pass)process.exitCode=1;
