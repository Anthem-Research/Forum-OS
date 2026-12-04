/* Kami adventures — the same walkable world is the play, training and building surface. */
(function(root){
"use strict";
const M=root.MindAtlasSim, W=M.W,H=M.H,T=M.T, CELL=40,OX=64,OY=72, FIELDW=768,FIELDH=544;
const trials=M.TRIALS.map((t,i)=>({...t,area:"kami-"+t.id,short:["Meadow","Lagoon","Caldera","Night forest"][i]}));
const newAreas={"kami-grove":{name:"Kami Grove",w:704,h:512,terrain:"kami-grove"},"kami-habitat":{name:"My habitat",w:FIELDW,h:FIELDH,terrain:"kami-field"},...Object.fromEntries(trials.map(t=>[t.area,{name:t.short,w:FIELDW,h:FIELDH,terrain:"kami-field"}]))};
// Wild Kami live in ordinary places, not a separate hub.
const encounterSites=[
 {id:"town-lumen",body:"lumen",area:"town",x:165,y:295,level:1},
 {id:"town-mycel",body:"mycel",area:"town",x:563,y:132,level:1},
 {id:"town-tern",body:"tern",area:"town",x:416,y:205,level:1},
 {id:"farm-mycel",body:"mycel",area:"nature",x:300,y:330,level:1},
 {id:"forest-lumen",body:"lumen",area:"nature",x:720,y:370,level:2},
 {id:"beach-tern",body:"tern",area:"coast",x:380,y:420,level:1},
 {id:"river-lumen",body:"lumen",area:"coast",x:275,y:630,level:2},
 {id:"island-ember",body:"ember",area:"islands",x:220,y:375,level:2},
 {id:"island-tern",body:"tern",area:"islands",x:128,y:480,level:2},
 {id:"sports-lumen",body:"lumen",area:"sports",x:120,y:315,level:1},
 {id:"workshop-ember",body:"ember",area:"workshop",x:370,y:390,level:2},
 {id:"dublin-mycel",body:"mycel",area:"dublin",x:565,y:390,level:2},
 {id:"istanbul-lumen",body:"lumen",area:"istanbul",x:470,y:420,level:2},
 {id:"bodrum-tern",body:"tern",area:"bodrum",x:510,y:405,level:2},
 {id:"tokyo-mycel",body:"mycel",area:"tokyo",x:590,y:395,level:3},
 {id:"moon-lumen",body:"lumen",area:"space",x:380,y:570,level:3}
];
const fieldSites=[
 {id:"garden-bloom",area:"town",x:408,y:287,tx:422,ty:282,body:"mycel",name:"Wilted flowers",action:"Grow",reward:3},
 {id:"town-lantern",area:"town",x:610,y:392,tx:627,ty:388,body:"lumen",name:"Unlit lantern",action:"Light",reward:3},
 {id:"farm-seed",area:"nature",x:565,y:605,tx:586,ty:600,body:"mycel",name:"Dry seedbed",action:"Grow",reward:4},
 {id:"river-shell",area:"coast",x:476,y:540,tx:548,ty:540,body:"tern",name:"River shell",action:"Fetch",reward:4},
 {id:"beach-lamp",area:"coast",x:240,y:610,tx:260,ty:602,body:"lumen",name:"Beach lantern",action:"Light",reward:3},
 {id:"warm-stone",area:"islands",x:262,y:398,tx:280,ty:391,body:"ember",name:"Cold fire pit",action:"Warm",reward:5},
 {id:"workshop-forge",area:"workshop",x:420,y:376,tx:445,ty:376,body:"ember",name:"Cold forge",action:"Warm",reward:4},
 {id:"dublin-bloom",area:"dublin",x:535,y:450,tx:555,ty:450,body:"mycel",name:"City garden",action:"Grow",reward:4},
 {id:"bodrum-shell",area:"bodrum",x:550,y:375,tx:595,ty:375,body:"tern",name:"Sea shell",action:"Fetch",reward:4},
 {id:"moon-lamp",area:"space",x:550,y:560,tx:575,ty:550,body:"lumen",name:"Moon beacon",action:"Light",reward:5}
];
const trainerSites=[
 {id:"park-duel",area:"town",x:653,y:294,body:"lumen",level:1,name:"Park trainer"},
 {id:"sports-duel",area:"sports",x:548,y:375,body:"mycel",level:2,name:"Club trainer"},
 {id:"beach-duel",area:"coast",x:170,y:550,body:"tern",level:2,name:"Beach trainer"},
 {id:"dublin-duel",area:"dublin",x:455,y:435,body:"mycel",level:3,name:"Local trainer"},
 {id:"tokyo-duel",area:"tokyo",x:485,y:435,body:"ember",level:4,name:"Local trainer"}
];
const types={lumen:"Light",tern:"Water",mycel:"Leaf",ember:"Fire"};
const power={lumen:"Light pulse",tern:"Water wave",mycel:"Vine sweep",ember:"Ember burst"};
const strong={tern:"ember",ember:"mycel",mycel:"tern"};
const skills={lumen:"Lights lanterns and beacons",tern:"Retrieves objects from water",mycel:"Revives plants and gardens",ember:"Warms fire pits and forges"};
const matNames=["Grass","Trees","Sand","Pond","Stone","Lava","Crystal","Charge pad","Start","Station"],matValues=[0,1,2,3,4,5,6,7,"start","base"];
const swatches=["#a7c47d","#548359","#dccc9c","#69b1ca","#90978a","#dc7551","#ac7abb","#d9b353","#dfd7a1","#6f9f9f"];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const center=i=>({x:OX+(i%W+.5)*CELL,y:OY+(Math.floor(i/W)+.5)*CELL});
const tileAt=(x,y)=>{let X=Math.floor((x-OX)/CELL),Y=Math.floor((y-OY)/CELL);return X>=0&&X<W&&Y>=0&&Y<H?Y*W+X:-1};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function create(b){
 const s=b.get(),old=s.atlas||{},oldProgress=old.progress||{};let ids=0;
 const uid=prefix=>prefix+"-"+Date.now().toString(36)+"-"+(++ids);
 let data=s.atlas={...old,version:3,fieldDone:Array.isArray(old.fieldDone)?old.fieldDone.filter(id=>fieldSites.some(t=>t.id===id)):[],met:Array.isArray(old.met)?old.met.filter(id=>encounterSites.some(t=>t.id===id)):[],found:[...new Set(["lumen",...(Array.isArray(old.found)?old.found.filter(v=>M.BODIES[v]):[])])],unlocked:[...new Set(["memory","sensor","battery",...(Array.isArray(old.unlocked)?old.unlocked.filter(v=>M.MODULES[v]):[])])],completed:Array.isArray(old.completed)?old.completed.filter(v=>trials.some(t=>t.id===v)):[],agents:Array.isArray(old.agents)?old.agents.slice(0,24).map(M.agent):[],worlds:Array.isArray(old.worlds)?old.worlds.slice(0,16).map(M.world):[],active:old.active,world:old.world,records:old.records&&typeof old.records==="object"?old.records:{},progress:{},wins:Number.isInteger(old.wins)?old.wins:0};
 if(!data.agents.length)data.agents.push(M.starter());
 if(!data.worlds.length){let w=M.world({id:"world-1",name:"My habitat"});for(let [x,y] of [[4,2],[10,3],[12,7]])w.tiles[M.index(x,y)]=T.resource;for(let y=2;y<5;y++)for(let x=6;x<9;x++)w.tiles[M.index(x,y)]=T.water;for(let x=3;x<6;x++)w.tiles[M.index(x,7)]=T.forest;w.tiles[M.index(10,7)]=T.solar;data.worlds.push(w)}
 if(!data.agents.some(a=>a.id===data.active))data.active=data.agents[0].id;
 if(!data.worlds.some(w=>w.id===data.world))data.world=data.worlds[0].id;
 function progress(a){if(!data.progress[a.id]){let p=oldProgress[a.id]||{};data.progress[a.id]={xp:clamp(Number.isFinite(p.xp)?Math.floor(p.xp):0,0,9999),wins:clamp(Number.isFinite(p.wins)?Math.floor(p.wins):0,0,999)}}return data.progress[a.id]}
 data.agents.forEach(progress);
 const level=a=>1+Math.floor(progress(a).xp/30);
 const active=()=>data.agents.find(a=>a.id===data.active)||data.agents[0];
 const currentWorld=()=>data.worlds.find(w=>w.id===data.world)||data.worlds[0];
 const save=()=>b.save();
 let companion=null,battle=null,run=null,runClock=0,build=false,brush=0,undo=[],lastArea=null,dragPointer=null,dragTile=-1,fieldJob=null,roam=new Map();
 let fields=new Map(trials.map(t=>[t.area,M.makeTrial(t.id)]));
 function areaWorld(area=s.area){return area==="kami-habitat"?currentWorld():fields.get(area)||null}
 function areaName(area=s.area){let w=areaWorld(area);return area==="kami-habitat"?w.name:newAreas[area]?.name||""}
 function addXP(a,n){let prev=level(a);progress(a).xp=clamp(progress(a).xp+n,0,9999);if(level(a)>prev){let lv=level(a),idx=data.agents.indexOf(a);if(lv>=2&&!a.modules.includes("sensor")&&a.modules.reduce((n,m)=>n+M.MODULES[m].cost,0)<M.BODIES[a.body].capacity){data.agents[idx]=M.agent({...a,modules:[...a.modules,"sensor"]})}return " "+a.name+" reached Lv. "+lv+"!"}return ""}
 function creature(body,name,lv=1){let max=24+Math.min(lv,20)*4;return {name:name||M.BODIES[body].name,body,level:lv,max,hp:max,guard:false}}
 function fieldObjects(area){return fieldSites.filter(t=>t.area===area&&!data.fieldDone.includes(t.id)).map(t=>({...t,kind:"kamiHelp"}))}
 function trainers(area){return trainerSites.filter(t=>t.area===area).map(t=>({...t,kind:"kamiRival"}))}
 function wild(area){return encounterSites.filter(d=>d.area===area&&!data.met.includes(d.id)).map(d=>{let pt=roam.get(d.id)||d;return {...d,name:M.BODIES[d.body].name,x:pt.x,y:pt.y,kind:"atlasAgent",owned:data.found.includes(d.body)}})}
 function walkWild(dt){for(let t of encounterSites){if(t.area!==s.area||data.met.includes(t.id))continue;let p=roam.get(t.id);if(!p){p={x:t.x,y:t.y,clock:0,phase:0};roam.set(t.id,p)}if(dist(p,s)<54)continue;p.clock+=dt;if(p.clock>2.4){p.phase=(p.phase+1)%4;p.clock=0}let dirs=[[12,0],[0,10],[-12,0],[0,-10]],v=dirs[p.phase],x=t.x+v[0],y=t.y+v[1];let d=Math.hypot(x-p.x,y-p.y);if(d>1){let step=Math.min(d,12*dt),nx=p.x+(x-p.x)/d*step,ny=p.y+(y-p.y)/d*step;if(b.allowed(nx,ny)){p.x=nx;p.y=ny}}}}
 function interactionObjects(area){return [...wild(area),...fieldObjects(area),...trainers(area)]}

 function objects(area){const gate=(name,x,y,to,X,Y)=>({name,x,y,kind:"portal",area:to,X,Y});const o=(name,x,y,kind,extra={})=>({name,x,y,kind,...extra});
  if(area==="town")return [gate("Kami Grove",700,420,"kami-grove",60,430)];
  if(area==="kami-grove")return [
   gate("Back to town",60,430,"town",700,420),
   gate("My habitat",585,380,"kami-habitat",34,440),
   ...trials.map((t,i)=>gate(t.short,110+i*158,110,t.area,34,440)),
   o("Rival",250,258,"kamiRival"),o("Kami nursery",400,245,"kamiNursery"),o("Habitat keeper",550,280,"kamiKeeper")
  ];
  if(areaWorld(area)){return [gate("Back to grove",34,440,"kami-grove",area==="kami-habitat"?585:110+trials.findIndex(t=>t.area===area)*158,area==="kami-habitat"?400:135),o("Challenge post",34,264,"kamiChallenge"),...(area==="kami-habitat"?[o("Building chest",34,120,"kamiBuild")]:[])]}
  return [];
 }
 function portalAllowed(o){let t=trials.find(t=>t.area===o.area);if(!t)return true;let i=trials.indexOf(t);if(i>0&&!data.completed.includes(trials[i-1].id)){b.notify("Win the "+trials[i-1].short+" trial first.");return false}return true}
 function resetVisit(){if(lastArea!==s.area){lastArea=s.area;run=null;runClock=0;build=false;undo=[];companion=null;dragPointer=null;fieldJob=null;roam.clear()}updateBuildUI()}
 function terrain(x,y){let w=areaWorld();if(!w)return null;let i=tileAt(x,y);if(i<0)return "land";return w.tiles[i]===T.water?"water":w.tiles[i]===T.lava?"lava":w.tiles[i]===T.rock?"rock":"land"}
 function rect(q,x,y,w,h,c){q.fillStyle=c;q.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
 function line(q,x,y,w,h,c){q.strokeStyle=c;q.strokeRect(Math.round(x)+.5,Math.round(y)+.5,w-1,h-1)}
 function drawTile(q,t,x,y,i,w,resource=true){
  const base=t===T.forest||t===T.resource?T.grass:t===T.solar?T.sand:t;
  rect(q,x,y,CELL,CELL,swatches[base]);
  if(base===T.grass){for(let yy=0;yy<CELL;yy+=16)for(let xx=0;xx<CELL;xx+=16)b.tile(q,x+xx,y+yy,Math.min(16,CELL-xx),Math.min(16,CELL-yy),i);rect(q,x+6+(i%5)*5,y+10+(i%3)*7,3,2,"#6e985c");rect(q,x+9+(i%4)*4,y+27,2,3,"#dce2a0")}
  if(t===T.forest){b.tree(q,x+20,y+34,1.15);rect(q,x+5,y+32,3,3,"#e7d6a0")}
  if(t===T.sand){rect(q,x+7,y+10,5,2,"#bda577");rect(q,x+25,y+30,4,2,"#bda577")}
  if(t===T.water){for(let k=0;k<4;k++)rect(q,x+4+(k%2)*11,y+5+k*9,12+(k%2)*8,2,k%2?"#8bd0d4":"#4d98b6");let X=i%W,Y=Math.floor(i/W);for(const [dx,dy,rx,ry,rw,rh] of [[-1,0,0,0,3,CELL],[1,0,CELL-3,0,3,CELL],[0,-1,0,0,CELL,3],[0,1,0,CELL-3,CELL,3]])if(X+dx<0||X+dx>=W||Y+dy<0||Y+dy>=H||w.tiles[(Y+dy)*W+X+dx]!==T.water)rect(q,x+rx,y+ry,rw,rh,"#e3ebc9")}
  if(t===T.rock){rect(q,x+5,y+23,30,12,"#5c6f6370");rect(q,x+9,y+10,25,22,"#697b70");rect(q,x+13,y+6,17,17,"#b7bb9f");rect(q,x+17,y+10,10,9,"#c5c8af");rect(q,x+27,y+20,5,10,"#87988a")}
  if(t===T.lava){rect(q,x+3,y+8,16,4,"#9b4d43");rect(q,x+20,y+23,17,3,"#f8bd65");rect(q,x+7,y+31,10,3,"#f5ac58")}
  if(t===T.resource&&resource){rect(q,x+14,y+11,14,19,"#705d93");rect(q,x+17,y+7,8,4,"#d8bee8");rect(q,x+17,y+12,9,10,"#c7a1dc");rect(q,x+21,y+15,4,7,"#eddaef");rect(q,x+19,y+29,5,4,"#8d78ac")}
  if(t===T.solar){rect(q,x+6,y+13,28,22,"#6e7054");rect(q,x+8,y+15,24,15,"#d7c067");rect(q,x+18,y+15,2,15,"#f8e4a0");rect(q,x+8,y+21,24,2,"#f8e4a0")}
  if(i===w.start){rect(q,x+5,y+5,30,30,"#e9ddaa");rect(q,x+9,y+9,22,22,"#6c965f");rect(q,x+17,y+13,6,14,"#fbefca")}
  if(i===w.base){rect(q,x+4,y+13,32,22,"#5d7e7c");rect(q,x+6,y+6,28,16,"#a6cfd0");rect(q,x+17,y+23,6,11,"#fff0c4");rect(q,x+9,y+10,22,3,"#d4e7db")}
 }
 function paint(q,area){
  if(area==="town"){b.tree(q,676,422,.85);b.tree(q,724,422,.85);return false}
  if(area==="kami-grove"){rect(q,0,0,704,512,"#9fbd7d");for(let i=0;i<32;i++)b.tree(q,22+(i*47)%670,i%2?44:490,.9);
   rect(q,55,115,594,34,"#d9c69b");rect(q,44,135,32,313,"#d9c69b");rect(q,62,404,534,28,"#d9c69b");rect(q,236,145,28,260,"#d9c69b");rect(q,384,145,30,260,"#d9c69b");rect(q,570,145,28,278,"#d9c69b");
   for(let i=0;i<4;i++){let x=110+i*158;rect(q,x-25,83,50,27,"#758e68");rect(q,x-23,79,46,8,["#e0c477","#8cbac6","#d88a64","#7a90a9"][i]);rect(q,x-9,91,18,19,"#4c6558");b.tree(q,x-43,98,.75);b.tree(q,x+43,98,.75)}
   b.house(q,351,155,96,74,"#ad8060");b.house(q,534,306,104,68,"#7b9c83");for(let i=0;i<8;i++){b.tree(q,104+i*60,330+(i%2)*22,.75);rect(q,110+i*60,361,3,3,"#f6db9d")}rect(q,189,204,125,92,"#d5c99b");line(q,189,204,125,92,"#f0ead0");rect(q,250,205,2,90,"#efe3bb");return true}
  let w=areaWorld(area);if(!w)return false;rect(q,0,0,FIELDW,FIELDH,"#9ab978");
  for(let i=0;i<18;i++)b.tree(q,22+i*42,50,.8);for(let i=0;i<18;i++)b.tree(q,22+i*42,530,.8);
  rect(q,12,64,744,424,"#d4c49a");rect(q,OX-4,OY-4,W*CELL+8,H*CELL+8,"#657f63");
  for(let i=0;i<w.tiles.length;i++)drawTile(q,w.tiles[i],OX+i%W*CELL,OY+Math.floor(i/W)*CELL,i,w);
  rect(q,20,250,28,28,"#e9d9ab");line(q,20,250,28,28,"#697f65");rect(q,27,257,14,11,"#6f9d84");rect(q,28,258,12,3,"#f8e8a7");
  if(area==="kami-habitat"){rect(q,18,108,31,22,"#8d7052");rect(q,18,108,31,8,"#c2a070");rect(q,31,115,5,5,"#e9d8a4")}return true
 }
 function draw(q,area,px,py,dt,now,mounted,canWalk){
  for(let d of wild(area)){M.sprite(q,d.body,d.x-14,d.y-19,1.75,Math.floor(now/420));if(dist(d,s)<110){rect(q,d.x-2,d.y-26,4,4,d.owned?"#e4d7b0":"#ffe096");if(!d.owned){rect(q,d.x-1,d.y-27,2,6,"#fff2bc");rect(q,d.x-3,d.y-25,6,2,"#fff2bc")}}}
  for(let t of trainerSites.filter(t=>t.area===area)){b.person(q,t.x,t.y,"Teacher",1,0);M.sprite(q,t.body,t.x+11,t.y-12,1.25,0)}
  for(let t of fieldSites.filter(t=>t.area===area))drawField(q,t,now);
  if(fieldJob&&fieldJob.t.area===area){let j=fieldJob;M.sprite(q,j.a.body,j.x-12,j.y-17,1.5,Math.floor(now/180));if(j.phase==="work"){for(let i=0;i<4;i++){let a=now*.004+i*Math.PI/2;rect(q,j.x+Math.cos(a)*14,j.y-10+Math.sin(a)*10,3,3,M.BODIES[j.a.body].color)}}if(j.phase==="return"&&j.t.action==="Fetch"){rect(q,j.x+5,j.y-20,5,5,"#fff0d3")}return}
  if(area==="kami-grove"){b.person(q,250,258,"Teacher",1,0);M.sprite(q,"mycel",269,246,1.4,0);b.person(q,400,245,"Mommy",1,0);b.person(q,550,280,"Daddy",1,0)}
  if(run&&run.area===area){const model=run.sim,w=model.world;for(let i=0;i<w.tiles.length;i++)if(w.tiles[i]===T.resource&&!model.resources[i])drawTile(q,T.grass,OX+i%W*CELL,OY+Math.floor(i/W)*CELL,i,w,false);for(let j=0;j<model.agents.length;j++){let a=model.agents[j],p=center(a.pos);for(let i=Math.max(0,a.trail.length-10);i<a.trail.length;i++){let pt=center(a.trail[i]);rect(q,pt.x-2,pt.y-2,4,4,j?"#f3edda":"#e8c67a")}M.sprite(q,a.design.body,p.x-14+j*6,p.y-13,1.5,model.step);if(a.carrying)rect(q,p.x+6,p.y-18,5,5,"#c9a4e7");rect(q,p.x-12,p.y+9,24,3,"#536e5a");rect(q,p.x-12,p.y+9,24*a.energy/a.max,3,"#f6d68a")}}
  if(build&&area==="kami-habitat"){let i=placeIndex(px,py,s.direction);if(i>=0){let p=center(i);line(q,p.x-CELL/2+1,p.y-CELL/2+1,CELL-2,CELL-2,"#fff4bb");line(q,p.x-CELL/2+3,p.y-CELL/2+3,CELL-6,CELL-6,"#fff4bb")}}
  if(mounted||(run&&run.area===area&&!run.sim.done)){companion=null;return}
  if(!companion||companion.area!==area||Math.hypot(companion.x-px,companion.y-py)>100)companion={area,x:px-19,y:py+8};
  let dx=px-companion.x,dy=py-companion.y,d=Math.hypot(dx,dy);if(d>24){let n=Math.min(d-24,80*dt),x=companion.x+dx/d*n,y=companion.y+dy/d*n;if(canWalk(x,y)){companion.x=x;companion.y=y}else if(d>60){companion.x=px-15;companion.y=py+6}}
  M.sprite(q,active().body,companion.x-11,companion.y-15,1.25,d>25?Math.floor(now/180):0)
 }
 function panel(title){b.panel(title)}
 function choice(t,f){return b.choice(t,f)}
 function para(t){b.para(t)}
 function finishDialog(){b.close();save()}
 function paintPortrait(q,a,x,y,scale){M.sprite(q,a.body,x,y,scale,0)}
 function battleArt(){
  let cv=b.canvas();cv.hidden=false;let q=cv.getContext("2d");q.imageSmoothingEnabled=false;
  let A=battle.a,F=battle.foe;rect(q,0,0,480,270,"#d6e5cf");rect(q,0,96,480,174,"#9ab97c");
  for(let i=0;i<14;i++)b.tree(q,12+i*35,110,.7);
  rect(q,0,119,480,151,"#b5ca8c");rect(q,53,191,136,14,"#829b6a");rect(q,293,111,130,14,"#829b6a");
  paintPortrait(q,A,72,130,6);paintPortrait(q,F,312,50,6);
  function hp(a,x,y){rect(q,x,y,182,47,"#f9f1db");line(q,x,y,182,47,"#506a56");q.fillStyle="#344b40";q.font="bold 15px system-ui";q.fillText(a.name+"  Lv."+a.level,x+8,y+17);rect(q,x+8,y+27,166,8,"#c6c6ac");rect(q,x+8,y+27,Math.max(0,166*a.hp/a.max),8,a.hp/a.max<.35?"#d49860":"#76a46e")}
  hp(A,12,220);hp(F,286,6);
 }
 function startBattle(body,lv=1,rival=false,site=null){let a=active();battle={id:a.id,a:creature(a.body,a.name,level(a)),foe:creature(body,M.BODIES[body].name,lv),site,rival,turn:0,log:rival?"Ready for a friendly duel?":"A wild "+M.BODIES[body].name+" wants to play.",done:false};renderBattle()}
 function renderBattle(){let z=battle;if(!z)return;panel(z.rival?"Friendly duel":"Meet "+z.foe.name);b.panelMode("battle");battleArt();para(z.log);
  if(z.done){choice("Continue",()=>{battle=null;finishDialog()});return}
  if(z.turn===0&&!z.rival){choice("Befriend",()=>{capture(z);renderBattle()});choice("Friendly duel",()=>{z.turn=1;z.log="Use your move, or guard when your rival prepares a strong attack.";renderBattle()});return}
  if(z.turn===0){choice("Let's play",()=>{z.turn=1;z.log="Use your move, or guard when your rival prepares a strong attack.";renderBattle()});return}
  para(z.turn%3===0?"Next: strong move. Guard to counter.":"Next: light move. Use your ability or recover.");choice(power[z.a.body],()=>battleTurn("power"));choice("Guard",()=>battleTurn("guard"));
 }
 function damage(attacker,defender,move){let d=7+Math.min(attacker.level,15);if(move==="power"){if(strong[attacker.body]===defender.body)d=Math.round(d*1.4);if(strong[defender.body]===attacker.body)d=Math.round(d*.75)}if(defender.guard){d=Math.ceil(d*.25);defender.guard=false}return Math.max(1,d)}
 function capture(z){if(z.done)return;let existing=data.agents.find(a=>a.body===z.foe.body);if(!existing){if(data.agents.length>=24){z.log="Your Kami collection is full.";z.done=true;return}let a=M.agent({id:uid("kami"),name:z.foe.name,body:z.foe.body,modules:["memory","battery"]});data.agents.push(a);progress(a);data.found=[...new Set([...data.found,z.foe.body])];z.log=a.name+" joined your team!";data.active=a.id;companion=null;addXP(a,10)}else{z.log="You made a new friend! "+existing.name+" gained experience."+addXP(existing,12)}
  if(!data.found.includes(z.foe.body))data.found.push(z.foe.body);if(z.site&&!data.met.includes(z.site.id))data.met.push(z.site.id);z.done=true;save()}
 function victory(z){if(z.done)return;let a=data.agents.find(a=>a.id===z.id)||active();progress(a).wins++;data.wins++;let id=z.site?.id,first=!id||!data.records["duel:"+id];let reward=z.rival?(first?4:0):2;if(id)data.records["duel:"+id]=true;s.coins+=reward;let gain=addXP(a,z.rival?(first?24:6):15);if(!z.rival){capture(z);z.log="You won! "+z.log+" +"+reward+" coins."+gain}else{z.done=true;z.log=reward?"You won! +"+reward+" coins."+gain:"Good practice!"+gain}save()}
 function battleTurn(move){let z=battle;if(!z||z.done||!z.turn)return;let A=z.a,F=z.foe,big=z.turn%3===0;
  if(move==="guard"){A.guard=true;z.log=A.name+" guards.";if(big){let d=damage(F,A,"power");A.hp=Math.max(0,A.hp-d);F.hp=Math.max(0,F.hp-7);z.log="Blocked the strong move! Counter hit."}else{A.hp=Math.min(A.max,A.hp+3);z.log=A.name+" rests and recovers a little energy."}}
  else{F.hp=Math.max(0,F.hp-damage(A,F,"power"));z.log=power[A.body]+"!";if(F.hp>0){let d=big?damage(F,A,"power")+4:Math.max(2,Math.floor(damage(F,A,"strike")*.55));A.hp=Math.max(0,A.hp-d);z.log+=" "+F.name+" strikes back."}}
  if(F.hp<=0){victory(z)}else if(A.hp<=0){z.done=true;z.log="Good match. Your Kami can try again whenever you're ready."}else{z.turn++;if(z.turn%3===0)z.log+=" "+F.name+" is preparing a strong move — guard!"}
  renderBattle()
 }
 function openCollection(){panel("Your Kami");b.panelMode("collection");para(data.found.length+"/4 kinds discovered · "+data.fieldDone.length+"/"+fieldSites.length+" places helped");
  let grid=document.createElement("div");grid.className="kami-collection";b.body().append(grid);
  for(let a of data.agents){let n=document.createElement("button");n.type="button";n.className="kami-card"+(data.active===a.id?" selected":"");let cv=document.createElement("canvas");cv.width=80;cv.height=64;let q=cv.getContext("2d");q.imageSmoothingEnabled=false;M.sprite(q,a.body,17,12,3,0);let name=document.createElement("strong");name.textContent=a.name+" · Lv. "+level(a);let skill=document.createElement("span");skill.textContent=skills[a.body];let xp=document.createElement("span");xp.className="kami-xp";let fill=document.createElement("i");fill.style.width=(progress(a).xp%30)/30*100+"%";xp.append(fill);n.append(cv,name,skill,xp);if(data.active===a.id){let tag=document.createElement("small");tag.textContent="Travelling with you";n.append(tag)}n.onclick=()=>{data.active=a.id;companion=null;finishDialog();b.notify(a.name+" is following you.")};grid.append(n)}
  choice("Adventure journal",()=>b.journal());
 }
 function drawField(q,t,now){let x=t.tx,y=t.ty,done=data.fieldDone.includes(t.id)||(fieldJob&&fieldJob.t.id===t.id&&fieldJob.phase==="return");
  if(t.action==="Grow"){rect(q,x-12,y-6,24,12,"#9c7756");for(let i=0;i<3;i++){let xx=x-7+i*7;rect(q,xx,y-7,2,8,done?"#517c51":"#8e8a59");if(done){rect(q,xx-2,y-12,6,5,i%2?"#e4c169":"#dd8c83");rect(q,xx,y-10,2,2,"#fff4bc")}}}
  if(t.action==="Light"){rect(q,x-2,y-4,4,15,"#6d725b");rect(q,x-5,y-16,10,13,"#5a7264");rect(q,x-3,y-14,6,8,done?"#ffe192":"#a6a99a");if(done){rect(q,x-8,y-18,16,16,"#ffe6a533")}}
  if(t.action==="Fetch"&&!done){rect(q,x-6,y-4,12,7,"#e1cba4");rect(q,x-3,y-7,7,5,"#f3e6c6");rect(q,x,y-4,2,4,"#bba17c")}
  if(t.action==="Warm"){rect(q,x-10,y-3,20,8,"#73695d");rect(q,x-7,y-7,14,6,done?"#de8b52":"#aaa598");if(done){rect(q,x-3,y-14,6,9,"#eab766");rect(q,x-1,y-17+(Math.floor(now/250)%2)*2,3,8,"#ffdc92")}}
  if(!done&&(!fieldJob||fieldJob.t.id!==t.id)){let col=M.BODIES[t.body].color;rect(q,t.x-8,t.y-17,16,14,"#365a4d");rect(q,t.x-6,t.y-15,12,10,col);rect(q,t.x-2,t.y-10,4,3,"#fff0d0")}
 }
 function startHelp(t){if(fieldJob){b.notify("Your Kami is already helping.");return}let a=data.agents.find(a=>a.id===data.active&&a.body===t.body)||data.agents.find(a=>a.body===t.body);if(!a){b.notify("Find "+M.BODIES[t.body].name+" to help here.");return}fieldJob={t,a,x:s.x,y:s.y,phase:"out",wait:0};b.notify(a.name+" is helping!")}
 function tickHelp(dt){let j=fieldJob;if(!j)return;let t=j.t;if(s.area!==t.area){fieldJob=null;return}if(Math.hypot(s.x-t.x,s.y-t.y)>155){fieldJob=null;b.notify("Stay nearby while your Kami helps.");return}
  if(j.phase==="work"){j.wait+=dt;if(j.wait>=.55)j.phase="return";return}
  let x=j.phase==="out"?t.tx:s.x,y=j.phase==="out"?t.ty:s.y,d=Math.hypot(x-j.x,y-j.y);if(d>6){let n=Math.min(d,115*dt);j.x+=(x-j.x)/d*n;j.y+=(y-j.y)/d*n;return}
  if(j.phase==="out"){j.phase="work";return}
  if(!data.fieldDone.includes(t.id)){data.fieldDone.push(t.id);s.coins+=t.reward;s.stars++;let bonus=addXP(j.a,18);b.notify(t.action==="Fetch"?"Shell found! +"+t.reward+" coins."+bonus:"Well done! +"+t.reward+" coins."+bonus);save()}fieldJob=null;companion=null
 }

 function nursery(){openCollection()}
 function keeper(){panel("Habitat keeper");para("Walk into a habitat, build it yourself, and send your Kami out to collect crystals. Each habitat is a real place you can explore.");for(let w of data.worlds)choice("Visit "+w.name,()=>{data.world=w.id;run=null;build=false;save();b.travel("kami-habitat",34,440)});if(data.worlds.length<16)choice("Create new habitat",()=>{let w=M.world({id:uid("world"),name:"Habitat "+(data.worlds.length+1)});w.tiles[M.index(6,3)]=T.resource;w.tiles[M.index(9,7)]=T.resource;w.tiles[M.index(13,2)]=T.resource;data.worlds.push(w);data.world=w.id;save();b.travel("kami-habitat",34,440)});choice("Leave",finishDialog)}
 function challenge(){let w=areaWorld();if(!w)return;panel(areaName());if(run&&!run.sim.done){para("Your Kami are exploring now.");choice("Stop expedition",()=>{run=null;finishDialog()});choice("Keep watching",finishDialog);return}para("Bring "+w.goal+" crystals to the station. Your Kami find their own paths; terrain, abilities and energy matter.");choice("Send "+active().name,()=>startRun("solo"));choice("Send two Kami together",()=>startRun("team"));choice("Race a rival Kami",()=>startRun("race"));choice("Leave",finishDialog)}
 function startRun(mode="solo"){let w=areaWorld();if(!w)return;build=false;updateBuildUI();let a=active(),other=data.agents.find(d=>d.id!==a.id);if(mode==="race"){let body=trials.find(t=>t.area===s.area)?.id==="lagoon"?"tern":trials.find(t=>t.area===s.area)?.id==="caldera"?"ember":"mycel";other=M.agent({id:"rival",name:"Rival "+M.BODIES[body].name,body,modules:["memory","battery"]})}else if(mode==="team"&&!other){b.notify("Discover another Kami to form a team.");return}run={area:s.area,sim:M.begin(w,mode==="solo"?[a]:[a,other],mode),rewarded:false};runClock=0;b.close();save();b.notify("Expedition started. Watch your Kami explore!")}
 function tick(dt){walkWild(dt);tickHelp(dt);if(!run||run.sim.done||run.area!==s.area)return;runClock+=dt;while(runClock>=.24&&!run.sim.done){runClock-=.24;M.tick(run.sim)}if(run.sim.done&&!run.rewarded){run.rewarded=true;let z=run.sim,t=trials.find(t=>t.area===s.area),a=data.agents.find(d=>d.id===z.agents[0].design.id)||active();if(z.mode==="race"){let lead=z.agents[0],rival=z.agents[1];let win=lead.delivered>rival.delivered;let msg=win?"Race won! +4 coins":lead.delivered===rival.delivered?"Race drawn":"Rival wins";if(win){s.coins+=4;msg+=addXP(a,20)}b.notify(msg+" · "+lead.delivered+"–"+rival.delivered)}else if(z.result==="Success"){let first=t&&!data.completed.includes(t.id),reward=first?8:3;s.coins+=reward;let msg="Expedition complete! +"+reward+" coins"+addXP(a,first?24:12);if(z.mode==="team"){let other=data.agents.find(d=>d.id===z.agents[1].design.id);if(other)msg+=addXP(other,12)}if(first){data.completed.push(t.id);if(M.MODULES[t.reward]&&!data.unlocked.includes(t.reward))data.unlocked.push(t.reward);msg+=" · New path unlocked!"}if(t){let prev=data.records[t.id];if(!prev||z.step<prev.steps)data.records[t.id]={steps:z.step,delivered:z.delivered}}b.notify(msg)}else b.notify("Expedition finished. Try new terrain or abilities.");save()}}
 function status(){if(fieldJob)return fieldJob.a.name+" is helping · "+fieldJob.t.name;if(run&&run.area===s.area){let z=run.sim;if(z.done)return z.mode==="race"?"Race finished · "+z.agents.map(a=>a.delivered).join("–"):z.result+" · "+z.delivered+"/"+z.world.goal+" crystals";return "Expedition · "+z.delivered+"/"+z.world.goal+" crystals · "+z.agents[0].energy+" energy"}if(build)return "Build · "+matNames[matValues.indexOf(brush)]+" · Tap ground or press A";return active().name+" · Lv. "+level(active())+" · "+data.found.length+"/4 Kami"}
 function act(o){switch(o.kind){case "atlasAgent":startBattle(o.body,o.level||1,false,o);return true;case "kamiHelp":if(!data.fieldDone.includes(o.id))startHelp(o);return true;case "kamiRival":startBattle(o.body||(active().body==="mycel"?"ember":"mycel"),o.level||1,true,o);return true;case "kamiNursery":nursery();return true;case "kamiKeeper":keeper();return true;case "kamiChallenge":challenge();return true;case "kamiBuild":toggleBuild();return true;default:return false}}
 const toolbar=document.getElementById("kami-buildbar"),toggle=document.getElementById("kami-build-toggle");
 function updateBuildUI(){if(!toolbar||!toggle)return;toggle.hidden=s.area!=="kami-habitat";toggle.textContent=build?"Done":"Build";toolbar.hidden=!build||s.area!=="kami-habitat";if(toolbar.hidden)return;toolbar.replaceChildren();for(let i=0;i<matValues.length;i++){let n=document.createElement("button");n.type="button";n.className="kami-material"+(brush===matValues[i]?" selected":"");n.textContent=matNames[i];n.style.setProperty("--mat",swatches[i]);n.onclick=()=>{brush=matValues[i];updateBuildUI()};toolbar.append(n)}let back=document.createElement("button");back.textContent="Undo";back.disabled=!undo.length;back.onclick=()=>{if(!undo.length)return;let old=undo.pop(),w=currentWorld();data.worlds[data.worlds.indexOf(w)]=old;run=null;save();b.repaint();updateBuildUI()};toolbar.append(back)}
 function toggleBuild(){if(s.area!=="kami-habitat")return;if(run&&!run.sim.done){b.notify("Stop the expedition before building.");return}run=null;build=!build;b.close();updateBuildUI();b.notify(build?"Choose a material, then tap the ground or press A.":"Habitat saved.")}
 function placeIndex(x,y,dir){let dx=dir==="left"?-CELL:dir==="right"?CELL:0,dy=dir==="up"?-CELL:dir==="down"||!dir?CELL:0;return tileAt(x+dx,y+dy)}
 function paintAt(x,y){if(!build||s.area!=="kami-habitat")return false;let w=currentWorld(),i=tileAt(x,y);if(i<0)return false;if(dragPointer!==null&&dragTile===i)return true;dragTile=i;let p=tileAt(s.x,s.y);if((brush===T.rock||brush===T.lava||brush===T.water)&&i===p){b.notify("Step away before placing this.");return true}let old=M.world(w);if(M.paint(w,i,brush)){undo.push(old);if(undo.length>40)undo.shift();run=null;b.repaint();save();updateBuildUI()}return true}
 function place(){let i=placeIndex(s.x,s.y,s.direction);if(i<0){b.notify("Walk into your habitat first.");return}let p=center(i);paintAt(p.x,p.y)}
 function tap(x,y){if(!build||s.area!=="kami-habitat")return false;return paintAt(x,y)}
 function isBuild(){return build&&s.area==="kami-habitat"}
 function close(){if(battle)battle=null}
 function open(){openCollection()}
 if(toggle)toggle.onclick=toggleBuild;
 return {data,selected:active,level,objects,wild,interactionObjects,fieldObjects,trainers,areaWorld,areaName,portalAllowed,resetVisit,terrain,paint,draw,tick,status,act,open,close,isBuild,place,tap,toggleBuild,startRun,challenge,startBattle,battleTurn,getBattle:()=>battle,getRun:()=>run,paintAt,progress};
}
root.KamiWorld={create,newAreas,trials,center,tileAt};
})(globalThis);
