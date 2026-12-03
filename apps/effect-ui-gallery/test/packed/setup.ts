// Packs @kutur-kit/effect-ui-stylex as it would publish, and installs it with its peers into an
// app outside the workspace: exact versions from kit's catalogs, strict peers, the pnpm store
// first. Effect UI comes with effect. The test files then build, serve and test that app, which
// also gets a test that loads every module the package exports.
import type { TestProject } from "vitest/node";

import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";

import { succeed } from "../run.ts";

declare module "vitest" {
  export interface ProvidedContext {
    /** The installed app: a copy of consumer/, the README's examples linked in, in a temporary directory. */
    consumer: string;
  }
}

const kit = fileURLToPath(new URL("../../../../", import.meta.url));

const Versions = Schema.Record(Schema.String, Schema.String);

type Versions = typeof Versions.Type;

const Catalogs = Schema.fromJsonString(
  Schema.Struct({ runtime: Versions, tooling: Versions, testing: Versions }),
);

// A setting of kit's workspace, as pnpm reads it.
const setting = (name: string) =>
  execFileSync("pnpm", ["config", "get", name, "--json"], { cwd: kit, encoding: "utf8" });

const pinned = (from: Versions, names: ReadonlyArray<string>, source: string) =>
  Object.fromEntries(
    names.map((name) => {
      const version = from[name];

      if (version === undefined) throw new Error(`Kit's ${source} pin no version of ${name}.`);

      return [name, version];
    }),
  );

const Manifest = Schema.fromJsonString(Schema.Struct({ packageManager: Schema.String }));

const packageRoot = join(kit, "packages/effect-ui-stylex");

// In the workspace an export is the path of its source file.
const Exports = Schema.fromJsonString(
  Schema.Struct({ exports: Schema.Record(Schema.String, Schema.String) }),
);

// Packs the package and returns the tarball. pnpm pack runs the package's build, applies
// publishConfig and turns workspace and catalog ranges into versions.
const pack = async (tarballs: string) => {
  const output = await succeed(
    "pnpm",
    ["pack", "--pack-destination", tarballs, "--json"],
    packageRoot,
  );

  // The build's own output comes before the JSON, which pnpm prints last and indents.
  const { filename } = Schema.decodeSync(
    Schema.fromJsonString(Schema.Struct({ filename: Schema.String })),
  )(output.slice(output.search(/^\{$/m)));

  return filename;
};

// A test for the app, written from the package's manifest and source: it imports every module
// @kutur-kit/effect-ui-stylex exports, the components, the design and the mechanism, and reads
// every value each declares. Each export is a file of its own, and the README's examples import
// a few, so a tarball that lost another module, or shipped one that no longer loads or whose
// declarations no longer resolve, would otherwise pass. `/reset.css` is not a module: build.test.ts
// finds its rules in the built stylesheet.
const modulesTest = async () => {
  const { exports } = Schema.decodeSync(Exports)(
    await readFile(join(packageRoot, "package.json"), "utf8"),
  );

  const modules = await Promise.all(
    Object.entries(exports)
      .filter(([, source]) => source.endsWith(".ts"))
      .map(async ([subpath, source]) => ({
        name: subpath.slice("./".length),
        values: Array.from(
          (await readFile(join(packageRoot, source), "utf8")).matchAll(/^export const (\w+)/gm),
          ([, value = ""]) => value,
        ),
      })),
  );

  return [
    "// Written by kit's test/packed/setup.ts: every module of @kutur-kit/effect-ui-stylex and every value it exports.",
    ...modules.map(
      ({ name }, index) => `import * as m${index} from "@kutur-kit/effect-ui-stylex/${name}";`,
    ),
    'import { expect, it } from "vitest";',
    "",
    "// `never` for a value typed `any`, which a declaration that does not resolve gives its exports.",
    "type Known<Type> = 0 extends 1 & Type ? never : Type;",
    "",
    "const known = <Type>(value: Known<Type>): unknown => value;",
    "",
    "const modules: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {",
    ...modules.map(
      ({ name, values }, index) =>
        `  ${JSON.stringify(name)}: { ${values.map((value) => `${value}: known(m${index}.${value})`).join(", ")} },`,
    ),
    "};",
    "",
    `it("loads each of the ${modules.length} modules of @kutur-kit/effect-ui-stylex with every value its source exports", () => {`,
    "  const missing = Object.entries(modules).flatMap(([name, values]) =>",
    "    Object.entries(values).flatMap(([value, exported]) =>",
    "      exported === undefined ? [`${name}: ${value}`] : [],",
    "    ),",
    "  );",
    "",
    `  expect(Object.keys(modules)).toHaveLength(${modules.length});`,
    "  expect(missing).toEqual([]);",
    "});",
    "",
  ].join("\n");
};

export default async function setup(project: TestProject) {
  const root = await mkdtemp(join(tmpdir(), "effect-ui-stylex-packed-"));
  const tarballs = join(root, "tarballs");
  const consumer = join(root, "consumer");
  const tarball = await pack(tarballs);
  const catalogs = Schema.decodeSync(Catalogs)(setting("catalogs"));

  // The links under src/ become copies of the files they point at: the README's examples.
  await cp(new URL("../../consumer/", import.meta.url), consumer, {
    recursive: true,
    dereference: true,
  });
  await writeFile(
    join(consumer, "package.json"),
    JSON.stringify({
      name: "consumer",
      private: true,
      type: "module",
      // The pnpm kit installs with, whatever version is on the PATH outside the workspace.
      packageManager: Schema.decodeSync(Manifest)(await readFile(join(kit, "package.json"), "utf8"))
        .packageManager,
      dependencies: {
        ...pinned(catalogs.runtime, ["@stylexjs/stylex", "effect"], "catalogs"),
        "@kutur-kit/effect-ui-stylex": `file:${tarball}`,
      },
      devDependencies: {
        ...pinned(catalogs.tooling, ["@stylexjs/unplugin", "tsrs", "unplugin", "vite"], "catalogs"),
        ...pinned(
          catalogs.testing,
          ["@effect/vitest", "@vitest/browser-playwright", "playwright", "vitest"],
          "catalogs",
        ),
      },
    }),
  );
  await writeFile(join(consumer, "src/modules.test.ts"), await modulesTest());
  // An app's own settings: no peer installed for it, and a missing or mismatched peer fails.
  await writeFile(
    join(consumer, "pnpm-workspace.yaml"),
    [
      "autoInstallPeers: false",
      "strictPeerDependencies: true",
      "allowBuilds:",
      "  esbuild: true",
      "",
    ].join("\n"),
  );
  await succeed("pnpm", ["install", "--prefer-offline"], consumer);

  project.provide("consumer", consumer);

  return () => rm(root, { recursive: true, force: true });
}
