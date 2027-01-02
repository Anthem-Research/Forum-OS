// Recipes are local design preferences, separate from the simulation save.
(function(root){
"use strict";
const key="parc.atlas.patterns.1";
const paints=[
 ["Ochre", [ .96,.90,.75 ],[.69,.27,.145],[.22,.38,.36]],
 ["Harbour",[.94,.92,.83],[.245,.34,.38],[.70,.26,.145]],
 ["Reed",[.89,.83,.65],[.34,.43,.36],[.24,.31,.29]],
 ["Cedar",[.62,.39,.23],[.22,.29,.31],[.94,.86,.68]],
 ["Chalk",[.96,.93,.85],[.58,.56,.47],[.24,.45,.53]]
];
const forms=["Gable","Hipped","Terrace"];
const valid=r=>r&&Number.isInteger(r.paint)&&!!paints[r.paint]&&Number.isInteger(r.form)&&!!forms[r.form]&&
 ["width","pitch","height","detail"].every(k=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<=100)&&
 Number.isSafeInteger(r.seed)&&typeof r.name==="string"&&r.name.length<=32;
function read(){
 try{const v=JSON.parse(localStorage.getItem(key));if(Array.isArray(v?.homes)&&Array.isArray(v?.exclude))
 return {objects:(Array.isArray(v.objects)?v.objects:[]).filter(v=>valid(v)&&Object.hasOwn(names,v.kind)).slice(0,192),homes:v.homes.filter(valid).slice(0,32),exclude:v.exclude.filter(id=>typeof id==="string")};}catch{}
 return {objects:[],homes:[],exclude:[]};
}
const groups={
 "Village":{house:"House",station:"Watchtower",market:"Market",camp:"Campsite",player:"Explorer",resident:"Resident"},
 "Work & water":{farm:"Wheat field",mill:"Windmill",meadow:"Pasture",bakery:"Bakery",sawmill:"Sawmill",apiary:"Bee yard",dock:"Jetty",boat:"Sailboat"},
 "Habitat":{plant:"Tree",berries:"Berry bush",spring:"Spring",hare:"Hare",deer:"Deer",gull:"Gull",butterfly:"Butterfly",fish:"Fish",seal:"Seal"},
 "Expeditions":{trade:"Trading post",research:"Research station",basalt:"Basalt columns",crater:"Crater",pool:"Rock pool",grove:"Grove",tree:"Landmark tree"},
 "Landscape":{island:"Island",sea:"Sea"}
};
const names=Object.assign({},...Object.values(groups));
let library,active;
function reload(){
 library=read();active=new Map();
 for(const r of library.objects)if(r.on!==false){
   if(!active.has(r.kind))active.set(r.kind,[]);
   active.get(r.kind).push(r);
 }
}
reload();
function pick(kind,id=""){
 const pool=active.get(kind);
 if(!pool)return null;
 if(pool.length===1)return pool[0];
 let h=0;for(const c of String(id))h=(Math.imul(h,31)+c.charCodeAt(0))>>>0;
 return pool[h%pool.length];
}
function ocean(r){
 const deep=[[.12,.36,.42],[.11,.28,.42],[.15,.39,.34],[.21,.32,.35],[.27,.45,.54]][r.paint];
 const tint=[[.36,.77,.67],[.34,.66,.78],[.54,.76,.57]][r.form];
 return [deep.map(v=>v*(.6+r.height*.008)),tint.map(v=>v*(.7+r.width*.005))];
}
function specimen(r,name){
 const form=["broadleaf","conifer","coastal"][r.form];
 return root.SpeciesLibrary.make({name,leaf:["#989541","#42716a","#708838","#677043","#88a68b"][r.paint],
 params:{form,seed:r.seed,points:180+8*r.detail,wind:(r.pitch-50)*.004,
 shape:{width:.6+r.width*.011,base:.15+r.height*.0038,lean:(r.pitch-50)*.011,depth:.87,
 bands:[[.54,.87,1,.95,.80,.56,.22],[1,.83,.65,.52,.34,.19,.09],[.55,.89,1,1,.94,.72,.4]][r.form]}}});
}

function generate(seed,env={},s={}){
 const rng=root.Botany.random(seed),wet=env.moisture>.55,wind=env.exposure>.55,
 town=s.population>=8,wood=s.timber>s.stone*1.6;
 const form=wind?1:wet?0:Math.floor(rng()*3);
 const paint=wood&&!wind?3:env.coast>.5?1:s.stone>s.timber?4:Math.floor(rng()*5);
 return {name:"",seed,form,paint,width:Math.round(15+rng()*75),height:Math.round((town?48:10)+rng()*47),
 pitch:Math.round((wet?55:wind?5:25)+rng()*42),detail:Math.min(100,Math.floor(rng()*55+(s.completed?.length||0)*12+(town?20:0)))};
}
function choose(b,i,env,s){
 const pool=library.homes.filter(q=>q.on!==false);
 const seed=Math.floor(root.IslandTerrain.hash(b.x+17,b.z+13)*2147483646)+1;
 // Alternate authored and native plots, with a stable environmental preference.
 if(pool.length&&i%2===0){
  const score=r=>root.IslandTerrain.hash(seed,r.seed)+(env.exposure>.55&&r.form===1?.4:0)+(env.moisture>.55&&r.form===0?.4:0);
  return pool.reduce((a,b)=>score(a)>=score(b)?a:b);
 }
 // Keep the local building material fixed between deliveries.
 if(!Number.isInteger(b.finish)||!paints[b.finish])b.finish=generate(seed,env,s).paint;
 return {...generate(seed,env,s),paint:b.finish};
}
root.Patterns={key,read,generate,choose,paints,forms,valid,groups,names,pick,reload,ocean,specimen,trees:list=>list.filter(t=>!library.exclude.includes(t.id))};
})(globalThis);
