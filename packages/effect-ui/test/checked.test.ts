// @vitest-environment node
// The build's checks of @kutur-kit/strict-css over the app the browser tests draw: every style
// module of test/app as one app, which draws both schemes. Among them `<html>` holds the scheme
// the user chose beside a region of the dark scheme, as the READMEs write both: `<html>` lies on
// no region, and was read on it at 1.04:1 (strict-css scratchpad/verify-b2-author p1).
import { spawnSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

describe("the test app", () => {
  // A process of its own, which starts Node and runs every style module of the app.
  it("is taken by every check of the build", { timeout: 60_000 }, () => {
    const run = spawnSync("pnpm", ["exec", "strict-css", "check", "test/app"], {
      cwd: path.join(import.meta.dirname, ".."),
      encoding: "utf8",
    });

    expect(`${run.stdout}${run.stderr}`).toMatch(/^strict-css: \d+ style modules, nothing refused/);
    expect(run.status).toBe(0);
  });
});

describe("the components' style modules", () => {
  // Round contracts2: an arrow made again with Part.make of its key, in place of Part.also,
  // passed every test but the browser's (SC125 is the build's, and no unit test builds `src`).
  it("are taken by every check of the build", { timeout: 60_000 }, () => {
    const run = spawnSync("pnpm", ["exec", "strict-css", "check", "src"], {
      cwd: path.join(import.meta.dirname, ".."),
      encoding: "utf8",
    });

    expect(`${run.stdout}${run.stderr}`).toMatch(/^strict-css: \d+ style modules, nothing refused/);
    expect(run.status).toBe(0);
  });
});
