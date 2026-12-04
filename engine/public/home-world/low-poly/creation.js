/* Persistent terraced creation island. Pure data, deterministic ecology, no timers or DOM. */
(function(root){"use strict";
const NX=26,NZ=20,X0=-13,Z0=-10,STEP=.45,MAX=5,SEA=.08;
const TYPES=["none","forest","orchard","spring","shelter"],TOOLS=["raise","lower","forest","orchard","spring","clear"];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=(v,d)=>Number.isFinite(v)?v:d;
const index=(x,z)=>{let i=Math.floor(x-X0),j=Math.floor(z-Z0);return i>=0&&i<NX&&j>=0&&j<NZ?j*NX+i:-1};
const point=i=>({x:X0+i%NX+.5,z:Z0+Math.floor(i/NX)+.5});
const neighbors=i=>{let x=i%NX,z=Math.floor(i/NX);return [x>0?i-1:-1,x<NX-1?i+1:-1,z>0?i-NX:-1,z<NZ-1?i+NX:-1].filter(v=>v>=0)};
const entry=index(.5,8.5);
function defaults(){return Array.from({length:NX*NZ},(_,i)=>{let p=point(i),d=Math.hypot(p.x/11.6,p.z/8.5),noise=.13*Math.sin(p.x*.73+p.z*.46)+.07*Math.cos(p.z*1.17-p.x*.51),h=d+noise<.61?3:d+noise<.84?2:d+noise<1.05?1:0;if(Math.abs(p.x)<1.8&&p.z>6&&p.z<9.6)h=1;let kind=h>1&&Math.sin(i*6.71)>.87?"forest":"none";if(i===entry)kind="none";return {h,kind,growth:kind==="forest"?1:0,visits:0}})}
function init(s){let v=s.creationWorld||{},cells=defaults();if(Array.isArray(v.cells)&&v.cells.length===cells.length)cells=v.cells.map((c,i)=>({h:clamp(Math.round(finite(c?.h,cells[i].h)),0,MAX),kind:TYPES.includes(c?.kind)?c.kind:"none",growth:clamp(finite(c?.growth,0),0,1),visits:clamp(Math.floor(finite(c?.visits,0)),0,10000)}));cells[entry]={h:1,kind:"none",growth:0,visits:0};for(let c of cells)if(!c.h){c.kind="none";c.growth=0}return s.creationWorld={version:1,cells,wood:clamp(finite(v.wood,0),0,99),fruit:clamp(finite(v.fruit,0),0,99),built:clamp(Math.floor(finite(v.built,0)),0,9999),clock:0}}
function height(w,x,z){let i=index(x,z);return i<0?0:w.cells[i].h*STEP}
function walkable(w,x,z){let i=index(x,z);return i>=0&&w.cells[i].h>0}
function canStep(w,a,b){let i=index(a.x,a.z),j=index(b.x,b.z);return i>=0&&j>=0&&w.cells[j].h>0&&(i===j||Math.abs(w.cells[i].h-w.cells[j].h)<=1)}
function edit(w,i,tool){let c=w.cells[i];if(!c||i===entry||!TOOLS.includes(tool))return false;let before={...c};if(tool==="raise"){if(c.h>=MAX)return false;c.h++;}else if(tool==="lower"){if(!c.h)return false;c.h--;if(!c.h){c.kind="none";c.growth=0}}else{if(!c.h)return false;let k=tool==="clear"?"none":tool;if(c.kind===k)return false;c.kind=k;c.growth=k==="forest"?.45:0}return before}
function tick(w,dt,rain){let changed=false;w.clock+=dt;for(let c of w.cells){if(!c.h)continue;if(c.kind==="forest"||c.kind==="orchard"){let old=c.growth;c.growth=Math.min(1,c.growth+dt*(rain?.045:.018));if(old<1&&c.growth>=1)changed=true}}return changed}
function reachable(w,x,z){let start=index(x,z);if(start<0||!w.cells[start].h)return [];let q=[start],seen=new Set(q);for(let k=0;k<q.length;k++)for(let j of neighbors(q[k]))if(!seen.has(j)&&w.cells[j].h&&Math.abs(w.cells[j].h-w.cells[q[k]].h)<=1){seen.add(j);q.push(j)}return q}
function task(a,w,pos,reserved){let cells=reachable(w,pos.x,pos.z),jobs=[],skill=a.skills||{},add=(i,kind,base,k)=>{if(reserved.has("settle:"+i))return;let p=point(i);jobs.push({...p,id:"settle:"+i,cell:i,kind,skill:k,score:base+(skill[k]||0)*.05-Math.hypot(p.x-pos.x,p.z-pos.z)*.8})};let homes=w.cells.filter(c=>c.kind==="shelter").length;
for(let i of cells){let c=w.cells[i];if(i===entry)continue;
 if(c.kind==="forest"&&c.growth>=1&&w.wood<24)add(i,"wood",a.id==="mycel"?42:28,"grow");
 if(c.kind==="orchard"&&c.growth>=1&&w.fruit<24)add(i,"fruit",a.id==="mycel"?38:25,"grow");
 if(c.kind==="spring"&&!a.memory.includes("island:spring"))add(i,"study",a.id==="tern"?48:24,"water");
 if(c.kind==="none"&&w.wood>=3&&homes<3&&c.h>=1&&c.h<=3&&neighbors(i).some(j=>w.cells[j].kind==="spring"||w.cells[j].kind==="orchard"))add(i,"build",46,"grow");
 if(c.kind==="none"&&c.h>=4&&!a.memory.includes("island:summit"))add(i,"summit",a.id==="lumen"?44:25,"explore");
 if(c.kind==="shelter"&&a.energy<65)add(i,"shelter",60,"grow");
}
jobs.sort((a,b)=>b.score-a.score||a.cell-b.cell);return jobs[0]||null}
function complete(w,t){let c=w.cells[t.cell];if(!c||!c.h)return false;if(t.kind==="wood"&&c.kind==="forest"&&c.growth>=1){c.growth=.35;w.wood=Math.min(99,w.wood+2)}else if(t.kind==="fruit"&&c.kind==="orchard"&&c.growth>=1){c.growth=.15;w.fruit=Math.min(99,w.fruit+2)}else if(t.kind==="build"&&c.kind==="none"&&w.wood>=3&&w.cells.filter(c=>c.kind==="shelter").length<3){w.wood-=3;c.kind="shelter";w.built++}else if(t.kind==="study"&&c.kind==="spring"){}else if(t.kind==="summit"&&c.h>=4){}else if(t.kind==="shelter"&&c.kind==="shelter"){}else return false;c.visits++;return true}
root.AtlasCreation={NX,NZ,X0,Z0,STEP,MAX,SEA,TOOLS,entry,index,point,neighbors,init,height,walkable,canStep,edit,tick,reachable,task,complete};
})(globalThis);