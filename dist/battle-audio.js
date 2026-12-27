/* Original procedural battle Foley. No soundtrack or sampled music. */
class BattleSound extends JetSound{
 constructor(){super();this.level=.6;this.stepAt=0;this.birdAt=0}
 init(){super.init();const c=this.ctx;this.ambient=c.createGain();this.ambient.gain.value=0;this.ambient.connect(this.master);const source=c.createBufferSource();source.buffer=this.noise;source.loop=true;const low=c.createBiquadFilter();low.type='lowpass';low.frequency.value=680;source.connect(low);low.connect(this.ambient);source.start();}
 ambience(state){if(!this.ctx)return;const t=this.ctx.currentTime,G=globalThis.AFGame;this.ambient.gain.setTargetAtTime(state.paused||state.isJet?0:.025+.012*Math.sin(t*.33),t,.4);if(!state.paused&&!G?.vehicle&&t>this.birdAt){this.birdAt=t+8+Math.random()*17;const o=this.ctx.createOscillator(),gain=this.ctx.createGain();o.type='sine';o.frequency.setValueAtTime(2300,t);o.frequency.exponentialRampToValueAtTime(3400,t+.065);o.frequency.exponentialRampToValueAtTime(1900,t+.15);gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.014,t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+.17);o.connect(gain);gain.connect(this.master);o.start(t);o.stop(t+.2);o.onended=()=>{o.disconnect();gain.disconnect()};}}

 setVolume(v){this.level=v;if(this.ctx)this.master.gain.setTargetAtTime(this.on?v:0,this.ctx.currentTime,.04)}
 update(state){if(!this.on)return;this.ambience(state);let g=globalThis.AFGame;if(state.isJet){super.update(state);this.master.gain.setTargetAtTime(this.level,this.ctx.currentTime,.1);return}const t=this.now=this.ctx.currentTime;this.paused=state.paused;this.master.gain.setTargetAtTime(state.paused?0:this.level,t,.08);if(state.paused)return;
 const v=g?.vehicle,sp=Math.abs(v?.speed||0),inside=g?.cameraMode===1;this.dome.frequency.setTargetAtTime(inside?3500:9000,t,.1);this.airframe.gain.setTargetAtTime(v?.alive?.8:0,t,.1);this.mix(this.rumble,55+sp*3,v?.type==='tank'?.65:.3);this.mix(this.exhaust,95+sp*8,.10+sp*.008);this.mix(this.fan,40+sp*4,.015);this.mix(this.compressor,60,.001);this.mix(this.wind,1100,.035);this.mix(this.reheat,100,0);this.mix(this.flame,100,0);
 if(!v&&g?.player?.alive&&g.player.speed>1&&g.player.grounded&&t>this.stepAt){this.stepAt=t+(g.player.speed>5?.25:.39);this.shot('bandpass',230,100,.15,.003,.09)}
 }
 gun(distance=0,heavy=false){if(!this.on||this.paused||this.ctx.state!=='running')return;const a=1/(1+distance/40);this.shot('bandpass',heavy?1700:2600,300,a*(heavy?1.4:.8),.001,.11);this.shot('lowpass',heavy?230:370,65,a*.5,.002,.22);this.shot('bandpass',900,220,a*.16,.035,.40,.05)}
 click(){if(this.on&&!this.paused)this.shot('bandpass',1700,500,.25,.002,.065)}
}
