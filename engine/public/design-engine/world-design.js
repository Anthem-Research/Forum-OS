/* PARC World Design v0.3 — deterministic morphology and spatial design rules.
 * Independent of the Studio renderer; no external assets or dependencies.
 */
(function(root){"use strict";
const B=root.Botany, TAU=Math.PI*2;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const scale=(c,s)=>c.map(v=>clamp(v*s));
const hash=(x,z=0)=>{let v=Math.sin(x*127.1+z*311.7)*43758.5453123;return v-Math.floor(v);};
const lerp3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{let d=Math.hypot(...a)||1;return a.map(v=>v/d);};
const seedOf=id=>{let h=2166136261;for(let c of String(id)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};

const palette={
  sand:[.90,.83,.68], grass:[.70,.73,.46], highland:[.73,.75,.49],
  stone:[.83,.80,.69], slate:[.52,.58,.57], bark:[.43,.35,.26],
  broadleaf:[[.31,.40,.25],[.42,.49,.28],[.55,.59,.34]],
  conifer:[[.24,.36,.31],[.32,.43,.34],[.44,.52,.36]],
  coastal:[[.32,.40,.24],[.45,.50,.26],[.58,.61,.35]],
  wall:[.92,.89,.79], timber:[.45,.35,.25], roof:[.74,.51,.34], mortar:[.72,.70,.62],
};
function landform(x,z){
  // Bounded secondary headlands and drainage-like concavities; no changes to stored terrain.
  return .20*Math.sin(x*.37+z*.14)*Math.cos(z*.49-x*.09)
    +.13*Math.sin(x*.83+z*.61)+.10*Math.cos(z*1.18-x*.24);
}
function material(k,x,z,wall=false){
  let q=.5+.30*Math.sin(x*.55+z*.21)+.16*Math.cos(z*.71-x*.11),
      fleck=hash(Math.floor(x*1.2),Math.floor(z*1.2));
  let c=wall?lerp3(palette.stone,palette.slate,clamp((k-1)*.11+q*.22)):
    k===1?lerp3(palette.sand,[.73,.73,.56],q*.25):
    lerp3(palette.grass,palette.highland,clamp((k-2)*.12+q*.18));
  return scale(c,.989+.014*fleck+.016*q);
}
function environment(T,h,x,z,nodes=[]){
  const v=T.sample(h,x,z),k=Math.floor(v);
  const around=[[1.1,0],[-1.1,0],[0,1.1],[0,-1.1]].map(p=>T.sample(h,x+p[0],z+p[1]));
  let gradient=Math.max(...around)-Math.min(...around), basin=around.reduce((a,b)=>a+b,0)/4-v;
  let coast=0;
  for(let r of [1.8,3.8])for(let a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    if(T.sample(h,x+r*Math.cos(a),z+r*Math.sin(a))<1)coast=Math.max(coast,r<2?1:.55);
  }
  let freshwater=0;
  for(let n of nodes)if(n.kind==="spring"&&T.sample(h,n.x,n.z)>=1)freshwater=Math.max(freshwater,clamp(1-Math.hypot(n.x-x,n.z-z)/7));
  const moisture=clamp(.43+freshwater*.48+basin*.32-(v-3)*.045-coast*.12);
  const exposure=clamp(.12+(v-2)*.11+gradient*.17+coast*.38);
  return {level:k,moisture,exposure,coast,freshwater,gradient,habitable:k>=2};
}
function treeSite(T,h,x,z){
  const k=Math.floor(T.sample(h,x,z));
  return k>=2&&[[-.32,0],[.32,0],[0,-.32],[0,.32]].every(a=>Math.floor(T.sample(h,x+a[0],z+a[1]))===k);
}
function treeForm(env,v){
  if(env.coast>.5||env.exposure>.75)return "coastal";
  if(env.level>=4||env.moisture<.36)return v<.20?"broadleaf":"conifer";
  return v<.18?"conifer":"broadleaf";
}
function meshBuilder(){
  const p=[],n=[],c=[],l=[];
  function tri(a,b,d,col,normal){
    const q=unit(normal||cross(sub(b,a),sub(d,a)));
    for(let v of [a,b,d]){p.push(...v);n.push(...q);c.push(...col);}
  }
  function quad(a,b,d,e,col,normal){tri(a,b,d,col,normal);tri(a,d,e,col,normal);}
  function line(a,b){l.push(...a,...b);}
  function box(x,y,z,w,h,d,col){
    const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],d0=[x-w/2,y,z+d/2];
    const A=[a[0],y+h,a[2]],B=[b[0],y+h,b[2]],C=[c[0],y+h,c[2]],D=[d0[0],y+h,d0[2]];
    quad(A,D,C,B,col);quad(a,A,B,b,col);quad(b,B,C,c,col);quad(c,C,D,d0,col);quad(d0,D,A,a,col);
  }
  function tube(a,b,ra,rb,col,seg=5){
    const axis=unit(sub(b,a)), u=unit(cross(axis,Math.abs(axis[1])>.92?[1,0,0]:[0,1,0])),v=cross(axis,u);
    const at=(x,r,t)=>x.map((e,i)=>e+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t)));
    for(let i=0;i<seg;i++){let t=TAU*i/seg,s=TAU*(i+1)/seg;quad(at(a,ra,t),at(a,ra,s),at(b,rb,s),at(b,rb,t),scale(col,.92+.12*i/seg));}
  }
  function out(){return {p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c),l:new Float32Array(l)};}
  return {tri,quad,line,box,tube,out};
}
function instance(mesh,x,y,z,s=1,angle=0,vertical=1,tint=1){
  const c=Math.cos(angle),d=Math.sin(angle);
  return {mesh,x,y,z,s,c,d,vertical,tint};
}
function combine(instances){
  const len=instances.reduce((a,i)=>a+i.mesh.p.length,0), lines=instances.reduce((a,i)=>a+i.mesh.l.length,0);
  const p=new Float32Array(len),n=new Float32Array(len),c=new Float32Array(len),l=new Float32Array(lines);
  let j=0,k=0;
  for(const a of instances){
    const m=a.mesh,cs=a.c,sn=a.d,sy=a.vertical;
    for(let i=0;i<m.p.length;i+=3,j+=3){
      p[j]=a.x+a.s*(m.p[i]*cs+m.p[i+2]*sn);p[j+1]=a.y+a.s*sy*m.p[i+1];p[j+2]=a.z+a.s*(m.p[i+2]*cs-m.p[i]*sn);
      const nx=m.n[i]*cs+m.n[i+2]*sn,ny=m.n[i+1]/sy,nz=m.n[i+2]*cs-m.n[i]*sn,nd=Math.hypot(nx,ny,nz)||1;
      n[j]=nx/nd;n[j+1]=ny/nd;n[j+2]=nz/nd;
      c[j]=clamp(m.c[i]*a.tint);c[j+1]=clamp(m.c[i+1]*a.tint);c[j+2]=clamp(m.c[i+2]*a.tint);
    }
    for(let i=0;i<m.l.length;i+=3,k+=3){
      l[k]=a.x+a.s*(m.l[i]*cs+m.l[i+2]*sn);l[k+1]=a.y+a.s*sy*m.l[i+1];l[k+2]=a.z+a.s*(m.l[i+2]*cs-m.l[i]*sn);
    }
  }
  return {p,n,c,l};
}

const trees=new Map(),speciesGraphs=new Map();
function botanicalTemplate(form,variant,detail=true,species=null){
  const key=species?"custom:"+species.id+":"+detail:form+":"+variant+":"+detail;
  if(trees.has(key))return trees.get(key);
  let graph,rand;
  if(species){
    form=species.params.form;
    if(!speciesGraphs.has(species.id)){
      if(speciesGraphs.size>=32)speciesGraphs.delete(speciesGraphs.keys().next().value);
      speciesGraphs.set(species.id,B.generate(species.params));
    }
    graph=speciesGraphs.get(species.id);rand=B.random(seedOf(JSON.stringify(species.params)+":"+detail));
  }else{
    rand=B.random(seedOf(key));graph=B.generate({form,seed:seedOf(form+":"+variant),points:detail?88:52,step:.40,influence:2.4,kill:.58,wind:form==="coastal"?.11:0,maxNodes:480,iterations:96});
  }
  const nodes=graph.nodes,h=Math.max(graph.metrics.height,.5), toWorld=p=>p.map(v=>v/h);
  const tips=nodes.map((v,i)=>({v,i})).filter(n=>n.v.p[1]>h*.31&&(!n.v.children||(detail&&n.v.children>1&&n.v.p[1]>h*.43)));
  // Add internal branch forks as foliage-bearing sites; a botanical crown is not a collection of isolated end caps.
  // Farthest-point selection keeps crowns spatially articulated rather than all filling one blob.
  const selected=[];
  if(tips.length){
    selected.push(tips.reduce((a,b)=>a.v.p[1]>b.v.p[1]?a:b));
    while(selected.length<Math.min(species?(detail?21:6):(detail?23:8),tips.length)){
      let best=null,d=-1;
      for(let tip of tips){
        if(selected.includes(tip))continue;
        const dd=Math.min(...selected.map(p=>Math.hypot(...sub(tip.v.p,p.v.p))));
        if(dd>d){d=dd;best=tip;}
      }
      if(!best||d<h*(detail?.075:.11))break;selected.push(best);
    }
  }
  const used=new Set([0]);
  for(let {i} of selected)for(let j=i;j>=0;j=nodes[j].parent)used.add(j);
  const count=nodes.map(()=>0);
  for(let i of used)if(i>0)count[nodes[i].parent]++;
  const important=i=>i===0||count[i]!==1;
  const m=meshBuilder(), wood=species?root.SpeciesLibrary.rgb(species.bark):palette.bark, stride=species?(detail?Math.max(5,Math.ceil(graph.metrics.nodes/150)):Math.max(10,Math.ceil(graph.metrics.nodes/55))):3;
  for(let i of used){
    if(i===0)continue;
    let a=nodes[i],j=a.parent;
    if(!important(i)&&!selected.some(t=>t.i===i)&&i%stride!==0)continue;
    while(j>0&&!important(j)&&!selected.some(t=>t.i===j)&&j%stride!==0)j=nodes[j].parent;
    if(j===i)continue;
    const r=node=>Math.max(.003,node.radius/h*1.9);
    m.tube(toWorld(nodes[j].p),toWorld(a.p),r(nodes[j]),r(a),wood,detail?5:4);
  }
  const shades=species?[scale(root.SpeciesLibrary.rgb(species.leaf),.72),root.SpeciesLibrary.rgb(species.leaf),scale(root.SpeciesLibrary.rgb(species.leaf),1.18)]:palette[form];
  selected.sort((a,b)=>a.v.p[1]-b.v.p[1]);
  for(let tip of selected){
    let pos=toWorld(tip.v.p), level=pos[1],
        rad=form==="conifer"?(.10+.16*(1-level)):(form==="coastal"?.235:.185),
        r=rad*(.84+rand()*.33)*(detail?1:1.19), ry=r*(form==="conifer"?.37:form==="coastal"?.36:.56), ang=rand()*TAU;
    const sides=detail?12:6, ring=[], shoulder=[], top=[pos[0]+r*.06,pos[1]+ry,pos[2]-r*.08],bottom=[pos[0],pos[1]-ry*.77,pos[2]],
      color=lerp3(shades[0],shades[2],.16+.53*level+rand()*.15);
    for(let j=0;j<sides;j++){
      let a=ang+j*TAU/sides,rr=r*(j%2===0?1.12:.87)*(.95+rand()*.12),x=Math.cos(a)*rr,z=Math.sin(a)*rr*(form==="coastal"?.86:1);
      ring.push([pos[0]+x,pos[1]+(rand()-.5)*ry*.48,pos[2]+z]);
      shoulder.push([pos[0]+x*.55,pos[1]+ry*(.57+rand()*.19),pos[2]+z*.55]);
    }
    for(let j=0;j<sides;j++){
      const next=(j+1)%sides,a=ring[j],b=ring[next],c=shoulder[j],d=shoulder[next];
      const normal=unit([a[0]-pos[0],r*1.25,a[2]-pos[2]]);
      if(detail){
        m.quad(a,c,d,b,scale(color,.98+rand()*.033),normal);
        m.tri(c,top,d,scale(color,1.015+rand()*.035),[0,1,0]);
      }else m.tri(a,top,b,scale(color,.98+rand()*.05),normal);
      m.tri(a,b,bottom,scale(color,.89+rand()*.035));
      if(detail&&j%3!==1)m.line(a,b);
    }
  }
  const result=m.out();if(trees.size>=104)trees.delete(trees.keys().next().value);trees.set(key,result);return result;
}
function speciesTemplate(species,detail=true){if(!species||!root.SpeciesLibrary?.valid(species))throw Error("Invalid species design");return botanicalTemplate(species.params.form,0,detail,species);}
// Original architectural tree silhouettes: a readable branching structure and joined, broad foliage masses.
const illustratedTrees=new Map();
// Staggered skirts of needles keep the profile broken even at village scale.
function pine(variant,detail=true){
 const id="pine:"+variant+":"+detail;
 if(illustratedTrees.has(id))return illustratedTrees.get(id);
 const m=meshBuilder(),rand=B.random(seedOf(id)),lean=(rand()-.5)*.13,H=1.18+rand()*.24;
 m.tube([0,0,0],[lean,H*.94,0],.032,.006,[.26,.22,.17],6);
 const layers=detail?8:5;
 for(let i=0;i<layers;i++){
  const t=i/layers,y=(.22+t*.72)*H,r=(.29+rand()*.05)*(1-.78*t),n=detail?19:10;
  const phase=rand()*6,ring=[],peak=[lean*(t+.3),i===layers-1?H:y+.33*(1-.45*t),0];
  for(let j=0;j<n;j++){
   const a=phase+j*TAU/n,d=r*(.74+.32*rand()+(j%2)*.14);
   ring.push([lean*t+d*Math.cos(a),y+(rand()-.6)*r*.28+(j%2)*.032,d*Math.sin(a)]);
  }
  for(let j=0;j<n;j++){
   const a=ring[j],b=ring[(j+1)%n],lit=.77+.26*rand()+t*.19;
   m.tri(a,peak,b,scale([.225,.333,.26],lit));
   m.tri(a,b,[lean*t,y+.015,0],[.14,.215,.185]);
   if(detail&&rand()>.34)m.line(a,b);
  }
 }
 const pine=m.out();illustratedTrees.set(id,pine);return pine;
}
function architecturalTree(form,variant,detail=true){
  if(form==="conifer")return pine(variant,detail);
  const key=form+":"+variant+":"+detail;if(illustratedTrees.has(key))return illustratedTrees.get(key);
  const m=meshBuilder(),rand=B.random(seedOf("ink-tree:"+key)),coast=form==="coastal",colors=palette[form];
  const lean=(rand()-.5)*.18,base=[0,0,0],fork=[lean*.35,.36,0],head=[lean,.64,.01];
  m.tube(base,fork,.047,.029,palette.bark,detail?8:5);m.tube(fork,head,.029,.014,palette.bark,detail?8:5);
  const count=detail?5:3,seg=detail?15:9;
  for(let i=0;i<count;i++){
    const a=i*TAU/count+variant*.61,reach=(coast?.33:.22)*(i===0?.20:.83+rand()*.38),
      x=lean+Math.cos(a)*reach,z=Math.sin(a)*reach*.88,yy=(coast?.71:.77)+(rand()-.5)*.11,
      r=(coast?.29:.255)*(.81+rand()*.23),ry=(coast?.12:.22)*(.81+rand()*.26);
    m.tube(fork,[x*.60,.52,z*.65],.019,.012,palette.bark,5);
    m.tube([x*.60,.52,z*.65],[x,yy-.01,z],.012,.005,palette.bark,5);
    const phase=rand()*TAU,outline=[],shoulder=[],bottom=[],cap=[x+.015,yy+ry,z-.015];
    for(let j=0;j<seg;j++){
      const t=phase+j*TAU/seg,k=1+.10*Math.sin(t*5+variant)+.06*Math.cos(t*7+i),dx=Math.cos(t)*r*k,dz=Math.sin(t)*r*k*.85;
      bottom.push([x+dx*.52,yy-ry*.62,z+dz*.52]);outline.push([x+dx,yy-ry*.10+(rand()-.5)*ry*.16,z+dz]);shoulder.push([x+dx*.70,yy+ry*.62,z+dz*.70]);
    }
    const pigment=lerp3(colors[1],colors[2],.35+rand()*.24);
    for(let j=0;j<seg;j++){
      let k=(j+1)%seg,normal=unit([outline[j][0]-x,r*.85,outline[j][2]-z]);
      m.quad(bottom[j],outline[j],outline[k],bottom[k],colors[0]);
      m.quad(outline[j],shoulder[j],shoulder[k],outline[k],pigment,normal);
      m.tri(shoulder[j],cap,shoulder[k],pigment,[0,1,0]);
      if(detail&&(j+variant)%4!==1)m.line(outline[j],outline[k]);
    }
  }
  const mesh=m.out();illustratedTrees.set(key,mesh);return mesh;
}
function forest(T,h,positions,nodes=[],registry={}){
  const out=[],dense=positions.length>120,customDense=positions.filter(p=>p[4]).length>60;
  // Bounded models, reused across individuals; no per-frame space-colonisation.
  for(let [x,z,s,v,id] of positions){
    if(!treeSite(T,h,x,z))continue;
    const env=environment(T,h,x,z,nodes),species=id&&registry[id],form=species?species.params.form:treeForm(env,v),
      variant=Math.floor(clamp(v,0,.99999)*5),mesh=species?botanicalTemplate(form,0,!dense&&!customDense,species):architecturalTree(form,variant,!dense),
      height=(form==="conifer"?1.85:form==="coastal"?1.67:1.75)*clamp(s,.35,2.1)*(.83+.29*env.moisture-.09*env.exposure),
      y=T.height(T.sample(h,x,z));
    out.push(instance(mesh,x,y,z,height,v*TAU,1,.96+.08*env.moisture));
  }
  return combine(out);
}

function chooseFacing(home,homes,nodes){
  const targets=[...nodes.filter(n=>n.kind==="spring"),...homes.filter(n=>n!==home)];
  const near=targets.sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z))[0];
  return near?Math.round(Math.atan2(near.x-home.x,near.z-home.z)/(Math.PI/2)):seedOf(home.id)%4;
}
function houseTemplate(id,env,recipe){
  const q=recipe,paint=q&&root.Patterns.paints[q.paint];
  const rand=B.random(seedOf(id)),m=meshBuilder(), coast=env.coast>.5||env.level===2,
        w=q?.87+q.width*.002:.87+rand()*.16,d=.76+rand()*.15,base=coast?.13:.045,wallH=q?.49+q.height*.0021:.52+rand()*.12,
        e=w/2+.07,f=d/2+.08,top=base+wallH,ridge=top+(q?q.form===2?.055:.20+q.pitch*.003:.31+rand()*.10),
        wall=paint?.[1]||lerp3(palette.wall,[.79,.79,.68],env.exposure*.25),
        roof=paint?.[2]||lerp3(palette.roof,[.42,.49,.44],env.level>=4?.65:rand()*.23);
  if(coast){for(let i of [-1,1])for(let j of [-1,1])m.box(i*(w/2-.07),0,j*(d/2-.07),.09,base,.09,palette.timber);}
  else m.box(0,0,0,w+.07,base,d+.07,palette.stone);
  m.box(0,base,0,w,wallH,d,wall);
  // Gables, overhanging roof, panel seams and ridge cap.
  const a=[-e,top,-f],b=[e,top,-f],c=[-e,top,f],g=[e,top,f],r=[-e,ridge,0],s=[e,ridge,0];
  if(q?.form===2){
    m.box(0,top,0,e*2,.055,f*2,roof);
    const curb=.04+q.pitch*.001;
    for(const sign of [-1,1]){
      m.box(sign*(e-.025),ridge,0,.05,curb,2*f,wall);
      m.box(0,ridge,sign*(f-.025),2*e,curb,.05,wall);
    }
    if(q.detail>34){
      m.box(-.17,ridge,-.12,.53,.23,.42,wall);
      m.box(-.17,ridge+.23,-.12,.58,.038,.47,roof);
      for(let j=0;j<3;j++)m.box(-.32+j*.15,ridge+.045,.097,.112,.15,.02,paint[3]);
    }
  }else if(q?.form===1){
    const span=e*(.23+q.width*.003),u=[-span,ridge,0],v=[span,ridge,0];
    m.quad(a,u,v,b,scale(roof,.85));m.quad(u,c,g,v,roof);
    m.tri(a,c,u,scale(roof,.77));m.tri(b,v,g,scale(roof,.93));
    m.box(0,ridge,0,span*2+.04,.023,.04,roof);
    for(const sign of [-1,1]){
      m.line([sign*span,ridge+.01,0],[sign*e,top+.01,f]);
      m.line([sign*span,ridge+.01,0],[sign*e,top+.01,-f]);
      for(let j=1;j<=6;j++){
        const t=j/6,x=mix(span,e,t),y=mix(ridge,top,t)+.008;
        m.line([-x,y,sign*t*f],[x,y,sign*t*f]);
        m.line([sign*x,y,-t*f],[sign*x,y,t*f]);
      }
    }
  }else{
  m.quad(a,r,s,b,scale(roof,.92));m.quad(r,c,g,s,roof);
  const gableY=top+(ridge-top)*(1-d/(2*f))-.008;
  for(let sign of [-1,1]){
    const x=sign*w/2,a=[x,top,-d/2],b=[x,top,d/2],c=[x,gableY,d/2],d0=[x,gableY,-d/2],peak=[x,ridge-.009,0],normal=[sign,0,0];
    m.quad(a,b,c,d0,wall,normal);m.tri(d0,c,peak,wall,normal);
  }
  for(let side of [-1,1])for(let row=1;row<=5;row++){let zz=side*row*f/5,yy=ridge-(ridge-top)*row/5;m.line([-e,yy+.011,zz],[e,yy+.011,zz]);for(let tile=0;tile<8;tile++){let x=-e+(tile+.5*(row%2))*2*e/8;if(x>=e-.01)continue;let z0=zz-side*f/5,y0=ridge-(ridge-top)*Math.abs(z0)/f;m.line([x,yy+.012,zz],[x,y0+.012,z0]);}}
  m.box(0,ridge-.005,0,w+.16,.025,.042,scale(roof,.87));
  }
  if(q){
    for(const sign of [-1,1]){
      m.box(0,top-.024,sign*f,2*e,.026,.026,scale(roof,.63));
      if(q.paint===3)for(let j=1;j<9;j++)m.line([sign*(w/2+.003),base+wallH*j/9,-d/2],[sign*(w/2+.003),base+wallH*j/9,d/2]);
    }
    if(q.detail>58){
      const x=-w*.31;
      m.box(x,base+.14,d/2+.067,.26,.07,.12,paint[3]);
      for(let j=0;j<5;j++)m.box(x-.092+j*.046,base+.21,d/2+.08,.042,.034+rand()*.046,.075,j%2?[.36,.49,.19]:[.54,.59,.24]);
    }
    if(q.detail>78){
      m.box(0,base+.40,d/2+.10,.31,.036,.21,paint[3]);
      for(const i of [-1,1])m.box(i*.135,base,d/2+.18,.025,.41,.025,palette.timber);
    }
  }
  // Eaves cast a narrow contact shadow. Dark reveals and pale sills keep openings legible.
  for(const side of [-1,1]){
    m.box(0,top-.035,side*f,2*e+.008,.035,.028,[.215,.234,.216]);
    m.box(side*w*.5,base+.19,0,.068,.026,.26,palette.stone);
    m.box(side*(w*.5+.029),base+.24,0,.009,.18,.014,palette.mortar);
    if(q?.form===0){
      for(const j of [-1,1])m.tube([side*e,top,j*f],[side*e,ridge,0],.018,.018,palette.timber,5);
      m.box(side*(w*.5+.002),top+.04,0,.012,.091,.087,[.18,.235,.22]);
      for(let j=0;j<3;j++)m.line([side*(w*.5+.01),top+.06+j*.025,-.04],[side*(w*.5+.01),top+.06+j*.025,.04]);
    }
  }
  m.box(0,base+.36,d*.5+.017,.255,.03,.056,palette.stone);
  for(let j=-2;j<3;j++)m.line([j*.039,base,d*.5+.023],[j*.039,base+.356,d*.5+.023]);
  for(let j=0;j<27;j++){
   const x=(rand()-.5)*w*.94,v=base+.012+rand()*.128;
   m.line([x,v,d*.5+.002],[x+.015+rand()*.023,v,d*.5+.002]);
  }
  const front=d/2+.008, wood=palette.timber, glass=[.135,.236,.25],shutter=paint?paint[3]:coast?[.30,.48,.47]:[.49,.43,.29];
  m.box(0,base,front,.21,.36,.027,wood);m.box(.061,base+.16,front+.02,.019,.024,.016,[.83,.73,.45]);
  for(let x of [-w*.30,w*.30]){
    m.box(x,base+.22,front,.16,.15,.025,glass);m.box(x,base+.21,front+.015,.19,.023,.026,wood);
    m.box(x,base+.22,front+.018,.019,.15,.016,wood);m.box(x,base+.286,front+.018,.16,.019,.016,wood);for(let k of [-1,1]){m.box(x+k*.112,base+.22,front+.01,.057,.15,.024,shutter);for(let j=0;j<3;j++)m.line([x+k*.112-.024,base+.25+j*.04,front+.025],[x+k*.112+.024,base+.25+j*.04,front+.025]);}
  }
  for(let x of [-w/2+.025,w/2-.025])m.box(x,base,front,.027,wallH,.026,coast?palette.mortar:wood);
  for(let k of [-1,1]){let x=k*(w/2+.012);m.box(x,base+.24,0,.026,.18,.19,glass);m.box(x,base+.22,0,.035,.027,.22,wood);m.line([x+k*.017,base+.33,-.09],[x+k*.017,base+.33,.09]);}
  if(coast&&!(q?.detail>78)){m.box(0,base+.41,front+.065,.34,.055,.15,roof);for(let i=0;i<4;i++)m.line([-.15+i*.10,base+.462,front-.016],[-.15+i*.10,base+.462,front+.139]);}
  else for(let j=0;j<4;j++)m.line([-w*.46,base+.09+j*.12,front+.019],[w*.46,base+.09+j*.12,front+.019]);
  m.box(0,0,d/2+.095,.32,Math.min(base,.08),.15,palette.stone);
  if(q?q.detail>27&&q.form!==2:rand()>.38){m.box(w*.24,top+.10,-d*.15,.11,q?.47:.31,.11,palette.mortar);m.box(w*.24,top+(q?.57:.39),-d*.15,.15,.035,.15,wood);}
  return m.out();
}
function buildings(T,h,homes,nodes,flat){
  const instances=[];
  for(let home of homes){
    if(!flat(home.x,home.z,.65))continue;
    const env=environment(T,h,home.x,home.z,nodes),mesh=houseTemplate(home.recipe?.seed??home.id,env,home.recipe);
    instances.push(instance(mesh,home.x,T.height(T.sample(h,home.x,home.z)),home.z,1,(Number.isFinite(home.facing)?Math.round(home.facing):seedOf(home.id)%4)*Math.PI/2));
  }
  return combine(instances);
}
function siteScore(T,h,p,origin,homes,nodes){
  const env=environment(T,h,p.x,p.z,nodes);
  const nearest=homes.length?Math.min(...homes.map(b=>Math.hypot(b.x-p.x,b.z-p.z))):3;
  const cluster=1-Math.min(1,Math.abs(nearest-3.2)/6);
  // Prefer reachable-scale clusters, fresh water and sheltered terraces while respecting caller's clearance constraints.
  return cluster*1.15+env.freshwater*.9-env.exposure*.55-Math.hypot(origin.x-p.x,origin.z-p.z)*.24;
}
function berryRate(T,h,n,nodes){
  const env=environment(T,h,n.x,n.z,nodes);
  return .28*(.66+env.moisture*.70);
}
function paths(T,h,life){
  const m=meshBuilder(),seen=new Set(),targets=[...life.houses,...life.nodes.filter(n=>n.kind==="spring")];
  for(let b of life.houses){
    if(!life.flat(b.x,b.z,.65))continue;
    let nearby=targets.filter(n=>n.id!==b.id&&life.dry(n.x,n.z)&&Math.hypot(n.x-b.x,n.z-b.z)<9);
    const route=nearby.length?life.search(b,nearby):null;if(!route)continue;
    const path=[b,...route.path],color=[.72,.70,.56];
    for(let i=1;i<path.length;i++){
      const a=path[i-1],c=path[i],dx=c.x-a.x,dz=c.z-a.z,len=Math.hypot(dx,dz);
      if(len<.02)continue;
      const k=Math.floor(T.sample(h,a.x,a.z));
      if(k<1||[.25,.5,.75,1].some(t=>Math.floor(T.sample(h,a.x+dx*t,a.z+dz*t))!==k))continue;
      const key=[a.x.toFixed(3)+":"+a.z.toFixed(3),c.x.toFixed(3)+":"+c.z.toFixed(3)].sort().join("|");if(seen.has(key))continue;seen.add(key);
      const x=-dz/len*.085,z=dx/len*.085,at=(x,z)=>[x,T.height(T.sample(h,x,z))+.018,z];
      m.quad(at(a.x+x,a.z+z),at(c.x+x,c.z+z),at(c.x-x,c.z-z),at(a.x-x,a.z-z),[.84,.78,.61],[0,1,0]);
    }
  }
  return m.out();
}

root.WorldDesign={version:"0.4.0",palette,landform,material,environment,treeSite,treeForm,meshBuilder,instance,combine,architecturalTree,botanicalTemplate,speciesTemplate,forest,houseTemplate,buildings,chooseFacing,siteScore,berryRate,paths};
})(globalThis);
