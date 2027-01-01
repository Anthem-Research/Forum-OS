import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import assert from "node:assert/strict";
import { describe, it } from "vitest";

const key = "parc.mindatlas.studio.terrain.v1";

type TestEvent = { type: string; preventDefault(): void; [key: string]: unknown };
type LifeBridge = { heights(): Float32Array };
type Life = { player:{x:number;z:number}; refresh(): void; agents: { food: number; wood: number }[] };

class Events {
  handlers = new Map<string, ((event: TestEvent) => void)[]>();
  addEventListener(type: string, handler: (event: TestEvent) => void) {
    this.handlers.set(type, [...(this.handlers.get(type) || []), handler]);
  }
  emit(type: string, event = {}) {
    for (const handler of this.handlers.get(type) || []) handler({ type, preventDefault() {}, ...event });
  }
}

function launch(storage = new Map<string, string>(), query = "") {
  const gl = new Proxy({}, {
    get(_target, name) {
      if (typeof name === "string" && /^[A-Z_0-9]+$/.test(name)) return 1;
      if (name === "getShaderParameter" || name === "getProgramParameter") return () => true;
      if (name === "checkFramebufferStatus") return () => 1;
      return () => ({});
    },
  });
  class Element extends Events {
    width = 800; height = 700; clientWidth = 800; clientHeight = 700;
    style = {}; textContent = ""; hidden = true; disabled = false; value = "";
    children: Element[] = [];
    onclick?: () => void;
    replaceChildren() { this.children = []; }
    append(...children: Element[]) { this.children.push(...children); }
    attrs = new Map<string, string>();
    captured = new Set<number>();
    classList = { toggle() {} };
    setAttribute(name: string, value: string) { this.attrs.set(name, value); }
    getAttribute(name: string) { return this.attrs.get(name); }
    getContext() { return gl; }
    getBoundingClientRect() { return { left: 0, top: 0, width: this.width, height: this.height }; }
    setPointerCapture(id: number) { this.captured.add(id); }
    hasPointerCapture(id: number) { return this.captured.has(id); }
    releasePointerCapture(id: number) {
      this.captured.delete(id);
      // Exercise even synchronous capture-loss delivery.
      this.emit("lostpointercapture", { pointerId: id, pointerType: "touch" });
    }
  }
  const elements = new Map<string, Element>();
  const get = (id: string) => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id)!;
  };
  const document = Object.assign(new Events(), { hidden: false, getElementById: get, createElement: () => new Element(), querySelectorAll: () => [] });
  const window = new Events();
  const timers = new Map<number, () => void>();
  let timer = 0;
  let nextFrame: ((time: number) => void) | undefined;
  const context = createContext({
    document, window, console, devicePixelRatio: 1, location: { search: query }, URLSearchParams,
    localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) },
    setTimeout: (fn: () => void) => { timers.set(++timer, fn); return timer; },
    clearTimeout: (id: number) => timers.delete(id),
    requestAnimationFrame: (fn: (time: number) => void) => { nextFrame = fn; return 1; }, cancelAnimationFrame() {},
  });
  const script = (name: string) => runInContext(readFileSync(new URL("../public/" + name, import.meta.url), "utf8"), context);
  for (const name of ["botany.js", "species.js", "world-design.js", "drawing-analysis.js"]) script("design-engine/" + name);
  for (const name of ["terrain.js", "expeditions.js", "works.js", "strategy.js", "adventure.js", "life.js", "life-art.js", "illustration.js"]) script("mind-atlas-studio/" + name);

  // Observe actual terrain and settlers through the existing life bridge.
  let bridge!: LifeBridge, life!: Life;
  let refreshes = 0;
  const create: (bridge: LifeBridge, saved: unknown, options?: unknown) => Life = context.IslandLife.create;
  context.IslandLife.create = (b: LifeBridge, saved: unknown, options?:unknown) => {
    bridge = b;
    life = create(b, saved, options);
    const refresh = life.refresh;
    life.refresh = () => { refreshes++; refresh(); };
    return life;
  };
  script("mind-atlas-studio/studio.js");
  assert.equal(get("status").textContent, "Saved on this device");
  const canvas = get("world");
  const touch = (type: string, id: number, x = 400, y = 350) =>
    canvas.emit(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, button: 0 });
  const visibility = (hidden: boolean) => { document.hidden = hidden; document.emit("visibilitychange"); };
  const read = () => JSON.parse(storage.get(key)!);
  const terrain = () => Array.from(bridge.heights(), h => Math.round(h * 10000) / 10000);
  return { storage, canvas, timers, touch, visibility, window, read, terrain, get life(){return life;}, get, design: context.SpeciesLibrary, refreshes: () => refreshes, render: (now: number) => { assert.ok(nextFrame); nextFrame(now); } };
}

describe("Island Studio background persistence", () => {
  it("commits a half-finished ridge and settlers before any debounce can fire", { timeout: 20_000 }, () => {
    const app = launch();
    app.get("sculpt-tab").onclick?.();
    app.render(100);
    const initial = app.read();
    app.touch("pointerdown", 1);
    app.touch("pointermove", 1, 440, 360);
    const ridge = app.terrain();
    assert.notDeepEqual(ridge, initial.h);
    app.life.agents[0].food = 37;
    app.life.agents[0].wood = 2;
    assert.deepEqual(app.read().h, initial.h);
    app.visibility(true);
    assert.deepEqual(app.read().h, ridge);
    assert.equal(app.read().life.agents[0].food, 37);
    assert.equal(app.read().life.agents[0].wood, 2);
    assert.equal(app.refreshes(), 1);
    assert.equal(app.timers.size, 0);
    assert.equal(app.canvas.captured.size, 0);

    // Restart from the same origin's saved storage, without a pointerup.
    const reopened = launch(app.storage);
    assert.deepEqual(reopened.terrain(), ridge);
    assert.equal(reopened.life.agents[0].food, 37);
    assert.equal(reopened.life.agents[0].wood, 2);
    assert.deepEqual(reopened.read().trees, initial.trees);
    reopened.render(100);

    // A late event from the interrupted touch cannot affect the next stroke.
    app.visibility(false);
    app.touch("pointerdown", 2, 380, 350);
    const next = app.terrain();
    app.touch("pointermove", 1, 520, 350);
    app.touch("pointerup", 1, 520, 350);
    assert.deepEqual(app.terrain(), next);
    assert.equal(app.refreshes(), 1);
    app.touch("pointermove", 2, 420, 350);
    assert.notDeepEqual(app.terrain(), next);
    app.touch("pointerup", 2, 420, 350);
    assert.equal(app.refreshes(), 2);
    assert.equal(app.timers.size, 1);
    app.visibility(true);
    assert.equal(app.timers.size, 0);
    assert.deepEqual(app.read().h, app.terrain());
  });

  it("also clears pinch state and saves on pagehide", () => {
    const app = launch();
    app.get("sculpt-tab").onclick?.();
    app.touch("pointerdown", 1);
    app.touch("pointerdown", 2, 440, 350);
    const ridge = app.terrain();
    app.window.emit("pagehide");
    assert.equal(app.canvas.captured.size, 0);
    assert.equal(app.timers.size, 0);
    assert.deepEqual(app.read().h, ridge);
    const reopened = launch(app.storage);
    assert.deepEqual(reopened.terrain(), ridge);
    app.touch("pointerdown", 3, 400, 350);
    app.touch("pointermove", 3, 430, 350);
    assert.notDeepEqual(app.terrain(), ridge);
  });
  it("plants a published species, embeds its parameters in the island save, and restores it without the separate library", { timeout: 20_000 }, () => {
    const before = launch();
    const design = before.design.make({ name: "Atlas tree", leaf: "#c94f62", bark: "#594124", params: { seed: 843, form: "coastal", points: 200, shape: { width: 1.18, base: .32, lean: .4, depth: .85, bands: [.3,.7,1,.9,.7,.4,.2] } } });
    const storageAPI = { getItem: (k: string) => before.storage.get(k) ?? null, setItem: (k: string, v: string) => before.storage.set(k, v) };
    before.design.publish(storageAPI, design);
    const old = before.read();
    old.h = old.h.map(() => 3.25);
    old.trees = [];
    before.storage.set(key, JSON.stringify(old));
    const app = launch(before.storage, "?species=" + design.id);
    assert.equal(app.get("species-select").value, design.id);
    assert.equal(app.get("species-picker").hidden, false);
    app.touch("pointerdown", 1, 400, 350);
    app.touch("pointermove", 1, 440, 360);
    app.visibility(true);
    const stored = app.read();
    assert.ok(stored.trees.length > 0);
    assert.ok(stored.trees.every((t: [number,number,number,number,string]) => t[4] === design.id));
    assert.deepEqual(stored.species, [JSON.parse(JSON.stringify(design))]);
    before.storage.delete(before.design.KEY);
    const reopened = launch(before.storage);
    assert.deepEqual(reopened.read().trees, stored.trees);
    assert.deepEqual(reopened.read().species, stored.species);
    reopened.render(100);
  });
});

describe("Island Studio expedition lifecycle", () => {
  it("continues paid construction once per sailing frame across reload and return", { timeout: 60_000 }, () => {
    const initial = launch();
    const saved = initial.read();
    saved.h.fill(3.25);
    saved.trees = [];
    saved.life.adventure = null;
    Object.assign(saved.life.agents[0], { x: 0, z: 0, home: "home-1", food: 100, water: 100 });
    saved.life.houses = [{ id: "home-1", kind: "home", owner: "person-1", x: 0, z: 0, porch: true }];
    initial.storage.set(key, JSON.stringify(saved));

    let app = launch(initial.storage);
    app.get("life-count").onclick?.();
    const build = app.get("civic-pane-homes").children
      .flatMap(row => row.children).find(button => button.textContent === "Build");
    assert.ok(build?.onclick);
    build.onclick();
    const paid = app.read().life;
    assert.equal(paid.houses[0].building.trade, "orchard");
    assert.equal(paid.houses[0].building.done, 0);
    assert.equal(paid.strategy.timber, saved.life.strategy.timber - 3);
    assert.equal(paid.strategy.stone, saved.life.strategy.stone - 1);

    let now = 0;
    const frames = (count: number) => {
      for (let i = 0; i < count; i++) app.render(now += 50);
    };
    const depart = () => {
      app.get("chart-toggle").onclick?.();
      app.get("chart-list").children[0].children[1].onclick?.();
      assert.equal(app.get("passage").hidden, false);
    };
    const arrive = (x: number, y: number) => {
      app.get("passage-map").emit("pointerdown", { pointerId: 1, clientX: x, clientY: y });
      const start = now, clock = app.read().life.clock;
      while (!app.get("passage").hidden && now - start < 15_000) frames(1);
      assert.equal(app.get("passage").hidden, true);
      assert.ok(Math.abs(app.read().life.clock - clock - (now - start) / 1000) < 1e-8);
    };
    depart();
    frames(65);
    const outbound = app.read();
    assert.equal(outbound.passage.id, "windward");
    assert.equal(outbound.atlas.active, "home");
    assert.ok(outbound.life.houses[0].building.done > 0);
    app.window.emit("pagehide");
    const checkpoint = app.read();
    assert.ok(Math.abs(checkpoint.life.clock - paid.clock - 3.25) < 1e-8);

    app = launch(app.storage);
    now = 0;
    assert.deepEqual(app.read().life.houses, checkpoint.life.houses);
    assert.equal(app.read().life.clock, checkpoint.life.clock);
    arrive(560, 113);
    assert.equal(app.read().atlas.active, "windward");
    depart();
    const away = app.read();
    app.get("pause").onclick?.();
    frames(65);
    app.window.emit("pagehide");
    assert.deepEqual(app.read().life, away.life);
    app.get("pause").onclick?.();
    frames(80);
    app.window.emit("pagehide");
    const returning = app.read();
    assert.ok(Math.abs(returning.life.clock - away.life.clock - 4) < 1e-8);
    assert.equal(returning.atlas.worlds.windward.life.clock, away.atlas.worlds.windward.life.clock);
    app = launch(app.storage);
    now = 0;
    assert.equal(app.read().passage.id, "home");
    arrive(240, 587);
    const home = app.read();
    assert.equal(home.atlas.active, "home");
    assert.equal(home.passage, null);
    assert.equal(home.life.houses.length, 1);
    assert.equal(home.life.houses[0].trade, "orchard");
    assert.equal(home.life.houses[0].building, undefined);
    assert.equal(home.life.strategy.timber, paid.strategy.timber);
    assert.equal(home.life.strategy.stone, paid.strategy.stone);
  });

  it("keeps the home island intact through an expedition, reload, discovery and return", { timeout: 60_000 }, () => {
    const app=launch();
    app.render(100);
    app.get("chart-toggle").onclick?.();
    assert.equal(app.get("chart-screen").hidden,false);
    const first=app.get("chart-list").children[0].children[1];
    assert.equal(first.textContent,"Sail");
    first.onclick?.();
    const before=app.read();
    assert.equal(before.atlas.active,"home");
    for(let i=1;i<=12;i++)app.render(100+i*350);
    assert.equal(app.read().atlas.active,"home");
    app.get("passage-map").emit("pointerdown",{pointerId:1,clientX:560,clientY:113});
    for(let i=1;i<=85;i++)app.render(4300+i*120);
    assert.equal(app.read().atlas.active,"windward");
    assert.deepEqual(app.read().h,before.h);
    assert.deepEqual(app.read().trees,before.trees);
    assert.equal(app.life.agents.length,4);
    assert.equal(app.get("island-title").textContent,"Windward Isle");
    const firstSite=app.get("field-markers").children[0];
    assert.equal(firstSite.textContent,"Sheltered grove");
    // Put the explorer at the feature to isolate the UI/observation and save transaction from route speed.
    app.life.player.x=-4;app.life.player.z=-3;
    app.render(15500);
    assert.equal(app.get("field-action").textContent,"Observe");
    app.get("field-action").onclick?.();
    assert.equal(app.read().atlas.history.windward.notes.length,1);
    app.visibility(true);
    const reopened=launch(app.storage);
    assert.equal(reopened.get("island-title").textContent,"Windward Isle");
    assert.deepEqual(reopened.read().h,before.h);
    assert.ok(reopened.read().life.clock>before.life.clock);
    assert.equal(reopened.read().life.strategy.neighbours.windward.contact,true);
    assert.equal(reopened.read().atlas.history.windward.notes.length,1);
    reopened.get("chart-toggle").onclick?.();
    const returnButton=reopened.get("chart-list").children[0].children[1];
    assert.equal(returnButton.textContent,"Return home");
    returnButton.onclick?.();
    reopened.get("passage-map").emit("pointerdown",{pointerId:1,clientX:240,clientY:587});
    for(let i=1;i<=85;i++)reopened.render(i*120);
    assert.equal(reopened.read().atlas.active,"home");
    assert.deepEqual(reopened.read().h,before.h);
    assert.deepEqual(reopened.read().trees,before.trees);
    assert.equal(reopened.life.agents.length,5);
  });
});


describe("Explorer controls", () => {
  it("starts in play mode, moves by held touch, releases on backgrounding, and edits only in build mode", { timeout: 30_000 }, () => {
    const initial=launch();
    const saved=initial.read();
    saved.h=saved.h.map(()=>3.25);
    saved.trees=[];
    saved.life.adventure=undefined;
    initial.storage.set(key,JSON.stringify(saved));
    const app=launch(initial.storage);
    assert.equal(app.get("play-ui").hidden,false);
    assert.equal(app.get("dock").hidden,true);
    app.render(100);
    const joy=app.get("joystick"),start={...app.life.player},terrain=app.terrain();
    joy.emit("pointerdown",{pointerId:12,clientX:700,clientY:350});
    app.render(170);app.render(240);app.render(310);
    assert.ok(Math.hypot(start.x-app.life.player.x,start.z-app.life.player.z)>.8);
    assert.deepEqual(app.terrain(),terrain);
    app.visibility(true);
    assert.equal(joy.captured.size,0);
    const stopped={...app.life.player};
    joy.emit("pointermove",{pointerId:12,clientX:700,clientY:350});
    app.render(380);app.render(450);
    assert.equal(app.life.player.x,stopped.x);
    assert.equal(app.life.player.z,stopped.z);
    app.get("play-edit").onclick?.();
    assert.equal(app.get("play-ui").hidden,true);
    assert.equal(app.get("dock").hidden,false);
    app.touch("pointerdown",3,400,350);
    app.touch("pointermove",3,430,350);
    app.touch("pointerup",3,430,350);
    assert.notDeepEqual(app.terrain(),terrain);
    app.get("play-edit").onclick?.();
    assert.equal(app.get("play-ui").hidden,false);
  });
});
