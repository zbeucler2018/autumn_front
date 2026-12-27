// Build the Recast compatibility WASM package into a self-contained browser module.
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('dist/vendor',{recursive:true});
await build({stdin:{contents:"export {init, NavMeshQuery, Crowd} from 'recast-navigation';export {generateSoloNavMesh} from 'recast-navigation/generators';",resolveDir:process.cwd(),sourcefile:'navigation-entry.js'},bundle:true,format:'esm',platform:'browser',target:'es2022',outfile:'dist/vendor/navigation.mjs',minify:true,legalComments:'eof'});
