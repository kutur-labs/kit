// The README's examples are files that `typecheck` compiles and the tests run: each code block
// under a `<!-- demo: path -->` comment holds its file, as the formatter leaves both. Its install
// command names the commit of Effect UI this package is tested with, the one the workspace pins.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = path.join(import.meta.dirname, "../../..");

const readme = readFileSync(path.join(import.meta.dirname, "../README.md"), "utf8");

const demos = [...readme.matchAll(/^<!-- demo: (\S+) -->\n\n```ts\n([\s\S]*?)^```$/gm)].map(
  ([, file = "", code = ""]) => ({ file, code }),
);

// The snapshots pnpm-workspace.yaml's overrides install, one per package of Effect UI. Every
// snapshot is version 0.0.0, so the URL alone says which commit the tests ran against.
const pinned = [
  ...readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8").matchAll(
    /^ {2}"@effect\/ui(?:-kit)?": (https:\/\/pkg\.pr\.new\/\S+@([0-9a-f]{40}))$/gm,
  ),
].map(([, url = "", commit = ""]) => ({ url, commit }));

describe("README", () => {
  it("has its examples", () => {
    expect(demos.map(({ file }) => file)).toEqual([
      "packages/effect-ui-stylex-theme/test/app/project.ts",
      "packages/effect-ui-stylex-theme/test/app/brand.stylex.ts",
      "packages/effect-ui-stylex-theme/test/app/presets.ts",
    ]);
  });

  it.each(demos)("shows $file as it is", ({ file, code }) => {
    expect(code).toBe(readFileSync(path.join(root, file), "utf8"));
  });

  it("installs Effect UI from the commit the workspace pins, and names no other", () => {
    expect(pinned).toHaveLength(2);
    expect(new Set(readme.match(/https:\/\/pkg\.pr\.new\/\S+/g))).toEqual(
      new Set(pinned.map(({ url }) => url)),
    );
    expect(new Set(readme.match(/\b[0-9a-f]{40}\b/g))).toEqual(
      new Set(pinned.map(({ commit }) => commit)),
    );
  });
});
