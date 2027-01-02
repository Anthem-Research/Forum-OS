/* Continuous height field, contour-clipped terraced mesh. No external dependencies. */
(function(root){"use strict";
const D=root.WorldDesign;
const N=81,SIZE=40,STEP=SIZE/(N-1),MAX=6.85,LEVELS=7;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
function hash(x,z){let v=Math.sin(x*127.1+z*311.7)*43758.5453123;return v-Math.floor(v);}
function initial(seed=0,design=null){
 if(design)seed=design.seed;
 const spread=design?(design.width-50)*.038:0,relief=design?.55+design.height*.009:1;
 const rough=design?.45+design.detail*.011:1,aspect=design?[1,1.19,.87][design.form]:1;

 const phase=seed?hash(seed,14)*6.283:0;
 const offset=(i,k)=>seed?(hash(seed,i)-.5)*k:0;
 const ridge=offset(7,3)+(design?[0,-1,1,-2,2][design.paint]:0),bay=offset(12,4),shelf=offset(18,1.2);
 let h=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){let x=i*STEP-SIZE/2,z=j*STEP-SIZE/2;let a=Math.atan2(z,x),r=Math.hypot(x/(1.08*aspect),z*aspect/.89),edge=13.6+spread+shelf+rough*(1.1*Math.sin(a*3+.4+phase)+.8*Math.cos(a*5-1-phase)+.55*Math.sin(a*8+phase));let coast=1.35+(edge-r)*.30;let g=(cx,cz,sx,sz)=>Math.exp(-((x-cx)**2/sx+(z-cz)**2/sz));let high=2.95*g(-4+ridge,-3,40,28)+1.65*g(5,2-ridge,22,30)+.68*g(-3,7,22,15);let inlet=(1.1+Math.abs(bay)*.34)*g(10,6+bay,10,14);h[j*N+i]=clamp(coast+high*relief-inlet*(design?.3+design.pitch*.014:1)+.10*Math.sin(x*.8)*Math.cos(z*.65)+(D?D.landform(x,z):0),-3,MAX);}return h;}
function sample(h,x,z){let a=clamp((x+SIZE/2)/STEP,0,N-1.00001),b=clamp((z+SIZE/2)/STEP,0,N-1.00001),i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;let A=h[j*N+i],B=h[j*N+i+1],C=h[(j+1)*N+i],D=h[(j+1)*N+i+1];return u+v<=1?A+(B-A)*u+(C-A)*v:D+(C-D)*(1-u)+(B-D)*(1-v);}
// Preserve terrace elevations and navigation levels. Round the highland risers into walkable rock slopes.
const RAMP=.48;
function height(v){let k=Math.floor(v);if(k<1)return 0;if(k===1)return .18;return .18+(k-1)*.64+.64*clamp((v-k-(1-RAMP))/RAMP,0,1);}
function sculpt(h,x,z,r,tool,amount,target){if(!Number.isFinite(x+z+r+amount)||r<=0)return;let a=Math.max(1,Math.floor((x-r+SIZE/2)/STEP)),b=Math.min(N-2,Math.ceil((x+r+SIZE/2)/STEP)),c=Math.max(1,Math.floor((z-r+SIZE/2)/STEP)),d=Math.min(N-2,Math.ceil((z+r+SIZE/2)/STEP));let prev=tool==="smooth"?h.slice():h;for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){let dist=Math.hypot(i*STEP-SIZE/2-x,j*STEP-SIZE/2-z)/r;if(dist>=1)continue;let w=(1-dist*dist)**2,k=j*N+i,v=h[k],next=v;if(tool==="raise")next=v+amount*w;else if(tool==="lower")next=v-amount*w;else if(tool==="stretch")next=mix(v,Math.max(v,target),clamp(amount*w,0,1));else if(tool==="flatten")next=mix(v,target,clamp(amount*w,0,1));else if(tool==="smooth"){let avg=(prev[k-1]+prev[k+1]+prev[k-N]+prev[k+N])/4;next=mix(v,avg,clamp(amount*w,0,1));}h[k]=clamp(next,-3,MAX);}}
function intersect(a,b,k){let t=(k-a[2])/(b[2]-a[2]);return [mix(a[0],b[0],t),mix(a[1],b[1],t),k];}
function clip(poly,k,above){if(!poly.length)return [];let out=[];let test=p=>above?p[2]>=k:p[2]<k;for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],aa=test(a),bb=test(b);if(aa)out.push(a);if(aa!==bb)out.push(intersect(a,b,k));}return out;}
const TOP=[[0,0,0],[.82,.77,.59],[.70,.75,.39],[.68,.74,.37],[.72,.76,.42],[.75,.78,.45],[.77,.79,.48]];
const WALL=[[0,0,0],[.70,.66,.53],[.64,.65,.51],[.60,.62,.49],[.59,.60,.49],[.63,.64,.51],[.66,.67,.54]];
function mesh(h,biome){let p=[],n=[],c=[],foam=[],cliff=[],land=0;function tint(col,k,wall=false){if(k===1)return biome==="lagoon"?col.map((v,i)=>mix(v,[.92,.87,.70][i],.55)):col;if(biome==="basalt")return col.map((v,i)=>mix(v,(wall?[.43,.42,.40]:[.56,.53,.47])[i],.58));if(biome==="lagoon")return col.map((v,i)=>mix(v,(wall?[.77,.73,.59]:[.76,.79,.49])[i],.30));return col;}function tri(a,b,d,normal,col){p.push(...a,...b,...d);for(let i=0;i<3;i++){n.push(...normal);c.push(...col);}}
function cap(poly,k,slope=false){if(poly.length<3)return;let col=TOP[k];for(let i=1;i<poly.length-1;i++){let a=poly[0],b=poly[i],d=poly[i+1];let area=Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))/2;if(area<1e-9)continue;land+=area;
let A=[a[0],height(a[2]),a[1]],B=[b[0],height(b[2]),b[1]],C=[d[0],height(d[2]),d[1]];
// The shared edge at level 2 is still a beach cliff, so the beach cap stays at its own height.
if(k===1){A[1]=B[1]=C[1]=height(1);}
let u=B.map((v,j)=>v-A[j]),v=C.map((v,j)=>v-A[j]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...normal)||1;normal=normal.map(x=>x/len*(normal[1]<0?-1:1));
let x=(a[0]+b[0]+d[0])/3,z=(a[1]+b[1]+d[1])/3,base=D?D.material(k,x,z):col;
if(slope){let rock=clamp((1-normal[1])*.92,0,.94),stone=D?D.material(k,x,z,true):WALL[k];base=base.map((v,j)=>mix(v,stone[j],rock));}
tri(A,B,C,normal,tint(base,k));
}}
function face(t,k){let pts=[];for(let i=0;i<3;i++){let a=t[i],b=t[(i+1)%3];if((a[2]<k)!==(b[2]<k))pts.push(intersect(a,b,k));}if(pts.length!==2)return;let [a,b]=pts,dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<1e-8)return;let normal=[-dz/len,0,dx/len],hi=t.find(q=>q[2]>=k);if((hi[0]-a[0])*normal[0]+(hi[1]-a[1])*normal[2]>0)normal=normal.map(v=>-v);let top=height(k),bot=k===1?-.25:height(k-1),col=tint(root.WorldDesign?root.WorldDesign.material(k,(a[0]+b[0])/2,(a[1]+b[1])/2,true):WALL[k],k,true);let A=[a[0],top,a[1]],B=[b[0],top,b[1]],C=[b[0],bot,b[1]],D=[a[0],bot,a[1]];tri(A,B,C,normal,col);tri(A,C,D,normal,col);
if(root.WorldDesign&&k>1&&len>.10){
  // Fine bedding marks following the actual contour-clipped wall, never modifying collision geometry.
  let u=.31+hash(a[0]*4,a[1]*3)*.20,yl=bot+(top-bot)*u,off=.009;
  if(hash(Math.floor(a[0]*2),Math.floor(a[1]*2))>.21)cliff.push(a[0]+normal[0]*off,yl,a[1]+normal[2]*off,b[0]+normal[0]*off,yl,b[1]+normal[2]*off);
  if(hash(a[0]*3,b[1]*2)>.68){let t=.45;cliff.push(a[0]+dx*t+normal[0]*off,top-.025,a[1]+dz*t+normal[2]*off,a[0]+dx*(t+.08)+normal[0]*off,yl,a[1]+dz*(t+.08)+normal[2]*off);}
}
if(k===1){let q=.14;foam.push(a[0]+normal[0]*q,.035,a[1]+normal[2]*q,b[0]+normal[0]*q,.035,b[1]+normal[2]*q);
if(root.WorldDesign&&hash(a[0]*2,a[1]*3)>.43){let r=.34,ux=a[0]+dx*.15+normal[0]*r,uz=a[1]+dz*.15+normal[2]*r,vx=a[0]+dx*.85+normal[0]*r,vz=a[1]+dz*.85+normal[2]*r;if(sample(h,ux,uz)<1&&sample(h,vx,vz)<1)foam.push(ux,.035,uz,vx,.035,vz);}}}
for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){let x=i*STEP-SIZE/2,z=j*STEP-SIZE/2,k=j*N+i,A=[x,z,h[k]],B=[x+STEP,z,h[k+1]],C=[x,z+STEP,h[k+N]],D=[x+STEP,z+STEP,h[k+N+1]];for(let t of [[A,B,C],[D,C,B]]){let low=Math.min(...t.map(a=>a[2])),high=Math.max(...t.map(a=>a[2]));for(let l=Math.max(1,Math.floor(low));l<=Math.min(LEVELS-1,Math.floor(high));l++){let band=clip(clip(t,l,true),l+1,false);
if(l===1)cap(band,l);else{cap(clip(band,l+1-RAMP,false),l);cap(clip(band,l+1-RAMP,true),l,true);}
if(l<=2&&low<l&&high>=l)face(t,l);}}}
return {p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c),foam:new Float32Array(foam),cliff:new Float32Array(cliff),land};}
function valid(h){return h&&h.length===N*N&&Array.from(h).every(x=>Number.isFinite(x)&&x>=-3&&x<=MAX+.00001);}
root.IslandTerrain={N,SIZE,STEP,MAX,initial,sample,height,sculpt,mesh,valid,hash,clamp};
})(globalThis);
