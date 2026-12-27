// Validate shipped authored mesh partition and blend-compatible arm topology.
import{createRequire}from'node:module';import{writeFile}from'node:fs/promises';
const require=createRequire(import.meta.url),a=require('../dist/viewmodel-assets.js'),checks=[];
const check=(name,pass,data={})=>checks.push({name,pass,...data});
for(const [name,raw]of Object.entries({rifle:a.rifle,body:a.rifleBody,magazine:a.rifleMagazine,...Object.fromEntries(Object.entries(a.arms).flatMap(([name,p])=>Object.entries(p).map(([side,v])=>[name+side,v])))})){
 let normals=true;for(let i=0;i<raw.length;i+=9)if(Math.abs(Math.hypot(...raw.subarray(i+3,i+6))-1)>.001)normals=false;
 check(name+' finite triangles and normalized normals',raw.length%27===0&&raw.every(Number.isFinite)&&normals,{triangles:raw.length/27});
}
const triangles=v=>{let r=[];for(let i=0;i<v.length;i+=27)r.push(Array.from(v.subarray(i,i+27)).join(','));return r.sort()};
check('Magazine partition preserves all authored rifle triangles exactly',JSON.stringify(triangles(a.rifle))===JSON.stringify([...triangles(a.rifleBody),...triangles(a.rifleMagazine)].sort()),{magazineTriangles:a.rifleMagazine.length/27,bodyTriangles:a.rifleBody.length/27});
for(const side of ['left','right'])check(side+' pose arrays share blend topology',Object.values(a.arms).every(p=>p[side].length===a.arms.hip[side].length));
let displacement=0;for(let i=0;i<a.arms.hip.left.length;i+=9)displacement=Math.max(displacement,Math.hypot(...[0,1,2].map(k=>a.arms.hip.left[i+k]-a.arms.extract.left[i+k])));
check('Reload bends support arm rather than reusing idle pose',displacement>.2,{maximumVertexDisplacement:displacement});
const report={pass:checks.every(c=>c.pass),checks};await writeFile('artifacts/infantry/viewmodel-assets.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(!report.pass)process.exitCode=1;
