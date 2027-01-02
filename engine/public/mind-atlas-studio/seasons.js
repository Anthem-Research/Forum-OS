// Household time follows the simulation, including when the explorer sails away.
(function(root){
"use strict";
const T=root.IslandTerrain;
const stages=["Setting out","Stone foundations","Timber frame","Rafters","Wall boards","Roof tiles","Fitting the room"];
const crafts=["Pottery","Gardening","Joinery","Natural history","Cooking","Stonework"];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function create(life,bridge,saved){
 const state={clay:0,jars:0,wood:0,herbs:0,shells:0,discoveries:[],spots:{},...saved};
 const homes=()=>life.houses.filter(b=>!b.frame&&life.flat(b.x,b.z,.65)&&life.agents.some(a=>a.home===b.id));
 const day=()=>Math.floor(life.clock/180)+1;
 const owner=b=>life.agents.find(a=>a.home===b.id);
 const craft=b=>crafts[Math.max(0,life.agents.indexOf(owner(b)))%crafts.length];
 const rain=()=>!!life.adventure?.weather.rain;
 const low=()=>life.clock%90<45;
 function memory(b,note){
  b.diary=[{day:day(),note},...(b.diary||[])].slice(0,6);life.mark();
 }
 function record(text){
  if(!state.discoveries.includes(text))state.discoveries.push(text);
  life.mark();
 }
 function raise(b,help=false){
  if(!b?.frame||!life.flat(b.x,b.z,.65))return false;
  const f=b.frame;
  if(help){if(f.helped)return false;f.helped=true;f.next=Math.max(life.clock+1,f.next-18);life.mark();return true;}
  if(life.clock<f.next)return false;
  f.step++;f.helped=false;f.next=life.clock+28+(rain()?12:0);
  if(f.step>=stages.length){
   delete b.frame;b.moved=life.clock;memory(b,"Moved into the cottage.");life.announce(owner(b).name+" has moved in. Tap the cottage to look inside.");
  }
  life.mark();return true;
 }
 function start(b,a){
  b.frame={step:0,next:life.clock+16+life.agents.indexOf(a)*8};
  life.mark();
 }
 function tick(){
  for(const b of homes()){
   const a=owner(b);
   if(!b.diary)memory(b,"Settled here to practise "+craft(b).toLowerCase()+".");
   if(b.jar&&rain()&&!b.full){b.full=true;memory(b,"Rain filled the clay jar.");}
   if(b.bed&&b.watered&&life.clock>=b.watered+38&&!b.ripe){b.ripe=true;memory(b,"The herb bed is ready.");}
   if(b.bed&&rain()&&!b.watered)b.watered=life.clock;
   if(life.clock%180>=112&&b.practice!==day()&&a.food>=45&&a.water>=45&&distance(a,b)<1.5){
    b.practice=day();b.skill=(b.skill||0)+1;
    const c=craft(b);
    if(c==="Joinery")state.wood++;if(c==="Pottery")state.clay++;
    if(c==="Gardening")state.herbs++;
    if(c==="Natural history")record("An illustrated bird list");
    if(c==="Cooking")a.food=Math.min(100,a.food+15);
    if(c==="Stonework")state.shells++;
    memory(b,["Shaped a lump of clay.","Dried a bundle of herbs.","Cut a shelf board.","Sketched birds at dusk.","Baked a loaf.","Polished a shell."][crafts.indexOf(c)]);
   }
  }
 }
 function spot(k,p){
  const key=k+":"+Math.round(p.x*2)+","+Math.round(p.z*2);
  return state.spots[key]||{};
 }
 // Observing does not allocate a save record for each tapped shoreline pixel.
 function use(k,p,act){
  const key=k+":"+Math.round(p.x*2)+","+Math.round(p.z*2);
  const q=state.spots[key]??={};
  const b=k==="house"?p:null,a=b&&owner(b),s=state;
  if(life.paused)return "Resume the island first.";
  const done=msg=>{if(b)memory(b,msg);life.mark();return msg;};
  if(act==="help")return raise(b,true)?done("You helped with "+stages[b.frame.step].toLowerCase()+"."):"The builder has this stage in hand.";
  if(act==="dig"){
   if(q.dig===day())return "Let the bank settle until tomorrow.";
   q.dig=day();s.clay+=rain()?3:2;record("Clay from the spring");return done(rain()?"Soft mud yielded three lumps.":"Two lumps of clay. Rain softens the bank.");
  }
  if(act==="branch"){
   if(q.cut===day())return "No more dry branches today.";
   q.cut=day();s.wood++;return done("One fallen branch for the workbench.");
  }
  if(act==="nest"){
   if(q.nest)return "A nest is already here.";
   if(s.wood<1)return "Find a fallen branch under a tree.";
   s.wood--;q.nest=life.clock+30;record("A shelter in the canopy");return done("Come back in 30 seconds to check the nest.");
  }
  if(act==="watch"){
   if(!q.nest||life.clock<q.nest)return "The nest is quiet.";
   if(q.bird===day())return "The gull is resting. Visit again tomorrow.";record("A nesting gull");q.bird=day();
   for(const n of life.nodes)if(n.kind==="berries"&&distance(n,p)<5)n.stock=Math.min(12,n.stock+2);
   return done("A gull has settled here. Nearby bushes gained fruit.");
  }
  if(act==="fungi"){
   if(!rain()&&!(life.clock%180>=92&&life.clock%180<124))return "Look under the roots during rain or just after.";
   if(q.fungi===day())return "Leave the rest to spread spores.";
   q.fungi=day();s.herbs++;record("Rain mushrooms");return done("Found mushrooms for the cooking pot.");
  }
  if(act==="shell"){
   if(!low())return "Wait for the tide to fall.";
   if(q.shell===day())return "This pool needs another day.";
   q.shell=day();s.shells++;record("A spiral shell");return done("A spiral shell for a cabinet.");
  }
  if(act==="reef"){
   if(low())return "Fish return at high tide.";
   record("A school among the kelp");return done("You sketched fish sheltering between the fronds.");
  }
  if(act==="cave"){
   if(!low()||rain())return "The chamber opens at low tide in dry weather.";
   if(!homes().some(x=>x.lamp))return "Make a lantern in a cottage first.";
   record("The hidden chamber");if(!q.cave){s.clay+=2;q.cave=true;}
   return done("Lantern light reveals a seam of clay in the rock.");
  }
  if(!a||b.frame)return "Wait until the cottage is ready.";
  if(act==="fire"){
   if(s.clay<2)return "Dig two lumps of clay at a spring.";
   s.clay-=2;s.jars++;record("Fired pottery");return done("Fired a rain jar in the hearth.");
  }
  if(act==="jar"&&!b.jar&&s.jars){s.jars--;b.jar=true;b.full=rain();return done("Set a jar under the eaves.");}
  if(act==="lamp"&&!b.lamp&&s.clay&&s.wood){s.wood--;s.clay--;b.lamp=true;return done("Made a lantern for the tidal cave.");}
  if(act==="bed"&&!b.bed&&s.wood>=2){s.wood-=2;b.bed=true;return done("Built a raised herb bed.");}
  if(act==="water"&&b.bed&&b.full&&!b.watered){b.watered=life.clock;b.full=false;return done("Watered the herb bed.");}
  if(act==="drink"&&b.full){b.full=false;a.water=100;return done("Shared the stored rainwater.");}
  if(act==="pick"&&b.ripe){b.ripe=false;b.watered=0;s.herbs+=2;return done("Hung two bundles of herbs to dry.");}
  if(act==="shelf"&&!b.shelf&&s.wood&&s.shells){s.wood--;s.shells--;b.shelf=true;return done("Made a shelf for the shell collection.");}
  if(act==="supper"&&s.herbs&&b.meal!==day()){
   const other=homes().filter(x=>x!==b).sort((x,y)=>distance(x,b)-distance(y,b))[0];
   if(!other)return "A neighbour needs to finish moving in.";
   s.herbs--;b.meal=day();const guest=owner(other);
   for(const v of [guest,a])v.food=Math.min(100,v.food+35);
   b.friend=guest.name;other.friend=a.name;
   memory(other,"Shared supper with "+a.name+".");return done("Shared supper with "+guest.name+".");
  }
  return "Check the materials in the basket.";
 }
 return {state,day,owner,craft,rain,low,start,raise,tick,use,spot,stages};
}
root.IslandSeasons={create,stages};
})(globalThis);
