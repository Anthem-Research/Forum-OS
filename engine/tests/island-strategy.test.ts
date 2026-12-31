import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, it } from "vitest";
import assert from "node:assert/strict";

function make(saved?: {strategy?: {timber:number;stone:number};houses?: {id:string;x:number;z:number;owner:string}[];nodes?: {id:string;kind:string;x:number;z:number;stock:number}[]}) {
 const c=createContext({});
 for(const n of ["terrain.js","works.js","strategy.js","life.js"])
  runInContext(readFileSync(new URL("../public/mind-atlas-studio/"+n,import.meta.url),"utf8"),c);
 const T=c.IslandTerrain;
 const h=new Float32Array(T.N*T.N).map((_,i)=>{const x=i%T.N*.5-20,z=Math.floor(i/T.N)*.5-20;return Math.hypot(x,z)<12?3.6:Math.hypot(x,z)<15?1.4:0});
 const trees=[[3,3,1,.1],[3,4,1,.2],[-3,3,1,.3]];
 const point=(x:number,z:number)=>({x,z,food:100,water:100,wood:0});
 const fixture={clock:0,serial:8,player:point(0,0),agents:[point(-6,-6),point(6,6),point(-6,6),point(6,-6),point(0,-6)],houses:[{id:"home-1",x:6,z:6,owner:"person-2"},{id:"home-2",x:-6,z:6,owner:"person-3"}],nodes:[{id:"spring-3",kind:"spring",x:0,z:0,stock:100}],events:[],...saved};
 const bridge={heights:()=>h,trees:()=>trees},life=c.IslandLife.create(bridge,fixture);
 return {c,T,h,trees,life,bridge,s:life.strategy};
}
describe("Island strategy",()=>{
 it("spends scarce materials only on successful construction and preserves them through reload",()=>{
  const {life,s,c,bridge}=make();
  const before=s.status();assert.equal(before.timber,12);assert.equal(before.stone,7);
  assert.ok(life.place("farm",0,0));assert.equal(s.status().timber,12);
  assert.equal(life.place("farm",3,-2),null);assert.equal(s.status().timber,9);assert.equal(s.status().stone,6);
  assert.equal(life.place("mill",-3,-2),null);assert.equal(s.status().timber,6);assert.equal(s.status().stone,4);
  const copy=c.IslandLife.create(bridge,life.serialize());assert.deepEqual(copy.strategy.status(),s.status());
 });
 it("makes different policies materially change output and worker assignments",()=>{
  const {life,s}=make();
  const baseline=s.multiplier("farm");assert.equal(s.setPolicy("cultivate"),true);assert.ok(s.multiplier("farm")>baseline);assert.equal(s.multiplier("dock"),.65);
  const roles=life.agents.map((a:{id:string})=>s.role(a));assert.equal(roles.filter((x:string)=>x==="food").length,4);
  s.setPolicy("maritime");assert.ok(s.multiplier("dock")>1);assert.ok(s.multiplier("farm")<1);
  assert.equal(life.agents.filter((a:{id:string})=>s.role(a)==="sea").length,3);
  const targets=s.materialTargets(life.agents[0]);assert.ok(targets.length>0);
  const timber=s.status().timber,stone=s.status().stone;assert.ok(s.deliver(targets[0]));assert.equal(s.status().timber+s.status().stone,timber+stone+1);
  assert.equal(s.deliver({x:19,z:19,resource:"stone"}),false);
 });
 it("research requires infrastructure, unlocks real capabilities, and creates one chosen overseas station",()=>{
  const {life,s,bridge,c}=make({strategy:{timber:40,stone:30}});
  assert.ok(s.start("navigation"));assert.equal(s.canExplore("basalt"),false);
  // Place a real functioning harbour on the generated beach.
  assert.equal(life.place("dock",0,13),null);
  assert.equal(s.start("navigation"),null);assert.ok(s.start("engineering"));assert.equal(s.canExplore("basalt"),false);
  for(let i=0;i<20;i++)s.tick(1);
  assert.equal(s.canExplore("basalt"),true);assert.ok(s.status().completed.includes("navigation"));
  assert.ok(s.addPost("windward","trade",false));assert.ok(s.addPost("windward","trade",true));
  assert.equal(s.contact("windward"),true);assert.equal(s.trade("windward"),null);
  assert.ok(s.trade("windward"));for(let i=0;i<15;i++)s.tick(1);
  assert.equal(s.trade("windward"),null);assert.equal(s.sign("windward"),null);
  assert.equal(s.addPost("windward","trade",true),null);assert.ok(s.addPost("windward","research",true));
  const before=s.status().timber;for(let i=0;i<15;i++)s.tick(1);assert.ok(s.status().timber>before);
  const reopened=c.IslandLife.create(bridge,life.serialize());assert.equal(reopened.strategy.status().posts.windward,"trade");
 });
 it("has independent rival growth, a race for territory, and preserves diplomacy",()=>{
  const {s,c,life,bridge}=make({strategy:{timber:40,stone:30}});
  assert.equal(s.status().neighbours.windward.population,4);
  assert.ok(s.trade("windward"));assert.equal(life.place("dock",0,13),null);
  for(let i=0;i<225;i++)s.tick(1);
  assert.ok(s.status().neighbours.windward.population>4);
  assert.ok(s.status().ownership);
  assert.equal(s.contact("windward"),true);
  const quote=s.quote("windward"),old=s.status();
  assert.equal(s.trade("windward"),null);
  const now=s.status();assert.equal(now.stone,old.stone-quote.give);assert.equal(now.timber,old.timber+quote.get);
  assert.equal(c.IslandLife.create(bridge,life.serialize()).strategy.status().neighbours.windward.trust,1);
 });
 it("welcomes real new settlers only after needs are secured and restores larger villages",()=>{
  const {life,s,c,bridge}=make({strategy:{timber:40,stone:30},houses:[[-6,-6],[6,6],[-6,6],[6,-6],[0,-6]].map(([x,z],i)=>({id:"home-"+i,x,z,owner:"person-"+(i+1)})),nodes:[{id:"spring-3",kind:"spring",x:0,z:0,stock:100},...[-4,4,0].map((x,i)=>({id:"berries-"+i,kind:"berries",x,z:2,stock:12}))]});
  for(let i=0;i<40;i++)s.tick(1);assert.equal(life.agents.length,5);
  s.setWelcome(true);for(let i=0;i<36;i++)s.tick(1);
  assert.equal(life.agents.length,6);assert.equal(s.status().timber,38);assert.equal(s.status().stone,29);
  assert.equal(c.IslandLife.create(bridge,life.serialize()).agents.length,6);
 });
 it("expedition worlds do not spend the home settlement's material stock",()=>{
  const {c,bridge}=make();const life=c.IslandLife.create(bridge,null,{expedition:true,landing:{x:0,z:0}});assert.equal(life.strategy,null);
 });
});
describe("Individual work",()=>{
 it("preserves a specific assignment across policy changes and reload",()=>{
  const {life,s,c,bridge}=make();
  const person=life.agents[0];
  assert.ok(s.assign(person.id,"stone"));s.setPolicy("cultivate");
  assert.equal(s.role(person),"stone");
  assert.equal(s.materialTargets(person)[0].resource,"stone");
  const restored=c.IslandLife.create(bridge,life.serialize());
  assert.equal(restored.strategy.job(person.id),"stone");
  assert.ok(restored.strategy.assign(person.id,"auto"));
  assert.equal(restored.strategy.role(person),"food");
 });

 it("builds occupied homes, restores an upper floor in progress and prevents duplicate market deals",()=>{
  const {life,s,c,bridge}=make({strategy:{timber:30,stone:20}});
  const [a,b]=life.houses;
  life.agents[1].home=a.id;
  life.agents[2].home=b.id;
  for(let i=0;i<120;i++)life.update(.1);
  assert.ok(a.porch&&b.porch);
  assert.equal(s.develop(a.id,"forge"),null);
  assert.ok(s.develop(a.id,"forge"));
  assert.equal(s.develop(b.id,"school"),null);
  for(let i=0;i<300;i++)life.update(.1);
  assert.equal(s.bonus("forge"),1);
  assert.equal(s.bonus("school"),1);
  assert.equal(s.develop(a.id,"forge"),null);
  s.build(a);
  const restored=c.IslandLife.create(bridge,life.serialize());
  assert.equal(restored.houses[0].building.done,1);
  for(let i=0;i<420;i++)restored.update(.1);
  const town=restored.strategy;
  assert.equal(town.bonus("forge"),2);
  const m=town.market();
  assert.equal(town.deal(m.round,"pass"),null);
  assert.ok(town.deal(m.round,"pass"));
  assert.equal(town.market(),null);
 });

 it("saves a household errand, requires a return trip and awards one addition",()=>{
  const {life,c,bridge}=make();
  const b=life.houses[0];life.agents[1].home=b.id;life.player.x=3;
  assert.ok(life.ask(b,"spring"));assert.equal(life.finishStep("pump"),false);
  assert.ok(life.walk(0,0));
  for(let i=0;i<35;i++)life.update(.1);
  assert.ok(life.finishStep());
  const r=c.IslandLife.create(bridge,life.serialize());
  assert.equal(r.errand().house.request.back,true);
  assert.equal(r.finishStep("pump"),false);
  assert.ok(r.walk(b.x,b.z));
  for(let i=0;i<35;i++)r.update(.1);
  assert.ok(r.finishStep("pump"));
  assert.equal(r.houses[0].extension,"pump");
  assert.equal(r.finishStep("pantry"),false);
  assert.equal(r.errand(),null);
 });
});
