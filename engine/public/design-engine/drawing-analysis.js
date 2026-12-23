/* Local image interpretation for a single tree drawing on paper. No image leaves the browser. */
(function(root){"use strict";
const B=root.Botany,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),round=v=>Math.round(v*100)/100;
const percentile=(arr,f)=>{const a=arr.slice().sort((x,y)=>x-y);return a[Math.floor((a.length-1)*f)]||0;};
const colorHex=rgb=>"#"+rgb.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,"0")).join("");
function lum(r,g,b){return .2126*r+.7152*g+.0722*b;}
function makeAnalysis(data,w,h){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<24||h<24||w>512||h>512||data.length!==w*h*4)throw Error("Image dimensions are not supported.");
  const rgb=i=>{let a=data[i*4+3]/255;return [0,1,2].map(k=>data[i*4+k]*a+255*(1-a));};
  const border=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x<3||y<3||x>=w-3||y>=h-3)border.push(rgb(y*w+x));
  border.sort((a,b)=>lum(...a)-lum(...b));const paper=border[Math.floor(border.length*.72)],paperL=lum(...paper);
  const mask=new Uint8Array(w*h),pixels=[];
  for(let i=0;i<mask.length;i++){
    const c=rgb(i),l=lum(...c),sat=(Math.max(...c)-Math.min(...c))/Math.max(1,Math.max(...c)),diff=Math.hypot(...c.map((v,k)=>v-paper[k]));
    if((l<paperL-Math.max(18,paperL*.095)&&diff>24)||(sat>.15&&diff>37&&l<paperL+12))mask[i]=1;
  }
  // Remove isolated dust and tiny compression artefacts; retain disconnected foliage and branch marks.
  const seen=new Uint8Array(mask.length),components=[],queue=new Int32Array(mask.length);
  for(let i=0;i<mask.length;i++)if(mask[i]&&!seen[i]){
    let head=0,tail=1;queue[0]=i;seen[i]=1;
    while(head<tail){const j=queue[head++],x=j%w,y=Math.floor(j/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const k=yy*w+xx;if(mask[k]&&!seen[k]){seen[k]=1;queue[tail++]=k;}
    }}
    if(tail>=4)components.push(Array.from(queue.slice(0,tail)));
  }
  components.sort((a,b)=>b.length-a.length);const threshold=Math.max(4,(components[0]?.length||0)*.004);
  for(const part of components)if(part.length>=threshold)for(const i of part)pixels.push({x:i%w,y:Math.floor(i/w),i});
  if(pixels.length<Math.max(30,w*h*.0015)||pixels.length>w*h*.72)throw Error("Could not separate a tree from the paper. Use a closer photo on plain paper.");
  const xs=pixels.map(p=>p.x),ys=pixels.map(p=>p.y),left=percentile(xs,.012),right=percentile(xs,.988),top=percentile(ys,.008),bottom=percentile(ys,.992);
  const W=right-left+1,H=bottom-top+1;
  if(W<10||H<14||W/H>3.2||H/W>8)throw Error("Use a photo showing the whole tree, including its trunk.");
  const valid=pixels.filter(p=>p.x>=left&&p.x<=right&&p.y>=top&&p.y<=bottom);
  const spans=[];
  for(let i=0;i<14;i++){let a=valid.filter(p=>p.y>=bottom-(i+1)*H/14&&p.y<=bottom-i*H/14).map(p=>p.x);spans.push(a.length>=4?{width:percentile(a,.94)-percentile(a,.06)+1,mid:percentile(a,.5)}:{width:0,mid:(left+right)/2});}
  const max=Math.max(...spans.map(s=>s.width)),rootX=percentile(valid.filter(p=>p.y>=bottom-H*.14).map(p=>p.x),.5);
  let baseIndex=spans.findIndex((s,i)=>s.width>=max*.37&&spans[i+1]?.width>=max*.31);
  if(baseIndex<0)baseIndex=3;
  const base=clamp(baseIndex/14,.12,.55),upper=spans.slice(9,12).reduce((s,p)=>s+p.width,0)/3,lower=spans.slice(4,8).reduce((s,p)=>s+p.width,0)/4;
  const ratio=W/H,form=ratio>1.03?"coastal":ratio<.63&&upper<lower*.82?"conifer":"broadleaf";
  const f=B.forms[form],baseY=bottom-H*base,bandRows=[];
  let maxBand=1;
  for(let i=0;i<7;i++){
    const y=baseY-(baseY-top)*i/6,tol=Math.max(3,(baseY-top)/11),band=valid.filter(p=>Math.abs(p.y-y)<tol).map(p=>p.x);
    const width=band.length>=4?percentile(band,.94)-percentile(band,.06)+1:0;bandRows.push(width);maxBand=Math.max(maxBand,width);
  }
  const bands=bandRows.map((v,i)=>round(clamp(v? v/maxBand : (bandRows[i-1]||bandRows[i+1]||maxBand*.32)/maxBand*.75,.12,1)));
  const crownMid=percentile(valid.filter(p=>p.y<top+H*.4).map(p=>p.x),.5);
  const shape={width:round(clamp((maxBand/H)/(2*f.radius/f.height),.55,1.8)),base:round(base),lean:round(clamp((crownMid-rootX)/Math.max(8,maxBand/2),-.85,.85)),depth:.83,bands};
  function dominant(area,fallback){
    const groups=new Map();
    for(const p of area){const [r,g,b]=rgb(p.i),hi=Math.max(r,g,b),lo=Math.min(r,g,b);if(hi<40||hi-lo<24||(hi-lo)/hi<.16)continue;
      let hue=hi===r?(g-b)/(hi-lo):hi===g?2+(b-r)/(hi-lo):4+(r-g)/(hi-lo);hue=(hue+6)%6;const bin=Math.floor(hue*3)%18;
      if(!groups.has(bin))groups.set(bin,[]);groups.get(bin).push([r,g,b]);
    }
    const a=[...groups.values()].sort((x,y)=>y.length-x.length)[0];if(!a||a.length<Math.max(3,area.length*.013))return fallback;
    return colorHex([0,1,2].map(k=>percentile(a.map(p=>p[k]),.5)));
  }
  const leaf=dominant(valid.filter(p=>p.y<baseY+H*.025),"#789651"),bark=dominant(valid.filter(p=>p.y>baseY+H*.05),"#80664c");
  let seed=2166136261;for(const c of JSON.stringify([form,shape,leaf,bark]))seed=Math.imul(seed^c.charCodeAt(0),16777619);
  return {bounds:{left,top,right,bottom,baseY},form,shape,leaf,bark,seed:seed>>>0,ink:valid.length,params:{form,seed:seed>>>0,shape,points:450,influence:2.2,kill:.32,step:.22,wind:0,exponent:2.35},note:"An interpretation of the drawing’s silhouette and colours. Adjust the model before publishing."};
}
root.DrawingAnalysis={analyze:makeAnalysis};
})(globalThis);
