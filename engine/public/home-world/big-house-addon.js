/* Big House Addon. Host supplies the save object, panel controls and avatar. */
(function(root){
"use strict";
function create(b){
 const s=b.get(),a=s.bigHouse??={stage:0,found:[],dollars:0,built:false};
 const pad=b.activityCanvas(),q=pad.getContext("2d");
 let night=0,t=0,x=0,jump=0,step=0,open=false,view="",note="",floor=1;
 const gems=[[66,89],[174,171],[270,75],[402,106],[343,214],[89,205]];
 const fill=(x,y,w,h,c)=>{q.fillStyle=c;q.fillRect(x,y,w,h)};
 function oval(x,y,w,h,c){q.fillStyle=c;q.beginPath();q.ellipse(x,y,w,h,0,0,7);q.fill()}
 function poly(c,...pts){q.fillStyle=c;q.beginPath();for(let i=0;i<pts.length;i+=2)q.lineTo(pts[i],pts[i+1]);q.closePath();q.fill()}
 function text(str,x,y,size=15){q.fillStyle="#fff5cc";q.font="bold "+size+"px system-ui";q.textAlign="center";q.fillText(str,x,y)}
 function gem(x,y,r){poly("#9af9ff",x-r,y,x-r*.55,y-r*.55,x+r*.55,y-r*.55,x+r,y,x,y+r);poly("#3894ed",x-r,y,x+r,y,x,y+r);poly("#ddffff",x-r*.45,y,x,y-r*.53,x+r*.45,y,x,y+r)}
 function page(title,v){b.panel(title);b.houseLayout?.();view=v;open=true;t=0;note="";pad.hidden=false}
 function stage(n){a.stage=n;b.save();show()}
 function show(){
  x=30;step=a.cover||0;jump=0;
  if(a.stage===1){page("Witches’ Island","witch");b.para("The night witches flew you here. Pass three challenges to get home.");b.choice("Start",()=>stage(2),true)}
  if(a.stage===2){page("1 / 3   Jump the pig","pig");b.para("Jump when the pig reaches the gold stripe.");b.choice("Jump!",()=>{if(!jump)jump=.94},true)}
  if(a.stage===3){page("2 / 3   Sleeping dinosaur","dino");b.para("Move when you see Zzz. Hide behind each rock when the dinosaur stirs.");b.choice("Sneak to the next rock",()=>{if(t%4<2.5){step++;a.cover=step%4;b.save();t=2.5;note="Hidden!";if(step===4)stage(4)}else{step=0;a.cover=0;b.save();note="He heard you! Try again."}},true)}
  if(a.stage===4){page("3 / 3   The dragon","dragon");b.para("Wait for the fire to stop. Tap the gold door under the wing.")}
  if(a.stage===5){page("Inside the blue dragon","cave");b.para("Tap the blue crystals to find all six diamonds.")}
  if(a.stage===6){page("The way home","prize");b.para("The giant diamond opened a way home. Keep all six!");b.choice("Go home",()=>{if(a.stage!==6)return;if(s.vehicle||b.airborne?.()){b.para("Land and leave your vehicle first. Reopen the Journal on foot.");return;}a.stage=7;a.dollars=6000000;s.hour=7;s.day++;if(s.area==="home"){s.x=93;s.y=112;b.reload?.()}else b.travel("home",93,112);b.save();show()},true)}
  if(a.stage===7){page("The big house","house");b.para("6 diamonds  ·  $"+a.dollars.toLocaleString("en-US"));if(!a.built)b.choice("Build 60,000,000 floors · $6,000,000",()=>{if(a.built||a.dollars<6000000)return;a.dollars=0;a.built=true;b.reload?.();b.save();lift()},true);else b.choice("Ride to the moon",lift,true)}
 }
 function lift(){page("Moon lift","lift");floor=1;b.choice("Ground floor",show,true)}
 function room(){page("Moon bedroom","moon");b.choice("Sleep until morning",()=>{s.hour=7;s.day++;b.save();b.close();b.notify("Good morning from the moon!")},true);b.choice("Ground floor",show,true)}
 function tap(px,py){
  if(!open)return;
  if(view==="pig"&&!jump)jump=.94;
  if(view==="dragon"&&Math.abs(px-300)<34&&py>132&&py<227){if(t%4<2)note="Too hot! Wait for the pause.";else stage(5)}
  else if(view==="cave"){let i=gems.findIndex(([u,v])=>Math.hypot(u-px,v-py)<32);if(i<0||a.found.includes(i))return;
   if(i===5&&a.found.length<5){note="Find the five small ones first.";return}
   a.found.push(i);note="";b.save();if(a.found.length===6)stage(6)}
 }
 pad.addEventListener("pointerdown",e=>{const r=pad.getBoundingClientRect();tap((e.clientX-r.left)*480/r.width,(e.clientY-r.top)*270/r.height)});
 function draw(dt){
  if(!open)return;t+=dt;
  fill(0,0,480,270,"#142545");
  for(let i=0;i<85;i++)fill(i*117%479,i*i*13%218,2,2,"#ede5be");
  oval(408,50,30,30,"#ffe6ad");
  for(let i=0;i<8;i++)poly("#274450",i*72-80,220,i*72,98+i%3*24,i*72+100,220);
  fill(0,209,480,65,"#31504d");fill(0,209,480,5,"#739976");
  if(view==="witch"){
   for(let i=0;i<3;i++){let u=110+i*126,v=112+Math.sin(t*2+i)*12;fill(u-45,v+14,90,4,"#cd955f");poly("#945fa5",u-23,v+12,u,v-24,u+23,v+12);oval(u,v-22,12,13,"#94c497");poly("#080f28",u-25,v-29,u-9,v-32,u+7,v-63,u+14,v-32,u+25,v-29);fill(u-6,v-21,3,3,"#102437");fill(u+4,v-21,3,3,"#102437")}
   b.person(q,240,204,"Kid")
  }else if(view==="pig"){
   jump=Math.max(0,jump-dt);let h=85*Math.sin(Math.PI*jump/.94),u=445-t*150;
   fill(137,210,65,6,"#f9ce68");b.person(q,102,201-h,"Kid",1,1);
   for(let k of [-16,12])fill(u+k,194,7,16,"#c77679");oval(u,185,31,19,"#ef9595");oval(u-24,177,17,17,"#ffb0a5");poly("#d96177",u-36,165,u-25,149,u-22,169);oval(u-39,182,10,7,"#dc7185");fill(u-30,172,4,4,"#231f35");text("Oink!",u,139);
   if(Math.abs(u-102)<36&&h<44){t=0;jump=0;note="Try again!"}else if(u<45){stage(3);return}
  }else if(view==="dino"){
   oval(252,136,107,51,"#60966b");oval(353,139,53,33,"#88b97d");poly("#60966b",180,118,41,160,188,174);
   for(let i=0;i<6;i++)poly("#ce995b",161+i*27,110,170+i*27,75,190+i*27,109);
   if(t%4<2.5){note="";fill(358,133,15,3,"#102437");text("Zzz",368,86,22)}else oval(365,133,5,6,"#102437");
   b.person(q,54+step*94,193,"Kid");for(let i=0;i<4;i++)oval(54+i*94,202,32,20,"#687787");
   text(t%4<2.5?"Sneak now":"Hide!",240,34,19)
  }else if(view==="dragon"){
   oval(308,140,125,65,"#3676a4");oval(167,137,62,41,"#5398bc");poly("#659fc8",213,121,251,31,384,64,351,95,418,140,295,114);oval(149,125,6,7,"#ffda79");
   fill(280,149,40,61,"#f2b951");fill(285,154,30,56,"#935331");oval(308,181,3,3,"#fff3ab");
   if(t%4<2){poly("#e96437",117,151,6,116,37,158,0,190,122,165);poly("#ffdb77",116,156,22,144,55,162,30,171);text("Fire!",235,32)}else {note="";text("Open the door!",240,31);}
   b.person(q,58,205,"Kid")
  }else if(view==="cave"){
   fill(0,0,480,270,"#103763");for(let i=0;i<34;i++){let u=i*15;poly("#1d5383",u,0,u+10,25+i*31%54,u+24,0);poly("#145181",u,270,u+9,241-i*13%44,u+25,270)}
   gems.forEach(([u,v],i)=>{if(!a.found.includes(i))gem(u,v+3*Math.sin(t+i),i===5?42:15)});text(a.found.length+" / 6",240,28)
  }else if(view==="prize"){for(let i=0;i<5;i++)gem(110+i*65,62,19);gem(240,146,72)}
  else if(view==="moon"){
   fill(0,0,480,270,"#b97750");fill(28,19,424,161,"#0c1c3c");oval(326,88,54,54,"#4a95cc");oval(308,71,29,15,"#80b884");oval(343,110,17,26,"#80b884");fill(0,179,480,91,"#d9b77c");b.prop(q,"bed",65,124,88,132);b.person(q,191,212,"Kid");text("Floor 60,000,000",130,51)
  }else{
   if(view==="lift"){floor=Math.round(1+59999999*Math.min(1,t/4));if(t>=4){room();return}}
   if(a.built){fill(190,0,100,215,"#b97c54");for(let i=0;i<9;i++)for(let j=0;j<3;j++)fill(201+j*28,(i*26+(view==="lift"?t*140:0))%215,14,12,"#ffdc87");fill(226,176,28,39,"#4b3544")}
   b.person(q,154,206,"Kid");text(view==="lift"?"Floor "+floor.toLocaleString("en-US"):"6 diamonds",240,250)
  }
  if(note)text(note,240,250);
 }
 function tick(dt){
  if(a.stage||s.vehicle||b.airborne?.()||!["town","home","nature","coast"].includes(s.area))return;
  if(s.hour<19&&s.hour>=6){night=0;return}
  if(!night)b.notify("Night witches! Sleep now or face three challenges.");
  night+=dt;if(night>=18)stage(1)
 }
 function menu(){if(a.stage)b.choice(a.built?"Moon house · 6 diamonds":a.stage===7?"Build the big house":"Return to Witches’ Island",show)}
 return {tick,menu,draw,tap,lift,rest:()=>night=0,close:()=>{open=false},get open(){return open}};
}
root.BigHouseAddon={create};
})(globalThis);
