/* Kami: persistent, local utility agents. */
(function(root){"use strict";
const TYPES={lumen:{name:"Lumen",color:"#edc975",home:{x:6.5,z:5.1},traits:{explore:1.2,grow:.75,water:.65}},mycel:{name:"Mycel",color:"#91bc80",home:{x:-3.1,z:7.9},traits:{explore:.75,grow:1.4,water:.65}},tern:{name:"Tern",color:"#72b7c5",home:{x:11.5,z:7.2},traits:{explore:.8,grow:.65,water:1.4}}};
const SKILLS=["explore","grow","water"],MODES=["follow","explore","help","rest","habitat","expedition","settle"],FORMS={explore:"Scout",grow:"Gardener",water:"Navigator"},clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),safe=(n,f)=>Number.isFinite(n)?n:f;
const PLOTS=Array.from({length:6},(_,i)=>({id:"plot-"+i,x:.5+(i%3)*1.6,z:7+Math.floor(i/3)*1.7}));
const MATERIALS={meadow:{label:"Meadow",skill:"explore",color:"#b6c98c"},forest:{label:"Forest",skill:"grow",color:"#7da77c"},pond:{label:"Pond",skill:"water",color:"#76b6c5"},orchard:{label:"Orchard",skill:"grow",color:"#b2bb79"},shelter:{label:"Shelter",skill:null,color:"#d5bc91"}};
const EXPEDITIONS=[{id:"coast",name:"Coastal survey",sites:[{id:"dune",x:10.6,z:8.9,skill:"explore",label:"Map the dunes"},{id:"salt",x:12.4,z:-1.7,skill:"water",label:"Study the tidal pools"},{id:"grass",x:9.4,z:6.9,skill:"grow",label:"Identify coastal plants"}]},{id:"forest",name:"Forest survey",sites:[{id:"trail",x:-10.9,z:-8.7,skill:"explore",label:"Map a forest path"},{id:"spring",x:-5.1,z:-7.6,skill:"water",label:"Find the spring"},{id:"grove",x:-11.2,z:7.7,skill:"grow",label:"Study the grove"}]}];
const POINTS=[{id:"shell",x:12.1,z:5.7,skill:"water",label:"Beach shell"},{id:"stone",x:7.7,z:7.7,skill:"explore",label:"Smooth stone"},{id:"seed",x:-5.6,z:8.1,skill:"grow",label:"Wild seed"},{id:"flower",x:-11.4,z:1.9,skill:"grow",label:"Coastal flower"},{id:"feather",x:1.1,z:4.6,skill:"explore",label:"Little feather"},{id:"ring",x:3.8,z:-3.25,skill:"water",label:"Pool ring"},{id:"crystal",x:9.8,z:-1,skill:"explore",label:"Sea glass"},{id:"tide",x:12,z:-4.5,skill:"water",label:"Tide pool"}];
function create(s){let old=s.kamiAgents||{},agents={};for(let [id,type] of Object.entries(TYPES)){let v=old.agents?.[id]||{},skills={};for(let k of SKILLS)skills[k]=clamp(safe(v.skills?.[k],0),0,100);agents[id]={id,joined:!!v.joined||(id==="lumen"&&!!s.kami),energy:clamp(safe(v.energy,100),0,100),bond:clamp(safe(v.bond,0),0,100),skills,mode:MODES.includes(v.mode)?v.mode:"follow",memory:Array.isArray(v.memory)?[...new Set(v.memory.filter(x=>typeof x==="string"))].slice(0,64):[],form:Object.values(FORMS).includes(v.form)?v.form:"Seed",learning:Object.fromEntries(SKILLS.map(k=>[k,clamp(safe(v.learning?.[k],0),0,12)])),location:v.location&&["town","home","forest","lagoon","witch","creation"].includes(v.location.area)&&Number.isFinite(v.location.x)&&Number.isFinite(v.location.z)?{area:v.location.area,x:v.location.x,z:v.location.z}:null}}return s.kamiAgents={version:2,agents,selected:agents[old.selected]?.joined?old.selected:Object.keys(agents).find(id=>agents[id].joined)||null,found:Array.isArray(old.found)?[...new Set(old.found.filter(id=>POINTS.some(p=>p.id===id)))]:[]}}
function active(d){return d.agents[d.selected]||null}
function join(d,id){let a=d.agents[id];if(!a)return false;if(!a.joined){a.joined=true;a.bond=Math.max(a.bond,10);a.mode=d.selected?"explore":"follow"}d.selected=id;return true}
function train(a,k,n,key){if(!SKILLS.includes(k)||a.memory.includes(key))return false;a.memory.push(key);a.skills[k]=clamp(a.skills[k]+n,0,100);a.learning[k]=clamp(a.learning[k]+1,0,12);a.bond=clamp(a.bond+3,0,100);return true}
function eligible(a){return SKILLS.filter(k=>a.skills[k]>=12&&FORMS[k]!==a.form)}
function evolve(a,k){if(!eligible(a).includes(k))return false;a.form=FORMS[k];return true}
function feed(a){a.energy=Math.min(100,a.energy+35);a.bond=Math.min(100,a.bond+2)}
function habitat(s){let old=s.kamiHabitat||{},e=old.expedition,def=EXPEDITIONS.find(d=>d.id===e?.id);return s.kamiHabitat={plots:PLOTS.map((p,i)=>{let v=old.plots?.[i]||{};return {...p,type:MATERIALS[v.type]?v.type:["meadow","forest","pond","meadow","orchard","shelter"][i],growth:clamp(safe(v.growth,0),0,1),visits:Math.max(0,Math.floor(safe(v.visits,0)))}}),weather:old.weather==="rain"?"rain":"clear",weatherTime:clamp(safe(old.weatherTime,0),0,90),expedition:def?{id:def.id,done:[...new Set((Array.isArray(e.done)?e.done:[]).filter(id=>def.sites.some(p=>p.id===id)))],team:Array.isArray(e.team)?[...new Set(e.team.filter(id=>TYPES[id]))]:[],credited:!!e.credited}:null,completed:Array.isArray(old.completed)?[...new Set(old.completed.filter(id=>EXPEDITIONS.some(e=>e.id===id)))]:[],cycles:Math.max(0,Math.floor(safe(old.cycles,0)))}}
function build(h,id,type){let p=h.plots.find(p=>p.id===id);if(!p||!MATERIALS[type]||p.type===type)return false;p.type=type;p.growth=0;return true}
function startExpedition(h,id,team){if(h.expedition||h.completed.includes(id)||!EXPEDITIONS.some(e=>e.id===id)||!team.length)return false;h.expedition={id,done:[],team:[...new Set(team)],credited:false};return true}
function expeditionSites(h){let e=h.expedition,def=EXPEDITIONS.find(d=>d.id===e?.id);return def?def.sites.filter(p=>!e.done.includes(p.id)):[]}
function tickHabitat(h,dt){let changed=false;h.weatherTime+=dt;let duration=h.weather==="rain"?18:75;if(h.weatherTime>=duration){h.weatherTime=0;h.weather=h.weather==="rain"?"clear":"rain";if(h.weather==="clear")h.cycles++;changed=true}for(let p of h.plots){if(p.type==="orchard"||p.type==="forest")p.growth=clamp(p.growth+dt*(h.weather==="rain"?.03:.005),0,1)}return changed}
function choose(a,w){
 const near=w.position,home=w.area===w.player.area?w.player:{x:.5,z:7};
 if(a.mode==="rest"||a.energy<18)return {kind:"rest",x:near.x,z:near.z};
 if(a.mode==="follow"||w.area!=="town")return {kind:"follow",x:home.x+.75,z:home.z+.7};
 const tasks=[],free=id=>!w.reserved?.has(id),add=(t,base)=>{if(!free(t.id))return;let skill=t.skill||"grow",pref=TYPES[a.id].traits[skill],bonus=a.form===FORMS[skill]?1.3:1;tasks.push({...t,score:(base*pref+a.skills[skill]*.06+a.learning[skill]*.7)*bonus-dist(near,t)*.65})};
 if(a.mode==="expedition"&&w.habitat?.expedition?.team.includes(a.id)){for(let p of expeditionSites(w.habitat))add({...p,id:"survey:"+p.id,site:p.id,kind:"survey"},44)}
 if(a.mode==="help"&&w.garden===1)add({kind:"garden",id:"garden",x:-4.7,z:6.8,skill:"grow"},36);
 if(a.mode==="explore"||a.mode==="help"||a.mode==="expedition")for(let p of POINTS)if(!w.found.includes(p.id))add({...p,kind:"discover"},18);
 if(a.mode==="help")for(let p of w.apples||[])if(!w.harvested.includes(p.id))add({...p,kind:"apple",skill:"grow"},20);
 if(a.mode==="habitat"||a.mode==="help"||a.mode==="expedition")for(let p of w.habitat?.plots||[]){let m=MATERIALS[p.type],key="habitat:"+p.type;if(m.skill&&!a.memory.includes(key))add({...p,id:p.id,kind:"practice",skill:m.skill,key},a.mode==="habitat"?35:12);else if(p.type==="orchard"&&p.growth>=1)add({...p,kind:"orchard",skill:"grow"},30)}
 tasks.sort((x,y)=>y.score-x.score||String(x.id).localeCompare(String(y.id)));
 return tasks[0]||{kind:"idle",x:a.mode==="habitat"?2.1:near.x,z:a.mode==="habitat"?8.7:near.z};
}
function finish(a,t,w){
 if(t.kind==="discover"){if(w.found.includes(t.id))return false;w.found.push(t.id);train(a,t.skill,12,"discover:"+t.id);a.energy=Math.max(0,a.energy-7);return true}
 if(t.kind==="garden"){if(w.garden!==1)return false;train(a,"grow",12,"garden:first");a.energy=Math.max(0,a.energy-5);return true}
 if(t.kind==="apple"){if(w.harvested.includes(t.id))return false;train(a,"grow",6,"apple:"+t.id);a.energy=Math.max(0,a.energy-4);return true}
 if(t.kind==="practice"){let p=w.habitat?.plots.find(p=>p.id===t.id);if(!p||"habitat:"+p.type!==t.key||!train(a,t.skill,8,t.key))return false;p.visits++;a.energy=Math.max(0,a.energy-4);return true}
 if(t.kind==="orchard"){let p=w.habitat?.plots.find(p=>p.id===t.id);if(!p||p.type!=="orchard"||p.growth<1)return false;p.growth=0;p.visits++;a.energy=Math.max(0,a.energy-3);return true}
 if(t.kind==="survey"){let e=w.habitat?.expedition;if(!e||!e.team.includes(a.id)||!expeditionSites(w.habitat).some(p=>p.id===t.site))return false;e.done.push(t.site);train(a,t.skill,15,"survey:"+e.id+":"+t.site);a.energy=Math.max(0,a.energy-8);return true}
 return false
}
function completeExpedition(h){let e=h.expedition,def=EXPEDITIONS.find(d=>d.id===e?.id);if(!def||e.done.length!==def.sites.length)return null;h.completed.push(e.id);h.expedition=null;return {id:def.id,name:def.name,team:e.team}}
root.KamiAgents={TYPES,POINTS,SKILLS,MODES,FORMS,create,active,join,train,eligible,evolve,feed,choose,finish,PLOTS,MATERIALS,EXPEDITIONS,habitat,build,startExpedition,expeditionSites,tickHabitat,completeExpedition};
})(globalThis);