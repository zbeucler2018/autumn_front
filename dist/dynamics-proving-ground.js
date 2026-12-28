/* Native suspension inspection and explicit manual recovery.
 * This panel is diagnostic; it does not simulate a separate proving map. */
(function(root){'use strict';
 let panel,status;
 const vehicle=()=>root.AFGame?.vehicle&&root.AFPhysics?.actors.get(root.AFGame.vehicle.id)?.dynamic?root.AFGame.vehicle:null;
 const measure=v=>{if(!v)return null;const p=root.AFPhysics.dynamicSnapshot(v.id);return {id:v.id,type:v.type,x:v.x,y:v.y,z:v.z,heading:v.heading,pitch:v.pitch,roll:v.roll,speed:v.speed,grounded:v.grounded,wheels:v.suspension||p?.wheels||[],penetration:Math.max(0,ground(v.x,v.z)-v.y)};};
 function ground(x,z){return typeof root.ground==='function'?root.ground(x,z):0;}
 function report(v){if(!status)return;const m=measure(v);if(!m){status.textContent='Enter the jeep or tank to inspect suspension.';return;}status.textContent=`${m.type.toUpperCase()}  speed ${Math.round(Math.abs(m.speed)*3.6)} km/h  pitch ${m.pitch.toFixed(2)}  roll ${m.roll.toFixed(2)}  ${m.grounded?'CONTACT':'AIRBORNE'}`;}
 function close(){if(panel){panel.remove();panel=null;status=null;}}
 function recover(){const v=vehicle();if(!v)return report(null);const before=measure(v);const after=root.AFPhysics.recoverVehicle(v.id);report(v);if(status)status.textContent=`RECOVERED  ${before?.roll.toFixed(2)} → ${after?.roll.toFixed(2)} roll  clearance ${after?.grounded?'contact':'settling'}`;}
 function update(){if(panel)report(vehicle());}
 function open(){if(panel){report(vehicle());return;}panel=document.createElement('div');panel.id='vehicleProvingGround';panel.className='panel';panel.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:120;min-width:320px;background:#182235f2;color:#ffe7b7;padding:18px;font:13px monospace;box-shadow:0 12px 40px #0008';panel.innerHTML='<b>SUSPENSION DIAGNOSTICS</b><p>Wheel contact, chassis attitude and manual recovery.</p><div class="provingStatus"></div><div style="display:flex;gap:8px;margin-top:12px"><button data-prove="start">RESUME DRIVING</button><button data-prove="recover">RECOVER</button><button data-prove="close">CLOSE</button></div>';document.body.append(panel);status=panel.querySelector('.provingStatus');panel.querySelector('[data-prove=start]').onclick=()=>{close();if(root.AFGame?.mode==='paused')root.pause();};panel.querySelector('[data-prove=recover]').onclick=recover;panel.querySelector('[data-prove=close]').onclick=close;report(vehicle());}
 root.AFProvingGround={open,close,recover,update,measure};
})(globalThis);
