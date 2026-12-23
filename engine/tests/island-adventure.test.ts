import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
function world(saved?: unknown) {
  const c=createContext({});
  for(const n of ["terrain.js","works.js","adventure.js","life.js","life-art.js"]){
    runInContext(readFileSync(new URL("../public/mind-atlas-studio/"+n,import.meta.url),"utf8"),c);
  }
  const h=new Float32Array(81*81).fill(3.3);
  const life=c.IslandLife.create({heights:()=>h,trees:()=>[]},saved,{expedition:true,landing:{x:0,z:0}});
  return {life,h,T:c.IslandTerrain,art:c.IslandArt};
}
describe("Physical island activities",()=>{
  it("collects physical objects, builds a camp, befriends a hare, and delivers persistent cargo",()=>{
    const {life,h,art}=world();
    const a=life.adventure;
    assert.equal(a.objects.length,5);
    assert.equal(a.action(),false);
    function takeAll(){
      while(a.objects.length){
        const q=a.objects[0];life.player.x=q.x;life.player.z=q.z;
        assert.equal(a.action(),true);
      }
    }
    takeAll();assert.equal(a.stage,1);
    assert.equal(a.action(),true);assert.equal(a.stage,2);
    assert.ok(a.camp);assert.equal(a.objects.length,2);
    takeAll();life.player.x=a.pet.x;life.player.z=a.pet.z;
    assert.equal(a.action(),true);assert.equal(a.stage,3);
    assert.equal(a.pet.tame,true);
    takeAll();
    life.player.x=a.camp.x;life.player.z=a.camp.z;
    assert.equal(a.action(),true);assert.equal(a.delivered,3);
    assert.equal(a.objects.length,3);
    const mesh=art.people(life,h);assert.ok(mesh.p.length>1000);assert.equal(mesh.p.length,mesh.n.length);assert.equal(mesh.p.length,mesh.c.length);assert.ok(Array.from(mesh.p).every(Number.isFinite));
    const b=world(life.serialize()).life.adventure;
    assert.deepEqual(JSON.parse(JSON.stringify(b.serialize())),JSON.parse(JSON.stringify(a.serialize())));
  });
  it("steers without a path search and stops at water or a steep wall",()=>{
    const {life,h,T}=world();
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
