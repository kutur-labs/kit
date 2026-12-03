// The README's examples are files that `typecheck` compiles and the tests run: each code block
// under a `<!-- demo: path -->` comment holds its file, as the formatter leaves both. Its install
// command names the ranges the peers declare, its requirements the release of effect the workspace
// pins, which is the one the tests run against, and its tables every module the package exports.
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

// An entry of one of the workspace's catalogs: `runtime` holds the versions the workspace installs,
// `peers` the ranges the package's peerDependencies read.
const catalogEntry = (catalog: "runtime" | "peers", name: string) => {
  // A range with a space in it is quoted.
  const [, quoted, plain] =
    new RegExp(String.raw`^ {4}"?${name}"?: (?:"([^"]+)"|(\S+))$`, "m").exec(
      workspace.slice(workspace.indexOf(`\n  ${catalog}:\n`)),
    ) ?? [];

  return quoted ?? plain;
};

const peerRange = (name: string) => catalogEntry("peers", name);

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
      "packages/effect-ui-stylex/test/guide/vite.config.ts",
      "packages/effect-ui-stylex/test/app/theme.ts",
      "packages/effect-ui-stylex/test/guide/page.ts",
      "packages/effect-ui-stylex/test/guide/welcome.ts",
      "packages/effect-ui-stylex/test/usage/dialog.ts",
      "packages/effect-ui-stylex/test/guide/tone.ts",
      "packages/effect-ui-stylex/test/usage/input.ts",
      "packages/effect-ui-stylex/test/usage/checkbox.ts",
      "packages/effect-ui-stylex/test/guide/restyle.ts",
      "packages/effect-ui-stylex/test/app/dialog.ts",
      "packages/effect-ui-stylex/test/guide/region.ts",
      "packages/effect-ui-stylex/test/guide/vitest.browser.config.ts",
      "packages/effect-ui-stylex/test/app/dialog-audit.ts",
      "packages/effect-ui-stylex/test/guide/playwright.ts",
    ]);
  });

  // A block written into the README alone would be compiled by nothing.
  it("shows no TypeScript but its examples", () => {
    expect(readme.match(/^```(?:ts|tsx|typescript)$/gm)).toHaveLength(demos.length);
  });

  it.each(demos)("shows $file as it is", ({ file, code }) => {
    expect(code).toBe(readFileSync(path.join(root, file), "utf8"));
  });

  // Effect UI is part of effect, so the release of effect is the release of Effect UI.
  it("names the release of effect the workspace tests with", () => {
    expect(/tested with effect (\d+\.\d+\.\d+)\./.exec(readme)?.[1]).toBe(
      catalogEntry("runtime", "effect"),
    );
  });

  it("requires the oldest release of effect the peer range takes", () => {
    const [, oldest = "", major = ""] =
      /Effect (\d+\.\d+\.\d+) or a later (\d+)\.x release/.exec(readme) ?? [];

    expect({ range: `^${oldest}`, major }).toEqual({
      range: peerRange("effect"),
      major: oldest.split(".")[0],
    });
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
      effect: peerRange("effect"),
      unplugin: unpluginPeers.unplugin,
      vite: peerRange("vite"),
    });
  });

  it("lists every module the package exports", () => {
    const { exports } = Schema.decodeSync(
      Schema.fromJsonString(
        Schema.Struct({ exports: Schema.Record(Schema.String, Schema.String) }),
      ),
    )(readFileSync(path.join(import.meta.dirname, "../package.json"), "utf8"));

    expect(
      Array.from(
        readme.matchAll(/^\| `(\/[\w.-]+)` +\|/gm),
        ([, module = ""]) => `.${module}`,
      ).sort(),
    ).toEqual(Object.keys(exports).sort());
  });
});
