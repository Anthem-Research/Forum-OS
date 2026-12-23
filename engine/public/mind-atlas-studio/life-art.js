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
function scenery(life,h,editing=false){let m=meshBuilder(),designInk=null;
if(D){
  const homes=D.buildings(T,h,life.houses,life.nodes,(x,z,r)=>life.flat(x,z,r));
  m.append(homes);designInk=homes.l;
  let stamp=life.revision+":"+life.houses.map(b=>b.id).join(",")+":"+life.nodes.map(b=>b.id).join(",");
  if(!editing&&(pathLife!==life||pathStamp!==stamp)){pathGeometry=D.paths(T,h,life);pathLife=life;pathStamp=stamp;}
}else for(let b of life.houses){if(!life.flat(b.x,b.z,.65))continue;let x=b.x,z=b.z,y=T.height(T.sample(h,x,z)),wall=[.82,.77,.61],roof=[.64,.32,.20];m.box(x,y,z,1.08,.61,.88,wall);let a=[x-.64,y+.6,z-.54],c=[x+.64,y+.6,z-.54],d=[x-.64,y+.6,z+.54],e=[x+.64,y+.6,z+.54],f=[x-.64,y+1.0,z],g=[x+.64,y+1.0,z];m.quad(a,f,g,c,roof);m.quad(f,d,e,g,roof);m.tri(a,d,f,wall);m.tri(c,g,e,wall);m.box(x,y,z+.447,.23,.39,.035,[.35,.31,.25]);m.box(x-.32,y+.30,z+.45,.18,.14,.035,[.39,.49,.48]);m.box(x+.36,y+.78,z-.20,.17,.35,.18,[.69,.65,.56]);m.box(x+.36,y+1.12,z-.20,.22,.06,.23,[.53,.44,.36]);m.box(x+.31,y+.28,z+.45,.18,.18,.035,[.34,.44,.43]);m.box(x+.31,y+.28,z+.474,.025,.18,.012,[.73,.65,.49]);m.box(x+.31,y+.36,z+.475,.18,.025,.012,[.73,.65,.49]);for(let i=0;i<6;i++){let zz=-.45+i*.18,yy=y+1.006-Math.abs(zz)*.74;m.box(x,yy, z+zz,1.29,.018,.023,[.47,.26,.18]);}m.box(x,y-.01,z+.56,.31,.045,.24,[.60,.58,.48]);}
for(let a of life.nodes){if(!life.dry(a.x,a.z))continue;let x=a.x,z=a.z,y=T.height(T.sample(h,x,z));if(a.kind==="spring"){m.cone(x,y,z,.53,.11,.50,[.63,.65,.56],14);m.cone(x,y+.115,z,.40,.017,.40,[.38,.65,.72],16);for(let i=0;i<6;i++){let t=i*Math.PI/3;m.orb(x+Math.cos(t)*.46,y+.06,z+Math.sin(t)*.46,.13,.20,[.71,.71,.62],7);}}else{for(let i=0;i<3;i++){let t=i*2.4;m.orb(x+Math.cos(t)*.19,y,z+Math.sin(t)*.19,.27,.45,[.35,.52,.29],8);}let count=Math.ceil(a.stock/2);for(let i=0;i<count;i++){let t=i*2.4;m.orb(x+Math.cos(t)*.27,y+.24+(i%2)*.12,z+Math.sin(t)*.27,.065,.13,[.75,.24,.24],6);}}}
let result=m.out();
if(D){
  // Keep subtle roof detail and outlines, without tracing each footpath triangle.
  let seams=root.AtlasIllustration?root.AtlasIllustration.creases(result,.16):new Float32Array(),ink=new Float32Array(seams.length+designInk.length);
  ink.set(seams);ink.set(designInk,seams.length);
  if(!editing&&pathGeometry)m.append(pathGeometry);result=m.out();result.ink=ink;
}
return result;}
function people(life,h){let m=meshBuilder();for(let a of [life.player,...life.agents]){if(!life.dry(a.x,a.z))continue;let king=a===life.player,s=king?1.15:.88,x=a.x,z=a.z,y=a.y,ang=a.heading,sin=Math.sin(ang),cos=Math.cos(ang),skin=[.92,.75,.47],coat=king?[.21,.39,.60]:[[.66,.48,.29],[.43,.59,.45],[.57,.42,.36],[.49,.49,.65],[.68,.64,.36]][Number(a.id.split("-")[1])-1]||[.48,.60,.43],swing=a.moving?Math.sin(a.step)*.105*s:0,bob=a.moving?Math.abs(Math.sin(a.step))*.035*s:0;
let off=(u,v)=>[x+u*cos+v*sin,z-u*sin+v*cos];
for(let k of [-1,1]){let [xx,zz]=off(k*.105*s,k*swing);m.box(xx,y,zz,.15*s,.16*s,.22*s,[.35,.32,.26],ang);m.box(xx,y+.13*s,zz,.12*s,.23*s,.12*s,[.64,.57,.40],ang);}
m.cone(x,y+.30*s+bob,z,.20*s,.28*s,.15*s,coat,8,ang);for(let k of [-1,1]){let [xx,zz]=off(k*.21*s,-k*swing*.5);m.orb(xx,y+.28*s+bob,zz,.075*s,.27*s,skin,7);}
m.orb(x,y+.52*s+bob,z,.205*s,.39*s,skin,10);for(let k of [-1,1]){let [xx,zz]=off(k*.078*s,.185*s);m.orb(xx,y+.72*s+bob,zz,.028*s,.053*s,[.24,.23,.20],6);}
let [mx,mz]=off(0,.198*s);m.box(mx,y+.64*s+bob,mz,.13*s,.027*s,.018*s,[.65,.26,.23],ang);
if(king){m.cone(x,y+.81*s+bob,z,.235*s,.105*s,.245*s,[.89,.65,.22],12,ang);for(let i=0;i<4;i++){let t=ang+i*Math.PI/2,xx=x+Math.sin(t)*.18*s,zz=z+Math.cos(t)*.18*s;m.cone(xx,y+.88*s+bob,zz,.083*s,.23*s,0,[.82,.32,.16],4,t);m.orb(xx,y+1.09*s+bob,zz,.042*s,.084*s,[.68,.29,.54],7);}let [xx,zz]=off(0,.24*s);m.box(xx,y+.83*s+bob,zz,.085*s,.06*s,.017*s,[.23,.44,.68],ang);}else m.cone(x,y+.82*s+bob,z,.22*s,.095*s,.13*s,[.48,.36,.25],10,ang);}
return m.out();}
root.IslandArt={scenery,people};
})(globalThis);
