(function(){"use strict";
const $=s=>document.getElementById(s),B=globalThis.Botany,S=globalThis.SpeciesLibrary,D=globalThis.WorldDesign,A=globalThis.DrawingAnalysis;
const canvas=$("preview"),ctx=canvas.getContext("2d"),source=$("source"),preview=source.getContext("2d"),sliders=["width","base","lean","depth","points"];
const regularBands={broadleaf:[.25,.62,.91,1,.9,.60,.16],conifer:[.95,.83,.68,.53,.36,.22,.09],coastal:[.4,.75,1,1,.86,.62,.26]};
let draftParams={...B.defaults,points:450,influence:2.2,kill:.32,step:.22},bands=null,useShape=false,record=null,mesh=null,angle=.76,drag=null,dirty=true,uploadSequence=0,photoImage=null,analysis=null;
function message(id,text,error=false){$(id).textContent=text;$(id).classList.toggle("error",error);}
function getForm(){return document.querySelector('input[name="form"]:checked').value;}
function setForm(form){for(const el of document.querySelectorAll('input[name="form"]'))el.checked=el.value===form;}
function labels(){for(let key of sliders){let el=$(key),v=Number(el.value);$(key+"-out").textContent=key==="points"?String(v):key==="base"||key==="depth"?Math.round(v*100)+"%":key==="lean"?(v>0?"+":"")+v.toFixed(2):v.toFixed(2)+"×";}}
function markDirty(){dirty=true;$("publish").disabled=true;$("export").disabled=true;$("play").hidden=true;message("design-status","Generate to preview your changes.");labels();}
function state(){
  const form=getForm(),p={...draftParams,form,seed:Number($("seed").value),points:Number($("points").value)};
  if(useShape)p.shape={width:Number($("width").value),base:Number($("base").value),lean:Number($("lean").value),depth:Number($("depth").value),bands:(bands||regularBands[form]).slice()};else delete p.shape;
  return S.make({name:$("name").value,params:p,leaf:$("leaf").value,bark:$("bark").value});
}
function setDesign(s){
  draftParams={...s.params};const p=s.params,shape=p.shape;bands=shape?shape.bands.slice():null;useShape=!!shape;setForm(p.form);
  $("name").value=s.name;$("seed").value=p.seed;$("points").value=p.points;
  $("width").value=shape?.width??1;$("base").value=shape?.base??B.forms[p.form].base/B.forms[p.form].height;$("lean").value=shape?.lean??0;$("depth").value=shape?.depth??1;
  $("leaf").value=s.leaf;$("bark").value=s.bark;labels();markDirty();
}
function generate(){
  try{
    const next=state(),nextMesh=D.speciesTemplate(next,true);
    if(nextMesh.p.length<90)throw Error("The tree did not grow. Try a gentler lean or a narrower crown.");
    record=next;mesh=nextMesh;dirty=false;$("publish").disabled=false;$("export").disabled=false;$("play").hidden=true;
    $("mesh-label").textContent=Math.round(mesh.p.length/9).toLocaleString()+" triangles";message("design-status","Ready to publish.");draw();
  }catch(e){markDirty();message("design-status",e.message,true);}
}
function draw(){
  if(!mesh||!ctx)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const d=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  const cs=Math.cos(angle),sn=Math.sin(angle),sa=Math.sin(.53),ca=Math.cos(.53);
  const project=(x,y,z)=>[x*cs-z*sn,-x*sn*sa+y*ca-z*cs*sa,-x*sn*ca-y*sa-z*cs*ca];
  const p=mesh.p,n=mesh.n,c=mesh.c,verts=[],faces=[];let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(let i=0;i<p.length;i+=3){const a=project(p[i],p[i+1],p[i+2]);verts.push(a);minX=Math.min(minX,a[0]);maxX=Math.max(maxX,a[0]);minY=Math.min(minY,a[1]);maxY=Math.max(maxY,a[1]);}
  const scale=Math.min(w*.80/Math.max(.1,maxX-minX),h*.77/Math.max(.1,maxY-minY)),ox=w/2-(minX+maxX)*scale/2,oy=h/2+(minY+maxY)*scale/2;
  const sun=[-.45,.84,-.30];for(let i=0;i<verts.length;i+=3){let v=verts.slice(i,i+3),k=i*3,light=.75+.25*Math.max(0,n[k]*sun[0]+n[k+1]*sun[1]+n[k+2]*sun[2]);faces.push({v,depth:(v[0][2]+v[1][2]+v[2][2])/3,c:c.slice(k,k+3).map(a=>Math.round(Math.min(1,a*light)*255))});}
  ctx.fillStyle="rgba(63,76,52,.10)";ctx.beginPath();ctx.ellipse(ox,oy+5,Math.min(scale*.30,w*.29),scale*.065,0,0,Math.PI*2);ctx.fill();
  faces.sort((a,b)=>b.depth-a.depth);for(const f of faces){ctx.beginPath();for(let i=0;i<3;i++){let x=ox+f.v[i][0]*scale,y=oy-f.v[i][1]*scale;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.closePath();ctx.fillStyle="rgb("+f.c.join(",")+")";ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.6;ctx.fill();ctx.stroke();}
}
function clearPhoto(){photoImage=null;analysis=null;source.hidden=true;$("empty-source").hidden=false;message("photo-status","");}
function paintSource(){
  if(!photoImage)return;
  const img=photoImage,max=700,k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*k)),h=Math.max(1,Math.round(img.naturalHeight*k));source.width=w;source.height=h;preview.fillStyle="#fff";preview.fillRect(0,0,w,h);preview.drawImage(img,0,0,w,h);
  if(analysis){const r=analysis.bounds,sx=w/analysis.width,sy=h/analysis.height;preview.strokeStyle="#405843";preview.lineWidth=Math.max(1,w/350);preview.setLineDash([5,4]);preview.strokeRect(r.left*sx,r.top*sy,(r.right-r.left+1)*sx,(r.bottom-r.top+1)*sy);preview.beginPath();preview.moveTo(r.left*sx,r.baseY*sy);preview.lineTo(r.right*sx,r.baseY*sy);preview.stroke();preview.setLineDash([]);}
  source.hidden=false;$("empty-source").hidden=true;
}
async function readPhoto(file){
  const token=++uploadSequence;if(!file)return;
  if((file.type&&!file.type.startsWith("image/"))||file.size>24*1024*1024){message("photo-status","Choose an image under 24 MB.",true);return;}
  message("photo-status","Reading drawing…");markDirty();
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();if(token!==uploadSequence)return;
    const k=Math.min(1,256/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*k)),h=Math.max(1,Math.round(img.naturalHeight*k));
    const c=document.createElement("canvas");c.width=w;c.height=h;const pc=c.getContext("2d",{willReadFrequently:true});pc.fillStyle="#fff";pc.fillRect(0,0,w,h);pc.drawImage(img,0,0,w,h);
    photoImage=img;analysis=null;paintSource();
    const result=A.analyze(pc.getImageData(0,0,w,h).data,w,h);analysis={...result,width:w,height:h};paintSource();
    setDesign(S.make({name:$("name").value.trim()||"My tree",params:result.params,leaf:result.leaf,bark:result.bark}));message("photo-status","Detected "+result.form+" form, crown and colour. Adjust the interpretation if needed.");generate();
  }catch(e){if(token===uploadSequence){message("photo-status",e.message||"That photo could not be read.",true);$("publish").disabled=true;$("export").disabled=true;}}
  finally{URL.revokeObjectURL(url);}
}
function download(s){const url=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download=s.name.replace(/[^a-z0-9_-]+/gi,"-")+".parc-species.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function list(){
  let items=[];try{items=S.list(localStorage);}catch{}const el=$("species-list");el.replaceChildren();if(!items.length){let p=document.createElement("p");p.className="note";p.textContent="Your published designs will appear here.";el.append(p);return;}
  for(const s of items){const b=document.createElement("button");b.className="species-card";const sw=document.createElement("span");sw.className="swatch";sw.style.background=s.leaf;const name=document.createElement("span");name.textContent=s.name;const sub=document.createElement("small");sub.textContent=s.params.form;name.append(sub);b.append(sw,name);b.onclick=()=>{uploadSequence++;clearPhoto();setDesign(s);generate();};el.append(b);}
}
function publish(){
  if(dirty||!record)return;
  try{const next=S.publish(localStorage,{...record,name:$("name").value});record=next;message("design-status",next.name+" is published on this device.");$("play").href="../mind-atlas-studio/?species="+encodeURIComponent(next.id);$("play").hidden=false;list();}
  catch(e){message("design-status",e.message,true);}
}
for(const k of [...sliders,"leaf","bark","seed"])$(k).addEventListener("input",()=>{if(["width","base","lean","depth"].includes(k))useShape=true;markDirty();});
for(const r of document.querySelectorAll('input[name="form"]'))r.addEventListener("change",()=>{if(!analysis)bands=null;markDirty();});
$("name").addEventListener("input",()=>{$("play").hidden=true;});
$("photo").addEventListener("change",e=>{readPhoto(e.target.files[0]);e.target.value="";});
$("import").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;try{if(f.size>100000)throw Error("Species file is too large.");const s=S.valid(JSON.parse(await f.text()));if(!s)throw Error("Invalid PARC species file.");uploadSequence++;clearPhoto();setDesign(s);generate();message("library-status","Imported as a draft. Publish when ready.");}catch(error){message("library-status",error.message,true);}});
$("generate").onclick=generate;$("publish").onclick=publish;$("export").onclick=()=>{if(record&&!dirty)try{download(S.make({...record,name:$("name").value}));}catch(e){message("design-status",e.message,true);}};
$("rotate").onclick=()=>{angle+=Math.PI/4;draw();};canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId);};canvas.onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)*.012;drag=e.clientX;draw();}};canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;window.addEventListener("resize",draw);window.addEventListener("storage",e=>{if(e.key===S.KEY)list();});
let initial=null;try{const r=sessionStorage.getItem(S.DRAFT);if(r){sessionStorage.removeItem(S.DRAFT);initial=S.make(JSON.parse(r));}}catch{}
if(initial)setDesign(initial);else labels();list();generate();
})();
