/* Living island: deterministic needs, terrain-aware routes, renewable resources and shelter construction. */
(function(root){"use strict";
const D=root.WorldDesign;
const T=root.IslandTerrain, N=T.N, S=T.STEP, M=T.SIZE/2, clamp=T.clamp;
const names=["Milo","Nami","Ivo","Lumi","Koa","Sora","Tala","Ari","Noa","Mira","Kiri","Lio"];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const SHELTER_SPACING=2.1, RESOURCE_CLEARANCE=1.3, TREE_CLEARANCE=.9;
const point=i=>({x:(i%N)*S-M,z:Math.floor(i/N)*S-M});
const index=(x,z)=>clamp(Math.round((z+M)/S),0,N-1)*N+clamp(Math.round((x+M)/S),0,N-1);
const id=(kind,i)=>kind+"-"+i;
function create(bridge,saved,options={}){
let seasons=null,zones=null,works=null,adventure=null,strategy=null,steering=null,h=bridge.heights(),grid=new Uint8Array(N*N),revision=0,clock=0,serial=0,agents=[],nodes=[],houses=[],events=[],player=null,selected=null,paused=false,acc=0,changed=true;
function mark(){changed=true;}
function event(t){events.unshift(t);events=events.slice(0,8);mark();}
function refresh(){adventure?.refresh();h=bridge.heights();for(let i=0;i<h.length;i++)grid[i]=h[i]>=1?Math.floor(h[i]):0;revision++;mark();}
function dry(x,z){return Math.abs(x)<=M&&Math.abs(z)<=M&&T.sample(h,x,z)>=1;}
function flat(x,z,r=.65){let k=Math.floor(T.sample(h,x,z));if(k<2)return false;for(let a of [-r,0,r])for(let b of [-r,0,r])if(Math.floor(T.sample(h,x+a,z+b))!==k)return false;return true;}
function closest(x,z,predicate){let best=null,d=Infinity;for(let i=0;i<grid.length;i++){if(!grid[i])continue;let p=point(i);if(!predicate(p))continue;let d2=(p.x-x)**2+(p.z-z)**2;if(d2<d){best=p;d=d2;}}return best;}
function safe(a){if(dry(a.x,a.z))return false;let p=closest(a.x,a.z,()=>true);if(p){a.x=p.x;a.z=p.z;a.y=T.height(T.sample(h,p.x,p.z));a.path=[];a.goal=null;a.moving=false;a.action="Moved to safe land";}else{a.path=[];a.goal=null;a.moving=false;a.action="Waiting for land";}return true;}
function walkable(a,b){if(!dry(a.x,a.z)||!dry(b.x,b.z))return false;let prev=Math.floor(T.sample(h,a.x,a.z));const steps=Math.max(4,Math.ceil(dist(a,b)/.13));for(let i=1;i<=steps;i++){let f=i/steps,v=T.sample(h,a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f),k=Math.floor(v);if(k<1||Math.abs(k-prev)>1)return false;prev=k;}return Math.abs(Math.floor(T.sample(h,a.x,a.z))-Math.floor(T.sample(h,b.x,b.z)))<=1;}
function search(a,targets){if(!targets.length||!dry(a.x,a.z))return null;let start=index(a.x,a.z);if(!grid[start]){let p=closest(a.x,a.z,()=>true);if(!p)return null;start=index(p.x,p.z);}let targetMap=new Map();for(let t of targets){let k=index(t.x,t.z);if(grid[k]&&walkable(point(k),t)&&!targetMap.has(k))targetMap.set(k,t);}if(!targetMap.size)return null;
let parent=new Int32Array(grid.length);parent.fill(-2);let q=new Int32Array(grid.length),head=0,tail=1;q[0]=start;parent[start]=-1;let found=-1;while(head<tail){let k=q[head++];if(targetMap.has(k)){found=k;break;}let i=k%N,j=Math.floor(k/N);for(let [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){let x=i+dx,z=j+dz;if(x<0||z<0||x>=N||z>=N)continue;let n=z*N+x;if(parent[n]!==-2||!grid[n]||Math.abs(grid[n]-grid[k])>1)continue;if(dx&&dz&&(!grid[j*N+x]||!grid[z*N+i]||Math.abs(grid[j*N+x]-grid[k])>1||Math.abs(grid[z*N+i]-grid[k])>1))continue;if(!walkable(point(k),point(n)))continue;parent[n]=k;q[tail++]=n;}}
if(found<0)return null;let path=[],t=targetMap.get(found);for(let k=found;k!==-1;k=parent[k])path.push(point(k));path.reverse();if(path.length&&dist(a,path[0])<.18)path.shift();if(!path.length||dist(path[path.length-1],t)>.05)path.push({x:t.x,z:t.z});return {path,target:t};}
function makeAgent(name,p,i){return {id:id("person",i),name,x:p.x,z:p.z,y:T.height(T.sample(h,p.x,p.z)),food:82+i%3*4,water:79+i%4*4,wood:0,home:null,path:[],goal:null,action:"Exploring",think:i*.27,heading:0,moving:false,step:0,rev:revision};}
function node(kind,p){let n={id:id(kind,++serial),kind,x:p.x,z:p.z,stock:kind==="spring"?100:12};nodes.push(n);mark();return n;}
function spawn(){refresh();if(options.expedition&&!options.settlement){let p=options.landing&&dry(options.landing.x,options.landing.z)?options.landing:closest(0,7,()=>true)||{x:0,z:0};player=makeAgent("Explorer",p,0);player.id="player";event("Explore the island and record field observations.");return;}let center=closest(0,5,p=>flat(p.x,p.z,.75))||closest(0,0,()=>true)||{x:0,z:0};player=makeAgent("Explorer",center,0);player.id="player";for(let i=0;i<(options.settlement?Math.min(8,options.settlement.population):5);i++){let p=closest(center.x+Math.sin(i*2.4)*2.5,center.z+Math.cos(i*2.4)*2.5,p=>flat(p.x,p.z,.3))||center;agents.push(makeAgent(names[i],p,i+1));}
let spring=closest(center.x-3,center.z+1,p=>flat(p.x,p.z,.4));if(spring)node("spring",spring);for(let i=0;i<3;i++){let p=closest(center.x+Math.sin(i*2.3+1)*4,center.z+Math.cos(i*2.3+1)*4,p=>flat(p.x,p.z,.4)&&nodes.every(n=>dist(n,p)>1.4));if(p)node("berries",p);}event(options.settlement?"A neighbouring community lives here.":"Five settlers have arrived. They will find food, water and build shelters.");}
function validPoint(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=M&&Math.abs(p.z)<=M;}
function restore(s){if(!s||!validPoint(s.player)||!Array.isArray(s.agents)||(options.expedition&&!options.settlement?s.agents.length!==0:options.settlement?s.agents.length>8:s.agents.length<5||s.agents.length>12)||!s.agents.every(validPoint)||!Array.isArray(s.nodes)||!Array.isArray(s.houses))return false;
serial=Number.isFinite(s.serial)?Math.max(0,s.serial):0;clock=Number.isFinite(s.clock)?Math.max(0,s.clock):0;function agent(p,i){let a=makeAgent(i?names[i-1]:"Explorer",p,i);a.id=i?id("person",i):"player";a.food=clamp(Number.isFinite(p.food)?p.food:80,0,100);a.water=clamp(Number.isFinite(p.water)?p.water:80,0,100);a.wood=clamp(Number.isFinite(p.wood)?p.wood:0,0,8);a.home=typeof p.home==="string"?p.home:null;return a;}
player=agent(s.player,0);agents=s.agents.map((a,i)=>agent(a,i+1));nodes=s.nodes.filter(n=>validPoint(n)&&["spring","berries"].includes(n.kind)&&typeof n.id==="string").slice(0,100).map(n=>({...n,stock:clamp(Number.isFinite(n.stock)?n.stock:12,0,n.kind==="spring"?100:12)}));houses=s.houses.filter(n=>validPoint(n)&&typeof n.id==="string").slice(0,30);events=Array.isArray(s.events)?s.events.filter(x=>typeof x==="string").slice(0,8):[];refresh();for(let a of [player,...agents])safe(a);return true;}
let restored=restore(saved);
if(!restored)spawn();if(options.settlement&&agents.length===0){const oldPlayer=player;spawn();player=oldPlayer;restored=false;}
if(options.settlement&&!restored){if(options.landing&&dry(options.landing.x,options.landing.z)){player.x=options.landing.x;player.z=options.landing.z;player.y=T.height(T.sample(h,player.x,player.z));}
 for(const a of agents){const site=shelterSite(a).find(p=>walkable(a,p)||search(a,[p]));if(!site)continue;let b={id:id("home",++serial),kind:"home",x:site.x,z:site.z,owner:a.id};if(D)b.facing=D.chooseFacing(b,houses,nodes);houses.push(b);a.home=b.id;if(houses.length>=3)break;}}

function admit(){if(agents.length>=6)return false;let p=closest(agents[0]?.x??0,agents[0]?.z??0,q=>flat(q.x,q.z,.3));if(!p)return false;let a=makeAgent(names[agents.length],p,agents.length+1);agents.push(a);mark();return true;}
function takeFood(amount){let left=amount;for(const n of nodes){if(n.kind!=="berries"||!active(n))continue;let v=Math.min(n.stock,left);n.stock-=v;left-=v;if(left<=0)break;}for(const s of works?.sites||[]){if(left<=0)break;if(s.kind==="farm"||!works.active(s))continue;let v=Math.min(s.stock,left);s.stock-=v;left-=v;}mark();return amount-left;}
if(options.settlement)while(agents.length<Math.min(8,options.settlement.population)){if(!admit())break;}
function active(n){return dry(n.x,n.z);}
function timber(){return bridge.trees().filter(t=>D?D.treeSite(T,h,t[0],t[1]):T.sample(h,t[0],t[1])>=2).map(t=>({x:t[0],z:t[1],kind:"wood",id:"tree:"+t[0]+":"+t[1]}));}
function shelterClear(a,p,ignoreTrees=false){return (!zones?.at(p.x,p.z)||zones.at(p.x,p.z)==='housing')&& (!adventure?.station||dist(adventure.station,p)>1.65)&&(!works||!works.blocked(p.x,p.z))&&flat(p.x,p.z,.7)&&Math.abs(p.x)<=19&&Math.abs(p.z)<=19&&!houses.some(b=>dist(b,p)<SHELTER_SPACING)&&!nodes.some(n=>dist(n,p)<RESOURCE_CLEARANCE)&&(ignoreTrees||!bridge.trees().some(t=>Math.hypot(t[0]-p.x,t[1]-p.z)<TREE_CLEARANCE))&&!agents.some(b=>b!==a&&b.goal?.kind==="build"&&dist(b.goal,p)<SHELTER_SPACING);}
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
function think(a){if(safe(a)||!dry(a.x,a.z))return;let home=houses.find(b=>b.id===a.home&&active(b)&&flat(b.x,b.z,.65));if(!home)a.home=null;let options=[{kind:"spring",need:a.water,action:"Looking for water"},{kind:"berries",need:a.food,action:"Looking for food"}].sort((x,y)=>x.need-y.need);for(let o of options){if(o.need<65){if(goal(a,[...nodes.filter(n=>n.kind===o.kind&&active(n)&&n.stock>=1),...(o.kind==="berries"&&works?works.foodSources():[])],o.action))return;a.action=o.kind==="spring"?"Needs reachable fresh water":"Needs reachable berries";if(o.need<24)return;}}
if(!a.home){if(a.wood>=3){
 if(zones?.cells.size){
  const plots=Array.from(zones.cells.values()).filter(p=>p.type==="housing"&&shelterClear(a,p)).map(p=>({...p,kind:"build"}));
  if(plots.length&&goal(a,plots,"Building in the neighbourhood"))return;
 }
 let sites=shelterSite(a);if((D&&goal(a,sites.slice(0,16),"Choosing a home site"))||goal(a,sites,"Choosing a home site"))return;a.action="Needs flat land for a home";}else if(goal(a,timber(),"Gathering fallen branches"))return;else a.action="Needs reachable trees";}
if(home?.frame&&seasons&&clock>=home.frame.next&&goal(a,[{kind:"frame",id:home.id,x:home.x,z:home.z}],root.IslandSeasons.stages[home.frame.step]))return;
if(home&&!home.frame&&seasons&&clock%180>=112&&home.practice!==seasons.day()&&goal(a,[home],"Practising "+seasons.craft(home).toLowerCase()))return;
if(home?.building&&!(home.building.next>clock)&&strategy&&a.food>=50&&a.water>=50&&goal(a,[{kind:"renovate",id:home.id,x:home.x,z:home.z}],"Building at home"))return;
if(a.home&&a.food>=55&&a.water>=55){
 const jobs=zones?.job(a);
 if(jobs?.length&&goal(a,jobs,"Building in the district"))return;
}
if(a.home&&a.food>65&&a.water>65&&clock%180>143&&goal(a,[home],"Going home"))return;
if(a.home&&a.food>=55&&a.water>=55){
 const civicRole=strategy?.role(a);
 const job=strategy?.job(a.id)||"auto";
 if(["material","wood","stone"].includes(civicRole)){let materials=strategy.materialTargets(a);if(materials.length&&goal(a,materials,"Supplying building materials"))return;}
 if(job==="wood"||job==="stone"){a.action=job==="wood"?"Needs reachable trees":"Needs reachable high ground";a.think=3;return;}
 let n=Number(a.id.split("-")[1])||1,role=civicRole==="sea"?"dock":civicRole==="food"?["farm","mill","meadow"][(n-1)%3]:["farm","mill","meadow","dock","farm"][(n-1)%5],sites=works?.sites.filter(s=>works.active(s))||[],ordered=[...sites.filter(s=>s.kind===role),...sites.filter(s=>s.kind!==role)];
 if(job==="sea")ordered=ordered.filter(s=>s.kind==="dock");
 if(job==="food")ordered=ordered.filter(s=>s.kind!=="dock");
 for(let site of ordered.slice(0,4)){if(goal(a,[{x:site.x,z:site.z,id:site.id,kind:"work",siteKind:site.kind}],"Working at "+(site.kind==="dock"?"harbour":site.kind==="meadow"?"pasture":site.kind)))return;}
 if(job==="sea"){a.action="Needs a reachable harbour";a.think=3;return;}
 let bushes=nodes.filter(n=>n.kind==="berries"&&active(n)&&n.stock<11).map(n=>({...n,kind:"tend"}));if(bushes.length&&goal(a,bushes,"Tending berry bushes"))return;
}
let candidates=[];for(let i=0;i<10;i++){let v=T.hash(Math.floor(clock*2)+i,a.id.length+a.x*.2),r=1.5+v*4,ang=T.hash(i+13,clock+a.z)*6.283,p={x:clamp(a.x+Math.cos(ang)*r,-19,19),z:clamp(a.z+Math.sin(ang)*r,-19,19),kind:"wander"};if(dry(p.x,p.z))candidates.push(p);}let action=a.action.startsWith("Needs")?a.action:"Exploring";if(goal(a,candidates,action))return;a.action=action;}
function arrive(a){let g=a.goal;a.goal=null;a.path=[];a.moving=false;if(!g)return;if(a===player){a.action="Exploring";return;}if(g.kind==="frame"){
 const site=houses.find(b=>b.id===g.id&&b.id===a.home);
 if(seasons?.raise(site)){a.action=site.frame?"Working on the cottage":"Moving in";a.think=4;}
 return;
}if(g.kind==="zone"){zones?.work(g);a.think=2.4;a.action="Laying beams";return;}if(g.kind==="renovate"){
 const site=houses.find(b=>b.id===g.id&&a.home===g.id);
 if(strategy?.build(site)){a.action=site.building?"Fitting beams":"Finished building";a.think=2.6;}
 return;
}if(g.kind==="spring"||g.kind==="berries"){let n=nodes.find(n=>n.id===g.id);if(n&&active(n)&&n.stock>=1){if(g.kind==="spring"){a.water=Math.min(100,a.water+52);a.action="Drinking";}else{n.stock--;a.food=Math.min(100,a.food+46);a.action="Eating berries";}mark();}}else if(g.kind==="supplies"){if(works?.eat(g.id)){a.food=Math.min(100,a.food+46);a.action="Eating local food";}}else if(g.kind==="wood"){if(timber().some(t=>t.id===g.id)){a.wood=Math.min(8,a.wood+1);a.action="Gathered branches";}}else if(g.kind==="stockpile"){if(strategy?.deliver(g)){a.action=g.resource==="stone"?"Quarrying stone":"Collecting fallen timber";a.think=5;mark();return;}}else if(g.kind==="build"){if(a.wood<3||!shelterClear(a,g)){a.action="Home site obstructed. Finding another site";a.think=0;return;}{let b={id:id("home",++serial),kind:"home",x:g.x,z:g.z,owner:a.id};if(D)b.facing=D.chooseFacing(b,houses,nodes);houses.push(b);a.home=b.id;a.wood-=3;seasons?.start(b,a);a.action=seasons?"Marking a site":"Built a home";event(a.name+(seasons?" marked a cottage site.":" built a little house."));}}else if(g.kind==="work"){if(works?.tend(g.id)){a.action=g.siteKind==="farm"?"Tending crops":g.siteKind==="mill"?"Milling grain":g.siteKind==="meadow"?"Tending sheep":g.siteKind==="dock"?"Working at harbour":"Working at the "+root.IslandWorks.kinds[g.siteKind].toLowerCase();a.think=3.8;return;}}else if(g.kind==="tend"){let n=nodes.find(n=>n.id===g.id&&active(n));if(n){n.stock=Math.min(12,n.stock+1.1);a.action="Tending berry bushes";a.think=3;mark();return;}}else if(g.kind==="home")a.action="Resting at home";else a.action="Exploring";a.think=1.15;}
function move(a,dt,speed){if(safe(a)||!dry(a.x,a.z))return;if(!a.path.length){a.moving=false;return;}if(a.rev!==revision){let g=a.goal;a.path=[];a.goal=null;if(g&&dry(g.x,g.z)&&goal(a,[g],a.action)){}else{a.action=a===player?"Route blocked. Choose another path.":"Finding a new route";a.think=0;return;}}let p=a.path[0],d=dist(a,p);if(d<.045){a.path.shift();if(!a.path.length)arrive(a);return;}if(!walkable(a,p)){a.path=[];a.goal=null;a.action="Route blocked";a.think=0;a.moving=false;return;}let f=Math.min(1,speed*dt/d);a.heading=Math.atan2(p.x-a.x,p.z-a.z);a.x+=(p.x-a.x)*f;a.z+=(p.z-a.z)*f;a.moving=true;a.step+=dt*speed*7;if(f===1){a.path.shift();if(!a.path.length)arrive(a);}}
function steer(dx,dz){let len=Math.hypot(dx,dz);if(!Number.isFinite(len)||len<.04){steering=null;works?.steer?.(0,0);return;}let f=1/Math.max(1,len);steering={x:dx*f,z:dz*f};player.path=[];player.goal=null;if(works?.aboard)works.steer?.(steering.x,steering.z);}
function hop(){if(works?.aboard||!dry(player.x,player.z)||player.hop>0)return false;player.hop=.48;return true;}
function direct(dt){if(safe(player)||!dry(player.x,player.z))return;const v=steering,dx=v.x*6*dt,dz=v.z*6*dt;let q={x:player.x+dx,z:player.z+dz};if(!walkable(player,q)){let a={x:player.x+dx,z:player.z},b={x:player.x,z:player.z+dz};q=Math.abs(dx)>=Math.abs(dz)?(walkable(player,a)?a:walkable(player,b)?b:null):(walkable(player,b)?b:walkable(player,a)?a:null);}if(!q||dist(q,player)<.002){player.moving=false;player.action="Path blocked";return;}player.heading=Math.atan2(q.x-player.x,q.z-player.z);player.x=q.x;player.z=q.z;player.step+=dt*35;player.moving=true;player.action="Exploring";}
function update(dt){if(paused)return;dt=clamp(dt,0,.1);clock+=dt;for(let a of [player,...agents]){if(a===player&&works?.aboard)continue;if(a===player&&steering)direct(dt);else move(a,dt,a===player?5:1.8);if(a===player)a.hop=Math.max(0,(a.hop||0)-dt);let y=T.height(T.sample(h,a.x,a.z));a.y+=(y-a.y)*Math.min(1,dt*12);}
for(let a of agents){const ext=houses.find(b=>b.id===a.home)?.extension;a.water=Math.max(0,a.water-dt*(ext==="pump"?.305:.61));a.food=Math.max(0,a.food-dt*(ext==="pantry"?.2:.40));if(!a.path.length){a.think-=dt;if(a.think<=0){a.think=1.5;think(a);}}}works?.tick(dt);adventure?.tick(dt);strategy?.tick(dt);zones?.tick(dt);acc+=dt;if(acc>=1){seasons?.tick();for(let n of nodes)if(n.kind==="berries"&&active(n))n.stock=Math.min(12,n.stock+acc*(D?D.berryRate(T,h,n,nodes):.28)*(adventure?.weather.rain?1.6:1));acc=0;mark();}}
function walk(x,z){steer(0,0);if(works?.aboard)return works.sail(x,z);let p={x,z,kind:"walk"};if(!dry(x,z)){player.action="That is water. Raise land to make a route.";return false;}if(!goal(player,[p],"Walking")){player.action="No route. Sculpt a gentler connection.";return false;}return true;}
function place(kind,x,z){if(zones?.at(x,z)==="nature"&&!["spring","berries"].includes(kind))return "Protected habitat. Clear the zone first.";if(works&&root.IslandWorks.kinds[kind]){if(strategy&&!strategy.canBuild(kind)){let c=strategy.costFor(kind);return "Requires "+c[0]+" timber and "+c[1]+" stone.";}let err=works.place(kind,x,z);if(!err)strategy?.purchase(kind);return err;}if(!["spring","berries"].includes(kind))return "Unknown resource.";if(adventure?.station&&dist(adventure.station,{x,z})<1.05)return "Leave space around the field station.";if(works?.blocked(x,z,.45))return "Leave space around buildings.";if(houses.some(b=>dist(b,{x,z})<RESOURCE_CLEARANCE))return "Leave clear space around existing shelters.";if(nodes.length>=100||!flat(x,z,.35)||nodes.some(n=>dist(n,{x,z})<.85)){return "Choose a clear, level grassy spot.";}node(kind,{x,z});event(kind==="spring"?"A freshwater spring was introduced.":"Berry bushes were planted.");return null;}
function inspect(x,z){let p={x,z};selected=[...agents].sort((a,b)=>dist(a,p)-dist(b,p)).find(a=>dist(a,p)<.8)||null;return selected;}
function quest(a){if(!a)return null;let reachable=k=>!!search(a,[...nodes.filter(n=>n.kind===k&&active(n)&&n.stock>=1),...(k==="berries"&&works?works.foodSources():[])]);if(a.water<45||!reachable("spring"))return {title:"Fresh water",text:a.name+" needs a reachable freshwater spring.",tool:"spring"};if(a.food<40||!reachable("berries"))return {title:"Food for the village",text:a.name+" needs a reachable patch of berries.",tool:"berries"};if(!a.home){if(!search(a,timber())&&a.wood<3)return {title:"A little forest",text:a.name+" needs trees to gather branches for a home.",tool:"tree"};if(a.wood>=3&&!search(a,shelterSite(a)))return {title:"Room to build",text:a.name+" needs clear, level land for a home.",tool:"flatten"};return {title:"A home of my own",text:a.name+" is gathering branches and looking for flat land. Leave room for a house.",tool:null};}const site=houses.find(b=>b.id===a.home);if(site?.frame)return {title:seasons.stages[site.frame.step],text:"Visit the site to help "+a.name+".",tool:null};return {title:"A home on the island",text:a.name+" has a home and can look after their basic needs.",tool:null};}
function serialize(){function pack(a){return {x:a.x,z:a.z,food:a.food,water:a.water,wood:a.wood,home:a.home};}return {...(seasons?{seasons:JSON.parse(JSON.stringify(seasons.state))}:{}),...(zones?{zones:zones.serialize()}:{}),serial,clock,player:pack(player),agents:agents.map(pack),nodes:nodes.map(n=>({...n})),houses:JSON.parse(JSON.stringify(houses)),events:events.slice(),...(works?{works:works.serialize()}:{}),...(adventure?{adventure:adventure.serialize()}:{}),...(strategy?{strategy:strategy.serialize()}:{})};}
// One errand at a time. Keep the target on the house so save/undo follow the terrain.
function errand(){
 const house=houses.find(b=>b.request&&agents.some(a=>a.home===b.id)&&flat(b.x,b.z,.65));
 if(!house)return null;
 const r=house.request,owner=agents.find(a=>a.home===house.id);
 const target=r.back?house:r;
 return {house,owner,target,ready:dist(player,target)<1.35,title:r.back?"Return to "+owner.name:r.name};
}
function ask(b,kind){
 if(!houses.includes(b)||!agents.some(a=>a.home===b.id)||b.extension||errand())return false;
 const targets=kind==="wood"?timber():nodes.filter(n=>n.kind===kind&&active(n)&&n.stock>=1);
 const best=search(player,targets)?.target;
 if(!best||!search(best,[b]))return false;
 b.request={x:best.x,z:best.z,id:best.id,kind,name:{wood:"Find a fallen branch",spring:"Fill the water jug",berries:"Pick berries"}[kind]};
 event(b.request.name);return true;
}
function finishStep(choice){
 const task=errand();
 if(!task||!task.ready||paused||works?.aboard)return false;
 const b=task.house,r=b.request;
 if(!r.back){
  const n=(r.kind==="wood"?timber():nodes).find(n=>n.id===r.id&&active(n));
  if(!n||n.stock<1){delete b.request;event("That spot has changed. Ask again for a new route.");return false;}
  if(r.kind==="berries")n.stock--;
  r.back=true;event("Take it home to "+task.owner.name+".");
 }else{
  if(!["pantry","pump"].includes(choice))return false;
  delete b.request;b.extension=choice;
  event(task.owner.name+" built a "+(choice==="pump"?"wind pump.":"pantry."));
 }
 return true;
}
function settle(p){
 if(!admit())return false;
 const a=agents[agents.length-1],b={id:id("home",++serial),kind:"home",x:p.x,z:p.z,owner:a.id,planned:true};
 if(D)b.facing=D.chooseFacing(b,houses,nodes);
 houses.push(b);a.home=b.id;a.x=b.x;a.z=b.z;a.y=T.height(T.sample(h,b.x,b.z));seasons?.start(b,a);event(a.name+(seasons?" joined the builders.":" moved into a new cottage."));return true;
}
const api={get seasons(){return seasons},get zones(){return zones},ask,errand,finishStep,mark,admit,takeFood,update,refresh,walk,steer,hop,place,announce:event,get adventure(){return adventure},get strategy(){return strategy},get works(){return works},inspect,quest,serialize,restore,flat,dry,search,get player(){return player},get agents(){return agents},get nodes(){return nodes},get houses(){return houses},get events(){return events},get selected(){return selected},get clock(){return clock},get revision(){return revision},get paused(){return paused},set paused(v){paused=!!v},takeChanged(){let c=changed;changed=false;return c;}};
if(root.IslandSeasons&&!options.expedition)seasons=root.IslandSeasons.create(api,bridge,saved?.seasons);if(root.IslandWorks)works=root.IslandWorks.create(bridge,api,saved?.works);if(root.IslandAdventure)adventure=root.IslandAdventure.create(bridge,api,saved?.adventure);if(root.IslandStrategy&&!options.expedition)strategy=root.IslandStrategy.create(bridge,api,saved?.strategy);if(strategy&&root.IslandZones&&works)zones=root.IslandZones.create(api,bridge,saved?.zones,(p,ignore)=>shelterClear(null,p,ignore),settle);return api;
}
root.IslandLife={create};
})(globalThis);
