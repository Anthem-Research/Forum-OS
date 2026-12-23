/* The chart is a content manifest. Keep IDs stable; set available:false to retire a destination.
   A retired island remains in the explorer's log and its saved world is not deleted. */
(function(root){"use strict";
const T=root.IslandTerrain;
const HOME="home";
const manifest=[
 {id:"windward",name:"Windward Isle",bearing:"North-east",range:3,chart:[.73,.22],seed:814,biome:"forest",available:true,reveal:0,description:"A forest on the edge of the ocean. Compare the trees on its exposed coast and sheltered slopes.",sites:[
 {id:"sheltered",name:"Sheltered grove",kind:"grove",x:-4,z:-3,note:"Trees in sheltered places can grow taller. Exposure to wind changes the conditions in which they develop."},
 {id:"windward",name:"Wind-shaped tree",kind:"tree",x:8,z:3,note:"Exposed trees often grow asymmetrically. A wind-shaped tree can be planted at home."}],reward:{name:"Windward cedar",leaf:"#526d52",bark:"#82694d",params:{form:"coastal",seed:814,points:240,wind:.22,shape:{width:1.26,base:.31,lean:.62,depth:.72,bands:[.16,.38,.68,1,.86,.52,.18]}}}},
 {id:"basalt",name:"Basalt Isle",bearing:"North-west",range:6,chart:[.23,.19],seed:207,biome:"basalt",available:true,reveal:1,description:"A volcanic ridge and a crater. Walk the slopes and examine how rock and elevation shape a landscape.",sites:[
 {id:"columns",name:"Basalt columns",kind:"basalt",x:-6,z:5,note:"Lava can contract as it cools, forming columns of basalt. The shape of the rock records how it formed."},
 {id:"crater",name:"Crater rim",kind:"crater",x:2,z:-6,note:"A crater can form around a volcanic vent. High ground may give a better view but is harder to reach."}]},
 {id:"tidewater",name:"Tidewater Cay",bearing:"South-east",range:9,chart:[.81,.78],seed:592,biome:"lagoon",available:true,reveal:2,description:"A shallow lagoon with a separate sandbar. Find a way to its far shore, then examine two coastal habitats.",sites:[
 {id:"pool",name:"Sheltered lagoon",kind:"pool",x:-4,z:4,note:"Shallow, sheltered water can provide a habitat different from the open sea."},
 {id:"sandbar",name:"Coastal grove",kind:"tree",x:9,z:-3,note:"Plants near the shore must tolerate exposure, sandy soil and salt spray. Coastal scrub is now available at home."}],reward:{name:"Tidewater scrub",leaf:"#83945e",bark:"#957f60",params:{form:"broadleaf",seed:592,points:220,shape:{width:1.6,base:.18,lean:.2,depth:.82,bands:[.30,.79,1,.82,.55,.25,.10]}}}}
];
const definitions=Object.fromEntries(manifest.map(d=>[d.id,d]));
const byId=id=>Object.hasOwn(definitions,id)?definitions[id]:null;
const validId=id=>typeof id==="string"&&/^[a-z0-9-]{1,48}$/.test(id);
const clamp=T.clamp,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function nearest(h,x,z,predicate){let best=null,d=Infinity;for(let j=1;j<T.N-1;j++)for(let i=1;i<T.N-1;i++){let p={x:i*T.STEP-20,z:j*T.STEP-20},v=h[j*T.N+i];if(!predicate(p,v))continue;let dd=(p.x-x)**2+(p.z-z)**2;if(dd<d){d=dd;best=p;}}return best;}
function generate(id){let d=byId(id);if(!d)throw Error("Unknown island");let h=new Float32Array(T.N*T.N);
 const gauss=(x,z,cx,cz,sx,sz)=>Math.exp(-((x-cx)**2/sx+(z-cz)**2/sz));
 for(let j=0;j<T.N;j++)for(let i=0;i<T.N;i++){let x=i*T.STEP-20,z=j*T.STEP-20,r=Math.hypot(x,z),a=Math.atan2(z,x),v=-3,noise=.095*Math.sin(x*.83+id.length)*Math.cos(z*.67+d.seed);
  if(d.biome==="forest"){let r=Math.hypot(x/1.09,z/.85);v=1.25+(12.4-r+.75*Math.sin(a*4+.3)+.5*Math.cos(a*7))* .32+2.0*gauss(x,z,-4,-3,44,35)+.8*gauss(x,z,5,1,32,24)+noise;}
  else if(d.biome==="basalt"){let r=Math.hypot(x/1.13,z/.93);v=1.18+(11.5-r+.85*Math.sin(a*5+.4))*.34+2.5*gauss(x,z,0,-3,38,36)-1.95*gauss(x,z,.2,-3,8,9)+.6*gauss(x,z,-6,5,11,11)+noise;}
  else if(d.biome==="lagoon"){let a=Math.hypot((x+5)/.91,(z-1)/1.12),b=Math.hypot((x-9)/.75,(z+2)/1.04);v=Math.max(1.22+(9.1-a)*.29,1.25+(5.7-b)*.33)+.45*gauss(x,z,-7,2,22,20)-1.75*gauss(x,z,-1,-1,12,22)+noise;}
  h[j*T.N+i]=clamp(v,-3,T.MAX);
 }
 let landing=nearest(h,-5,8,(p,v)=>v>=1.1&&v<=2.9)||nearest(h,0,0,(p,v)=>v>=1);
 const sites=d.sites.map(s=>({...s,...nearest(h,s.x,s.z,(p,v)=>v>=1.15&&(s.kind!=="tree"&&s.kind!=="grove"||v>=2.1))}));
 let trees=[],density=d.biome==="forest"?380:d.biome==="lagoon"?160:55,registry=[];
 let spec=d.reward&&root.SpeciesLibrary?root.SpeciesLibrary.make(d.reward):null;if(spec)registry.push(spec);
 for(let i=0;i<density;i++){let x=(T.hash(i,d.seed)*2-1)*16,z=(T.hash(i,d.seed+77)*2-1)*15,v=T.sample(h,x,z);if(v<2.05||v>6.65||trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<.84)||sites.some(s=>dist({x,z},s)<.9)||dist({x,z},landing)<.8)continue;if(d.biome==="forest"&&Math.sin(x*.45+z*.28)+Math.cos(z*.44)<-.55)continue;let t=[x,z,.52+T.hash(i,34)*.71,T.hash(i,45)];if(spec&&i%3===0)t.push(spec.id);trees.push(t);}
 // The field sites are fixed, so the same landmarks survive a saved terrain edit.
 return {h:Array.from(h),trees,species:registry,life:null,landing,sites};
}
function create(saved){
 const worlds=Object.create(null),history=Object.create(null),raw=saved&&typeof saved==="object"?saved:{};let active=HOME,pending=null;
 if(raw.history&&typeof raw.history==="object")for(let [id,v] of Object.entries(raw.history).slice(0,64)){if(!validId(id)||!v||typeof v!=="object")continue;let notes=Array.isArray(v.notes)?v.notes.filter(n=>n&&validId(n.id)&&typeof n.name==="string"&&typeof n.note==="string").slice(0,12).map(n=>({id:n.id,name:n.name.slice(0,90),note:n.note.slice(0,500)})):[];history[id]={name:typeof v.name==="string"?v.name.slice(0,80):id,visits:Math.min(999,Math.max(0,Math.floor(Number(v.visits)||0))),complete:v.complete===true,notes};}
 if(raw.worlds&&typeof raw.worlds==="object")for(let [id,w] of Object.entries(raw.worlds).slice(0,12)){if(!validId(id)||!w||!T.valid(w.h))continue;worlds[id]={h:Array.from(w.h),trees:Array.isArray(w.trees)?w.trees.slice(0,800).map(t=>root.SpeciesLibrary?.cleanTree(t)).filter(Boolean):[],species:Array.isArray(w.species)?w.species.slice(0,64).map(s=>root.SpeciesLibrary?.valid(s)).filter(Boolean):[],life:w.life||null};}
 if(typeof raw.active==="string"&&byId(raw.active)&&worlds[raw.active]&&history[raw.active])active=raw.active;
 function count(){return Object.values(history).filter(h=>h.complete).length;}
 function unlocked(d){return !!d&&d.available&&(d.reveal<=count()||!!history[d.id]);}
 function entry(id){return history[id]||null;}
 function info(id){let d=byId(id);if(!d)return null;let v=entry(id);return {...d,unlocked:unlocked(d),visited:!!v,complete:!!v?.complete,found:v?.notes.length||0};}
 function canDepart(id){return id!==active&&(id===HOME||unlocked(byId(id)));}
 function depart(id){if(!canDepart(id)||pending)return false;pending=id;return true;}
 function arrive(){if(!pending)return null;let id=pending;pending=null;active=id;if(id!==HOME){let d=byId(id);if(!history[id])history[id]={name:d.name,visits:0,complete:false,notes:[]};history[id].visits++;}return id;}
 function cancel(){pending=null;}
 function world(id){if(id===HOME)return null;let init=generate(id),w=worlds[id];return w?{...init,...w}:init;}
 function remember(id,w){if(id!==HOME&&byId(id)&&T.valid(w.h))worlds[id]={h:Array.from(w.h),trees:w.trees.map(t=>t.slice()),species:(w.species||[]).slice(),life:w.life};}
 function observe(id,site,player,h){if(id!==active||id===HOME||!finite(player)||!T.valid(h))return {error:"Visit the island first."};let d=byId(id),s=generate(id).sites.find(s=>s.id===site),record=history[id];if(!s||!record)return {error:"Unknown field site."};if(record.notes.some(n=>n.id===site))return {error:"Already recorded."};if(dist(s,player)>1.35||T.sample(h,s.x,s.z)<1||T.sample(h,player.x,player.z)<1)return {error:"Walk closer to the field site."};record.notes.push({id:s.id,name:s.name,note:s.note});let complete=record.notes.length>=d.sites.length;record.complete=complete;return {note:s.note,name:s.name,complete,reward:complete&&d.reward?d.reward.name:null};}
 function finite(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.z);}
 function rewards(){return manifest.filter(d=>history[d.id]?.complete&&d.reward).map(d=>root.SpeciesLibrary?.make(d.reward)).filter(Boolean);}
 function serialize(){return {schema:"parc.atlas@1",active,worlds,history};}
 return {get active(){return active},get pending(){return pending},get completeCount(){return count()},manifest:()=>manifest.map(d=>info(d.id)),entry,world,remember,depart,arrive,cancel,observe,rewards,canDepart,serialize};
}
root.IslandExpeditions={HOME,manifest,byId,generate,create};
})(globalThis);
