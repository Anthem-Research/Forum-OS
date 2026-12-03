/* Mind Atlas studio: explore, assemble, design, test. Uses a versioned simulation contract. */
(function(root){
"use strict";
const M=root.MindAtlasSim;
const W=M.W,H=M.H,T=M.T;
const discoveries=[
 {body:"tern",area:"coast",x:380,y:420,hint:"Near the beach umbrellas"},
 {body:"mycel",area:"nature",x:720,y:340,hint:"Near the forest beehives"},
 {body:"ember",area:"islands",x:220,y:450,hint:"On the first volcanic island"}
];
const names=["Grass","Forest","Sand","Water","Rock","Lava","Crystal","Charge","Start","Station"];
const tools=[0,1,2,3,4,5,6,7,"start","base"];
const colors=["#9bbf79","#5e925e","#e7c990","#69b4cd","#8b9390","#db7350","#ba85d0","#e4c35f","#d5d6a3","#597f8a"];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function create(bridge){
 let state=bridge.get();const old=state.atlas||{};
 let ids=0;const uid=(prefix)=>prefix+"-"+Date.now().toString(36)+"-"+(++ids);
 let data=state.atlas={
  version:1,found:["lumen",...(Array.isArray(old.found)?old.found.filter(v=>M.BODIES[v]&&v!=="lumen"):[])],
  unlocked:["memory","sensor","battery",...(Array.isArray(old.unlocked)?old.unlocked.filter(v=>M.MODULES[v]&&!["memory","sensor","battery"].includes(v)):[])],
  completed:Array.isArray(old.completed)?old.completed.filter(v=>M.TRIALS.some(t=>t.id===v)):[],
  agents:Array.isArray(old.agents)?old.agents.slice(0,24).map(M.agent):[],
  worlds:Array.isArray(old.worlds)?old.worlds.slice(0,16).map(M.world):[],
  active:old.active,world:old.world,records:old.records&&typeof old.records==="object"?old.records:{}
 };
 if(!data.agents.length)data.agents.push(M.starter());
 if(!data.worlds.length)data.worlds.push(M.world({...M.makeTrial("meadow"),id:"world-1",name:"My first world"}));
 if(!data.agents.some(a=>a.id===data.active))data.active=data.agents[0].id;
 if(!data.worlds.some(w=>w.id===data.world))data.world=data.worlds[0].id;
 const sel=()=>data.agents.find(a=>a.id===data.active)||data.agents[0];
 const currentWorld=()=>data.worlds.find(w=>w.id===data.world)||data.worlds[0];
 const save=()=>bridge.save();
 const shell=document.getElementById("atlas-studio");
 let screen="agents",simulation=null,running=false,acc=0,speed=1,mode="solo",brush=0,undo=[],activeTrial=null,worldSnapshot=null,showVision=false,paintPointer=null,paintLast=-1,stageCanvas=null,statsNode=null,resultNode=null,runButton=null,companion=null;
 function button(label,action,cls=""){let n=el("button",cls,label);n.type="button";n.onclick=action;return n}
 function label(n,txt){n.append(el("span","ma-small",txt))}
 function row(n,cls="ma-row"){let r=el("div",cls);n.append(r);return r}
 function section(n,t){n.append(el("h3","",t))}
 function note(n,t){n.append(el("p","ma-note",t))}
 function input(n,title,val,change){let l=el("label","ma-field"),f=el("input");l.append(el("span","",title),f);f.value=val;f.maxLength=32;f.onchange=()=>change(f.value);n.append(l);return f}
 function select(n,title,options,value,change){let l=el("label","ma-field"),s=el("select");l.append(el("span","",title),s);for(const [v,t] of options){let o=el("option","",t);o.value=v;s.append(o)}s.value=value;s.onchange=()=>change(s.value);n.append(l);return s}
 function portrait(a,size=64){let c=el("canvas","ma-portrait");c.width=64;c.height=64;c.style.width=size+"px";c.style.height=size+"px";let q=c.getContext("2d");q.fillStyle="#dce6c4";q.fillRect(0,0,64,64);M.sprite(q,a.body,8,10,3,0);return c}
 function open(tab="agents"){bridge.pause();shell.hidden=false;screen=tab;running=false;render()}
 function close(){running=false;shell.hidden=true;bridge.resume();save()}
 function updateAgent(p){let a=sel(),v=M.agent({...a,...p});data.agents[data.agents.indexOf(a)]=v;save();render()}
 function newAgent(body){if(data.agents.length>=24)return bridge.notify("Your atlas is full.");let b=M.BODIES[body],a=M.agent({id:uid("agent"),body,name:b.name,modules:["memory","battery"]});data.agents.push(a);data.active=a.id;save();screen="agents";render()}
 function newWorld(template=null){if(data.worlds.length>=16)return bridge.notify("Your world library is full.");let w=M.world(template?{...template,id:uid("world"),name:template.name.replace(/^\d+ \/ /,"")+" copy"}:{id:uid("world"),name:"World "+(data.worlds.length+1)});if(!template){w.tiles[M.index(5,2)]=6;w.tiles[M.index(9,7)]=6;w.tiles[M.index(12,3)]=6}data.worlds.push(w);data.world=w.id;undo=[];save();screen="worlds";render()}
 function render(){
  if(shell.hidden)return;shell.replaceChildren();stageCanvas=statsNode=resultNode=runButton=null;
  let top=el("header","ma-top"),mark=el("div","ma-brand");mark.append(el("small","","PARC / MIND ATLAS"),el("strong","",screen==="agents"?"Agent workshop":screen==="worlds"?"World builder":screen==="trials"?"Expedition trials":screen==="test"?"Simulation":"Field atlas"));top.append(mark);
  let tabs=el("nav","ma-tabs");for(const [id,t] of [["atlas","Atlas"],["agents","Agents"],["worlds","Worlds"],["trials","Trials"]])tabs.append(button(t,()=>{screen=id;running=false;render()},screen===id?"ma-selected":""));tabs.append(button("↩ World",close,"ma-return"));top.append(tabs);shell.append(top);
  let main=el("div","ma-main");shell.append(main);
  if(screen==="agents")renderAgents(main);else if(screen==="worlds")renderWorlds(main);else if(screen==="trials")renderTrials(main);else if(screen==="test")renderTest(main);else renderAtlas(main)
 }
 function renderAtlas(main){
  main.classList.add("ma-scroll");let intro=el("div","ma-intro");intro.append(el("h2","","Build worlds. Develop agents."),el("p","","Explore the world to discover new agents. Assemble their capabilities, create environments and see how they behave. Win trials to unlock new tools."));main.append(intro);
  const g=el("div","ma-catalog");main.append(g);for(const [id,b] of Object.entries(M.BODIES)){let n=el("article","ma-card"),found=data.found.includes(id);n.append(portrait({body:id},72),el("h3","",found?b.name:"Undiscovered"),el("p","ma-note",found?b.description:discoveries.find(d=>d.body===id)?.hint||"Explore"));if(found)n.append(button("Build "+b.name,()=>newAgent(id)));g.append(n)}
  section(main,"Expedition record");note(main,data.completed.length+" / "+M.TRIALS.length+" trials completed · "+data.agents.length+" designs · "+data.worlds.length+" worlds");
  let actions=row(main);actions.append(button("Local adventure journal",()=>{close();bridge.journal()}),button("Exchange designs",exchange));
 }
 function renderAgents(main){
  let a=sel(),b=M.BODIES[a.body];main.classList.add("ma-split");let left=el("aside","ma-sidebar"),right=el("div","ma-content");main.append(left,right);section(left,"Your agents");
  for(const d of data.agents){let item=button("",()=>{data.active=d.id;save();render()}, "ma-agent-item "+(d.id===a.id?"ma-selected":""));item.append(portrait(d,42),el("span","",d.name));left.append(item)}
  section(left,"Discovered bodies");for(const id of data.found)left.append(button("+ "+M.BODIES[id].name,()=>newAgent(id),"ma-block"));
  let hero=row(right,"ma-agent-hero");hero.append(portrait(a,96));let meta=el("div");meta.append(el("h2","",b.name),el("p","ma-note",b.description),el("p","ma-note",(b.energy+(a.modules.includes("battery")?45:0))+" energy · sight "+(b.sight+(a.modules.includes("sensor")?2:0))+" tiles"));hero.append(meta);
  input(right,"Agent name",a.name,v=>updateAgent({name:v}));select(right,"Behaviour",[["gather","Gather crystals"],["scout","Explore first"]],a.policy,v=>updateAgent({policy:v}));
  let used=a.modules.reduce((n,m)=>n+M.MODULES[m].cost,0);section(right,"Modules  "+used+" / "+b.capacity);let cap=el("div","ma-cap");for(let i=0;i<b.capacity;i++)cap.append(el("i",i<used?"filled":""));right.append(cap);
  const g=el("div","ma-module-grid");right.append(g);for(const [id,m] of Object.entries(M.MODULES)){const on=a.modules.includes(id),locked=!data.unlocked.includes(id),full=!on&&used+m.cost>b.capacity;let n=button("",()=>{if(locked||full)return;updateAgent({modules:on?a.modules.filter(x=>x!==id):[...a.modules,id]})},"ma-module "+(on?"ma-selected":""));n.disabled=locked||full;n.append(el("strong","",(on?"✓ ":locked?"Locked · ":"")+m.name),el("span","",m.cost+" slot"+(m.cost===1?"":"s")+" · "+m.description));g.append(n)}
  let actions=row(right);actions.append(button("Test in my world",()=>startTest(currentWorld(),null),"ma-primary"),button("Find a trial",()=>{screen="trials";render()}));
  if(data.agents.length>1)actions.append(button("Delete design",()=>{data.agents=data.agents.filter(x=>x.id!==a.id);data.active=data.agents[0].id;save();render()}));
 }
 function renderWorlds(main){
  main.classList.add("ma-split");let left=el("aside","ma-sidebar"),right=el("div","ma-content ma-world-content");main.append(left,right);section(left,"Your worlds");for(const w of data.worlds)left.append(button(w.name,()=>{data.world=w.id;undo=[];save();render()}, "ma-block "+(w.id===data.world?"ma-selected":"")));left.append(button("+ New world",()=>newWorld(),"ma-block"));
  section(left,"Build tools");let palette=el("div","ma-palette");left.append(palette);for(let i=0;i<tools.length;i++){let b=button(names[i],()=>{brush=tools[i];for(const n of palette.children)n.classList.toggle("ma-selected",n===b)},"ma-brush "+(brush===tools[i]?"ma-selected":""));b.style.setProperty("--swatch",colors[i]);palette.append(b)}
  let w=currentWorld(),bar=row(right,"ma-world-toolbar");input(bar,"Name",w.name,v=>{w.name=v.trim().slice(0,32)||"My world";save();render()});select(bar,"Weather",[["clear","Clear"],["rain","Rain"],["night","Night"]],w.weather,v=>{w.weather=v;save();drawStage(w,null)});select(bar,"Crystal goal",Array.from({length:8},(_,i)=>[String(i+1),String(i+1)]),String(w.goal),v=>{w.goal=Number(v);save();drawStage(w,null)});
  stageCanvas=el("canvas","ma-stage");stageCanvas.width=W*16;stageCanvas.height=H*16;stageCanvas.setAttribute("aria-label","Paint a simulation world");right.append(stageCanvas);drawStage(w,null);
  const paintAt=e=>{let rect=stageCanvas.getBoundingClientRect(),x=Math.floor((e.clientX-rect.left)*W/rect.width),y=Math.floor((e.clientY-rect.top)*H/rect.height);if(x<0||x>=W||y<0||y>=H)return;let i=M.index(x,y);if(i===paintLast)return;paintLast=i;if(M.paint(w,i,brush)){drawStage(w,null);save()}};
  stageCanvas.onpointerdown=e=>{e.preventDefault();undo.push(M.world(w));if(undo.length>30)undo.shift();paintPointer=e.pointerId;paintLast=-1;stageCanvas.setPointerCapture?.(e.pointerId);paintAt(e)};
  stageCanvas.onpointermove=e=>{if(e.pointerId===paintPointer)paintAt(e)};stageCanvas.onpointerup=stageCanvas.onpointercancel=()=>{paintPointer=null;paintLast=-1;save()};
  let actions=row(right);actions.append(button("Run simulation",()=>startTest(w,null),"ma-primary"),button("Undo",()=>{if(!undo.length)return;let old=undo.pop();data.worlds[data.worlds.indexOf(w)]=old;save();render()}),button("Duplicate",()=>newWorld(w)));
  if(data.worlds.length>1)actions.append(button("Delete",()=>{data.worlds=data.worlds.filter(v=>v.id!==w.id);data.world=data.worlds[0].id;undo=[];save();render()}));
  note(right,"Paint tiles with your finger. Put crystals in different places, change the terrain, then test your agents. Rock blocks movement; water and lava need special bodies or modules.");
 }
 function renderTrials(main){main.classList.add("ma-scroll");let h=row(main,"ma-trial-header");h.append(portrait(sel(),54),el("div","","Testing with "+sel().name),button("Change agent",()=>{screen="agents";render()}));let g=el("div","ma-trial-grid");main.append(g);
 for(let i=0;i<M.TRIALS.length;i++){let t=M.TRIALS[i],w=M.makeTrial(t.id),available=i===0||data.completed.includes(M.TRIALS[i-1].id),done=data.completed.includes(t.id),n=el("article","ma-card"),c=el("canvas","ma-preview");c.width=W*8;c.height=H*8;drawMap(c,w,null,8);n.append(c,el("small","ma-small",done?"COMPLETED":available?"AVAILABLE":"LOCKED"),el("h3","",w.name),el("p","ma-note",t.description));let record=data.records[t.id];if(record)note(n,"Best: "+record.steps+" turns · "+record.delivered+" crystals");let run=button(done?"Replay trial":available?"Enter trial":"Complete previous trial",()=>startTest(w,t.id),"ma-primary");run.disabled=!available;n.append(run,button("Copy into builder",()=>newWorld(w)));g.append(n)}
 }
 function startTest(w,trial){worldSnapshot=M.world(w);activeTrial=trial;screen="test";running=false;simulation=null;render()}
 function getDesigns(){let a=sel();if(mode==="solo")return[a];let other=data.agents.find(d=>d.id!==a.id);return [a,other||M.agent({...a,id:"rival",name:mode==="race"?"Rival":"Partner"})]}
 function freshRun(){let designs=getDesigns();simulation=M.begin(worldSnapshot,designs,mode);running=false;acc=0;return simulation}
 function renderTest(main){
  main.classList.add("ma-split");let left=el("aside","ma-sidebar"),right=el("div","ma-content ma-world-content");main.append(left,right);section(left,worldSnapshot.name);note(left,"Deliver "+worldSnapshot.goal+" crystals to the station. Agents choose their own moves.");
  select(left,"Lead agent",data.agents.map(a=>[a.id,a.name]),data.active,v=>{data.active=v;save();simulation=null;render()});
  select(left,"Mode",[["solo","Solo"],["team","Team (2 agents)"],["race","Race (2 agents)"]],mode,v=>{mode=v;simulation=null;render()});
  select(left,"Speed",[["0.5","Slow"],["1","Normal"],["2","Fast"],["5","Very fast"]],String(speed),v=>{speed=Number(v)});
  statsNode=el("div","ma-stats");left.append(statsNode);resultNode=el("div","ma-result");left.append(resultNode);
  stageCanvas=el("canvas","ma-stage");stageCanvas.width=W*16;stageCanvas.height=H*16;stageCanvas.setAttribute("aria-label","Autonomous agent simulation");right.append(stageCanvas);
  if(!simulation)freshRun();drawStage(worldSnapshot,simulation);updateStats();
  let actions=row(right);runButton=button(running?"Pause":"Run",()=>{if(simulation.done)freshRun();running=!running;runButton.textContent=running?"Pause":"Run";updateStats()},"ma-primary");actions.append(runButton,button("Step",()=>{running=false;if(runButton)runButton.textContent="Run";step()}),button("Reset",()=>{freshRun();render()}),button("Agent view",()=>{showVision=!showVision;drawStage(worldSnapshot,simulation)}),button("Edit agent",()=>{running=false;screen="agents";render()}),button(activeTrial?"Copy world":"Edit world",()=>{running=false;if(activeTrial)newWorld(worldSnapshot);else{screen="worlds";render()}}));
  note(right,"Watch the agents find their own paths. Try another body, memory, sight or battery. Change the environment and repeat the same experiment.")
 }
 function updateStats(){if(!simulation||!statsNode)return;statsNode.replaceChildren();let s=simulation;statsNode.append(el("strong","","Crystals "+s.delivered+" / "+s.world.goal),el("span","ma-small","Turn "+s.step+" / "+M.MAX_STEPS));for(const a of s.agents){let n=el("div","ma-agent-stat");n.append(el("strong","",a.design.name+" · "+a.delivered),el("span","ma-small",a.status+(a.carrying?" · Carrying crystal":"")));let bar=el("div","ma-energy"),fill=el("i");fill.style.width=Math.round(a.energy/a.max*100)+"%";bar.append(fill);n.append(bar,el("span","ma-small",a.energy+" / "+a.max+" energy"));statsNode.append(n)}if(resultNode){resultNode.textContent=s.done?(s.mode==="race"?"Race results: "+s.agents.map(a=>a.design.name+" "+a.delivered).join(" / "):s.result):""}}
 function step(){if(!simulation||simulation.done)return;M.tick(simulation);if(simulation.done){running=false;if(runButton)runButton.textContent="Run again";if(activeTrial&&simulation.result==="Success"&&mode!=="race"){const t=M.TRIALS.find(t=>t.id===activeTrial),first=!data.completed.includes(t.id);if(first){data.completed.push(t.id);if(M.MODULES[t.reward]&&!data.unlocked.includes(t.reward))data.unlocked.push(t.reward)}let prev=data.records[t.id];if(!prev||simulation.step<prev.steps)data.records[t.id]={steps:simulation.step,delivered:simulation.delivered};save();if(first&&resultNode)resultNode.textContent="Trial completed!"}}
 drawStage(worldSnapshot,simulation);updateStats();if(simulation.done&&activeTrial&&simulation.result==="Success"&&mode!=="race"&&resultNode){let reward=M.TRIALS.find(t=>t.id===activeTrial).reward;resultNode.textContent="Trial complete! "+(M.MODULES[reward]?M.MODULES[reward].name+" unlocked.":"All expeditions complete.")}}
 function tick(dt){if(shell.hidden||!running||screen!=="test")return;acc+=dt*speed;while(acc>=.20&&running){acc-=.20;step()}}
 function drawStage(w,s){if(stageCanvas)drawMap(stageCanvas,w,s,16,showVision&&screen==="test")}
 function drawMap(canvas,w,s,sz,vision=false){
 let q=canvas.getContext("2d");q.imageSmoothingEnabled=false;let k=sz/16;
 const rect=(x,y,a,b,c)=>{q.fillStyle=c;q.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(a)),Math.max(1,Math.round(b)))};
 for(let i=0;i<W*H;i++){let x=i%W*sz,y=Math.floor(i/W)*sz,t=w.tiles[i];rect(x,y,sz,sz,colors[t===6?0:t===7?2:t]);
  if(t===0||t===6){if(!bridge.tile(q,0,12,x,y,sz))rect(x+2*k,y+8*k,3*k,k,"#70965b")}
  if(t===1){rect(x+2*k,y+12*k,12*k,2*k,"#3d7054");rect(x+7*k,y+8*k,2*k,6*k,"#846d4d");rect(x+3*k,y+3*k,10*k,8*k,"#3d7652");rect(x+5*k,y+1*k,6*k,9*k,"#6a9f5f");rect(x+6*k,y+3*k,3*k,3*k,"#9cc57b")}
  if(t===2)rect(x+3*k,y+9*k,4*k,k,"#c1a577");
  if(t===3){rect(x+2*k,y+4*k,8*k,k,"#b4e0df");rect(x+6*k,y+11*k,7*k,k,"#458fab")}
  if(t===4){rect(x+2*k,y+4*k,12*k,10*k,"#65746e");rect(x+4*k,y+2*k,8*k,8*k,"#b0b6a3");rect(x+9*k,y+7*k,4*k,6*k,"#7d8b82")}
  if(t===5){rect(x+1*k,y+5*k,9*k,2*k,"#a54d49");rect(x+6*k,y+10*k,8*k,2*k,"#f4bf67");rect(x+11*k,y+1*k,3*k,2*k,"#f4bf67")}
  if(t===6&&(!s||s.resources[i])){rect(x+6*k,y+2*k,4*k,2*k,"#f5e0ff");rect(x+4*k,y+4*k,8*k,8*k,"#765a9d");rect(x+5*k,y+4*k,6*k,5*k,"#cba7eb");rect(x+7*k,y+12*k,2*k,2*k,"#765a9d")}
  if(t===7){rect(x+2*k,y+4*k,12*k,9*k,"#735f45");rect(x+3*k,y+5*k,10*k,7*k,"#edcc64");rect(x+7*k,y+5*k,2*k,7*k,"#fff0a2")}
  if(i===w.start){rect(x+2*k,y+2*k,12*k,12*k,"#e9dfae");rect(x+4*k,y+4*k,8*k,8*k,"#71965d");rect(x+7*k,y+5*k,2*k,6*k,"#f9edca")}
  if(i===w.base){rect(x+1*k,y+4*k,14*k,10*k,"#476a71");rect(x+2*k,y+2*k,12*k,6*k,"#93c8cc");rect(x+6*k,y+9*k,4*k,5*k,"#fff2c7")}
  if(!s){rect(x,y,sz,Math.max(.5,k),"#304b4420");rect(x,y,Math.max(.5,k),sz,"#304b4420")}
  if(vision&&s.agents[0].known[i]<0)rect(x,y,sz,sz,"#263b3bdb")
 }
 if(s){s.agents.forEach((a,j)=>{for(let i=0;i<a.trail.length;i++){let p=a.trail[i];rect(p%W*sz+7*k,Math.floor(p/W)*sz+7*k,2*k,2*k,j?"#e9f3de80":"#fff1b980")}let x=a.pos%W*sz,y=Math.floor(a.pos/W)*sz;M.sprite(q,a.design.body,x+j*3*k,y+2*k,k,s.step);if(a.carrying)rect(x+10*k,y+1*k,4*k,4*k,"#d7b9ed");if(a.energy<=0)rect(x+3*k,y+13*k,10*k,2*k,"#b55748")})}
 if(w.weather==="night"){rect(0,0,canvas.width,canvas.height,"#26364a35")}else if(w.weather==="rain"){for(let i=0;i<45;i++){let x=(i*37+(s?.step||0)*5)%canvas.width,y=(i*19+(s?.step||0)*7)%canvas.height;rect(x,y,k,3*k,"#e7f3ef78")}}
 }
 function exchange(){running=false;shell.replaceChildren();let h=el("header","ma-top");h.append(el("strong","","Mind Atlas / Exchange"),button("Back",()=>{screen="atlas";render()}));shell.append(h);let n=el("div","ma-main ma-scroll");shell.append(n);note(n,"Share portable designs as JSON. Copy the text to another player; paste a compatible packet to import. Imported agents require discovered bodies and unlocked modules.");let area=el("textarea","ma-exchange");area.value=JSON.stringify(M.packet(data.agents,data.worlds));area.setAttribute("aria-label","Mind Atlas exchange packet");n.append(area);let actions=row(n);actions.append(button("Select all",()=>{area.focus();area.select()}),button("Import",()=>{try{let p=M.decode(area.value);let count=0;for(let a of p.agents){if(data.agents.length>=24||!data.found.includes(a.body))continue;data.agents.push(M.agent({...a,id:uid("agent"),modules:a.modules.filter(m=>data.unlocked.includes(m))}));count++}for(let w of p.worlds){if(data.worlds.length>=16)break;data.worlds.push(M.world({...w,id:uid("world")}));count++}save();status.textContent=count+" designs imported."}catch(e){status.textContent="Invalid or unsupported packet."}},"ma-primary"));let status=el("p","ma-note","");n.append(status)}
 function wild(area){return discoveries.filter(d=>d.area===area&&!data.found.includes(d.body)).map(d=>({name:"Wild "+M.BODIES[d.body].name,x:d.x,y:d.y,kind:"atlasAgent",body:d.body}))}
 function discover(body){if(!M.BODIES[body]||data.found.includes(body))return;data.found.push(body);let b=M.BODIES[body];if(data.agents.length<24){let a=M.agent({id:uid("agent"),body,name:b.name,modules:["memory","battery"]});data.agents.push(a);data.active=a.id}save();bridge.notify(b.name+" discovered! Open Agents to develop it.")}
 function drawWorld(q,area,px,py,dt,now,mounted,canWalk){for(let d of wild(area)){M.sprite(q,d.body,d.x-8,d.y-12,1,Math.floor(now/300));q.fillStyle="#fff3b1";q.fillRect(d.x-1,d.y-17,3,3)}if(mounted){companion=null;return}if(!companion||companion.area!==area||Math.hypot(companion.x-px,companion.y-py)>100)companion={area,x:px-18,y:py+8};let dx=px-companion.x,dy=py-companion.y,dist=Math.hypot(dx,dy);if(dist>22){let move=Math.min(dist-22,80*dt),nx=companion.x+dx/dist*move,ny=companion.y+dy/dist*move;if(canWalk(nx,ny)){companion.x=nx;companion.y=ny}else if(dist>60){companion.x=px-15;companion.y=py+6}}M.sprite(q,sel().body,companion.x-8,companion.y-12,1,dist>25?Math.floor(now/180):0)}
 return {open,close,tick,wild,discover,drawWorld,isOpen:()=>!shell.hidden,data,selected:sel};
}
root.MindAtlasStudio={create};
})(globalThis);
