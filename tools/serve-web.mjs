import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve(import.meta.dirname,'..'),port=Number(process.env.PORT||8787);
const types={'.txt':'text/plain; charset=utf-8','.gif':'image/gif','.webm':'video/webm','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.bin':'application/octet-stream','.wav':'audio/wav','.wasm':'application/wasm','.svg':'image/svg+xml'};
async function serve(req,res){try{const u=new URL(req.url,'http://localhost');let p=decodeURIComponent(u.pathname),base=root+'/dist';if(p.startsWith('/baseline/')){base=root+'/baseline/amber-skies';p=p.slice(9)}if(p.endsWith('/'))p+='index.html';const path=resolve(base,'.'+p);if(!path.startsWith(base+sep))throw Error('path');const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(data)}catch{res.writeHead(404);res.end('Not found')}}
let hosts=['127.0.0.1'];try{const ip=execFileSync('tailscale',['ip','-4'],{encoding:'utf8'}).trim();if(!process.env.AF_LOCAL_ONLY&&/^100\./.test(ip))hosts.push(ip)}catch{}
for(const host of hosts){const server=http.createServer(serve);server.on('error',e=>{console.error(e.message);process.exitCode=1});server.listen(port,host,()=>console.log(`Autumn Front: http://${host}:${port}`))}
