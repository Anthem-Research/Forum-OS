(function(){
"use strict";
const $=id=>document.getElementById(id),P=Patterns,D=WorldDesign,canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d");
let r={...P.generate(480),kind:"house",paint:1,form:0,detail:70},angle=.64,frame;
function render(){
 const W=canvas.width=Math.min(900,Math.ceil(canvas.clientWidth*1.65)),H=canvas.height=Math.ceil(W*canvas.clientHeight/canvas.clientWidth);
 if(!W||!H)return;
 const rng=Botany.random(123),m=D.meshBuilder();
 const k=r.kind,sea=["fish","dock","boat","seal","sea","island"].includes(k);
 const ocean=k==="sea"?P.ocean(r):[[.12,.37,.49],[.36,.68,.68]];
 if(sea){
  m.box(0,-.23,0,2.25,.22,2.25,ocean[0]);
  const size=18,w=2.25/size;
  for(let i=0;i<size;i++)for(let j=0;j<size;j++){
   const x=i*w-1.125,z=j*w-1.125,t=Math.max(0,Math.min(1,(i+j)/36+(k==="sea"?(r.pitch-50)*.006:0)+rng()*.09));
   const col=ocean[0].map((v,a)=>v+(ocean[1][a]-v)*t);
   m.quad([x,0,z],[x,0,z+w],[x+w,0,z+w],[x+w,0,z],col);
   if(rng()<(k==="sea"?r.detail*.004:.1))m.line([x,.005,z],[x+.076,.005,z+.018]);
  }
 }else{
 m.box(0,-.25,0,2.25,.22,2.25,[.75,.72,.64]);m.box(0,-.03,0,2.25,.03,2.25,[.7,.73,.43]);
 if(k==="house")for(let j=0;j<8;j++)m.box(rng()*.04,.002,.51+j*.08,.25+rng()*.05,.008,.078,[.82,.76,.59]);
 for(let j=0;j<350;j++){
  const x=rng()*2.19-1.095,z=rng()*2.19-1.095;
  if(Math.abs(x)<.57&&Math.abs(z)<.5||Math.abs(x)<.16&&z>0)continue;
  const y=rng()*.044;
  m.tri([x,0,z],[x+.018,y,z+.012],[x+.018,0,z],j%3?[.46,.54,.23]:[.93,.82,.46]);
 }
 for(let j=0;j<12;j++){
  const x=.68+rng()*.29,z=.32+rng()*.6;
  m.tube([x,0,z],[x,.025+rng()*.09,z],.065,.044,[.74,.7,.56],6);
 }
 }
 const env={level:3,exposure:.2,coast:0};
 const scene=[D.instance(m.out(),0,0,0)];
 if(k==="house")scene.push(D.instance(D.houseTemplate(r.seed,env,r),0,0,0),D.instance(D.botanicalTemplate("conifer",1,false),-.88,0,.23,1.04),D.instance(D.botanicalTemplate("conifer",2,false),-.78,0,.69,.57));
 else if(k==="island"){
  const land=IslandTerrain.mesh(IslandTerrain.initial(r.seed,r));
  land.l=land.cliff;
  scene.push(D.instance(land,0,.003,0,.055,0,2.3));
 }else if(k!=="sea"){
  const obj=k==="plant"?D.speciesTemplate(P.specimen(r,"Study")):IslandArt.preview(r);
  const size=({station:.53,mill:.69,camp:.76,market:.86,bakery:.81,sawmill:.84,trade:.77,research:.77,basalt:.74,grove:.81,player:1.25,resident:1.45,hare:1.9,deer:1.16,butterfly:2.7,fish:1.72,seal:1.48,gull:1.4,berries:1.6,spring:1.35})[k]||1;
  let floor=Infinity;for(let i=1;i<obj.p.length;i+=3)floor=Math.min(floor,obj.p[i]);
  scene.push(D.instance(obj,k==="camp"?-.28:0,(k==="gull"||k==="butterfly"?.57:sea?.055:.006)-floor*size,k==="dock"?-.64:0,size));
 }
 const mesh=D.combine(scene);
 const img=ctx.createImageData(W,H),pix=img.data,depth=new Float32Array(W*H).fill(-10),light=new Float32Array(W*H);
 const C=Math.cos(angle),S=Math.sin(angle),scale=Math.min(W/3.6,H/3.04);
 function point(x,y,z){let d=S*x+C*z;return [W*.5+scale*(x*C-z*S),H*.6+scale*(d*.5-y*.866),.866*d+.5*y];}
 function tri(a,b,c,col,lum,shadow){
  let u=b[0]-a[0],v=b[1]-a[1],w=c[0]-a[0],t=c[1]-a[1],det=u*t-v*w;
  if(Math.abs(det)<.001)return;
  let x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
  for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=y1;y++)for(let x=x0;x<=x1;x++){
   const p=((x-a[0])*t-(y-a[1])*w)/det,q=((y-a[1])*u-(x-a[0])*v)/det;
   if(p<0||q<0||p+q>1)continue;
   const d=a[2]+p*(b[2]-a[2])+q*(c[2]-a[2]),k=y*W+x;
   if(shadow){if(depth[k]>-9&&Math.abs(depth[k]-d)<.012)light[k]=.63;continue;}
   if(d<=depth[k])continue;
   depth[k]=d;light[k]=lum;
   for(let j=0;j<3;j++)pix[k*4+j]=col[j]*255;
  }
 }
 for(const shadow of [false,true])for(let i=0;i<mesh.p.length;i+=9){
  const pts=[];
  for(let j=i;j<i+9;j+=3){
   const x=mesh.p[j],y=mesh.p[j+1],z=mesh.p[j+2];
   pts.push(shadow?point(x-y*.64,0,z-y*.32):point(x,y,z));
  }
  if(shadow&&mesh.p[i+1]<.025)continue;
  const n=mesh.n;
  tri(...pts,mesh.c.subarray(i,i+3),.73+.34*Math.max(0,n[i]*.58+n[i+1]*.78+n[i+2]*.32),shadow);
 }
 for(let i=0;i<mesh.l.length;i+=6){
  let a=point(...mesh.l.subarray(i,i+3)),b=point(...mesh.l.subarray(i+3,i+6)),steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1]));
  for(let j=0;j<steps;j++){
   const v=a.map((x,k)=>x+(b[k]-x)*j/steps),k=Math.round(v[0])+Math.round(v[1])*W;
   if(depth[k]>-9&&v[2]>depth[k]-.012)light[k]*=.65;
  }
 }
 for(let k=0;k<W*H;k++){
  const noise=12*(rng()-.5),edge=depth[k]>-9&&[1,-1,W,-W].some(j=>depth[k]-depth[k+j]>.026);
  for(let j=0;j<3;j++)pix[k*4+j]=noise+(depth[k]<-9?[239,237,229][j]:edge?[47,54,46][j]:pix[k*4+j]*light[k]+j*10*(1-light[k]));
  pix[k*4+3]=255;
 }
 ctx.putImageData(img,0,0);
}
function draw(){cancelAnimationFrame(frame);frame=requestAnimationFrame(render);}
let start;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=e.clientX;};
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){angle+=(e.clientX-start)*.013;start=e.clientX;draw();}};
window.onresize=draw;
function element(parent,tag,label){const el=document.createElement(tag);el.textContent=label;parent.append(el);return el;}
function button(parent,label,fn){const b=element(parent,"button",label);b.onclick=fn;return b;}
const rgb=c=>"rgb("+c.map(n=>Math.round(n*255)).join(",")+")";
for(const [name,items] of Object.entries(P.groups)){
 const g=element($("kind"),"optgroup","");g.label=name;
 for(const [id,label] of Object.entries(items))element(g,"option",label).value=id;
}
const drafts={};
$("kind").onchange=()=>{
 drafts[r.kind]={...r,name:$("name").value};
 const kind=$("kind").value;
 r=drafts[kind]||{...P.generate(100+Object.keys(P.names).indexOf(kind)),kind};
 sync();
};
P.forms.forEach((name,i)=>button($("forms"),name,()=>{r.form=i;sync();}));
P.paints.forEach(([name,wall,roof,trim],i)=>{
 const b=button($("colours"),"",()=>{r.paint=i;sync();});
 b.setAttribute("aria-label",name);b.style.background="linear-gradient(135deg,"+rgb(roof)+" 45%,"+rgb(wall)+" 45% 77%,"+rgb(trim)+" 77%)";
});
$("colours").append($("colour"));
for(const [key,title] of Object.entries({width:"Width",height:"Wall height",pitch:"Roof rise",detail:"Detail"})){
 const l=element($("controls"),"label",title),input=element(l,"input","");
 input.id=key;input.type="range";input.oninput=()=>{r[key]=+input.value;draw();};
}
const labels={house:["Width","Wall height","Roof rise","Detail"],island:["Spread","Relief","Inlet","Roughness"],plant:["Crown width","Trunk length","Wind","Density"],sea:["Shallows","Deep light","Shelf","Ripples"]};
const variations={house:P.forms,island:["Round","Broad","Long"],plant:["Broadleaf","Pine","Coastal"],sea:["Lagoon","Ocean","Estuary"],resident:["Straw hat","Ponytail","Cap"],player:["Narrow","Classic","Wide"]};
function sync(){
 const k=r.kind;
 $("kind").value=k;
 $("forms").querySelectorAll("button").forEach((b,i)=>b.textContent=(variations[k]||["Natural","Light trim","Dark trim"])[i]);
 const dims=labels[k]||["Width","Height","Depth",["resident","player"].includes(k)?"Stripes":k==="farm"?"Rows":"Pigment"];
 $("controls").querySelectorAll("label").forEach((l,i)=>l.firstChild.nodeValue=dims[i]);
 $("name").placeholder="Name this design";
 $("where").textContent=({island:"Used only when you choose New island. Your current terrain stays intact.",plant:"New saplings in forest zones can inherit this design.",sea:"The newest enabled sea sets the water on the next game load.",house:"Island homes mix saved designs with local variations."})[k]||"Used when "+P.names[k].toLowerCase()+" models appear. Saving changes their appearance without placing them.";

 for(const [id,key] of [["forms","form"],["colours","paint"]])$(id).querySelectorAll("button").forEach((b,i)=>b.setAttribute("aria-pressed",i===r[key]));
 for(const input of $("controls").querySelectorAll("input"))input.value=r[input.id];
 $("colour").textContent=k==="island"?["Central ridge","West ridge","East ridge","Far west","Far east"][r.paint]:P.paints[r.paint][0];
 $("colours").querySelectorAll("button").forEach((el,i)=>{
  const text=["Centre","West","East","Far west","Far east"][i];
  el.setAttribute("aria-label",k==="island"?text:P.paints[i][0]);
  el.textContent=k==="island"?["•","‹","›","«","»"][i]:"";
  el.style.fontSize="21px";
 });$("plate").textContent=P.names[r.kind]+"  /  "+String(r.seed).padStart(4,"0");
 $("name").value=r.name;$("message").textContent="";draw();
}
function write(data){
 try{localStorage.setItem(P.key,JSON.stringify(data));list();return true;}
 catch{$("message").textContent="Storage unavailable. Check your browser settings.";list();return false;}
}
function list(){
 const lib=P.read(),box=$("list");box.replaceChildren();let trees=[];
 try{trees=SpeciesLibrary.list(localStorage);}catch{}
 if(!lib.homes.length&&!lib.objects.length&&!trees.length)element(box,"p","Save your first design above.");
 for(const q of [...lib.homes,...lib.objects,...trees]){
  const kind=q.id?"plant":q.kind||"house";
  const row=element(box,"div","");row.className="row";
  if(q.id)button(row,q.name+" · Tree",()=>{
   const p=q.params,shape=p.shape||{},clamp=v=>Math.min(100,Math.max(0,Math.round(v)));
   r={kind:"plant",seed:p.seed,name:q.name,form:["broadleaf","conifer","coastal"].indexOf(p.form),
    paint:Math.max(0,["#989541","#42716a","#708838","#677043","#88a68b"].indexOf(q.leaf)),
    width:clamp(((shape.width??1)-.6)/.011),height:clamp(((shape.base??.33)-.15)/.0038),
    pitch:clamp((shape.lean??0)/.011+50),detail:clamp((p.points-180)/8)};
   sync();window.scrollTo(0,0);
   $("message").textContent="Tree variation · keeps the original in your library.";
  });
  else button(row,q.name+" · "+P.names[kind],()=>{r={...q,kind};sync();window.scrollTo(0,0);});
  const label=element(row,"label","Use"),c=element(label,"input","");c.type="checkbox";c.checked=q.id?!lib.exclude.includes(q.id):q.on!==false;
  c.onchange=()=>{if(q.id)lib.exclude=c.checked?lib.exclude.filter(id=>id!==q.id):[...lib.exclude,q.id];else {if(c.checked&&kind==="sea")for(const item of lib.objects)if(item.kind==="sea")item.on=false;q.on=c.checked;}write(lib);};
  button(row,"Remove",()=>{if(!confirm("Remove "+q.name+" from this library?"))return;
    if(q.id){
     try{localStorage.setItem(SpeciesLibrary.KEY,JSON.stringify(trees.filter(t=>t.id!==q.id)));lib.exclude=lib.exclude.filter(id=>id!==q.id);}
     catch{ $("message").textContent="Could not remove tree.";return;}
    }else{lib.homes=lib.homes.filter(x=>x!==q);lib.objects=lib.objects.filter(x=>x!==q);}
    write(lib);
  });
 }
}
$("new").onclick=()=>{r={...P.generate(1+Math.floor(Math.random()*9999)),kind:r.kind};sync();};
$("save").onclick=()=>{
 const lib=P.read(),name=$("name").value.trim()||P.paints[r.paint][0]+" "+r.seed;
 if(r.kind==="plant"){
  try{const tree=SpeciesLibrary.publish(localStorage,P.specimen(r,name));lib.exclude=lib.exclude.filter(id=>id!==tree.id);}
  catch(e){$("message").textContent=e.message;return;}
 }else{
  const home=r.kind==="house",pool=home?lib.homes:lib.objects;
  if(pool.length>=(home?32:192)){$("message").textContent="Remove a design to make room for another.";return;}
  if(r.kind==="sea")for(const q of pool)if(q.kind==="sea")q.on=false;
  pool.push({...r,name,on:true});
 }
 if(write(lib))$("message").textContent=name+" saved · "+P.names[r.kind];
};
$("name").oninput=()=>r.name=$("name").value;
sync();list();window.addEventListener("storage",list);window.addEventListener("pageshow",list);
})();
