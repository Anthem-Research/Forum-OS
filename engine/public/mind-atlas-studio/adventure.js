/* Physical expedition objects, camp construction, wildlife and recurring cargo runs. */
(function(root){"use strict";
const T=root.IslandTerrain,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),kinds={wood:"Wood",stone:"Stone",fruit:"Fruit",cargo:"Cargo"};
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=19.5&&Math.abs(p.z)<=19.5;
const num=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;
function create(bridge,life,saved){
 let stage=num(saved?.stage,3),cargo=num(saved?.cargo,3),delivered=num(saved?.delivered,9999),wood=num(saved?.wood,3),stone=num(saved?.stone,2),fruit=num(saved?.fruit,2);
 let objects=Array.isArray(saved?.objects)?saved.objects.filter(o=>point(o)&&Object.hasOwn(kinds,o.kind)&&typeof o.id==="string").slice(0,20).map(o=>({id:o.id,kind:o.kind,x:o.x,z:o.z})):[],serial=num(saved?.serial,1e8),camp=point(saved?.camp)?{x:saved.camp.x,z:saved.camp.z}:null,pet=point(saved?.pet)?{x:saved.pet.x,z:saved.pet.z,heading:0,tame:!!saved.pet.tame,moving:false}:null;
 let notice="",timer=0,elapsed=0,changed=true,needsSpawn=!saved||!Array.isArray(saved.objects);
 const h=()=>bridge.heights(),p=()=>life.player,ground=q=>life.dry(q.x,q.z),say=t=>{notice=t;timer=2.8;changed=true;};
 function free(q,r=.5){return ground(q)&&!life.houses.some(a=>dist(a,q)<r+.7)&&!life.nodes.some(a=>dist(a,q)<r+.35)&&!life.works?.blocked(q.x,q.z,r)&&!bridge.trees().some(t=>Math.hypot(t[0]-q.x,t[1]-q.z)<r+.25);}
 function reachable(q,origin){return dist(q,origin)<.25||!!life.search(origin,[q]);}
 function find(origin,prefer,spread=4,avoid=[]){
   let candidates=[];for(let i=0;i<120;i++){let a=i*2.3999632297+serial*.4,r=1.35+(i%15)*spread/12,q={x:Math.round((origin.x+Math.cos(a)*r)*2)/2,z:Math.round((origin.z+Math.sin(a)*r)*2)/2};
    if(!point(q)||!free(q,.18)||avoid.some(o=>dist(o,q)<1.3))continue;
    candidates.push({q,score:prefer(q)+T.hash(q.x+serial,q.z)*.45-Math.abs(r-spread*.65)*.06});}
   candidates.sort((a,b)=>b.score-a.score);
   for(let {q} of candidates.slice(0,24))if(reachable(q,origin))return q;
   // In a heavily sculpted landscape, continue offering resources on the remaining reachable ground.
   if(ground(origin)&&!avoid.some(o=>dist(o,origin)<.5))return {x:origin.x,z:origin.z};
   return null;
 }
 function add(kind,origin=p()){
   const prefer=q=>kind==="wood"?Math.min(1,Math.floor(T.sample(h(),q.x,q.z))/3):kind==="stone"?Math.min(1,T.sample(h(),q.x,q.z)/5):kind==="fruit"?T.sample(h(),q.x,q.z)>1.8?.6:0:Math.min(1,dist(q,origin)/7);
   let q=find(origin,prefer,kind==="cargo"?9:5,objects);if(!q)return false;
   objects.push({id:"find-"+(++serial),kind,...q});changed=true;return true;
 }
 function fill(){
   const counts={wood:stage===0?3-wood:0,stone:stage===0?2-stone:0,fruit:stage===2?2-fruit:0,cargo:stage===3?3-cargo:0};
   for(let k of Object.keys(counts))for(let i=objects.filter(o=>o.kind===k).length;i<counts[k];i++)if(!add(k))break;
   if(stage>=2&&!pet){let q=find(p(),()=>.5,4,objects);if(q)pet={...q,heading:0,moving:false,tame:stage===3};}
 }
 function repair(){
   // Never move a reachable item merely because the player walks away. Only replace items submerged by edits.
   let n=objects.length;objects=objects.filter(ground);if(n!==objects.length||needsSpawn){needsSpawn=false;fill();changed=true;}
   if(pet&&!ground(pet)) {let q=find(p(),()=>1,3,[]);if(q)Object.assign(pet,q);else pet=null;changed=true;}
 }
 function tick(dt){
   if(life.works?.aboard)return;timer=Math.max(0,timer-dt);elapsed+=dt;
   if(elapsed>.7||needsSpawn){elapsed=0;repair();if(stage>=2)restoreCamp();if((stage>=2&&!pet)||(objects.length===0&&((stage===0&&(wood<3||stone<2))||(stage===2&&fruit<2)||(stage===3&&cargo<3))))fill();}
   if(p().moving){let o=nearest();if(o&&dist(o,p())<.57)action();}
   if(pet&&ground(pet)){
     let d=dist(pet,p()),a=pet.heading,speed=pet.tame?2.7:.8;
     if(pet.tame&&d>1.45&&d<12)a=Math.atan2(p().x-pet.x,p().z-pet.z);
     else if(!pet.tame&&d<1.1)a=Math.atan2(pet.x-p().x,pet.z-p().z);
     else if(pet.tame){pet.moving=false;return;}
     else a+=Math.sin(life.clock*.6+serial)*dt*.75;
     const q={x:pet.x+Math.sin(a)*dt*speed,z:pet.z+Math.cos(a)*dt*speed};
     const v=Math.floor(T.sample(h(),pet.x,pet.z)),w=Math.floor(T.sample(h(),q.x,q.z));
     if(point(q)&&ground(q)&&Math.abs(v-w)<=1){Object.assign(pet,q,{heading:a,moving:true});}
     else {pet.heading+=dt*3;pet.moving=false;}
   }
 }
 const nearest=()=>objects.filter(ground).sort((a,b)=>dist(a,p())-dist(b,p()))[0];
 function campOK(){return life.flat(p().x,p().z,.72)&&free(p(),.70);}
 function context(){
   if(life.works?.aboard)return null;
   let o=nearest();if(o&&dist(o,p())<=1.30)return {kind:"pick",label:"Take "+kinds[o.kind].toLowerCase(),target:o};
   if(stage===1)return {kind:"camp",label:"Build camp",ready:campOK()};
   if(stage===2&&fruit>=2&&pet&&ground(pet)&&dist(pet,p())<=1.7)return {kind:"feed",label:"Feed hare"};
   if(stage===3&&cargo>=3&&camp&&ground(camp)&&dist(camp,p())<=1.8)return {kind:"deliver",label:"Unload cargo"};
   return null;
 }
 function action(){
   const c=context();if(!c)return false;
   if(c.kind==="pick"){let o=c.target;objects=objects.filter(x=>x!==o);if(o.kind==="wood")wood++;if(o.kind==="stone")stone++;if(o.kind==="fruit")fruit++;if(o.kind==="cargo")cargo++;say("+1 "+kinds[o.kind].toLowerCase());if(stage===0&&wood>=3&&stone>=2){stage=1;say("Camp supplies ready!");}}
   else if(c.kind==="camp"){if(!c.ready){say("Find a clear, flat terrace or sculpt one.");return false;}camp={x:p().x,z:p().z};stage=2;wood=stone=0;fill();say("Camp built. Find fruit for the wild hare.");}
   else if(c.kind==="feed"){fruit=0;pet.tame=true;stage=3;fill();say("The hare is your companion!");}
   else if(c.kind==="deliver"){cargo=0;delivered=Math.min(9999,delivered+3);fill();say("Cargo delivered. More crates have washed ashore.");}
   return true;
 }
 function objective(){
   if(stage===0)return {title:"Build a camp",detail:"Wood "+wood+"/3  ·  Stone "+stone+"/2",target:nearest()};
   if(stage===1)return {title:"Build a camp",detail:"Find a clear grassy terrace",target:null};
   if(stage===2)return {title:"Make a friend",detail:fruit<2?"Fruit "+fruit+"/2":"Find the hare and feed it",target:fruit<2?nearest():pet};
   if(cargo>=3){return {title:"Return to camp",detail:"Cargo ready to unload",target:camp};}
   return {title:"Find lost cargo",detail:"Cargo "+cargo+"/3  ·  Delivered "+delivered,target:nearest()};
 }
 // Rebuild a flooded camp on safe ground without losing the player's collected supplies.
 function restoreCamp(){if(stage>=2&&(!camp||!ground(camp))){let q=find(p(),q=>life.flat(q.x,q.z,.65)?2:0,3,objects);if(q)camp=q;}}
 if(stage>=2&&!camp){stage=1;wood=3;stone=2;objects=[];needsSpawn=false;}
 if(needsSpawn){needsSpawn=false;fill();}
 return {tick,action,context,objective,refresh(){needsSpawn=true;},get message(){return timer>0?notice:"";},get objects(){return objects;},get pet(){return pet;},get camp(){return camp;},get delivered(){return delivered;},get stage(){return stage;},takeChanged(){let c=changed;changed=false;return c;},serialize(){return {stage,cargo,delivered,wood,stone,fruit,serial,objects:objects.map(o=>({...o})),camp:camp&&{...camp},pet:pet&&{x:pet.x,z:pet.z,tame:pet.tame}};}};
}
root.IslandAdventure={create};
})(globalThis);
