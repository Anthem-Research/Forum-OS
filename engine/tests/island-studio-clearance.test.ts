import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Point = { x: number; z: number };
type Goal = Point & { kind: string };
type Agent = Point & { wood: number; goal: Goal | null };
type Life = {
  agents: Agent[];
  houses: Point[];
  nodes: Point[];
  update(dt: number): void;
  place(kind: string, x: number, z: number): string | null;
};

const makeWorld = () => {
  const context = createContext({});
  for (const name of ["design-engine/botany.js", "design-engine/world-design.js", "mind-atlas-studio/terrain.js", "mind-atlas-studio/life.js"]) {
    runInContext(readFileSync(new URL("../public/" + name, import.meta.url), "utf8"), context);
  }
  const terrain = context.IslandTerrain;
  const heights = new Float32Array(terrain.N * terrain.N).fill(3.25);
  const trees: number[][] = [];
  const person = (x: number, z: number, wood = 0) => ({ x, z, wood, food: 100, water: 100 });
  const life = context.IslandLife.create({ heights: () => heights, trees: () => trees }, {
    serial: 0, player: person(0, 5), agents: [
      person(0, 0, 3), person(-12, -12), person(12, -12), person(-12, 12), person(12, 12),
    ], nodes: [], houses: [], events: [],
  }) as Life;
  const settler = life.agents[0];
  for (let i = 0; i < 20 && settler.goal?.kind !== "build"; i++) life.update(.1);
  if (settler.goal?.kind !== "build") throw new Error("Expected a genuine reserved site");
  return { life, settler, trees, site: { ...settler.goal } };
};

function advanceUntil(life: Life, condition: () => boolean) {
  for (let i = 0; i < 200 && !condition(); i++) life.update(.1);
  expect(condition()).toBe(true);
}

describe("Island Studio shelter clearance", () => {
  for (const kind of ["spring", "berries"]) {
    it("replans without spending wood when a " + kind + " obstructs a reservation", () => {
      const { life, settler, site } = makeWorld();
      expect(life.place(kind, site.x, site.z)).toBe(null);
      advanceUntil(life, () => settler.goal !== null && settler.goal.kind === "build" &&
        Math.hypot(settler.goal.x - site.x, settler.goal.z - site.z) >= 1.3);
      expect(settler.wood).toBe(3);
      expect(life.houses.length).toBe(0);
      advanceUntil(life, () => life.houses.length === 1);
      expect(settler.wood).toBe(0);
      expect(Math.hypot(life.houses[0].x - site.x, life.houses[0].z - site.z) >= 1.3).toBe(true);
    });
    it("refuses " + kind + " near a completed shelter, but allows clear ground", () => {
      const { life, settler } = makeWorld();
      advanceUntil(life, () => life.houses.length === 1);
      const house = life.houses[0];
      expect(settler.wood).toBe(0);
      expect(life.place(kind, house.x + 1.2, house.z)).toBe("Leave clear space around existing shelters.");
      expect(life.nodes.length).toBe(0);
      expect(life.place(kind, house.x + 1.4, house.z)).toBe(null);
      expect(life.nodes.length).toBe(1);
    });
  }
  it("rechecks trees added after site selection", () => {
    const { life, settler, site, trees } = makeWorld();
    trees.push([site.x, site.z]);
    advanceUntil(life, () => settler.goal !== null && settler.goal.kind === "build" &&
      Math.hypot(settler.goal.x - site.x, settler.goal.z - site.z) >= .9);
    expect(settler.wood).toBe(3);
    expect(life.houses.length).toBe(0);
  });
});

