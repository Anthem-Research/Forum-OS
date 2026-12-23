import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import assert from "node:assert/strict";
import { describe, it } from "vitest";

type Mesh = { p: Float32Array; n: Float32Array; c: Float32Array; l: Float32Array };
const makeDesign = () => {
  const context = createContext({});
  for (const name of ["design-engine/botany.js", "design-engine/world-design.js", "mind-atlas-studio/terrain.js", "mind-atlas-studio/life.js", "mind-atlas-studio/illustration.js", "mind-atlas-studio/life-art.js"]) {
    runInContext(readFileSync(new URL("../public/" + name, import.meta.url), "utf8"), context);
  }
  return context;
};
function meshOK(mesh: Mesh) {
  assert.equal(mesh.p.length % 9, 0);
  assert.equal(mesh.n.length, mesh.p.length);
  assert.equal(mesh.c.length, mesh.p.length);
  assert.ok(mesh.p.every(Number.isFinite));
  assert.ok(mesh.n.every(Number.isFinite));
  assert.ok(mesh.c.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
}

describe("Island Studio procedural design integration", () => {
  it("builds distinct repeatable 3D botanical forms, with bounded dense forest geometry", { timeout: 20_000 }, () => {
    const { WorldDesign: D, IslandTerrain: T } = makeDesign();
    const models = ["broadleaf", "conifer", "coastal"].map(form => D.botanicalTemplate(form, 2, true) as Mesh);
    for (const m of models) { meshOK(m); assert.ok(m.p.length > 90); }
    assert.deepEqual(models[0].p, D.botanicalTemplate("broadleaf", 2, true).p);
    assert.notDeepEqual(models[0].p, models[1].p);
    assert.notDeepEqual(models[0].p, D.botanicalTemplate("broadleaf", 3, true).p);
    const h = new Float32Array(T.N * T.N).fill(3.25);
    const positions = Array.from({ length: 800 }, (_, i) => [-18 + (i % 40) * .9, -18 + Math.floor(i / 40) * .9, 1, (i % 100) / 100]);
    const forest = D.forest(T, h, positions, []) as Mesh;
    meshOK(forest);
    assert.ok(forest.p.length / 9 < 260_000, "dense forest must stay within the geometry budget");
    assert.ok(forest.p.length > 100_000);
  });

  it("responds to freshwater and elevation without modifying terrain or stored tree identity", () => {
    const { WorldDesign: D, IslandTerrain: T } = makeDesign();
    const h = new Float32Array(T.N * T.N).fill(3.25);
    const original = h.slice(), tree = [0, 0, 1, .65], position = tree.slice();
    const dry = D.environment(T, h, 0, 0, []), spring = { id: "spring", kind: "spring", x: 1, z: 1 };
    const wet = D.environment(T, h, 0, 0, [spring]);
    assert.ok(wet.moisture > dry.moisture);
    assert.ok(D.berryRate(T, h, { x: 0, z: 0 }, [spring]) > D.berryRate(T, h, { x: 0, z: 0 }, []));
    const originalForest = D.forest(T, h, [tree], []);
    const wetForest = D.forest(T, h, [tree], [spring]);
    assert.notDeepEqual(wetForest.p, originalForest.p);
    assert.deepEqual(h, original);
    assert.deepEqual(tree, position);
    assert.equal(D.treeForm(D.environment(T, new Float32Array(h.length).fill(5.25), 0, 0, []), .65), "conifer");
    const flooded = new Float32Array(h.length).fill(.2);
    assert.equal(D.forest(T, flooded, [tree], []).p.length, 0);
  });

  it("keeps coast geometry and building paths grounded in the editable height field", () => {
    const { WorldDesign: D, IslandTerrain: T, IslandLife, IslandArt } = makeDesign();
    const initial = T.initial();
    const surface = T.mesh(initial);
    meshOK(surface);
    assert.ok(surface.foam.length > 0);
    assert.ok(surface.cliff.length > 0);
    assert.ok(T.valid(initial));
    const old = initial.slice();
    T.sculpt(initial, 0, 0, 2.5, "raise", .5, 0);
    assert.notDeepEqual(initial, old);
    assert.ok(T.valid(initial));
    const flat = new Float32Array(T.N * T.N).fill(3.25);
    const p = (x: number, z: number) => ({ x, z, food: 100, water: 100, wood: 3 });
    const saved = {
      serial: 8, clock: 0, player: p(0, 5), agents: [p(0, 0), p(-8, -8), p(8, -8), p(-8, 8), p(8, 8)],
      houses: [{ id: "home-7", x: 2, z: 2, owner: "person-1" }],
      nodes: [{ id: "spring-8", kind: "spring", x: 5, z: 2, stock: 100 }], events: []
    };
    const bridge = { heights: () => flat, trees: () => [] };
    const life = IslandLife.create(bridge, saved);
    const houses = D.buildings(T, flat, life.houses, life.nodes, (x: number, z: number, r: number) => life.flat(x, z, r));
    meshOK(houses);
    assert.ok(houses.p.length > 0);
    const paths = D.paths(T, flat, life);
    meshOK(paths);
    assert.ok(paths.p.length > 0);
    assert.ok(paths.p.every((v: number, i: number) => i % 3 !== 1 || Math.abs(v - (T.height(3) + .018)) < 1e-5));
    const scenery = IslandArt.scenery(life, flat);
    meshOK(scenery);
    assert.ok(scenery.ink.length > 0);
    const packed = life.serialize();
    const reopened = IslandLife.create(bridge, packed);
    assert.deepEqual(reopened.serialize().houses, life.serialize().houses);
    assert.deepEqual(reopened.serialize().nodes, life.serialize().nodes);
    assert.deepEqual(reopened.serialize().agents, life.serialize().agents);
  });
});
