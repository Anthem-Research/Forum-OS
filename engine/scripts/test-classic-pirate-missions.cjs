const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=process.argv[3]||path.join(__dirname,'../public/home-world');
const targetIndex=Number(process.argv[2]||0);
assert([0,1,2].includes(targetIndex));
const noop=()=>{},canvas=new Proxy({measureText:t=>({width:String(t).length*6}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>k in t?t[k]:noop});
class El{constructor(){this.children=[];this.style={};this.classList={add:noop,remove:noop,toggle:noop};this.hidden=true;this.textContent='';this.handlers={};}getContext(){return canvas}getBoundingClientRect(){return {width:1200,height:800,left:0,top:0}}replaceChildren(...x){this.children=x}append(...x){this.children.push(...x)}appendChild(x){this.children.push(x)}setAttribute(){}addEventListener(e,f){this.handlers[e]=f}remove(){}querySelector(){return null}querySelectorAll(){return []}}
let els={},storage={},next;const document={getElementById:id=>els[id]??=new El(),createElement:()=>new El(),addEventListener:noop,documentElement:new El()};
let env={console,document,localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v},requestAnimationFrame:f=>next=f,Image:class{set src(s){this.width=256;this.height=256;queueMicrotask(()=>this.onload())}},addEventListener:noop,performance,Date,Math:Object.assign(Object.create(Math),{random:()=>(targetIndex+.1)/3}),window:null,globalThis:null};env.window=env;env.globalThis=env;vm.createContext(env);
for(let f of ['atlas-sim.js','kami-world-v8.js','family-world-v10.js','child-world-v9.js','expanded-classic-v10.js','pirate-cloud-quest.js','world-v10.js']){
 let source=fs.readFileSync(path.join(root,f),'utf8');if(f==='world-v10.js')source=source.replace('restore();initGame();','globalThis.testGame={get s(){return s},get family(){return family},get scene(){return scene},travel,update,render,hud,use,routeObject,routeTo,save,load,allowed,journal,close};restore();initGame();');
 vm.runInContext(source,env,{filename:f});
}
function button(label){let e=els.body.children.find(x=>x.textContent===label);assert(e,'missing button '+label+': '+els.body.children.map(x=>x.textContent).join('|'));e.onclick()}
(async()=>{
 await new Promise(r=>setImmediate(r));assert(next,"game failed to start");let clock=1000;
 const frame=(n=1)=>{for(let i=0;i<n;i++){clock+=100;next(clock)}};
 frame();let game=env.testGame, pirate=game.family.pirate, missions=pirate.missions;
 const obj=k=>game.scene.objects.find(o=>o.kind===k&&game.family.visible(o));
 const go=(o,predicate)=>{assert(o);game.routeObject(o);for(let i=0;i<600&&!predicate();i++)frame();assert(predicate(),"could not interact with "+o.name);};
 const walk=(x,y)=>{game.routeTo(x,y);for(let i=0;i<550&&Math.hypot(game.s.x-x,game.s.y-y)>8;i++)frame();assert(Math.hypot(game.s.x-x,game.s.y-y)<=8,"could not reach "+x+","+y+" from "+game.s.area+" "+game.s.x+","+game.s.y);};
 const openShip=()=>{game.use();assert.equal(els.title.textContent,"Pirate ship")};
 const captain=()=>{go(obj("kidPirateCaptain"),()=>!els.panel.hidden);assert.equal(els.title.textContent,"Captain")};
 const start=()=>{captain();button("New pirate mission");button("Start mission");assert(missions.active)};
 const board=()=>{go(obj("kidPirateShip"),()=>pirate.aboard());assert.equal(game.s.vehicles[game.s.vehicle].kind,"Pirate ship")};
 const complete=()=>{assert.equal(missions.active.got.length,3);let coins=game.s.coins,stars=game.s.stars;button("Claim reward");assert.equal(missions.active,null);assert.equal(game.s.coins,coins+15);assert.equal(game.s.stars,stars+1);};
 game.journal();button("Visit your lake house");frame(80);
 assert.equal(pirate.state.arrival,7);assert.equal(game.s.area,"pirate-lake");assert.equal(pirate.state.phase,"meet");
 // Repeatable tree mission: real routefinding and climbing, not simulated quest increments.
 start();assert.equal(missions.active.number,0);
 for(let i=0;i<3;i++){let item=obj("kidPirateMissionItem");go(item,()=>missions.active.got.length===i+1);assert.equal(game.family.visible(item),false)}
 captain();button("Current pirate mission");complete();assert.equal(missions.completed,1);
 // Board the ship directly at the jetty, retain progress when talking again.
 board();assert(!game.allowed(220,300));assert(game.allowed(685,340));assert(game.s.vehicle);
 openShip();button("Talk to the captain");button("Start mission");assert.equal(missions.active.number,1);
 for(let p of pirate.missionPoints()){assert(game.allowed(p.x,p.y));walk(p.x,p.y);frame(2)}
 assert.equal(missions.active.got.length,3);
 openShip();button("Talk to the captain");complete();assert.equal(missions.completed,2);
 // Open sea and reef. The same ship moves into the sea, dives, and is recovered on surfacing.
 openShip();button("Talk to the captain");button("Start mission");assert.equal(missions.active.number,2);
 openShip();button("Sail out to sea");assert.equal(game.s.area,"pirate-ocean");assert(pirate.aboard());
 walk(720,280);openShip();button("Dive to the reef");assert.equal(game.s.area,"pirate-reef");assert(!pirate.aboard());
 for(let i=0;i<3;i++)go(obj("kidPirateMissionItem"),()=>missions.active.got.length===i+1);
 go(obj("kidPirateSurface"),()=>game.s.area==="pirate-ocean");assert(pirate.aboard());assert(Math.hypot(game.s.x-720,game.s.y-280)<=8);
 openShip();button("Talk to the captain");complete();assert.equal(missions.completed,3);
 openShip();button("Sail back to the lake");assert.equal(game.s.area,"pirate-lake");
 openShip();button("Go ashore");assert(!pirate.aboard());assert(game.allowed(game.s.x,game.s.y));
 start();assert.equal(missions.active.number,3);assert.equal(missions.active.got.length,0);assert.equal(pirate.state.phase,"meet");
 let first=obj("kidPirateMissionItem");go(first,()=>missions.active.got.length===1);
 game.save();let restored=JSON.parse(storage["parc.homeworld.v1"]);let fresh=env.PirateCloudQuest.create({get:()=>restored},{});assert.equal(fresh.pirate.missions.completed,3);assert.equal(fresh.pirate.missions.active.number,3);assert.equal(fresh.pirate.missions.active.got.length,1);
 assert.equal(game.s.vehicle,null);console.log("PASS Pirate missions: boarding, ship navigation, 3 mission types, reef diving and surfacing, repeat missions, rewards, saved progress and original cloud quest preserved.");
})().catch(e=>{console.error(e);process.exitCode=1});
