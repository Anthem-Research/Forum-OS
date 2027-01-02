/* Settlement strategy. No experience points: labour, material stocks, infrastructure and surveyed territory. */
(function(root){"use strict";
const T=root.IslandTerrain, clamp=T.clamp;
const policies={
 balanced:{name:"Balanced",description:"2 food · 2 materials · 1 sea",roles:["food","material","food","material","sea"],food:1,sea:1},
 cultivate:{name:"Grow food",description:"4 food · 1 materials",roles:["food","food","material","food","food"],food:1.55,sea:.65},
 construct:{name:"Construct",description:"1 food · 4 materials",roles:["material","material","food","material","material"],food:.78,sea:.65},
 maritime:{name:"Fish & sail",description:"1 food · 1 materials · 3 sea",roles:["sea","material","sea","food","sea"],food:.83,sea:1.65}
};
const costs={bakery:[3,2],apiary:[2,1],sawmill:[4,2],farm:[3,1],mill:[3,2],meadow:[2,1],dock:[4,2]};
const projects={
 agriculture:{name:"Agriculture",cost:[3,2],duration:15,need:"A watered farm",effect:"Farms produce 50% more grain."},
 engineering:{name:"Engineering",cost:[4,3],duration:20,need:"Two homes and a working mill",effect:"Every new building costs 1 less timber and 1 less stone (minimum 1)."},
 navigation:{name:"Navigation",cost:[4,2],duration:17,need:"A working harbour",effect:"Faster boats, access to distant islands and overseas stations."}
};
const factions={
 windward:{name:"Alder",specialty:"timber",need:"stone",initial:[28,8],colour:"#48725b"},
 basalt:{name:"Slate",specialty:"stone",need:"timber",initial:[8,28],colour:"#738096"}
};
const trades={
 orchard:{name:"Orchard",master:"Market garden",effect:"faster food production",cost:[3,1]},
 forge:{name:"Smithy",master:"Tool workshop",effect:"more wood and stone per trip",cost:[2,3]},
 school:{name:"School",master:"Academy",effect:"faster research",cost:[4,2]}
};
const populationLimit=6;
const resourceByIsland={windward:"timber",basalt:"stone",tidewater:"timber"};
const postCost=[6,4],validNum=(v,defaultValue,max=100)=>Number.isFinite(v)?clamp(v,0,max):defaultValue;
function create(bridge,life,saved={}){
 saved=saved&&typeof saved==="object"?saved:{};
 let policy=Object.hasOwn(policies,saved.policy)?saved.policy:"balanced",timber=validNum(saved.timber,12),stone=validNum(saved.stone,7),completed=new Set((Array.isArray(saved.completed)?saved.completed:[]).filter(k=>Object.hasOwn(projects,k))),project=null,elapsed=0;
 if(saved.project&&Object.hasOwn(projects,saved.project.id)&&!completed.has(saved.project.id))project={id:saved.project.id,progress:validNum(saved.project.progress,0,projects[saved.project.id].duration)};
 const posts={};for(const [id,kind] of Object.entries(saved.posts||{}))if(Object.hasOwn(resourceByIsland,id)&&["trade","research"].includes(kind))posts[id]=kind;
 let welcome=saved.welcome===true,growth=validNum(saved.growth,0,45),era=validNum(saved.era,0,1e8);
 const neighbours={};let ownership=Object.hasOwn(factions,saved.ownership)?saved.ownership:null;
 for(const [id,d] of Object.entries(factions)){let r=saved.neighbours?.[id]||{};neighbours[id]={contact:r.contact===true,trust:validNum(r.trust,0,3),timber:validNum(r.timber,d.initial[0]),stone:validNum(r.stone,d.initial[1]),food:validNum(r.food,20),population:Math.floor(clamp(validNum(r.population,4,8),4,8)),growth:validNum(r.growth,0,65),cooldown:validNum(r.cooldown,0,20),treaty:r.treaty===true};}
 // Existing overseas station saves remain valid, with their original ownership.
 if(posts.tidewater)ownership=null;
 function owner(id){return Object.hasOwn(factions,id)?id:id==="tidewater"?ownership:null;}
 function contact(id){let who=owner(id);if(!who)return false;let r=neighbours[who];if(!r.contact){r.contact=true;life.announce("Met the people of "+factions[who].name+".");}return true;}
 function quote(id){let r=neighbours[id],d=factions[id];if(!r||!r.contact)return null;let give=3,get=r.treaty?5:4;return {give,get,pay:d.need,receive:d.specialty,available:r.cooldown<=0&&r[d.specialty]>=get&&stocks(d.need)>=give&&active("dock")};}
 function stocks(k){return k==="timber"?timber:stone;}
 function transfer(k,n){if(k==="timber")timber=clamp(timber+n,0,100);else stone=clamp(stone+n,0,100);}
 function trade(id){let q=quote(id),r=neighbours[id];if(!q)return "Visit this settlement first.";if(!q.available)return "Needs a harbour, available goods and a ready merchant.";if(stocks(q.receive)+q.get>100)return "Your store is full.";transfer(q.pay,-q.give);transfer(q.receive,q.get);r[q.pay]=Math.min(100,r[q.pay]+q.give);r[q.receive]-=q.get;r.cooldown=15;r.trust=Math.min(3,r.trust+1);life.announce("Trade with "+factions[id].name+": received "+q.get+" "+q.receive+".");return null;}
 function sign(id){let r=neighbours[id];if(!r?.contact||r.trust<2)return "Complete two trades to build trust.";if(!active("dock"))return "Needs a working harbour.";if(r.treaty)return "Already partners.";r.treaty=true;life.announce("A partnership with "+factions[id].name+" opens shared territory.");return null;}
 function setWelcome(value){welcome=!!value;if(!welcome)growth=0;return true;}
 function foodReserve(){return (life.works?.food||0)+life.nodes.reduce((n,v)=>n+(v.kind==="berries"&&life.dry(v.x,v.z)?v.stock:0),0);}
 function growthReady(){return life.agents.length<populationLimit&&homes()>=life.agents.length&&life.agents.every(a=>a.food>=55&&a.water>=55)&&foodReserve()>=life.agents.length*3+6&&timber>=2&&stone>=1;}
 const active=kind=>!!life.works?.sites.some(s=>s.kind===kind&&life.works.active(s)),homes=()=>life.houses.filter(h=>!h.frame&&life.flat(h.x,h.z,.65)).length;
 function requirement(id){if(id==="agriculture")return !!life.works?.sites.some(s=>s.kind==="farm"&&life.works.active(s)&&life.works.watered(s));if(id==="engineering")return homes()>=2&&active("mill");return id==="navigation"&&active("dock");}
 const costFor=kind=>costs[kind]?.map(n=>completed.has("engineering")?Math.max(1,n-1):n)||[0,0];
 const enough=c=>timber>=c[0]&&stone>=c[1];
 function spend(c){if(!enough(c))return false;timber-=c[0];stone-=c[1];return true;}
 function canBuild(kind){return enough(costFor(kind));}
 function purchase(kind){return spend(costFor(kind));}
 function setPolicy(id){if(!Object.hasOwn(policies,id))return false;if(policy===id)return true;policy=id;
  // Reconsider assignments now, but leave emergency food/water and shelter routes in place.
  for(const a of life.agents)if(["work","stockpile","tend","wander"].includes(a.goal?.kind)){a.goal=null;a.path=[];a.think=0;}
  life.announce("Council priority: "+policies[id].name+".");return true;
 }
 const jobs={};
 for(const [id,job] of Object.entries(saved.jobs||{}))if(life.agents.some(a=>a.id===id)&&["food","wood","stone","sea"].includes(job))jobs[id]=job;
 function assign(id,job){
  const a=life.agents.find(a=>a.id===id);
  if(!a||!["auto","food","wood","stone","sea"].includes(job))return false;
  if(job==="auto")delete jobs[id];else jobs[id]=job;
  if(!["spring","berries","supplies","build"].includes(a.goal?.kind)){a.path=[];a.goal=null;a.think=0;a.action="Changing work";}
  return true;
 }
 function role(a){if(jobs[a.id])return jobs[a.id];let n=Math.max(0,(Number(a.id?.split("-")[1])||1)-1);return policies[policy].roles[n%5];}
 // Actual models and navigable terrain determine where material workers can go.
 // No materials are generated simply because time has passed.
 function materialTargets(a){let type=jobs[a.id]==="wood"?"timber":jobs[a.id]==="stone"?"stone":timber<=stone*1.45?"timber":"stone",h=bridge.heights();
  function targets(k){if(k==="timber")return bridge.trees().filter(t=>root.WorldDesign?root.WorldDesign.treeSite(T,h,t[0],t[1]):T.sample(h,t[0],t[1])>=2).map(t=>({x:t[0],z:t[1],kind:"stockpile",resource:k,id:"timber:"+t[0]+":"+t[1]}));
   let out=[];for(let z=-18;z<=18;z+=2)for(let x=-18;x<=18;x+=2)if(T.sample(h,x,z)>=3.45&&life.dry(x,z))out.push({x,z,kind:"stockpile",resource:k,id:"stone:"+x+":"+z});return out;}
  let out=targets(type);if(!out.length&&!jobs[a.id])out=targets(type==="stone"?"timber":"stone");return out.sort((p,q)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(q.x-a.x,q.z-a.z)).slice(0,16);
 }
 function deliver(g){const h=bridge.heights();if(g.resource==="timber"&&bridge.trees().some(t=>Math.hypot(t[0]-g.x,t[1]-g.z)<.1&&T.sample(h,t[0],t[1])>=2)){timber=Math.min(100,timber+1+.25*bonus("forge"));return true;}if(g.resource==="stone"&&T.sample(h,g.x,g.z)>=3.45){stone=Math.min(100,stone+1+.25*bonus("forge"));return true;}return false;}
 function start(id){let p=projects[id];if(!p||completed.has(id))return "Already developed.";if(project)return "Complete the current project first.";if(!requirement(id))return "Needs "+p.need.toLowerCase()+".";if(!spend(p.cost))return "Not enough materials.";project={id,progress:0};life.announce("Research started: "+p.name+".");return null;}
 function addPost(id,kind,surveyed){if(!Object.hasOwn(resourceByIsland,id)||!["trade","research"].includes(kind)||!surveyed)return "Survey this island first.";if(posts[id])return "A station already exists here.";if(!completed.has("navigation")||!active("dock"))return "Requires navigation and a working harbour.";let who=owner(id);if(who&&!neighbours[who].treaty)return "Agree a partnership with "+factions[who].name+" first.";if(!spend(postCost))return "Not enough materials.";posts[id]=kind;life.announce("Overseas "+kind+" station established.");return null;}
 // House records travel with the terrain save. Each job belongs to one physical site.
 function occupied(b){return !b.frame&&life.agents.some(a=>a.home===b.id)&&life.flat(b.x,b.z,.65);}
 let round=Math.floor(validNum(saved.round,0,1e7)),marketAt=validNum(saved.marketAt,0,1e8);
 function market(){
  if(era<marketAt)return null;
  const sites=districts().filter(b=>b.trade);
  if(!sites.length)return null;
  const host=sites[round%sites.length],rate=host.loft?6:4;
  const offers=[
   {name:"Fruit merchant",pay:"food",price:8,items:["timber","stone"]},
   {name:"Shipwright",pay:"timber",price:3,items:["stone"]},
   {name:"Stone carver",pay:"stone",price:3,items:["timber"]}
  ][round%3];
  return {...offers,host:host.id,rate,round};
 }
 function deal(expected,item){
  const m=market();
  if(!m||expected!==round)return "The visitor has left.";
  if(item!=="pass"){
   if(!m.items.includes(item)||stocks(item)+m.rate>100)return "Make space in storage first.";
   if(m.pay==="food"){
    if(foodReserve()<m.price+life.agents.length*2)return "Keep two food per resident in reserve.";
    life.takeFood(m.price);
   }else{
    if(stocks(m.pay)<m.price)return "Gather more "+m.pay+".";
    transfer(m.pay,-m.price);
   }
   transfer(item,m.rate);
  }
  round++;marketAt=era+75;
  life.announce(item==="pass"?"The merchant moved on.":"Received "+m.rate+" "+item+".");return null;
 }
 function districts(){return life.houses.filter(occupied);}
 function bonus(trade){return districts().reduce((n,b)=>n+(b.trade===trade?(b.loft?2:1):0),0);}
 function develop(id,trade){
  let b=districts().find(x=>x.id===id);
  if(!b||b.building||!Object.hasOwn(trades,trade)||b.loft||b.trade&&b.trade!==trade)return "Choose an available home.";
  const tier=b.trade?2:1;
  if(tier===2&&districts().filter(x=>x.trade).length<2)return "Open two trades first.";
  const cost=tier===2?[6,4]:trades[trade].cost;
  if(!spend(cost))return "Gather more timber or stone.";
  b.building={trade,done:0,total:tier===2?9:6,cost:[...cost]};
  life.announce("Work started on the "+(tier===2?trades[trade].master:trades[trade].name)+".");
  return null;
 }
 function cancel(b){
  if(!life.houses.includes(b)||!b.building)return "Already finished.";
  const [wood,rock]=b.building.cost;
  transfer("timber",wood);transfer("stone",rock);delete b.building;
  life.announce("Work stopped. Spare materials returned to storage.");return null;
 }
 function build(b){
  if(!b?.building||!occupied(b))return false;
  const job=b.building;
  if(life.seasons&&job.next>life.clock)return false;
  if(life.seasons)job.next=life.clock+10;
  if(++job.done>=job.total){
   delete b.building;
   if(!job.trade){b.porch=true;life.announce("Porch finished. Choose a trade in Homes.");}
   else {
    b.porch=true;b.loft=!!b.trade;b.trade=job.trade;
    life.announce((b.loft?trades[b.trade].master:trades[b.trade].name)+" opened.");
   }
  }
  life.mark();return true;
 }
 function tick(dt){elapsed+=dt;if(elapsed<1)return;const t=elapsed;elapsed=0;let healthy=life.agents.filter(a=>a.food>=35&&a.water>=35).length;
  era+=t;
  for(const b of life.houses){
   if(!occupied(b)){if(b.building)cancel(b);continue;}
   if(!b.porch&&!b.building&&!b.trade&&(!b.moved||life.clock-b.moved>75)){b.building={trade:null,done:0,total:3,cost:[0,0]};life.mark();}
  }
  for(const [id,r] of Object.entries(neighbours)){let d=factions[id];r.cooldown=Math.max(0,r.cooldown-t);r[d.specialty]=Math.min(100,r[d.specialty]+t*.10);r[d.need]=Math.min(100,r[d.need]+t*.06);r.food=clamp(r.food+t*(.24-r.population*.025),0,100);
   if(r.population<8&&r.food>18&&r.timber>=6&&r.stone>=5){r.growth+=t;if(r.growth>=65){r.population++;r.timber-=4;r.stone-=3;r.food-=8;r.growth=0;}}}
  // Neutral territory can be settled by a neighbour if the player doesn't expand first.
  if(!ownership&&!posts.tidewater&&era>=200){const candidate=Object.entries(neighbours).filter(([,r])=>r.population>=5&&r.timber>=9&&r.stone>=9).sort((a,b)=>(b[1].timber+b[1].stone)-(a[1].timber+a[1].stone))[0];if(candidate){ownership=candidate[0];candidate[1].timber-=9;candidate[1].stone-=9;if(candidate[1].contact)life.announce(factions[ownership].name+" settled Tidewater Cay.");}}
  if(welcome&&growthReady()){growth=Math.min(45,growth+t);if(growth>=35&&life.admit?.()){spend([2,1]);life.takeFood?.(6);growth=0;life.announce("A new settler has arrived. Make room for a home.");}}else growth=Math.max(0,growth-t*.5);
  if(project&&requirement(project.id)&&healthy>0){let research=active("dock")?Object.values(posts).filter(k=>k==="research").length:0;project.progress+=t*(.65+.35*healthy/Math.max(1,life.agents.length))*(1+research*.5+bonus("school")*.35);if(project.progress>=projects[project.id].duration){completed.add(project.id);life.announce("Developed: "+projects[project.id].name+".");project=null;}}
  // Trade stations supply materials only if connected to a working harbour.
  if(active("dock"))for(const [id,kind] of Object.entries(posts))if(kind==="trade"){if(resourceByIsland[id]==="timber")timber=Math.min(100,timber+t*.14);else stone=Math.min(100,stone+t*.14);}
 }
 function multiplier(kind){let p=policies[policy];return (kind==="dock"?p.sea:p.food*(1+bonus("orchard")*.25))*(kind==="farm"&&completed.has("agriculture")?1.5:kind==="dock"&&completed.has("navigation")?1.25:1);}
 function canExplore(id){return id==="windward"||id==="home"||completed.has("navigation");}
 function stage(){return Object.keys(posts).length?"Archipelago":completed.has("navigation")?"Maritime settlement":homes()>=5?"Hamlet":homes()>=2?"Village":"Camp";}
 function status(){return {jobs:{...jobs},policy,timber:Math.floor(timber),stone:Math.floor(stone),stage:stage(),homes:homes(),project:project?{...project}:null,completed:[...completed],posts:{...posts},ready:Object.fromEntries(Object.keys(projects).map(id=>[id,requirement(id)])),harbour:active("dock"),population:life.agents.length,welcome,growth:Math.floor(growth),growthReady:growthReady(),ownership,neighbours:Object.fromEntries(Object.entries(neighbours).map(([id,r])=>[id,{...r,timber:Math.floor(r.timber),stone:Math.floor(r.stone),food:Math.floor(r.food),growth:Math.floor(r.growth),cooldown:Math.ceil(r.cooldown),quote:quote(id)}]))};}
 function serialize(){return {version:3,round,marketAt,jobs:{...jobs},policy,timber,stone,welcome,growth,era,ownership,neighbours:Object.fromEntries(Object.entries(neighbours).map(([id,r])=>[id,{...r}])),project:project?{...project}:null,completed:[...completed],posts:{...posts}};}
 function canSettle(){return life.agents.length<populationLimit&&foodReserve()>=life.agents.length*2+6&&enough([2,1]);}
 function paySettlement(){spend([2,1]);life.takeFood(6);}
 return {canSettle,paySettlement,cutTimber:()=>transfer("timber",2),market,deal,develop,build,cancel,districts,bonus,assign,job:id=>jobs[id]||"auto",contact,owner,quote,trade,sign,setWelcome,costFor,canBuild,purchase,setPolicy,role,materialTargets,deliver,start,addPost,tick,multiplier,canExplore,status,serialize};
}
root.IslandStrategy={create,trades,policies,projects,costs,postCost,resourceByIsland,factions,populationLimit};
})(globalThis);
