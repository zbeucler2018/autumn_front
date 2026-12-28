import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const port=Number(process.env.AF_SERVER_TEST_PORT||8898),base=`http://127.0.0.1:${port}`;
const child=spawn(process.execPath,['tools/serve-web.mjs'],{env:{...process.env,PORT:String(port),AF_LOCAL_ONLY:'1'},stdio:['ignore','pipe','pipe']});
try{
 await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',c=>reject(Error(`server exited ${c}`)));});
 const path='/media/overnight-battle-audio.webm',bytes=await readFile('dist'+path);
 let r=await fetch(base+path,{headers:{Range:'bytes=10-29'}});assert.equal(r.status,206);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes.subarray(10,30));
 r=await fetch(base+path,{headers:{Range:'bytes=-20'}});assert.equal(r.status,206);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes.subarray(-20));
 r=await fetch(base+path,{headers:{Range:`bytes=${bytes.length}-`}});assert.equal(r.status,416);
 r=await fetch(base+path,{method:'HEAD'});assert.equal(r.status,200);assert.equal(Number(r.headers.get('content-length')),bytes.length);assert.equal((await r.arrayBuffer()).byteLength,0);
 r=await fetch(base+'/..%2fpackage.json');assert.equal(r.status,404);
 console.log('PASS media byte ranges, suffix ranges, invalid ranges, HEAD and traversal rejection');
}finally{child.kill();}
