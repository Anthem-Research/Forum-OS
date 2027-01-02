/* One-unit land parcels. Regions are derived from neighbours, never saved as parallel geometry. */
(function(root){
"use strict";
const T=root.IslandTerrain;
const types={
 housing:["Homes","#c86143","Families need level ground, 2 timber, 1 stone and 6 food."],
 farm:["Farms","#d89924","Paint near a spring for wheat. Dry fields support sheep."],
 forest:["Forest","#186857","Seedlings grow into timber. Keep trees away from low mills."],
 nature:["Nature","#84982d","Flowers attract butterflies and help fields within 4 steps."],
 craft:["Craft","#6763a0","Near grain, bake bread. Near woods, saw timber. Near flowers, keep bees."]
};
const key=(x,z)=>(Math.round(x)+20)+41*(Math.round(z)+20);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function create(life,bridge,saved,room,settle){
 const cells=new Map(),names=root.IslandWorks.kinds;
 let regions=[],plans=[],elapsed=0,version=0,turn=0,stamp=-1;
 const at=(x,z)=>cells.get(key(x,z))?.type;
 const live=p=>life.dry(p.x,p.z)&&T.sample(bridge.heights(),p.x,p.z)>=2;
 const inside=(r,p)=>r.ids.has(key(p.x,p.z));
 function regroup(){
  const seen=new Set();regions=[];
  for(const [id,p] of cells){
   if(seen.has(id))continue;
   const ids=new Set([id]),lots=[];
   for(const k of ids){
    seen.add(k);lots.push(cells.get(k));
    for(const n of [k-1,k+1,k-41,k+41])if(cells.get(n)?.type===p.type)ids.add(n);
   }
   const center={x:0,z:0};
   for(const q of lots){center.x+=q.x/lots.length;center.z+=q.z/lots.length;}
   lots.sort((a,b)=>dist(a,center)-dist(b,center));
   regions.push({type:p.type,ids,lots,center,note:"Surveying the land"});
  }
  plans=plans.filter(p=>live(p)&&at(p.x,p.z)===p.type);
  version++;life.mark();
 }
 for(const row of Array.isArray(saved?.cells)?saved.cells:[]){
  if(!Array.isArray(row))continue;
  const [x,z,type]=row;
  if(Number.isInteger(x)&&Number.isInteger(z)&&Math.max(Math.abs(x),Math.abs(z))<=19&&Object.hasOwn(types,type))cells.set(key(x,z),{x,z,type});
 }
 regroup();
 for(const p of Array.isArray(saved?.plans)?saved.plans.slice(0,8):[]){
  if(p&&at(p.x,p.z)===p.type&&Object.hasOwn(types,p.type)&&live(p)&&(p.kind==="home"||Object.hasOwn(names,p.kind)))plans.push({...p,done:Number.isInteger(p.done)?Math.max(0,Math.min(5,p.done)):0});
 }
 function paint(type,x,z,radius){
  if(type!=="clear"&&!Object.hasOwn(types,type))return false;
  let changed=false;
  for(let i=Math.max(-19,Math.ceil(x-radius));i<=Math.min(19,x+radius);i++)
   for(let j=Math.max(-19,Math.ceil(z-radius));j<=Math.min(19,z+radius);j++){
    if(Math.hypot(i-x,j-z)>radius)continue;
    const id=key(i,j),q={x:i,z:j,type};
    if(type==="clear"){if(cells.delete(id))changed=true;}
    else if(live(q)&&cells.get(id)?.type!==type){cells.set(id,q);changed=true;}
   }
  if(changed){regroup();life.adventure?.refresh();}
  return changed;
 }
 function near(type,p,r){
  if(!cells.size)return false;
  for(let x=Math.ceil(p.x-r);x<=p.x+r;x++)for(let z=Math.ceil(p.z-r);z<=p.z+r;z++){
   const c=cells.get(key(x,z));if(c?.type===type&&dist(c,p)<r&&live(c))return true;
  }
  return false;
 }
 function harvest(s,cut=false){
  const tree=bridge.trees().find(t=>t[2]>=.75&&at(t[0],t[1])==="forest"&&T.sample(bridge.heights(),t[0],t[1])>=2&&Math.hypot(t[0]-s.x,t[1]-s.z)<5);
  if(cut&&tree){tree[2]=.28;bridge.forestChanged?.();life.mark();}
  return !!tree;
 }
 function grow(r){
  const forest=bridge.trees();
  if(r.type==="nature"){r.note="Protected habitat · nearby crops grow 35% faster";return;}
  let growing=0;
  for(const t of forest)if(t[2]<.85&&inside(r,{x:t[0],z:t[1]})&&T.sample(bridge.heights(),t[0],t[1])>=2){
   const shade=forest.filter(u=>u!==t&&u[2]>.7&&Math.hypot(u[0]-t[0],u[1]-t[1])<1.75).length;
   const moisture=root.WorldDesign?.environment(T,bridge.heights(),t[0],t[1],life.nodes).moisture??.5;
   t[2]=Math.min(.85,t[2]+(life.adventure?.weather.rain?.16:.08)*(.7+.6*moisture)/(1+shade*.27));growing++;
  }
  if(growing)bridge.forestChanged?.();
  r.note=growing?growing+" saplings · rain doubles growth":"Mature woodland";
  if(forest.length>=800)return;
  for(const q of r.lots){
   const p={x:q.x+(T.hash(q.x,q.z)-.5)*.34,z:q.z+(T.hash(q.z+9,q.x)-.5)*.34};
   if(!live(p)||life.works.blocked(p.x,p.z,.36)||life.houses.some(b=>dist(b,p)<1.25)||life.nodes.some(n=>dist(n,p)<.85)||plans.some(n=>dist(n,p)<1.5)||forest.some(t=>Math.hypot(t[0]-p.x,t[1]-p.z)<.94)||life.adventure?.station&&dist(life.adventure.station,p)<1.5)continue;
   if(root.WorldDesign&&!root.WorldDesign.treeSite(T,bridge.heights(),p.x,p.z))continue;
   const tree=[p.x,p.z,.33+T.hash(p.x,27)*.18,T.hash(p.z,15)];
   const library=bridge.nursery?.()||[];
   if(library.length&&T.hash(p.x,p.z+44)<.52){
    const env=root.WorldDesign.environment(T,bridge.heights(),p.x,p.z,life.nodes);
    const form=root.WorldDesign.treeForm(env,tree[3]);
    const best=library.filter(q=>q.params.form===form),pool=best.length?best:library;
    tree.push(pool[Math.floor(T.hash(p.x+81,p.z)*pool.length)].id);
   }else{
    const parent=forest.find(t=>!t[4]&&t[2]>.75&&Math.hypot(t[0]-p.x,t[1]-p.z)<2.2);
    if(parent)tree[3]=parent[3]*.83+tree[3]*.17;
   }
   forest.push(tree);
   bridge.forestChanged?.();life.adventure?.refresh();life.mark();r.note="Growing woodland · "+forest.filter(t=>inside(r,{x:t[0],z:t[1]})).length+" trees";break;
  }
 }
 // Evaluate a fallback plot without disturbing the tree array. Move the minimum
 // number of trees only when all destinations have been found and a worker arrives.
 function conflicts(p,kind){
  const clearance=kind==="home"?.9:kind==="mill"?.9:1.15;
  return bridge.trees().filter(t=>Math.hypot(t[0]-p.x,t[1]-p.z)<clearance);
 }
 function transplant(p){
  const forest=bridge.trees(),moves=[];
  for(const t of conflicts(p,p.kind)){
   if(at(t[0],t[1])==="nature"||at(t[0],t[1])==="forest")return false;
   let next=null;
   for(let i=0;i<120&&!next;i++){
    const a=i*2.4,r=1.6+i*.055,q={x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r};
    const zone=at(q.x,q.z);
    if(zone&&zone!=="forest"&&zone!=="nature"||!life.flat(q.x,q.z,.34)||life.works.blocked(q.x,q.z,.4)||
     forest.some(u=>Math.hypot(u[0]-q.x,u[1]-q.z)<.9)||moves.some(m=>dist(m.q,q)<.9)||
     [...plans,...life.nodes,...life.houses,...(life.adventure?.station?[life.adventure.station]:[])].some(b=>dist(b,q)<1.4))continue;
    next=q;
   }
   if(!next)return false;
   moves.push({t,q:next});
  }
  for(const {t,q} of moves){t[0]=q.x;t[1]=q.z;}
  if(moves.length){bridge.forestChanged?.();life.adventure?.refresh();life.mark();}
  return true;
 }
 function choose(r){
  const lots=r.lots.filter(live),s=life.strategy,works=life.works;
  if(!lots.length){r.note="Raise land above the beach";return;}
  if(["forest","nature"].includes(r.type)){grow(r);return;}
  const pending=plans.find(p=>inside(r,p));
  if(pending&&life.agents.every(a=>s.job(a.id)!=="auto")){r.note="Set one villager to Auto to build";return;}
  if(pending){r.note=(pending.done?"Framing ":"Preparing ")+(names[pending.kind]||"a house");return;}
  const local=works.sites.filter(b=>inside(r,b)),homes=life.houses.filter(b=>inside(r,b));
  let limit=Math.max(1,Math.ceil(lots.length/12));
  if(local.length+homes.length>=limit){r.note="Developed · enlarge the zone for more plots";return;}
  if(plans.length>=8){r.note="Builders are busy";return;}
  let kind="home";
  if(r.type==="housing"){
   if(life.agents.length>=6){r.note="Six residents · improve their homes";return;}
   if(life.agents.some(a=>!a.home)){r.note="First families are building";return;}
   if(!s.canSettle()){r.note="Need 2 timber, 1 stone and food for a new family";return;}
  }
  if(r.type==="farm"){
   const water=life.nodes.filter(n=>n.kind==="spring"&&life.dry(n.x,n.z));
   lots.sort((a,b)=>Number(water.some(n=>dist(n,b)<6))-Number(water.some(n=>dist(n,a)<6)));
   const wheat=works.sites.filter(b=>b.kind==="farm"&&works.active(b)).length;
   const mills=works.sites.filter(b=>b.kind==="mill"&&works.active(b)).length;
   kind=wheat>mills*2?"mill":water.some(n=>dist(n,lots[0])<6)?"farm":"meadow";
  }
  if(r.type==="craft"){
   const options=[];
   if(lots.some(p=>near("nature",p,4)))options.push("apiary");
   if(lots.some(p=>near("forest",p,5)))options.push("sawmill");
   if(works.grain||works.sites.some(b=>b.kind==="farm"))options.push("bakery");
   if(!options.length){r.note="Add forest or nature beside this zone, or grow wheat";return;}
   kind=options.find(k=>!local.some(b=>b.kind===k))||options[0];
  }
  if(kind!=="home"&&!s.canBuild(kind)){const cost=s.costFor(kind);r.note=names[kind]+" needs "+cost[0]+" timber and "+cost[1]+" stone";return;}
  const viable=(p,ignore)=>!plans.some(q=>dist(p,q)<2.15)&&(kind==="home"?room(p,ignore):works.canSite(kind,p,ignore))&&
   (kind!=="mill"||works.windy(p))&&(kind!=="apiary"||near("nature",p,4))&&(kind!=="sawmill"||near("forest",p,5));
  let candidates=lots.filter(p=>viable(p,false));
  if(!candidates.length){
   const grid=lots.slice(0,100).flatMap(q=>[[0,0],[-.5,0],[0,-.5],[-.5,-.5]].map(([i,j])=>({x:q.x+i,z:q.z+j})));
   candidates=grid.filter(p=>viable(p,true)).map(p=>({...p,trees:conflicts(p,kind)}))
    .filter(p=>!p.trees.some(t=>["nature","forest"].includes(at(t[0],t[1]))));
   const min=Math.min(...candidates.map(p=>p.trees.length));
   candidates=candidates.filter(p=>p.trees.length===min).map(({x,z})=>({x,z}));
  }
  if(kind==="farm"){
   const wet=candidates.filter(p=>works.watered(p));
   if(wet.length)candidates=wet;else kind="meadow";
  }
  if(!candidates.length){r.note=kind==="mill"?"Leave open, windy ground for a mill":"Clear trees or flatten a wider patch";return;}
  if(kind==="home"){
   // Prefer paths to existing houses and water, with breathing room around each plot.
   const cost=p=>Math.min(10,...life.houses.map(h=>Math.abs(dist(h,p)-3)))+
     Math.min(8,...life.nodes.filter(n=>n.kind==="spring").map(n=>dist(n,p)))*.33+
     (near("craft",p,2)?2:0);
   candidates.sort((a,b)=>cost(a)-cost(b));
   const preferred=candidates.slice(0,Math.max(1,Math.ceil(candidates.length/3)));
   if(life.agents.some(a=>life.search(a,preferred)))candidates=preferred;
  }
  let site;
  for(const a of life.agents){site=life.search(a,candidates)?.target;if(site)break;}
  if(!site){r.note="Connect a path to the village";return;}
  plans.push({...site,kind,done:0});r.note="Surveyed · "+(names[kind]||"new cottage");life.mark();
 }
 function tick(dt){
  if(!cells.size)return;
  elapsed+=dt;
  if(elapsed<3)return;
  elapsed=0;
  if(stamp!==life.revision){stamp=life.revision;regroup();}
  for(let i=0;i<Math.min(6,regions.length);i++)choose(regions[turn++%regions.length]);
 }
 function job(a){
  if(!plans.length||life.strategy.job(a.id)!=="auto")return null;
  const available=plans.filter(p=>!(p.next>life.clock)&&!life.agents.some(b=>b.goal?.kind==="zone"&&dist(b.goal,p)<.2));
  return available.map(p=>({kind:"zone",x:p.x,z:p.z}));
 }
 function work(g){
  const b=plans.find(q=>dist(g,q)<.1);
  if(!b||b.next>life.clock)return;
  if(!b.done){if(!transplant(b)){plans=plans.filter(q=>q!==b);return;}b.done=1;b.next=life.clock+7;life.mark();return;}
  if(b.done<4){b.done++;b.next=life.clock+7;life.mark();return;}
  plans=plans.filter(q=>q!==b);
  if(at(b.x,b.z)!==b.type||!live(b))return;
  if(b.kind==="home"){if(room(b)&&life.strategy.canSettle()&&settle(b))life.strategy.paySettlement();}
  else if(life.strategy.canBuild(b.kind)&&!life.works.place(b.kind,b.x,b.z))life.strategy.purchase(b.kind);
  life.mark();
 }
 function report(type){
  const list=regions.filter(r=>r.type===type),n=list.reduce((a,r)=>a+r.lots.length,0);
  return n?list[list.length-1].note:types[type]?.[2]||"Brush away a zone. Finished buildings stay.";
 }
 return {at,paint,near,tick,job,work,report,harvest,get cells(){return cells},get plans(){return plans},get version(){return version},
  district:p=>regions.find(r=>inside(r,p)),serialize:()=>({cells:Array.from(cells.values(),p=>[p.x,p.z,p.type]),plans:plans.map(p=>({...p}))})};
}
root.IslandZones={types,create};
})(globalThis);
