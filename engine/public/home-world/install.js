(()=>{"use strict";
// Register independently of gameplay and artwork loading.
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(e=>console.error("Mind Atlas service worker",e));
const button=document.getElementById("install"),status=document.getElementById("installStatus");
let prompt=null;
const installed=()=>matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches||navigator.standalone===true;
function hide(){button.hidden=true;status.hidden=true}
function show(t){status.textContent=t;status.hidden=false}
hide();
window.addEventListener("beforeinstallprompt",e=>{
 // Do not suppress Chrome's own install promotion. The in-game button is
 // only exposed when the browser actually provides an install event.
 if(installed())return;
 prompt=e;button.hidden=false;status.hidden=true;
});
window.addEventListener("appinstalled",()=>{prompt=null;hide()});
button.addEventListener("click",async()=>{if(!prompt)return;const p=prompt;prompt=null;button.hidden=true;try{await p.prompt();const result=await p.userChoice;if(result.outcome==="accepted")hide();else show("Use Chrome's Add to Home screen / Install app menu to try again.")}catch{show("Use Chrome's browser menu to install Mind Atlas.")}});
})();