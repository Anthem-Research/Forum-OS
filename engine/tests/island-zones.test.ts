import { readFileSync } from "node:fs";
import { createContext,runInContext } from "node:vm";
import { it } from "vitest";
import assert from "node:assert/strict";
function world(){
 const c=createContext({});
 for(const n of ["terrain","strategy","works","adventure","zones","life","life-art"])
  runInContext(readFileSync(new URL("../public/mind-atlas-studio/"+n+".js",import.meta.url),"utf8"),c);
 const h=new Float32Array(81*81).fill(3.55);
 const trees=[[7,6,1,.5],[8,6,1,.5],[9,6,1,.5]];
 const bridge={heights:()=>h,trees:()=>trees};
 const agents=Array.from({length:5},(_,i)=>({x:i*2.5-5,z:5,home:"home-"+i,food:100,water:100}));
 const saved={player:{x:0,z:0},agents,serial:12,clock:0,strategy:{timber:65,stone:55},houses:agents.map((a,i)=>({id:a.home,kind:"home",owner:"person-"+(i+1),x:a.x,z:a.z,porch:true})),nodes:[{id:"spring-1",kind:"spring",x:0,z:0,stock:100},...[-3,-1,2,4].map((x,i)=>({x,z:2,id:"fruit-"+i,kind:"berries",stock:12}))]};
 const load=(data:unknown)=>c.IslandLife.create(bridge,data);
 return {l:load(saved),load,trees,c,h};
}
function run(l:{update:(seconds:number)=>void},n:number){for(let i=0;i<n*10;i++)l.update(.1)}
it("develops painted housing, pasture, forest and apiaries through real builder visits",()=>{
 const {l,load,trees,c,h}=world(),z=l.zones;
 z.paint("housing",7,6,2.5);z.paint("forest",-7,-6,2.3);z.paint("nature",-7,0,2);
 z.paint("craft",-5,-2,2);z.paint("farm",10,-6,2);
 run(l,4);
 assert.ok(z.plans.length>0);
 const r=load(l.serialize());assert.equal(z.cells.size,r.zones.cells.size);
 run(r,95);
 assert.ok(r.agents.length>5);
 assert.ok(r.houses.some((b:{planned:boolean;x:number;z:number})=>b.planned&&r.zones.at(b.x,b.z)==="housing"));
 assert.ok(trees.length>3);
 assert.ok(r.works.sites.some((s:{kind:string;stock:number})=>s.kind==="meadow"));
 assert.ok(r.works.sites.some((s:{kind:string;stock:number})=>s.kind==="apiary"&&s.stock>0));
 assert.ok(c.IslandArt.scenery(r,h).p.every(Number.isFinite));
 assert.ok(c.IslandArt.people(r,h).p.every(Number.isFinite));
 const n=r.houses.length;
 r.zones.paint("clear",7,6,4);run(r,10);
 assert.equal(r.houses.length,n);
});
it("protects habitat, supplies a mill and a bakery, and cancels unstarted work",()=>{
 const {l}=world(),z=l.zones;
 z.paint("nature",4,-2,1.5);
 assert.ok(l.place("farm",4,-2));
 z.paint("farm",-1,-4,3.3);
 z.paint("housing",10,5,2);run(l,3.1);z.paint("clear",10,5,3);
 run(l,60);z.paint("craft",-9,1,2.6);run(l,95);
 assert.ok(l.works.sites.some((s:{kind:string;stock:number})=>s.kind==="farm"));
 assert.ok(l.works.sites.some((s:{kind:string;stock:number})=>s.kind==="mill"));
 assert.ok(l.works.sites.some((s:{kind:string;stock:number})=>s.kind==="bakery"));
 assert.equal(l.agents.length,5);
});
it("links pollination to wheat output and lets managed trees regrow after cutting",()=>{
 const {l,trees}=world(),z=l.zones;
 assert.equal(l.place("farm",2,-2),null);
 const f=l.works.sites[0];
 assert.ok(!l.works.status(f).includes("35%"));
 z.paint("nature",3,-3,1.2);assert.ok(l.works.status(f).includes("35%"));
 z.paint("clear",3,-3,2);assert.ok(!l.works.status(f).includes("35%"));
 z.paint("forest",8,6,2);
 assert.ok(z.harvest({x:7,z:4},true));assert.ok(trees[0][2]<.5);
 run(l,30);assert.ok(trees[0][2]>=.75);
});
