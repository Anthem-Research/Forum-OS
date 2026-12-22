import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("Classic cloud treasure quest", () => {
  for (const target of [0, 1, 2]) {
    it("completes the adventure via actual walking routes for cloud " + target, () => {
      const script = fileURLToPath(new URL("../scripts/test-classic-cloud-quest.cjs", import.meta.url));
      const output = execFileSync(process.execPath, [script, String(target)], { encoding: "utf8" });
      expect(output).toContain("PASS Classic integration");
    }, 15000);
  }
});
