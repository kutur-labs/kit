// Vitest with the plugin in its config, run on test/vitest-app: a test file may make a look, and
// what a build refuses fails the test file that loads the module, with the build's sentence.

import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";

const root = fileURLToPath(new URL("../vitest-app", import.meta.url));

const vitest = fileURLToPath(new URL("../../node_modules/vitest/vitest.mjs", import.meta.url));

let output = "";

let status: number | string | null | undefined;

const ran = (
  directory: string,
  env: Readonly<Record<string, string>> = {},
): Promise<{ readonly output: string; readonly status: number | string | null | undefined }> =>
  new Promise((done) => {
    execFile(
      process.execPath,
      [vitest, "run", "--root", directory, "--reporter", "verbose"],
      { env: { ...process.env, ...env, NO_COLOR: "1", FORCE_COLOR: "0" } },
      (error, stdout, stderr) => {
        done({ output: `${stdout}\n${stderr}`, status: error === null ? 0 : error.code });
      },
    );
  });

beforeAll(async () => {
  ({ output, status } = await ran(root));
}, 120_000);

// A project of its own, for a test that edits a file between two runs.
const edited = fileURLToPath(new URL(`../.cases/vitest-edit-${process.pid}`, import.meta.url));

afterAll(() => rm(edited, { recursive: true, force: true }));

describe("vitest with the plugin", () => {
  it("runs a test file that imports compiled looks and makes one of its own", () => {
    expect(output).toMatch(/✓ ok\.test\.ts > imports a style module as its compiled exports/);
    expect(output).toMatch(
      /✓ ok\.test\.ts > makes a look inside a test, under the names the compiled look of the same content has/,
    );
    expect(output).toMatch(
      /✓ ok\.test\.ts > draws a compiled recipe, and refuses a prop that is no case of it/,
    );
    expect(output).toMatch(
      /✓ ok\.test\.ts > finds in Sheet\.css\(\) a rule for every class of a compiled look/,
    );
    expect(output).toMatch(
      /✓ ok\.test\.ts > gives Sheet\.css\(look\) the rules of the compiled module that made the look/,
    );
    expect(output).toMatch(
      /✓ ok\.test\.ts > lists in Sheet\.classes\(\) every class of a compiled look, with what it declares/,
    );
    expect(output).toContain("Tests  8 passed (8)");
  });

  it("fails the test file that imports a token from a style module", () => {
    expect(output).toMatch(
      /FAIL {2}build-only\.test\.ts \[ build-only\.test\.ts \]\nError: SC103 BuildOnlyImport: \S+build-only\.test\.ts imports ink from \S+looks\.css\.ts\. ink is a token group, which exists while styles are built/,
    );
  });

  it("fails the test file that loads an ordinary module which makes a look", () => {
    expect(output).toMatch(
      /FAIL {2}authoring\.test\.ts \[ authoring\.test\.ts \]\nError: SC104 AuthoringInBundle: \S+made\.ts imports Look\./,
    );
  });

  it("compiles a style module again in the next run, after an edit of a file it imports", async () => {
    // Vitest keeps transformed modules on disk by each module's own text. The style module's
    // text does not change here: what it imports does.
    const shade = (hex: string) => `export const shade = "${hex}";\n`;

    await mkdir(edited, { recursive: true });
    await Promise.all(
      Object.entries({
        "vitest.config.ts": `import { defineConfig } from "vitest/config";\n\nimport { strictCss } from "../../../src/Vite.ts";\n\nexport default defineConfig({ plugins: [strictCss()], test: { include: ["*.test.ts"] } });\n`,
        "shade.ts": shade("#102030"),
        "looks.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nimport { shade } from "./shade.ts";\n\nexport const card = Look.make({ color: shade });\n`,
        "reads.test.ts": `import * as Sheet from "@kutur-kit/strict-css/Sheet";\nimport { expect, it } from "vitest";\n\nimport { card } from "./looks.css.ts";\n\nit("draws the shade", () => {\n  expect(Sheet.css()).toContain(\`.\${String(card)}{color:\${process.env["SHADE"] ?? ""}}\`);\n});\n`,
      }).map(([name, text]) => writeFile(path.join(edited, name), text)),
    );

    const first = await ran(edited, { SHADE: "#102030" });

    await writeFile(path.join(edited, "shade.ts"), shade("#405060"));

    const second = await ran(edited, { SHADE: "#405060" });

    expect(first.output).toContain("Tests  1 passed (1)");
    expect(second.output).toContain("Tests  1 passed (1)");
  }, 120_000);

  it("fails the test file that loads a look the build refuses by itself", () => {
    expect(output).toMatch(
      /FAIL {2}inactive\.test\.ts \[ inactive\.test\.ts \]\nError: SC114 Unresolved: \S*inactive\.css\.ts dimmed, at rest: Contrast\.inactive/,
    );
  });

  it("imports two surfaces of one label from two modules, and refuses a copy under another", () => {
    expect(output).toMatch(
      /✓ badge\.test\.ts > imports two surfaces of one label from two modules, each its own/,
    );
    expect(output).toMatch(
      /FAIL {2}copy\.test\.ts \[ copy\.test\.ts \]\nError: SC123 DuplicateSurface: The surfaces badge in badge-a\.css\.ts and panel in copy\.css\.ts are written alike: the same fill, ink, states and themes\. Keep one, and import it where the other is drawn\./,
    );
  });

  it("imports looks of two token groups of one label, and refuses a copy under that label", () => {
    expect(output).toMatch(
      /✓ text\.test\.ts > imports looks of two groups of one label from two modules, each its own/,
    );
    expect(output).toMatch(
      /FAIL {2}tint-copy\.test\.ts \[ tint-copy\.test\.ts \]\nError: SC124 DuplicateGroup: The token groups tint in tint-a\.css\.ts and tint in tint-copy\.css\.ts are written alike under one label, so they are one group: a theme of either sets both\. Keep one and import it where the other is read, or give one another label to theme the two apart\./,
    );
  });

  it("fails the test file that loads a style module with a mixed export", () => {
    expect(output).toMatch(
      /FAIL {2}mixed\.test\.ts \[ mixed\.test\.ts \]\nError: SC102 MixedExport: \S+mixed\.css\.ts: the export theme holds a look at theme\.look/,
    );
    expect(status).toBe(1);
  });
});
