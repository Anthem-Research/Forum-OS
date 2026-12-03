/* Mind Atlas protocol v1 — deterministic, local, serializable simulation. No DOM dependencies. */
(function(root){
"use strict";
const W=16,H=10,VERSION=1,MAX_STEPS=180;
const T={grass:0,forest:1,sand:2,water:3,rock:4,lava:5,resource:6,solar:7};
const TILE_NAMES=["Grass","Forest","Sand","Water","Rock","Lava","Crystal","Charge"];
const BODIES={
lumen:{name:"Lumen",description:"A small land explorer. Efficient and curious.",color:"#e5b956",capacity:3,energy:125,sight:3,water:false,heat:false,fly:false},
tern:{name:"Tern",description:"An amphibious navigator. Moves through water.",color:"#69b6ca",capacity:3,energy:135,sight:3,water:true,heat:false,fly:false},
mycel:{name:"Mycel",description:"A forest specialist with broad perception.",color:"#85b96a",capacity:4,energy:145,sight:4,water:false,heat:false,fly:false},
ember:{name:"Ember",description:"A heat-resistant explorer.",color:"#e18358",capacity:4,energy:145,sight:3,water:false,heat:true,fly:false}
};
const MODULES={memory:{name:"Memory",cost:1,description:"Remember observed tiles; plan routes."},sensor:{name:"Long sight",cost:1,description:"See two tiles further."},battery:{name:"Battery",cost:1,description:"Carry 45 more energy."},heat:{name:"Heat shell",cost:2,description:"Cross hot lava tiles."},solar:{name:"Solar cell",cost:1,description:"Recover energy at charge tiles."},radio:{name:"Radio",cost:1,description:"Share mapped tiles with other Kami with radios."}};
const POLICIES=["gather","scout"];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const xy=i=>[i%W,Math.floor(i/W)];
const index=(x,y)=>y*W+x;
const adj=i=>{const [x,y]=xy(i),a=[];if(x<W-1)a.push(i+1);if(y<H-1)a.push(i+W);if(x>0)a.push(i-1);if(y>0)a.push(i-W);return a};
const distance=(a,b)=>Math.abs(a%W-b%W)+Math.abs(Math.floor(a/W)-Math.floor(b/W));
const cleanName=(s,f)=>typeof s==="string"?s.trim().slice(0,32)||f:f;
function agent(input={}){
 const body=BODIES[input.body]?input.body:"lumen",b=BODIES[body];let used=0;
 const modules=[];for(const m of Array.isArray(input.modules)?input.modules:[]){if(MODULES[m]&&!modules.includes(m)&&used+MODULES[m].cost<=b.capacity){modules.push(m);used+=MODULES[m].cost}}
 return {id:cleanName(input.id,"agent-1"),name:cleanName(input.name,b.name),body,modules,policy:POLICIES.includes(input.policy)?input.policy:"gather"};
}
function starter(){return agent({id:"agent-1",name:"Lumen",body:"lumen",modules:["memory","battery"],policy:"gather"})}
function world(input={}){
 const tiles=Array.isArray(input.tiles)&&input.tiles.length===W*H?input.tiles.map(n=>Number.isInteger(n)&&n>=0&&n<=7?n:0):Array(W*H).fill(0);
 const pos=(n,d)=>Number.isInteger(n)&&n>=0&&n<W*H?n:d;
 const start=pos(input.start,index(1,5)),base=pos(input.base,index(14,5));
 tiles[start]=0;tiles[base]=0;
 return {id:cleanName(input.id,"world-1"),name:cleanName(input.name,"New world"),width:W,height:H,tiles,start,base,weather:["clear","rain","night"].includes(input.weather)?input.weather:"clear",goal:clamp(Number.isInteger(input.goal)?input.goal:3,1,8)};
}
function makeTrial(id){let w=world({id,name:"",goal:3});const put=(x,y,t)=>w.tiles[index(x,y)]=t;const rect=(x,y,a,b,t)=>{for(let Y=y;Y<=b;Y++)for(let X=x;X<=a;X++)put(X,Y,t)};
 if(id==="meadow"){w.name="01 / Meadow circuit";rect(4,0,4,6,T.rock);rect(5,1,8,3,T.forest);rect(10,4,12,6,T.forest);[[2,2],[8,7],[13,2],[13,8]].forEach(([x,y])=>put(x,y,T.resource));put(8,5,T.solar)}
 else if(id==="lagoon"){w.name="02 / Tidal lagoon";rect(5,0,10,9,T.water);rect(1,1,3,3,T.forest);[[6,2],[8,7],[10,3],[13,8]].forEach(([x,y])=>put(x,y,T.resource));/* resource islands are land within the lagoon */put(3,7,T.solar);put(12,4,T.solar)}
 else if(id==="caldera"){w.name="03 / Caldera";rect(5,0,10,9,T.lava);rect(11,1,11,4,T.rock);[[6,2],[8,8],[10,3],[13,7]].forEach(([x,y])=>put(x,y,T.resource));put(4,7,T.solar);put(12,4,T.solar)}
 else {w.name="04 / Night network";w.weather="night";w.goal=4;rect(4,0,4,6,T.rock);rect(9,3,9,9,T.rock);rect(5,1,8,5,T.forest);[[2,2],[6,7],[12,1],[14,8],[7,2]].forEach(([x,y])=>put(x,y,T.resource));put(3,7,T.solar);put(11,2,T.solar)}
 return world(w)
}
const TRIALS=[{id:"meadow",description:"Find three crystals and carry them to the station. Rocks block the direct route.",reward:"solar"},{id:"lagoon",description:"Cross the lagoon and deliver three crystals. Find Tern at the coast.",reward:"radio"},{id:"caldera",description:"Deliver three crystals across a hot volcanic barrier. Find Ember on the island.",reward:"heat"},{id:"network",description:"Four crystals at night. Two cooperating Kami can share what they see.",reward:"network"}];
const has=(a,m)=>a.design.modules.includes(m);
function pass(a,t){const b=BODIES[a.design.body];return t!==T.rock&&(t!==T.water||b.water||b.fly)&&(t!==T.lava||b.heat||has(a,"heat")||b.fly)}
function moveCost(a,t,weather){return 1+(t===T.forest&&a.design.body!=="mycel"?1:0)+(t===T.water?1:0)+(t===T.lava?2:0)+(weather==="rain"&&t===T.sand?1:0)}
function begin(input,designs,mode="solo"){
 const w=world(input);const d=(Array.isArray(designs)?designs:[]).slice(0,2).map(agent);if(!d.length)d.push(starter());
 return {world:w,mode:mode==="race"?"race":mode==="team"?"team":"solo",step:0,done:false,result:"",delivered:0,resources:w.tiles.map(t=>t===T.resource),agents:d.map((design,i)=>{let max=BODIES[design.body].energy+(design.modules.includes("battery")?45:0);let known=Array(W*H).fill(-1);known[w.start]=0;known[w.base]=0;return {design,pos:w.start,energy:max,max,carrying:0,delivered:0,known,visits:Array(W*H).fill(0),status:"Ready",trail:[w.start]}})}
}
function sense(sim,a){let sight=BODIES[a.design.body].sight+(has(a,"sensor")?2:0)-(sim.world.weather==="night"?2:0);sight=Math.max(1,sight);if(!has(a,"memory")){a.known.fill(-1);a.known[sim.world.base]=0;a.known[sim.world.start]=0}for(let i=0;i<W*H;i++){if(distance(a.pos,i)<=sight)a.known[i]=sim.world.tiles[i]===T.resource&&!sim.resources[i]?0:sim.world.tiles[i]}}
function path(a,targets){if(!targets.length)return null;const target=new Set(targets),q=[a.pos],prev=new Int16Array(W*H);prev.fill(-1);prev[a.pos]=a.pos;let found=-1;
 for(let j=0;j<q.length;j++){let i=q[j];if(target.has(i)&&i!==a.pos){found=i;break}for(const n of adj(i)){if(prev[n]!==-1||!pass(a,a.known[n])||a.known[n]===-1)continue;prev[n]=i;q.push(n)}}
 if(found<0)return null;while(prev[found]!==a.pos)found=prev[found];return found
}
function decide(sim,a){
 const w=sim.world;const needsBase=a.carrying>0;
 if(needsBase){let n=path(a,[w.base]);if(n!==null)return n}
 if(!needsBase&&a.design.policy==="gather"){let targets=a.known.map((t,i)=>t===T.resource&&sim.resources[i]?i:-1).filter(i=>i>=0);let n=path(a,targets);if(n!==null)return n}
 // Explore reachable frontier; no access to unseen terrain.
 let front=[];for(let i=0;i<W*H;i++)if(a.known[i]!==-1&&pass(a,a.known[i])&&adj(i).some(n=>a.known[n]===-1))front.push(i);
 // Deterministic exploration prefers unvisited tiles, with return bias when carrying.
 front.sort((i,j)=> (a.visits[i]-a.visits[j])*4+(needsBase?distance(i,w.base)-distance(j,w.base):distance(i,a.pos)-distance(j,a.pos)));
 if(front.length){let n=path(a,[front[0]]);if(n===null)n=path(a,front);if(n!==null)return n}
 let goals=a.known.map((t,i)=>t===T.resource&&sim.resources[i]?i:-1).filter(i=>i>=0);if(!needsBase){let n=path(a,goals);if(n!==null)return n}
 let neighbors=adj(a.pos).filter(i=>pass(a,sim.world.tiles[i]));neighbors.sort((i,j)=> (a.visits[i]-a.visits[j])*5+(needsBase?distance(i,w.base)-distance(j,w.base):0)||i-j);return neighbors[0]??null
}
function tick(sim){if(sim.done)return sim;sim.step++;
 for(const a of sim.agents)if(a.energy>0)sense(sim,a);
 const radios=sim.agents.filter(a=>a.energy>0&&has(a,"radio"));if(radios.length>1)for(let i=0;i<W*H;i++){let val=radios.find(a=>a.known[i]>=0)?.known[i];if(val!==undefined)for(const a of radios)a.known[i]=val}
 for(const a of sim.agents){if(a.energy<=0){a.status="Out of energy";continue}
  if(a.pos===sim.world.base&&a.carrying){a.delivered+=a.carrying;sim.delivered+=a.carrying;a.carrying=0;a.energy=Math.min(a.max,a.energy+30);a.status="Delivered!";continue}
  if(sim.resources[a.pos]&&!a.carrying){sim.resources[a.pos]=false;a.carrying=1;a.status="Crystal found";a.known[a.pos]=0;continue}
  if(sim.world.tiles[a.pos]===T.solar&&has(a,"solar")&&a.energy<a.max-22){a.energy=Math.min(a.max,a.energy+24);a.status="Recharging";continue}
  const n=decide(sim,a);if(n===null||!pass(a,sim.world.tiles[n])){a.status="Blocked";a.energy--;continue}
  a.pos=n;a.visits[n]++;a.energy=Math.max(0,a.energy-moveCost(a,sim.world.tiles[n],sim.world.weather));a.trail.push(n);if(a.trail.length>18)a.trail.shift();a.status=a.carrying?"Returning":"Exploring";
 }
 if(sim.mode==="race"&&sim.agents.some(a=>a.delivered>=sim.world.goal)){sim.done=true;sim.result="Race complete"}
 else if(sim.mode!=="race"&&sim.delivered>=sim.world.goal){sim.done=true;sim.result="Success"}
 else if(sim.step>=MAX_STEPS||sim.agents.every(a=>a.energy<=0)||(!sim.resources.some(Boolean)&&sim.agents.every(a=>!a.carrying))){sim.done=true;sim.result=sim.mode==="race"?"Race complete":"Try a new design"}
 return sim
}
function run(w,a,mode="solo"){let s=begin(w,a,mode);while(!s.done)tick(s);return s}
function paint(w,i,t){if(!Number.isInteger(i)||i<0||i>=W*H)return false;if(t==="start"){if(i===w.base)return false;w.start=i;w.tiles[i]=0;return true}if(t==="base"){if(i===w.start)return false;w.base=i;w.tiles[i]=0;return true}if(i===w.start||i===w.base||!Number.isInteger(t)||t<0||t>7)return false;w.tiles[i]=t;return true}
function packet(agents,worlds){return {protocol:"mind-atlas",version:VERSION,agents:agents.map(agent),worlds:worlds.map(world)}}
function decode(raw){let p=typeof raw==="string"?JSON.parse(raw):raw;if(!p||p.protocol!=="mind-atlas"||p.version!==VERSION||!Array.isArray(p.agents)||!Array.isArray(p.worlds)||p.agents.length>24||p.worlds.length>16)throw Error("Unsupported Mind Atlas file");return packet(p.agents,p.worlds)}
function sprite(ctx,body,x,y,scale=1,frame=0){
 const C=BODIES[body]?.color||BODIES.lumen.color;const shapes={
 lumen:[".....oooo.......","....oCCCCo......","...oCCCCCCo.....","..oCCWWWWCCo....","..oCWWiWiWCo....","..oCWWWWWWCo....","..oCCWWWWCCo....","...oCCCCCCo.....","...oCCCCCCo.....","....oCCCCo......","....oo..oo......","....oo..oo......"],
 tern:["......ooo.......",".....oCCCo......","....oCWiCCo.....","....oCCCCCCoo...","..ooCCCCCCCYoo..",".oCCCCCCCCCo....","..ooCCCCCCo.....","....oCCCCo......",".....oCCo.......",".....o..o.......","....oo..oo......","................"],
 mycel:["......ooo.......","....ooCCCoo.....","...oCCCCCCCo....","..oCCWCCCWCCo...","..oCCCCCCCCCo...","...ooooooo......","....oWWWo.......","...oWWiWWo......","...oWWWWWo......","....oWWWo.......","....oo.oo.......","................"],
 ember:["......oo........",".....oCCo.......","....oCCCCo......","..ooCCYCCoo.....","..oCCCCCCCCo....","..oCWiWWiWCo....","..oCWWWWWWCo....","...oCCCCCCo.....","....oCCCCo......","....oo..oo......","...oo....oo.....","................"]};
 const palette={o:"#35464a",C,W:"#f5efd8",i:"#26393b",Y:"#f4ce78"};let rows=shapes[body]||shapes.lumen;ctx.fillStyle="#273b3830";ctx.fillRect(Math.round(x+2*scale),Math.round(y+11*scale),11*scale,2*scale);
 rows.forEach((row,j)=>Array.from(row).forEach((v,i)=>{if(palette[v]){ctx.fillStyle=palette[v];ctx.fillRect(Math.round(x+i*scale),Math.round(y+(j+(frame%2&&j<9?-1:0))*scale),scale,scale)}}))
}
root.MindAtlasSim={W,H,T,TILE_NAMES,BODIES,MODULES,TRIALS,MAX_STEPS,agent,starter,world,makeTrial,begin,tick,run,paint,packet,decode,sprite,index,distance};
})(globalThis);
