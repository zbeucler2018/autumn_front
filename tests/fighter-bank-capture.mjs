import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('artifacts/combined-arms',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1200,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
const state=()=>page.evaluate(()=>({roll:AFGame.vehicle?.roll,alive:AFGame.vehicle?.alive,camera:AFGame.cameraMode,ammo:AFGame.vehicle?.ammo,throttle:AFGame.vehicle?.throttle,x:AFGame.vehicle?.x,y:AFGame.vehicle?.y,z:AFGame.vehicle?.z,mode:AFGame.mode}));
let initial,banked,final;
try{
await page.goto((process.env.AF_URL||'http://127.0.0.1:8787'));await page.waitForFunction(()=>globalThis.AFGame?.ready,{timeout:90000});
await page.selectOption('#gameMode','sandbox');await page.locator('#deploy [data-vehicle="jet"]').click();await page.waitForTimeout(100);initial=await state();
await page.keyboard.press('c');await page.keyboard.down('t');await page.keyboard.down('d');await page.waitForTimeout(320);banked=await state();
await page.screenshot({path:'dist/media/combined-fighter-banked.png'});
await page.mouse.down();await page.waitForTimeout(100);await page.mouse.up();await page.keyboard.up('d');await page.keyboard.up('t');await page.waitForTimeout(80);final=await state();
assert(initial.alive&&initial.ammo===4,'airborne deployment');assert(banked.alive&&banked.camera===1&&Math.abs(banked.roll)>.25,'normal D produces visible cockpit bank');assert(final.alive&&final.ammo<initial.ammo,'normal mouse launches missile');assert(final.throttle>initial.throttle,'normal T increases throttle');assert.equal(errors.length,0);
}finally{await browser.close();await writeFile('artifacts/combined-arms/fighter-bank.json',JSON.stringify({method:'Native sandbox and fighter deployment buttons; normal C cockpit, held D bank/T throttle and mouse missile. Screenshot taken while bank input is held. No aircraft position, attitude, aim or health overrides.',initial,banked,final,errors},null,2));}
console.log({initial,banked,final,errors});
