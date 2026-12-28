import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:process.env.QA_HEADLESS==='1',args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1440,height:900}}),checks=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{globalThis.testPad={connected:true,index:0,id:'OHSNAP MCON I',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[testPad]});
const button=async(i,value)=>page.evaluate(({i,value})=>Object.assign(testPad.buttons[i],{pressed:value>.3,value}),{i,value});
const press=async(i,ms=180)=>{await button(i,1);await page.waitForTimeout(ms);await button(i,0);await page.waitForTimeout(160)};
const check=async(name,fn)=>{const pass=await page.evaluate(fn);checks.push({name,pass});if(!pass)throw Error(name)};
try{
 await page.goto((process.env.AF_URL||'http://127.0.0.1:8787'));await page.waitForFunction(()=>AFGame?.ready,{timeout:90000});await press(8);for(let i=0;i<20&&await page.evaluate(()=>AFInput.menuFocus?.id!=='gameMode');i++)await press(12);await press(15);await press(9);
 await check('MCON sandbox deployment and dual button labels',()=>AFGame.mode==='play'&&AFGame.gameMode==='sandbox'&&AFInput.label('rb')==='RB/R1');
 await press(7);await check('R2 does not fire infantry weapon',()=>AFGame.player.ammo===30);
 await press(5,320);await check('R1 fires infantry weapon',()=>AFGame.player.ammo<30);
 await button(4,1);await page.waitForTimeout(350);await check('L1 aims down sights',()=>AFGame.ads>.9);await button(4,0);
 await press(2);await check('Square starts reload',()=>AFGame.player.reload>0);await page.waitForTimeout(3000);await check('Square reload completes',()=>AFGame.player.ammo===30);
 await press(3);await check('Triangle selects sidearm',()=>AFGame.player.weapon==='pistol');await press(3);await check('Triangle restores selected primary',()=>AFGame.player.weapon===AFGame.loadout);
 await page.evaluate(()=>testPad.axes[1]=-1);await press(10);await check('L3 click keeps sprint active after release',()=>AFInput.keys.PadSprint&&AFGame.player.speed>6);await page.evaluate(()=>testPad.axes[1]=0);await page.waitForTimeout(200);await check('Stopping cancels sprint',()=>!AFInput.keys.PadSprint);
 await press(11);await check('R3 crouches',()=>AFGame.player.crouch);await press(11);await check('R3 stands',()=>!AFGame.player.crouch);
 // Positioning fixtures isolate vehicle controls from travel and combat.
 await page.evaluate(()=>{const v=AFGame.vehicles.find(v=>v.type==='jeep');AFGame.player.x=v.x+3;AFGame.player.y=v.y+1;AFGame.player.z=v.z;AFPhysics.setPosition(AFGame.player.id,[v.x+3,v.y+1,v.z])});await press(1);await check('Circle enters nearby jeep',()=>AFGame.vehicle?.type==='jeep');
 await page.evaluate(()=>testPad.axes[1]=-1);await page.waitForTimeout(300);await check('Left stick forward no longer accelerates jeep',()=>AFGame.vehicle.throttle===0&&AFPhysics.actors.get(AFGame.vehicle.id).controls.throttle===0);await page.evaluate(()=>testPad.axes[1]=0);
 await button(7,.65);await page.waitForTimeout(1800);await check('Analog R2 accelerates jeep without firing',()=>AFGame.vehicle.throttle>.6&&AFGame.vehicle.speed>.8&&AFGame.vehicle.fireAt===0);await button(7,0);
 await button(6,1);await page.waitForTimeout(2600);await check('L2 brakes then reverses jeep',()=>AFGame.vehicle.speed<0);await button(6,0);
 await press(4);await check('L1 fires vehicle weapon',()=>AFGame.vehicle.fireAt>0);await press(11);await check('R3 changes vehicle camera',()=>AFGame.cameraMode===1);await press(1);await check('Circle exits vehicle',()=>!AFGame.vehicle);
 await page.evaluate(()=>deploy('jet'));
 await page.evaluate(()=>{testPad.axes[2]=.7;testPad.axes[3]=.6});await page.waitForTimeout(400);await check('Right stick banks and pull-back climbs',()=>AFGame.vehicle.roll>.1&&AFGame.vehicle.pitch>.05);await page.evaluate(()=>testPad.axes[2]=testPad.axes[3]=0);
 await button(7,1);await page.waitForTimeout(500);await check('R2 increases jet throttle without firing',()=>AFGame.vehicle.throttle>.9&&AFGame.vehicle.ammo===4);await button(7,0);
 await button(6,1);await page.waitForTimeout(600);await check('L2 decreases jet throttle',()=>AFGame.vehicle.throttle<.85);await button(6,0);
 await page.evaluate(()=>testPad.axes[0]=.8);await page.waitForTimeout(100);await check('Left stick supplies yaw rather than bank',()=>AFInput.pad.lookX>.6&&AFInput.pad.x===0);await page.evaluate(()=>testPad.axes[0]=0);
 await press(10);await check('L3 toggles afterburner on',()=>AFGame.vehicle.burn);await press(10);await check('L3 toggles afterburner off',()=>!AFGame.vehicle.burn);
 await press(4);await check('L1 launches missile',()=>AFGame.vehicle.ammo<4);await press(11);await check('R3 switches cockpit',()=>AFGame.cameraMode===1);await press(1);await check('Circle ejects with parachute',()=>!AFGame.vehicle&&AFGame.player.parachute);
 await press(9);await check('Manual shows BF3 profile and functional class kit',()=>document.querySelector('#controllerManual').textContent.includes('BF3 PS3 DEFAULT')&&document.querySelector('#controllerManual').textContent.includes('D-pad left: class kit')&&document.querySelector('#controllerManual').textContent.includes('D-pad up: engineer rocket'));
 await page.screenshot({path:'artifacts/webgl/bf3-mcon-menu.png'});
}catch(e){errors.push(e.message);process.exitCode=1}finally{await writeFile('artifacts/webgl/bf3-mcon.json',JSON.stringify({method:'Emulated standard-mapped OHSNAP MCON I; fixture positions only for vehicle entry and airborne deployment; physical MCON untested',checks,errors},null,2));console.log({checks,errors});await browser.close()}
