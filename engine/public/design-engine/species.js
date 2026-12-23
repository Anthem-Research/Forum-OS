/* PARC species interchange: immutable, versioned, local-only design records. */
(function(root){"use strict";
const B=root.Botany,KEY="parc.design.species.v1",DRAFT="parc.design.draft.v1",SCHEMA="parc.species@1",LIMIT=24;
const hex=(value,fallback)=>typeof value==="string"&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():fallback;
const rgb=value=>[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255);
function idFor(s){let a=2166136261,b=0x9e3779b9;for(let i=0;i<s.length;i++){let c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519);}return "tree-"+(a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0");}
function make(input){
  if(!input||typeof input!=="object")throw Error("Choose a tree design.");
  const name=String(input.name??"").trim();
  if(!name||name.length>36||/[\u0000-\u001f]/.test(name))throw Error("Enter a tree name of 1–36 characters.");
  const p=input.params||{},args={};
  for(const k of Object.keys(B.defaults))if(Object.hasOwn(p,k))args[k]=p[k];
  if(p.shape!=null)args.shape=p.shape;
  const params=B.config(args);
  if(params.points>1200||params.iterations>180||params.maxNodes>8000)throw Error("Use at most 1200 attraction points for a tablet species.");
  const body={schema:SCHEMA,name,params,leaf:hex(input.leaf,"#789651"),bark:hex(input.bark,"#80664c")};
  return {...body,id:idFor(JSON.stringify(body))};
}
function valid(raw){try{if(!raw||raw.schema!==SCHEMA)return null;const s=make(raw);return s.id===raw.id?s:null;}catch{return null;}}
function parse(text){if(typeof text!=="string"||text.length>300000)return [];try{const list=JSON.parse(text);return Array.isArray(list)?list.slice(0,LIMIT).map(valid).filter(Boolean):[];}catch{return [];}}
function list(storage){try{return parse(storage.getItem(KEY));}catch{return [];}}
function publish(storage,input){
  const s=make(input),items=list(storage);
  if(items.some(item=>item.id===s.id))return s;
  if(items.length>=LIMIT)throw Error("The device species library is full (24 designs). Existing designs are preserved.");
  storage.setItem(KEY,JSON.stringify([...items,s]));
  // Don't advertise a species if storage is unavailable or blocked.
  if(!list(storage).some(item=>item.id===s.id))throw Error("Species could not be saved on this device.");
  return s;
}
function importRecord(storage,raw){const s=valid(raw);if(!s)throw Error("This is not a valid PARC species file.");return publish(storage,s);}
function merge(saved,library){const out=Object.create(null);for(const items of [saved,library])if(Array.isArray(items))for(const raw of items.slice(0,64)){const s=valid(raw);if(s)out[s.id]=s;}return out;}
function used(positions,registry){const ids=new Set(positions.map(t=>t[4]).filter(id=>typeof id==="string"));return Array.from(ids).map(id=>registry[id]).filter(Boolean);}
function cleanTree(t){
  if(!Array.isArray(t)||(t.length!==4&&t.length!==5)||!t.slice(0,4).every(Number.isFinite)||Math.abs(t[0])>20||Math.abs(t[1])>20)return null;
  const base=t.slice(0,4);
  if(t.length===5&&typeof t[4]==="string"&&/^tree-[0-9a-f]{16}$/.test(t[4]))base.push(t[4]);
  return base;
}
root.SpeciesLibrary={KEY,DRAFT,SCHEMA,LIMIT,make,valid,list,publish,importRecord,merge,used,cleanTree,rgb};
})(globalThis);
