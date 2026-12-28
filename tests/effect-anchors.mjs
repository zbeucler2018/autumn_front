import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const c=vm.createContext({Renderer:function(){},Math,sin:Math.sin,cos:Math.cos,ground:()=>10,s:{x:0,y:100,z:0},sound:{effect(){}}});vm.runInContext(readFileSync('dist/fx.js','utf8')+'\nglobalThis.TestEffects=Effects;',c);
const fx=new c.TestEffects();fx.impact(2,3,.2,200);assert.equal(fx.blast[0].p[1],200);assert.equal(fx.blast[0].airborne,true);assert.equal(fx.blast[0].water,false);assert(fx.dust.every(d=>d.p[1]===200));
fx.impact(2,3,.2);assert.equal(fx.blast[1].p[1],11);assert.equal(fx.blast[1].airborne,false);
c.ground=()=>-20;fx.impact(2,3,.2,100);assert.equal(fx.blast[2].water,false);fx.impact(2,3,.2,0);assert.equal(fx.blast[3].water,true);assert.equal(fx.blast[3].p[1],1);console.log('PASS airborne explosions retain impact height; surface/water effects preserved');
