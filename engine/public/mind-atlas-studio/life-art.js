/* Small sculptural characters and objects, using the terrain renderer's shared palette. */
(function(root){"use strict";
const T=root.IslandTerrain,D=root.WorldDesign;
let pathLife=null,pathStamp="",pathGeometry=null;
let study=null;
const design=(kind,id)=>study?(study.kind===kind?study:null):root.Patterns?.pick(kind,id);
function meshBuilder(){let p=[],n=[],c=[];
 // Work in the object's local axes so animated parts turn with their owner.
 let start=0;
 function begin(){start=p.length;}
 function finish(kind,o,y,angle=0){
  const r=design(kind,o.id);
  if(!r)return;
  const paints=root.Patterns.paints[r.paint],cs=Math.cos(angle),sn=Math.sin(angle);
  const sx=.8+r.width*.004,sy=.8+r.height*.004,sz=.8+r.pitch*.004;
  const person=kind==="player"||kind==="resident",strength=.18+r.detail*.0065;
  for(let i=start;i<p.length;i+=3){
   const dx=p[i]-o.x,dz=p[i+2]-o.z,u=(dx*cs-dz*sn)*sx,v=(dx*sn+dz*cs)*sz;
   p[i]=o.x+u*cs+v*sn;p[i+2]=o.z-u*sn+v*cs;
   p[i+1]=y+(p[i+1]-y)*sy;
   const a=(n[i]*cs-n[i+2]*sn)/sx,b=(n[i]*sn+n[i+2]*cs)/sz,d=n[i+1]/sy,len=Math.hypot(a,b,d)||1;
   n[i]=(a*cs+b*sn)/len;n[i+1]=d/len;n[i+2]=(a*sn+b*cs)/len;
   if(person)continue;
   const lum=c[i]*.3+c[i+1]*.55+c[i+2]*.15;
   const ink=paints[1+((lum>.72?0:lum<.39?2:1)+r.form)%3];
   const shade=.57+lum*.55;
   for(let j=0;j<3;j++)c[i+j]+=strength*(ink[j]*shade-c[i+j]);
  }
 }
function tri(a,b,d,col){let u=b.map((v,i)=>v-a[i]),v=d.map((x,i)=>x-a[i]),nn=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...nn)||1;nn=nn.map(x=>x/len);p.push(...a,...b,...d);for(let i=0;i<3;i++){n.push(...nn);c.push(...col);}}
function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col);}
function box(x,y,z,w,h,d,col,ang=0){let cos=Math.cos(ang),sin=Math.sin(ang),v=(a,b,c)=>[x+a*cos+c*sin,y+b,z-a*sin+c*cos],a=v(-w/2,0,-d/2),b=v(w/2,0,-d/2),e=v(-w/2,h,-d/2),f=v(w/2,h,-d/2),j=v(-w/2,0,d/2),k=v(w/2,0,d/2),l=v(-w/2,h,d/2),m=v(w/2,h,d/2);quad(e,l,m,f,col);quad(a,e,f,b,col);quad(b,f,m,k,col);quad(k,m,l,j,col);quad(j,l,e,a,col);}
function cone(x,y,z,r,h,top,col,seg=10,ang=0,sy=1){for(let i=0;i<seg;i++){let a=ang+i*2*Math.PI/seg,b=ang+(i+1)*2*Math.PI/seg,A=[x+r*Math.cos(a),y,z+r*Math.sin(a)*sy],B=[x+r*Math.cos(b),y,z+r*Math.sin(b)*sy],C=[x+top*Math.cos(b),y+h,z+top*Math.sin(b)*sy],D=[x+top*Math.cos(a),y+h,z+top*Math.sin(a)*sy];tri(A,C,B,col);if(top>0){tri(A,D,C,col);tri(D,[x,y+h,z],C,col);}}}
function orb(x,y,z,r,h,col,seg=10){cone(x,y,z,0,h*.35,r,col,seg);cone(x,y+h*.35,z,r,h*.35,r*.9,col,seg);cone(x,y+h*.7,z,r*.9,h*.3,0,col,seg);}
function ellipsoid(x,y,z,rx,ry,rz,ang,col,seg=9){const cs=Math.cos(ang),sn=Math.sin(ang);let v=(a,b)=>{let u=Math.cos(a)*Math.cos(b)*rx,w=Math.sin(a)*Math.cos(b)*rz;return [x+u*cs+w*sn,y+Math.sin(b)*ry,z-u*sn+w*cs];};for(let i=0;i<seg;i++)for(let j=0;j<4;j++){let a=i*Math.PI*2/seg,b=(i+1)*Math.PI*2/seg,t=-Math.PI/2+j*Math.PI/4,q=t+Math.PI/4;quad(v(a,t),v(b,t),v(b,q),v(a,q),col);}}
function append(mesh){for(let i=0;i<mesh.p.length;i++){p.push(mesh.p[i]);n.push(mesh.n[i]);c.push(mesh.c[i]);}}
function out(){return {p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c)};}return {begin,finish,tri,quad,box,cone,orb,ellipsoid,append,out};}
function craft(m,s,x,y,z){
 const timber=[.43,.29,.19],ochre=[.83,.55,.2],cream=[.93,.85,.67],slate=[.24,.38,.4],brick=[.7,.31,.19];
 const angle=Math.floor(T.hash(x,z)*4)*Math.PI/2,cs=Math.cos(angle),sn=Math.sin(angle);
 const pt=(a,b,c)=>[x+a*cs+c*sn,y+b,z-a*sn+c*cs];
 function box(a,b,c,w,h,d,col){m.box(...pt(a,b,c),w,h,d,col,angle);}
 function roof(a,b,c,w,d,col){
  for(const i of [-1,1]){
   m.quad(pt(a-w,b,c+d*i),pt(a-w,b+.42,c),pt(a+w,b+.42,c),pt(a+w,b,c+d*i),col);
   m.tri(pt(a+w*i,b,c-d),pt(a+w*i,b+.42,c),pt(a+w*i,b,c+d),cream);
  }
  box(a,b+.42,c,w*2+.03,.045,.052,timber);
 }
 if(s.kind==="apiary"){
  for(let i=0;i<4;i++){
   const a=i%2*.83-.415,c=Math.floor(i/2)*.78-.39;
   box(a,.02,c,.52,.1,.52,timber);
   for(let j=0;j<3;j++)box(a,.13+j*.145,c,.43,.132,.44,j===1?cream:ochre);
   box(a,.22,c+.228,.23,.04,.02,timber);box(a,.57,c,.53,.08,.53,slate);
  }
  for(let j=0;j<15;j++){const t=j*2.4;m.orb(x+.85*Math.sin(t),y+.03,z+.85*Math.cos(t),.055,.1,j%2?cream:ochre,5);}
 }else if(s.kind==="bakery"){
  box(-.15,0,0,1.18,.8,1.1,cream);roof(-.15,.8,0,.69,.64,brick);
  box(.27,.53,-.2,.23,1.04,.22,brick);box(.27,1.54,-.2,.29,.08,.28,timber);
  box(-.48,0,.563,.28,.55,.04,slate);box(.07,.26,.564,.44,.31,.04,timber);
  for(let j=0;j<7;j++)box(-.61+j*.16,.64,.66,.155,.055,.37,j%2?cream:brick);
  box(.09,.12,.69,.65,.21,.3,timber);
  for(let k=0;k<5;k++)m.orb(...pt(-.16+k*.12,.32,.69),.069,.12,ochre,6);
  m.orb(...pt(.56,.02,-.06),.38,.68,brick,8);
 }else{
  for(let a of [-.61,.61])for(let c of [-.4,.4])box(a,0,c,.12,1.09,.11,timber);
  roof(0,1,0,.77,.55,slate);
  box(0,.24,0,1.34,.16,.64,timber);
  for(let j=0;j<4;j++)box(0,j*.085,.68,1.28,.075,.22,j%2?ochre:timber);
  for(let j=0;j<5;j++)box(0,.42+j*.076,0,1.1,.063,.28,cream);
 }
}
function districtArt(m,life,h){
 const zones=life.zones;if(!zones)return;
 for(const p of zones.plans){
  const y=T.height(T.sample(h,p.x,p.z)),wood=[.51,.34,.19];
  m.box(p.x,y,p.z,1.35,.06,1.18,[.79,.68,.51]);
  for(const i of [-1,1])for(const j of [-1,1]){
   m.box(p.x+i*.57,y,p.z+j*.48,.068,p.done?.9:.35,.068,wood);
   if(p.done)m.box(p.x,y+.74,p.z+j*.48,1.28,.076,.087,wood);
  }
  if(p.done>=2)m.box(p.x,y+.13,p.z,1.05,.2,.89,[.72,.68,.62]);
  if(p.done>=3)for(let i of [-1,1])m.box(p.x+.55*i,y+.72,p.z,.08,.09,1.05,wood);
  if(p.done>=4)m.box(p.x,y+.84,p.z,1.2,.04,.74,[.36,.48,.49]);
  for(let j=0;j<4;j++)m.box(p.x,y+.06+j*.055,p.z+.26,.85,.047,.15,wood);
 }
 let blooms=0;
 for(const p of zones.cells.values()){
  if(p.type!=="nature"||blooms>=320)continue;
  for(let i=0;i<3;i++){
   const x=p.x+T.hash(p.x+i,p.z)*.86-.43,z=p.z+T.hash(p.z+i+7,p.x)*.86-.43,v=T.sample(h,x,z);
   if(v<2)continue;
   const y=T.height(v);blooms++;
   m.tri([x-.07,y,z],[x,y+.22,z+.04],[x+.06,y,z],[.29,.47,.22]);
   m.box(x,y+.15,z,.094,.065,.092,[[.96,.79,.31],[.92,.87,.72],[.79,.43,.42]][i]);
  }
 }
}
function infrastructure(m,life,h){if(!life.works)return;
  const wood=[.58,.45,.31],stone=[.78,.75,.65],dark=[.35,.35,.29],wheat=[.83,.66,.28],grass=[.54,.63,.35];
  for(let s of life.works.sites){if(!life.works.active(s))continue;let x=s.x,z=s.z,y=T.height(T.sample(h,x,z));
    m.begin();
    if(["bakery","apiary","sawmill"].includes(s.kind))craft(m,s,x,y,z);
    else if(s.kind==="farm"){
      m.box(x,y+.006,z,1.72,.035,1.72,[.53,.44,.30]);
      const plot=design("farm",s.id),rows=plot?3+Math.round(plot.detail*.04):5;
      for(let row=0;row<rows;row++){let xx=x-.65+row*1.3/(rows-1);m.box(xx,y+.044,z,.13,.025,1.53,[.39,.34,.25]);for(let i=0;i<6;i++){let zz=z-.64+i*.255,hh=.13+s.progress*.29,dx=(T.hash(row,i)-.5)*.07;m.cone(xx+dx,y+.07,zz,.028,hh,.009,grass,4);m.orb(xx+dx,y+.07+hh*.63,zz,.052,.10+s.progress*.05,wheat,5);}}
      for(let u of [-.88,.88])for(let v of [-.88,.88])m.box(x+u,y,z+v,.095,.28,.095,wood);
    }else if(s.kind==="mill"){
      m.cone(x,y,z,.53,1.42,.35,stone,10);m.cone(x,y+1.42,z,.47,.43,0,[.61,.34,.23],10);
      m.box(x,y,z+.51,.19,.39,.05,dark);m.box(x-.27,y+.67,z+.39,.13,.20,.05,dark);
      m.cone(x,y+1.03,z+.50,.12,.12,.08,wood,8);
    }else if(s.kind==="meadow"){
      m.box(x,y+.012,z,1.63,.025,1.63,[.67,.75,.43]);
      for(let i=0;i<4;i++){let a=i*Math.PI/2;for(let j=0;j<4;j++){let q=-.83+j*.55,xx=x+Math.cos(a)*.86-Math.sin(a)*q,zz=z+Math.sin(a)*.86+Math.cos(a)*q;m.box(xx,y,zz,.08,.31,.08,wood);}m.box(x+Math.cos(a)*.86,y+.16,z+Math.sin(a)*.86,.045,.07,1.70,wood,-a);}
      m.box(x+.42,y+.025,z+.38,.38,.13,.20,wood);m.box(x+.42,y+.15,z+.38,.32,.018,.15,[.31,.54,.58]);
    }else if(s.kind==="dock"){
      let angle=s.heading,L=Math.hypot(s.bx-x,s.bz-z),sin=Math.sin(angle),cos=Math.cos(angle);
      for(let d=0;d<L;d+=.21)m.box(x+sin*d,.20,z+cos*d,.92,.08,.19,wood,angle);
      for(let d=.2;d<L;d+=.63)for(let k of [-1,1])m.box(x+sin*d+cos*k*.38,-.14,z+cos*d-sin*k*.38,.11,.55,.11,dark,angle);
      m.box(x,.22,z,.55,.38,.44,wood,angle);m.box(x,.60,z,.51,.045,.4,stone,angle);
    }
    m.finish(s.kind,s,s.kind==="dock"?0:y,s.heading||0);
  }
}
function vessels(m,life,h){if(!life.works)return;for(let s of life.works.sites){let x=s.x,z=s.z,y=T.height(T.sample(h,x,z));  if(life.works.active(s)&&s.kind==="apiary"&&life.zones?.near("nature",s,4)){
   for(let i=0;i<7;i++){
    const a=life.clock*(1.3+i*.12)+i*2.4;
    m.box(x+Math.sin(a)*.94,y+.82+Math.cos(3*a)*.23,z+Math.cos(a*1.3)*.82,.095,.056,.065,[.96,.69,.12],a);
   }
  }
  if(s.kind==="bakery"&&life.works.active(s)&&life.works.grain>=2){
   const a=Math.floor(T.hash(x,z)*4)*Math.PI/2;
   for(let i=0;i<3;i++){const t=(life.clock*.6+i/3)%1;m.orb(x+.27*Math.cos(a)-.2*Math.sin(a)+t*.25,y+1.65+t*.58,z-.27*Math.sin(a)-.2*Math.cos(a),.06+t*.07,.13,[.82,.83,.77],6);}
  }
m.begin();if(s.kind==="mill"&&life.works.active(s)){
  let angle=life.clock*(life.works.windy(s)?1.25:.12);for(let i=0;i<4;i++){let a=angle+i*Math.PI/2,dx=Math.cos(a),dy=Math.sin(a),px=-dy,pY=dx,cx=x,cy=y+1.16,zz=z+.58;
  let v=(r,t)=>[cx+dx*r+px*t,cy+dy*r+pY*t,zz];m.quad(v(.08,-.045),v(.87,-.045),v(.87,.045),v(.08,.045),[.47,.37,.25]);m.quad(v(.25,.06),v(.82,.06),v(.82,.27),v(.32,.23),[.92,.89,.73]);}
  }else if(s.kind==="meadow"&&life.works.active(s)){for(let i=0;i<3;i++){let a=life.clock*.25+i*2.094,xx=x+Math.sin(a)*.48,zz=z+Math.cos(a)*.48,head=a+.9;for(let k of [-1,1])for(let j of [-1,1])m.box(xx+k*.10,y,zz+j*.15,.064,.13,.064,[.35,.32,.27]);m.orb(xx,y+.11,zz,.19,.28,[.88,.87,.77],8);m.orb(xx+Math.sin(head)*.22,y+.16,zz+Math.cos(head)*.22,.10,.18,[.37,.36,.31],7);}}
  else if(s.kind==="dock"){let b=s.boat;if(T.sample(h,b.x,b.z)>=1)continue;let bx=b.x,bz=b.z,ang=b.heading,cos=Math.cos(ang),sin=Math.sin(ang),v=(a,c,d)=>[bx+a*cos+d*sin,c,bz-a*sin+d*cos];
    let hull=[v(0,.23,.76),v(.34,.22,.35),v(.31,.22,-.43),v(0,.22,-.67),v(-.31,.22,-.43),v(-.34,.22,.35)],bottom=v(0,-.08,0);for(let i=0;i<hull.length;i++)m.tri(hull[i],bottom,hull[(i+1)%hull.length],[.52,.33,.19]);for(let i=1;i<hull.length-1;i++)m.tri(hull[0],hull[i],hull[i+1],[.73,.61,.43]);m.box(bx,.22,bz,.065,1.03,.065,[.43,.36,.25],ang);
    const sail=design("boat",s.id);
    const billow=.13+.03*Math.sin(life.clock*1.7+bx);
    for(let i=0;i<5;i++){
     const strip=(j,w)=>v(.025+billow*Math.sin(j*Math.PI/5)*w,.39+j*.166,(1-j/5)*w*.63);
     m.quad(strip(i,0),strip(i,1),strip(i+1,1),strip(i+1,0),(sail?i%(sail.form+2)===0:i===1)?[.77,.30,.17]:[.98,.91,.72]);
    }
    m.tri(v(0,1.26,0),v(0,1.11,0),v(.075,1.19,-.39),[.81,.23,.13]);m.tri(v(-.025,.98,-.04),v(-.025,.39,-.05),v(-.025,.39,-.48),[.79,.77,.63]);
    let q=v(.15,.24,-.18);m.orb(q[0],q[1],q[2],.12,.31,s.id===life.works.aboard?[.24,.39,.61]:[.64,.45,.29],7);m.orb(q[0],q[1]+.29,q[2],.098,.18,[.91,.73,.47],7);
    if(b.path.length){let wake=[.64,.82,.79];m.tri(v(-.12,.025,-.62),v(-.52,.025,-1.45),v(-.15,.025,-1.18),wake);m.tri(v(.12,.025,-.62),v(.52,.025,-1.45),v(.15,.025,-1.18),wake);}
    m.finish("boat",{...b,id:s.id},0,ang);
  }
  if(s.kind!=="dock")m.finish(s.kind,s,y);
}}
function siteArt(m,b,y){
 const x=b.x,z=b.z,step=b.frame.step,oak=[.50,.33,.185],beam=[.689,.502,.307],stone=[.687,.641,.546],lime=[.91,.87,.75];
 const box=(a,h,c,w,H,d,col)=>m.box(x+a,y+h,z+c,w,H,d,col);
 box(0,0,0,1.23,.025,1.05,[.69,.585,.435]);
 for(const i of [-1,1]){
  for(const j of [-1,1]){
   box(i*.55,0,j*.45,.052,step>=2?.8:.25,.052,oak);
   box(i*.55,.17,j*.45,.055,.045,.055,[.79,.3,.155]);
  }
  box(0,.115,i*.45,1.1,.012,.012,lime);
  box(i*.55,.115,0,.012,.012,.9,lime);
  if(step>=1)for(let j=0;j<6;j++){
   box(i*.51,.03,j*.15-.37,.128,.12,.143,stone);
   box(j*.18-.45,.03,i*.43,.172,.125,.115,stone);
  }
  if(step>=2){
   box(0,.76,i*.45,1.18,.07,.071,beam);box(i*.55,.76,0,.07,.069,.91,beam);
   for(let j=-1;j<=1;j++)box(i*.54,.12,j*.23,.036,.64,.048,beam);
  }
  if(step>=3)for(let j=-2;j<=2;j++){
   let a=[x+j*.26,y+1.16,z],c=[x+j*.26,y+.76,z+i*.52];
   m.quad(a,c,[c[0]+.048,c[1],c[2]],[a[0]+.048,a[1],a[2]],oak);
  }
  if(step>=4)for(let j=0;j<8;j++){
   const h=.15+j*.075;
   box(i*.53,h,0,.053,.071,.88,lime);
   for(let k of [-1,1])box(k*.345,h,i*.442,.38,.071,.043,lime);
  }
  if(step>=5){
   const end=i===1&&step===5?.06:.61;
   m.quad([x-.61,y+1.17,z],[x-.61,y+.745,z+i*.55],[x+end,y+.745,z+i*.55],[x+end,y+1.17,z],[.27,.37,.39]);
  }
 }
 for(let j=0;j<5;j++)box(.12,.03+j*.046,.66,.78-j*.045,.04,.108,beam);
 if(step>=3){
  for(const i of [-1,1])box(.59+i*.092,0,.51,.021,1.02,.023,oak);
  for(let j=1;j<=8;j++)box(.59,j*.11,.516,.206,.018,.024,beam);
 }
}
function scenery(life,h,editing=false){let m=meshBuilder(),designInk=null;
if(D){
  const ink=[];
  const stats=life.strategy?.status?.()||{};
  for(const [i,b] of life.houses.entries()){
   if(b.frame){if(life.flat(b.x,b.z,.65))siteArt(m,b,T.height(T.sample(h,b.x,b.z)));continue;}
   const recipe=root.Patterns?.choose(b,i,D.environment(T,h,b.x,b.z,life.nodes),stats);
   const home=D.buildings(T,h,[{...b,recipe}],life.nodes,(x,z,r)=>life.flat(x,z,r));
   const tiles=[[.68,.30,.18],[.30,.40,.43],[.54,.30,.21],[.68,.41,.24],[.37,.48,.46]];
   const tint=tiles[Math.floor(T.hash(b.x,b.z+5)*tiles.length)];
   if(!recipe)for(let i=0;i<home.c.length;i+=3){
    const c=home.c;
    if(c[i]>.54&&c[i]<.81&&c[i+1]<.57&&c[i+2]<.49){
     const weight=.88+.15*c[i];for(let j=0;j<3;j++)c[i+j]=weight*tint[j];
    }
   }
   if(b.loft)for(const coords of [home.p,home.l])for(let i=1;i<coords.length;i+=3)coords[i]+=.54;
   m.append(home);for(const n of home.l)ink.push(n);
  }
  designInk=new Float32Array(ink);
  let stamp=life.revision+":"+life.houses.map(b=>b.id).join(",")+":"+life.nodes.map(b=>b.id).join(",");
  if(!editing&&(pathLife!==life||pathStamp!==stamp)){pathGeometry=D.paths(T,h,life);pathLife=life;pathStamp=stamp;}
}else for(let b of life.houses){if(!life.flat(b.x,b.z,.65))continue;let x=b.x,z=b.z,y=T.height(T.sample(h,x,z)),wall=[.82,.77,.61],roof=[.64,.32,.20];m.box(x,y,z,1.08,.61,.88,wall);let a=[x-.64,y+.6,z-.54],c=[x+.64,y+.6,z-.54],d=[x-.64,y+.6,z+.54],e=[x+.64,y+.6,z+.54],f=[x-.64,y+1.0,z],g=[x+.64,y+1.0,z];m.quad(a,f,g,c,roof);m.quad(f,d,e,g,roof);m.tri(a,d,f,wall);m.tri(c,g,e,wall);m.box(x,y,z+.447,.23,.39,.035,[.35,.31,.25]);m.box(x-.32,y+.30,z+.45,.18,.14,.035,[.39,.49,.48]);m.box(x+.36,y+.78,z-.20,.17,.35,.18,[.69,.65,.56]);m.box(x+.36,y+1.12,z-.20,.22,.06,.23,[.53,.44,.36]);m.box(x+.31,y+.28,z+.45,.18,.18,.035,[.34,.44,.43]);m.box(x+.31,y+.28,z+.474,.025,.18,.012,[.73,.65,.49]);m.box(x+.31,y+.36,z+.475,.18,.025,.012,[.73,.65,.49]);for(let i=0;i<6;i++){let zz=-.45+i*.18,yy=y+1.006-Math.abs(zz)*.74;m.box(x,yy, z+zz,1.29,.018,.023,[.47,.26,.18]);}m.box(x,y-.01,z+.56,.31,.045,.24,[.60,.58,.48]);}
const market=life.strategy?.market?.();
for(const b of life.houses){
 if(b.frame||!life.strategy||!life.flat(b.x,b.z,.65))continue;
 const x=b.x,z=b.z,y=T.height(T.sample(h,x,z)),wood=[.39,.25,.15],oak=[.74,.54,.31];
 const colour=({school:[.17,.42,.52],forge:[.66,.23,.13],orchard:[.37,.56,.24]})[b.trade]||oak;
 const angle=(b.facing||0)*Math.PI/2;
 function box(u,v,w,l,r,d,c){m.box(x+u*Math.cos(angle)+w*Math.sin(angle),y+v,z-u*Math.sin(angle)+w*Math.cos(angle),l,r,d,c,angle);}
 // Roof forms and details are stable for each household across reloads.
 const family=Number(b.id.split("-")[1])%4,rise=b.loft?.54:0;
 const slate=[.23,.37,.39],lime=[.96,.88,.69],brick=[.63,.27,.15],glass=[.17,.31,.34];
 function point(u,v,w){return [x+u*Math.cos(angle)+w*Math.sin(angle),y+v,z-u*Math.sin(angle)+w*Math.cos(angle)];}
 function gable(u,v,w,r,d,tint){
  for(const side of [-1,1]){
   m.quad(point(u,v+r,w-d),point(u+side*r,v,w-d),point(u+side*r,v,w+d),point(u,v+r,w+d),tint);
   m.tri(point(u-r,v,w+side*d),point(u+r,v,w+side*d),point(u,v+r,w+side*d),lime);
  }
  box(u,v+r,w,.03,.03,2*d+.04,wood);
 }
 if(!root.Patterns&&(family===1||b.trade==="school")){
  box(0,.69+rise,.25,.34,.26,.31,lime);gable(0,.95+rise,.26,.21,.22,slate);
  box(0,.74+rise,.413,.16,.16,.02,glass);box(0,.74+rise,.428,.017,.16,.01,lime);
 }else if(!root.Patterns&&family===2){
  box(-.29,.65+rise,-.15,.15,.63,.15,brick);box(-.29,1.25+rise,-.15,.2,.06,.2,wood);
 }else if(family===3){
  for(const side of [-1,1]){box(.55*side,.07,.24,.15,.19,.42,wood);box(.55*side,.26,.24,.14,.07,.38,[.36,.51,.22]);}
 }
 if(b.jar){
  const [u,v,w]=point(.57,0,.28);
  m.cone(u,v,w,.11,.21,.145,brick,10);m.cone(u,v+.21,w,.145,.065,.084,brick,10);
  m.cone(u,v+.276,w,.066,.005,.066,b.full?[.32,.63,.69]:wood,10);
 }
 if(b.lamp){box(.20,.37,.52,.07,.116,.077,[1,.69,.19]);box(.2,.49,.52,.093,.026,.095,wood);}
 if(b.bed){
  box(-.63,0,.58,.31,.115,.53,wood);
  for(let j=0;j<6;j++){
   const [u,v,w]=point(-.7+j%2*.121,.115,.41+Math.floor(j/2)*.16);
   m.orb(u,v,w,.082,b.ripe?.245:b.watered?.159:.089,b.ripe?[.65,.68,.22]:[.35,.49,.21],6);
  }
 }
 if(b.planned){
  const plaster=family%2?[.86,.74,.52]:[.74,.81,.72];
  box(-.51,0,-.03,.44,.66,.72,plaster);
  gable(-.51,.66,-.03,.29,.43,slate);
  box(-.55,.22,.34,.19,.23,.025,glass);
  box(-.55,.22,.36,.02,.23,.02,lime);
  for(let k=0;k<4;k++)box(.41+k*.085,.02,-.66,.068,.19,.21,k%2?brick:lime);
 }
 if(b.extension==="pantry"){
  box(0,0,-.63,.69,.57,.51,oak);gable(0,.56,-.63,.40,.34,brick);
  for(let k=-2;k<=2;k++)box(k*.13,0,-.89,.022,.56,.024,wood);
  box(0,.23,-.91,.24,.18,.025,glass);
 }else if(b.extension==="pump"){
  const [u,,w]=point(.57,0,-.62);
  m.cone(u,y,w,.19,1.38,.06,slate,6);
  m.cone(u,y+.08,w,.28,.42,.28,[.52,.64,.61],10);
  m.cone(u,y+.5,w,.3,.08,.16,wood,10);
 }
 if(b.loft){
  box(0,0,0,1.02,.55,.91,[.78,.69,.53]);box(0,.51,0,1.1,.06,.96,wood);
  box(0,.08,.46,.25,.4,.035,wood);
  for(let i of [-1,1]){
   box(i*.32,.19,.46,.22,.23,.03,[.19,.31,.32]);
   box(i*.52,.2,0,.03,.23,.34,[.19,.31,.32]);
  }
 }
 if(b.porch){
  box(0,.03,.58,1.16,.08,.36,oak);
  for(let i of [-1,1])box(i*.47,.1,.69,.05,.48,.05,wood);
  for(let i=-3;i<=3;i++)box(i*.16,.56,.58,.159,.05,.43,i%2?colour:[.94,.85,.64]);
 }
 if(b.trade){
  box(-.55,0,-.37,.032,1.58,.032,wood);box(-.38,1.32,-.37,.34,.22,.025,colour);
  if(b.trade==="orchard")for(let i of [-1,1]){
   m.box(x+i*.73,y,z,.08,.49,.08,wood);m.orb(x+i*.73,y+.29,z,.24,.56,colour,8);
   m.orb(x+i*.73,y+.56,z+.19,.072,.14,[.9,.3,.11],6);
  }
  if(b.trade==="forge"){box(.32,.4,-.28,.22,.99,.21,wood);box(.32,1.36,-.28,.28,.08,.26,colour);}
  if(b.trade==="school"){box(0,b.loft?1.54:1,0,.24,.32,.24,[.91,.85,.69]);m.cone(x,y+(b.loft?1.86:1.32),z,.23,.27,.23,colour,4);}
 }
 if(market?.host===b.id){m.begin();
  for(let i of [-1,1])box(i*.38,0,1.02,.04,.74,.04,wood);
  box(0,.14,1.05,.88,.19,.29,oak);
  for(let i=-3;i<=3;i++){
   box(i*.13,.71,1.02,.13,.055,.44,i%2?[.84,.29,.14]:[.99,.91,.71]);
   box(i*.115,.33,1.06,.096,.1,.13,i%2?[.82,.58,.15]:[.42,.57,.22]);
  }
  m.finish("market",b,y,angle);
 }
 if(b.building){
  const ht=.55+.88*b.building.done/b.building.total;
  for(let i of [-1,1])for(let j of [-1,1]){
   box(i*.63,0,j*.57,.047,ht+.24,.047,wood);
   box(0,ht,j*.57,1.38,.06,.11,oak);
   box(i*.63,ht,0,.09,.05,1.24,oak);
  }
 }
}
for(let a of life.nodes){if(!life.dry(a.x,a.z))continue;let x=a.x,z=a.z,y=T.height(T.sample(h,x,z));m.begin();if(a.kind==="spring"){m.cone(x,y,z,.53,.11,.50,[.63,.65,.56],14);m.cone(x,y+.115,z,.40,.017,.40,[.38,.65,.72],16);for(let i=0;i<6;i++){let t=i*Math.PI/3;m.orb(x+Math.cos(t)*.46,y+.06,z+Math.sin(t)*.46,.13,.20,[.71,.71,.62],7);}}else{for(let i=0;i<3;i++){let t=i*2.4;m.orb(x+Math.cos(t)*.19,y,z+Math.sin(t)*.19,.27,.45,[.35,.52,.29],8);}let count=Math.ceil(a.stock/2);for(let i=0;i<count;i++){let t=i*2.4;m.orb(x+Math.cos(t)*.27,y+.24+(i%2)*.12,z+Math.sin(t)*.27,.065,.13,[.75,.24,.24],6);}}m.finish(a.kind,a,y);}
if(life.adventure?.station){const b=life.adventure.station;if(life.flat(b.x,b.z,.65)){let x=b.x,z=b.z,y=T.height(T.sample(h,x,z)),stone=[.68,.69,.62],plaster=[.91,.87,.76],wood=[.46,.34,.23],roof=[.42,.53,.52];
  m.begin();m.box(x,y,z,1.18,.13,1.0,stone);m.box(x,y+.13,z,.67,1.34,.67,plaster);m.box(x,y+.20,z+.35,.20,.38,.025,wood);
  for(let k of [-1,1]){m.box(x+k*.34,y+.91,z,.024,.21,.19,[.27,.40,.42]);m.box(x,y+.88,z+k*.34,.18,.21,.023,[.27,.40,.42]);}
  m.box(x,y+1.44,z,.91,.11,.90,stone);m.box(x,y+1.55,z,.54,.47,.54,[.79,.85,.79]);
  for(let k of [-1,1])for(let j of [-1,1])m.box(x+k*.27,y+1.53,z+j*.27,.045,.49,.045,wood);
  m.cone(x,y+2.02,z,.47,.31,.03,roof,8,Math.PI/8);m.box(x,y+2.29,z,.035,.22,.035,wood);
  m.box(x+.57,y+.08,z+.35,.28,.13,.35,stone);m.box(x+.57,y,z+.55,.35,.09,.38,stone);
  for(let i=0;i<4;i++){let y0=y+.27+i*.18;m.box(x-.34,y0,z+.16,.024,.022,.12,[.70,.66,.56]);}
  m.box(x-.54,y,z-.42,.055,1.42,.055,wood);m.tri([x-.54,y+1.42,z-.42],[x-.54,y+1.16,z-.42],[x-.91,y+1.31,z-.42],[.65,.30,.17]);
  m.finish("station",b,y);
 }}
 districtArt(m,life,h);infrastructure(m,life,h);let result=m.out();
if(D){
  // Keep subtle roof detail and outlines, without tracing each footpath triangle.
  let seams=root.AtlasIllustration?root.AtlasIllustration.creases(result,.16):new Float32Array(),ink=new Float32Array(seams.length+designInk.length);
  ink.set(seams);ink.set(designInk,seams.length);
  if(!editing&&pathGeometry)m.append(pathGeometry);result=m.out();result.ink=ink;
}
return result;}
// Stable clothing and proportions from the resident's identity.
const dyes=[[.84,.33,.16],[.21,.45,.39],[.53,.29,.24],[.32,.37,.57],[.82,.60,.21],[.53,.36,.49]];
const skinTones=[[.93,.72,.5],[.70,.45,.29],[.47,.29,.20],[.82,.57,.39]];
const yarn=[[.22,.16,.13],[.36,.24,.14],[.67,.45,.26],[.29,.24,.20]];
function portrait(a,king){
 const id=Number(a.id.split("-")[1])||0,choice=(set,n)=>set[Math.floor(T.hash(id,n)*set.length)];
 return {size:king?1.16:.87+.16*T.hash(id,32),skin:king?skinTones[0]:choice(skinTones,28),coat:king?[.79,.22,.09]:dyes[(id-1)%6],hair:choice(yarn,13),hat:id%4};
}
function people(life,h){let m=meshBuilder();
 for(const b of life.houses){
  if(b.extension!=="pump"||!life.flat(b.x,b.z,.65))continue;
  const a=(b.facing||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
  const x=b.x+.57*c-.55*s,z=b.z-.57*s-.55*c,y=T.height(T.sample(h,b.x,b.z))+1.36;
  const pt=(angle,r)=>[x+c*r*Math.cos(angle),y+r*Math.sin(angle),z-s*r*Math.cos(angle)];
  for(let k=0;k<8;k++){
   const t=life.clock*1.8+k*Math.PI/4;
   m.quad(pt(t,.04),pt(t+.28,.04),pt(t+.41,.36),pt(t+.08,.36),k%2?[.92,.86,.70]:[.7,.31,.16]);
  }
  m.orb(x,y-.07,z,.072,.14,[.25,.25,.23],6);
 }
for(let a of [life.player,...life.agents]){if(a===life.player&&life.works?.aboard)continue;if(!life.dry(a.x,a.z))continue;let king=a===life.player,look=portrait(a,king),s=look.size,x=a.x,z=a.z,y=a.y+(king&&a.hop>0?Math.sin(Math.PI*a.hop/.48)*.64:0),ang=a.heading,sin=Math.sin(ang),cos=Math.cos(ang),skin=look.skin,coat=look.coat,swing=a.moving?Math.sin(a.step)*.105*s:0,bob=a.moving?Math.abs(Math.sin(a.step))*.035*s:0;
m.begin();
const role=king?"player":"resident",clothes=design(role,a.id);
if(clothes){coat=root.Patterns.paints[clothes.paint][2];look.hat=clothes.form+1;}
let off=(u,v)=>[x+u*cos+v*sin,z-u*sin+v*cos];
for(let k of [-1,1]){let [xx,zz]=off(k*.070*s,k*swing);m.box(xx,y,zz,.09*s,.105*s,.15*s,[.35,.32,.26],ang);m.box(xx,y+.095*s,zz,.085*s,.29*s,.09*s,[.64,.57,.40],ang);}
m.cone(x,y+.34*s+bob,z,.135*s,.32*s,.10*s,coat,8,ang);for(let k of [-1,1]){let [xx,zz]=off(k*.155*s,-k*swing*.5);m.orb(xx,y+.32*s+bob,zz,.045*s,.29*s,skin,7);}
m.orb(x,y+.64*s+bob,z,.105*s,.22*s,skin,10);for(let k of [-1,1]){let [xx,zz]=off(k*.040*s,.096*s);m.orb(xx,y+.72*s+bob,zz,.028*s,.053*s,[.24,.23,.20],6);}
let [mx,mz]=off(0,.102*s);m.box(mx,y+.72*s+bob,mz,.053*s,.013*s,.009*s,[.65,.26,.23],ang);
m.cone(x,y+.613*s+bob,z,.122*s,.058*s,.112*s,king?[.94,.78,.38]:[.93,.88,.72],9,ang);
if(clothes){
 const trim=root.Patterns.paints[clothes.paint][3];
 for(let j=0;j<Math.round(clothes.detail/25);j++)m.cone(x,y+(.38+j*.05)*s+bob,z,(.136-j*.005)*s,.018*s,(.134-j*.005)*s,trim,8,ang);
}
if(king){m.cone(x,y+.84*s+bob,z,(clothes?.12+.045*clothes.form:.17)*s,.025*s,.15*s,[.55,.38,.20],12,ang);m.cone(x,y+.86*s+bob,z,.105*s,.095*s,.09*s,[.86,.67,.38],10,ang);let [xx,zz]=off(0,-.15*s);m.box(xx,y+.36*s+bob,zz,.22*s,.28*s,.11*s,[.69,.43,.24],ang);}else{m.cone(x,y+.794*s+bob,z,.12*s,.09*s,.078*s,look.hair,9,ang);
 if(look.hat===1){m.cone(x,y+.823*s+bob,z,.196*s,.036*s,.172*s,[.83,.66,.33],10,ang);m.cone(x,y+.85*s+bob,z,.11*s,.09*s,.064*s,[.86,.72,.41],9,ang);}
 if(look.hat===2){let [px,pz]=off(0,-.096*s);m.orb(px,y+.778*s+bob,pz,.072*s,.14*s,look.hair,7);}
 if(look.hat===3)m.orb(x,y+.80*s+bob,z,.125*s,.14*s,coat,9);
 if(a.wood>0){let [xx,zz]=off(0,-.19*s);for(let k=0;k<Math.min(3,a.wood);k++)m.box(xx+(k-1)*.065,y+.29*s,zz,.055*s,.47*s,.075*s,[.53,.37,.19],ang+.2);}if(/Tending|Working|Milling|Harvesting/.test(a.action)){let [xx,zz]=off(.25*s,.12*s);m.box(xx,y+.08*s,zz,.035,.45*s,.035,[.46,.32,.19],ang);m.box(xx,y+.08*s,zz,.21*s,.08*s,.06*s,[.45,.46,.40],ang);}}m.finish(role,a,y,ang);}
vessels(m,life,h);adventureArt(m,life,h);return m.out();}
function wildlife(m,a,life,h){
 m.begin();animalBody(m,a,life,h);m.finish(a.kind,a,T.height(T.sample(h,a.x,a.z)),a.heading);
}
function animalBody(m,a,life,h){
 const variant=design(a.kind,a.id)?design(a.kind,a.id).detail/100:T.hash(Number(String(a.id).split("-").pop())||0,76);
 let {x,z,heading:ang,kind}=a,v=T.sample(h,x,z),y=T.height(v),t=life.clock,cs=Math.cos(ang),sn=Math.sin(ang),off=(u,w)=>[x+u*cs+w*sn,z-u*sn+w*cs],dark=[.19,.24,.23];
 if(kind==="hare"){let hop=a.moving?Math.abs(Math.sin(t*12+x))*.14:0;y+=hop;let fur=variant>.52?[.60,.43,.26]:[.46,.38,.30];m.ellipsoid(x,y+.16,z,.16,.16,.24,ang,fur,7);let [xx,zz]=off(0,.17);m.ellipsoid(xx,y+.27,zz,.12,.13,.14,ang,[.70,.54,.38],7);for(let k of [-1,1]){let [ex,ez]=off(k*.067,.16);m.ellipsoid(ex,y+.47,ez,.04,.16,.05,ang,fur,6);m.ellipsoid(ex,y+.47,ez+.016,.021,.12,.025,ang,[.80,.58,.48],5);let [ix,iz]=off(k*.10,.24);m.orb(ix,y+.27,iz,.022,.044,dark,5);}let [tx,tz]=off(0,-.23);m.orb(tx,y+.12,tz,.08,.12,[.85,.80,.67],6);return;}
 if(kind==="deer"){let fur=variant>.5?[.66,.36,.16]:[.53,.31,.16],pace=a.moving?Math.sin(t*8+x)*.07:0;for(let u of [-1,1])for(let w of [-1,1]){let [xx,zz]=off(u*.115,w*.23+u*w*pace);m.box(xx,y,zz,.049,.46,.055,[.35,.28,.21],ang);m.box(xx,y,zz,.07,.07,.085,dark,ang);}
   m.ellipsoid(x,y+.48,z,.19,.24,.40,ang,fur,9);let [nx,nz]=off(0,.29);m.ellipsoid(nx,y+.68,nz,.115,.25,.15,ang,fur,7);let [xx,zz]=off(0,.40);m.ellipsoid(xx,y+.88,zz,.13,.13,.17,ang,[.65,.45,.30],7);for(let k of [-1,1]){let [ex,ez]=off(k*.14,.42);m.ellipsoid(ex,y+.96,ez,.10,.035,.065,ang,[.74,.54,.36],6);let [ax,az]=off(k*.075,.31);if(variant>.43){m.box(ax,y+.96,az,.025,.17,.027,[.59,.48,.34],ang);m.box(ax+k*.045*cs,y+1.07,az-k*.045*sn,.10,.025,.025,[.59,.48,.34],ang);}
 let [ix,iz]=off(k*.10,.476);m.orb(ix,y+.89,iz,.019,.038,dark,5);
 if(variant<=.43)for(let j=0;j<3;j++){let [sx,sz]=off(k*.163,j*.113-.16);m.orb(sx,y+.55,sz,.03,.053,[.92,.8,.58],5);}}return;}
 if(kind==="gull"){let altitude=(a.mode==="Watching fish"?1.05:2.1)+.30*Math.sin(t*.8+x);y=Math.max(y,.08)+altitude;let [fx,fz]=off(0,.21),[tx,tz]=off(0,-.28),body=[.94,.93,.85],gray=[.67,.73,.74],flap=.19+.26*Math.sin(t*7+x);m.ellipsoid(x,y,z,.09,.09,.25,ang,body,7);m.orb(fx,y-.025,fz,.085,.16,body,7);let [bx,bz]=off(0,.33);m.tri([fx,y+.02,fz],[bx,y+.02,bz],[fx,y-.035,fz],[.84,.56,.16]);for(let k of [-1,1]){let [wx,wz]=off(k*.43,-.04),[ix,iz]=off(k*.23,.09),[ex,ez]=off(k*.65,-.14);m.tri([x,y,z],[wx,y+flap,wz],[ix,y+.03,iz],gray);m.tri([wx,y+flap,wz],[ex,y+flap*.65,ez],[ix,y+.03,iz],dark);m.tri([x,y,z],[tx,y-.01,tz],[wx,y+flap,wz],body);}return;}
 if(kind==="butterfly"){
  y+=.44+.15*Math.sin(t*5+x);const wing=.13*Math.sin(t*13);
  for(const k of [-1,1]){
   const pt=(u,v)=>{const [xx,zz]=off(k*u,v);return [xx,y+wing*u/.18,zz];};
   const tint=x>0?[.93,.56,.17]:[.95,.78,.38];
   m.quad(pt(0,0),pt(.17,.045),pt(.19,.13),pt(.066,.095),dark);
   m.tri(pt(.004,.005),pt(.144,.044),pt(.15,.111),tint);
   m.quad(pt(0,0),pt(.15,.035),pt(.13,-.086),pt(.035,-.069),tint);
   m.orb(...pt(.102,-.032),.019,.023,dark,5);
  }
  m.ellipsoid(x,y,z,.014,.014,.08,ang,dark,6);return;
 }
 if(kind==="fish"){for(let i=0;i<5;i++){let [xx,zz]=off(((i%3)-1)*.22,Math.floor(i/3)*.30-.28);if(T.sample(h,xx,zz)>=1)continue;let w=.06*Math.sin(t*5+i),[fx,fz]=[xx+sn*.17,zz+cs*.17],tx=xx-sn*.14,tz=zz-cs*.14,col=[.16,.35,.37];m.tri([fx,.032,fz],[xx+cs*.067,.035,zz-sn*.067],[tx,.03,tz],col);m.tri([fx,.032,fz],[tx,.03,tz],[xx-cs*.067,.035,zz+sn*.067],[.30,.51,.49]);m.tri([tx,.03,tz],[tx-sn*.1+cs*(.065+w),.03,tz-cs*.1-sn*.065],[tx-sn*.1-cs*(.065-w),.03,tz-cs*.1+sn*.065],col);}return;}
 if(kind==="seal"){let swimming=v<1,y0=swimming?.035:y+.12;let col=[.42,.48,.49];m.ellipsoid(x,y0+.08,z,.22,.13,.45,ang,col,8);let [xx,zz]=off(0,.31);m.ellipsoid(xx,y0+.13,zz,.14,.13,.17,ang,[.53,.55,.52],7);for(let k of [-1,1]){let [fx,fz]=off(k*.22,.07);m.ellipsoid(fx,y0+.02,fz,.19,.035,.085,ang+k*.5,col,6);}let [tx,tz]=off(0,-.43);m.ellipsoid(tx,y0+.02,tz,.18,.03,.13,ang,col,6);return;}
}
function adventureArt(m,life,h){
 const a=life.adventure;if(!a)return;for(let animal of a.animals||[])wildlife(m,animal,life,h);
 if(a.pet&&life.dry(a.pet.x,a.pet.z))wildlife(m,{...a.pet,kind:"hare"},life,h);
 if(a.camp&&life.dry(a.camp.x,a.camp.z)){m.begin();let {x,z}=a.camp,y=T.height(T.sample(h,x,z)),roof=[.72,.54,.32],e=[x-.6,y,z-.48],f=[x+.6,y,z-.48],g=[x-.6,y,z+.48],j=[x+.6,y,z+.48],k=[x,y+.95,z-.48],l=[x,y+.95,z+.48];m.quad(e,k,l,g,roof);m.quad(k,f,j,l,[.86,.70,.45]);m.tri(e,f,k,[.92,.86,.73]);m.tri(g,l,j,[.53,.36,.22]);for(let i=0;i<8;i++){let t=i*Math.PI/4;m.orb(x+1+Math.cos(t)*.25,y,z+Math.sin(t)*.25,.09,.10,[.52,.53,.48],6);}if(!a.weather.rain){m.cone(x+1,y+.04,z,.16,.27+Math.sin(life.clock*10)*.07,0,[.93,.42,.13],7);}m.finish("camp",a.camp,y);}
 // Chimney wisps indicate inhabited houses, rather than decorative buildings.
 if(!a.weather.rain)for(let b of life.houses){if(b.frame||!life.flat(b.x,b.z,.65))continue;let y=T.height(T.sample(h,b.x,b.z));for(let i=0;i<3;i++){let f=(life.clock*.28+i/3)%1;m.ellipsoid(b.x+.28+f*.34,y+(b.loft?1.72:1.2)+f*.72,b.z-.16+f*.12,.06+f*.09,.07+f*.07,.06+f*.09,0,[.73+f*.12,.76+f*.10,.74+f*.09],6);}}
}
// Expedition objects are formed from the same low-poly geometry vocabulary.
function fieldSites(sites,h,notes=[],outpost=null){let m=meshBuilder();for(let s of sites){let v=T.sample(h,s.x,s.z);if(v<1)continue;let x=s.x,z=s.z,y=T.height(v),stone=[.48,.47,.42],wood=[.60,.45,.29],cream=[.91,.87,.70],done=notes.some(n=>n.id===s.id);
  m.begin();if(s.kind==="basalt"){for(let i=0;i<8;i++){let a=i*2.4,r=.38+(i%3)*.22,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,yy=T.height(T.sample(h,xx,zz));if(T.sample(h,xx,zz)<1)continue;m.cone(xx,yy,zz,.22+(i%3)*.04,.57+(i%4)*.25,.20,[.40+(i%3)*.025,.39,.36],6,.2);}}
  else if(s.kind==="crater"){for(let i=0;i<7;i++){let a=i*Math.PI*2/7,xx=x+Math.cos(a)*.55,zz=z+Math.sin(a)*.55,yy=T.height(T.sample(h,xx,zz));if(T.sample(h,xx,zz)>=1)m.orb(xx,yy,zz,.24,.35,stone,6);}}
  else if(s.kind==="pool"){m.cone(x,y+.016,z,.73,.09,.69,[.69,.67,.54],12);m.cone(x,y+.108,z,.55,.018,.55,[.27,.55,.57],14);for(let i=0;i<5;i++){let a=i*1.256;m.orb(x+Math.sin(a)*.64,y+.07,z+Math.cos(a)*.64,.15,.21,stone,6);}}
  else{let broad=s.kind==="grove";for(let i=0;i<(broad?3:1);i++){let xx=x+(i-1)*.46*(broad?1:0),zz=z+(i%2)*.38,yy=T.height(T.sample(h,xx,zz));if(T.sample(h,xx,zz)<1)continue;m.cone(xx,yy,zz,.085,.83,.036,wood,7);for(let j=0;j<3;j++)m.orb(xx+(broad?.03:.22)*j,yy+.52+j*.26,zz-(broad?.02:.1)*j,.39-j*.065,.39,[.38+j*.045,.52+j*.025,.33],9);}}
  m.finish(s.kind,s,y);
  // A survey post identifies a real landmark; green flag indicates a recorded observation.
  let px=x+.65,pz=z+.43,py=T.height(T.sample(h,px,pz));if(T.sample(h,px,pz)<1){px=x;pz=z;py=y;}
  m.box(px,py,pz,.06,.93,.06,wood);m.tri([px,py+.93,pz],[px,py+.59,pz],[px+.43,py+.80,pz],done?[.44,.63,.43]:cream);
 }
 if(outpost){m.begin();let {x,z,kind}=outpost,y=T.height(T.sample(h,x,z)),wall=[.90,.87,.77],stone=[.71,.72,.64],wood=[.43,.34,.25],roof=[.66,.44,.30];
  m.box(x,y,z,1.45,.10,1.12,stone);m.box(x,y+.10,z,1.23,.70,.90,wall);
  let a=[x-.72,y+.80,z-.54],b=[x+.72,y+.80,z-.54],c=[x+.72,y+.80,z+.54],d=[x-.72,y+.80,z+.54],e=[x-.72,y+1.13,z],f=[x+.72,y+1.13,z];
  m.quad(a,e,f,b,roof);m.quad(e,d,c,f,roof);m.tri(a,d,e,wall);m.tri(b,f,c,wall);
  m.box(x,y+.10,z+.46,.27,.50,.03,wood);for(let k of [-1,1])m.box(x+k*.38,y+.44,z+.46,.21,.23,.038,[.33,.46,.46]);
  m.box(x+.76,y,z+.63,.12,.48,.12,wood);m.box(x-.76,y,z+.63,.12,.48,.12,wood);m.box(x,y+.48,z+.67,1.62,.08,.55,wood);
  if(kind==="research"){m.box(x-.86,y,z-.22,.48,.70,.48,stone);m.orb(x-.86,y+.69,z-.22,.31,.30,[.50,.63,.63],12);m.box(x-.86,y+.92,z-.42,.07,.13,.32,wood);}
  else{for(let k of [-1,1])m.box(x+k*.31,y+.04,z+.77,.32,.32,.31,wood);}
  m.box(x+.84,y,z-.63,.035,1.65,.035,wood);m.tri([x+.84,y+1.65,z-.63],[x+.84,y+1.38,z-.63],[x+1.24,y+1.53,z-.63],kind==="research"?[.35,.52,.59]:[.69,.43,.29]);
  m.finish(kind,outpost,y);
 }
 return m.out();}
// Use the production builders with an isolated, flat plot.
function preview(recipe){
 study=recipe;
 try{
  const k=recipe.kind,water=["boat","fish","seal"].includes(k),h=new Float32Array(T.N*T.N).fill(water?-1:2.2);
  const y=T.height(h[0]),o={x:0,z:0,y,heading:0,id:"person-1",kind:k,progress:.77,stock:12,bx:0,bz:1.6,step:0};
  const life={dry:()=>true,flat:()=>true,houses:[],nodes:[],agents:[],clock:.3,adventure:{animals:[],weather:{}},
   works:{sites:[],active:()=>true,windy:()=>true,grain:0}};
  let mesh;
  if(["trade","research"].includes(k))mesh=fieldSites([],h,[],o);
  else if(["crater","basalt","pool","grove","tree"].includes(k))mesh=fieldSites([o],h);
  else if(["player","resident","camp","deer","hare","butterfly","gull","seal","fish","boat"].includes(k)){
   life.player={...o,x:10};life.dry=x=>x===0;
   if(k==="player")life.player=o;
   else if(k==="resident")life.agents.push(o);
   else if(k==="camp")life.adventure.camp=o;
   else if(k==="boat")life.works.sites.push({...o,kind:"dock",boat:{...o,path:[]}});
   else life.adventure.animals.push(o);
   mesh=people(life,h);
  }else{
   if(k==="station")life.adventure.station=o;
   else if(k==="market"){life.houses=[o];life.strategy={market:()=>({host:o.id})};}
   else if(["berries","spring"].includes(k))life.nodes.push(o);
   else life.works.sites.push(o);
   mesh=scenery(life,h,true);
   if(["mill","meadow"].includes(k)){const m=meshBuilder();m.append(mesh);vessels(m,life,h);mesh=m.out();}
  }
  mesh.l=mesh.ink||new Float32Array();
  return mesh;
 }finally{study=null;}
}
root.IslandArt={scenery,people,fieldSites,preview};
})(globalThis);
