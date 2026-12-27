// "Kestrel" airframe. Metres; +Z nose, +Y up. All livery is cut into or
// projected on the airframe so it survives an oblique camera and hard lighting.
function buildJet(){
  const body=[], missiles=[], mounts=[], nozzles=[], tips=[];
  let dst=body;
  const ink=0x202335, seam=0x43495c, steel=0x65748a, blue=0x495973,
        dark=0x30394f, gray=0x96a5b4, frost=0xbfc9ce, white=0xede9d8,
        red=0xef4925, orange=0xff852b, gold=0xffba45;
  const up=[0,1,0], down=[0,-1,0], back=[0,0,-1], front=[0,0,1], tau=2*Math.PI;
  function tri(a,b,c,col,d){
    let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2], X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2];
    let i=y*Z-z*Y,j=z*X-x*Z,k=x*Y-y*X;
    const len=Math.hypot(i,j,k);
    if(len<1e-8)return;
    if(i*d[0]+j*d[1]+k*d[2]<0){i=-i;j=-j;k=-k;[b,c]=[c,b]}
    for(let p of [a,b,c])dst.push(...p,i/len,j/len,k/len,(col>>16)/255,((col>>8)&255)/255,(col&255)/255);
  }
  function quad(a,b,c,e,col,d){tri(a,b,c,col,d);tri(c,e,a,col,d)}
  function box(x,y,z,w,h,l,col,side=col){
    let a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2;
    quad([a,d,e],[b,d,e],[b,d,f],[a,d,f],col,up);
    quad([a,c,e],[b,c,e],[b,c,f],[a,c,f],side,down);
    for(let t of [e,f])quad([a,c,t],[a,d,t],[b,d,t],[b,c,t],side,t==e?back:front);
    for(let t of [a,b])quad([t,c,e],[t,d,e],[t,d,f],[t,c,f],side,[t==a?-1:1,0,0]);
  }
  // Sections are [station, half-width, baseline, half-height, material to next station].
  function loft(cx,r,n=12,roundness=1){
    const points=[];
    for(let i=0;i<n;i++){
      let t=i*tau/n, f=u=>Math.sign(u)*Math.pow(Math.abs(u),roundness);
      points.push([f(Math.sin(t)),f(Math.cos(t))]);
    }
    const ring=r.map(([z,w,h,a])=>points.map(([x,y])=>[cx+x*w,h+y*a,z]));
    for(let k=0;k<r.length-1;k++){
      const l=ring[k],m=ring[k+1],col=r[k][4];
      for(let i=0;i<n;i++){
        let j=(i+1)%n,t=(i+.5)*tau/n,x=Math.sin(t),y=Math.cos(t);
        const normal=r[k][0]===r[k+1][0]?(r[k][1]<r[k+1][1]?back:front):[x,y,0];
        quad(l[i],l[j],m[j],m[i],typeof col==='function'?col(x,y,Math.min(i,n-i-1),i):col,normal);
      }
    }
    for(let k of [0,r.length-1]){
      let C=r[k][4];
      if(typeof C==='number') for(let i=1;i<n-1;i++)
        tri(ring[k][0],ring[k][i],ring[k][i+1],C,k?front:back)
    }
  }
  function patch(p,xy,col,N){
    let a=p(...xy[0]);
    for(let k=2;k<xy.length;k++)tri(a,p(...xy[k-1]),p(...xy[k]),col,N);
  }
  function rect(p,x,y,X,Y,col,N){quad(p(x,y),p(X,y),p(X,Y),p(x,Y),col,N)}
  function disc(p,x,y,r,col,N,n=12){
    for(let i=0;i<n;i++){
      let w=j=>p(x+Math.sin(j*tau/n)*r,y+Math.cos(j*tau/n)*r);
      tri(p(x,y),w(i),w(i+1),col,N);
    }
  }
  const fus=(x,y)=>y>.72?frost:y>.25?gray:y>-.55?steel:blue;
  const splinter=(x,y,i)=>[steel,blue,gray,gray,steel,blue,blue,blue][i];
  loft(0,[
    [-8.1,.08,.12,.09,ink],[-7.87,.19,.12,.19,frost],[-6.4,.39,.13,.32,steel],
    [-5,.67,.1,.56,blue],[-3,1.28,.04,.77,fus],[-1.2,1.52,.02,.86,splinter],
    [.67,1.43,.01,.94,fus],[2.1,1.11,.02,.98,fus],[4,.98,0,.94,splinter],
    [4.06,.98,0,.94,fus],[5.72,.88,-.06,.86,fus],[6.91,.76,-.13,.74,seam],
    [7,.754,-.13,.73,frost],[7.14,.735,-.13,.718,dark],[7.21,.716,-.13,.709,ink],
    [8.64,.38,-.2,.38,dark],[9.48,.062,-.24,.061,ink],[9.95,.012,-.26,.012,ink]
  ],16);
  // Canopy: tinted reflective upper panes and a thick seal around the sill.
  const glass=(x,y,i)=>[0xffed9a,0xffba48,0xe78324,0x9e4626,0x5a3035,ink,ink,ink][i];
  const wind=(x,y,i)=>[white,0xffdc75,0xffb03a,0xad5827,0x67333a,ink,ink,ink][i];
  loft(0,[
    [.38,.18,.79,.18,steel],[1.5,.53,.86,.37,gray],[2.17,.625,.88,.59,frost],
    [2.27,.64,.88,.615,ink],[2.38,.65,.88,.631,glass],[3.37,.69,.91,.777,glass],
    [4.36,.69,.884,.72,ink],[4.46,.69,.88,.71,wind],[5.05,.621,.844,.58,glass],
    [5.93,.393,.758,.25,ink],[6.05,.34,.74,.21,gray],[6.42,.08,.65,.08,steel]
  ],16);
  // Dorsal fairing, aerial and air brake.
  loft(0,[[-4.91,.13,.588,.134,gray],[-2.6,.47,.739,.217,seam],
    [-2.51,.475,.743,.22,frost],[-.83,.408,.79,.23,gray],[.68,.32,.85,.15,steel]],8);
  for(let s of [-1,1]){
    let N=[s,0,0];
    quad([s*.034,.99,-1.26],[s*.034,1.44,-1.5],[s*.034,1.44,-1.27],[s*.034,1,-.88],dark,N);
    // Inlet lips, splitter plates and shadowed variable ramps.
    let ex=s*1.18, ey=-.178;
    const nac=(x,y,i)=>[gray,frost,gray,steel,blue,steel,blue,blue][i];
    const nac2=(x,y,i)=>[blue,steel,gray,blue,steel,blue,dark,dark][i];
    loft(ex,[[-6.44,.786,ey,.761,dark],[-6.24,.82,ey,.795,steel],
      [-6.02,.84,ey,.835,blue],[-5.93,.845,ey,.84,gray],
      [-5.39,.89,ey,.914,nac2],[-4.4,.964,ey,.988,seam],
      [-4.32,.967,ey,.99,nac],[-2.61,1,ey,1.03,nac2],[-1.51,1.01,ey,1,nac],
      [-.38,1,ey,.939,nac2],[.81,.939,ey,.807,seam],[.907,.928,ey,.8,gray],
      [1.69,.84,ey,.7,seam]],16);
    const lip=(i,b=0)=>[s*(1.41+i*.595),b,2.98-i*.209+b*.38];
    let A=lip(-1,.185),B=lip(1,.185),C=lip(1,-1.13),D=lip(-1,-1.13);
    quad(A,B,C,D,ink,front);
    quad(A,B,[s*2.11,.32,.43],[s*.83,.52,.44],gray,up);
    quad(C,D,[s*.83,-1.17,.44],[s*2.042,-1.17,.43],blue,down);
    quad(B,C,[s*2.042,-1.17,.43],[s*2.11,.32,.43],steel,N);
    quad(A,D,[s*.83,-1.17,.44],[s*.83,.52,.44],steel,[-s,0,0]);
    for(let off of [-1,1]){
      const edge=h=>{let [x,y,z]=lip(off,h);return [x-s*off*.07,y,z+.05]};
      quad(lip(off,.185),edge(.185),edge(-1.13),lip(off,-1.13),frost,front)
    }
    // Petalled, stepped twin exhausts, recessed combustion chambers.
    const petal=(x,y,i,j)=>[0x343040,0x62586a,0x42404e,0x8c8082][j%4];
    loft(ex,[[-7.48,.632,ey,.632,ink],[-7.42,.679,ey,.679,petal],
      [-6.89,.76,ey,.76,ink],[-6.78,.765,ey,.765,steel],[-6.68,.778,ey,.778,dark],
      [-6.59,.791,ey,.791,gray],[-6.52,.797,ey,.797,seam],[-6.38,.79,ey,.79,dark]],20);
    loft(ex,[[-7.54,.19,ey,.19,0xffce6d],[-7.54,.315,ey,.315,orange],
      [-7.54,.418,ey,.418,0xd13d1e],[-7.54,.469,ey,.469,0x652835],
      [-7.54,.54,ey,.54,ink],[-7.54,.592,ey,.592,0x877d84],[-7.54,.636,ey,.636,null]],16);
    nozzles.push([ex,ey,-7.57]);
    // Inset accelerator vents along engine tops.
    for(let j=0;j<6;j++){
      let h=.839-.002*j;
      box(ex,h,-3.49-j*.133,.47,.037,.068,dark,seam)
    }
    // Conformal blended wing roots and leading-edge extensions.
    const shoulder=[[.74,.35,5.88],[1.29,.29,4.28],[2.34,.21,2.49],[2.83,.144,.56],[1.41,.6,1.07]];
    patch((x,y,z)=>[s*x,y,z],shoulder,gray,up);
    tri([s*.78,.25,5.94],[s*2.35,.11,2.44],[s*.86,-.11,1.46],steel,down);
    // Tapered wing and tail planes. The main panel is flat between the slat and
    // flaperon hinges, leaving a continuous plane to receive the roundel.
    function foil(tail){
      const root=tail?1.39:1.04, tip=tail?4.07:6.57;
      const lead=x=>tail?-4.29-(x-root)*.856:4.35-(x-root)*1.087;
      const trail=x=>tail?-8.23+(x-root)*.206:-4.65+(x-root)*.204;
      const mid=x=>tail?-.092-(x-root)*.114:.082-(x-root)*.051;
      const H=x=>tail?.151-(x-root)*.037:.203-(x-root)*.026;
      const point=(sign,d=0)=>(x,t)=>[s*x,mid(x)+sign*(H(x)*Math.min(1,.41+4*t,.4+2.68*(1-t))+d),
                                      lead(x)*(1-t)+trail(x)*t];
      const xs=tail?[root,2.29,3.56,tip]:[root,2.45,3.72,5.59,tip];
      const ts=[0,.146,.161,.755,.779,1];
      for(let sign of [1,-1]){
        const p=point(sign),M=sign===1?up:down;
        const panels=tail?[[frost,seam,gray,dark,blue],[frost,seam,steel,seam,gray],[gray,seam,blue,dark,steel]]:
             [[gray,blue,blue,dark,steel],[frost,blue,steel,seam,gray],[frost,blue,gray,seam,steel],[frost,seam,blue,ink,gray]];
        for(let i=0;i<xs.length-1;i++) for(let j=0;j<ts.length-1;j++){
          const col=sign==1?panels[i][j]:[steel,seam,blue,dark,steel][j];
          rect(p,xs[i],ts[j],xs[i+1],ts[j+1],col,M)
        }
      }
      const p=point(1),q=point(-1);
      for(let t of [0,1])quad(p(root,t),q(root,t),q(tip,t),p(tip,t),t?dark:gray,t?back:front);
      for(let i=0;i<ts.length-1;i++)quad(p(tip,ts[i]),p(tip,ts[i+1]),q(tip,ts[i+1]),q(tip,ts[i]),dark,N);
      const paint=point(1,.015);
      if(tail){
        patch(paint,[[1.67,.161],[2.58,.161],[3.21,.755],[2.34,.755]],blue,up);
        patch(paint,[[3.54,.161],[tip,.161],[tip,.755],[3.8,.755]],dark,up);
        patch(point(1,.031),[[3.67,.161],[3.93,.161],[tip,.65],[tip,.755],[3.94,.755]],red,up);
        rect(point(1,.03),2.645,.798,2.688,.984,blue,up);
      }else{
        patch(paint,[[2.1,.161],[2.89,.161],[4.35,.755],[3.49,.755]],blue,up);
        patch(paint,[[3.42,.161],[4.95,.161],[4.69,.362],[3.99,.362]],steel,up);
        patch(paint,[[5.19,.161],[5.6,.161],[5.6,.755],[4.74,.755]],steel,up);
        patch(paint,[[5.59,.161],[5.99,.161],[6.28,.755],[5.881,.755]],white,up);
        patch(paint,[[6.08,.161],[6.57,.161],[6.57,.755],[6.37,.755]],red,up);
        rect(paint,6.36,.779,6.57,.992,red,up);
        // Flight-control breaks, inspection plates, formation lights.
        for(let x of [2.52,3.76,5.59]){
          for(let [a,b] of [[.018,.135],[.78,.995]])rect(point(1,.026),x,a,x+.052,b,seam,up);
        }
        for(let t of [.355,.624])rect(point(1,.027),2.26,t,3.72,t+.006,seam,up);
        rect(point(1,.028),3.02,.36,3.05,.624,seam,up);
        rect(point(1,.028),5.32,.19,5.4,.704,frost,up);
        for(let i=0;i<3;i++)rect(point(1,.031),3.14+i*.145,.485,3.20+i*.145,.53,gray,up);
        // Winged sunrise insignia.
        const emblem=d=>(x,z)=>[s*x,mid(x)+H(x)+d,z];
        rect(emblem(.026),3.96,-1.68,5.24,-1.47,dark,up);
        disc(emblem(.034),4.6,-1.575,.459,dark,up);
        disc(emblem(.044),4.6,-1.575,.362,white,up);
        disc(emblem(.054),4.6,-1.575,.268,red,up);
        rect(emblem(.064),4.33,-1.782,4.87,-1.635,dark,up);
        // ECM rails with contrasting port and starboard navigation lights.
        let m=mid(tip),e=s*tip, lamp=s===-1?0xff5540:0x63ffda;
        loft(e,[[-3.97,.043,m,.048,lamp],[-3.74,.105,m,.1,dark],[-3.56,.115,m,.1,frost],
          [-2.13,.121,m,.11,steel],[-1.43,.095,m,.09,lamp],[-1.31,.095,m,.09,dark],[-.98,.023,m,.023,ink]],8);
        tips.push([e,m,-3.94])
      }
    }
    foil(false);foil(true);

    // Canted, toed rudders. Paint on inner and outer faces.
    function fin(side,d=0){
      return (u,v)=>[s*(1.54+.96*v+.245*u+side*(.142-.085*v+d)),.285+3.025*v,
                      -1.47-3.133*v-u*(5.37-3.054*v)];
    }
    const bands=[0,.275,.71,.763,.935,1], chord=[0,.097,.73,.758,1];
    for(let sign of [1,-1]){
      const M=[s*sign,-.33*sign,-.13*sign], p=fin(sign);
      let cols=[[gray,blue,ink,steel],[steel,dark,ink,blue],[white,white,frost,frost],
                [orange,red,0xb52c1e,red],[ink,dark,ink,dark]];
      for(let i=0;i<bands.length-1;i++)for(let j=0;j<chord.length-1;j++)
        rect(p,chord[j],bands[i],chord[j+1],bands[i+1],cols[i][j],M);
      const mark=fin(sign,.024);
      patch(mark,[[.15,.36],[.376,.64],[.66,.64],[.42,.46],[.29,.46]],white,M);
      patch(mark,[[.34,.398],[.48,.431],[.675,.569],[.62,.425],[.51,.37]],orange,M);
      rect(mark,.195,.185,.475,.207,frost,M);
      rect(mark,.195,.143,.38,.161,frost,M);
      rect(mark,.784,.448,.938,.488,gray,M);
    }
    const l=fin(-1),r=fin(1);
    for(let i=0;i<bands.length-1;i++){
      let a=bands[i],b=bands[i+1];
      quad(l(1,a),r(1,a),r(1,b),l(1,b),[seam,blue,white,red,ink][i],back);
      quad(l(0,a),r(0,a),r(0,b),l(0,b),[steel,gray,white,orange,ink][i],front);
    }
    quad(l(0,1),r(0,1),r(1,1),l(1,1),gray,up);
    // Radar warning receivers on the tail caps.
    loft(s*2.73,[[-7.16,.055,3.311,.047,white],[-6.86,.106,3.311,.088,ink],
      [-6.19,.099,3.311,.08,steel],[-5.92,.04,3.311,.045,steel]],8);

    // Registration 07 on either side of the nose and ejection warnings.
    let label=(z,y)=>[s*(.99-.077*(z-4)-.074*Math.abs(y)),y,z];
    for(let [x,y,w,h] of [[4.06,-.27,.077,.482],[4.29,-.27,.077,.482],[4.06,.14,.3,.072],
                           [4.06,-.27,.3,.072],[4.47,.14,.3,.072]])
      rect(label,x,y,x+w,y+h,ink,N);
    patch(label,[[4.53,-.27],[4.623,-.27],[4.77,.172],[4.684,.172]],ink,N);
    let warn=(z,y)=>[s*(1.092-.052*(z-3)-.43*y),y,z];
    patch(warn,[[3.49,.23],[3.337,.499],[3.66,.499]],orange,N);
  }

  // Sling pairs are returned in alternate firing order. Each missile mesh has
  // airframe coordinates; translate away from the corresponding mount on launch.
  for(let outer of [true,false])for(let s of [-1,1]){
    let x=s*(outer?4.91:3.08),y=outer?-.745:-.696,z=outer?-1.32:-.04;
    box(x,y+.285,z,.157,.196,2.61,steel,dark);
    quad([x,y+.28,z-1.2],[x,y+.62,z-.65],[x,y+.62,z+.55],[x,y+.28,z+1.16],steel,[s,0,0]);
    mounts.push([x,y,z]);dst=[];missiles.push(dst);
    loft(x,[
      [z-2.04,.142,y,.142,ink],[z-1.936,.168,y,.168,steel],[z-1.735,.168,y,.168,white],
      [z-.805,.168,y,.168,orange],[z-.675,.168,y,.168,white],[z+.67,.168,y,.168,dark],
      [z+.81,.168,y,.168,white],[z+1.21,.165,y,.165,red],[z+1.416,.156,y,.156,frost],
      [z+1.756,.122,y,.122,seam],[z+2.03,.042,y,.042,ink]],8);
    for(let j=0;j<4;j++){
      let a=(j+.5)*Math.PI/2,u=Math.cos(a),v=Math.sin(a),p=(r,l)=>[x+u*r,y+v*r,z+l];
      quad(p(.14,-1.975),p(.459,-2.04),p(.439,-1.85),p(.143,-1.17),frost,[v,-u,0]);
      quad(p(.142,.66),p(.337,.568),p(.337,.726),p(.142,1.061),steel,[v,-u,0]);
    }
    dst=body;
  }
  return {body,missiles,mounts,nozzles,tips};
}
