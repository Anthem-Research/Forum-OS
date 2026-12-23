import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, it } from "vitest";
import assert from "node:assert/strict";

type Point={x:number;z:number};
type Site=Point&{id:string;name:string;note:string};
type World={h:number[];trees:number[][];sites:Site[];landing:Point;life:unknown;species:unknown[]};
type Definition={id:string;available:boolean};
function env(){
 const c=createContext({console});
 for(const p of ["design-engine/botany.js","design-engine/species.js","design-engine/world-design.js","mind-atlas-studio/terrain.js","mind-atlas-studio/expeditions.js","mind-atlas-studio/works.js","mind-atlas-studio/life.js","mind-atlas-studio/life-art.js"]){
   runInContext(readFileSync(new URL("../public/"+p,import.meta.url),"utf8"),c);
 }
 return c;
}
describe("Expedition world library",()=>{
 it("generates distinctive, finite, deterministic terrain and real landmarks",()=>{
  const c=env(),E=c.IslandExpeditions,T=c.IslandTerrain;
  const worlds:World[]=E.manifest.map((d:Definition)=>E.generate(d.id));
  assert.equal(worlds.length,3);
  for(const [i,w] of worlds.entries()){
    assert.ok(T.valid(w.h));assert.ok(w.trees.length>0);assert.ok(T.sample(w.h,w.landing.x,w.landing.z)>=1);
    assert.deepEqual(w,E.generate(E.manifest[i].id));
    assert.ok(w.sites.every(s=>T.sample(w.h,s.x,s.z)>=1));
    const m:{p:Float32Array;n:Float32Array;c:Float32Array}=c.IslandArt.fieldSites(w.sites,w.h);
    assert.ok(m.p.length>100);assert.equal(m.p.length,m.n.length);assert.equal(m.p.length,m.c.length);assert.ok(m.p.every(Number.isFinite));
  }
  assert.notDeepEqual(worlds[0].h,worlds[1].h);assert.notDeepEqual(worlds[1].h,worlds[2].h);
 });
 it("unlocks routes from actual observations, retains discoveries, and transfers tree designs",()=>{
  const c=env(),E=c.IslandExpeditions,atlas=E.create();
  assert.equal(atlas.active,"home");assert.equal(atlas.canDepart("basalt"),false);assert.equal(atlas.canDepart("windward"),true);
  assert.equal(atlas.depart("windward"),true);assert.equal(atlas.active,"home");assert.equal(atlas.depart("basalt"),false);assert.equal(atlas.arrive(),"windward");
  const w:World=atlas.world("windward");
  assert.ok(atlas.observe("windward",w.sites[0].id,{x:19,z:19},w.h).error);
  for(const s of w.sites){const r=atlas.observe("windward",s.id,s,w.h);assert.ok(r.note);assert.ok(atlas.observe("windward",s.id,s,w.h).error);}
  assert.equal(atlas.completeCount,1);assert.equal(atlas.canDepart("basalt"),true);assert.equal(atlas.rewards().length,1);assert.equal(c.SpeciesLibrary.valid(atlas.rewards()[0]).name,"Windward cedar");
  w.h[100]=.234;atlas.remember("windward",w);
  const saved=JSON.parse(JSON.stringify(atlas.serialize())),reopened=E.create(saved);
  assert.equal(reopened.active,"windward");assert.equal(reopened.world("windward").h[100],.234);assert.equal(reopened.entry("windward").notes.length,2);
  assert.deepEqual(reopened.rewards(),atlas.rewards());
  assert.equal(reopened.depart("home"),true);assert.equal(reopened.arrive(),"home");assert.equal(reopened.canDepart("windward"),true);
  E.manifest[0].available=false;assert.equal(reopened.canDepart("windward"),false);assert.equal(reopened.entry("windward").complete,true);assert.equal(reopened.rewards().length,1);
 });
 it("makes woodland and basalt sites walkable, while the lagoon requires a terrain connection",()=>{
  const c=env(),E=c.IslandExpeditions,T=c.IslandTerrain;
  for(const id of ["windward","basalt","tidewater"]){
    const w:World=E.generate(id),h=new Float32Array(w.h),life=c.IslandLife.create({heights:()=>h,trees:()=>w.trees},null,{expedition:true,landing:w.landing});
    assert.equal(life.agents.length,0);assert.ok(life.search(life.player,[w.sites[0]]));
    assert.equal(!!life.search(life.player,[w.sites[1]]),id!=="tidewater");
    if(id==="tidewater"){
      // Create a continuous level causeway at the water crossing, keeping dry surfaces elsewhere.
      const a=w.sites[0],b=w.sites[1],d=Math.hypot(a.x-b.x,a.z-b.z);
      for(let j=0;j<T.N;j++)for(let i=0;i<T.N;i++){
        const x=i*T.STEP-20,z=j*T.STEP-20,t=Math.max(0,Math.min(1,((x-a.x)*(b.x-a.x)+(z-a.z)*(b.z-a.z))/(d*d)));
        if(Math.hypot(x-a.x-t*(b.x-a.x),z-a.z-t*(b.z-a.z))<1.3)h[j*T.N+i]=2.5;
      }
      life.refresh();assert.ok(life.search(life.player,[w.sites[1]]));
    }
  }
 });
});
