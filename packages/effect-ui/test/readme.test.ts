// The README's examples are files that `typecheck` compiles and the tests run: each code block
// under a `<!-- demo: path -->` comment holds its file, as the formatter leaves both. Its install
// command names the commit of Effect UI this package is tested with, the one the workspace pins,
// and the ranges the peers declare.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = path.join(import.meta.dirname, "../../..");

const readme = readFileSync(path.join(import.meta.dirname, "../README.md"), "utf8");

const demos = [...readme.matchAll(/^<!-- demo: (\S+) -->\n\n```ts\n([\s\S]*?)^```$/gm)].map(
  ([, file = "", code = ""]) => ({ file, code }),
);

const workspace = readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8");

// The snapshots pnpm-workspace.yaml's overrides install, one per package of Effect UI. Every
// snapshot is version 0.0.0, so the URL alone says which commit the tests ran against.
const pinned = [
  ...workspace.matchAll(
    /^ {2}"@effect\/ui(?:-kit)?": (https:\/\/pkg\.pr\.new\/\S+@([0-9a-f]{40}))$/gm,
  ),
].map(([, url = "", commit = ""]) => ({ url, commit }));

// A range of the workspace's `peers` catalog, which the package's peerDependencies read.
const peerRange = (name: string) =>
  new RegExp(String.raw`^ {4}"${name}": (\S+)$`, "m").exec(
    workspace.slice(workspace.indexOf("\n  peers:\n")),
  )?.[1];

describe("README", () => {
  it("has its examples", () => {
    expect(demos.map(({ file }) => file)).toEqual([
      "packages/effect-ui/test/guide/vite.config.ts",
      "packages/effect-ui/test/app/theme.ts",
      "packages/effect-ui/test/usage/dialog.ts",
      "packages/effect-ui/test/guide/tone.ts",
      "packages/effect-ui/test/usage/input.ts",
      "packages/effect-ui/test/usage/checkbox.ts",
      "packages/effect-ui/test/guide/restyle.ts",
      "packages/effect-ui/test/guide/region.ts",
    ]);
  });

  // A block written into the README alone would be compiled by nothing.
  it("shows no TypeScript but its examples", () => {
    expect(readme.match(/^```(?:ts|tsx|typescript)$/gm)).toHaveLength(demos.length);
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

  // pnpm installs the latest release of a package named without a range, which strict peers
  // reject once it falls outside the one declared.
  it("installs StyleX at the ranges the peers declare", () => {
    expect(
      Object.fromEntries(
        [...readme.matchAll(/'(@stylexjs\/[\w-]+)@([^']+)'/g)].map(([, name = "", range = ""]) => [
          name,
          range,
        ]),
      ),
    ).toEqual({
      "@stylexjs/stylex": peerRange("@stylexjs/stylex"),
      "@stylexjs/unplugin": peerRange("@stylexjs/unplugin"),
    });
  });
});
