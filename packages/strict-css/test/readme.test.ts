// The README's examples are files that `typecheck` compiles and test/guide.test.ts runs: each
// code block under a `<!-- demo: path -->` comment holds its file, as the formatter leaves both.
// Its requirements name the release of effect the workspace pins, its table every module the
// package exports, and its size the size test/budget.test.ts holds the runtime to.
import { readFileSync } from "node:fs";
import path from "node:path";

import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { groups } from "../src/internal/table.ts";

const root = path.join(import.meta.dirname, "../../..");

const readme = ["README.md", "reference.md"]
  .map((file) => readFileSync(path.join(import.meta.dirname, "..", file), "utf8"))
  .join("\n");

const demos = [...readme.matchAll(/^<!-- demo: (\S+) -->\n\n```ts\n([\s\S]*?)^```$/gm)].map(
  ([, file = "", code = ""]) => ({ file, code }),
);

const { exports: modules } = Schema.decodeSync(
  Schema.fromJsonString(Schema.Struct({ exports: Schema.Record(Schema.String, Schema.String) })),
)(readFileSync(path.join(import.meta.dirname, "../package.json"), "utf8"));

describe("README", () => {
  it("has its examples", () => {
    expect(demos.map(({ file }) => file)).toEqual([
      "packages/strict-css/test/guide/intro.css.ts",
      "packages/strict-css/test/guide/intro.ts",
      "packages/strict-css/test/guide/tokens.css.ts",
      "packages/strict-css/test/guide/button.css.ts",
      "packages/strict-css/test/guide/button.ts",
      "packages/strict-css/test/guide/page.css.ts",
      "packages/strict-css/test/guide/page.ts",
      "packages/strict-css/test/guide/danger.css.ts",
      "packages/strict-css/test/guide/danger.ts",
      "packages/strict-css/test/guide/tabs.css.ts",
      "packages/strict-css/test/guide/tabs.ts",
      "packages/strict-css/test/guide/meter.css.ts",
      "packages/strict-css/test/guide/meter.ts",
      "packages/strict-css/test/guide/gallery.css.ts",
      "packages/strict-css/test/guide/rules.css.ts",
      "packages/strict-css/test/guide/vite.config.ts",
      "packages/strict-css/test/guide/server.ts",
      "packages/strict-css/test/guide/vitest.config.ts",
      "packages/strict-css/test/guide/static.ts",
      "packages/strict-css/test/guide/audit/geometry.ts",
      "packages/strict-css/test/guide/audit/vitest.browser.config.ts",
      "packages/strict-css/test/guide/audit/page.test.ts",
      "packages/strict-css/test/guide/audit/playwright.ts",
      "packages/strict-css/test/guide/rejected.ts",
      "packages/strict-css/test/guide/lint.ts",
      "packages/strict-css/test/guide/text.ts",
    ]);
  });

  // A block written into the README alone would be compiled by nothing.
  it("shows no TypeScript but its examples", () => {
    expect(readme.match(/^```(?:ts|tsx|typescript)$/gm)).toHaveLength(demos.length);
  });

  it.each(demos)("shows $file as it is", ({ file, code }) => {
    expect(code).toBe(readFileSync(path.join(root, file), "utf8"));
  });

  it("names the release of effect the workspace tests with", () => {
    const pinned = /^ {4}effect: (\d+\.\d+\.\d+)$/m.exec(
      readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8"),
    )?.[1];

    expect(pinned).toBeDefined();
    expect(/tested with effect (\d+\.\d+\.\d+)\./.exec(readme)?.[1]).toBe(pinned);
  });

  // The longhands are the generated table's, which the README points to; the groups are
  // written by hand, and the README is where an author learns them.
  it("lists every group of longhands, and names the table of the longhands", () => {
    const names = Object.keys(groups);

    expect(names.length).toBeGreaterThan(10);
    expect(names.filter((name) => !readme.includes(`\`${name}\``))).toEqual([]);
    expect(readme).toContain("src/internal/properties.ts");
  });

  it("lists every module the package exports", () => {
    const named = Object.keys(modules).map((name) => `@kutur-kit/strict-css${name.slice(1)}`);

    expect(named.filter((name) => !readme.includes(`\`${name}\``))).toEqual([]);
  });
});
