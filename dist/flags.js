/* World-space sector standards and supply crates. */
(function(){
 const setup=Renderer.prototype.setupBattle,draw=Renderer.prototype.drawBattle;
 function tri(dst,a,b,c,color){let ab=add(b,a,-1),ac=add(c,a,-1),n=unit([ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]]);for(let p of[a,b,c])dst.push(...p,...n,...color)}
 Renderer.prototype.setupBattle=function(...args){setup.apply(this,args);let pole=[],flag=[];for(let i=0;i<10;i++){let a=i*pi/5,b=(i+1)*pi/5,p=[cos(a)*.09,0,sin(a)*.09],q=[cos(b)*.09,0,sin(b)*.09];tri(pole,p,q,add(q,[0,7,0]),[.39,.43,.47]);tri(pole,p,add(q,[0,7,0]),add(p,[0,7,0]),[.39,.43,.47])}for(let i=0;i<12;i++)for(let j=0;j<4;j++){let x=i*.23,y=5.3+j*.36,col=i<2||i>9||j===0||j===3?[.88,.9,.86]:[.65,.78,.76];let a=[x,y,0],b=[x+.23,y,0],c=[x+.23,y+.36,0],d=[x,y+.36,0];tri(flag,a,b,c,col);tri(flag,a,c,d,col)}this.flagPole=this.meshOf(pole);this.flagCloth=this.meshOf(flag);this.flagCloth.wind=1;};
 Renderer.prototype.drawBattle=function(s,cam,use){draw.call(this,s,cam,use);if(!this.flagPole)return;use(this.battleP);for(let o of AFGame.objectives){let pos=[o.x,ground(o.x,o.z),o.z];this.object(this.flagPole,pos,axes(0,0,0));this.object(this.flagCloth,pos,axes(.4,0,0),o.owner===0?[.45,1.15,1.1]:o.owner===1?[1.4,.62,.42]:[1.1,1.02,.75]);}};
})();
