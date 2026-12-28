/* Ground vehicle interior.  Canvas coordinates are derived from the current
 * viewport, so the same art works in the Jeep, tank, and patrol boat seats. */
'use strict';
(function(){
  const tau=Math.PI*2, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const ink='#070b12', shell='#202936', edge='#65727a', pale='#d8d7c5', amber='#ffb24f', mint='#8fe6bf', red='#e65b4d';
  function line(c,col,w,...p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
  function poly(c,col,...p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=col;c.fill()}
  function box(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function circle(c,x,y,r,col,stroke=0){c.beginPath();c.arc(x,y,r,0,tau);if(stroke){c.strokeStyle=col;c.lineWidth=stroke;c.stroke()}else{c.fillStyle=col;c.fill()}}
  function text(c,s,x,y,size,col=pale){c.font=`700 ${size}px "Courier New",monospace`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y)}
  function screw(c,x,y,r=3){circle(c,x,y+1,r+1,ink);circle(c,x,y,r,'#727b7e');line(c,ink,1,x-r*.62,y-r*.62,x+r*.62,y+r*.62)}
  function gauge(c,x,y,r,label,value,min,max,col=amber){
    circle(c,x,y,r+6,ink);circle(c,x,y,r+3,'#4b555b');circle(c,x,y,r,'#0b1119');circle(c,x-1,y-1,r-2,'#78817d',1);circle(c,x+1,y+2,r-4,'#020710',2);for(let a of[-2.35,-.78,.78,2.35])screw(c,x+Math.cos(a)*(r+3),y+Math.sin(a)*(r+3),2);
    for(let i=0;i<=10;i++){const a=(-2.35+i*.47), danger=i>8;line(c,danger?red:pale,danger?2:1.3,x+Math.cos(a)*(r-8),y+Math.sin(a)*(r-8),x+Math.cos(a)*(r-3),y+Math.sin(a)*(r-3));if(i%2===0)text(c,String(Math.round(min+(max-min)*i/10)),x+Math.cos(a)*(r-21),y+Math.sin(a)*(r-21),7,'#a7afa8');}
    const f=clamp((value-min)/(max-min)); const a=-2.35+f*4.7;
    line(c,ink,5,x,y,x+Math.cos(a)*(r-12),y+Math.sin(a)*(r-12));line(c,col,2,x,y,x+Math.cos(a)*(r-12),y+Math.sin(a)*(r-12));circle(c,x,y,4,'#9aa1a1');circle(c,x,y,2,ink);
    text(c,label,x,y+r*.48,Math.max(9,r*.19),pale);text(c,String(Math.round(value)).padStart(3,'0'),x,y-r*.25,Math.max(10,r*.22),col);
  }
  function windshield(c,x,y,w,h,state){
    // The world canvas is rendered underneath this HUD canvas.  Keep the
    // glazing to a very light tint so the actual terrain, vehicles, and sky
    // remain visible through the three panes.  The old opaque gradient made
    // the cockpit read like a painted backdrop and hid the driving scene.
    const g=c.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,state.type==='boat'?'rgba(49,93,107,.035)':'rgba(83,108,117,.035)');
    g.addColorStop(.48,'rgba(155,158,136,.055)');
    g.addColorStop(1,'rgba(109,86,60,.045)');
    box(c,x,y,w,h,g);
    const t=state.time||0;
    for(let i=0;i<6;i++){const px=x+((i*97+t*12)%w), py=y+16+(i*23%Math.max(20,h*.6));circle(c,px,py,18+i*4,'rgba(222,221,185,.12)');}
    line(c,'rgba(239,212,156,.75)',2,x,y+h*.65,x+w,y+h*.58);
    line(c,'rgba(31,40,43,.45)',7,x,y+h*.78,x+w,y+h*.7);
  }
  function boatHelm(c,state,heading){
    // A low marine brow and a binnacle make the patrol boat read as a helm,
    // while the glazing stays open to the rendered water and shoreline.
    line(c,'#273f47',7,105,326,220,306,780,306,895,326);
    line(c,'#8ca59b',2,109,321,220,301,780,301,891,321);
    box(c,420,82,160,54,'rgba(7,24,31,.72)');line(c,'#5b8c8a',2,420,82,580,82,580,136,420,136,420,82);
    text(c,'NAV / SEA',500,97,12,mint);text(c,`${String(Math.round(heading*180/Math.PI)%360).padStart(3,'0')}°`,500,116,21,pale);
    for(const [label,a] of [['N',-Math.PI/2],['E',0],['S',Math.PI/2],['W',Math.PI]])text(c,label,500+Math.cos(a)*55,109+Math.sin(a)*17,9,amber);
    for(const x of [126,874]){line(c,'#78949a',3,x,86,x+(x<500?35:-35),315);line(c,'#263c44',8,x+2,86,x+(x<500?37:-37),315);}
  }
  function tankPeriscope(c,state){
    // Split armor leaves a wide central aperture aligned with the magnified
    // barrel ray. The old pillars consumed too much of the useful view and
    // read as flat black wedges, so these retain the armored silhouette while
    // adding restrained cool panel seams and fasteners.
    poly(c,'#111b24',0,0,180,0,250,424,0,455);
    poly(c,'#111b24',1000,0,820,0,750,424,1000,455);
    line(c,'#756c61',3,180,0,250,424);line(c,'#756c61',3,820,0,750,424);
    line(c,'#2f3b45',2,118,0,188,420);line(c,'#2f3b45',2,882,0,812,420);
    line(c,'#3c4a52',2,45,112,163,94,224,350);line(c,'#3c4a52',2,955,112,837,94,776,350);
    for(const [sx,sy] of [[78,92],[150,190],[212,292],[922,92],[850,190],[788,292]])screw(c,sx,sy,3);
    box(c,286,214,428,202,'rgba(7,12,16,.16)');
    // Recessed machined sight bezel: stepped rails and corner bolts frame the
    // optic without covering the actual WebGL view or center reticle.
    line(c,'#6f7d80',3,286,214,714,214,714,416,286,416,286,214);
    line(c,'#b29b7d',4,298,226,702,226,702,404,298,404,298,226);
    line(c,'#303e47',2,312,239,688,239,688,391,312,391,312,239);
    line(c,'#89918a',2,312,239,312,391);line(c,'#89918a',2,688,239,688,391);
    for(const [sx,sy] of [[306,222],[694,222],[306,408],[694,408],[326,247],[674,247]])screw(c,sx,sy,3);
    // Central optical reticle: its center is the canvas center, matching the
    // barrel basis returned by AFVehicleView.camera.
    line(c,'#8fe6bf',2,420,340,580,340);line(c,'#8fe6bf',2,500,260,500,420);circle(c,500,340,5,'#ffb24f');
    for(const dx of [-64,-44,-24,24,44,64])line(c,'#d8d7c5',1,500+dx,336,500+dx,344);
    for(const dy of [-64,-44,-24,24,44,64])line(c,'#d8d7c5',1,496,340+dy,504,340+dy);
    text(c,'GUNNER OPTIC  //  CANNON',500,410,9,amber);
    const turretDeg=((Number(state.turretYaw)||Number(state.aiYaw)||0)*180/Math.PI);
    text(c,`TURRET ${turretDeg>=0?'+':''}${Math.round(turretDeg)}°`,500,176,10,mint);
  }
  function tankGunnerConsole(c,state,heading){
    const health=clamp(Number(state.health??1)),speed=Math.abs(Number(state.speed)||0)*3.6;
    poly(c,'#111923',0,440,112,414,888,414,1000,440,1000,680,0,680);
    line(c,'#78695e',4,0,440,112,414,888,414,1000,440);
    line(c,'#394650',2,120,456,880,456);line(c,'#0a1118',2,120,654,880,654);
    for(const [sx,sy] of [[118,447],[882,447],[118,650],[882,650]])screw(c,sx,sy,3);
    gauge(c,170,520,66,'KM/H',speed,0,80,mint);gauge(c,330,520,66,'HDG',((heading*180/Math.PI)%360+360)%360,0,360,amber);gauge(c,830,520,66,'HULL',health*100,0,100,health<.3?red:mint);
    box(c,430,460,140,115,'#29343d');box(c,440,470,120,96,'#10171e');
    text(c,'CANNON CHAMBER',500,486,10,amber);text(c,state.cooldown>0?'LOADING':'READY',500,522,25,state.cooldown>0?amber:'#8fe6bf');
    text(c,'UNLIMITED RESERVE',500,551,9,mint);
    text(c,`TRV ${(Number(state.turretYaw)||Number(state.aiYaw)||0)*180/Math.PI>=0?'+':''}${Math.round((Number(state.turretYaw)||Number(state.aiYaw)||0)*180/Math.PI)}°`,500,594,10,pale);
    // Compact turret/hull orientation repeater and guarded warning lamps use
    // the empty right console bay without narrowing the sight aperture.
    box(c,592,470,170,104,'#18232c');line(c,'#66757a',2,592,470,762,470,762,574,592,574,592,470);
    text(c,'TURRET / HULL',677,483,9,mint);text(c,'TRV',625,548,8,pale);text(c,'HDG',730,548,8,pale);
    circle(c,677,523,23,'#0b121a');circle(c,677,523,18,'#26343d',1);
    poly(c,'#52636b',665,516,689,516,693,526,687,539,667,539,661,526,665,516);
    line(c,'#9eb1ad',1,677,514,677,536);
    line(c,amber,2,677,523,677+Math.sin((Number(state.turretYaw)||Number(state.aiYaw)||0))*15,523-Math.cos((Number(state.turretYaw)||Number(state.aiYaw)||0))*15);circle(c,677,523,3,amber);
    for(const [x,label,on,col] of [[612,'ARM',health>.3,mint],[650,'DAMAGE',health>.2,amber],[704,'READY',state.cooldown<=0,mint],[742,'WARN',health<.3,red]]){circle(c,x,559,5,on?col:'#343c40');text(c,label,x,568,6,pale)}
    for(const sx of [40,960])for(let sy=470;sy<635;sy+=35)screw(c,sx,sy,4);
    for(let sx=240;sx<760;sx+=72)screw(c,sx,640,3);
  }
  function drawGroundCockpit(ctx,w,h,state={}){
    const s=Math.max(.45,Math.min(w/1000,h/680)), W=1000*s,H=680*s, x=(w-W)/2,y=(h-H)/2;
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);const c=ctx;
    // Do not paint a full-screen backing plate: this canvas is composited
    // above the WebGL world and must leave the windshield open.
    // Three broad windshield panes and armored mullions.
    windshield(c,92,44,816,365,state);
    const heading=((state.heading||0)%tau+tau)%tau;
    if(state.type==='boat')boatHelm(c,state,heading);
    if(state.type==='tank'){
      tankPeriscope(c,state);tankGunnerConsole(c,state,heading);
      ctx.restore();return;
    }
    poly(c,'#111923',0,0,78,0,92,44,92,409,0,455);
    poly(c,'#111923',1000,0,922,0,908,44,908,409,1000,455);
    if(state.type!=='tank'){box(c,592,40,18,375,'#141b24');box(c,595,48,3,355,'#45515b');}
    line(c,'#8b7564',3,90,44,592,40);line(c,'#8b7564',3,610,40,910,44);
    for(const [sx,sy] of [[88,55],[912,55],[88,404],[912,404],[594,43],[608,43]])screw(c,sx,sy,4);
    // A moving sightline and windshield wipers make the scene feel attached to
    // the vehicle state while leaving the terrain renderer visible behind it.
    line(c,'rgba(143,230,191,.8)',2,420,245,500,245,580,245);text(c,`${String(Math.round(heading*180/Math.PI)%360).padStart(3,'0')}°`,500,270,16,mint);
    const wipe=Math.sin((state.time||0)*.7)*.28;line(c,'#26313a',8,485,399,250+wipe*120,303);line(c,'#26313a',8,515,399,750-wipe*120,303);
    // Lower dashboard keeps the forward horizon and weapon sight unobstructed.
    ctx.save();ctx.translate(0,75);
    // Glare shield and instrument bench.
    poly(c,'#151d27',0,345,112,318,888,318,1000,345,1000,680,0,680);
    for(let i=0;i<700;i++){let px=(i*83.13)%1000,py=365+(i*43.79)%267;box(c,px,py,1+(i%3),1,i%2?'#303946':'#101923');}line(c,'#78695e',4,0,346,112,319,888,319,1000,346);line(c,'#394550',3,0,360,1000,360);
    const speed=Math.abs(Number(state.speed)||0)*3.6, health=clamp(Number(state.health??1)), throttle=clamp(Number(state.throttle)||0);
    gauge(c,184,454,82,'KM/H',speed,0,state.type==='tank'?80:140,mint);
    gauge(c,350,454,82,'HDG',((heading*180/Math.PI)%360+360)%360,0,360,amber);
    gauge(c,650,454,82,'TEMP',45+throttle*45,0,120,amber);
    gauge(c,816,454,82,'HULL',health*100,0,100,health<.3?red:mint);
    // Center console, switches, and a readable digital status strip.
    box(c,424,388,152,172,'#29343d');box(c,433,397,134,154,'#10171e');
    text(c,(state.type||'jeep').toUpperCase(),500,416,16,amber);text(c,`THR ${Math.round(throttle*100)}%`,500,441,14,mint);text(c,`SPD ${Math.round(speed)}`,500,466,14,pale);text(c,`HULL ${Math.round(health*100)}%`,500,491,14,health<.3?red:mint);
    if(state.type==='boat'){box(c,442,500,116,42,'#10262d');text(c,health<.3?'HULL WARNING':'BILGE  OK',500,514,10,health<.3?red:mint);text(c,`DEPTH ${Math.round(state.depth||0)} M`,500,534,10,pale);}
    if(state.type==='tank'){box(c,442,500,116,42,'#252a2c');text(c,state.cooldown>0?'LOADING':'GUN READY',500,514,10,state.cooldown>0?amber:mint);text(c,`AP ${Math.max(0,Math.round(state.ammo??4))}  ARM ${Math.round(health*100)}%`,500,534,9,health<.3?red:pale);}
    for(let i=0;i<5;i++){const on=i<Math.ceil(throttle*5);box(c,449+i*22,516,15,14,on?amber:'#2e3740');screw(c,456+i*22,543,2);}
    // Recessed ancillary panels: radio, switch guards and warning annunciators.
    for(let px of[128,690]){box(c,px,548,182,48,'#090f17');line(c,'#56616a',1,px,596,px,548,px+182,548);for(let i=0;i<4;i++){let xx=px+24+i*43;box(c,xx-13,558,26,24,'#313b43');box(c,xx-8,562,16,15,'#0a1018');line(c,'#9a9c91',3,xx,575,xx+2,563);screw(c,xx-10,553,1.5);text(c,['LTS','PUMP','AUX','IGN'][i],xx,590,7,pale);}}
    box(c,136,368,124,17,'#090e16');text(c,'RAVEN  //  CH 03',198,377,8,mint);
    for(let i=0;i<3;i++){let px=733+i*39;box(c,px,366,32,17,health<.3&&i===0?'#b04c39':'#302b29');text(c,['OIL','GEN','FUEL'][i],px+16,375,7,health<.3&&i===0?'#ffd48d':'#8a8274');}
    // Steering wheel hub and spokes are placed in front of the center console.
    const steerX=500,steerY=595, wheelR=75;ctx.save();ctx.translate(steerX,steerY);ctx.rotate((state.steer||0)*.7);
    circle(c,0,0,wheelR,ink,14);circle(c,0,0,wheelR-9,'#4a5358',3);
    for(const a of [0,2.094,4.189]){line(c,'#5d676b',10,0,0,Math.cos(a)*(wheelR-13),Math.sin(a)*(wheelR-13));line(c,'#1b232b',4,0,0,Math.cos(a)*(wheelR-13),Math.sin(a)*(wheelR-13));}
    circle(c,0,0,17,'#5f696c');circle(c,0,0,9,ink);ctx.restore();
    // Side armor, bolts, and the throttle quadrant.
    box(c,32,410,74,212,'#27313b');box(c,894,410,74,212,'#27313b');
    for(const sx of [48,952])for(let sy=430;sy<610;sy+=35)screw(c,sx,sy,4);
    box(c,76,490,33,100,ink);box(c,82,500,8,75,edge);const leverY=582-throttle*68;line(c,ink,10,92,585,92,leverY);circle(c,92,leverY,9,amber);text(c,'THR',92,608,11,pale);
    box(c,891,490,33,100,ink);box(c,899,500,8,75,edge);const brake=state.brake?1:0;line(c,ink,10,908,585,908,585-brake*54);circle(c,908,585-brake*54,9,red);text(c,'BRAKE',908,608,11,pale);
    // Lower lip and fasteners frame the driver's view.
    poly(c,'#0a1017',0,625,220,606,780,606,1000,625,1000,680,0,680);line(c,'#7a675c',3,0,625,220,607,780,607,1000,625);
    for(let sx=24;sx<980;sx+=72)screw(c,sx,648,3);
    ctx.restore(); // dashboard offset
    ctx.restore(); // caller viewport and drawing state
  }
  globalThis.drawGroundCockpit=drawGroundCockpit;
  if(typeof module!=='undefined')module.exports={drawGroundCockpit};
})();
