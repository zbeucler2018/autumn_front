import http from 'node:http';
import {stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'..'),port=Number(process.env.PORT||8787);
const types={'.txt':'text/plain; charset=utf-8','.gif':'image/gif','.webm':'video/webm','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.bin':'application/octet-stream','.wav':'audio/wav','.wasm':'application/wasm','.svg':'image/svg+xml'};
async function serve(req,res){
 try {
  const u=new URL(req.url,'http://localhost');let p=decodeURIComponent(u.pathname),base=root+'/dist';
  if(p.startsWith('/baseline/')){base=root+'/baseline/amber-skies';p=p.slice(9)}
  if(p.endsWith('/'))p+='index.html';
  const path=resolve(base,'.'+p);if(!path.startsWith(base+sep))throw Error('path');
  const info=await stat(path);if(!info.isFile())throw Error('file');
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;}
  const headers={'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
  let start=0,end=info.size-1,status=200;
  if(req.headers.range){
   const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
   if(!m||(!m[1]&&!m[2])){res.writeHead(416,{'Content-Range':`bytes */${info.size}`});res.end();return;}
   if(m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
   else start=Math.max(0,info.size-Number(m[2]));
   if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=info.size){res.writeHead(416,{'Content-Range':`bytes */${info.size}`});res.end();return;}
   status=206;headers['Content-Range']=`bytes ${start}-${end}/${info.size}`;
  }
  headers['Content-Length']=Math.max(0,end-start+1);res.writeHead(status,headers);
  if(req.method==='HEAD'||!info.size){res.end();return;}
  const stream=createReadStream(path,{start,end});stream.on('error',()=>res.destroy());stream.pipe(res);res.on('close',()=>stream.destroy());
 }catch{res.writeHead(404);res.end('Not found')}
}
let hosts=['127.0.0.1'];try{const ip=execFileSync('tailscale',['ip','-4'],{encoding:'utf8'}).trim();if(!process.env.AF_LOCAL_ONLY&&/^100\./.test(ip))hosts.push(ip)}catch{}
for(const host of hosts){const server=http.createServer(serve);server.on('error',e=>{console.error(e.message);process.exitCode=1});server.listen(port,host,()=>console.log(`Autumn Front: http://${host}:${port}`))}
