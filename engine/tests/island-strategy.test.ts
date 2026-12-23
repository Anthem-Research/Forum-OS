import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, it } from "vitest";
import assert from "node:assert/strict";

function make(saved?: {strategy?:{timber:number;stone:number}}) {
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
  assert.ok(s.addPost("windward","trade",false));assert.equal(s.addPost("windward","trade",true),null);assert.ok(s.addPost("windward","research",true));
  const before=s.status().timber;for(let i=0;i<15;i++)s.tick(1);assert.ok(s.status().timber>before);
  const reopened=c.IslandLife.create(bridge,life.serialize());assert.equal(reopened.strategy.status().posts.windward,"trade");
 });
 it("expedition worlds do not spend the home settlement's material stock",()=>{
  const {c,bridge}=make();const life=c.IslandLife.create(bridge,null,{expedition:true,landing:{x:0,z:0}});assert.equal(life.strategy,null);
 });
});
