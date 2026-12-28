// Verify the published report's local media/notices and responsive layout.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('artifacts/combined-arms',{recursive:true});
const b=await chromium.launch({headless:true,args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[],checks=[];
p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://127.0.0.1:8787/field-report.html');
const paths=await p.evaluate(()=>[...new Set([...document.querySelectorAll('[src],a[href]')].map(e=>e.getAttribute('src')||e.getAttribute('href')).filter(s=>s&&!s.startsWith('http')&&!s.startsWith('#')))]);
for(const path of paths){const r=await p.request.get(new URL(path,p.url()).href);checks.push({path,status:r.status(),pass:r.ok()});}
await p.screenshot({path:'artifacts/combined-arms/report-desktop.png'});
await p.setViewportSize({width:844,height:390});await p.screenshot({path:'artifacts/combined-arms/report-mobile.png'});
const layout=await p.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth}));
await b.close();const pass=checks.every(c=>c.pass)&&layout.content<=layout.width&&!errors.length;
await writeFile('artifacts/combined-arms/report-check.json',JSON.stringify({checks,layout,errors,pass},null,2));
console.log({resources:checks.length,layout,errors,pass});if(!pass)process.exitCode=1;
