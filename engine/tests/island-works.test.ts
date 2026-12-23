import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, it } from "vitest";
import assert from "node:assert/strict";
type Point={x:number;z:number};
type Site=Point&{id:string;kind:string;stock:number;bx:number;bz:number;boat:Point&{cargo:number}};
type Works={sites:Site[];grain:number;food:number;aboard:string|null;tick(dt:number):void;watered(s:Site):boolean;active(s:Site):boolean;goals():{value:number}[];foodSources():{id:string}[];eat(id:string):boolean;blocked(x:number,z:number):boolean;erase(x:number,z:number,r:number):boolean;route(a:Point,b:Point):Point[]|null;board(id:string):string|null;sail(x:number,z:number):boolean;steer(x:number,z:number):void;fish():string|null;land():string|null};
type Life={works:Works;nodes:(Point&{kind:string})[];player:Point;place(k:string,x:number,z:number):string|null;refresh():void;serialize():unknown;dry(x:number,z:number):boolean};
function world(saved?:unknown, terrain?:Float32Array){
 const c=createContext({console});
 for(const p of ["design-engine/botany.js","design-engine/species.js","design-engine/world-design.js","mind-atlas-studio/terrain.js","mind-atlas-studio/works.js","mind-atlas-studio/life.js","mind-atlas-studio/life-art.js","mind-atlas-studio/illustration.js"]){
 runInContext(readFileSync(new URL("../public/"+p,import.meta.url),"utf8"),c);}
 const T=c.IslandTerrain;
 const h=terrain||new Float32Array(T.N*T.N).map((_,i)=>{const x=(i%T.N)*.5-20,z=Math.floor(i/T.N)*.5-20,r=Math.max(Math.abs(x),Math.abs(z));return r<=10?3.5:r<=12?1.5:0;});
 const life:Life=c.IslandLife.create({heights:()=>h,trees:()=>[]},saved);
 return {c,T,h,life,w:life.works};
}
function step(w:Works,seconds:number){for(let i=0;i<seconds*10;i++)w.tick(.1);}
describe("Island infrastructure",()=>{
 it("produces grain only near reachable springs, converts it to food and feeds settlers",()=>{
  const {life,w}=world();
  const spring=life.nodes.find(n=>n.kind==="spring");assert.ok(spring);
  const candidates=[];for(let x=-8;x<=8;x+=.5)for(let z=-8;z<=8;z+=.5)if(Math.hypot(x-spring.x,z-spring.z)<5.5)candidates.push({x,z});
  const farm=candidates.find(p=>life.place("farm",p.x,p.z)===null);
  assert.ok(farm);assert.equal(life.place("mill",7,-7),null);assert.equal(life.place("meadow",7,7),null);
  const site=w.sites.find(s=>s.kind==="farm");assert.ok(site);assert.ok(w.watered(site));step(w,40);
  assert.ok(w.grain>=0);assert.ok(w.goals()[1].value>=8);
  const sources=w.foodSources();assert.ok(sources.length>=2);const stock=w.food;assert.ok(w.eat(sources[0].id));assert.equal(w.food,stock-1);
  assert.ok(w.blocked(farm.x,farm.z));
  assert.ok(w.erase(7,7,1));assert.equal(w.sites.length,2);
 });
 it("rejects unsupported sites and suspends production when the terrain is removed",()=>{
  const {T,h,life,w}=world();assert.notEqual(life.place("farm",17,17),null);assert.notEqual(life.place("dock",0,0),null);
  assert.equal(life.place("farm",-7,-7),null);const farm=w.sites[0];assert.equal(w.watered(farm),false);step(w,20);assert.equal(w.grain,0);
  assert.equal(life.place("meadow",7,7),null);const s=w.sites[1];step(w,15);assert.ok(s.stock>0);const stock=s.stock;
  for(let i=0;i<h.length;i++){const x=i%T.N*.5-20,z=Math.floor(i/T.N)*.5-20;if(Math.hypot(x-7,z-7)<2)h[i]=0;}
  life.refresh();assert.equal(w.active(s),false);step(w,20);assert.equal(s.stock,stock);assert.equal(w.foodSources().length,0);
 });
 it("launches autonomous fishing trips, supports boarding, water navigation, fishing, landing and save restoration",()=>{
  const {life,w,h}=world();assert.equal(life.place("dock",11,0),null);const s=w.sites[0];assert.equal(w.active(s),true);
  assert.equal(w.route({x:s.bx,z:s.bz},{x:0,z:0}),null);
  step(w,45);assert.ok(w.goals()[3].value>=6);
  for(let i=0;i<300&&Math.hypot(s.boat.x-s.bx,s.boat.z-s.bz)>.4;i++)w.tick(.1);
  life.player.x=s.x;life.player.z=s.z;assert.equal(w.board(s.id),null);
  const before={x:s.boat.x,z:s.boat.z};
  w.steer(1,0);step(w,.6);assert.ok(s.boat.x>before.x+1);assert.notEqual(w.fish(),null);
  w.steer(0,0);const stopped=s.boat.x;step(w,.3);assert.equal(s.boat.x,stopped);
  const dest={x:Math.min(19,s.bx+4),z:s.bz+1};assert.equal(w.sail(dest.x,dest.z),true);step(w,5);assert.ok(Math.hypot(s.boat.x-dest.x,s.boat.z-dest.z)<.1);assert.equal(w.fish(),null);
  const restored=world(life.serialize(),h);assert.equal(restored.w.aboard,s.id);assert.equal(restored.w.grain,w.grain);assert.equal(restored.w.sites[0].boat.cargo,2);assert.equal(restored.w.land(),null);step(restored.w,10);assert.equal(restored.w.aboard,null);assert.ok(restored.life.dry(restored.life.player.x,restored.life.player.z));assert.ok(restored.w.food>=2);
 });
 it("generates finite solid 3D construction, flock, blades and ship geometry",()=>{
  const {c,h,life,w}=world();for(const [k,x,z] of [["farm",-7,-7],["mill",7,-7],["meadow",7,7],["dock",11,0]] as const)assert.equal(life.place(k,x,z),null);
  step(w,8);
  const meshes:{p:Float32Array;n:Float32Array;c:Float32Array}[]=[c.IslandArt.scenery(life,h),c.IslandArt.people(life,h)];for(const mesh of meshes){assert.ok(mesh.p.length>100);assert.equal(mesh.p.length,mesh.n.length);assert.equal(mesh.p.length,mesh.c.length);assert.ok(Array.from(mesh.p).every(Number.isFinite));assert.ok(Math.max(...Array.from(mesh.p).filter((_,i)=>i%3===1))>1);}
 });
});
