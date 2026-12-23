import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
function world(saved?: unknown, terrain?: Float32Array, forest=true) {
  const c=createContext({});
  for(const n of ["terrain.js","works.js","adventure.js","life.js","life-art.js"]){
    runInContext(readFileSync(new URL("../public/mind-atlas-studio/"+n,import.meta.url),"utf8"),c);
  }
  const T=c.IslandTerrain;
  const h=terrain||new Float32Array(81*81).map((_,i)=>{const x=(i%81)*.5-20,z=Math.floor(i/81)*.5-20,r=Math.hypot(x,z);return r<9?3.25:r<12?1.4:0;});
  const trees=forest?Array.from({length:49},(_,i)=>[(i%7-3)*1.8,(Math.floor(i/7)-3)*1.8,1,.5]):[];
  const life=c.IslandLife.create({heights:()=>h,trees:()=>trees},saved,{expedition:true,landing:{x:0,z:0}});
  return {life,h,T,art:c.IslandArt,weather:c.IslandAdventure.weather,trees};
}
describe("Living island ecology",()=>{
  it("spawns distinct habitat-dependent species, moves autonomously and remembers observations",()=>{
    const {life,h,art,weather}=world();
    const a=life.adventure,report=a.report();
    assert.ok(report.filter((r:{count:number})=>r.count>0).length>=5);
    assert.equal(a.objects.length,0);
    const positions=a.animals.map((q:{x:number;z:number})=>[q.x,q.z]);
    for(let i=0;i<60;i++)life.update(.1);
    assert.notDeepEqual(a.animals.map((q:{x:number;z:number})=>[q.x,q.z]),positions);
    const hare=a.animals.find((q:{kind:string})=>q.kind==="hare");
    assert.ok(hare);
    life.player.x=hare.x;life.player.z=hare.z;
    assert.equal(a.record(hare),true);
    assert.ok(a.report().find((r:{kind:string})=>r.kind==="hare").observed);
    const mesh=art.people(life,h);assert.ok(mesh.p.length>1000);assert.equal(mesh.p.length,mesh.n.length);assert.equal(mesh.p.length,mesh.c.length);assert.ok(Array.from(mesh.p).every(Number.isFinite));
    const restored=world(life.serialize()).life.adventure;
    assert.ok(restored.report().find((r:{kind:string})=>r.kind==="hare").observed);
    assert.equal(restored.objects.length,0);
    assert.equal(weather(75).rain,true);assert.equal(weather(20).rain,false);
  });
  it("responds to forest removal and flooding, and migrates old camps without cargo",()=>{
    const {life,h,trees}=world();
    const a=life.adventure;
    const original=a.report().find((r:{kind:string})=>r.kind==="deer").capacity;
    assert.ok(original>0);
    trees.length=0;life.refresh();
    for(let i=0;i<80;i++)life.update(.1);
    assert.equal(a.report().find((r:{kind:string})=>r.kind==="deer").capacity,0);
    h.fill(-1);life.refresh();for(let i=0;i<280;i++)life.update(.1);
    assert.equal(a.report().find((r:{kind:string})=>r.kind==="hare").count,0);
    assert.ok(a.report().find((r:{kind:string})=>r.kind==="fish").count>0);
    const legacy=world().life.serialize();
    legacy.adventure={stage:3,delivered:18,cargo:2,objects:[{kind:"cargo",id:"old",x:2,z:3}],camp:{x:1,z:1},pet:{x:1,z:2,tame:true}};
    const b=world(legacy).life.adventure;assert.equal(b.objects.length,0);assert.equal(b.camp.x,1);assert.ok(b.pet.tame);
  });
  it("steers without a path search and stops at water or a steep wall",()=>{
    const {life,h,T}=world(undefined,new Float32Array(81*81).fill(3.3),false);
    life.steer(1,0);
    for(let i=0;i<10;i++)life.update(.05);
    assert.ok(life.player.x>2.8);
    life.steer(0,0);
    const stopped=life.player.x;life.update(.1);
    assert.equal(life.player.x,stopped);
    for(let j=0;j<T.N;j++)for(let i=0;i<T.N;i++)if(i*T.STEP-20>4)h[j*T.N+i]=-2;
    life.refresh();life.steer(1,0);
    for(let i=0;i<30;i++)life.update(.05);
    assert.ok(life.dry(life.player.x,life.player.z));
    assert.ok(life.player.x<4.5);
    assert.ok(life.player.x>stopped);
  });
});
