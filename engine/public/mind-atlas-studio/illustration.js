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
function forest(h,trees,nodes=[],registry={}){if(root.WorldDesign)return root.WorldDesign.forest(T,h,trees,nodes,registry);let m=build();for(let [x,z,s,v] of trees){let h0=T.sample(h,x,z),k=Math.floor(h0);if(k<2||[[-.32,0],[.32,0],[0,.32],[0,-.32]].some(a=>Math.floor(T.sample(h,x+a[0],z+a[1]))!==k))continue;let y=T.height(h0),phase=v*6.283,seed=Math.floor(v*10000),trunk=[.41,.35,.24],green=v>.55?[.25,.38,.24]:[.34,.45,.26];let ring=(dy,r,num=8)=>m.ring(x,y+dy*s,z,r*s,num,phase,seed+dy*100);m.join(ring(0,.058),ring(.55,.038),trunk);if(v>.27){for(let j=0;j<4;j++){let dy=.27+j*.27,r=.36-j*.061,b=ring(dy,r),mid=ring(dy+.12,r*.83),top=ring(dy+.49,r*.13);m.join(b,mid,green.map(a=>a*(.85+j*.045)),true);m.join(mid,top,green.map(a=>a*(1+j*.045)));m.cap(top,green.map(a=>a*1.14));}}else{let a=ring(.39,.15,11),b=ring(.59,.38,11),c=ring(.89,.35,11),d=ring(1.13,.15,11);m.join(a,b,green.map(v=>v*.87));m.join(b,c,green,true);m.join(c,d,green.map(v=>v*1.12));m.cap(d,green.map(v=>v*1.16));} }
return m.result();}
function detail(h){let m=build(),D=root.WorldDesign;
for(let i=0;i<900;i++){
  let x=(T.hash(i,41)*2-1)*H,z=(T.hash(i,91)*2-1)*H,v=T.sample(h,x,z),k=Math.floor(v);
  if(k<1||k>6||Math.abs(v-k)<.07||Math.abs(v-k-1)<.07)continue;
  let y=T.height(v)+.014,angle=T.hash(i,23)*6.28,len=.045+T.hash(i,17)*.15,cluster=Math.sin(x*.81+z*.29)*Math.cos(z*.71-x*.20);
  if(k===1||i%9===0){
    if(i%3!==0)continue;
    let r=.075+T.hash(i,13)*.21+(k>=4&&i%17===0?.27:0);if(![[-r,0],[r,0],[0,-r],[0,r]].every(a=>Math.floor(T.sample(h,x+a[0],z+a[1]))===k))continue;
    let a=m.ring(x,y,z,r,5,angle,i),b=m.ring(x+.02,y+.05+r*.29,z-.015,r*.59,5,angle,i),col=D?D.material(k,x,z,true):[.55,.55,.46];m.join(a,b,col,true);m.cap(b,col.map(v=>Math.min(1,v*1.11)));
  }else if(cluster>.13&&i%3!==0){
    for(let j=0;j<2+(i%3);j++){let dx=Math.cos(angle+j*2.4)*len,dz=Math.sin(angle+j*2.4)*len;m.line([x,y,z],[x+dx,y+.045,z+dz]);}
    if(i%9===0&&cluster>.18){let r=.043,col=i%2?[.91,.82,.54]:[.92,.89,.75];m.tri([x-r,y+.065,z],[x+r,y+.065,z],[x,y+.12,z+.04],col,[0,1,0]);m.line([x,y,z],[x,y+.08,z]);}
  }
}return m.result();}
function creases(m,limit=.12){let edges=new Map(),p=m.p,n=m.n;function key(v){return v.map(x=>Math.round(x*10000)).join(",");}for(let i=0;i<p.length;i+=9){let a=Array.from(p.slice(i,i+3)),b=Array.from(p.slice(i+3,i+6)),c=Array.from(p.slice(i+6,i+9)),q=Array.from(n.slice(i,i+3));for(let [u,v] of [[a,b],[b,c],[c,a]]){if(Math.hypot(...u.map((x,j)=>x-v[j]))<limit)continue;let k=[key(u),key(v)].sort().join("|"),old=edges.get(k);if(!old)edges.set(k,{u,v,q,sharp:false,count:1});else{old.count++;if(q.reduce((s,x,j)=>s+x*old.q[j],0)<.72)old.sharp=true;}}}let l=[];for(let e of edges.values()){if(e.sharp||e.count===1)l.push(e.u[0],e.u[1]+.005,e.u[2],e.v[0],e.v[1]+.005,e.v[2]);}return arr(l);}
root.AtlasIllustration={plate,sea,contours,forest,detail,creases};
})(globalThis);
