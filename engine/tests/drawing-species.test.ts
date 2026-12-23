import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import assert from "node:assert/strict";
import { describe, it } from "vitest";

const makeWorld = () => {
  const context = createContext({});
  for (const name of ["design-engine/botany.js", "design-engine/species.js", "design-engine/world-design.js", "design-engine/drawing-analysis.js", "mind-atlas-studio/terrain.js"]) {
    runInContext(readFileSync(new URL("../public/" + name, import.meta.url), "utf8"), context);
  }
  return context;
};

// Representative photographed, coloured drawings with a warm paper background.
function drawing(form: "broadleaf" | "conifer" | "coastal", leaf = [72,145,82], ink = [134,82,44]) {
  const w=180,h=180,data=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let col=[244,241,230];
    if(x>=84&&x<=96&&y>=86&&y<=156)col=ink;
    const crown=form==="conifer"?y>=18&&y<116&&Math.abs(x-90)<(y-18)*.43:
      form==="coastal"?((x-96)/72)**2+((y-65)/31)**2<1:((x-90)/47)**2+((y-65)/46)**2<1;
    if(crown)col=leaf;
    data.set([...col,255],(y*w+x)*4);
  }
  return {data,w,h};
}
function storage(){
  const values=new Map<string,string>();
  return {values,getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v)};
}

describe("Drawing-to-species pipeline", () => {
  it("extracts different crown envelopes and the child's colours from raster inputs", {timeout:20_000}, () => {
    const {DrawingAnalysis:A}=makeWorld();
    for(const form of ["broadleaf","conifer","coastal"] as const){
      const {data,w,h}=drawing(form);
      const result=A.analyze(data,w,h);
      assert.equal(result.form,form);
      assert.equal(result.leaf,"#489152");
      assert.equal(result.bark,"#86522c");
      assert.equal(result.shape.bands.length,7);
      assert.deepEqual(result,A.analyze(data,w,h));
    }
    const a=drawing("broadleaf",[180,57,158]);
    assert.equal(A.analyze(a.data,a.w,a.h).leaf,"#b4399e");
    const b=new Uint8ClampedArray(180*180*4).fill(255);
    assert.throws(()=>A.analyze(b,180,180),/separate a tree/);
  });

  it("uses the measured silhouette as a deterministic morphology input, not merely a tree category", {timeout:20_000}, () => {
    const {DrawingAnalysis:A,Botany:B,SpeciesLibrary:S,WorldDesign:D}=makeWorld();
    const photo=drawing("broadleaf",[180,57,158]),a=A.analyze(photo.data,photo.w,photo.h);
    const design=S.make({name:"Purple umbrella",params:a.params,leaf:a.leaf,bark:a.bark});
    const graph=B.generate(design.params);
    const slimmer=S.make({...design,params:{...design.params,shape:{...design.params.shape,width:.55,bands:[.15,.3,.5,1,.6,.3,.12]}}});
    assert.notDeepEqual(graph.attractors,B.generate(slimmer.params).attractors);
    const model=D.speciesTemplate(design,true),other=D.speciesTemplate(slimmer,true);
    assert.ok(model.p.length>100);
    assert.ok(model.p.every(Number.isFinite));
    assert.ok(model.n.every(Number.isFinite));
    assert.notDeepEqual(model.p,other.p);
    assert.deepEqual(model.p,D.speciesTemplate(design,true).p);
    const recoloured=S.make({...design,leaf:"#3ba65d"});
    const recolour=D.speciesTemplate(recoloured,true);
    assert.deepEqual(model.p,recolour.p);
    assert.notDeepEqual(model.c,recolour.c);
    assert.throws(()=>B.generate({...design.params,shape:{...design.params.shape,bands:[1,2]}}),/silhouette/);
  });

  it("publishes a portable immutable definition without saving the source image", () => {
    const {SpeciesLibrary:S}=makeWorld(),db=storage();
    const input={name:"Atlas tree",params:{form:"coastal",seed:18,points:200},leaf:"#ae597b",bark:"#927044",photo:"must not persist"};
    const record=S.publish(db,input);
    assert.equal(record.schema,"parc.species@1");
    assert.equal(S.publish(db,input).id,record.id);
    assert.equal(S.list(db).length,1);
    assert.ok(!db.values.get(S.KEY)?.includes("must not persist"));
    assert.equal(S.valid({...record,leaf:"#ffffff"}),null);
    const changed=S.publish(db,{...record,leaf:"#ffffff"});
    assert.notEqual(changed.id,record.id);
    assert.equal(S.list(db).length,2);
    const other=storage();assert.equal(S.importRecord(other,JSON.parse(JSON.stringify(record))).id,record.id);
    assert.deepEqual(S.cleanTree([1,2,1,.5]),[1,2,1,.5]);
    assert.deepEqual(S.cleanTree([1,2,1,.5,record.id]),[1,2,1,.5,record.id]);
    assert.equal(S.cleanTree([30,2,1,.5]),null);
    const registry=S.merge([record],S.list(other));
    assert.equal(JSON.stringify(S.used([[1,2,1,.5,record.id]],registry)),JSON.stringify([record]));
  });

  it("uses the selected species in the forest instead of substituting the natural habitat form", {timeout:20_000},()=>{
    const {SpeciesLibrary:S,WorldDesign:D,IslandTerrain:T}=makeWorld();
    const s=S.make({name:"Crimson conifer",params:{form:"conifer",seed:13,points:350},leaf:"#b63c49",bark:"#6c442f"});
    const h=new Float32Array(T.N*T.N).fill(3.25),registry=S.merge([s],[]);
    const selected=D.forest(T,h,[[0,0,1,.7,s.id]],[],registry),wild=D.forest(T,h,[[0,0,1,.7]],[]);
    assert.notDeepEqual(selected.p,wild.p);assert.notDeepEqual(selected.c,wild.c);
    const dense=Array.from({length:800},(_,i)=>[-18+i%40*.9,-18+Math.floor(i/40)*.9,1,.5,s.id]);
    const forest=D.forest(T,h,dense,[],registry);
    assert.ok(forest.p.every(Number.isFinite));
    assert.ok(forest.p.length/9<300000,"custom dense forest should stay within the geometry budget");
  });
});
