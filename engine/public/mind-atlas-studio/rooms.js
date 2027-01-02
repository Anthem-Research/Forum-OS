(function(root){
"use strict";
function picture(canvas,l,k,b){
 const s=l.seasons,q=s.spot(k,b),c=canvas.getContext("2d"),t=l.clock;
 const ink="#292f2c",oak="#995c37",pine="#5b7249",cream="#efe1bc",sun="#edb452",red="#ae4930",dark="#334648";
 const rand=root.Botany.random(278+Math.round(b.x*413+b.z*205));
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,420,252);c.lineJoin="round";c.lineCap="round";
 function path(p,col,w=.85){
  c.beginPath();for(const v of p)c.lineTo(...v);
  if(col){c.closePath();c.fillStyle=col;c.fill();}
  if(w){c.lineWidth=w;c.strokeStyle=ink;c.stroke();}
 }
 function dot(x,y,r,col,w=.7){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=col;c.fill();c.lineWidth=w||.1;c.strokeStyle=ink;if(w)c.stroke();}
 function line(x,y,u,v,w=.65){path([[x,y],[u,v]],null,w);}
 const xy=(x,z,y)=>[211+x-z,81+.46*(x+z)-y];
 function box(x,z,y,a,d,h,col,side=oak,front=col){
  let A=xy(x,z,y+h),B=xy(x+a,z,y+h),C=xy(x+a,z+d,y+h),D=xy(x,z+d,y+h);
  path([B,C,xy(x+a,z+d,y),xy(x+a,z,y)],side);
  path([D,C,xy(x+a,z+d,y),xy(x,z+d,y)],front);
  path([A,B,C,D],col);
 }
 function bloom(x,y,r){
  for(let i=0;i<15;i++)dot(x+(rand()-.5)*r*1.25,y+(rand()-.5)*r*.72,r*(.15+.21*rand()),[pine,"#798445","#495f41","#93a353"][i%4],.42);
 }
 if(k==="house"){
  const phase=b.frame?.step??7,evening=t%180>137,warm=evening||s.rain()||b.lamp;
  const wall=["#d9c3a2","#adc0ac","#daab77","#b3c6c5","#e4d8ae"][l.agents.indexOf(s.owner(b))%5]||cream;
  box(0,0,-7,181,161,7,"#c1ac83","#716357","#988674");
  if(phase>0)for(let i=0;i<10;i++){
   box(i*18,0,0,18,160,3,phase>1?(i%2?"#bc9462":"#c59d6b"):"#b2a694");
   for(let j=0;j<6;j++){const z=rand()*135;line(...xy(i*18+6,z,3),...xy(i*18+6,z+rand()*22,3),.26);}
  }
  if(phase<7){
   for(const x of [3,172])for(const z of [4,151])box(x,z,3,5,5,phase>=2?64:16,oak);
   if(phase>=2)for(const z of [4,151])box(2,z,64,175,5,5,oak);
   if(phase>=3)for(let x=3;x<=173;x+=34){
    const peak=xy(x,80,88);
    for(let z of [6,153]){line(...xy(x,z,68),...peak,4);line(...xy(x+1,z,69),...xy(x+1,80,89),1);}
   }
   if(phase>=4)for(let j=0;j<7;j++)box(4,7,3+8*j,4,140,8,cream);
   if(phase>=5)for(let i=0;i<(phase===5?5:10);i++){
    let x=2+i*18;path([xy(x,1,70),xy(x,80,90),xy(x+18,80,90),xy(x+18,1,70)],dark);
   }
   for(let j=0;j<5;j++)box(53,117,4+j*4,83-j*6,11,4,"#d8a577");
   for(let j=0;j<4;j++)box(23+j*12,82,4,10,12,8,"#a09b8d");
  }else{
   box(0,0,3,6,160,70,cream,wall);
   box(6,0,3,174,6,70,cream,oak,wall);
   for(let j=0;j<=10;j++)line(...xy(6,10+j*14,4),...xy(6,10+j*14,71),.34);
   box(6,49,28,2,57,36,oak,warm?"#f6c668":"#86b4ba");
   for(let z of [49,77,104])box(8,z,28,2,2,36,cream);
   box(7,46,26,6,64,3,cream);
   for(let x=24;x<175;x+=11)line(...xy(x,6,4),...xy(x,6,70),.28);
   box(24,10,3,67,22,24,oak,"#683c2c","#925437");
   box(21,9,27,72,25,3,cream);
   for(let j=0;j<3;j++)box(25+j*21,32,7,18,1,17,oak);
   for(let j=0;j<6;j++)box(34+j*8,19,30,5,6,4+rand()*9,[red,pine,cream][j%3]);
   box(23,7,50,65,10,2,cream);
   for(let j=0;j<7;j++)box(26+j*8,9,52,5,6,6+rand()*9,[red,dark,cream][j%3]);
   box(119,9,3,42,26,33,"#55605b",ink,dark);box(130,36,8,21,2,17,ink);
   box(134,38,10,13,1,11,sun);box(133,16,36,11,11,43,dark);
   box(25,69,4,122,56,.4,"#a55841");
   for(let i=0;i<4;i++)line(...xy(28,74+i*14,5),...xy(143,74+i*14,5),.63);
   for(let x of [61,112])for(let z of [80,105])box(x,z,5,3,3,22,oak);
   box(58,76,27,61,36,4,"#ddac72");
   for(let x of [70,104])dot(...xy(x,94,32),5,cream);
   box(83,92,31,7,8,9,b.lamp?sun:pine);
   box(15,113,4,30,42,12,oak);box(14,111,16,32,44,6,cream);box(14,126,22,32,27,2,"#5b837c");
   if(b.jar)box(156,64,4,15,17,19,b.full?"#6aa5b1":oak,red,red);
   if(b.shelf){box(8,18,39,14,27,3,oak);dot(...xy(14,29,48),6,cream);}
   if(b.bed){box(138,132,4,38,20,9,oak);for(let i=0;i<3;i++)bloom(...xy(143+i*12,141,15),b.ripe?13:7);}
   if(warm){
    const g=c.createRadialGradient(234,123,4,234,123,104);g.addColorStop(0,"#ffdb7299");g.addColorStop(1,"#f8ad2700");c.fillStyle=g;c.fillRect(0,0,420,252);
   }
  }
  const [x,y]=xy(118,120,5);
  line(x-3,y,x-3,y-15,3);line(x+4,y,x+3,y-15,3);path([[x-6,y-11],[x-5,y-28],[x+5,y-28],[x+7,y-11]],red);dot(x,y-33,5,"#d0a27d");dot(x-1,y-37,4,ink);line(x-4,y-24,x-12,y-17,3);
 }else{
  const sea=k==="sea",level=sea&&s.low()?162:115;
  path([[15,103],[102,69],[368,69],[405,103],[405,223],[14,223]],sea?"#897961":"#ad8960");
  path([[15,103],[105,68],[367,68],[405,103]],sea?"#c7b086":"#939b5e");
  for(let j=0;j<480;j++){let x=18+rand()*380,y=105+rand()*115;line(x,y,x+rand()*3,y-1,.35);}
  if(sea){
   path([[34,203],[44,152],[78,117],[135,125],[161,169],[179,203]],q.cave?"#e6b978":"#333937");
   for(let i=0;i<10;i++)dot(36+i*13,151-Math.sin(i*.32)*34,9+rand()*8,"#9b9682");
   path([[15,level],[405,level],[405,223],[15,223]],"#408995ba");
   for(let j=0;j<34;j++){let x=24+rand()*344,y=level+rand()*(217-level);line(x,y,x+rand()*16,y,.45);}
   for(let i=0;i<7;i++){
    let x=224+rand()*146,y=192+rand()*22;
    path([[x,y],[x-7,y-21],[x,y-46],[x+5,y-24]],pine);
    if(!s.low()){path([[x-22,y-65],[x-16,y-69],[x-4,y-66],[x,y-71],[x,y-62],[x-4,y-66],[x-15,y-61]],cream);dot(x-18,y-66,1,ink);}
   }
   if(s.low())for(let i=0;i<5;i++)dot(197+i*25,130+rand()*18,4,cream);
  }else{
   for(let j=0;j<10;j++){
    let x=174+rand()*46,y=90;
    for(let i=0;i<6;i++){const u=x+(j-5)*5+rand()*18-9,v=y+rand()*20+3;line(x,y,u,v,5-i*.82);x=u;y=v;}
   }
   path([[167,94],[185,55],[169,27],[191,45],[236,15],[207,57],[248,95],[200,81]],oak);
   for(let j=0;j<9;j++)bloom(105+rand()*195,29+rand()*32,48);
   if(k==="spring"){path([[21,96],[93,78],[163,85],[97,106],[56,119],[38,205],[15,218]],"#7eacac");for(let j=0;j<7;j++)dot(94+j*14,130+rand()*41,9,red);}
   if(q.nest){dot(264,50,10,oak);if(q.nest<=t){dot(266,41,7,cream);dot(270,39,1,ink);}}
   for(let i=0;i<4;i++){line(296+i*17,195,296+i*17,179,3);dot(296+i*17,177,7,s.rain()?red:cream);}
  }
 }
 if(s.rain())for(let i=0;i<106;i++){let x=rand()*420,y=rand()*238;line(x,y,x-3,y+10,.28);}
}
function open(l,k,b,save){
 const s=l.seasons,el=document.createElement("dialog");el.id="cutaway";
 el.innerHTML='<header><h2></h2><button aria-label="Close">×</button></header><canvas width="840" height="504"></canvas><p></p><div class="inventory"></div><nav></nav><output role="status"></output><details><summary>Notebook</summary><section></section></details>';
 document.getElementById("stage").append(el);
 const get=t=>el.querySelector(t),house=k==="house",a=house&&s.owner(b),v=s.state;
 get("button").onclick=()=>el.close();
 let stamp="";
 function refresh(){
  const q=s.spot(k,b),f=b.frame;
  const key=JSON.stringify([s.day(),s.low(),s.rain(),l.clock%180>137,q.nest<=l.clock,f,b.diary,b.ripe,b.full,b.watered,v.herbs,v.wood,v.clay,v.shells,v.discoveries.length]);
  if(key===stamp)return;stamp=key;
  picture(get("canvas"),l,k,b);
  const title=get("h2"),note=get("p"),buttons=get("nav");buttons.replaceChildren();
  function option(text,id){
   const btn=document.createElement("button");btn.textContent=text;
   btn.onclick=()=>{get("output").textContent=s.use(k,b,id);save();stamp="";refresh();};
   buttons.append(btn);
  }
  if(house){
   title.textContent=(a?.name||"Island")+"’s "+(f?"building site":"cottage");
   if(f){
    note.textContent=(f.step+1)+" of 7 · "+s.stages[f.step]+". "+(f.helped?"You helped with this stage.":"The owner returns between meals.");
    if(!f.helped)option("Lend a hand","help");
   }else{
    note.textContent=s.craft(b)+" · "+(b.skill||0)+" evenings of practice"+(b.friend?" · Friends with "+b.friend:"");
    option("Fire jar · 2 clay","fire");
    if(!b.jar&&v.jars)option("Set out jar","jar");
    if(!b.lamp)option("Lantern · clay + branch","lamp");
    if(!b.bed)option("Herb bed · 2 branches","bed");
    if(b.full){option("Drink rainwater","drink");if(b.bed&&!b.watered)option("Water bed","water");}
    if(b.ripe)option("Pick herbs","pick");
    if(!b.shelf)option("Shelf · shell + branch","shelf");
    if(b.meal!==s.day())option("Invite neighbour · 1 herb","supper");
    if(b.jar)note.textContent+=b.full?" · Full jar":" · Empty jar";
    if(b.bed)note.textContent+=b.ripe?" · Ripe herbs":b.watered?" · Sprouting":" · Dry soil";
   }
  }else if(k==="spring"){
   title.textContent="The clay bank";note.textContent="Rain softens the clay. Fire it in a finished cottage to store rainwater.";option("Dig clay","dig");
  }else if(k==="tree"){
   title.textContent="Under the roots";note.textContent="Rain brings mushrooms. A nesting gull helps nearby berries grow.";
   option("Find a branch","branch");option("Look for mushrooms","fungi");
   if(!q.nest)option("Make nest · 1 branch","nest");else option("Watch the nest","watch");
  }else{
   title.textContent="The tidal cave";note.textContent=(s.low()?"Low tide":"High tide")+" · Tide turns in "+Math.ceil(45-l.clock%45)+" s. Take a lantern into the chamber when the water falls.";
   option("Look for shells","shell");option("Study kelp","reef");option("Enter cave","cave");
  }
  get(".inventory").textContent=v.clay+" clay   ·   "+v.wood+" branches   ·   "+v.herbs+" herbs   ·   "+v.shells+" shells   ·   "+v.jars+" jars";
  get("section").textContent=[...(b.diary||[]).map(d=>"Day "+d.day+" · "+d.note),...v.discoveries].join("\n")||"Find clay at a spring, branches under trees and shells in the sea.";
 }
 el.showModal();refresh();
 const timer=setInterval(()=>{if(k==="sea")get("p").textContent=get("p").textContent.replace(/[0-9]+ s\./,Math.ceil(45-l.clock%45)+" s.");refresh();},1000);
 el.onclose=()=>{clearInterval(timer);el.remove();save();};
}
root.IslandSeasons.open=open;
})(globalThis);
