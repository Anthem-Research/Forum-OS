/* Small sculptural characters and objects, using the terrain renderer's shared palette. */
(function(root){"use strict";
const T=root.IslandTerrain,D=root.WorldDesign;
let pathLife=null,pathStamp="",pathGeometry=null;
function meshBuilder(){let p=[],n=[],c=[];function tri(a,b,d,col){let u=b.map((v,i)=>v-a[i]),v=d.map((x,i)=>x-a[i]),nn=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...nn)||1;nn=nn.map(x=>x/len);p.push(...a,...b,...d);for(let i=0;i<3;i++){n.push(...nn);c.push(...col);}}
function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col);}
function box(x,y,z,w,h,d,col,ang=0){let cos=Math.cos(ang),sin=Math.sin(ang),v=(a,b,c)=>[x+a*cos+c*sin,y+b,z-a*sin+c*cos],a=v(-w/2,0,-d/2),b=v(w/2,0,-d/2),e=v(-w/2,h,-d/2),f=v(w/2,h,-d/2),j=v(-w/2,0,d/2),k=v(w/2,0,d/2),l=v(-w/2,h,d/2),m=v(w/2,h,d/2);quad(e,l,m,f,col);quad(a,e,f,b,col);quad(b,f,m,k,col);quad(k,m,l,j,col);quad(j,l,e,a,col);}
function cone(x,y,z,r,h,top,col,seg=10,ang=0,sy=1){for(let i=0;i<seg;i++){let a=ang+i*2*Math.PI/seg,b=ang+(i+1)*2*Math.PI/seg,A=[x+r*Math.cos(a),y,z+r*Math.sin(a)*sy],B=[x+r*Math.cos(b),y,z+r*Math.sin(b)*sy],C=[x+top*Math.cos(b),y+h,z+top*Math.sin(b)*sy],D=[x+top*Math.cos(a),y+h,z+top*Math.sin(a)*sy];tri(A,C,B,col);if(top>0){tri(A,D,C,col);tri(D,[x,y+h,z],C,col);}}}
function orb(x,y,z,r,h,col,seg=10){cone(x,y,z,0,h*.35,r,col,seg);cone(x,y+h*.35,z,r,h*.35,r*.9,col,seg);cone(x,y+h*.7,z,r*.9,h*.3,0,col,seg);}
function append(mesh){for(let i=0;i<mesh.p.length;i++){p.push(mesh.p[i]);n.push(mesh.n[i]);c.push(mesh.c[i]);}}
function out(){return {p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c)};}return {tri,quad,box,cone,orb,append,out};}
function infrastructure(m,life,h){if(!life.works)return;
  const wood=[.58,.45,.31],stone=[.78,.75,.65],dark=[.35,.35,.29],wheat=[.83,.66,.28],grass=[.54,.63,.35];
  for(let s of life.works.sites){if(!life.works.active(s))continue;let x=s.x,z=s.z,y=T.height(T.sample(h,x,z));
    if(s.kind==="farm"){
      m.box(x,y+.006,z,1.72,.035,1.72,[.53,.44,.30]);
      for(let row=0;row<5;row++){let xx=x-.65+row*.325;m.box(xx,y+.044,z,.13,.025,1.53,[.39,.34,.25]);for(let i=0;i<6;i++){let zz=z-.64+i*.255,hh=.13+s.progress*.29,dx=(T.hash(row,i)-.5)*.07;m.cone(xx+dx,y+.07,zz,.028,hh,.009,grass,4);m.orb(xx+dx,y+.07+hh*.63,zz,.052,.10+s.progress*.05,wheat,5);}}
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
  }
}
function vessels(m,life,h){if(!life.works)return;for(let s of life.works.sites){let x=s.x,z=s.z,y=T.height(T.sample(h,x,z));if(s.kind==="mill"&&life.works.active(s)){
  let angle=life.clock*(life.works.windy(s)?1.25:.12);for(let i=0;i<4;i++){let a=angle+i*Math.PI/2,dx=Math.cos(a),dy=Math.sin(a),px=-dy,pY=dx,cx=x,cy=y+1.16,zz=z+.58;
  let v=(r,t)=>[cx+dx*r+px*t,cy+dy*r+pY*t,zz];m.quad(v(.08,-.045),v(.87,-.045),v(.87,.045),v(.08,.045),[.47,.37,.25]);m.quad(v(.25,.06),v(.82,.06),v(.82,.27),v(.32,.23),[.92,.89,.73]);}
  }else if(s.kind==="meadow"&&life.works.active(s)){for(let i=0;i<3;i++){let a=life.clock*.25+i*2.094,xx=x+Math.sin(a)*.48,zz=z+Math.cos(a)*.48,head=a+.9;for(let k of [-1,1])for(let j of [-1,1])m.box(xx+k*.10,y,zz+j*.15,.064,.13,.064,[.35,.32,.27]);m.orb(xx,y+.11,zz,.19,.28,[.88,.87,.77],8);m.orb(xx+Math.sin(head)*.22,y+.16,zz+Math.cos(head)*.22,.10,.18,[.37,.36,.31],7);}}
  else if(s.kind==="dock"){let b=s.boat;if(T.sample(h,b.x,b.z)>=1)continue;let bx=b.x,bz=b.z,ang=b.heading,cos=Math.cos(ang),sin=Math.sin(ang),v=(a,c,d)=>[bx+a*cos+d*sin,c,bz-a*sin+d*cos];
    let hull=[v(0,.23,.76),v(.34,.22,.35),v(.31,.22,-.43),v(0,.22,-.67),v(-.31,.22,-.43),v(-.34,.22,.35)],bottom=v(0,-.08,0);for(let i=0;i<hull.length;i++)m.tri(hull[i],bottom,hull[(i+1)%hull.length],[.52,.33,.19]);for(let i=1;i<hull.length-1;i++)m.tri(hull[0],hull[i],hull[i+1],[.73,.61,.43]);m.box(bx,.22,bz,.065,1.03,.065,[.43,.36,.25],ang);
    m.tri(v(.025,1.22,0),v(.025,.39,.0),v(.025,.39,.63),[.91,.89,.75]);m.tri(v(-.025,.98,-.04),v(-.025,.39,-.05),v(-.025,.39,-.48),[.79,.77,.63]);
    let q=v(.15,.24,-.18);m.orb(q[0],q[1],q[2],.12,.31,s.id===life.works.aboard?[.24,.39,.61]:[.64,.45,.29],7);m.orb(q[0],q[1]+.29,q[2],.098,.18,[.91,.73,.47],7);
    if(b.path.length){let wake=[.64,.82,.79];m.tri(v(-.12,.025,-.62),v(-.52,.025,-1.45),v(-.15,.025,-1.18),wake);m.tri(v(.12,.025,-.62),v(.52,.025,-1.45),v(.15,.025,-1.18),wake);}
  }
}}
function scenery(life,h,editing=false){let m=meshBuilder(),designInk=null;
if(D){
  const homes=D.buildings(T,h,life.houses,life.nodes,(x,z,r)=>life.flat(x,z,r));
  m.append(homes);designInk=homes.l;
  let stamp=life.revision+":"+life.houses.map(b=>b.id).join(",")+":"+life.nodes.map(b=>b.id).join(",");
  if(!editing&&(pathLife!==life||pathStamp!==stamp)){pathGeometry=D.paths(T,h,life);pathLife=life;pathStamp=stamp;}
}else for(let b of life.houses){if(!life.flat(b.x,b.z,.65))continue;let x=b.x,z=b.z,y=T.height(T.sample(h,x,z)),wall=[.82,.77,.61],roof=[.64,.32,.20];m.box(x,y,z,1.08,.61,.88,wall);let a=[x-.64,y+.6,z-.54],c=[x+.64,y+.6,z-.54],d=[x-.64,y+.6,z+.54],e=[x+.64,y+.6,z+.54],f=[x-.64,y+1.0,z],g=[x+.64,y+1.0,z];m.quad(a,f,g,c,roof);m.quad(f,d,e,g,roof);m.tri(a,d,f,wall);m.tri(c,g,e,wall);m.box(x,y,z+.447,.23,.39,.035,[.35,.31,.25]);m.box(x-.32,y+.30,z+.45,.18,.14,.035,[.39,.49,.48]);m.box(x+.36,y+.78,z-.20,.17,.35,.18,[.69,.65,.56]);m.box(x+.36,y+1.12,z-.20,.22,.06,.23,[.53,.44,.36]);m.box(x+.31,y+.28,z+.45,.18,.18,.035,[.34,.44,.43]);m.box(x+.31,y+.28,z+.474,.025,.18,.012,[.73,.65,.49]);m.box(x+.31,y+.36,z+.475,.18,.025,.012,[.73,.65,.49]);for(let i=0;i<6;i++){let zz=-.45+i*.18,yy=y+1.006-Math.abs(zz)*.74;m.box(x,yy, z+zz,1.29,.018,.023,[.47,.26,.18]);}m.box(x,y-.01,z+.56,.31,.045,.24,[.60,.58,.48]);}
for(let a of life.nodes){if(!life.dry(a.x,a.z))continue;let x=a.x,z=a.z,y=T.height(T.sample(h,x,z));if(a.kind==="spring"){m.cone(x,y,z,.53,.11,.50,[.63,.65,.56],14);m.cone(x,y+.115,z,.40,.017,.40,[.38,.65,.72],16);for(let i=0;i<6;i++){let t=i*Math.PI/3;m.orb(x+Math.cos(t)*.46,y+.06,z+Math.sin(t)*.46,.13,.20,[.71,.71,.62],7);}}else{for(let i=0;i<3;i++){let t=i*2.4;m.orb(x+Math.cos(t)*.19,y,z+Math.sin(t)*.19,.27,.45,[.35,.52,.29],8);}let count=Math.ceil(a.stock/2);for(let i=0;i<count;i++){let t=i*2.4;m.orb(x+Math.cos(t)*.27,y+.24+(i%2)*.12,z+Math.sin(t)*.27,.065,.13,[.75,.24,.24],6);}}}
infrastructure(m,life,h);let result=m.out();
if(D){
  // Keep subtle roof detail and outlines, without tracing each footpath triangle.
  let seams=root.AtlasIllustration?root.AtlasIllustration.creases(result,.16):new Float32Array(),ink=new Float32Array(seams.length+designInk.length);
  ink.set(seams);ink.set(designInk,seams.length);
  if(!editing&&pathGeometry)m.append(pathGeometry);result=m.out();result.ink=ink;
}
return result;}
function people(life,h){let m=meshBuilder();for(let a of [life.player,...life.agents]){if(a===life.player&&life.works?.aboard)continue;if(!life.dry(a.x,a.z))continue;let king=a===life.player,s=king?1.15:.88,x=a.x,z=a.z,y=a.y+(king&&a.hop>0?Math.sin(Math.PI*a.hop/.48)*.64:0),ang=a.heading,sin=Math.sin(ang),cos=Math.cos(ang),skin=[.92,.75,.47],coat=king?[.21,.39,.60]:[[.66,.48,.29],[.43,.59,.45],[.57,.42,.36],[.49,.49,.65],[.68,.64,.36]][Number(a.id.split("-")[1])-1]||[.48,.60,.43],swing=a.moving?Math.sin(a.step)*.105*s:0,bob=a.moving?Math.abs(Math.sin(a.step))*.035*s:0;
let off=(u,v)=>[x+u*cos+v*sin,z-u*sin+v*cos];
for(let k of [-1,1]){let [xx,zz]=off(k*.105*s,k*swing);m.box(xx,y,zz,.15*s,.16*s,.22*s,[.35,.32,.26],ang);m.box(xx,y+.13*s,zz,.12*s,.23*s,.12*s,[.64,.57,.40],ang);}
m.cone(x,y+.30*s+bob,z,.20*s,.28*s,.15*s,coat,8,ang);for(let k of [-1,1]){let [xx,zz]=off(k*.21*s,-k*swing*.5);m.orb(xx,y+.28*s+bob,zz,.075*s,.27*s,skin,7);}
m.orb(x,y+.52*s+bob,z,.205*s,.39*s,skin,10);for(let k of [-1,1]){let [xx,zz]=off(k*.078*s,.185*s);m.orb(xx,y+.72*s+bob,zz,.028*s,.053*s,[.24,.23,.20],6);}
let [mx,mz]=off(0,.198*s);m.box(mx,y+.64*s+bob,mz,.13*s,.027*s,.018*s,[.65,.26,.23],ang);
if(king){m.cone(x,y+.81*s+bob,z,.235*s,.105*s,.245*s,[.89,.65,.22],12,ang);for(let i=0;i<4;i++){let t=ang+i*Math.PI/2,xx=x+Math.sin(t)*.18*s,zz=z+Math.cos(t)*.18*s;m.cone(xx,y+.88*s+bob,zz,.083*s,.23*s,0,[.82,.32,.16],4,t);m.orb(xx,y+1.09*s+bob,zz,.042*s,.084*s,[.68,.29,.54],7);}let [xx,zz]=off(0,.24*s);m.box(xx,y+.83*s+bob,zz,.085*s,.06*s,.017*s,[.23,.44,.68],ang);}else m.cone(x,y+.82*s+bob,z,.22*s,.095*s,.13*s,[.48,.36,.25],10,ang);}
vessels(m,life,h);adventureArt(m,life,h);return m.out();}
function adventureArt(m,life,h){
 const a=life.adventure;if(!a)return;
 const amber=[.93,.66,.23],cream=[.91,.87,.73],wood=[.61,.40,.22],dark=[.34,.31,.27],red=[.79,.27,.19],blue=[.25,.52,.58];
 for(let o of a.objects){if(!life.dry(o.x,o.z))continue;let x=o.x,z=o.z,y=T.height(T.sample(h,x,z)),bob=.045*Math.sin(life.clock*4+o.x),yy=y+.08+bob;
   // A small warm marker above each physical object, visible from the play camera.
   m.cone(x,y+.025,z,.42,.022,.42,[.87,.73,.39],14);
   if(o.kind==="wood"){for(let i=0;i<3;i++)m.box(x+(i-1)*.12,yy+i*.028,z,.13,.13,.49,wood,.55+i*.45);}
   else if(o.kind==="stone"){m.orb(x-.12,yy,z,.19,.31,[.64,.67,.64],6);m.orb(x+.18,yy,z+.09,.15,.23,[.53,.56,.55],6);}
   else if(o.kind==="fruit"){for(let i=0;i<3;i++)m.orb(x+Math.cos(i*2.1)*.13,yy,z+Math.sin(i*2.1)*.13,.13,.24,red,8);m.cone(x,yy+.23,z,.08,.08,.02,[.26,.49,.25],5);}
   else{m.box(x,yy,z,.53,.34,.48,blue,.1);m.box(x,yy+.34,z,.60,.07,.53,wood,.1);for(let i of [-1,1])m.box(x+i*.17,yy,z+.245,.06,.35,.04,cream,.1);}
   m.orb(x,y+.67+bob,z,.076,.17,amber,6);
 }
 if(a.camp&&life.dry(a.camp.x,a.camp.z)){let {x,z}=a.camp,y=T.height(T.sample(h,x,z)),roof=[.70,.50,.32],e=[x-.6,y,z-.48],f=[x+.6,y,z-.48],g=[x-.6,y,z+.48],j=[x+.6,y,z+.48],k=[x,y+.95,z-.48],l=[x,y+.95,z+.48];
   m.quad(e,k,l,g,roof);m.quad(k,f,j,l,[.83,.65,.41]);m.tri(e,f,k,cream);m.tri(g,l,j,[.54,.36,.22]);
   for(let i=0;i<8;i++){let t=i*Math.PI/4;m.orb(x+1+Math.cos(t)*.25,y,z+Math.sin(t)*.25,.09,.10,[.52,.53,.48],6);}
   m.cone(x+1,y+.04,z,.16,.39+Math.sin(life.clock*10)*.08,0,[.93,.42,.13],7);m.cone(x+1,y+.09,z,.10,.25,0,[.99,.76,.22],6);
   m.box(x-.84,y,z,.055,1.3,.055,wood);m.tri([x-.84,y+1.3,z],[x-.84,y+.9,z],[x-.38,y+1.13,z],blue);
   for(let i=0;i<Math.min(6,Math.floor(a.delivered/3));i++)m.box(x-.8-i%3*.3,y+Math.floor(i/3)*.23,z+.55,.27,.22,.27,blue);
 }
 if(a.pet&&life.dry(a.pet.x,a.pet.z)){let q=a.pet,x=q.x,z=q.z,y=T.height(T.sample(h,x,z))+(q.moving?Math.abs(Math.sin(life.clock*11))*.12:0),s=Math.sin(q.heading),c=Math.cos(q.heading),fur=[.74,.64,.49];m.orb(x,y,z,.25,.38,fur,9);let xx=x+s*.22,zz=z+c*.22;m.orb(xx,y+.17,zz,.17,.28,fur,8);for(let k of [-1,1]){let ex=xx+c*k*.085,ez=zz-s*k*.085;m.orb(ex,y+.40,ez,.055,.25,fur,6);m.orb(ex+s*.044,y+.32,ez+c*.044,.025,.06,dark,5);}m.orb(x-s*.25,y+.10,z-c*.25,.09,.14,cream,6);if(q.tame)m.cone(x,y+.70,z,.05,.11,0,amber,6);
 }
}

// Expedition objects are formed from the same low-poly geometry vocabulary.
function fieldSites(sites,h,notes=[]){let m=meshBuilder();for(let s of sites){let v=T.sample(h,s.x,s.z);if(v<1)continue;let x=s.x,z=s.z,y=T.height(v),stone=[.48,.47,.42],wood=[.60,.45,.29],cream=[.91,.87,.70],done=notes.some(n=>n.id===s.id);
  if(s.kind==="basalt"){for(let i=0;i<8;i++){let a=i*2.4,r=.38+(i%3)*.22,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,yy=T.height(T.sample(h,xx,zz));if(T.sample(h,xx,zz)<1)continue;m.cone(xx,yy,zz,.22+(i%3)*.04,.57+(i%4)*.25,.20,[.40+(i%3)*.025,.39,.36],6,.2);}}
  else if(s.kind==="crater"){for(let i=0;i<7;i++){let a=i*Math.PI*2/7,xx=x+Math.cos(a)*.55,zz=z+Math.sin(a)*.55,yy=T.height(T.sample(h,xx,zz));if(T.sample(h,xx,zz)>=1)m.orb(xx,yy,zz,.24,.35,stone,6);}}
  else if(s.kind==="pool"){m.cone(x,y+.016,z,.73,.09,.69,[.69,.67,.54],12);m.cone(x,y+.108,z,.55,.018,.55,[.27,.55,.57],14);for(let i=0;i<5;i++){let a=i*1.256;m.orb(x+Math.sin(a)*.64,y+.07,z+Math.cos(a)*.64,.15,.21,stone,6);}}
  else{let broad=s.kind==="grove";for(let i=0;i<(broad?3:1);i++){let xx=x+(i-1)*.46*(broad?1:0),zz=z+(i%2)*.38,yy=T.height(T.sample(h,xx,zz));if(T.sample(h,xx,zz)<1)continue;m.cone(xx,yy,zz,.085,.83,.036,wood,7);for(let j=0;j<3;j++)m.orb(xx+(broad?.03:.22)*j,yy+.52+j*.26,zz-(broad?.02:.1)*j,.39-j*.065,.39,[.38+j*.045,.52+j*.025,.33],9);}}
  // A survey post identifies a real landmark; green flag indicates a recorded observation.
  let px=x+.65,pz=z+.43,py=T.height(T.sample(h,px,pz));if(T.sample(h,px,pz)<1){px=x;pz=z;py=y;}
  m.box(px,py,pz,.06,.93,.06,wood);m.tri([px,py+.93,pz],[px,py+.59,pz],[px+.43,py+.80,pz],done?[.44,.63,.43]:cream);
 }return m.out();}
root.IslandArt={scenery,people,fieldSites};
})(globalThis);
