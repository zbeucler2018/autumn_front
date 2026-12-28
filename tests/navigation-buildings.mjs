// Run the existing assertions unchanged, omitting circular diagnostic metadata
// from its JSON report (parts link back to their obstacle).
import {readFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';
let source=readFileSync(new URL('./buildings.mjs',import.meta.url),'utf8').replaceAll('JSON.stringify({errors,...data},null,2)',"JSON.stringify({errors,...data},(key,value)=>key==='obstacle'||key==='part'?undefined:value,2)");
if(process.env.QA_BASELINE_NAV==='1'){const old=execFileSync('git',['show','626d8ab:dist/navigation.js'],{encoding:'utf8'});source=source.replace('await page.goto(',`await page.route('**/navigation.js',route=>route.fulfill({contentType:'application/javascript',body:${JSON.stringify(old)}}));await page.goto(`);}
execFileSync(process.execPath,['--input-type=module','-'],{input:source,stdio:['pipe','inherit','inherit'],env:process.env});
