// Chromium can deliver duplicate ended events for a scheduled source. A voice
// must release its budget and disconnect its graph exactly once.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const scope=vm.createContext({console,Math});scope.window=scope;
vm.runInContext(readFileSync('dist/audio.js','utf8')+'\n'+readFileSync('dist/battle-audio.js','utf8')+'\nglobalThis.BattleSoundTest=BattleSound;',scope);
for(const [name,Type,route] of [['fighter',scope.JetSound,null],['positioned battle',scope.BattleSoundTest,{distance:20,pan:.5,inside:false,occluded:false}]]){
 const sources=[];
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
 const node=()=>({gain:param(),frequency:param(),Q:param(),pan:param(),connect(){},disconnect(){this.disconnections=(this.disconnections||0)+1;}});
 const source=()=>{const n={...node(),start(){},stop(){}};sources.push(n);return n;};
 const sound=new Type();sound.ctx={currentTime:1,createGain:node,createBiquadFilter:node,createStereoPanner:node,createOscillator:source,createBufferSource:source};sound.master={};sound.dome={};sound.noise={duration:1};
 for(let i=0;i<40;i++)sound.shot(i%2?'sine':'bandpass',1000,100,.3,.001,.2,0,false,route);
 assert.equal(sources.length,36,name+' caps transient sources');assert.equal(sound.voices,36);
 sources[0].onended();sources[0].onended();assert.equal(sound.voices,35,name+' duplicate end must release one voice only');
 for(const n of sources.slice(1)){n.onended();n.onended();}
 assert.equal(sound.voices,0,name+' drains exactly to zero');assert(sources.every(n=>n.disconnections===1),name+' disconnects once');
 sound.shot('sine',1000,100,.3,.001,.2,0,false,route);assert.equal(sound.voices,1);sources.at(-1).onended();assert.equal(sound.voices,0);
}
console.log('PASS fighter/battle voice cap, duplicate-ended cleanup and budget reuse');
