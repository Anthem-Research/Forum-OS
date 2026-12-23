import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import assert from "node:assert/strict";
import { describe, it } from "vitest";

const key = "parc.mindatlas.studio.terrain.v1";

type TestEvent = { type: string; preventDefault(): void; [key: string]: unknown };
type LifeBridge = { heights(): Float32Array };
type Life = { refresh(): void; agents: { food: number; wood: number }[] };

class Events {
  handlers = new Map<string, ((event: TestEvent) => void)[]>();
  addEventListener(type: string, handler: (event: TestEvent) => void) {
    this.handlers.set(type, [...(this.handlers.get(type) || []), handler]);
  }
  emit(type: string, event = {}) {
    for (const handler of this.handlers.get(type) || []) handler({ type, preventDefault() {}, ...event });
  }
}

function launch(storage = new Map<string, string>()) {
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
    style = {}; textContent = ""; hidden = true; disabled = false;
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
  const document = Object.assign(new Events(), { hidden: false, getElementById: get, querySelectorAll: () => [] });
  const window = new Events();
  const timers = new Map<number, () => void>();
  let timer = 0;
  let nextFrame: ((time: number) => void) | undefined;
  const context = createContext({
    document, window, console, devicePixelRatio: 1,
    localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) },
    setTimeout: (fn: () => void) => { timers.set(++timer, fn); return timer; },
    clearTimeout: (id: number) => timers.delete(id),
    requestAnimationFrame: (fn: (time: number) => void) => { nextFrame = fn; return 1; }, cancelAnimationFrame() {},
  });
  const script = (name: string) => runInContext(readFileSync(new URL("../public/" + name, import.meta.url), "utf8"), context);
  for (const name of ["botany.js", "world-design.js"]) script("design-engine/" + name);
  for (const name of ["terrain.js", "life.js", "life-art.js", "illustration.js"]) script("mind-atlas-studio/" + name);

  // Observe actual terrain and settlers through the existing life bridge.
  let bridge!: LifeBridge, life!: Life;
  let refreshes = 0;
  const create: (bridge: LifeBridge, saved: unknown) => Life = context.IslandLife.create;
  context.IslandLife.create = (b: LifeBridge, saved: unknown) => {
    bridge = b;
    life = create(b, saved);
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
  return { storage, canvas, timers, touch, visibility, window, read, terrain, life, refreshes: () => refreshes, render: (now: number) => { assert.ok(nextFrame); nextFrame(now); } };
}

describe("Island Studio background persistence", () => {
  it("commits a half-finished ridge and settlers before any debounce can fire", { timeout: 20_000 }, () => {
    const app = launch();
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
});
