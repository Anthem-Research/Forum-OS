(function(){
"use strict";
const $=id=>document.getElementById(id),P=Patterns,D=WorldDesign,canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d");
let r={...P.generate(480),paint:1,form:0,detail:70},angle=.64,frame;
function render(){
 const W=canvas.width=Math.min(900,Math.ceil(canvas.clientWidth*1.65)),H=canvas.height=Math.ceil(W*canvas.clientHeight/canvas.clientWidth);
 if(!W||!H)return;
 const rng=Botany.random(123),m=D.meshBuilder();
 m.box(0,-.25,0,2.25,.22,2.25,[.75,.72,.64]);m.box(0,-.03,0,2.25,.03,2.25,[.7,.73,.43]);
 for(let j=0;j<8;j++)m.box(rng()*.04,.002,.51+j*.08,.25+rng()*.05,.008,.078,[.82,.76,.59]);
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
 const env={level:3,exposure:.2,coast:0};
 const mesh=D.combine([D.instance(m.out(),0,0,0),D.instance(D.houseTemplate(r.seed,env,r),0,0,0),D.instance(D.botanicalTemplate("conifer",1,false),-.88,0,.23,1.04),D.instance(D.botanicalTemplate("conifer",2,false),-.78,0,.69,.57)]);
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
function sync(){
 for(const [id,key] of [["forms","form"],["colours","paint"]])$(id).querySelectorAll("button").forEach((b,i)=>b.setAttribute("aria-pressed",i===r[key]));
 for(const input of $("controls").querySelectorAll("input"))input.value=r[input.id];
 $("colour").textContent=P.paints[r.paint][0];$("plate").textContent="House  /  "+String(r.seed).padStart(4,"0");
 $("name").value=r.name;$("message").textContent="";draw();
}
function write(data){
 try{localStorage.setItem(P.key,JSON.stringify(data));list();return true;}
 catch{$("message").textContent="Storage unavailable. Check your browser settings.";list();return false;}
}
function list(){
 const lib=P.read(),box=$("list");box.replaceChildren();let trees=[];
 try{trees=SpeciesLibrary.list(localStorage);}catch{}
 if(!lib.homes.length&&!trees.length)element(box,"p","Save your first design above.");
 for(const q of [...lib.homes,...trees]){
  const row=element(box,"div","");row.className="row";
  if(q.id)element(row,"span",q.name+" · Tree");
  else button(row,q.name+" · "+P.forms[q.form],()=>{r={...q};sync();window.scrollTo(0,0);});
  const label=element(row,"label","Use"),c=element(label,"input","");c.type="checkbox";c.checked=q.id?!lib.exclude.includes(q.id):q.on!==false;
  c.onchange=()=>{if(q.id)lib.exclude=c.checked?lib.exclude.filter(id=>id!==q.id):[...lib.exclude,q.id];else q.on=c.checked;write(lib);};
  if(!q.id)button(row,"Remove",()=>{if(confirm("Remove "+q.name+" from this library?")){lib.homes=lib.homes.filter(x=>x!==q);write(lib);}});
 }
}
$("new").onclick=()=>{r=P.generate(1+Math.floor(Math.random()*9999));sync();};
$("save").onclick=()=>{
 const lib=P.read(),name=$("name").value.trim()||P.paints[r.paint][0]+" "+r.seed;
 if(lib.homes.length>=32){$("message").textContent="Remove a design to make room for another.";return;}
 lib.homes.push({...r,name,on:true});
 if(write(lib))$("message").textContent=name+" saved for island homes.";
};
sync();list();window.addEventListener("storage",list);window.addEventListener("pageshow",list);
})();
