import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,writeFile,mkdir} from 'node:fs/promises';

const context={globalThis:null};context.globalThis=context;
vm.runInNewContext(await readFile(new URL('../dist/economy.js',import.meta.url),'utf8'),context,{filename:'dist/economy.js'});
const E=context.AFEconomy;
const G={mode:'play',time:12,elapsed:12};
E.init(G,3);
assert.deepEqual([...G.tickets],[3,3]);
assert.equal(E.canRespawn(G,0),true);
assert.equal(E.chargeRespawn(G,0,'s4:deadAt12'),true,'first combat respawn costs one ticket');
assert.equal(E.chargeRespawn(G,0,'s4:deadAt12'),false,'same respawn cannot be double charged');
assert.deepEqual([...G.tickets],[2,3]);
assert.equal(G.respawns,1);
assert.equal(G.reinforcementLog.length,1);
assert.equal(E.chargeRespawn(G,0,'s4:deadAt13'),true,'a later death may spend a later ticket');
assert.equal(E.chargeRespawn(G,0,'s5:deadAt13'),true);
assert.equal(E.canRespawn(G,0),false,'zero tickets block further deployment');
assert.equal(E.chargeRespawn(G,0,'s6:deadAt14'),false);

const B={mode:'play',tickets:[20,20],elapsed:0};
E.bleed(B,10,[0,0,1]);
assert.equal(B.tickets[1],13.5,'two-versus-one control drains the losing team at the documented rate');
E.bleed(B,10,[0,0,0]);
assert.equal(B.tickets[1],0,'three-sector control uses the stronger bleed rate');
assert.deepEqual(JSON.parse(JSON.stringify(E.outcome(B,20,720))),{ended:true,winner:0,reason:'reinforcements'});

await mkdir('artifacts/overnight',{recursive:true});
await writeFile('artifacts/overnight/conquest-economy.json',JSON.stringify({pass:true,tickets:G.tickets,respawns:G.respawns,bleed:B.tickets,log:G.reinforcementLog},null,2));
console.log(JSON.stringify({pass:true,respawns:G.respawns,tickets:G.tickets,bleed:B.tickets}));
