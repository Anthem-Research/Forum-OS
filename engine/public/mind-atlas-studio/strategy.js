/* Settlement strategy. No experience points: labour, material stocks, infrastructure and surveyed territory. */
(function(root){"use strict";
const T=root.IslandTerrain, clamp=T.clamp;
const policies={
 balanced:{name:"Balanced",description:"2 food · 2 materials · 1 sea",roles:["food","material","food","material","sea"],food:1,sea:1},
 cultivate:{name:"Cultivate",description:"4 food · 1 materials · 0 sea",roles:["food","food","material","food","food"],food:1.55,sea:.65},
 construct:{name:"Construct",description:"1 food · 4 materials · 0 sea",roles:["material","material","food","material","material"],food:.78,sea:.65},
 maritime:{name:"Seafaring",description:"1 food · 1 materials · 3 sea",roles:["sea","material","sea","food","sea"],food:.83,sea:1.65}
};
const costs={farm:[3,1],mill:[3,2],meadow:[2,1],dock:[4,2]};
const projects={
 agriculture:{name:"Agriculture",cost:[3,2],duration:15,need:"A watered farm",effect:"Farms produce 50% more grain."},
 engineering:{name:"Engineering",cost:[4,3],duration:20,need:"Two homes and a working mill",effect:"Every new building costs 1 less timber and 1 less stone (minimum 1)."},
 navigation:{name:"Navigation",cost:[4,2],duration:17,need:"A working harbour",effect:"Faster boats, access to distant islands and overseas stations."}
};
const resourceByIsland={windward:"timber",basalt:"stone",tidewater:"timber"};
const postCost=[6,4],validNum=(v,defaultValue,max=100)=>Number.isFinite(v)?clamp(v,0,max):defaultValue;
function create(bridge,life,saved={}){
 saved=saved&&typeof saved==="object"?saved:{};
 let policy=Object.hasOwn(policies,saved.policy)?saved.policy:"balanced",timber=validNum(saved.timber,12),stone=validNum(saved.stone,7),completed=new Set((Array.isArray(saved.completed)?saved.completed:[]).filter(k=>Object.hasOwn(projects,k))),project=null,elapsed=0;
 if(saved.project&&Object.hasOwn(projects,saved.project.id)&&!completed.has(saved.project.id))project={id:saved.project.id,progress:validNum(saved.project.progress,0,projects[saved.project.id].duration)};
 const posts={};for(const [id,kind] of Object.entries(saved.posts||{}))if(Object.hasOwn(resourceByIsland,id)&&["trade","research"].includes(kind))posts[id]=kind;
 const active=kind=>!!life.works?.sites.some(s=>s.kind===kind&&life.works.active(s)),homes=()=>life.houses.filter(h=>life.flat(h.x,h.z,.65)).length;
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
 function role(a){let n=Math.max(0,(Number(a.id?.split("-")[1])||1)-1);return policies[policy].roles[n%5];}
 // Actual models and navigable terrain determine where material workers can go.
 // No materials are generated simply because time has passed.
 function materialTargets(a){let type=timber<=stone*1.45?"timber":"stone",h=bridge.heights();
  function targets(k){if(k==="timber")return bridge.trees().filter(t=>root.WorldDesign?root.WorldDesign.treeSite(T,h,t[0],t[1]):T.sample(h,t[0],t[1])>=2).map(t=>({x:t[0],z:t[1],kind:"stockpile",resource:k,id:"timber:"+t[0]+":"+t[1]}));
   let out=[];for(let z=-18;z<=18;z+=2)for(let x=-18;x<=18;x+=2)if(T.sample(h,x,z)>=3.45&&life.dry(x,z))out.push({x,z,kind:"stockpile",resource:k,id:"stone:"+x+":"+z});return out;}
  let out=targets(type);if(!out.length)out=targets(type==="stone"?"timber":"stone");return out.sort((p,q)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(q.x-a.x,q.z-a.z)).slice(0,16);
 }
 function deliver(g){const h=bridge.heights();if(g.resource==="timber"&&bridge.trees().some(t=>Math.hypot(t[0]-g.x,t[1]-g.z)<.1&&T.sample(h,t[0],t[1])>=2)){timber=Math.min(100,timber+1);return true;}if(g.resource==="stone"&&T.sample(h,g.x,g.z)>=3.45){stone=Math.min(100,stone+1);return true;}return false;}
 function start(id){let p=projects[id];if(!p||completed.has(id))return "Already developed.";if(project)return "Complete the current project first.";if(!requirement(id))return "Needs "+p.need.toLowerCase()+".";if(!spend(p.cost))return "Not enough materials.";project={id,progress:0};life.announce("Research started: "+p.name+".");return null;}
 function addPost(id,kind,surveyed){if(!Object.hasOwn(resourceByIsland,id)||!["trade","research"].includes(kind)||!surveyed)return "Survey this island first.";if(posts[id])return "A station already exists here.";if(!completed.has("navigation")||!active("dock"))return "Requires navigation and a working harbour.";if(!spend(postCost))return "Not enough materials.";posts[id]=kind;life.announce("Overseas "+kind+" station established.");return null;}
 function tick(dt){elapsed+=dt;if(elapsed<1)return;const t=elapsed;elapsed=0;let healthy=life.agents.filter(a=>a.food>=35&&a.water>=35).length;
  if(project&&requirement(project.id)&&healthy>0){let research=active("dock")?Object.values(posts).filter(k=>k==="research").length:0;project.progress+=t*(.65+.35*healthy/5)*(1+research*.5);if(project.progress>=projects[project.id].duration){completed.add(project.id);life.announce("Developed: "+projects[project.id].name+".");project=null;}}
  // Trade stations supply materials only if connected to a working harbour.
  if(active("dock"))for(const [id,kind] of Object.entries(posts))if(kind==="trade"){if(resourceByIsland[id]==="timber")timber=Math.min(100,timber+t*.14);else stone=Math.min(100,stone+t*.14);}
 }
 function multiplier(kind){let p=policies[policy];return (kind==="dock"?p.sea:p.food)*(kind==="farm"&&completed.has("agriculture")?1.5:kind==="dock"&&completed.has("navigation")?1.25:1);}
 function canExplore(id){return id==="windward"||id==="home"||completed.has("navigation");}
 function stage(){return Object.keys(posts).length?"Archipelago":completed.has("navigation")?"Maritime settlement":homes()>=2?"Village":"Camp";}
 function status(){return {policy,timber:Math.floor(timber),stone:Math.floor(stone),stage:stage(),homes:homes(),project:project?{...project}:null,completed:[...completed],posts:{...posts},ready:Object.fromEntries(Object.keys(projects).map(id=>[id,requirement(id)])),harbour:active("dock")};}
 function serialize(){return {version:1,policy,timber,stone,project:project?{...project}:null,completed:[...completed],posts:{...posts}};}
 return {costFor,canBuild,purchase,setPolicy,role,materialTargets,deliver,start,addPost,tick,multiplier,canExplore,status,serialize};
}
root.IslandStrategy={create,policies,projects,costs,postCost,resourceByIsland};
})(globalThis);
