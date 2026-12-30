const assert=require("node:assert/strict");
require("../public/home-world/big-house-addon.js");
const s={area:"town",hour:21,day:1,coins:9},c=new Proxy({},{get:()=>()=>{}}),pad={getContext:()=>c,addEventListener(){}};
let buttons={},title;
const bridge={get:()=>s,activityCanvas:()=>pad,panel:t=>{title=t;buttons={}},choice:(k,f)=>buttons[k]=f,save(){},notify(){},para(){},person(){},prop(){},travel:area=>s.area=area};
let game=global.BigHouseAddon.create(bridge);
game.tick(10);s.hour=7;game.tick(1);assert.equal(s.bigHouse.stage,0);s.hour=21;game.tick(19);buttons.Start();
function run(n){for(let i=0;i<n;i++)game.draw(.02)}
run(90);buttons["Jump!"]();run(49);assert.equal(s.bigHouse.stage,3);
for(let i=0;i<4;i++){run(81);buttons["Sneak to the next rock"]()}
game.tap(300,180);assert.equal(s.bigHouse.stage,4);run(110);game.tap(300,180);assert.equal(s.bigHouse.stage,5);
game.tap(89,205);assert.equal(s.bigHouse.found.length,0);
for(const p of [[66,89],[174,171],[270,75],[402,106],[343,214],[89,205]])game.tap(...p);
buttons["Go home"]();assert.equal(s.bigHouse.dollars,6000000);assert.equal(s.bigHouse.found.length,6);
buttons["Build 60,000,000 floors · $6,000,000"]();run(205);assert.equal(title,"Moon bedroom");assert.equal(s.coins,9);assert.equal(s.bigHouse.dollars,0);
console.log("Big House passed");
