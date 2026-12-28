// Publication guardrails, not an automated substitute for reviewing new licenses.
import {readFile,stat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const required=['CREDITS.md','docs/webgl/DEPENDENCIES.md','docs/webgl/INFANTRY-SOURCES.md','dist/vendor/RAPIER-LICENSE','dist/vendor/GL-MATRIX-LICENSE','dist/vendor/YUKA-LICENSE','dist/vendor/RECAST-JS-LICENSE','dist/vendor/RECAST-WASM-LICENSE','dist/vendor/RECAST-UPSTREAM-LICENSE','dist/licenses/QUATERNIUS-LICENSE.txt','dist/licenses/ZSKY-LICENSE.txt'];
for(const path of required)assert((await readFile(path,'utf8')).trim().length>80,'Missing attribution: '+path);
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
for(const path of files){
 assert(!/^(preservation|node_modules|\.cache|\.tools|artifacts)\//.test(path),'Private/generated file tracked: '+path);
 assert(!/\.(bundle|pem|key)$/.test(path),'Backup or key tracked: '+path);
 const size=(await stat(path)).size;assert(size<50*1024*1024,'Oversized tracked artifact: '+path);
 if(size<2*1024*1024&&/\.(js|mjs|json|md|html|yml|sh|txt)$/.test(path)){
  const text=await readFile(path,'utf8');
  assert(!/-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/.test(text),'Private key content in '+path);
  assert(!/gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}/.test(text),'Credential pattern in '+path);
 }
}
console.log(JSON.stringify({pass:true,trackedFiles:files.length,requiredNotices:required.length,note:'New third-party assets still require human source/license review.'}));
