// The README's examples are files that `typecheck` compiles and the tests run: each code block
// under a `<!-- demo: path -->` comment holds its file, as the formatter leaves both. Its install
// command names the commit of Effect UI this package is tested with, the one the workspace pins,
// and the ranges the peers declare.
import { readFileSync } from "node:fs";
import path from "node:path";

import { Schema } from "effect";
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

// A range of the workspace's `peers` catalog, which the packages' peerDependencies read.
const peerRange = (name: string) =>
  new RegExp(String.raw`^ {4}"${name}": (\S+)$`, "m").exec(
    workspace.slice(workspace.indexOf("\n  peers:\n")),
  )?.[1];

// What StyleX's plugin asks of an app that installs it, which strict peers hold the app to. The
// plugin exports no ./package.json, so this reads the one beside its entry.
const { peerDependencies: unpluginPeers } = Schema.decodeSync(
  Schema.fromJsonString(
    Schema.Struct({ peerDependencies: Schema.Struct({ unplugin: Schema.String }) }),
  ),
)(
  readFileSync(
    path.join(import.meta.dirname, "../node_modules/@stylexjs/unplugin/package.json"),
    "utf8",
  ),
);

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

  // @effect/ui-kit is built against the @effect/ui of its own commit, and pnpm installs a
  // mismatched pair without complaint.
  it("installs both packages of Effect UI from one commit", () => {
    expect(new Set(pinned.map(({ commit }) => commit)).size).toBe(1);
  });

  // pnpm installs the latest release of a package named without a range, which strict peers
  // reject once it falls outside the one declared.
  it("installs each ranged package at the range its peer declares", () => {
    expect(
      Object.fromEntries(
        [...readme.matchAll(/'(@?[\w/-]+)@([^']+)'/g)].map(([, name = "", range = ""]) => [
          name,
          range,
        ]),
      ),
    ).toEqual({
      "@stylexjs/stylex": peerRange("@stylexjs/stylex"),
      "@stylexjs/unplugin": peerRange("@stylexjs/unplugin"),
      unplugin: unpluginPeers.unplugin,
    });
  });
});
