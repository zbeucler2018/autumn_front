import {execFileSync} from 'node:child_process';
import './build-navigation.mjs';
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
await mkdir(root+'/dist/vendor',{recursive:true});
await copyFile(root+'/node_modules/gl-matrix/gl-matrix-min.js',root+'/dist/vendor/gl-matrix-min.js');
await copyFile(root+'/node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs',root+'/dist/vendor/rapier.mjs');
await copyFile(root+'/node_modules/@dimforge/rapier3d-compat/LICENSE',root+'/dist/vendor/RAPIER-LICENSE');
for(const [source,target] of [['recast-navigation/LICENSE','RECAST-JS-LICENSE'],['@recast-navigation/wasm/LICENSE','RECAST-WASM-LICENSE'],['gl-matrix/LICENSE.md','GL-MATRIX-LICENSE']])await copyFile(root+'/node_modules/'+source,root+'/dist/vendor/'+target);
let commit='source-archive';try{commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{}
await writeFile(root+'/dist/build.json',JSON.stringify({name:'Autumn Front',version:JSON.parse(await readFile(root+'/package.json','utf8')).version,built:new Date().toISOString(),commit}));
console.log('Built self-contained dist/ (no CDN runtime dependencies).');
