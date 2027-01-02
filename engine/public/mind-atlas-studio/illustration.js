/* Original architectural terrain presentation. No third-party artwork. */
(function(root){"use strict";
const T=root.IslandTerrain, ink=[.20,.25,.22], H=T.SIZE/2;
const arr=a=>new Float32Array(a);
function build(){let p=[],n=[],c=[],l=[];function tri(a,b,d,color,normal){let u=b.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i]),q=normal||[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...q)||1;for(let x of [a,b,d]){p.push(...x);n.push(...q.map(v=>v/len));c.push(...color);}}
function quad(a,b,c,d,col,n){tri(a,b,c,col,n);tri(a,c,d,col,n);}
function line(a,b){l.push(...a,...b);}
function ring(x,y,z,r,s,phase,seed){let a=[];for(let i=0;i<s;i++){let t=phase+i*Math.PI*2/s,k=1+(T.hash(seed+i,19)-.5)*.22;a.push([x+Math.cos(t)*r*k,y+(T.hash(seed+i,7)-.5)*r*.18,z+Math.sin(t)*r*k]);}return a;}
function join(a,b,col,outline=false){for(let i=0;i<a.length;i++){let j=(i+1)%a.length;quad(a[i],b[i],b[j],a[j],col);if(outline&&i%2===0)line(a[i],a[j]);}}
function cap(a,col){let center=a[0].map((_,i)=>a.reduce((s,v)=>s+v[i],0)/a.length);for(let i=0;i<a.length;i++)tri(a[i],center,a[(i+1)%a.length],col);}
function result(){return {p:arr(p),n:arr(n),c:arr(c),l:arr(l)};}return {tri,quad,line,ring,join,cap,result};}
function plate(){let m=build(),z=-1.55,a=[-H,z,-H],b=[H,z,-H],c=[H,z,H],d=[-H,z,H],A=[-H,0,-H],B=[H,0,-H],C=[H,0,H],D=[-H,0,H];m.quad(a,A,B,b,[.78,.79,.76],[0,0,-1]);m.quad(b,B,C,c,[.78,.79,.76],[1,0,0]);m.quad(c,C,D,d,[.78,.79,.76],[0,0,1]);m.quad(d,D,A,a,[.78,.79,.76],[-1,0,0]);for(let [x,y] of [[A,B],[B,C],[C,D],[D,A],[a,b],[b,c],[c,d],[d,a],[a,A],[b,B],[c,C],[d,D]])m.line(x,y);return m.result();}
function sea(){const H=160;let p=arr([-H,0,-H,H,0,-H,-H,0,H,H,0,-H,H,0,H,-H,0,H]),n=arr([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0]);return {p,n,c:arr(new Array(18).fill(1))};}
function contours(t){let l=t.cliff?Array.from(t.cliff):[],p=t.p,n=t.n;for(let i=0;i<p.length;i+=9){if(Math.abs(n[i+1])>.3)continue;let a=[p[i],p[i+1],p[i+2]],b=[p[i+3],p[i+4],p[i+5]],c=[p[i+6],p[i+7],p[i+8]];for(let [u,v,w] of [[a,b,c],[b,c,a],[c,a,b]]){if(Math.abs(u[1]-v[1])<.0001&&u[1]>w[1]+.05){l.push(u[0],u[1]+.012,u[2],v[0],v[1]+.012,v[2]);}}}return arr(l);}
function forest(h,trees,nodes=[],registry={}){if(root.WorldDesign)return groveMesh(h,trees,nodes,registry);let m=build();for(let [x,z,s,v] of trees){let h0=T.sample(h,x,z),k=Math.floor(h0);if(k<2||[[-.32,0],[.32,0],[0,.32],[0,-.32]].some(a=>Math.floor(T.sample(h,x+a[0],z+a[1]))!==k))continue;let y=T.height(h0),phase=v*6.283,seed=Math.floor(v*10000),trunk=[.41,.35,.24],green=v>.55?[.25,.38,.24]:[.34,.45,.26];let ring=(dy,r,num=8)=>m.ring(x,y+dy*s,z,r*s,num,phase,seed+dy*100);m.join(ring(0,.058),ring(.55,.038),trunk);if(v>.27){for(let j=0;j<4;j++){let dy=.27+j*.27,r=.36-j*.061,b=ring(dy,r),mid=ring(dy+.12,r*.83),top=ring(dy+.49,r*.13);m.join(b,mid,green.map(a=>a*(.85+j*.045)),true);m.join(mid,top,green.map(a=>a*(1+j*.045)));m.cap(top,green.map(a=>a*1.14));}}else{let a=ring(.39,.15,11),b=ring(.59,.38,11),c=ring(.89,.35,11),d=ring(1.13,.15,11);m.join(a,b,green.map(v=>v*.87));m.join(b,c,green,true);m.join(c,d,green.map(v=>v*1.12));m.cap(d,green.map(v=>v*1.16));} }
return m.result();}
// Group small marks on the same contour. Leave open patches between colonies.
function margin(m,h,biome){
 const basalt=biome==="basalt",pale=biome==="lagoon";
 const tuft=[[.43,.49,.258],[.69,.66,.37],[.385,.453,.277],[.86,.789,.55]];
 for(let i=0;i<1850;i++){
  const x=T.hash(i,667)*39-19.5,z=T.hash(i,411)*39-19.5,v=T.sample(h,x,z),k=Math.floor(v);
  if(v<.42)continue;
  const patch=Math.sin(x*.93+z*.27)+Math.cos(z*1.33+x*.37)+.53*Math.sin(x*3.8-z*.83);
  const y=T.height(v),rnd=j=>T.hash(i+55,j+833);
  if(k===0||k===1||k>=4&&patch>1.44){
   if(patch<.91||k===1&&v>1.26)continue;
   let radius=(.12+.43*rnd(1))*(basalt?1.3:pale?.66:.92);
   for(let j=0;j<4;j++){
    const a=rnd(20+j)*6.28,r=radius*(1-j*.19),xx=x+Math.cos(a)*j*.22,zz=z+Math.sin(a)*j*.22;
    const level=T.sample(h,xx,zz);if(Math.floor(level)!==k||Math.abs(T.height(level)-y)>.05)continue;
    const count=5+Math.floor(rnd(5+j)*3),top=y+r*(.26+rnd(15+j)*.48);
    const base=m.ring(xx,y-.07,zz,r,count,a,33+i+j),rim=m.ring(xx+r*.12,top,zz-r*.14,r*.68,count,a,33+i+j);
    const stone=basalt?[.31,.35,.38]:k===0?[.38,.48,.46]:[.66,.60,.48];
    m.join(base,rim,stone,true);m.cap(rim,stone.map(c=>c*1.19));
    if(!k&&r>.21)m.line([xx-r*1.2,.019,zz],[xx-r*.78,.023,zz+r*.65]);
   }
  }else if(k>=2&&patch>.92&&v-k<.84){
   for(let j=0;j<7;j++){
    const xx=x+(rnd(j*3)-.5)*.97,zz=z+(rnd(j*3+1)-.5)*.61;
    const level=T.sample(h,xx,zz);if(Math.floor(level)!==k)continue;
    const yy=T.height(level)+.009,height=.055+rnd(26+j)*.115;
    const col=tuft[Math.floor(rnd(6+j)*4)];
    for(let stem=0;stem<3;stem++){
     const u=xx+stem*.04;
     m.tri([u-.023,yy,zz],[u+.024,yy,zz+.015],[u+stem*.049-.025,yy+height,zz+.027],col,[0,1,0]);
    }
    if(patch>1.55&&rnd(82+j)>.32){
     const u=xx+.062,t=yy+height;
     m.tri([u-.046,t,zz],[u+.047,t+.02,zz],[u,t+.081,zz-.028],i%4?[.99,.93,.74]:[.92,.40,.14],[0,1,0]);
    }
   }
  }
 }
}
function groveMesh(h,trees,nodes,registry){
 const D=root.WorldDesign,positions=trees.map(t=>{
  if(t[4])return t;
  const [x,z,s,v]=t;
  return [x,z,s*(.87+.32*T.hash(x-14,z+2)),v];
 });
 const result=D.forest(T,h,positions,nodes,registry);
 // Keep the drawing library's own pigmentation on user-designed trees.
 if(!trees.some(t=>t[4])){
  const {p,c}=result;
  for(let i=0;i<c.length;i+=9){
   if(c[i+1]<c[i])continue;
   const x=p[i],z=p[i+2],maturity=.5+.5*Math.sin(x*.72-z*.43);
   const height=p[i+1]-T.height(T.sample(h,x,z));
   const s=.89+.12*Math.min(1.6,Math.max(0,height))+.055*T.hash(x,z);
   for(let j=i;j<i+9;j+=3){
    c[j]=Math.min(1,c[j]*s*(.67+.38*maturity));
    c[j+1]=Math.min(1,c[j+1]*s*(.96+.12*maturity));
    c[j+2]=Math.min(1,c[j+2]*s*(1.07-.34*maturity));
   }
  }
 }
 return result;
}
function detail(h,biome){let m=build(),D=root.WorldDesign;
margin(m,h,biome);
for(let i=0;i<580;i++){
  let x=(T.hash(i,41)*2-1)*H,z=(T.hash(i,91)*2-1)*H,v=T.sample(h,x,z),k=Math.floor(v);
  if(k<1||k>6||Math.abs(v-k)<.07||Math.abs(v-k-1)<.07)continue;
  let y=T.height(v)+.014,angle=T.hash(i,23)*6.28,len=.045+T.hash(i,17)*.15,cluster=Math.sin(x*.81+z*.29)*Math.cos(z*.71-x*.20);
  if(k===1||i%9===0){
    if(i%3!==0)continue;
    let r=.075+T.hash(i,13)*.21+(k>=4&&i%17===0?.27:0);if(![[-r,0],[r,0],[0,-r],[0,r]].every(a=>Math.floor(T.sample(h,x+a[0],z+a[1]))===k))continue;
    let a=m.ring(x,y,z,r,5,angle,i),b=m.ring(x+.02,y+.05+r*.29,z-.015,r*.59,5,angle,i),col=D?D.material(k,x,z,true):[.55,.55,.46];m.join(a,b,col,true);m.cap(b,col.map(v=>Math.min(1,v*1.11)));
  }else if(cluster>.34&&i%3!==0){
    for(let j=0;j<2+(i%3);j++){let dx=Math.cos(angle+j*2.4)*len,dz=Math.sin(angle+j*2.4)*len;m.line([x,y,z],[x+dx,y+.045,z+dz]);}
    if(i%9===0&&cluster>.18){let r=.043,col=i%2?[.91,.82,.54]:[.92,.89,.75];m.tri([x-r,y+.065,z],[x+r,y+.065,z],[x,y+.12,z+.04],col,[0,1,0]);m.line([x,y,z],[x,y+.08,z]);}
  }
}return m.result();}
function creases(m,limit=.12){let edges=new Map(),p=m.p,n=m.n;function key(v){return v.map(x=>Math.round(x*10000)).join(",");}for(let i=0;i<p.length;i+=9){let a=Array.from(p.slice(i,i+3)),b=Array.from(p.slice(i+3,i+6)),c=Array.from(p.slice(i+6,i+9)),q=Array.from(n.slice(i,i+3));for(let [u,v] of [[a,b],[b,c],[c,a]]){if(Math.hypot(...u.map((x,j)=>x-v[j]))<limit)continue;let k=[key(u),key(v)].sort().join("|"),old=edges.get(k);if(!old)edges.set(k,{u,v,q,sharp:false,count:1});else{old.count++;if(q.reduce((s,x,j)=>s+x*old.q[j],0)<.72)old.sharp=true;}}}let l=[];for(let e of edges.values()){if(e.sharp||e.count===1)l.push(e.u[0],e.u[1]+.005,e.u[2],e.v[0],e.v[1]+.005,e.v[2]);}return arr(l);}
root.AtlasIllustration={plate,sea,contours,forest,detail,creases};
})(globalThis);
