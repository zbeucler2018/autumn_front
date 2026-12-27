import './build-navigation.mjs';
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
await mkdir(root+'/dist/vendor',{recursive:true});
await copyFile(root+'/node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs',root+'/dist/vendor/rapier.mjs');
await copyFile(root+'/node_modules/@dimforge/rapier3d-compat/LICENSE',root+'/dist/vendor/RAPIER-LICENSE');
await writeFile(root+'/dist/build.json',JSON.stringify({name:'Autumn Front',version:JSON.parse(await readFile(root+'/package.json','utf8')).version,built:new Date().toISOString()}));
console.log('Built self-contained dist/ (no CDN runtime dependencies).');
