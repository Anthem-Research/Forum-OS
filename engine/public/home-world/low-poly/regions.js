/* Regional geography, travel and discoveries. */
(function(root){"use strict";
const zones={
town:{name:"Plettenberg Bay",entry:[-7.4,0]},home:{name:"Home",entry:[0,2.7]},creation:{name:"Creation island",entry:[.5,8.5],sites:[["creation-return","Town ferry",.5,8.5,.6,"Travel"]]},
forest:{name:"Forest reserve",entry:[0,8.5],land:[[0,0,27,21]],blocks:[[-8,-5,3,3],[5,-6.4,3,2.5]],sites:[
["return-town","Town trail",0,9,.6,"Travel"],["ranger","Ranger",-3.6,5.6,1.5,"Talk"],["branch","Fallen branch",-5,1.2,.5,"Collect"],["spring","Forest spring",6,3.7,.6,"Explore"],["grove","Ancient grove",-8,-3,2.4,"Explore"],["lookout","Lookout",5,-4.5,2.7,"Climb"],["bridge","Footbridge",0,-.1,.6,"Repair"],["rune","Hidden ruin",0,-7.5,1.4,"Explore"]]},
lagoon:{name:"Keurbooms lagoon",entry:[-10.5,7.4],land:[[-10,0,7,21],[9,0,8,21],[0,-6.9,4.4,3.8],[0,5.7,4.4,3.8]],blocks:[],sites:[
["return-town","Town road",-11,8.7,.5,"Travel"],["keeper","Boat keeper",-9,3.3,1.5,"Talk"],["sand","Sand island",0,5.7,.6,"Explore"],["birds","Bird island",0,-6.8,.7,"Observe"],["shell","Shell beach",8.2,6.2,.5,"Explore"],["ferry","Island ferry",8.2,-6.5,1.5,"Sail"],["beacon","Old beacon",8.7,-3,1.6,"Explore"]]},
witch:{name:"Witch island",entry:[0,8.4],land:[[0,0,25,20]],blocks:[[-5,-4.5,3.4,3.5],[6,-4,4.4,3]],sites:[
["return-lagoon","Ferry landing",0,8.8,.7,"Sail"],["witch","Kind witch",-5,-2.4,1.6,"Talk"],["herbs","Moon garden",-6,4.2,.7,"Explore"],["magic","Magic shop",6,-2.2,2.6,"Enter"],["giant","Giant apple",5.5,5.7,3.7,"Explore"],["star","Star circle",0,-6.3,1.4,"Investigate"],["bats","Bat grove",-9,-5,1.2,"Observe"]]}
};
for(const z of Object.values(zones))if(z.sites)z.sites=z.sites.map(([id,label,x,z,h,action])=>({id,label,x,z,h,action}));
const docks=[{x:-7.2,z:5.2,bx:-5.8,bz:5.2},{x:1.9,z:5.7,bx:3.0,bz:5.7},{x:1.9,z:-6.8,bx:3.0,bz:-6.8},{x:5.5,z:6.2,bx:4.2,bz:6.2},{x:5.5,z:-6.5,bx:4.2,bz:-6.5}];
const valid=id=>Object.prototype.hasOwnProperty.call(zones,id),inside=(x,z,b,p=0)=>Math.abs(x-b[0])<b[2]/2+p&&Math.abs(z-b[1])<b[3]/2+p;
function land(area,x,z){return !!zones[area]?.land?.some(b=>inside(x,z,b))}
function allowed(area,x,z,p,boat=false,glide=false){let a=zones[area];if(!a?.land||Math.abs(x)>=13.4||Math.abs(z)>=10.3)return false;if(boat&&area==="lagoon")return !land(area,x,z);if(!land(area,x,z)&&!glide)return false;if(area==="forest"&&z>-2.15&&z<-.35&&!(p.bridge&&Math.abs(x)<1.15)&&!(x>10.2)&&!glide)return false;return glide||!a.blocks.some(b=>inside(x,z,b,.16))}
function init(s){let v=s.regionProgress||{};let visited=Array.isArray(v.visited)?v.visited.filter(valid):[];let dock=Number.isInteger(v.dock)&&v.dock>=0&&v.dock<docks.length?v.dock:0;return s.regionProgress={visited:[...new Set(["town",...visited])],finds:[...new Set(Array.isArray(v.finds)?v.finds.filter(x=>typeof x==="string"):[])],wood:Math.max(0,Math.min(20,Number(v.wood)||0)),bridge:!!v.bridge,dock,boat:{x:docks[dock].bx,z:docks[dock].bz},shoes:!!v.shoes,gliding:false,sailing:false}}
function nearestDock(pos){let best=-1,d=Infinity;for(let i=0;i<docks.length;i++){let p=docks[i],n=Math.hypot(pos.x-p.bx,pos.z-p.bz);if(n<d){best=i;d=n}}return d<1.5?best:-1}
function discover(p,id){if(p.finds.includes(id))return false;p.finds.push(id);return true}
root.AtlasRegions={zones,valid,init,land,allowed,docks,nearestDock,discover};
})(globalThis);