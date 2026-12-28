// Repeated real Canvas2D draws must preserve caller state and visible artwork.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.AF_URL||'http://127.0.0.1:8788');await page.waitForFunction(()=>AFGame?.ready,null,{timeout:90000});
 const results=await page.evaluate(()=>{
  const rows=[];
  for(const type of ['jeep','boat','tank'])for(const [width,height] of [[1000,680],[1280,680],[640,340]]){
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const c=canvas.getContext('2d',{willReadFrequently:true});
   c.translate(3,2);c.globalAlpha=.9;c.font='13px monospace';const expected=Array.from(c.getTransform().toFloat64Array());
   const state={type,speed:5,health:.8,throttle:.5,heading:1,time:2};let first,last;
   const sample=()=>{let hash=2166136261,opaque=0;const data=c.getImageData(0,0,width,height).data;for(let i=0;i<data.length;i++){hash=Math.imul(hash^data[i],16777619);if(i%4===3&&data[i])opaque++;}return{hash:hash>>>0,opaque}};
   for(let frame=0;frame<40;frame++){c.save();c.resetTransform();c.clearRect(0,0,width,height);c.restore();drawGroundCockpit(c,width,height,state);if(frame===0)first=sample();}
   last=sample();rows.push({type,width,height,expected,actual:Array.from(c.getTransform().toFloat64Array()),alpha:c.globalAlpha,font:c.font,first,last});
  }return rows;
 });
 for(const r of results){assert.deepEqual(r.actual,r.expected,`${r.type} must restore caller transform`);assert.equal(r.alpha,.9);assert.equal(r.font,'13px monospace');assert(r.first.opaque>100000,'authored interior must remain visibly drawn');assert.deepEqual(r.last,r.first,'repeated frames must retain identical artwork');}
 assert.deepEqual(errors,[]);console.log(JSON.stringify({pass:true,results,errors}));
}finally{await browser.close()}
