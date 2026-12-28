// Run the production building test with optional baseline navigation interception.
import {readFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';
let source=readFileSync(new URL('./buildings.mjs',import.meta.url),'utf8');
if(process.env.QA_BASELINE_NAV==='1'){const old=execFileSync('git',['show','626d8ab:dist/navigation.js'],{encoding:'utf8'});source=source.replace('await page.goto(',`await page.route('**/navigation.js',route=>route.fulfill({contentType:'application/javascript',body:${JSON.stringify(old)}}));await page.goto(`);}
execFileSync(process.execPath,['--input-type=module','-'],{input:source,stdio:['pipe','inherit','inherit'],env:process.env});
