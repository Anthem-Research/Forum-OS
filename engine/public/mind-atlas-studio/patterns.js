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
 return {homes:v.homes.filter(valid).slice(0,32),exclude:v.exclude.filter(id=>typeof id==="string")};}catch{}
 return {homes:[],exclude:[]};
}
let library=read();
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
root.Patterns={key,read,generate,choose,paints,forms,valid,reload(){library=read()},trees:list=>list.filter(t=>!library.exclude.includes(t.id))};
})(globalThis);
