/* Living island: deterministic needs, terrain-aware routes, renewable resources and shelter construction. */
(function(root){"use strict";
const D=root.WorldDesign;
const T=root.IslandTerrain, N=T.N, S=T.STEP, M=T.SIZE/2, clamp=T.clamp;
const names=["Milo","Nami","Ivo","Lumi","Koa","Sora"];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const SHELTER_SPACING=2.1, RESOURCE_CLEARANCE=1.3, TREE_CLEARANCE=.9;
const point=i=>({x:(i%N)*S-M,z:Math.floor(i/N)*S-M});
const index=(x,z)=>clamp(Math.round((z+M)/S),0,N-1)*N+clamp(Math.round((x+M)/S),0,N-1);
const id=(kind,i)=>kind+"-"+i;
function create(bridge,saved){
let h=bridge.heights(),grid=new Uint8Array(N*N),revision=0,clock=0,serial=0,agents=[],nodes=[],houses=[],events=[],player=null,selected=null,paused=false,acc=0,changed=true;
function mark(){changed=true;}
function event(t){events.unshift(t);events=events.slice(0,8);mark();}
function refresh(){h=bridge.heights();for(let i=0;i<h.length;i++)grid[i]=h[i]>=1?Math.floor(h[i]):0;revision++;mark();}
function dry(x,z){return Math.abs(x)<=M&&Math.abs(z)<=M&&T.sample(h,x,z)>=1;}
function flat(x,z,r=.65){let k=Math.floor(T.sample(h,x,z));if(k<2)return false;for(let a of [-r,0,r])for(let b of [-r,0,r])if(Math.floor(T.sample(h,x+a,z+b))!==k)return false;return true;}
function closest(x,z,predicate){let best=null,d=Infinity;for(let i=0;i<grid.length;i++){if(!grid[i])continue;let p=point(i);if(!predicate(p))continue;let d2=(p.x-x)**2+(p.z-z)**2;if(d2<d){best=p;d=d2;}}return best;}
function safe(a){if(dry(a.x,a.z))return false;let p=closest(a.x,a.z,()=>true);if(p){a.x=p.x;a.z=p.z;a.y=T.height(T.sample(h,p.x,p.z));a.path=[];a.goal=null;a.moving=false;a.action="Moved to safe land";}else{a.path=[];a.goal=null;a.moving=false;a.action="Waiting for land";}return true;}
function walkable(a,b){if(!dry(a.x,a.z)||!dry(b.x,b.z))return false;let prev=Math.floor(T.sample(h,a.x,a.z));for(let i=1;i<=4;i++){let f=i/4,v=T.sample(h,a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f),k=Math.floor(v);if(k<1||Math.abs(k-prev)>1)return false;prev=k;}return Math.abs(Math.floor(T.sample(h,a.x,a.z))-Math.floor(T.sample(h,b.x,b.z)))<=1;}
function search(a,targets){if(!targets.length||!dry(a.x,a.z))return null;let start=index(a.x,a.z);if(!grid[start]){let p=closest(a.x,a.z,()=>true);if(!p)return null;start=index(p.x,p.z);}let targetMap=new Map();for(let t of targets){let k=index(t.x,t.z);if(grid[k]&&walkable(point(k),t)&&!targetMap.has(k))targetMap.set(k,t);}if(!targetMap.size)return null;
let parent=new Int32Array(grid.length);parent.fill(-2);let q=new Int32Array(grid.length),head=0,tail=1;q[0]=start;parent[start]=-1;let found=-1;while(head<tail){let k=q[head++];if(targetMap.has(k)){found=k;break;}let i=k%N,j=Math.floor(k/N);for(let [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){let x=i+dx,z=j+dz;if(x<0||z<0||x>=N||z>=N)continue;let n=z*N+x;if(parent[n]!==-2||!grid[n]||Math.abs(grid[n]-grid[k])>1)continue;if(dx&&dz&&(!grid[j*N+x]||!grid[z*N+i]||Math.abs(grid[j*N+x]-grid[k])>1||Math.abs(grid[z*N+i]-grid[k])>1))continue;if(!walkable(point(k),point(n)))continue;parent[n]=k;q[tail++]=n;}}
if(found<0)return null;let path=[],t=targetMap.get(found);for(let k=found;k!==-1;k=parent[k])path.push(point(k));path.reverse();if(path.length&&dist(a,path[0])<.18)path.shift();if(!path.length||dist(path[path.length-1],t)>.05)path.push({x:t.x,z:t.z});return {path,target:t};}
function makeAgent(name,p,i){return {id:id("person",i),name,x:p.x,z:p.z,y:T.height(T.sample(h,p.x,p.z)),food:82+i%3*4,water:79+i%4*4,wood:0,home:null,path:[],goal:null,action:"Exploring",think:i*.27,heading:0,moving:false,step:0,rev:revision};}
function node(kind,p){let n={id:id(kind,++serial),kind,x:p.x,z:p.z,stock:kind==="spring"?100:12};nodes.push(n);mark();return n;}
function spawn(){refresh();let center=closest(0,5,p=>flat(p.x,p.z,.75))||closest(0,0,()=>true)||{x:0,z:0};player=makeAgent("Explorer",center,0);player.id="player";for(let i=0;i<5;i++){let p=closest(center.x+Math.sin(i*2.4)*2.5,center.z+Math.cos(i*2.4)*2.5,p=>flat(p.x,p.z,.3))||center;agents.push(makeAgent(names[i],p,i+1));}
let spring=closest(center.x-3,center.z+1,p=>flat(p.x,p.z,.4));if(spring)node("spring",spring);for(let i=0;i<3;i++){let p=closest(center.x+Math.sin(i*2.3+1)*4,center.z+Math.cos(i*2.3+1)*4,p=>flat(p.x,p.z,.4)&&nodes.every(n=>dist(n,p)>1.4));if(p)node("berries",p);}event("Five settlers have arrived. They will find food, water and build shelters.");}
function validPoint(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=M&&Math.abs(p.z)<=M;}
function restore(s){if(!s||!validPoint(s.player)||!Array.isArray(s.agents)||s.agents.length!==5||!s.agents.every(validPoint)||!Array.isArray(s.nodes)||!Array.isArray(s.houses))return false;
serial=Number.isFinite(s.serial)?Math.max(0,s.serial):0;clock=Number.isFinite(s.clock)?Math.max(0,s.clock):0;function agent(p,i){let a=makeAgent(i?names[i-1]:"Explorer",p,i);a.id=i?id("person",i):"player";a.food=clamp(Number.isFinite(p.food)?p.food:80,0,100);a.water=clamp(Number.isFinite(p.water)?p.water:80,0,100);a.wood=clamp(Number.isFinite(p.wood)?p.wood:0,0,8);a.home=typeof p.home==="string"?p.home:null;return a;}
player=agent(s.player,0);agents=s.agents.map((a,i)=>agent(a,i+1));nodes=s.nodes.filter(n=>validPoint(n)&&["spring","berries"].includes(n.kind)&&typeof n.id==="string").slice(0,100).map(n=>({...n,stock:clamp(Number.isFinite(n.stock)?n.stock:12,0,n.kind==="spring"?100:12)}));houses=s.houses.filter(n=>validPoint(n)&&typeof n.id==="string").slice(0,30);events=Array.isArray(s.events)?s.events.filter(x=>typeof x==="string").slice(0,8):[];refresh();for(let a of [player,...agents])safe(a);return true;}
if(!restore(saved))spawn();
function active(n){return dry(n.x,n.z);}
function timber(){return bridge.trees().filter(t=>D?D.treeSite(T,h,t[0],t[1]):T.sample(h,t[0],t[1])>=2).map(t=>({x:t[0],z:t[1],kind:"wood",id:"tree:"+t[0]+":"+t[1]}));}
function shelterClear(a,p){return flat(p.x,p.z,.7)&&Math.abs(p.x)<=19&&Math.abs(p.z)<=19&&!houses.some(b=>dist(b,p)<SHELTER_SPACING)&&!nodes.some(n=>dist(n,p)<RESOURCE_CLEARANCE)&&!bridge.trees().some(t=>Math.hypot(t[0]-p.x,t[1]-p.z)<TREE_CLEARANCE)&&!agents.some(b=>b!==a&&b.goal?.kind==="build"&&dist(b.goal,p)<SHELTER_SPACING);}
function shelterSite(a){
  let picks=[],seen=new Set();
  for(let r=1;r<=9;r+=.5)for(let k=0;k<12;k++){
    let p={x:Math.round((a.x+Math.cos(k*Math.PI/6)*r)*2)/2,z:Math.round((a.z+Math.sin(k*Math.PI/6)*r)*2)/2,kind:"build"},key=p.x+":"+p.z;
    if(seen.has(key)||!shelterClear(a,p))continue;seen.add(key);picks.push(p);
    if(!D&&picks.length>=24)return picks;
  }
  if(!D)return picks;
  // Leave nearby fallback sites in the set so geographic preferences never replace reachable-site search.
  let ranked=picks.map(p=>({p,score:D.siteScore(T,h,p,a,houses,nodes)})).sort((x,y)=>y.score-x.score);
  return Array.from(new Set([...ranked.slice(0,16).map(q=>q.p),...picks.slice(0,24)]));
}
function goal(a,targets,action){let found=search(a,targets);if(!found)return false;a.path=found.path;a.goal=found.target;a.rev=revision;a.action=action;return true;}
function think(a){if(safe(a)||!dry(a.x,a.z))return;let home=houses.find(b=>b.id===a.home&&active(b)&&flat(b.x,b.z,.65));if(!home)a.home=null;let options=[{kind:"spring",need:a.water,action:"Looking for water"},{kind:"berries",need:a.food,action:"Looking for food"}].sort((x,y)=>x.need-y.need);for(let o of options){if(o.need<65){if(goal(a,nodes.filter(n=>n.kind===o.kind&&active(n)&&n.stock>=1),o.action))return;a.action=o.kind==="spring"?"Needs reachable fresh water":"Needs reachable berries";if(o.need<24)return;}}
if(!a.home){if(a.wood>=3){let sites=shelterSite(a);if((D&&goal(a,sites.slice(0,16),"Choosing a home site"))||goal(a,sites,"Choosing a home site"))return;a.action="Needs flat land for a home";}else if(goal(a,timber(),"Gathering fallen branches"))return;else a.action="Needs reachable trees";}
if(a.home&&a.food>65&&a.water>65&&clock%24<6&&goal(a,[home],"Going home"))return;
let candidates=[];for(let i=0;i<10;i++){let v=T.hash(Math.floor(clock*2)+i,a.id.length+a.x*.2),r=1.5+v*4,ang=T.hash(i+13,clock+a.z)*6.283,p={x:clamp(a.x+Math.cos(ang)*r,-19,19),z:clamp(a.z+Math.sin(ang)*r,-19,19),kind:"wander"};if(dry(p.x,p.z))candidates.push(p);}let action=a.action.startsWith("Needs")?a.action:"Exploring";if(goal(a,candidates,action))return;a.action=action;}
function arrive(a){let g=a.goal;a.goal=null;a.path=[];a.moving=false;if(!g)return;if(a===player){a.action="Exploring";return;}if(g.kind==="spring"||g.kind==="berries"){let n=nodes.find(n=>n.id===g.id);if(n&&active(n)&&n.stock>=1){if(g.kind==="spring"){a.water=Math.min(100,a.water+52);a.action="Drinking";}else{n.stock--;a.food=Math.min(100,a.food+46);a.action="Eating berries";}mark();}}else if(g.kind==="wood"){if(timber().some(t=>t.id===g.id)){a.wood=Math.min(8,a.wood+1);a.action="Gathered branches";}}else if(g.kind==="build"){if(a.wood<3||!shelterClear(a,g)){a.action="Home site obstructed. Finding another site";a.think=0;return;}{let b={id:id("home",++serial),kind:"home",x:g.x,z:g.z,owner:a.id};if(D)b.facing=D.chooseFacing(b,houses,nodes);houses.push(b);a.home=b.id;a.wood-=3;a.action="Built a home";event(a.name+" built a little house.");}}else if(g.kind==="home")a.action="Resting at home";else a.action="Exploring";a.think=1.15;}
function move(a,dt,speed){if(safe(a)||!dry(a.x,a.z))return;if(!a.path.length){a.moving=false;return;}if(a.rev!==revision){let g=a.goal;a.path=[];a.goal=null;if(g&&dry(g.x,g.z)&&goal(a,[g],a.action)){}else{a.action=a===player?"Route blocked. Choose another path.":"Finding a new route";a.think=0;return;}}let p=a.path[0],d=dist(a,p);if(d<.045){a.path.shift();if(!a.path.length)arrive(a);return;}if(!walkable(a,p)){a.path=[];a.goal=null;a.action="Route blocked";a.think=0;a.moving=false;return;}let f=Math.min(1,speed*dt/d);a.heading=Math.atan2(p.x-a.x,p.z-a.z);a.x+=(p.x-a.x)*f;a.z+=(p.z-a.z)*f;a.moving=true;a.step+=dt*speed*7;if(f===1){a.path.shift();if(!a.path.length)arrive(a);}}
function update(dt){if(paused)return;dt=clamp(dt,0,.1);clock+=dt;for(let a of [player,...agents]){move(a,dt,a===player?3.8:1.8);let y=T.height(T.sample(h,a.x,a.z));a.y+=(y-a.y)*Math.min(1,dt*12);}
for(let a of agents){a.water=Math.max(0,a.water-dt*.61);a.food=Math.max(0,a.food-dt*.40);if(!a.path.length){a.think-=dt;if(a.think<=0){a.think=1.5;think(a);}}}acc+=dt;if(acc>=1){for(let n of nodes)if(n.kind==="berries"&&active(n))n.stock=Math.min(12,n.stock+acc*(D?D.berryRate(T,h,n,nodes):.28));acc=0;mark();}}
function walk(x,z){let p={x,z,kind:"walk"};if(!dry(x,z)){player.action="That is water. Raise land to make a route.";return false;}if(!goal(player,[p],"Walking")){player.action="No route. Sculpt a gentler connection.";return false;}return true;}
function place(kind,x,z){if(houses.some(b=>dist(b,{x,z})<RESOURCE_CLEARANCE))return "Leave clear space around existing shelters.";if(nodes.length>=100||!flat(x,z,.35)||nodes.some(n=>dist(n,{x,z})<.85)){return "Choose a clear, level grassy spot.";}node(kind,{x,z});event(kind==="spring"?"A freshwater spring was introduced.":"Berry bushes were planted.");return null;}
function inspect(x,z){let p={x,z};selected=[...agents].sort((a,b)=>dist(a,p)-dist(b,p)).find(a=>dist(a,p)<.8)||null;return selected;}
function quest(a){if(!a)return null;let reachable=k=>!!search(a,nodes.filter(n=>n.kind===k&&active(n)&&n.stock>=1));if(a.water<45||!reachable("spring"))return {title:"Fresh water",text:a.name+" needs a reachable freshwater spring.",tool:"spring"};if(a.food<40||!reachable("berries"))return {title:"Food for the village",text:a.name+" needs a reachable patch of berries.",tool:"berries"};if(!a.home){if(!search(a,timber())&&a.wood<3)return {title:"A little forest",text:a.name+" needs trees to gather branches for a home.",tool:"tree"};if(a.wood>=3&&!search(a,shelterSite(a)))return {title:"Room to build",text:a.name+" needs clear, level land for a home.",tool:"flatten"};return {title:"A home of my own",text:a.name+" is gathering branches and looking for flat land. Leave room for a house.",tool:null};}return {title:"A home on the island",text:a.name+" has a home and can look after their basic needs.",tool:null};}
function serialize(){function pack(a){return {x:a.x,z:a.z,food:a.food,water:a.water,wood:a.wood,home:a.home};}return {serial,clock,player:pack(player),agents:agents.map(pack),nodes:nodes.map(n=>({...n})),houses:houses.map(b=>({...b})),events:events.slice()};}
return {update,refresh,walk,place,inspect,quest,serialize,restore,flat,dry,search,get player(){return player},get agents(){return agents},get nodes(){return nodes},get houses(){return houses},get events(){return events},get selected(){return selected},get clock(){return clock},get revision(){return revision},get paused(){return paused},set paused(v){paused=!!v},takeChanged(){let c=changed;changed=false;return c;}};
}
root.IslandLife={create};
})(globalThis);
