/* Real Chromium touch smoke test for the static Island Studio build. */
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('out'),profile=await mkdtemp(join(tmpdir(),'island-play-'));
const start=await stat(join(root,'mind-atlas-studio','index.html')).catch(()=>null);
assert.ok(start?.isFile(),'Island Studio missing from static build');
const type={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png'};
const server=createServer(async(req,res)=>{
  try {
    let name=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
    if(!name.startsWith(root+sep))throw Error('Invalid path');
    if((await stat(name)).isDirectory())name=join(name,'index.html');
    res.writeHead(200,{'Content-Type':type[extname(name)]||'application/octet-stream'});
    res.end(await readFile(name));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/mind-atlas-studio/index.html';
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--no-first-run','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
const pause=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
  let tabs,chromeLog='';
  chrome.stderr.on('data',b=>{chromeLog=(chromeLog+b.toString()).slice(-4000);});
  for(let i=0;i<100;i++){
    try{const port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];tabs=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());if(tabs.some(t=>t.type==='page'))break;tabs=null;}catch{}
    if(chrome.exitCode!==null)break;
    await pause(300);
  }
  assert.ok(tabs,'Chrome did not start: '+chromeLog);
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let id=0;const pending=new Map(),errors=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.id&&pending.has(m.id)){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);m.error?reject(Error(m.error.message)):resolve(m.result);}};
  function send(method,params={}){return new Promise((resolve,reject)=>{const i=++id;pending.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));setTimeout(()=>{if(pending.delete(i))reject(Error('Timeout '+method));},25000).unref();});}
  async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  await send('Page.enable');await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1000,height:700,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  async function open(){
    await send('Page.navigate',{url:url+'?smoke='+Date.now()});
    let state;
    for(let i=0;i<50;i++){
      await pause(350);
      state=await evaluate(`({ready:document.readyState,play:document.querySelector('#play-ui')?.hidden===false,error:document.querySelector('#error')?.hidden===false?document.querySelector('#error').textContent:null,saved:!!localStorage.getItem('parc.mindatlas.studio.terrain.v1')})`).catch(()=>null);
      if(state?.ready==='complete'&&(state.error||state.play&&state.saved))break;
    }
    console.log('Island state:',state);assert.equal(state?.error,null);assert.equal(state?.play,true);assert.equal(state?.saved,true);
  }
  await open();
  // Capture the actual exported scene for visual review (synthetic browser profile, no user data).
  await mkdir('artifacts',{recursive:true});
  await pause(1100);
  const play=await send('Page.captureScreenshot',{format:'jpeg',quality:80});
  await writeFile('artifacts/island-play.jpg',Buffer.from(play.data,'base64'));
  assert.equal(await evaluate("document.querySelectorAll('#near,#far,#home,#left,#right').length"),0);
  assert.equal(await evaluate("[...document.querySelectorAll('header .top button')].every(b=>b.querySelector('svg')&&b.getAttribute('aria-label')&&b.getBoundingClientRect().width>=44||!b.getBoundingClientRect().width)"),true);
  const fauna=await evaluate("JSON.parse(localStorage.getItem('parc.mindatlas.studio.terrain.v1')).life.adventure.animals.length");
  console.log('Live world population:',fauna);assert.ok(fauna>8);
  // Exercise a real council decision and confirm its persisted strategic effect.
  const civic=await evaluate(`(()=>{document.querySelector('#council-toggle').click();const buttons=[...document.querySelectorAll('#civic-policies button')];buttons[2]?.click();return {open:!document.querySelector('#council').hidden,count:buttons.length,selected:document.querySelector('#civic-policies button[aria-pressed="true"]')?.textContent,policy:JSON.parse(localStorage.getItem('parc.mindatlas.studio.terrain.v1')).life.strategy?.policy}})()`);
  console.log('Council decision:',civic);assert.ok(civic.open&&civic.count===4&&civic.selected?.startsWith('Construct')&&civic.policy==='construct');
  const council=await send('Page.captureScreenshot',{format:'jpeg',quality:80});
  await writeFile('artifacts/island-council.jpg',Buffer.from(council.data,'base64'));
  await evaluate("document.querySelector('#council-close').click()");
  // First ensure the genuine home terrain initializes, then use level ground for a deterministic touch test.
  const fixture=await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const key='parc.mindatlas.studio.terrain.v1',s=JSON.parse(localStorage.getItem(key));if(!s)return;s.h=s.h.map(()=>3.25);s.trees=[];s.life.adventure=null;localStorage.setItem(key,JSON.stringify(s));})()`});
  await open();await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:fixture.identifier});
  // Wait until the new WebGL scene has actually painted before starting a held touch.
  async function frames(n){
    await send('Runtime.evaluate',{expression:`new Promise(resolve=>{let n=${n};function step(){if(--n<=0)resolve(true);else requestAnimationFrame(step)}requestAnimationFrame(step)})`,awaitPromise:true,returnByValue:true});
    assert.deepEqual(errors,[]);
  }
  await frames(3);
  const before=await evaluate(`JSON.parse(localStorage.getItem('parc.mindatlas.studio.terrain.v1')).life.player`);
  await evaluate(`(()=>{window.touchTrace=[];for(let name of ['pointerdown','pointercancel','pointerup','lostpointercapture','blur'])window.addEventListener(name,e=>touchTrace.push([name,e.target.id,e.clientX,e.clientY]),true)})()`);
  const r=await evaluate(`(()=>{const j=document.querySelector('#joystick').getBoundingClientRect(),b=document.querySelector('#play-action').getBoundingClientRect();return {x:j.left+j.width*.79,y:j.top+j.height/2,width:j.width,action:b.width,dock:document.querySelector('#dock').hidden}})()`);
  assert.ok(r.width>=80&&r.action>=80&&r.dock);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x,y:r.y,id:4}]});
  await frames(6);
  console.log('Touch state',await evaluate(`({trace:window.touchTrace,scale:visualViewport.scale,stick:document.querySelector('#joystick-knob').style.transform,hit:document.elementFromPoint(${r.x},${r.y})?.id,action:document.querySelector('#play-action').textContent})`));
  await pause(1800);
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const after=await evaluate(`(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide'));return JSON.parse(localStorage.getItem('parc.mindatlas.studio.terrain.v1')).life.player;})()`);
  const distance=Math.hypot(after.x-before.x,after.z-before.z);
  console.log('Actual touch movement:',distance);assert.ok(distance>.25,'Held joystick did not move avatar');
  const modes=await evaluate(`(()=>{document.querySelector('#play-edit').click();let edit=!document.querySelector('#dock').hidden&&document.querySelector('#play-ui').hidden;document.querySelector('#play-edit').click();return {edit,play:document.querySelector('#dock').hidden&&!document.querySelector('#play-ui').hidden};})()`);
  assert.deepEqual(modes,{edit:true,play:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: WebGL startup, touch joystick, live save and editor/play switching in Chromium.');
  // Test Classic independently in a temporary browser profile.
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:2,mobile:true});
  await send('Page.navigate',{url:new URL('/home-world/index.html',url).href});
  for(let i=0;i<40;i++){await pause(250);if(await evaluate("!!document.querySelector('#place')?.textContent && document.readyState==='complete'"))break;}
  const readClassic=()=>evaluate("(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide'));return JSON.parse(localStorage.getItem('parc.homeworld.v1'))})()");
  const player=await readClassic();assert.equal(player.area,'town');
  const stick=await evaluate("(()=>{let r=document.querySelector('#stick').getBoundingClientRect();return {x:r.left+r.width*.5,y:r.top+r.height*.78}})()");
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...stick,id:8}]});
  await pause(550);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const moved=await readClassic();assert.ok(Math.hypot(moved.x-player.x,moved.y-player.y)>1);
  await pause(320);const stopped=await readClassic();assert.equal(stopped.y,moved.y);
  await evaluate("document.querySelector('#time').click();[...document.querySelectorAll('#body button')].find(b=>b.textContent==='Night').click()");
  await pause(300);
  assert.equal(Math.floor((await readClassic()).hour),21);
  await writeFile('artifacts/island-classic-phone.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:86})).data,'base64'));
  await send('Emulation.setDeviceMetricsOverride',{width:1024,height:640,deviceScaleFactor:1,mobile:true});
  await pause(400);
  await evaluate("document.querySelector('#journal').click()");
  assert.equal(await evaluate("document.querySelector('#panel').hidden"),false);
  await evaluate("document.querySelector('#close').click()");
  await pause(300);
  await writeFile('artifacts/island-classic-tablet.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:86})).data,'base64'));
  await send('Emulation.setDeviceMetricsOverride',{width:1000,height:700,deviceScaleFactor:1,mobile:true});
  await evaluate("localStorage.removeItem('parc.mindatlas.studio.terrain.v1')");
  await open();await frames(3);
  await evaluate("document.querySelector('#zone-toggle').click()");
  await frames(2);
  const zoneTap=async(x,y)=>{
    await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,id:6}]});
    await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  };
  await zoneTap(494,328);
  await evaluate("document.querySelector('#zone-nature').click()");
  await zoneTap(575,310);await frames(3);
  const count=await evaluate("(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide'));return JSON.parse(localStorage.getItem('parc.mindatlas.studio.terrain.v1')).life.zones.cells.length})()");
  console.log("Zoned parcels",count);assert.ok(count>0);
  await writeFile('artifacts/island-zoning.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:86})).data,'base64'));
  await evaluate("document.querySelector('#zone-toggle').click()");await frames(2);
  // Pinch to inspect the full island using the same touch path as the tablet.
  const pair=dx=>[ {x:500-dx,y:350,id:0},{x:500+dx,y:350,id:1} ];
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pair(190)});
  for(const dx of [155,130,105,80])await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pair(dx)});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await pause(1100);
  const overview=await send('Page.captureScreenshot',{format:'jpeg',quality:80});
  await writeFile('artifacts/island-overview.jpg',Buffer.from(overview.data,'base64'));

  assert.equal(await evaluate("document.querySelector('#locate').hidden"),false);
  assert.deepEqual(errors,[]);
  // Exercise the same 3D scene at village scale with a populated test save.
  const settled=await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
    const key='parc.mindatlas.studio.terrain.v1',s=JSON.parse(localStorage.getItem(key));
    if(!s)return;
    const points=[[-1,3],[1,9],[-6,8.5],[1.5,4.5],[-1.5,5.5]];
    s.life.houses=points.map(([x,z],i)=>({id:'home-'+(5+i),kind:'home',x,z,owner:'person-'+(i+1),facing:i%2,porch:true,trade:['school','forge',null,'orchard',null][i],loft:i===0,extension:i===3?'pump':undefined}));
    s.life.agents.forEach((a,i)=>a.home=s.life.houses[i].id);
    s.life.serial=12;s.life.clock=28;s.life.zones={cells:[],plans:[]};
    localStorage.setItem(key,JSON.stringify(s));
  })()`});
  await open();await frames(3);
  await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:settled.identifier});
  await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:500,y:350,deltaX:0,deltaY:-600});
  await frames(3);
  await writeFile('artifacts/island-village.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:93})).data,'base64'));
  await evaluate("document.querySelector('#life-count').click()");
  await frames(2);
  assert.equal(await evaluate(`(()=>{
   const enter=Array.from(document.querySelectorAll('#civic-pane-homes button')).find(b=>b.textContent==='Look inside');
   enter?.click();
   return !!document.querySelector('#cutaway[open] canvas');
  })()`),true);
  await frames(2);
  await writeFile('artifacts/island-room.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:93})).data,'base64'));
  await evaluate("document.querySelector('#cutaway').close()");
  assert.deepEqual(errors,[]);
  await send('Page.navigate',{url:new URL('lab.html',url).href});
  for(let i=0;i<40;i++){
    await pause(150);
    if(await evaluate("!!document.querySelector('#forms button')").catch(()=>false))break;
  }
  await frames(2);
  await writeFile('artifacts/island-lab.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:92})).data,'base64'));
  assert.equal(await evaluate(`(()=>{
    document.querySelector('#new').click();
    document.querySelector('#forms button:last-child').click();
    document.querySelector('#name').value='Lagoon';
    document.querySelector('#save').click();
    return Patterns.read().homes[0].form;
  })()`),2);
  assert.equal(await evaluate(`(()=>{
    const kind=document.querySelector('#kind');
    for(const id of Object.keys(Patterns.names)){
     if(id==='house')continue;
     kind.value=id;kind.onchange();document.querySelector('#save').click();
    }
    const box=document.querySelector('#list .row:nth-child(2) input');
    box.click();Patterns.reload();if(Patterns.pick("station"))return -1;
    document.querySelector('#list .row:nth-child(2) input').click();
    return Patterns.read().objects.length+SpeciesLibrary.list(localStorage).length+Patterns.read().homes.length;
  })()`),32);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});
  await frames(3);
  assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth"),true);
  await writeFile('artifacts/island-lab-phone.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:92})).data,'base64'));
  await evaluate("document.querySelector('#library').scrollIntoView()");
  await pause(900);
  await writeFile('artifacts/island-library.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:92})).data,'base64'));
  await open();await frames(3);
  await writeFile('artifacts/island-phone.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:92})).data,'base64'));
  assert.equal(await evaluate("document.querySelector('#world').getContext('webgl2').getError()"),0);
  assert.equal(await evaluate("Patterns.pick('station').kind"),'station');
  assert.equal(await evaluate("Patterns.pick('boat').kind"),'boat');
  assert.equal(await evaluate("Patterns.choose({x:2,z:3},0,{},{}).name"),'Lagoon');
  assert.deepEqual(errors,[]);
  console.log('PASS Classic: portrait touch, release, save, time selection and landscape Journal.');
}finally{ws?.close();chrome.kill();server.close();await pause(300);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
