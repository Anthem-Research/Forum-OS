/* Living island ecology. Populations and behaviour depend on the editable landscape. */
(function(root){"use strict";
const T=root.IslandTerrain,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),clamp=T.clamp,TAU=Math.PI*2;
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=19.4&&Math.abs(p.z)<=19.4;
const species={
 hare:{name:"Hare",land:true,speed:1.65,cap:5,note:"Hares browse grass and shelter near woodland edges. They retreat from larger animals."},
 deer:{name:"Deer",land:true,speed:1.10,cap:4,note:"Deer move between trees, grass and freshwater. A connected landscape lets them find all three."},
 butterfly:{name:"Butterfly",air:true,speed:1.4,cap:6,note:"Butterflies visit flowering plants. Sheltered, flowering areas support pollinators."},
 gull:{name:"Gull",air:true,speed:2.8,cap:5,note:"Gulls search coastal water for fish and rest on beaches. They change course with the wind."},
 fish:{name:"Fish shoal",sea:true,speed:1.7,cap:5,note:"Small fish school together and favour the shallow water around the island."},
 seal:{name:"Seal",amphibious:true,speed:1.35,cap:3,note:"Seals feed offshore and haul out on low, sandy shores."},
};
const ids=Object.keys(species);
function weather(clock){let t=((clock||0)%180+180)%180,light=.83+.17*Math.cos((t-28)/180*TAU),rain=t>=66&&t<92,wind=rain?.82:.28+.18*Math.sin(t*.06);return {name:rain?"Rain":t>143?"Evening":t<19?"Morning":"Clear",rain,wind,light:rain?light*.84:light,phase:t/180};}
function create(bridge,life,saved){
 let animals=[],serial=Number.isFinite(saved?.serial)?Math.max(0,Math.floor(saved.serial)):0,observed=Object.create(null),habitats={},capacities={},elapsed=0,settleTime=0,revision=-1,changed=true,notice="",timer=0,pet=null;
 let station=point(saved?.station)?{x:saved.station.x,z:saved.station.z}:null;let camp=point(saved?.camp)?{x:saved.camp.x,z:saved.camp.z}:null;
 // Preserve already constructed camps and befriended animals from the previous activity system, but retire the cargo treadmill.
 if(point(saved?.pet)&&saved.pet.tame)pet={x:saved.pet.x,z:saved.pet.z,heading:0,tame:true,moving:false};
 for(let k of ids)if(saved?.observed?.[k]===true)observed[k]=true;
 if(Array.isArray(saved?.animals))for(let a of saved.animals.slice(0,40)){if(!point(a)||!species[a.kind]||typeof a.id!=="string"||animals.some(b=>b.id===a.id))continue;animals.push({id:a.id,kind:a.kind,x:a.x,z:a.z,heading:Number.isFinite(a.heading)?a.heading:0,energy:clamp(Number.isFinite(a.energy)?a.energy:.85,0,1),thirst:clamp(Number.isFinite(a.thirst)?a.thirst:.2,0,1),mode:"Roaming",goal:null,think:0,moving:false});}
 const h=()=>bridge.heights(),p=()=>life.player,ground=q=>life.dry(q.x,q.z),say=t=>{notice=t;timer=4.2;changed=true;};
 const level=q=>T.sample(h(),q.x,q.z),wet=q=>point(q)&&level(q)<1;
 function shore(q){let v=level(q);if(v>=1&&v<2)return true;return v<1&&[[.85,0],[-.85,0],[0,.85],[0,-.85]].some(([x,z])=>T.sample(h(),q.x+x,q.z+z)>=1);}
 function allowed(a,q){if(!point(q))return false;let k=species[a.kind],v=level(q);if(k.sea)return v<1;if(k.amphibious)return v<1.95;if(a.kind==="gull")return true;if(a.kind==="butterfly")return v>=1;return v>=1&&Math.abs(Math.floor(level(a))-Math.floor(v))<=1;}
 function habitat(){
   let out=Object.fromEntries(ids.map(k=>[k,[]])),trees=bridge.trees().filter(t=>T.sample(h(),t[0],t[1])>=2),nodes=life.nodes.filter(n=>ground(n)),grid=1.5;
   for(let z=-18;z<=18;z+=grid)for(let x=-18;x<=18;x+=grid){let q={x,z},v=level(q),forest=0,flowers=0,water=0;
     if(v>=1){for(let t of trees){let d=(t[0]-x)**2+(t[1]-z)**2;if(d<9)forest++;}
      for(let n of nodes){let d=dist(n,q);if(n.kind==="berries"&&d<4)flowers=Math.max(flowers,(1-d/4)*Math.min(1,(n.stock??12)/5));if(n.kind==="spring"&&d<7)water=Math.max(water,1-d/7);}
     }
     const score=(kind,value)=>{if(value>0)out[kind].push({...q,score:value});};
     if(v>=2&&life.zones?.at(x,z)==="nature"){score("butterfly",6);score("hare",4);score("deer",3);}
     if(v>=2&&flowers>0){score("hare",flowers*2);score("deer",flowers*(forest?3:.5));}
     if(v>=2){score("hare",forest>=1&&forest<8?1.1+water:.27+flowers);score("deer",forest>=2?1+water*.9:water*.25);score("butterfly",flowers>.15?1.7+flowers:forest>=1?.27: .11);}
     if(v<1){score("fish",v>-.65?1.8:.33);score("gull",v>-.9?1.25:.32);score("seal",v>.05?1.2:.18);}
     else if(shore(q)){score("gull",1.6);score("seal",1.6);}
   }
   habitats=out;
   for(let k of ids){let list=out[k],weight=list.reduce((a,b)=>a+b.score,0),div={hare:22,deer:27,butterfly:17,gull:34,fish:37,seal:26}[k];capacities[k]=Math.min(species[k].cap+(k==="butterfly"&&life.zones?.cells.size&&list.some(q=>q.score>=6)?3:0),weight>1?Math.max(1,Math.round(weight/div)):0);}
   revision=life.revision;changed=true;
 }
 function choose(kind,origin=null,preferNear=false){
   let list=habitats[kind]||[];if(!list.length)return null;
   let best=null,bs=-Infinity;for(let i=0;i<Math.min(30,list.length);i++){let q=list[Math.floor(T.hash(serial+i*13,life.clock*.13+kind.length)*list.length)%list.length],d=origin?dist(origin,q):0;
     if(origin&&preferNear&&d>9)continue;let s=q.score+T.hash(i,serial)*.8-(preferNear?d*.065:0)-animals.filter(a=>a.kind===kind&&dist(a,q)<1.5).length*.8;if(s>bs){best=q;bs=s;}}
   if(!best&&origin){best=list.reduce((a,b)=>!a||dist(b,origin)<dist(a,origin)?b:a,null);}
   return best||list[0];
 }
 function spawn(kind){let q=choose(kind,p(),kind==="hare"||kind==="butterfly"||kind==="deer");if(!q)return;const a={id:kind+"-"+(++serial),kind,x:q.x,z:q.z,energy:.72+T.hash(serial,41)*.2,thirst:.1+T.hash(serial,71)*.3,heading:T.hash(serial,7)*TAU,mode:"Roaming",goal:null,think:T.hash(serial,10)*2,moving:false};animals.push(a);changed=true;}
 function balance(initial=false){for(let k of ids){let list=animals.filter(a=>a.kind===k),target=capacities[k]||0;if(list.length<target){let n=initial?target-list.length:1;for(let i=0;i<n;i++)spawn(k);}else if(list.length>target){let gone=list[list.length-1];animals=animals.filter(a=>a!==gone);changed=true;}}}
 habitat();balance(!Array.isArray(saved?.animals));
 if(!station&&!Array.isArray(saved?.animals)){let candidates=[];for(let z=-13;z<=13;z+=1)for(let x=-13;x<=13;x+=1){let q={x,z};if(!life.flat(x,z,.65)||life.houses.some(b=>dist(b,q)<1.9)||life.nodes.some(n=>dist(n,q)<1.6)||bridge.trees().some(t=>Math.hypot(t[0]-x,t[1]-z)<.85)||life.works?.blocked(x,z,.8))continue;let d=dist(q,p()),score=level(q)*.4+T.hash(x,z)*.22-Math.abs(d-5)*.17;candidates.push({...q,score});}
   candidates.sort((a,b)=>b.score-a.score);let q=candidates.slice(0,20).find(q=>!!life.search(p(),[q]));if(q)station={x:q.x,z:q.z};}

 function chooseGoal(a){
   let k=species[a.kind],q=null;
   if(k.land&&dist(a,p())<1.8){let dx=a.x-p().x,dz=a.z-p().z,d=Math.hypot(dx,dz)||1;q={x:a.x+dx/d*2.8,z:a.z+dz/d*2.8};if(allowed(a,q)){a.mode="Alert";return q;}}
   if(k.land&&a.thirst>.55){q=life.nodes.filter(n=>n.kind==="spring"&&ground(n)&&dist(a,n)<10).sort((a0,b)=>dist(a,a0)-dist(a,b))[0];if(q){a.mode="Seeking fresh water";return q;}}
   if(k.land&&a.energy<.70){q=life.nodes.filter(n=>n.kind==="berries"&&ground(n)&&n.stock>.5&&dist(a,n)<8).sort((a0,b)=>dist(a,a0)-dist(a,b))[0];if(q){a.mode="Foraging";return q;}}
   if(a.kind==="gull"){let fish=animals.filter(b=>b.kind==="fish").sort((b,c)=>dist(a,b)-dist(a,c))[0];if(fish&&dist(a,fish)<8&&T.hash(serial,life.clock*.2)>.35){a.mode="Watching fish";return {x:fish.x,z:fish.z};}a.mode="Circling the coast";}
   else if(a.kind==="fish")a.mode="Schooling in the shallows";
   else if(a.kind==="seal")a.mode=level(a)>=1?"Resting on the shore":"Swimming";
   else if(a.kind==="butterfly")a.mode="Visiting flowers";
   else a.mode=a.kind==="hare"?"Browsing":"Grazing";
   let near=(habitats[a.kind]||[]).filter(b=>dist(a,b)<5&&allowed(a,b));
   if(near.length){let index=Math.floor(T.hash(serial+Number(a.id.split("-").at(-1))||1,life.clock*.13)*near.length);q=near[index%near.length];}
   return q||choose(a.kind,a,true);
 }
 function tickAnimal(a,dt){
   let k=species[a.kind],v=level(a);a.think-=dt;
   // A sculpted coastline can displace an animal. Rehome only if its current terrain is actually invalid.
   if((k.sea&&v>=1)||(k.land&&v<1)||(a.kind==="butterfly"&&v<1)||(k.amphibious&&v>=2)){
     let q=choose(a.kind,a,true);if(q){a.x=q.x;a.z=q.z;a.goal=null;}a.moving=false;return;}
   if(k.land){a.energy=Math.max(0,a.energy-dt*.007);a.thirst=Math.min(1,a.thirst+dt*.010);}
   if(k.land&&dist(a,p())<1.45)a.think=Math.min(a.think,.15);
   if(a.think<=0||!a.goal){a.goal=chooseGoal(a);a.think=2.5+T.hash(a.x,a.z+life.clock)*3;}
   if(!a.goal){a.moving=false;return;}
   let d=dist(a,a.goal);
   if(d<.24){a.moving=false;
     if(k.land&&a.mode==="Seeking fresh water"){a.thirst=.05;a.mode="Drinking";}
     else if(k.land){if(a.goal.kind==="berries"){a.goal.stock=Math.max(0,a.goal.stock-.2);a.energy=Math.min(1,a.energy+.3);}else a.energy=Math.min(1,a.energy+.08);a.mode="Resting";}
     if(a.kind==="butterfly"){let n=life.nodes.find(n=>n.kind==="berries"&&dist(n,a)<1.5);if(n)n.stock=Math.min(12,n.stock+.035);}
     if(a.think<.3)a.goal=null;return;
   }
   let angle=Math.atan2(a.goal.x-a.x,a.goal.z-a.z),speed=k.speed*(a.mode==="Alert"?1.5:1),step=Math.min(d,dt*speed),move=null;
   for(let off of [0,.65,-.65,1.3,-1.3]){let t=angle+off,q={x:a.x+Math.sin(t)*step,z:a.z+Math.cos(t)*step};if(allowed(a,q)){move=q;a.heading=t;break;}}
   if(move){a.x=move.x;a.z=move.z;a.moving=true;}else{a.moving=false;a.goal=null;a.think=0;}
 }
 function tick(dt){timer=Math.max(0,timer-dt);elapsed+=dt;settleTime+=dt;
   if(revision!==life.revision||elapsed>=8){elapsed=0;habitat();}
   if(settleTime>=7){settleTime=0;const before=Object.fromEntries(ids.map(k=>[k,animals.filter(a=>a.kind===k).length]));balance();let k=ids.find(k=>before[k]!==animals.filter(a=>a.kind===k).length);if(k&&timer<=0)say(species[k].name+(animals.filter(a=>a.kind===k).length>before[k]?" population is growing.":" population is adapting to habitat change."));}
   for(let a of animals)tickAnimal(a,dt);
   if(pet&&ground(pet)){let d=dist(pet,p());if(d>1.6&&d<12&&!life.works?.aboard){let a=Math.atan2(p().x-pet.x,p().z-pet.z),q={x:pet.x+Math.sin(a)*dt*1.9,z:pet.z+Math.cos(a)*dt*1.9};if(ground(q)&&Math.abs(Math.floor(level(pet))-Math.floor(level(q)))<=1){Object.assign(pet,q,{heading:a,moving:true});}else pet.moving=false;}else pet.moving=false;}
 }
 function nearest(max=2.1){return animals.filter(a=>dist(a,p())<=max&&(species[a.kind].air||species[a.kind].sea||ground(a)||a.kind==="seal")).sort((a,b)=>dist(a,p())-dist(b,p()))[0];}
 function context(){let a=nearest();return a?{kind:"observe",label:"Observe",target:a}:station&&ground(station)&&dist(station,p())<1.65?{kind:"station",label:"Notebook",target:station}:camp&&dist(camp,p())<1.6?{kind:"camp",label:"Rest",target:camp}:null;}
 function record(a){if(!a||!species[a.kind]||dist(a,p())>2.65)return false;let was=observed[a.kind];observed[a.kind]=true;say(was?species[a.kind].name+" · "+a.mode:species[a.kind].name+" — "+species[a.kind].note);return true;}
 function action(){let c=context();if(!c)return false;if(c.kind==="observe")return record(c.target);say("Resting at camp.");return true;}
 function objective(){let land=animals.filter(a=>species[a.kind].land).length,birds=animals.filter(a=>a.kind==="gull").length,sea=animals.filter(a=>species[a.kind].sea||species[a.kind].amphibious).length;return {title:weather(life.clock).name,detail:land+" land animals · "+birds+" birds · "+sea+" marine groups",target:null};}
 function report(){return ids.map(k=>({kind:k,name:species[k].name,count:animals.filter(a=>a.kind===k).length,capacity:capacities[k]||0,observed:!!observed[k],note:species[k].note}));}
 return {tick,action,record,nearest,context,objective,report,refresh(){revision=-1;},get weather(){return weather(life.clock);},get message(){return timer>0?notice:"";},get animals(){return animals;},get pet(){return pet;},get camp(){return camp;},get station(){return station;},get objects(){return [];},takeChanged(){let c=changed;changed=false;return c;},serialize(){return {version:2,serial,station:station&&{...station},camp:camp&&{...camp},pet:pet&&{x:pet.x,z:pet.z,tame:true},observed:{...observed},animals:animals.map(a=>({id:a.id,kind:a.kind,x:a.x,z:a.z,heading:a.heading,energy:a.energy,thirst:a.thirst}))};}};
}
root.IslandAdventure={create,species,weather};
})(globalThis);
