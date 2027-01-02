(function(){"use strict";
const T=globalThis.IslandTerrain,$=s=>document.getElementById(s),canvas=$("world"),gl=canvas.getContext("webgl2",{antialias:true,alpha:false,powerPreference:"high-performance"});function fail(m){$("error").hidden=false;$("error").textContent=m;}if(!gl){fail("This device does not have WebGL 2 enabled. Open Island Studio in a recent version of Chrome with hardware acceleration.");return;}
const S=globalThis.SpeciesLibrary,E=globalThis.IslandExpeditions;
function localSpecies(){try{return S?S.list(localStorage):[];}catch(e){return [];}}
const clamp=T.clamp,key="parc.mindatlas.studio.terrain.v1";let heights=T.initial(),trees=[],speciesRegistry=Object.create(null),selectedSpecies="",seed=1,undo=[],redo=[],tool="walk",radius=2.5,dirty=true,terrain=null,plants=null,foam=null,cursor=null,meshTime=0,saveTimer=0,drag=null,gesture=null,pointers=new Map(),zoom=52,yaw=Math.PI/4,focus=[0,.3,0],angle=.66,last=0,strokeTime=0,raf=0,hover=null,savedLife=null,life=null,lifeMesh=null,peopleMesh=null,lifeDrawTime=0,uiTime=0,lifeDirty=true,selected=null,questData=null,facilityId=null,group="sculpt",journalStamp="",rawAtlas=null,loadedHome=null,atlas=null,homeSave=null,fieldSites=[],fieldMesh=null,fieldDirty=true,fieldButtons=[],fieldTarget=null,fieldNear=null,passage=null,fieldMessage="",stickID=null,stick={x:0,y:0},keys=new Set(),playUIAt=-Infinity,shadowAt=-Infinity,feedback="",feedbackUntil=0,overview=false,notebookStamp="";
const descriptions={raise:"Drag across the land or sea to raise a terrace.",lower:"Carve a valley, lower a hill or return land to the sea.",stretch:"Start on a terrace and draw it out across lower ground.",flatten:"Start on a surface and brush to match its elevation.",smooth:"Soften sharp corners and narrow ridges.",tree:"Paint groves of trees on dry, grassy land.",erase:"Clear trees or buildings without changing the land.",move:"Drag to orbit the island. Pinch to zoom.",walk:"Move with the joystick or tap the ground.",spring:"Tap level grassy land to create a freshwater spring.",berries:"Tap level grassy land to plant a berry bush.",farm:"Place a farm on clear level grass near a spring.",mill:"Place a windmill on open, flat ground. It turns grain into food.",meadow:"Place a sheep pasture on a wide, level grassy terrace.",dock:"Tap a low sandy shore facing open water."};
function load(){try{let s=JSON.parse(localStorage.getItem(key)||"null");if(s&&T.valid(s.h)){savedLife=s.life||null;rawAtlas=s.atlas||null;passage=s.passage||null;heights=new Float32Array(s.h);trees=Array.isArray(s.trees)?s.trees.map(t=>S?S.cleanTree(t):Array.isArray(t)&&t.length===4&&t.every(Number.isFinite)&&Math.abs(t[0])<=20&&Math.abs(t[1])<=20?t:null).filter(Boolean).slice(0,800):[];
if(S)speciesRegistry=S.merge(s.species,localSpecies());loadedHome={h:Array.from(s.h),trees:trees.map(t=>t.slice()),species:S?S.used(trees,speciesRegistry):[],life:savedLife};return true;}}catch(e){}return false;}
function grove(){trees=[];for(let i=0;i<420;i++){let x=(T.hash(i,seed)*2-1)*15,z=(T.hash(i,seed+19)*2-1)*13,v=T.sample(heights,x,z);if(v<2.15||v>6.7||T.hash(i,33)<.31)continue;let cluster=Math.sin(x*.43+z*.18)+Math.cos(z*.5-x*.24);if(cluster<-.15)continue;if(trees.some(p=>Math.hypot(p[0]-x,p[1]-z)<.8))continue;trees.push([x,z,.68+T.hash(i,88)*.63,T.hash(i,22)]);}}
if(!load()){grove();if(S)speciesRegistry=S.merge([],localSpecies());}
function nursery(){return globalThis.Patterns?.trees(localSpecies())||[];}
const lifeBridge={nursery,forestChanged:()=>{forestDirty=true;},heights:()=>heights,trees:()=>trees};
atlas=E.create(rawAtlas);life=globalThis.IslandLife.create(lifeBridge,savedLife);homeSave=packWorld();
function packWorld(){return {h:Array.from(heights,x=>Math.round(x*10000)/10000),trees:trees.map(t=>t.slice()),species:S?S.used(trees,speciesRegistry):[],life:life.serialize()};}
let homeSimulation=null;
function startHomeSimulation(){if(!globalThis.IslandStrategy)return;const h=new Float32Array(homeSave.h),forest=homeSave.trees;homeSimulation=globalThis.IslandLife.create({nursery,heights:()=>h,trees:()=>forest},homeSave.life);}
function homeStrategy(){return (atlas.active===E.HOME?life:homeSimulation)?.strategy;}
function foreignSettlement(id){const strategy=homeStrategy(),owner=strategy?.owner(id);if(!owner)return null;let info=strategy.status().neighbours[owner];return {name:globalThis.IslandStrategy.factions[owner].name,population:id==="tidewater"?Math.min(4,info.population):info.population};}
function lifeOptions(){let d=E.byId(atlas.active);return d?{expedition:true,landing:atlas.world(d.id).landing,settlement:foreignSettlement(d.id)}:{};}
function useWorld(w,id){heights=new Float32Array(w.h);trees=w.trees.map(t=>t.slice());speciesRegistry=S?S.merge(w.species,[...localSpecies(),...atlas.rewards()]):Object.create(null);selectedSpecies="";fieldSites=id===E.HOME?[]:w.sites;life=globalThis.IslandLife.create(lifeBridge,w.life,id===E.HOME?{}:{expedition:true,landing:w.landing,settlement:foreignSettlement(id)});}
if(atlas.active!==E.HOME){if(loadedHome)homeSave=loadedHome;startHomeSimulation();homeStrategy()?.contact(atlas.active);useWorld(atlas.world(atlas.active),atlas.active);}else if(S)speciesRegistry=S.merge(Object.values(speciesRegistry),atlas.rewards());
function state(){return {h:heights.slice(),trees:trees.map(p=>p.slice()),life:life.serialize()};}function restore(s){clearMotion();heights=s.h.slice();trees=s.trees.map(p=>p.slice());life=globalThis.IslandLife.create(lifeBridge,s.life,lifeOptions());life.paused=$("pause").getAttribute("aria-pressed")==="true";selected=null;hideInspect();hideFacility();dirty=true;lifeDirty=true;fieldDirty=true;schedule();}function snapshot(){undo.push(state());if(undo.length>24)undo.shift();redo=[];buttons();}function buttons(){$("undo").disabled=!undo.length;$("redo").disabled=!redo.length;}function save(){try{let current=packWorld();if(atlas.active===E.HOME)homeSave=current;else {atlas.remember(atlas.active,current);if(homeSimulation)homeSave.life=homeSimulation.serialize();}localStorage.setItem(key,JSON.stringify({...homeSave,atlas:atlas.serialize(),passage}));$("status").textContent="Saved on this device";return true;}catch(e){$("status").textContent="Local save unavailable";return false;}}function schedule(){$("status").textContent="Editing island";clearTimeout(saveTimer);saveTimer=setTimeout(save,450);}
$("undo").onclick=()=>{if(!undo.length)return;redo.push(state());restore(undo.pop());buttons();};$("redo").onclick=()=>{if(!redo.length)return;undo.push(state());restore(redo.pop());buttons();};$("reset").onclick=()=>{if(atlas.active!==E.HOME)return;if(!confirm("Create a fresh island? You can undo this action."))return;snapshot();seed=1+Math.floor(Math.random()*1000000);heights=T.initial(seed,globalThis.Patterns?.pick("island",seed));grove();life=globalThis.IslandLife.create(lifeBridge);life.paused=$("pause").getAttribute("aria-pressed")==="true";selected=null;hideInspect();dirty=true;lifeDirty=true;schedule();};buttons();
function shader(type,s){let a=gl.createShader(type);gl.shaderSource(a,s);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a));return a;}
function program(v,f){let p=gl.createProgram(),a=shader(gl.VERTEX_SHADER,v),b=shader(gl.FRAGMENT_SHADER,f);gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
const vertex="#version 300 es\nprecision highp float;layout(location=0)in vec3 pos;layout(location=1)in vec3 norm;layout(location=2)in vec3 col;uniform vec3 center,right,up,forward;uniform vec2 span;out vec3 vpos,vnorm,vcol;void main(){vec3 q=pos-center;gl_Position=vec4(dot(q,right)/span.x,dot(q,up)/span.y,dot(q,forward)/100.0,1.0);vpos=pos;vnorm=norm;vcol=col;}";
const frag=`#version 300 es
precision highp float;
in vec3 vpos,vnorm,vcol;
uniform int mode;
uniform float time,daylight,rainfall;
uniform sampler2D shadowMap,heightMap;
uniform int shadowEnabled;
uniform vec3 lightRight,lightUp,lightForward;
out vec4 color;
float random(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(random(i),random(i+vec2(1,0)),f.x),mix(random(i+vec2(0,1)),random(i+vec2(1,1)),f.x),f.y);}
float shade(vec3 pos){if(shadowEnabled==0)return 1.;vec3 q=vec3(dot(pos,lightRight)/34.,dot(pos,lightUp)/34.,dot(pos,lightForward)/70.)*.5+.5;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;float a=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float z=texture(shadowMap,q.xy+vec2(float(i),float(j))/1536.).r;a+=q.z-.00078<=z?1.:0.;}return a/9.;}
// World-space pigment, sampled in continuous coordinates so zoom and pan don't reseed the surface.
float hashPaper(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);
}
float stroke(float distance,float radius){
 float aa=max(.001,fwidth(distance)*.65);
 return 1.-smoothstep(radius-aa,radius+aa,abs(distance));
}
void main(){
 if(mode==2){color=vec4(.94,.965,.83,.88);return;}
 if(mode==3){color=vec4(.17,.28,.24,.22);return;}
 if(mode==4){color=vec4(.99,.98,.88,.96);return;}
 if(mode==5){color=vec4(.105,.125,.127,.66);return;}
 if(mode==6){color=vec4(.11,.14,.12,.62);return;}
 if(mode==8){color=vec4(.76,.86,.89,.48);return;}
 if(mode==7){color=vec4(.20,.45,.5,1.);return;}
 vec2 p=vpos.xz;
 float grain=(hashPaper(floor(gl_FragCoord.xy))-.5)*.044;
 float shadow=shade(vpos);
 float dusk=1.-smoothstep(.54,1.,daylight);
 if(mode==1){
   vec2 uv=(p/40.+.5)*80./81.+.5/81.;
   float inside=1.-smoothstep(16.,20.,max(abs(p.x),abs(p.y)));
   float bed=mix(-3.,texture(heightMap,uv).r*9.85-3.,inside);
   float wash=noise(p*.61)+.37*noise(p*1.83)-.685;
   float shoal=bed+.21*wash;
   ${(()=>{const r=globalThis.Patterns?.pick("sea");if(!r)return "vec3 sea=mix(vec3(.202,.411,.471),vec3(.306,.568,.591),smoothstep(-2.6,.23,shoal));    sea=mix(sea,vec3(.504,.724,.671),smoothstep(-.13,.52,shoal));";
 const [a,b]=Patterns.ocean(r),vec=c=>"vec3("+c.map(v=>v.toFixed(4)).join(",")+")";
 return "vec3 sea=mix("+vec(a)+","+vec(b)+",smoothstep(-"+(.8+r.pitch*.035).toFixed(3)+",.52,shoal));sea+=wash*"+(.001+r.detail*.001).toFixed(4)+";";})()}
   sea=mix(sea,vec3(.784,.825,.681),smoothstep(.55,1.,shoal));
   sea+=wash*.045;
   float surf=bed+.051*sin(p.x*2.3+p.y*1.6-time*.87)+.085*wash;
   float line=stroke(surf-.79,.011)*smoothstep(.18,.71,noise(p*2.4));
   line+=stroke(surf-.95,.018)*.83;
   // Broken wind lines run across the swell rather than along a tile grid.
   vec2 u=vec2((p.x-p.y)*.74,(p.x+p.y)*2.4);
   u.y+=.18*sin(u.x*3.3+time*.74)+time*.24;
   u.x+=.65*floor(u.y);
   vec2 cell=floor(u),q=fract(u);
   float seed=hashPaper(cell);
   float ripple=stroke(q.y-.45-.12*sin(q.x*4.+seed*10.),.036)
       *smoothstep(.08,.22,q.x)*(1.-smoothstep(.52,.82,q.x))*smoothstep(.61,1.,seed);
   sea+=vec3(.14,.155,.14)*ripple;
   sea=mix(sea,vec3(.98,.98,.86),min(.93,line*.68));
   sea*=mix(vec3(.46,.67,.74),vec3(1.),shadow);
   sea=mix(sea,sea*vec3(.61,.77,.91),dusk);
   color=vec4(sea+grain*.72,1.);return;
 }
 vec3 n=normalize(vnorm),sun=normalize(-lightForward);
 float lit=dot(n,sun),wall=1.-abs(n.y);
 vec3 pigment=vcol;
 float field=noise(p*.68)+.35*noise(p*2.1)-.68;
 if(mode==9){
   float speck=noise(p*vec2(5.,8.))-.5;
   if(vpos.y<.21){
     pigment=mix(vec3(.834,.723,.546),vec3(.984,.925,.794),.71+.36*field);
     pigment+=speck*.045;
   }else if(n.y>.78){
     float warm=smoothstep(-.56,.68,field+sin(p.x*.39+p.y*.27)*.16+speck*.10);
     vec3 grass=mix(vec3(.542,.621,.387),vec3(.862,.811,.552),warm);
     pigment=mix(grass,pigment,.16);
     pigment+=.046*speck+.023*field;
   }else{
     float bed=vpos.y*9.+.7*field+.4*speck;
     pigment=mix(pigment,vec3(.61,.57,.48),.25)+.09*field;
     pigment-=.065*stroke(fract(bed)-.5,.05)*smoothstep(-.22,.2,field);
   }
 }else{
   pigment=clamp((pigment-.48)*1.15+.475,0.,1.);
   if(mode==10) pigment+=vec3(.09,.072,.022)*field;
 }
 // Keep broad planes quiet. Short, broken strokes collect on shaded faces.
 float exposed=mix(.46,1.,smoothstep(-.16,.22,lit));
 float hatchCoord=(p.x*.83+p.y*.58+vpos.y*1.27)*19.;
 float ink=stroke(fract(hatchCoord)-.5,.06)*(1.-smoothstep(.24,.72,fwidth(hatchCoord)));
 pigment-=ink*wall*smoothstep(.0,.38,field+.18)*.13;
 if(mode==10) pigment=mix(pigment,vec3(.26,.362,.263),.14);

 vec3 warmLight=pigment*vec3(1.042,1.012,.945);
 vec3 cool=pigment*vec3(.455,.59,.72)+vec3(.028,.063,.119);
 float sunlight=mix(.10,1.,smoothstep(.32,.68,shadow))*exposed;
 pigment=mix(cool,warmLight,sunlight);
 pigment=mix(pigment,pigment*vec3(.69,.74,.90)+vec3(.038,.025,.04),dusk);
 pigment=mix(pigment,vec3(.36,.47,.51),rainfall*.14);
 if(mode==0&&vcol.b>vcol.r+.10&&vcol.g>vcol.r+.11&&vcol.r<.27&&wall>.8)
    pigment=mix(pigment,vec3(1.,.73,.31),dusk*.77);
 color=vec4(clamp(pigment+grain,0.,1.),1.);
}
`;
let prog;try{prog=program(vertex,frag);}catch(e){fail("Renderer could not start: "+e.message);return;}gl.useProgram(prog);let uniforms={};for(let k of ["center","right","up","forward","span","mode","time","shadowMap","heightMap","daylight","rainfall","shadowEnabled","lightRight","lightUp","lightForward"])uniforms[k]=gl.getUniformLocation(prog,k);
// Ink on the near side of a depth break. Opposing samples cancel continuous slopes.
function printPass(){
 if(!gl.texStorage2D||!gl.createFramebuffer)return null;
 const shader=program(`#version 300 es
 void main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0.,1.);}`,
 `#version 300 es
 precision highp float;
 uniform sampler2D paint;
 uniform highp sampler2D relief;
 uniform float stepSize;
 out vec4 result;
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),lim=textureSize(paint,0)-1;
  ivec2 l=max(p-ivec2(1,0),ivec2(0)),r=min(p+ivec2(1,0),lim);
  ivec2 b=max(p-ivec2(0,1),ivec2(0)),t=min(p+ivec2(0,1),lim);
  float d=texelFetch(relief,p,0).x;
  vec4 delta=(vec4(texelFetch(relief,l,0).x,texelFetch(relief,r,0).x,
                   texelFetch(relief,b,0).x,texelFetch(relief,t,0).x)-d)*200.;
  vec2 bend=delta.xz+delta.yw;
  float stroke=max(bend.x,bend.y);
  float line=smoothstep(stepSize*.83,stepSize*4.1,stroke);
  vec3 c=texelFetch(paint,p,0).rgb;
  vec3 surround=(texelFetch(paint,l,0).rgb+texelFetch(paint,r,0).rgb+
                 texelFetch(paint,b,0).rgb+texelFetch(paint,t,0).rgb)*.25;
  float seam=smoothstep(.09,.28,dot(surround-c,vec3(.27,.62,.11)));
  c=mix(c,surround,.105);
  vec3 pen=vec3(.086,.116,.122);
  result=vec4(mix(c,min(c,pen),max(line*.82,seam*.48)),1.);
 }`);
 const fbo=gl.createFramebuffer(),vao=gl.createVertexArray();
 const field=gl.getUniformLocation(shader,"stepSize");
 gl.useProgram(shader);
 gl.uniform1i(gl.getUniformLocation(shader,"paint"),0);
 gl.uniform1i(gl.getUniformLocation(shader,"relief"),1);
 gl.useProgram(prog);
 let w=0,h=0,paint,depth;
 function layer(format,attachment){
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,attachment,gl.TEXTURE_2D,tex,0);
  gl.bindTexture(gl.TEXTURE_2D,null);
  return tex;
 }
 return {
  begin(width,height){
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   if(w===width&&h===height)return true;
   if(paint){gl.deleteTexture(paint);gl.deleteTexture(depth);}
   w=width;h=height;
   paint=layer(gl.RGBA8,gl.COLOR_ATTACHMENT0);depth=layer(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE)return true;
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);return false;
  },
  finish(span){
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(shader);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,paint);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);
   gl.uniform1f(field,Math.max(.006,2*span/w));gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
   gl.bindVertexArray(null);gl.useProgram(prog);
  }
 };
}
let press=null;
try{press=printPass();}catch(error){console.warn("Using mesh contours",error);gl.useProgram(prog);}
function buffer(p,n,c){let vao=gl.createVertexArray();gl.bindVertexArray(vao);let bs=[];for(let i=0;i<3;i++){let b=gl.createBuffer();bs.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);let data=[p,n,c][i];gl.bufferData(gl.ARRAY_BUFFER,data||new Float32Array(p.length),gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0);}gl.bindVertexArray(null);return {vao,bs,count:p.length/3};}
function dispose(m){if(!m)return;gl.deleteVertexArray(m.vao);for(let b of m.bs)gl.deleteBuffer(b);}function draw(m,mode,kind=gl.TRIANGLES){if(!m||!m.count)return;gl.uniform1i(uniforms.mode,mode);gl.bindVertexArray(m.vao);gl.drawArrays(kind,0,m.count);}
const A=globalThis.AtlasIllustration,sea=A.sea(),plate=A.plate(),water=buffer(sea.p,sea.n,sea.c),baseMesh=buffer(plate.p,plate.n,plate.c),baseInk=buffer(plate.l),floor=buffer(new Float32Array([-200,-1.57,-200,200,-1.57,-200,-200,-1.57,200,200,-1.57,-200,200,-1.57,200,-200,-1.57,200]));let landArea=0,terrainInk=null,treeInk=null,detailMesh=null,detailInk=null,houseInk=null;
// Directional depth map. Fall back to material lighting if framebuffer unsupported.
const norm=v=>{let n=Math.hypot(...v);return v.map(x=>x/n);};
const lf=norm([.78,-.51,-.38]),lr=norm([-lf[2],0,lf[0]]),lu=[lr[1]*lf[2]-lr[2]*lf[1],lr[2]*lf[0]-lr[0]*lf[2],lr[0]*lf[1]-lr[1]*lf[0]];
let shadowTexture=null,shadowFbo=null,shadowProgram=null,shadowOK=false;
try{shadowTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shadowTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,1536,1536,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);shadowFbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowTexture,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE){shadowProgram=program("#version 300 es\nprecision highp float;layout(location=0)in vec3 pos;uniform vec3 r,u,f;void main(){gl_Position=vec4(dot(pos,r)/34.,dot(pos,u)/34.,dot(pos,f)/70.,1.);}","#version 300 es\nprecision highp float;void main(){}");shadowOK=true;}}catch(e){console.warn("Directional shadows unavailable",e);}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);}
const shadowUniforms=shadowOK?["r","u","f"].map(n=>gl.getUniformLocation(shadowProgram,n)):[];
function renderShadow(){if(!shadowOK)return;gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.viewport(0,0,1536,1536);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(shadowProgram);gl.uniform3fv(shadowUniforms[0],lr);gl.uniform3fv(shadowUniforms[1],lu);gl.uniform3fv(shadowUniforms[2],lf);for(let m of [terrain,plants,detailMesh,lifeMesh,peopleMesh,fieldMesh])if(m&&m.count){gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.count);}gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
const heightTexture=gl.createTexture();
function updateDepth(){let values=Uint8Array.from(heights,x=>Math.round(clamp((x+3)/9.85,0,1)*255));gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,heightTexture);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,T.N,T.N,0,gl.RED,gl.UNSIGNED_BYTE,values);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.activeTexture(gl.TEXTURE0);}
let forestDirty=true,forestTime=-Infinity,rainMesh=null,rainAt=-Infinity;
function updateRain(now){let rain=life.adventure?.weather.rain;if(!rain){if(rainMesh){dispose(rainMesh);rainMesh=null;}return;}if(now-rainAt<75&&rainMesh)return;rainAt=now;let p=[],t=life.clock;for(let i=0;i<165;i++){let x=(T.hash(i,190)*40-20+t*.74+40)%40-20,z=T.hash(i,292)*40-20,y=(8+T.hash(i,46)*5-(t*3.7)%5)%5+T.height(T.sample(heights,x,z));p.push(x,y+.32,z,x+.09,y,z+.045);}dispose(rainMesh);rainMesh=buffer(new Float32Array(p));}
function rebuild(now){
  updateDepth();let t=T.mesh(heights,E.byId(atlas.active)?.biome),d=A.detail(heights,E.byId(atlas.active)?.biome);for(let m of [terrain,foam,terrainInk,detailMesh,detailInk])dispose(m);
  terrain=buffer(t.p,t.n,t.c);foam=buffer(t.foam);terrainInk=buffer(A.contours(t));detailMesh=buffer(d.p,d.n,d.c);detailInk=buffer(d.l);landArea=t.land;
  forestDirty=true;dirty=false;lifeDirty=true;fieldDirty=true;
  if(!plants||!drag||now-forestTime>=240)rebuildForest(now);
}
function rebuildForest(now){
  let v=A.forest(heights,trees,life.nodes,speciesRegistry);dispose(plants);dispose(treeInk);plants=buffer(v.p,v.n,v.c);treeInk=buffer(v.l);
  let alive=trees.filter(a=>globalThis.WorldDesign?globalThis.WorldDesign.treeSite(T,heights,a[0],a[1]):T.sample(heights,a[0],a[1])>=2).length;
  $("area").textContent=Math.round(landArea)+" land units · "+alive+" trees";forestDirty=false;forestTime=now;
}
function axes(){let sy=Math.sin(yaw),cy=Math.cos(yaw),sa=Math.sin(angle),ca=Math.cos(angle);return {r:[cy,0,-sy],u:[-sy*sa,ca,-cy*sa],f:[-sy*ca,-sa,-cy*ca]};}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);function spans(){let a=canvas.width/canvas.height;return a>=1? [zoom*a/2,zoom/2]:[zoom/2,zoom/a/2];}
function pick(px,py){let rect=canvas.getBoundingClientRect(),[sx,sy]=spans(),a=axes(),u=(2*(px-rect.left)/rect.width-1)*sx,v=(1-2*(py-rect.top)/rect.height)*sy;let o=focus.map((f,i)=>f+a.r[i]*u+a.u[i]*v-a.f[i]*70);for(let y=4.2;y>=0;y-=.045){let t=(y-o[1])/a.f[1],x=o[0]+a.f[0]*t,z=o[2]+a.f[2]*t;if(Math.abs(x)>T.SIZE/2||Math.abs(z)>T.SIZE/2)continue;let h=T.sample(heights,x,z);if(T.height(h)>=y-.025)return [x,z,h];}let t=-o[1]/a.f[1];let x=o[0]+a.f[0]*t,z=o[2]+a.f[2]*t;return Math.abs(x)<=20&&Math.abs(z)<=20?[x,z,T.sample(heights,x,z)]:null;}
function paint(x,z,dt){if(!drag)return;if(tool==="zone"){zoneStroke(x,z);return;}let strength=Math.min(.42,dt*2.9);if(tool==="tree"){if(trees.length>=800)return;let a=T.hash(++strokeTime,7)*Math.PI*2,r=radius*Math.sqrt(T.hash(strokeTime,9)),xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;if(Math.abs(xx)<19&&Math.abs(zz)<19&&T.sample(heights,xx,zz)>2.1&&!life.works?.blocked(xx,zz,.35)&&!trees.some(p=>Math.hypot(p[0]-xx,p[1]-zz)<.74)){let tree=[xx,zz,.7+T.hash(strokeTime,8)*.6,T.hash(strokeTime,4)];if(drag.species&&speciesRegistry[drag.species])tree.push(drag.species);trees.push(tree);dirty=true;}}else if(tool==="erase"){let old=trees.length;trees=trees.filter(p=>Math.hypot(p[0]-x,p[1]-z)>radius);if(life.works?.erase(x,z,radius))lifeDirty=true;dirty=dirty||old!==trees.length;}else{T.sculpt(heights,x,z,radius,tool,strength,drag.target);dirty=true;}}
function paintAt(p,dt){if(!p)return;if(drag&&drag.prev){let d=Math.hypot(p[0]-drag.prev[0],p[1]-drag.prev[1]),steps=Math.min(30,Math.max(1,Math.ceil(d/Math.max(.25,radius*.3))));for(let i=1;i<=steps;i++){let a=i/steps;paint(drag.prev[0]+(p[0]-drag.prev[0])*a,drag.prev[1]+(p[1]-drag.prev[1])*a,Math.max(dt/steps,.018));}}else paint(p[0],p[1],dt);if(drag)drag.prev=p;}
function refreshSpecies(){
  if(!S)return;
  let previous=speciesRegistry,library=localSpecies();
  speciesRegistry=S.merge(Object.values(previous),[...library,...atlas.rewards()]);
  if(trees.some(t=>t[4]&&!previous[t[4]]&&speciesRegistry[t[4]]))dirty=true;
  let select=$("species-select");if(!select||!select.replaceChildren)return;
  select.replaceChildren();let option=document.createElement("option");option.value="";option.textContent="Wild forest";select.append(option);
  for(let spec of Object.values(speciesRegistry)){option=document.createElement("option");option.value=spec.id;option.textContent=spec.name;select.append(option);}
  if(!speciesRegistry[selectedSpecies])selectedSpecies="";select.value=selectedSpecies;
}
const buildTools=["tree","spring","berries","farm","mill","meadow","dock"];
let zoneType="housing",zoneStamp="",zoneNotice="",lastZone=null;
function zonesMode(type){
 if(!life.zones||atlas.active!==E.HOME||life.works?.aboard)return;
 dismiss();zoneType=type;zoneNotice="";
 if(tool!=="zone")setTool("zone");
 for(const id of [...Object.keys(globalThis.IslandZones.types),"clear"])$("zone-"+id).setAttribute("aria-pressed",String(type===id));
 zoneInfo();
}
function zoneInfo(){
 const Z=life.zones;if(!Z||tool!=="zone")return;
 const stock=life.strategy.status(),label=globalThis.IslandZones.types[zoneType];
 const region=lastZone&&Z.district(lastZone);
 $("zone-text").textContent=zoneNotice||(region?.type===zoneType?region.note:Z.report(zoneType));
 $("zone-stock").textContent=stock.timber+" timber · "+stock.stone+" stone · "+Math.floor(totalFood())+" food";
 $("zone-why").hidden=!label;
 $("zone-why").textContent=zoneNotice?"Status":"Why?";
}
function zoneWhy(){
 const types=globalThis.IslandZones.types;
 zoneNotice=zoneNotice?"":types[zoneType]?.[2]||"";zoneInfo();
}
$("open-lab").onclick=()=>{endStroke();save();location.href="lab.html";};
window.addEventListener("pageshow",e=>{if(e.persisted){globalThis.Patterns?.reload();refreshSpecies();lifeDirty=true;}});
$("zone-why").onclick=zoneWhy;
$("zone-toggle").onclick=()=>tool==="zone"?setTool("walk"):zonesMode(zoneType);
$("zones-tab").onclick=()=>zonesMode(zoneType);
for(const type of ["housing","farm","forest","nature","craft","clear"])$("zone-"+type).onclick=()=>zonesMode(type);
function zoneStroke(x,z){
 const Z=life.zones;
 if(!Z)return;
 zoneNotice="";
 const changed=Z.paint(zoneType,x,z,radius);lastZone={x,z};
 if(changed){lifeDirty=true;zoneStamp="";}
 else if(zoneType!=="clear"&&T.sample(heights,x,z)<2)zoneNotice="Paint on grass above the beach.";
}
function zoneOverlay(){
 const layer=$("zoning"),Z=life.zones;
 layer.hidden=tool!=="zone"||!Z;
 if(layer.hidden)return;
 const stamp=[Z.version,canvas.width,canvas.height,...focus,yaw,angle,zoom].join(":");
 if(zoneStamp===stamp)return;
 zoneStamp=stamp;
 layer.width=canvas.width;layer.height=canvas.height;
 const ctx=layer.getContext("2d"),a=axes(),sp=spans();
 function vertex(x,z){
  const v=[x-focus[0],T.height(T.sample(heights,x,z))+.04-focus[1],z-focus[2]];
  return [layer.width*(.5+dot(v,a.r)/(2*sp[0])),layer.height*(.5-dot(v,a.u)/(2*sp[1]))];
 }
 for(const p of Z.cells.values()){
  const {type,x,z}=p,colour=globalThis.IslandZones.types[type][1];
  const v=[vertex(x-.5,z-.5),vertex(x+.5,z-.5),vertex(x+.5,z+.5),vertex(x-.5,z+.5)];
  ctx.fillStyle=colour;ctx.globalAlpha=.36;ctx.beginPath();ctx.moveTo(...v[0]);for(let i=1;i<4;i++)ctx.lineTo(...v[i]);ctx.closePath();ctx.fill();
  ctx.strokeStyle=colour;ctx.globalAlpha=.96;ctx.lineWidth=2;ctx.beginPath();
  for(const [i,dx,dz] of [[0,0,-1],[1,1,0],[2,0,1],[3,-1,0]])if(Z.at(x+dx,z+dz)!==type){ctx.moveTo(...v[i]);ctx.lineTo(...v[(i+1)%4]);}
  ctx.stroke();
 }
}
function districtCard(p){
 const r=life.zones?.district(p);
 if(!r)return false;
 const [title,,why]=globalThis.IslandZones.types[r.type];
 const job=life.zones.plans.find(q=>life.zones.district(q)===r);
 const box=siteCard(title,r.note+". "+why);
 if(job){
  const close=Math.hypot(job.x-life.player.x,job.z-life.player.z)<1.5;
  option(box,close?"Help build":"Go to site",()=>{
   if(!close)return approach(job);
   if(life.paused){$("facility-status").textContent="Resume island life first.";return;}
   if(!life.zones.plans.includes(job)){dismiss();return;}
   life.zones.work(job);save();dismiss();announcePlay(life.zones.plans.includes(job)?"Building · "+job.done+" / 5":life.events[0]);
  });
 }
 option(box,"Walk here",()=>approach(p));option(box,"Edit zone",()=>zonesMode(r.type));
 return true;
}
function setGroup(g){group=g;$("zones-tab").setAttribute("aria-pressed",String(g==="zone"));document.querySelectorAll("[data-group]").forEach(b=>b.hidden=b.dataset.group!==g);$("sculpt-tab").setAttribute("aria-pressed",String(g==="sculpt"));$("build-tab").setAttribute("aria-pressed",String(g==="build"));}
$("sculpt-tab").onclick=()=>{setGroup("sculpt");setTool("raise");};
$("build-tab").onclick=()=>{setGroup("build");setTool("tree");};
let freeView=false;
function setTool(t){freeView=false;$("council").hidden=true;$("journal").hidden=true;let previous=tool;clearMotion();endStroke();if(buildTools.includes(t))setGroup("build");else if(["raise","lower","stretch","flatten","smooth"].includes(t))setGroup("sculpt");if(t==="zone")setGroup("zone");else if(group==="zone")setGroup("sculpt");
 $("stage").classList.toggle("zoning",t==="zone");$("zone-tools").hidden=t!=="zone";
 $("zone-toggle").setAttribute("aria-pressed",String(t==="zone"));zoneStamp="";tool=t;overview=false;$("stage").classList.toggle("playing",t==="walk");$("play-ui").hidden=t!=="walk";$("dock").hidden=t==="walk";$("play-edit").title=t==="walk"?"Build":"Finish building";$("play-edit").setAttribute("aria-label",$("play-edit").title);let picker=$("species-picker");if(picker)picker.hidden=t!=="tree";document.querySelectorAll("[data-tool]").forEach(b=>{let active=b.dataset.tool===t;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));});$("hint").textContent=t==="tree"&&selectedSpecies&&speciesRegistry[selectedSpecies]?"Paint "+speciesRegistry[selectedSpecies].name+" on grassy land.":descriptions[t];if(life.strategy&&globalThis.IslandStrategy?.costs[t]){let c=life.strategy.costFor(t);$("hint").textContent+=" · "+c[0]+" timber + "+c[1]+" stone";}canvas.style.cursor=t==="move"?"grab":t==="walk"?"pointer":"crosshair";if(t==="walk"){if(previous!=="walk"||zoom>24)zoom=16;focus=[life.player.x,life.player.y+.6,life.player.z];}if(t!=="walk"){if(previous==="walk")zoom=Math.max(zoom,29);hideInspect();hideFacility();}playUIAt=-Infinity;}
document.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>setTool(b.dataset.tool));$("brush").oninput=e=>radius=Number(e.target.value);refreshSpecies();let pickerSelect=$("species-select");if(pickerSelect)pickerSelect.onchange=()=>{selectedSpecies=speciesRegistry[pickerSelect.value]?pickerSelect.value:"";if(tool==="tree")setTool(tool);};
if(S&&typeof URLSearchParams!=="undefined"&&globalThis.location){let requested=new URLSearchParams(location.search).get("species");if(requested&&speciesRegistry[requested]){selectedSpecies=requested;if(pickerSelect)pickerSelect.value=requested;tool="tree";}}
if(life.works?.aboard||atlas.active!==E.HOME)tool="walk";setTool(tool);$("play-edit").onclick=()=>{hideFacility();hideInspect();setTool(tool==="walk"?"raise":"walk");};
function panBy(dx,dy){
 const a=axes(),scale=2*spans()[1]/canvas.getBoundingClientRect().height;
 freeView=true;
 for(const k of [0,2])focus[k]=clamp(focus[k]+scale*(-a.r[k]*dx+a.u[k]*dy/(Math.sin(angle)**2)),-21,21);
}
function pair(){let a=Array.from(pointers.values());return {x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,theta:Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x),d:Math.max(1,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y))};}
function endStroke(){if(drag?.kind==="zoneStart"&&pointers.size<2){snapshot();zoneStroke(drag.p[0],drag.p[1]);schedule();}
 if(drag&&drag.kind==="paint"){life.refresh();lifeDirty=true;schedule();}if(tool==="zone"&&drag)zoneInfo();drag=null;}
canvas.addEventListener("pointerdown",e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>=2){endStroke();gesture=pair();return;}if(tool==="move"||e.button===2||e.shiftKey){drag={kind:"view",x:e.clientX,y:e.clientY};return;}if(["walk",...buildTools.filter(t=>t!=="tree")].includes(tool)){drag={kind:"tap",x:e.clientX,y:e.clientY,tool};return;}let p=pick(e.clientX,e.clientY);if(!p)return;if(tool==="zone"){drag={kind:"zoneStart",x:e.clientX,y:e.clientY,p};return;}snapshot();drag={kind:"paint",x:e.clientX,y:e.clientY,species:selectedSpecies,target:clamp(Math.floor(p[2])+.65,1.65,T.MAX),prev:null};if(tool==="flatten"&&p[2]<1)drag.target=.35;hover=p;paintAt(p,.13);});
canvas.addEventListener("pointermove",e=>{if(pointers.size&&!pointers.has(e.pointerId))return;if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>=2&&gesture){let g=pair(),rect=canvas.getBoundingClientRect(),cx=rect.width/2,cy=rect.height/2;
 panBy(cx-gesture.x,cy-gesture.y);zoom=clamp(zoom*gesture.d/g.d,10,60);
 yaw+=Math.atan2(Math.sin(g.theta-gesture.theta),Math.cos(g.theta-gesture.theta));
 panBy(g.x-cx,g.y-cy);gesture=g;hover=null;return;}if(!drag){if(tool!=="walk"&&tool!=="move")hover=pick(e.clientX,e.clientY);return;}if(drag.kind==="zoneStart"){
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
 snapshot();drag.kind="paint";drag.prev=drag.p;zoneStroke(drag.p[0],drag.p[1]);
}if(drag.kind==="tap"){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>12){if(drag.tool==="walk"){drag.kind="pan";panBy(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;}else drag.cancel=true;}return;}if(drag.kind==="pan"){panBy(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;return;}if(drag.kind==="view"){yaw-=(e.clientX-drag.x)*.006;angle=clamp(angle+(e.clientY-drag.y)*.004,.46,1.25);drag.x=e.clientX;drag.y=e.clientY;return;}drag.x=e.clientX;drag.y=e.clientY;hover=pick(e.clientX,e.clientY);paintAt(hover,.045);});
function release(e){if(!pointers.has(e.pointerId))return;if(e.type==="pointerup"&&drag&&drag.kind==="tap"&&!drag.cancel&&pointers.size===1){const p=pick(e.clientX,e.clientY);if(p){if(drag.tool==="walk"){if(life.works?.aboard){overview=false;freeView=false;hideInspect();hideFacility();life.walk(p[0],p[1]);}else{const hit=hitAt(e.clientX,e.clientY);
 if(hit)tapObject(hit);else if(life.seasons&&p[2]<1)lookInside("sea",{x:p[0],z:p[1]});else if(!districtCard({x:p[0],z:p[1]}))approach({x:p[0],z:p[1]});}}else{let prev=state(),err=life.place(drag.tool,p[0],p[1]);if(err){$("hint").textContent=err;}else{undo.push(prev);if(undo.length>24)undo.shift();redo=[];buttons();lifeDirty=true;if(drag.tool==="spring")dirty=true;schedule();$("hint").textContent=descriptions[drag.tool];}}}}pointers.delete(e.pointerId);if(pointers.size<2){gesture=null;endStroke();}if(e.pointerType!=="mouse")hover=null;}
canvas.addEventListener("pointerup",release);canvas.addEventListener("pointercancel",release);canvas.addEventListener("lostpointercapture",release);canvas.addEventListener("pointerleave",()=>{if(!drag)hover=null;});canvas.addEventListener("contextmenu",e=>e.preventDefault());canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.001),12,70);},{passive:false});
$("full").onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){$("status").textContent="Full screen not supported";}};
function chartText(id){return id===E.HOME?"Home island":E.byId(id)?.name||"Uncharted island";}
function drawChart(){let c=$("chart-map"),ctx=c.getContext("2d");if(!ctx)return;let w=c.width,h=c.height;
 ctx.fillStyle="#e5eddf";ctx.fillRect(0,0,w,h);ctx.strokeStyle="#b7c8bd";ctx.lineWidth=.65;for(let x=0;x<w;x+=30){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=0;y<h;y+=30){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
 let origin=[.46*w,.62*h],home=homeSave.h;
 function silhouette(data,cx,cy,size,c0,c1){let step=Math.max(1,Math.floor(T.N/36)),f=size/T.N;for(let j=0;j<T.N;j+=step)for(let i=0;i<T.N;i+=step){let k=data[j*T.N+i];if(k<1)continue;ctx.fillStyle=k<2?c0:c1;ctx.fillRect(cx-size/2+i*f,cy-size/2+j*f,step*f+.25,step*f+.25);}}
 silhouette(home,origin[0],origin[1],77,"#b9b093","#738d66");ctx.fillStyle="#2e433b";ctx.font="600 12px system-ui";ctx.textAlign="center";ctx.fillText("Home",origin[0],origin[1]+43);
 for(let d of atlas.manifest()){let x=d.chart[0]*w,y=d.chart[1]*h;ctx.strokeStyle=d.unlocked?"#708d7d":"#afc0b6";ctx.setLineDash(d.unlocked?[5,5]:[2,7]);ctx.beginPath();ctx.moveTo(...origin);ctx.lineTo(x,y);ctx.stroke();ctx.setLineDash([]);if(d.unlocked||d.visited){let w0=E.generate(d.id);silhouette(w0.h,x,y,61,"#bfb59c",d.biome==="basalt"?"#807e72":"#788c66");}else{ctx.strokeStyle="#a6b6ab";ctx.beginPath();ctx.ellipse(x,y,20,15,0,0,Math.PI*2);ctx.stroke();}ctx.fillStyle="#2e433b";ctx.font="11px system-ui";ctx.fillText(d.unlocked||d.visited?d.name:"?",x,y+35);if(d.visited){const strategy=homeStrategy(),owner=strategy?.owner(d.id);if(owner){ctx.fillStyle=globalThis.IslandStrategy.factions[owner].colour;ctx.beginPath();ctx.arc(x+22,y-22,5,0,Math.PI*2);ctx.fill();}}}
 let p=atlas.active===E.HOME?origin:E.byId(atlas.active).chart.map((x,i)=>x*(i?h:w));ctx.beginPath();ctx.arc(p[0],p[1],4.5,0,Math.PI*2);ctx.fillStyle="#a75d39";ctx.fill();
}
function voyageAllowed(id){if(id===E.HOME||id==="windward")return true;let strategy=homeStrategy();return !strategy||strategy.canExplore(id);}
function renderChart(){let list=$("chart-list"),notes=$("chart-notes");list.replaceChildren();notes.replaceChildren();$("chart-summary").textContent=atlas.completeCount+" islands surveyed · "+chartText(atlas.active);
 function card(title,detail,action,id,disabled=false){let div=document.createElement("div"),copy=document.createElement("div"),strong=document.createElement("strong"),small=document.createElement("small"),b=document.createElement("button");strong.textContent=title;small.textContent=detail;copy.append(strong,small);b.textContent=action;b.disabled=disabled||!!atlas.pending;b.onclick=()=>beginVoyage(id);div.append(copy,b);list.append(div);}
 if(atlas.active!==E.HOME)card("Home island","Your permanent settlement","Return home",E.HOME);
 for(let d of atlas.manifest()){if(!d.unlocked&&!d.visited)continue;let known=d.unlocked||d.visited,locked=!voyageAllowed(d.id),post=homeStrategy()?.status().posts[d.id],owner=homeStrategy()?.owner(d.id),who=owner?globalThis.IslandStrategy.factions[owner].name:null;card(known?d.name:"Uncharted waters",known?(d.available?d.bearing+" · "+(locked?"Requires navigation":post?post+" station":d.visited&&who?who+" settlement":d.complete?"Surveyed":"Explore coast"):"Archived in your field journal"):"Complete another island survey to chart this route.",d.id===atlas.active?"Here":!d.available?"Archived":!d.unlocked?"Unknown":locked?"Develop":d.visited?"Revisit":"Sail",d.id,d.id===atlas.active||!d.unlocked||locked);}
 let log=atlas.serialize().history;for(let r of Object.values(log)){const group=document.createElement("div"),title=document.createElement("strong");title.textContent=r.name;group.append(title);for(let n of r.notes){let p=document.createElement("p");p.textContent=n.name+" — "+n.note;group.append(p);}notes.append(group);}if(!Object.keys(log).length){let p=document.createElement("p");p.textContent="Discover and record field sites to begin your journal.";notes.append(p);}drawChart();
}
function openChart(){clearMotion();endStroke();hideFacility();hideInspect();$("council").hidden=true;$("journal").hidden=true;$("chart-screen").hidden=false;renderChart();}
$("chart-toggle").onclick=openChart;$("chart-close").onclick=()=>{if(!atlas.pending)$("chart-screen").hidden=true;};
function beginVoyage(id){if(!atlas.canDepart(id)||atlas.pending)return;if(!voyageAllowed(id)){$("chart-summary").textContent="Develop navigation before sailing further.";return;}clearMotion();endStroke();clearTimeout(saveTimer);saveTimer=0;if(!save()){$("chart-summary").textContent="Cannot depart: the current island could not be saved.";return;}if(!atlas.depart(id))return;startPassage(id);return;}
const seaCanvas=$("passage-map");
let helm=null,course=null,waterTime=0;
// Extract horizontal runs of the actual terrain once per voyage, including separate islets.
function portSketch(id){
 const data=id===E.HOME?homeSave.h:atlas.world(id).h;
 const bands=[[],[],[],[],[]];
 for(let j=0;j<T.N;j++){
  let band=-1,start=0;
  for(let i=0;i<=T.N;i++){
   const v=i===T.N?-10:data[j*T.N+i],next=v<.48?-1:v<1?0:v<2?1:v<3?2:v<4?3:4;
   if(next===band)continue;
   if(band>=0)bands[band].push([start-T.N/2,j-T.N/2,i-start]);
   start=i;band=next;
  }
 }
 return bands;
}
function startPassage(id,old){
 const coord=k=>k===E.HOME?[.46,.62]:E.byId(k).chart;
 const a=coord(atlas.active),b=coord(id),heading=Math.atan2(b[1]-a[1],b[0]-a[0]);
 passage={id,x:0,y:0,heading};
 if(old&&[old.x,old.y,old.heading].every(Number.isFinite))Object.assign(passage,{x:old.x,y:old.y,heading:old.heading});
 course={x:Math.cos(heading),y:Math.sin(heading),length:Math.hypot(b[0]-a[0],b[1]-a[1])*1.55};
 course.ports=[portSketch(atlas.active),portSketch(id)];course.x*=course.length;course.y*=course.length;
 $("chart-screen").hidden=true;$("passage").hidden=false;
 $("port-name").textContent=chartText(id);helm=null;save();sailFrame(0);
}
function finishPassage(){passage=null;helm=null;course=null;$("passage").hidden=true;clearMotion();}
$("turn-back").onclick=()=>{atlas.cancel();finishPassage();save();};
function steerSea(e){
 const rect=seaCanvas.getBoundingClientRect(),r=Math.min(rect.width,rect.height)*.72/Math.max(.85,course.length);
 helm={x:course.x/2+(e.clientX-rect.left-rect.width/2)/r,y:course.y/2+(e.clientY-rect.top-rect.height/2)/r};
}
seaCanvas.addEventListener("pointerdown",e=>{seaCanvas.setPointerCapture(e.pointerId);steerSea(e);});
seaCanvas.addEventListener("pointermove",e=>{if(seaCanvas.hasPointerCapture(e.pointerId))steerSea(e);});
seaCanvas.addEventListener("pointercancel",()=>helm=null);
function sailFrame(dt){
 if(dt>0&&!life.paused)(atlas.active===E.HOME?life:homeSimulation)?.update(Math.min(.07,dt));
 const p=passage,c=course,ctx=seaCanvas.getContext("2d"),w=seaCanvas.clientWidth,h=seaCanvas.clientHeight,r=Math.min(w,h)*.72/Math.max(.85,c.length);
 const px=x=>w/2+(x-c.x/2)*r,py=y=>h/2+(y-c.y/2)*r;
 let vx=Number(keys.has("ArrowRight")||keys.has("d"))-Number(keys.has("ArrowLeft")||keys.has("a")),vy=Number(keys.has("ArrowDown")||keys.has("s"))-Number(keys.has("ArrowUp")||keys.has("w"));
 if(vx||vy)helm=null;else if(helm){vx=helm.x-p.x;vy=helm.y-p.y;if(Math.hypot(vx,vy)<.012){helm=null;vx=vy=0;}}
 const moving=vx||vy;
 if(moving){
  let delta=Math.atan2(vy,vx)-p.heading;p.heading+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-dt*5,dt*5);
  const speed=.108*(1+.23*Math.cos(p.heading+.45))*(homeStrategy()?.canExplore("basalt")?1.3:1);
  const step=dt*speed*Math.max(0,Math.cos(delta));
  p.x=clamp(p.x+Math.cos(p.heading)*step,c.x/2-(w*.45)/r,c.x/2+(w*.45)/r);
  p.y=clamp(p.y+Math.sin(p.heading)*step,c.y/2-(h*.45)/r,c.y/2+(h*.45)/r);
 }
 if(Math.hypot(p.x-c.x,p.y-c.y)<.064){
  if(atlas.active===E.HOME)homeSave=packWorld();
  completeVoyage();return;
 }
 if(Math.floor(waterTime/3)!==Math.floor((waterTime+dt)/3))save();waterTime+=dt;
 const ratio=Math.min(2,devicePixelRatio||1);
 if(seaCanvas.width!==w*ratio||seaCanvas.height!==h*ratio){seaCanvas.width=w*ratio;seaCanvas.height=h*ratio;}
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle="#599ba0";ctx.fillRect(0,0,w,h);
 ctx.strokeStyle="#d1e5d8";ctx.lineWidth=1;
 for(let i=0;i<220;i++){let x=T.hash(i,32)*w+Math.sin(waterTime+i)*3,y=T.hash(i,72)*h;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+3+i%10,y);ctx.stroke();}
 function line(x,y,u,v){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();}
 ctx.strokeStyle="#355b60";ctx.setLineDash([3,7]);line(px(p.x),py(p.y),px(c.x),py(c.y));ctx.setLineDash([]);
 for(let k of [0,1]){
  const x=px(k*c.x),y=py(k*c.y);
  const inks=["#acd8c6","#f4deaf","#9da962","#617f51","#405e49"];
  c.ports[k].forEach((runs,n)=>{
   ctx.fillStyle=inks[n];for(const [u,v,len] of runs)ctx.fillRect(x+u,y+v,len+.4,1.3);
  });
  ctx.fillStyle="#24454a";ctx.fillRect(x,y-28,2,28);ctx.fillStyle=k?"#b54c30":"#fff8dc";ctx.fillRect(x+2,y-28,13,8);
 }
 if(helm){ctx.strokeStyle="#fff9dc";ctx.beginPath();ctx.arc(px(helm.x),py(helm.y),8,0,Math.PI*2);ctx.stroke();}
 ctx.save();ctx.translate(px(p.x),py(p.y));ctx.rotate(p.heading);
 if(moving){ctx.strokeStyle="#f8f7e4";for(let side of [-1,1])line(-8,side*4,-32,side*(10+Math.sin(waterTime*5)));}
 function shape(points,col){ctx.beginPath();for(let q of points)ctx.lineTo(...q);ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.strokeStyle="#324d49";ctx.stroke();}
 const sail=globalThis.Patterns?.pick("boat"),cloth=sail&&Patterns.paints[sail.paint].slice(1).map(c=>"rgb("+c.map(v=>Math.round(v*255)).join(",")+")");
 shape([[-14,-6],[5,-6],[18,0],[5,6],[-14,6]],cloth?.[1]||"#ac6c42");shape([[7,0],[-9,-15],[-10,2]],"#fff6db");shape([[13,0],[1,7],[1,0]],cloth?.[2]||"#dc5934");ctx.restore();
 $("port-range").textContent=Math.ceil(100*Math.hypot(p.x-c.x,p.y-c.y))+" m  ·  "+(moving?"Under sail":"Tap the water to steer");
}

function completeVoyage(){finishPassage();const prev=atlas.active,id=atlas.arrive();if(!id)return;if(id===E.HOME){if(homeSimulation)homeSave.life=homeSimulation.serialize();homeSimulation=null;}else {if(prev===E.HOME||!homeSimulation)startHomeSimulation();homeStrategy()?.contact(id);}let w=id===E.HOME?homeSave:atlas.world(id);useWorld(w,id);life.paused=false;$("pause").setAttribute("aria-pressed","false");$("pause").setAttribute("aria-label","Pause island life");undo=[];redo=[];buttons();hideInspect();hideFacility();$("journal").hidden=true;$("chart-close").disabled=false;$("chart-voyage").hidden=true;$("chart-screen").hidden=true;fieldTarget=null;fieldNear=null;fieldMessage="";feedback="";feedbackUntil=0;fieldDirty=true;dirty=true;lifeDirty=true;forestDirty=true;hover=null;focus=[0,.3,0];yaw=Math.PI/4;angle=.66;zoom=52;refreshSpecies();setTool("walk");updateLocationUI();save();}
function updateLocationUI(){let away=atlas.active!==E.HOME;$("zones-tab").hidden=away;$("zone-toggle").hidden=away;$("island-title").textContent=away?chartText(atlas.active):"Home island";$("island-subtitle").textContent=away?(foreignSettlement(atlas.active)?.name||"Expedition")+" · "+E.byId(atlas.active).bearing:"Home island";$("reset").disabled=away;$("council-toggle").hidden=!homeStrategy();$("council").hidden=true;  $("journal-toggle").setAttribute("aria-label","Island notebook"); $("journal-toggle").title="Island notebook"; notebookStamp=""; $("field-panel").hidden=!away;$("field-markers").hidden=!away;$("field-result").textContent="";$("field-markers").replaceChildren();fieldButtons=[];for(let s of fieldSites){let b=document.createElement("button");b.textContent=s.name;b.setAttribute("aria-label","Walk to "+s.name);b.onclick=()=>walkToSite(s);$("field-markers").append(b);fieldButtons.push({s,b});}if(away)updateField();}
function fieldNotes(){return atlas.entry(atlas.active)?.notes||[];}
function nextSite(){return fieldSites.find(s=>!fieldNotes().some(n=>n.id===s.id));}
function walkToSite(s){if(!s)return;fieldTarget=s;setTool("walk");if(!life.walk(s.x,s.z)){fieldMessage="No land route. Sculpt a gentle connection, or approach from another direction.";}else fieldMessage="Walking to "+s.name;updateField();}
function updateField(){if(atlas.active===E.HOME)return;let notes=fieldNotes(),record=atlas.entry(atlas.active),remaining=fieldSites.filter(s=>!notes.some(n=>n.id===s.id));fieldNear=remaining.find(s=>Math.hypot(life.player.x-s.x,life.player.z-s.z)<=1.35&&life.dry(s.x,s.z)&&life.dry(life.player.x,life.player.z)&&!life.works?.aboard)||null;
 $("field-title").textContent=(record?.complete?"Survey complete":"Field notes")+" · "+notes.length+"/"+fieldSites.length;
 $("field-detail").textContent=fieldNear?"Nearby: "+fieldNear.name:fieldTarget&&!notes.some(n=>n.id===fieldTarget.id)?"Destination: "+fieldTarget.name:remaining.length?"Find the marked sites and record what you observe.":"Return home or discover another island.";
 $("field-action").textContent=fieldNear?"Observe":remaining.length?"Find next site":"Open sea chart";$("field-result").textContent=fieldMessage;
}
$("field-action").onclick=()=>{if(fieldNear){let result=atlas.observe(atlas.active,fieldNear.id,life.player,heights);if(result.error){fieldMessage=result.error;}else{fieldMessage=result.note+(result.reward?" Seed collected: "+result.reward+".":"")+(result.complete?" A new route may now be charted.":"");fieldDirty=true;fieldTarget=null;refreshSpecies();save();}updateField();}else if(nextSite())walkToSite(nextSite());else openChart();};
function clearMotion(){const id=stickID;stickID=null;stick={x:0,y:0};keys.clear();life?.steer?.(0,0);$("joystick-knob").style.transform="translate(-50%,-50%)";if(id!==null){try{let j=$("joystick");if(j.hasPointerCapture(id))j.releasePointerCapture(id);}catch(e){}}}
function aimStick(e){let j=$("joystick"),r=j.getBoundingClientRect(),max=Math.max(18,Math.min(r.width,r.height)*.34),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,len=Math.hypot(dx,dy),f=Math.min(1,max/Math.max(1,len));stick={x:dx*f/max,y:dy*f/max};$("joystick-knob").style.transform="translate(calc(-50% + "+(dx*f)+"px),calc(-50% + "+(dy*f)+"px))";}
const joystick=$("joystick");
joystick.addEventListener("pointerdown",e=>{if(tool!=="walk"||stickID!==null)return;e.preventDefault();stickID=e.pointerId;joystick.setPointerCapture(e.pointerId);hideInspect();hideFacility();aimStick(e);});
joystick.addEventListener("pointermove",e=>{if(e.pointerId===stickID){e.preventDefault();aimStick(e);}});
function stopStick(e){if(e.pointerId===stickID)clearMotion();}
for(let name of ["pointerup","pointercancel","lostpointercapture"])joystick.addEventListener(name,stopStick);
const moveKeys=new Set(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","w","a","s","d"]);
window.addEventListener("keydown",e=>{if(tool!=="walk"||!$("chart-screen").hidden||e.target?.matches?.("input,select,textarea"))return;if(moveKeys.has(e.key)){e.preventDefault();keys.add(e.key);}else if(e.key===" "&&!e.repeat){e.preventDefault();playAction();}});
window.addEventListener("keyup",e=>{if(moveKeys.has(e.key))keys.delete(e.key);});
window.addEventListener("blur",clearMotion);
let wasSteering=false;
function moveInput(){if(tool!=="walk"||atlas.pending||!$("chart-screen").hidden||!$("council").hidden||!$("journal").hidden||life.paused){if(wasSteering){life.steer(0,0);wasSteering=false;}return;}let x=stick.x+(keys.has("ArrowRight")||keys.has("d")?1:0)-(keys.has("ArrowLeft")||keys.has("a")?1:0),y=stick.y+(keys.has("ArrowDown")||keys.has("s")?1:0)-(keys.has("ArrowUp")||keys.has("w")?1:0),n=Math.hypot(x,y);if(n>.065){overview=false;freeView=false;let strength=Math.pow(Math.min(1,(n-.065)/.935),1.35),c=Math.cos(yaw),s=Math.sin(yaw),z=y/Math.sin(angle),scale=strength/Math.hypot(x,z);life.steer((c*x+s*z)*scale,(-s*x+c*z)*scale);wasSteering=true;}else if(wasSteering){life.steer(0,0);wasSteering=false;}}
function playGoal(){if(life.works?.aboard)return {title:"At sea",detail:"Sail with the joystick",target:null};const t=life.errand();if(t)return {title:t.title,detail:t.owner.name,target:{x:t.target.x,z:t.target.z,name:t.title}};
 let s=atlas.active!==E.HOME?nextSite():null;if(s)return {title:"Explore "+chartText(atlas.active),detail:"Field sites "+fieldNotes().length+"/"+fieldSites.length,target:s};return life.adventure?.objective()||{title:"Explore the island",detail:"Tap a place or move the joystick",target:null};}
function nearSettler(){return life.agents.find(s=>Math.hypot(s.x-life.player.x,s.z-life.player.z)<1.35);}
function nearHarbour(){return life.works?.sites.find(s=>s.kind==="dock"&&life.works.active(s)&&Math.hypot(life.player.x-s.x,life.player.z-s.z)<=1.35&&Math.hypot(s.boat.x-s.bx,s.boat.z-s.bz)<=.4);}
function announcePlay(message){feedback=message;feedbackUntil=last+4200;$("play-notice").textContent=message;}
function nearbyWork(){
 if(!life.strategy||life.works?.aboard||life.paused)return null;
 return life.strategy.districts().find(b=>b.building&&Math.hypot(life.player.x-b.x,life.player.z-b.z)<1.3);
}
function playAction(){if(tool!=="walk"||atlas.pending||!$("chart-screen").hidden||!$("council").hidden)return;if(life.works?.aboard){let marine=life.adventure?.nearest(2.1);if(marine&&!life.adventure.report().find(r=>r.kind===marine.kind)?.observed){if(life.adventure.record(marine)){save();announcePlay(life.adventure.message);}return;}$("fish").onclick();announcePlay($("sea-note").textContent);return;}if(atlas.active!==E.HOME)updateField();if(fieldNear){$("field-action").onclick();announcePlay(fieldMessage);return;}if(taskAction())return;let harbour=nearHarbour();if(harbour){if(!life.works.board(harbour.id)){clearMotion();hideFacility();save();}return;}const work=nearbyWork();
 if(work?.building?.next>life.clock){announcePlay("The next beam will be ready soon.");return;}if(work&&life.strategy.build(work)){save();announcePlay(work.building?"Building · "+work.building.done+" / "+work.building.total:life.events[0]);return;}
 let a=life.adventure;if(a?.context()?.kind==="station"){$("journal-toggle").onclick();return;}if(a?.context()){if(a.action()){save();}if(a.message)announcePlay(a.message);return;}let person=nearSettler();if(person){if(atlas.active!==E.HOME&&foreignSettlement(atlas.active)){councilTab("world");$("council-toggle").onclick();return;}selected=person.id;showInspect(person);return;}life.hop();}
$("play-action").onclick=playAction;
function goGoal(){freeView=false;overview=false;let g=playGoal(),q=g.target;if(!q)return;clearMotion();if(q.kind&&fieldSites.includes(q)){walkToSite(q);if(fieldMessage.startsWith("No land"))announcePlay(fieldMessage);return;}if(taskAction())return;if(!life.walk(q.x,q.z))announcePlay("No land route. Go around or sculpt a connection.");}
$("goal-next").onclick=goGoal;$("goal-arrow").onclick=goGoal;
function updatePlayUI(now){$("zone-toggle").hidden=atlas.active!==E.HOME||!!life.works?.aboard;if(tool!=="walk")return;if(now-playUIAt>=100&&atlas.active!==E.HOME)updateField();let a=life.adventure,g=playGoal(),c=a?.context(),board=nearHarbour(),aboard=!!life.works?.aboard;if(now-playUIAt>=100){playUIAt=now;$("locate").hidden=!freeView;$("goal-title").textContent=g.title;$("goal-detail").textContent=g.detail;$("goal-next").hidden=!g.target;let marine=aboard?a?.nearest(2.1):null,unseen=marine&&!a.report().find(r=>r.kind===marine.kind)?.observed;let label=aboard?(unseen?"Observe":"Fish"):fieldNear?"Observe":life.errand()?.ready?(life.errand().house.request.back?"Choose":"Collect"):board?"Board":nearbyWork()?"Help":c?.label||(nearSettler()?"Talk":"Jump");$("play-action").textContent=label;$("play-action").setAttribute("aria-label",label);$("play-action").classList.toggle("ready",label!=="Jump");$("play-notice").textContent=now<feedbackUntil?feedback:a?.message||(wasSteering&&life.player.action==="Path blocked"?"Go around or sculpt a connection.":"");}
 let b=$("goal-arrow"),q=g.target;if(freeView||overview||!q||aboard||!life.dry(q.x,q.z)){b.hidden=true;return;}let r=canvas.getBoundingClientRect(),a0=axes(),sp=spans(),delta=[q.x-focus[0],T.height(T.sample(heights,q.x,q.z))+.95-focus[1],q.z-focus[2]],x=r.width*(.5+dot(delta,a0.r)/(2*sp[0])),y=r.height*(.5-dot(delta,a0.u)/(2*sp[1])),cx=clamp(x,70,r.width-70),cy=clamp(y,90,r.height-112);b.hidden=Math.hypot(life.player.x-q.x,life.player.z-q.z)<1.25;b.style.left=cx+"px";b.style.top=cy+"px";let off=Math.hypot(x-cx,y-cy)>25,dx=x-r.width/2,dy=y-r.height/2,arrow=Math.abs(dx)>Math.abs(dy)?dx<0?"←":"→":dy<0?"↑":"↓";b.textContent=(off?arrow:"↓")+" "+(q.name||"Field site");
}
function updatePositionTags(){let a=axes(),sp=spans(),rect=canvas.getBoundingClientRect(),notes=fieldNotes();for(let {s,b} of fieldButtons){let v=T.sample(heights,s.x,s.z),q=[s.x-focus[0],T.height(v)+1.45-focus[1],s.z-focus[2]],x=rect.width*(.5+dot(q,a.r)/(2*sp[0])),y=rect.height*(.5-dot(q,a.u)/(2*sp[1]));b.hidden=tool!=="walk"||v<1||x<35||x>rect.width-35||y<78||y>rect.height-125;b.style.left=x+"px";b.style.top=y+"px";b.classList.toggle("observed",notes.some(n=>n.id===s.id));}}
function outpostLocation(){let kind=homeStrategy()?.status().posts?.[atlas.active];if(!kind)return null;let best=null,score=Infinity;for(let z=-17;z<=17;z+=.75)for(let x=-17;x<=17;x+=.75){if(!life.flat(x,z,.8)||fieldSites.some(s=>Math.hypot(s.x-x,s.z-z)<2)||trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<1.1))continue;let d=Math.hypot(x+5,z-8);if(d<score){best={x,z,kind};score=d;}}return best;}
function updateFieldArt(){if(!fieldDirty)return;dispose(fieldMesh);fieldMesh=null;if(fieldSites.length){let m=globalThis.IslandArt.fieldSites(fieldSites,heights,fieldNotes(),outpostLocation());fieldMesh=buffer(m.p,m.n,m.c);}fieldDirty=false;}
// Compare projected distances instead of selecting every person ahead of every building.
function hitAt(px,py){
 const rect=canvas.getBoundingClientRect(),a=axes(),sp=spans();
 let best=null,score=Infinity;
 function test(type,b,h,r=22,bias=0){
  if(!b)return;
  const y=T.height(T.sample(heights,b.x,b.z))+h;
  const q=[b.x-focus[0],y-focus[1],b.z-focus[2]];
  const d=Math.hypot(px-rect.left-rect.width*(.5+dot(q,a.r)/(2*sp[0])),py-rect.top-rect.height*(.5-dot(q,a.u)/(2*sp[1])));
  if(d<=r&&d+bias<score&&(type!=="tree"||globalThis.WorldDesign?.treeSite(T,heights,b.x,b.z))){score=d+bias;best={type,b};}
 }
 for(const b of life.agents)test("person",b,.49,24,-4);
 for(const b of life.zones?.plans||[])test("plot",b,.3,21);
 for(const b of life.houses)if(life.flat(b.x,b.z,.65))test("house",b,b.loft?.86:.55,25);
 for(const b of life.works?.sites||[]){test("facility",b,b.kind==="mill"?.8:.25,26);if(b.boat)test("facilityBoat",b.boat,.23);}
 for(const b of life.nodes)if(life.dry(b.x,b.z))test(b.kind,b,.22);
 const ad=life.adventure;
 test("station",ad?.station,.7);test("camp",ad?.camp,.3);test("pet",ad?.pet,.2);
 for(const b of ad?.animals||[])test("animal",b,b.kind==="gull"?2.1:b.kind==="deer"?.65:b.kind==="butterfly"?.45:.2,21,2);
 for(const t of trees)test("tree",{x:t[0],z:t[1]},.8*t[2],17,6);
 return best;
}
function option(box,label,fn){
 const button=civicElement("button",label);button.onclick=fn;box.append(button);
}
function dismiss(){hideInspect();hideFacility();$("journal").hidden=true;$("council").hidden=true;}
function approach(b){
 dismiss();freeView=false;overview=false;
 if(!life.walk(b.x,b.z))announcePlay("No path here. Try another side.");
}
function siteCard(name,copy){
 dismiss();clearMotion();$("facility").hidden=false;$("board").hidden=true;
 $("facility-name").textContent=name;$("facility-status").textContent=copy;
 const box=$("site-choices");box.replaceChildren();return box;
}
function openHome(b){
 dismiss();selectedHome=b.id;councilTab("homes");$("council-toggle").onclick();
}
function showReward(){
 const task=life.errand();if(!task)return;
 const box=siteCard(task.owner.name+"’s home","“We have room for one addition. A pantry makes our food last longer. A wind pump keeps our water tank full.”");
 for(const [key,label] of [["pantry","Build pantry"],["pump","Build wind pump"]])option(box,label,()=>{
  if(life.finishStep(key)){dismiss();save();announcePlay(life.events[0]);}
  else $("facility-status").textContent="Resume play and stand by the house.";
 });
}
function taskAction(){
 const t=life.errand();if(!t?.ready||life.works?.aboard)return false;
 if(life.paused){announcePlay("Resume play first.");return true;}
 if(t.house.request.back)showReward();
 else{dismiss();const ok=life.finishStep();save();announcePlay(life.events[0]);if(ok)goGoal();}
 return true;
}
function household(box,b){
 if(!life.strategy||!b)return;
 option(box,"Manage home",()=>openHome(b));
 const t=life.errand();
 if(t){
  option(box,t.ready?(t.house.request.back?"Choose reward":"Collect"):t.title,()=>{dismiss();if(!taskAction())goGoal();});
  if(t.house===b)option(box,"End quest",()=>{delete b.request;dismiss();save();announcePlay("Quest ended.");});
 }else if(!b.extension){
  const types=["wood","spring","berries"],index=Number(b.owner.split("-")[1])%3;
  option(box,"Take quest",()=>{
   for(let i=0;i<3;i++)if(life.ask(b,types[(index+i)%3])){dismiss();save();announcePlay(life.events[0]);goGoal();return;}
   announcePlay("Connect the house to a tree, spring or berries.");dismiss();
  });
 }
}
function lookInside(type,b){
 dismiss();clearMotion();globalThis.IslandSeasons.open(life,type,b,save);
}
function tapObject(hit){
 const {type,b}=hit;
 dismiss();clearMotion();
 if(type==="plot"){districtCard(b);return;}if(type==="person"){selected=b.id;showInspect(b);return;}
 if(type==="facility"||type==="facilityBoat"){
  const s=type==="facility"?b:life.works.sites.find(s=>s.boat===b);
  if(s)showFacility(s);return;
 }
 if(type==="house"){
  if(life.seasons&&b.frame)return lookInside("house",b);
  const owner=life.agents.find(a=>a.home===b.id),trade=globalThis.IslandStrategy.trades[b.trade];
  const title=trade?trade[b.loft?"master":"name"]:"Cottage";
  const desc=b.building?"Fitting beams · "+b.building.done+" / "+b.building.total:trade?.effect||"A home by the sea.";
  const box=siteCard(owner?owner.name+"’s "+title.toLowerCase():title,desc+(b.extension==="pump"?" Wind pump · water lasts longer.":b.extension==="pantry"?" Pantry · food lasts longer.":""));
  if(owner&&life.seasons)option(box,"Look inside",()=>lookInside("house",b));
  if(owner)household(box,b);if(life.zones?.district(b))option(box,"District",()=>districtCard(b));
  option(box,b.building?"Go help":"Visit",()=>approach(b));
  if(owner)option(box,"Talk to "+owner.name,()=>tapObject({type:"person",b:owner}));
  return;
 }
 if(type==="animal"){
  const spec=globalThis.IslandAdventure.species[b.kind];
  const box=siteCard(spec.name,b.mode+" · "+spec.note);
  if(Math.hypot(life.player.x-b.x,life.player.z-b.z)<=2.65)option(box,"Observe",()=>{
   if(life.adventure.record(b)){save();dismiss();announcePlay(life.adventure.message);}
   else $("facility-status").textContent="It moved away. Get closer.";
  });
  if(life.dry(b.x,b.z))option(box,"Approach",()=>approach(b));
  option(box,"Field notes",()=>{$("journal-toggle").onclick();});return;
 }
 const [title,text,brush]={
  berries:["Berry bush",Math.floor(b.stock)+" berries. Rain speeds up growth.","berries"],
  spring:["Fresh spring","Farms need a spring within six steps.","farm"],
  tree:["Woodland","Settlers collect branches here. Trees can block a mill’s wind.","tree"],
  station:["Field station","Review your wildlife discoveries."],
  camp:["Camp","Rest here after exploring."],pet:["Companion","Your island companion."]
 }[type];
 const box=siteCard(title,text);
 if(life.seasons&&["spring","tree"].includes(type))option(box,type==="tree"?"Under the roots":"Clay bank",()=>lookInside(type,b));
 if(life.zones?.district(b))option(box,"District",()=>districtCard(b));
 const t=life.errand();
 if(t&&!t.house.request.back&&Math.hypot(t.target.x-b.x,t.target.z-b.z)<.15)
  option(box,t.ready?"Collect":"Go to quest",()=>{dismiss();if(!taskAction())goGoal();});
 option(box,"Walk here",()=>approach(b));
 if(brush&&life.strategy)option(box,brush==="farm"?"Plant farm":brush==="tree"?"Plant trees":"Plant berries",()=>{dismiss();setTool(brush);});
 if(type==="station")option(box,"Field notes",()=>$("journal-toggle").onclick());
}
function hideFacility(){facilityId=null;$("facility").hidden=true;}
function showFacility(s){
 const box=siteCard("","");facilityId=s.id;updateFacility();if(life.zones?.district(s))option(box,"District",()=>districtCard(s));
 option(box,"Walk here",()=>{freeView=false;overview=false;if(life.walk(s.x,s.z)){if(s.kind!=="dock")hideFacility();}else $("facility-status").textContent="No route to this building.";});
 if(s.kind!=="dock"&&life.works.active(s))option(box,"Help out",()=>{
  if(life.paused){$("facility-status").textContent="Resume island life first.";return;}
  if(Math.hypot(s.x-life.player.x,s.z-life.player.z)>1.4){approach(s);announcePlay("Tap the building again when you arrive.");return;}
  if(s.kind==="mill"&&(!life.works.windy(s)||life.works.grain<2)||s.kind==="farm"&&!life.works.watered(s)){updateFacility();return;}
  life.works.tend(s.id);save();dismiss();announcePlay("Work advanced · "+Math.floor(s.progress*100)+"%");
 });
 if(life.strategy)option(box,"Assign workers",()=>{dismiss();councilTab("village");$("council-toggle").onclick();});
}
function updateFacility(){if(!facilityId)return;let s=life.works?.sites.find(s=>s.id===facilityId);if(!s){hideFacility();return;}$("facility-name").textContent=globalThis.IslandWorks.kinds[s.kind];$("facility-status").textContent=life.works.status(s);$("board").hidden=s.kind!=="dock"||!!life.works.aboard;if(s.kind==="dock"){let near=Math.hypot(life.player.x-s.x,life.player.z-s.z)<=1.35,home=Math.hypot(s.boat.x-s.bx,s.boat.z-s.bz)<=.4;$("board").disabled=!near||!home||!life.works.active(s);$("board").textContent=!near?"Walk to harbour first":!home?"Waiting for boat":"Board boat";}}
$("facility-close").onclick=hideFacility;
$("board").onclick=()=>{let err=life.works?.board(facilityId);if(err){$("facility-status").textContent=err;return;}hideFacility();setTool("walk");schedule();};
$("fish").onclick=()=>{let err=life.works?.fish();$("sea-note").textContent=err||"Two fish caught.";if(!err)schedule();};
$("land").onclick=()=>{clearMotion();let err=life.works?.land();$("sea-note").textContent=err||"Returning to harbour.";if(!err)schedule();};
let civicStamp="";
function civicElement(tag,text,cls){let el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
function civicAction(label,disabled,fn){let b=civicElement("button",label);b.disabled=!!disabled;b.onclick=()=>{let err=fn();$("civic-feedback").textContent=err||"Decision saved.";if(!err){fieldDirty=true;if(!save())$("civic-feedback").textContent="Device storage unavailable";}civicStamp="";renderCouncil();};return b;}
function totalFood(){const l=atlas.active===E.HOME?life:homeSimulation||life;return (l.works?.food||0)+l.nodes.reduce((n,v)=>n+(v.kind==="berries"&&l.dry(v.x,v.z)?v.stock:0),0);}
function refreshStrategyHud(){let s=homeStrategy();if(!s){$("strategy-stock").textContent="";return;}let v=s.status();$("strategy-stock").textContent=v.timber+" timber  ·  "+v.stone+" stone";
 for(let b of document.querySelectorAll("[data-tool]")){let k=b.dataset.tool;if(globalThis.IslandStrategy.costs[k]){let c=s.costFor(k);b.dataset.cost=c[0]+"T  "+c[1]+"S";b.title=c[0]+" timber, "+c[1]+" stone";}}
 if(!$("council").hidden)renderCouncil();
}
let selectedHome="";
$("life-count").onclick=()=>{if(!homeStrategy())return;councilTab("homes");if($("council").hidden)$("council-toggle").onclick();};
function renderHomes(s,v){
 const el=$("civic-pane-homes"),homes=s.districts(),trades=globalThis.IslandStrategy.trades;
 const village=homeSimulation||life,owner=b=>village.agents.find(a=>a.home===b.id)?.name;
 const b=homes.find(x=>x.id===selectedHome)||homes[0];
 const market=s.market();
 const signature=JSON.stringify([village.houses.map(x=>x.frame?.step),market,b?.id,homes,v.timber,v.stone,atlas.active,life.paused,life.works?.aboard]);
 if(el.signature===signature)return;
 el.signature=signature;el.replaceChildren();
 const note=text=>el.append(civicElement("p",text,"house-note"));
 if(village.seasons&&atlas.active===E.HOME){
  const sites=village.houses.filter(x=>x.frame&&village.flat(x.x,x.z,.65));
  for(const site of sites){
   const button=civicElement("button",owner(site)+" · "+village.seasons.stages[site.frame.step]);
   button.onclick=()=>lookInside("house",site);el.append(button);
  }
  if(!b&&sites.length){note("Tap a site to see the work. Builders return between meals.");return;}
 }
 if(!b){note("Settlers need trees and flat land. Their first homes will appear here.");return;}
 if(market){
  const host=homes.find(x=>x.id===market.host);
  const bar=civicElement("div",undefined,"house-list");
  el.append(civicElement("strong",market.name+" at "+owner(host)+"’s home"));
  note("Offer "+market.price+" "+market.pay+" for one delivery.");
  for(const item of market.items)bar.append(civicAction("+"+market.rate+" "+item,false,()=>s.deal(market.round,item)));
  bar.append(civicAction("Pass",false,()=>s.deal(market.round,"pass")));
  el.append(bar,document.createElement("hr"));
 }
 const tabs=civicElement("div",undefined,"house-list");
 for(const site of homes){
  const tab=civicElement("button",owner(site)+(site.building?" · "+site.building.done+"/"+site.building.total:""));
  tab.setAttribute("aria-pressed",String(site===b));
  tab.onclick=()=>{selectedHome=site.id;$("civic-feedback").textContent="";renderHomes(s,s.status());};
  tabs.append(tab);
 }
 el.append(tabs);
 if(life.seasons){const enter=civicElement("button","Look inside");enter.onclick=()=>lookInside("house",b);el.append(enter);}
 const job=b.building,trade=trades[b.trade],count=homes.filter(x=>x.trade).length;
 const title=job?(job.trade?trades[job.trade][b.trade?"master":"name"]:"Front porch"):trade?trade[b.loft?"master":"name"]:"Cottage";
 el.append(civicElement("h3",title));
 const visit=civicElement("button",job?"Walk over to help":"Visit home","visit-house");
 visit.disabled=atlas.active!==E.HOME||!!life.works?.aboard||life.paused;
 visit.onclick=()=>{setTool("walk");if(!life.walk(b.x,b.z))announcePlay("Make a path to the house first.");else if(job)announcePlay("Press Help beside the house to fit a beam.");};
 if(job){
  const meter=civicElement("progress");meter.max=job.total;meter.value=job.done;el.append(meter);
  note(owner(b)+" is building · "+job.done+" of "+job.total+" beams. "+(life.paused?"Resume to continue.":"Work continues between meals."));
  el.append(visit);if(job.trade)el.append(civicAction("Cancel build",false,()=>s.cancel(b)));
  return;
 }
 if(trade)note((b.loft?"Double benefit · ":"")+trade.effect+".");
 if(!b.loft&&(!trade||count>=2)){
  note(trade?"Add a second floor to double this trade’s benefit.":"Choose a permanent trade for "+owner(b)+".");
  for(const [key,d] of Object.entries(trades)){
   if(trade&&key!==b.trade)continue;
   const [wood,stone]=trade?[6,4]:d.cost;
   const row=civicElement("div",undefined,"civic-row"),copy=civicElement("div");
   copy.append(civicElement("strong",trade?d.master:d.name),civicElement("small",({orchard:"+25% food production",forge:"+25% materials per trip",school:"+35% research speed"})[key]),civicElement("small",wood+" timber · "+stone+" stone"));
   row.append(copy,civicAction("Build",v.timber<wood||v.stone<stone,()=>s.develop(b.id,key)));el.append(row);
  }
 }else if(!b.loft)note("Give a second home a trade to unlock upper floors.");
 el.append(visit);
}
function renderCouncil(){let s=homeStrategy(),C=globalThis.IslandStrategy;if(!s||$("council").hidden)return;let v=s.status(),p=v.project;renderHomes(s,v);let rounded=p?Math.floor(p.progress):0,stamp=JSON.stringify({...v,project:p?{id:p.id,progress:rounded}:null,surveyed:atlas.completeCount,food:Math.floor(totalFood())});if(stamp===civicStamp)return;civicStamp=stamp;
 $("civic-stage").textContent=v.stage+" · "+v.population+" people · "+v.homes+" homes";
 const growth=$("civic-growth");growth.replaceChildren();let copy=civicElement("div");copy.append(civicElement("strong",v.population>=C.populationLimit?"Island at capacity":v.welcome?"Welcoming settlers":"Keep the village small"),civicElement("small",v.population>=C.populationLimit?v.population+" residents":v.welcome?(v.growthReady?"New settler arriving · "+v.growth+"/35": "Needs homes, food and water"):"Growth uses 2 timber, 1 stone and 6 food."));growth.append(copy,civicAction(v.welcome?"Pause growth":"Welcome",v.population>=C.populationLimit,()=>{s.setWelcome(!v.welcome);return null;}));

 let resources=$("civic-resources");resources.replaceChildren();for(let [name,value] of [["Timber",v.timber],["Stone",v.stone],["Food",Math.floor(totalFood())]]){let d=civicElement("div");d.append(civicElement("strong",String(value)),civicElement("small",name));resources.append(d);}
 let roster=$("roster"),village=homeSimulation||life;let signature=JSON.stringify([v.population,v.jobs,atlas.active]);if(roster.signature!==signature){roster.signature=signature;roster.replaceChildren();
 for(const a of village.agents){
  let row=civicElement("label",a.name),choice=civicElement("select");choice.setAttribute("aria-label",a.name+"’s job");
  for(const [id,name] of Object.entries(duties)){let opt=civicElement("option",name);opt.value=id;choice.append(opt);}
  choice.value=s.job(a.id);choice.onchange=()=>{homeStrategy().assign(a.id,choice.value);save();civicStamp="";};row.append(choice);roster.append(row);}
 }
 let policies=$("civic-policies");policies.replaceChildren();for(let [id,def] of Object.entries(C.policies)){let b=civicAction(def.name,false,()=>{s.setPolicy(id);return null;});b.setAttribute("aria-pressed",String(v.policy===id));policies.append(b);}
 let projects=$("civic-projects");projects.replaceChildren();for(let [id,def] of Object.entries(C.projects)){let row=civicElement("div",undefined,"civic-row"),copy=civicElement("div"),done=v.completed.includes(id),working=p?.id===id,available=v.ready[id]&&!p&&v.timber>=def.cost[0]&&v.stone>=def.cost[1]&&!done;copy.append(civicElement("strong",def.name),civicElement("small",def.effect),civicElement("small",done?"Developed":working?(!v.ready[id]?"Paused · "+def.need:rounded+" / "+def.duration+" seconds"):def.cost[0]+" timber · "+def.cost[1]+" stone"+(!v.ready[id]?" · Needs "+def.need.toLowerCase():"")));if(working){let progress=document.createElement("progress");progress.max=def.duration;progress.value=p.progress;copy.append(progress);}row.append(copy,civicAction(done?"Done":working?"Working":"Develop",!available,()=>s.start(id)));projects.append(row);}
 let diplomacy=$("civic-diplomacy");diplomacy.replaceChildren();for(let [id,def] of Object.entries(C.factions)){let r=v.neighbours[id],row=civicElement("div",undefined,"neighbour-row");row.append(civicElement("strong",r.contact?def.name:"Unknown community"));row.append(civicElement("small",r.contact?r.population+" people · "+(r.treaty?"Partner":"Trust "+r.trust+"/3"):"Explore the sea to meet them."));if(r.contact){row.append(civicElement("small","Stocks: "+r.timber+" timber · "+r.stone+" stone"));let q=r.quote,actions=civicElement("div",undefined,"territory-actions");actions.append(civicAction("Give "+q.give+" "+q.pay+" → "+q.get+" "+q.receive,!q.available,()=>s.trade(id)),civicAction(r.treaty?"Partnered":"Partner",r.treaty||r.trust<2||!v.harbour,()=>s.sign(id)));row.append(actions);if(!v.harbour)row.append(civicElement("small","Build a harbour to trade."));else if(r.cooldown>0)row.append(civicElement("small","Merchant returns in "+r.cooldown+"s"));else if(!r.treaty)row.append(civicElement("small","Two trades unlock a partnership."));}diplomacy.append(row);}
 let territory=$("civic-territory");territory.replaceChildren();let islands=atlas.manifest().filter(d=>d.complete);
 if(!islands.length)territory.append(civicElement("p","Explore and survey an island to establish a station there.","civic-caption"));
 for(let d of islands){let row=civicElement("div",undefined,"territory-row"),owner=s.owner(d.id),consent=!owner||v.neighbours[owner].treaty;row.append(civicElement("strong",d.name));if(v.posts[d.id])row.append(civicElement("small",v.posts[d.id]==="trade"?"Trade station · sends "+C.resourceByIsland[d.id]: "Research station · accelerates development"));else{row.append(civicElement("small","6 timber · 4 stone · "+(!v.completed.includes("navigation")||!v.harbour?"Requires navigation and harbour":!consent?"Needs partnership with "+C.factions[owner].name:"Choose one use for the island.")));let buttons=civicElement("div",undefined,"territory-actions"),disabled=!consent||!v.completed.includes("navigation")||!v.harbour||v.timber<C.postCost[0]||v.stone<C.postCost[1];let trade=civicAction("Trade · "+C.resourceByIsland[d.id],disabled,()=>s.addPost(d.id,"trade",d.complete)),research=civicAction("Research",disabled,()=>s.addPost(d.id,"research",d.complete));buttons.append(trade,research);row.append(buttons);}territory.append(row);}
}
$("council-toggle").onclick=()=>{if(!homeStrategy())return;clearMotion();endStroke();hideInspect();hideFacility();$("journal").hidden=true;let el=$("council");el.hidden=!el.hidden;if(!el.hidden){civicStamp="";$("civic-feedback").textContent="";renderCouncil();}};
$("council-close").onclick=()=>{$("council").hidden=true;};
function councilTab(tab){for(let key of ["village","homes","tech","world"]){let el=$("civic-tab-"+key);el.setAttribute("aria-pressed",String(key===tab));$("civic-pane-"+key).hidden=key!==tab;}}
for(let key of ["village","homes","tech","world"])$("civic-tab-"+key).onclick=()=>councilTab(key);
function renderJournal(){
 if($("finds")){
  const s=life.seasons;
  $("finds").textContent=s?"Day "+s.day()+" · "+(s.low()?"Low":"High")+" tide · "+(s.state.discoveries.join(" · ")||"Try tapping a tree, a spring or the sea."):"";
 }let report=life.adventure?.report()||[],stamp0=JSON.stringify(report);
 if(stamp0!==notebookStamp){notebookStamp=stamp0;let el=$("wildlife-list");el.replaceChildren();for(let r of report){let d=document.createElement("div"),title=document.createElement("strong"),count=document.createElement("span"),note=document.createElement("small");title.textContent=r.name;count.textContent=r.count?String(r.count):"Absent";note.textContent=r.observed?r.note:r.count?"Observe in the wild":"Suitable habitat needed";d.append(title,count,note);el.append(d);}}
 $("village-log").hidden=atlas.active!==E.HOME;if(!life.works||atlas.active!==E.HOME)return;let list=$("mission-list"),tasks=life.works.goals(),stamp=JSON.stringify(tasks);if(stamp===journalStamp)return;journalStamp=stamp;list.replaceChildren();for(let task of tasks){let d=document.createElement("div"),name=document.createElement("strong"),detail=document.createElement("small"),progress=document.createElement("progress"),b=document.createElement("button");name.textContent=task.title;detail.textContent=task.text;progress.max=task.target;progress.value=Math.min(task.value,task.target);b.textContent=task.value>=task.target?"Complete":Math.min(task.value,task.target)+"/"+task.target+" · Start";b.disabled=task.value>=task.target;b.onclick=()=>{$("journal").hidden=true;setTool(task.tool);};d.append(name,detail,progress,b);list.append(d);}}
$("journal-toggle").onclick=()=>{hideInspect();hideFacility();clearMotion();$("council").hidden=true;let el=$("journal");el.hidden=!el.hidden;if(!el.hidden){journalStamp="";notebookStamp="";renderJournal();}};$("journal-close").onclick=()=>$("journal").hidden=true;
function hideInspect(){selected=null;questData=null;$("inspect").hidden=true;}
const duties={auto:"Auto",food:"Food",wood:"Timber",stone:"Stone",sea:"Fishing"};
function pickDuty(a){
 const box=$("duties");box.replaceChildren();box.hidden=!life.strategy;
 if(!life.strategy)return;
 for(const [id,name] of Object.entries(duties)){
  const b=civicElement("button",name);b.setAttribute("aria-pressed",String(life.strategy.job(a.id)===id));
  b.onclick=()=>{if(life.strategy.assign(a.id,id)){save();pickDuty(a);updateInspect();}};box.append(b);
 }
}
function showInspect(a){clearMotion();$("council").hidden=true;$("journal").hidden=true;pickDuty(a);$("inspect").hidden=false;$("person-name").textContent=a.name;questData=life.quest(a);
 const box=$("person-choices");box.replaceChildren();
 const b=life.houses.find(b=>b.id===a.home);
 if(b&&life.seasons)option(box,b.frame?"Visit building site":"Look inside",()=>lookInside("house",b));
 if(b&&life.strategy&&!b.frame){
  household(box,b);
  if(!questData.tool){
   const task=life.errand();
   const ask=["Can you find a branch for my roof?","Will you fill my jug at the spring?","Can you bring berries for supper?"][Number(a.id.split("-")[1])%3];
   questData={title:b.extension?"Home improvements":"A favour",text:b.extension?(b.extension==="pump"?"Our wind pump halves our water use.":"Our pantry makes food last twice as long."):task?task.title:ask};
  }
 }else if(!life.strategy)option(box,"Meet the council",()=>{dismiss();councilTab("world");$("council-toggle").onclick();});
 option(box,"Walk to "+a.name,()=>approach(a));$("inspect").classList.toggle("settled",!!a.home&&!questData.tool);$("quest-title").textContent=questData.title;$("quest-text").textContent=questData.text;$("help").hidden=!questData.tool;updateInspect();}
function updateInspect(){if(!selected)return;let a=life.agents.find(a=>a.id===selected);if(!a){hideInspect();return;}$("person-action").textContent=a.action;$("food").value=a.food;$("water-need").value=a.water;$("wood").textContent=String(a.wood)+" branches";}
$("close-inspect").onclick=hideInspect;$("help").onclick=()=>{if(questData?.tool){let t=questData.tool;hideInspect();setTool(t);}};$("pause").onclick=()=>{life.paused=!life.paused;$("pause").setAttribute("aria-pressed",String(life.paused));$("pause").setAttribute("aria-label",life.paused?"Resume island life":"Pause island life");};$("locate").onclick=()=>{setTool("walk");focus=[life.player.x,life.player.y+.6,life.player.z];zoom=19;};
function updateLifeArt(now){if(life.takeChanged())lifeDirty=true;if(life.works?.takeChanged())lifeDirty=true;if(lifeDirty){let m=globalThis.IslandArt.scenery(life,heights,!!(drag&&drag.kind==="paint"));dispose(lifeMesh);lifeMesh=buffer(m.p,m.n,m.c);dispose(houseInk);houseInk=buffer(m.ink||A.creases(m,.16));lifeDirty=false;}if(!peopleMesh||now-lifeDrawTime>=45){let m=globalThis.IslandArt.people(life,heights);dispose(peopleMesh);peopleMesh=buffer(m.p,m.n,m.c);lifeDrawTime=now;}}
function ring(p){if(!p)return null;let a=[];for(let i=0;i<72;i++){let t=i*Math.PI/36,x=p[0]+Math.cos(t)*radius,z=p[1]+Math.sin(t)*radius;if(i>0&&i<72){}a.push(x,T.height(T.sample(heights,x,z))+.055,z);}return buffer(new Float32Array(a));}
function frame(now){let realDt=(now-last)/1000||.016,dt=Math.min(.07,realDt);last=now;if(atlas.pending){sailFrame(Math.min(.12,Math.max(0,realDt)));raf=requestAnimationFrame(frame);return;}let dpr=Math.max(1,Math.min(1.8,devicePixelRatio||1,Math.sqrt(2600000/Math.max(1,canvas.clientWidth*canvas.clientHeight)))),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}if(tool!=="zone"&&drag&&drag.kind==="paint"&&pointers.size===1){let p=pick(drag.x,drag.y);hover=p;paintAt(p,dt);}if(dirty&&(!terrain||now-meshTime>80)){rebuild(now);meshTime=now;}if(forestDirty&&!dirty&&(!drag||now-forestTime>=240))rebuildForest(now);moveInput();if(!atlas.pending&&!(drag&&drag.kind==="paint"))life.update(dt);if(homeSimulation&&atlas.active!==E.HOME&&!life.paused&&!atlas.pending)homeSimulation.update(dt);if(life.adventure?.takeChanged()&&!drag)schedule();if(life.works?.aboard&&tool==="walk"&&!overview&&!freeView){let q=life.player;focus[0]+=(q.x-focus[0])*(1-Math.exp(-dt*8));focus[2]+=(q.z-focus[2])*(1-Math.exp(-dt*8));focus[1]+=(.45-focus[1])*(1-Math.exp(-dt*8));}if(tool==="walk"&&!life.works?.aboard&&!overview&&!freeView){let p=life.player;focus[0]+=(p.x-focus[0])*(1-Math.exp(-dt*8));focus[2]+=(p.z-focus[2])*(1-Math.exp(-dt*8));focus[1]+=(p.y+.6-focus[1])*(1-Math.exp(-dt*8));}zoneOverlay();updateLifeArt(now);updateFieldArt();updateRain(now);if(fieldButtons.length)updatePositionTags();if(now-uiTime>=600){uiTime=now;zoneInfo();refreshStrategyHud();let day=1+Math.floor(life.clock/180),homes=life.houses.filter(b=>!b.frame&&life.flat(b.x,b.z,.65)).length;$("life-count").textContent=atlas.active===E.HOME?"Day "+day+" · "+life.agents.length+" settlers · "+homes+" homes"+(life.strategy?.market()?" · Market":life.houses.some(b=>b.building)?" · Building":"")+" ›":(life.agents.length?life.agents.length+" residents · ":"Expedition · ")+(atlas.entry(atlas.active)?.complete?"Survey complete":"Exploring");if(atlas.active!==E.HOME){$("field-panel").hidden=!!life.works?.aboard;updateField();}if(life.works){$("resources").textContent=atlas.active===E.HOME?"Grain "+Math.floor(life.works.grain)+" · Food "+life.works.food:"";$("sea-controls").hidden=!life.works.aboard;updateFacility();if(!$("journal").hidden)renderJournal();}$("activity").textContent=tool==="walk"?life.player.action:(life.events[0]||"Settlers are exploring.");updateInspect();if(Math.floor(life.clock/10)!==Math.floor((life.clock-.61)/10)&&!drag)save();}updatePlayUI(now);if(now-shadowAt>95||shadowAt===-Infinity){renderShadow();shadowAt=now;}let a=axes(),sp=spans();if(press&&!press.begin(w,h))press=null;gl.viewport(0,0,w,h);gl.clearColor(.53,.66,.67,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.useProgram(prog);gl.uniform3fv(uniforms.center,focus);gl.uniform3fv(uniforms.right,a.r);gl.uniform3fv(uniforms.up,a.u);gl.uniform3fv(uniforms.forward,a.f);gl.uniform2fv(uniforms.span,sp);gl.uniform1f(uniforms.time,life.clock);gl.uniform3fv(uniforms.lightRight,lr);gl.uniform3fv(uniforms.lightUp,lu);gl.uniform3fv(uniforms.lightForward,lf);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shadowTexture);gl.uniform1i(uniforms.shadowMap,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,heightTexture);gl.uniform1i(uniforms.heightMap,1);gl.activeTexture(gl.TEXTURE0);let weather=life.adventure?.weather;gl.uniform1f(uniforms.daylight,weather?.light??1);gl.uniform1f(uniforms.rainfall,weather?.rain?1:0);gl.uniform1i(uniforms.shadowEnabled,shadowOK?1:0);draw(floor,7);draw(water,1);draw(terrain,9);draw(detailMesh,0);draw(plants,10);draw(lifeMesh,0);draw(peopleMesh,0);draw(fieldMesh,0);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.depthRange(0,.99993);draw(terrainInk,5,gl.LINES);draw(treeInk,6,gl.LINES);draw(detailInk,6,gl.LINES);draw(houseInk,5,gl.LINES);gl.depthRange(0,1);draw(foam,2,gl.LINES);draw(rainMesh,8,gl.LINES);gl.depthMask(true);gl.disable(gl.BLEND);if(hover&&tool!=="move"&&tool!=="walk"&&!gesture){dispose(cursor);cursor=ring(hover);draw(cursor,4,gl.LINE_LOOP);}else if(cursor){dispose(cursor);cursor=null;}press?.finish(sp[0]);raf=requestAnimationFrame(frame);}
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();cancelAnimationFrame(raf);fail("Graphics context lost. Reload the page to restore your saved island.");});// App switching can suspend timers, so commit the interrupted stroke synchronously.
function flushIsland(){helm=null;
  clearMotion();endStroke();
  const captured=[...pointers.keys()];
  pointers.clear();gesture=null;hover=null;
  for(const id of captured){try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch(e){}}
  clearTimeout(saveTimer);saveTimer=0;save();
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)flushIsland();else refreshSpecies();});
window.addEventListener("storage",e=>{if(S&&e.key===S.KEY)refreshSpecies();if(globalThis.Patterns&&e.key===Patterns.key){Patterns.reload();lifeDirty=true;}});
window.addEventListener("pagehide",flushIsland);updateLocationUI();if(passage&&atlas.canDepart(passage.id)&&voyageAllowed(passage.id)&&atlas.depart(passage.id))startPassage(passage.id,passage);else passage=null;save();raf=requestAnimationFrame(frame);
})();
