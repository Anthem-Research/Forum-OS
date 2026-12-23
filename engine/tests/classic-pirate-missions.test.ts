import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("Classic repeatable pirate missions", () => {
  it("boards a ship, sails, climbs trees, dives, completes missions and preserves progress", () => {
    const script = fileURLToPath(new URL("../scripts/test-classic-pirate-missions.cjs", import.meta.url));
    const output = execFileSync(process.execPath, [script, "0"], { encoding: "utf8" });
    expect(output).toContain("PASS Pirate missions");
  }, 15000);
});
