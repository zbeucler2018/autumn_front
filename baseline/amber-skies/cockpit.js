/* K-19 instrument panel. All coordinates are local to a 680 high reference viewport. */
globalThis.drawCockpit = (() => {
  const tau = 2*Math.PI, rad=Math.PI/180, ink='#090e19', face='#121a25',
    white='#efe8cf', pale='#c3cbbe', amber='#ffbe58', mint='#9cffe0', red='#ff6249';
  let c, desk, lastMap=-100, map, pixels, W, H, compact, lastT=-1, lastHeading=0, turn=0;
  function rect(x,y,w,h,k){c.fillStyle=k;c.fillRect(x,y,w,h)}
  function path(k,d,b=1,fill=false){
    c.beginPath();c.moveTo(d[0],d[1]);
    for(let i=2;i<d.length;i+=2)c.lineTo(d[i],d[i+1]);
    if(fill){c.fillStyle=k;c.fill()}else{c.strokeStyle=k;c.lineWidth=b;c.stroke()}
  }
  function poly(k,...d){path(k,d,1,true)}
  function line(k,b,...d){path(k,d,b)}
  function circ(x,y,r,k,b=0,a=0,z=tau){
    c.beginPath();c.arc(x,y,r,a,z);
    if(b){c.strokeStyle=k;c.lineWidth=b;c.stroke()}else{c.fillStyle=k;c.fill()}
  }
  function label(t,x,y,size=11,k=pale){
    c.font='bold '+size+'px "Courier New","DejaVu Sans Mono",monospace';c.textAlign='center';c.textBaseline='middle';c.fillStyle=k;c.fillText(t,x,y);
  }
  function local(x,y,a=0){c.save();c.translate(x,y);if(a)c.rotate(a)}
  function end(){c.restore()}
  function screw(x,y,r=3){
    circ(x,y+1,r+1,'#748087');circ(x,y,r+1,ink);circ(x,y,r*.78,'#70777a');
    local(x,y,(x*7+y*3)%5);line(ink,1.4,-r*.72,0,r*.72,0);end()
  }
  function plate(x,y,w,h,base='#283343'){
    rect(x-2,y-2,w+4,h+4,ink);rect(x,y,w,h,base);
    rect(x,y,w,2,'#576070');rect(x,y,2,h,'#444f5f');rect(x,y+h-3,w,3,'#161b2a')
  }
  function nut(x,y,r){
    circ(x,y+2,r+2,ink);circ(x,y,r,'#4f5c67');
    for(let i=0;i<14;i++){local(x,y,tau*i/14);rect(-1,-r,2,4,ink);end()}
    circ(x,y,r-3,'#1b202d');local(x,y,1.3);rect(-1,-r+3,2,5,pale);end()
  }
  function toggle(x,y,txt,up){
    label(txt,x,y-23,10);circ(x,y+1,10,'#717271');circ(x,y,10,ink);circ(x,y,8,'#596371');circ(x,y,6,face);
    const a=up?-1:1;
    rect(x-3,y,7,a*10,'#8a928d');rect(x-2,y,2,a*10,white);circ(x,y+a*10,5,ink);circ(x,y+a*10,4,up?'#cdccba':'#8c8e87');
  }
  function housing(x,y,r){
    local(x,y);let m=r+6,n=m*.68;
    poly(ink,-m,-n,-n,-m,n,-m,m,-n,m,n,n,m,-n,m,-m,n);
    for(let i of [-1,1])for(let j of [-1,1])screw(i*(r-1),j*(r-1),2.2);
    circ(0,1,r+5,'#151925');circ(0,0,r+4,'#404757');
    circ(0,0,r+4,'#b39777',1.5,3.55,5.5);circ(0,0,r+1,'#2b323e');
    circ(0,0,r,'#080e19');circ(0,1,r-3,'#535d66');circ(0,0,r-3,ink);circ(0,1,r-5,face);
    circ(0,0,r-6,'#212b34',1);end()
  }
  function scale(x,y,r,ticks,start=-136,range=272,div=5,danger=2,size=11){
    local(x,y);let a=ticks.length-1;
    for(let j=0;j<=a*div;j++){
      let big=!(j%div),ang=(start+range*j/(a*div))*rad;
      local(0,0,ang);rect(big?-1:-.55,6-r,big?2:1.1,big?7:3,j/(a*div)>=danger?red:pale);end()
      if(big)label(ticks[j/div],Math.sin(ang)*(r-20),-Math.cos(ang)*(r-20),size,white)
    }
    if(danger<1)circ(0,0,r-8,red,2,(start+range*danger-90)*rad,(start+range-90)*rad);
    end()
  }
  function needle(x,y,len,ang,k=white){
    local(x,y,ang*rad);line('#03070d',4,2,11,2,-len+2);
    poly(k,-2,10,-1.7,-len+7,0,-len,1.7,-len+7,2,10);
    rect(-2.5,7,5,6,'#757567');circ(0,0,5.4,ink);circ(0,0,3.7,'#778084');circ(0,0,1.8,'#222935');end()
  }
  function digital(x,y,t,w=49,k=amber){
    rect(x-w/2-1,y-7,w+2,16,'#49545b');rect(x-w/2,y-7,w,15,'#060a10');
    label(t,x,y+1,13,k)
  }
  function build(){
    desk=document.createElement('canvas');desk.width=W;desk.height=H;c=desk.getContext('2d');c.translate(W/2,0);
    if(H>680){
      rect(-W/2,677,W,H-677,ink);
      for(let side of [-1,1]){
        local(0,0);c.scale(side,1);
        poly('#212938',1,678,W/2-22,678,W/2-76,H+24,72,H+24);
        line('#44505c',3,56,680,256,680,178,H+10);
        for(let i=0;i<8;i++)rect(70+i*19,688,11,5,'#0c121e');
        end()
      }
      if(compact){
        plate(-292,695,203,223);plate(89,695,203,223);
        plate(-75,698,150,200,'#161f30');
        for(let j=0;j<9;j++){
          rect(-64,710+j*17,128,12,'#0d1320');rect(-64,710+j*17,128,2,'#47505d')
        }
        for(let x of [-69,69])for(let y of [704,892])screw(x,y);
        label('L',-43,879,13);label('R',43,879,13)
      }else{
        for(let x of [-382,-185,4,187,382]){
          plate(x-84,687,168,95);
          for(let i=0;i<7;i++){
            rect(x-61,695+11*i,122,7,ink);
            rect(x-61,702+11*i,122,1,'#465060')
          }
          for(let dx of [-75,75])for(let y of [699,768])screw(x+dx,y,3)
        }
      }
    }
    // Canopy rails, padded glare shield and its warm rim
    for(let side of [-1,1]){
      local(0,0);c.scale(side,1);
      const k=W/2,edge=Math.max(k,545);
      poly(ink,k+5,181,k-77,366,k-230,462,0,451,0,680,k+5,680);
      poly('#333746',k,204,k-68,371,k-211,460,k-148,460,k-45,384,k,287);
      line('#b39480',3,k,197,k-70,369,k-191,449);
      line('#696571',3,k,241,k-57,377,k-157,450);
      line('#151523',5,k,269,k-50,379,k-144,449);
      for(let j=0;j<4;j++)screw(k-13-j*15,240+j*36,3);
      for(let j=0;j<6;j++)screw(k-6-j*19,387+j*11,4);
      if(k>542){
        for(let j=0;j<6;j++)line('#323344',3,k-36-j*20,422+j*12,k-20-j*20,440+j*12);
        line('#545467',3,k-97,391,k-17,342,k,299);
        line('#151825',3,k-97,393,k-17,344,k,301)
      }
      poly('#151a29',0,399,168,399,272,408,333,430,477,438,540,469,edge+10,483,edge+10,680,0,680);
      line('#ca9276',3,0,398,168,398,272,407,333,429,477,437,540,468,edge,482);
      line('#4a4451',7,0,405,168,405,271,414,332,436,475,444,536,475,edge,489);
      line('#0b111f',7,0,412,164,412,269,421,328,443,474,451,533,481,edge,496);
      poly('#323949',0,418,160,418,266,427,324,450,470,458,530,490,555,680,0,680);
      for(let j=0;j<9;j++)rect(6+j*14,404,8,2,'#211e29');
      line('#0a1220',4,293,446,300,680);
      line('#596271',1,297,448,304,680);
      for(let j=0;j<17;j++)line('#5d6470',1,310+j*10,454+j*.5,312+j*10,453+j*.5);
      end()
    }
    // deterministic chipped paint
    let seed=1337;function next(){seed=seed*16807%2147483647;return seed/2147483647}
    for(let i=0;i<1700;i++)rect(Math.floor(next()*960)-480,Math.floor(next()*221)+459,1+Math.floor(next()*4),1,i%2?'#252937':'#434a53')
    for(let x of [-291,-155,-5,123,309,478])for(let y of [572,670])screw(x,y);
    for(let x of [-265,-147,0,137,262])screw(x,422+(Math.abs(x)>200?10:0));
    // Main flight instruments
    housing(-211,496,57);scale(-211,496,57,[0,2,4,6,8,10,12,14,16],-138,276,5,.88);
    label('KM/H',-211,482,10);label('×100',-211,508,10);
    housing(-78,497,67);
    housing(55,496,57);scale(55,496,57,[0,1,2,3,4,5,6,7,8,9,''],0,360);
    label('ALT',55,480,12);label('M',55,523,10);
    housing(-211,624,49);label('TURN',-211,600,10);label('L',-241,610);label('R',-181,610);
    for(let ang of [-33,0,33]){local(-211,624,ang*rad);rect(-1,-42,2,7,white);end()}
    line(white,6,-238,641,-225,645,-211,646,-197,645,-184,641);
    line(ink,1,-218,640,-218,651);line(ink,1,-204,640,-204,651);
    housing(-78,626,52);
    housing(55,624,49);scale(55,624,49,['80','40','20','10','0','10','20','40','80'],-230,280,4,2,10);
    label('M/S',55,609,9);label('VSI',55,641,10);
    // Engine cluster
    local(compact?210:0,compact?240:0);
    for(let [x,y,tag,marks] of [[-348,508,'RPM',[0,20,40,60,80,100]],[-454,519,'EGT',[0,2,4,6,8,10]],[-348,615,'FUEL',['E','¼','½','¾','F']]]){
      housing(x,y,43);scale(x,y,43,marks,-122,244,4,tag==='FUEL'?2:.89,9);label(tag,x,y+22,10);if(tag==='EGT')label('×100',x,y-11,8)
    }
    plate(-495,575,84,99);label('THR',-467,587);
    rect(-475,596,14,69,ink);rect(-470,598,3,65,'#434554');
    for(let i=0;i<11;i++)rect(-456,599+i*6, i%5?4:9,1,pale);
    label('AB',-436,601,10,amber);label('IDLE',-433,660,9);
    screw(-488,583);screw(-418,666);
    end();
    // Radar & navigation controls
    plate(131,440,181,235,'#232d3c');housing(221,533,80);
    label('MAP',156,461,11,amber);label('3 KM',285,461,10);
    for(let a=0;a<360;a+=10){local(221,533,a*rad);rect(-1,-79,2,a%30?3:6,a%30?'#797c77':white);end()}
    nut(153,611,10);nut(289,611,10);label('GAIN',153,629,10);label('BRT',289,629,10);
    plate(146,640,150,25,face);label('GROUND RADAR',221,653,13,amber);
    for(let x of [138,305])for(let y of [449,668])screw(x,y);
    local(compact?-224:0,compact?240:0);
    housing(376,516,44);scale(376,516,44,[12,'','',3,'','',6,'','',9,'','', ''],0,360,5,2,11);label('LT',376,529,9);
    plate(438,474,64,100);toggle(469,507,'GEN',true);toggle(469,554,'EXT',false);
    plate(326,579,175,95);toggle(354,649,'FUEL',true);toggle(398,649,'HYD',true);
    toggle(442,649,'PITOT',false);nut(478,649,11);label('VOL',478,626,10);
    for(let x of [332,495])for(let y of [585,667])screw(x,y,2);
    end()
  }
  function adi(s){
    local(-78,497);circ(0,0,58,'#415359');c.clip();
    local(0,0,-s.roll);const p=Math.max(-97,Math.min(97,s.pitch/rad*1.8));
    rect(-64,-64,128,128,'#4484a0');rect(-64,p,128,180,'#a66545');rect(-64,p-1,128,2,white);
    for(let i=-60;i<=60;i+=5)if(i){
      let y=p-i*1.8,l=i%10?6:14;rect(-l,y-1,2*l,1.5,white);if(!(i%10))label(Math.abs(i),-24,y,10,white)
    }
    poly(white,0,-56,4,-49,-4,-49);end();
    for(let i=-60;i<=60;i+=10){local(0,0,i*rad);rect(-1,-58,2,i%30?4:8,white);end()}
    for(let k of [ink,amber])line(k,k===ink?7:3,-45,0,-20,0,-9,7,0,-1,9,7,20,0,45,0)
    circ(0,0,57,'#1a1a2966',4);circ(-2,1,52,'#d6f4fa37',3,3.6,4.3);end()
  }
  function compass(s){
    local(-78,626);circ(0,0,46,ink);c.clip();
    local(0,0,-s.heading);
    for(let i=0;i<72;i++){
      rect(-.8,-45,1.6,i%6?4:7,pale);
      if(!(i%6))label(i%18?i/2:'NESW'[i/18],0,-31,12,i%18?pale:white);c.rotate(5*rad)
    }end();
    poly(amber,-5,-46,5,-46,0,-37);
    rect(-1,-18,2,36,white);rect(-16,-4,32,3,white);rect(-6,10,12,2,white);end()
  }
  function radar(s){
    if(!map){
      map=document.createElement('canvas');map.width=map.height=106;
      pixels=map.getContext('2d').createImageData(106,106)
    }
    if(Math.abs(s.time-lastMap)>.16){
      lastMap=s.time;let cs=Math.cos(s.heading)*3000/53,sn=Math.sin(s.heading)*3000/53;
      let data=pixels.data;
      for(let j=-53,k=0;j<53;j++)for(let i=-53;i<53;i++,k+=4){
        if(i*i+j*j>2916)continue;
        let h=s.ground(s.x+i*cs-j*sn,s.z-i*sn-j*cs);
        let v=h<=0?13:Math.min(205,80+Math.floor(h/58)*10)+(i*13+j*17)%11;
        data[k]=v;data[k+1]=v*.54+4;data[k+2]=8+v*.036;data[k+3]=255;
      }
      map.getContext('2d').putImageData(pixels,0,0)
    }
    local(221,533);circ(0,0,72,'#170d01');c.clip();
    c.imageSmoothingEnabled=false;c.drawImage(map,-72,-72,144,144);
    for(let i=-72;i<72;i+=3)rect(-72,i,144,1,'#2716073a');
    for(let r of [24,48,71])circ(0,0,r,'#ffbc567a',1);
    line('#ffc37988',1,-72,0,72,0);line('#ffc37988',1,0,-72,0,72);
    local(0,0,s.time*1.9);
    for(let i=0;i<12;i++){c.beginPath();c.moveTo(0,0);c.arc(0,0,73,-.08*(i+1),-.08*i);c.fillStyle='rgba(255,162,37,'+(.34-i*.028)+')';c.fill()}
    line('#ffd47f',1.4,0,0,72,0);end();
    poly('#fff5bb',0,-7,5,6,0,3,-5,6);circ(0,0,70,'#321d0c7d',5);end()
  }
  function instruments(s){
    adi(s);compass(s);radar(s);
    needle(-211,496,47,-138+276*Math.min(1,s.speed*3.6/1600));
    digital(-211,526,Math.round(s.speed*3.6),39);
    digital(55,506,Math.round(s.y).toString().padStart(5,'0'),48,white);
    needle(55,496,26,s.y*.036,amber);needle(55,496,47,s.y*.36);
    let vs=Math.sin(s.pitch)*s.speed;
    needle(55,624,38,-90+Math.sign(vs)*35*(Math.abs(vs)<=10?Math.abs(vs)/10:Math.min(4,1+Math.log2(Math.abs(vs)/10))));
    const dt=s.time-lastT;
    if(dt<0||dt>.4)turn=0;
    else if(dt>0){
      const d=s.heading-lastHeading;
      turn+=(Math.atan2(Math.sin(d),Math.cos(d))/dt-turn)*(1-Math.exp(-8*dt))
    }
    lastHeading=s.heading;lastT=s.time;
    local(-211,624,Math.tanh(turn*4)*.58);
    line(white,3,-25,0,25,0);line(white,3,0,-9,0,5);circ(0,0,4,amber);end();
    const slip=Math.sin(s.roll)-turn*s.speed*Math.cos(s.pitch)*Math.cos(s.roll)/9.81;
    circ(-211+Math.tanh(slip*.66)*18,645,4.4,ink);
    let rpm=s.burn?1:.44+.52*s.throttle,egt=s.burn?.934:.33+.47*s.throttle;
    local(compact?210:0,compact?240:0);
    needle(-348,508,34,-122+244*rpm);
    needle(-454,519,34,-122+244*egt);
    needle(-348,615,34,-122+244*s.fuel);
    let y=659-Math.min(1,s.burn?1:s.throttle*.9)*60;
    plate(-484,y-6,32,12,s.burn?'#cf7341':'#686868');rect(-481,y-2,26,2,white);
    end();
    local(compact?-224:0,compact?240:0);
    let now=new Date();needle(376,516,18,now.getHours()*30+now.getMinutes()*.5);
    needle(376,516,30,now.getMinutes()*6);needle(376,516,36,now.getSeconds()*6,red);
    for(let i=0;i<3;i++){
      let x=338+i*52,lit=[s.burn,s.ammo>0,s.warning][i];
      rect(x,590,47,23,ink);rect(x+2,592,43,18,lit?[amber,'#9fd395',red][i]:'#343842');
      label(['A/B','ARM','WARN'][i],x+23,602,11,lit?ink:'#747a78');
    }
    end()
    if(compact){
      local(0,950,Math.sin(s.roll)*.115);
      rect(-18,-148,36,240,ink);rect(-14,-148,27,230,'#283141');
      for(let j=0;j<10;j++)rect(-14,-106+j*8,27,3,'#161c27');
      plate(-35,-203,70,85,'#202938');
      nut(-14,-176,14);circ(15,-176,13,ink);circ(15,-176,9,red);circ(13,-179,4,'#ffc389');
      label('RELEASE',7,-149,10);rect(-24,-136,48,5,ink);end()
    }
    // Variable highlights on the instrument glass
    let sheen=.09+.1*Math.max(0,Math.cos(s.heading-.34));
    c.globalAlpha=sheen;
    for(const [x,y,r] of glints)circ(x,y,r,'#d5eef6',2.4,3.5,4.3);
    c.globalAlpha=1
  }
  const glints=[[-211,496,50],[55,496,50],[-211,624,42],[-78,626,45],[55,624,42]];
  function hud(s,f){
    poly('#1439403d',-167,128,167,128,204,161,204,399,-204,399,-204,161);
    line('#19314480',4,-204,394,-204,161,-167,128,167,128,204,161,204,394);
    line('#e1ffeeba',1,-202,394,-202,162,-166,130,166,130,202,162,202,394);
    for(let side of [-1,1]){
      local(0,0);c.scale(side,1);
      poly(ink,196,400,201,327,211,320,235,403);
      poly('#44515b',202,399,203,332,209,329,225,401);
      line('#9f8c7e',2,200,401,203,332,210,326);
      screw(209,356);screw(213,383);end()
    }
    c.save();c.shadowColor='#06252d';c.shadowBlur=2;c.shadowOffsetY=1;
    const hd=(s.heading/rad%360+360)%360;
    for(let i=Math.floor(hd/5)*5-20;i<hd+21;i+=5){
      let x=(i-hd)*7;if(Math.abs(x)>147)continue;
      rect(x-.8,165,1.6,i%10?5:10,mint);
      if(!(i%10))label(String((i+360)%360).padStart(3,'0'),x,153,17,mint)
    }
    poly(mint,-6,183,0,174,6,183);
    digital(0,195,String(Math.round(hd)%360).padStart(3,'0'),42,mint);
    c.save();c.beginPath();c.rect(-110,207,220,166);c.clip();
    local(0,340,-s.roll);
    let deg=s.pitch/rad;
    for(let i=Math.max(-90,Math.round(deg/5)*5-40);i<=Math.min(90,deg+40);i+=5){
      let y=f*Math.tan(s.pitch-i*rad);
      if(Math.abs(y)>195)continue;
      if(i<0)c.setLineDash([6,4]);
      for(let dir of [-1,1]){
        const l=i===0?108:i%10?44:64;
        line(mint,1.6,dir*22,y,dir*l,y,dir*l,y+Math.sign(i)*6);
        if(i&&!(i%10)){
          let ry=y*Math.cos(s.roll)-dir*82*Math.sin(s.roll);
          if(ry>-124&&ry<24&&Math.abs(dir*82*Math.cos(s.roll)+y*Math.sin(s.roll))<96)
            label(i,dir*82,y,14,mint)
        }
      }
      c.setLineDash([])
    }end();end();
    for(let i of [-1,1]){
      let x=i*155;
      rect(x-35,281,70,30,'#12343764');line(mint,1.5,x-35,281,x+35,281,x+35,311,x-35,311,x-35,281);
      label(Math.round(i<0?s.speed*3.6:s.y),x,297,21,mint);
      label(i<0?'KM/H':'ALT M',x,267,16,mint)
    }
    label(s.g.toFixed(1)+' G',-151,353,18,mint);
    label('MSL '+s.ammo,151,353,18,mint);
    label('R '+Math.round(Math.max(0,s.agl))+' M',0,385,18,s.agl<40?amber:mint);
    circ(0,340,7,mint,2);line(mint,2,-19,340,-7,340);line(mint,2,7,340,19,340);line(mint,2,0,333,0,326);
    if(s.warning){rect(-78,214,156,24,'#331414bb');label(s.warning,0,227,16,amber)}
    end()
  }
  return function drawCockpit(ctx,w,h,s){
    const sc=w/h>=.78?Math.min(h/680,w/1014):Math.min(h/1160,w/648), width=2*Math.ceil(w/sc/2),height=Math.ceil(340+h/(2*sc));
    if(!desk||width!==W||height!==H){W=width;H=height;compact=width<1000&&height>909;build()}
    c=ctx;c.save();c.translate(w/2,h/2);c.scale(sc,sc);c.translate(0,-340);
    c.imageSmoothingEnabled=sc<.94;hud(s,(s.focal||h)/sc);
    c.drawImage(desk,-W/2,0);instruments(s);c.restore()
  }
})();
