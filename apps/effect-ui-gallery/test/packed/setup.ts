// Packs @kutur-kit/effect-ui-stylex and @kutur-kit/effect-ui as they would publish, and installs
// them with their peers into an app outside the workspace: exact versions from kit's catalogs,
// Effect UI from the snapshot URLs kit pins, strict peers, the pnpm store first. The test files
// then build, serve and test that app, which also gets a test that loads every module the
// components' source has.
import type { TestProject } from "vitest/node";

import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";

import { succeed } from "../run.ts";

declare module "vitest" {
  export interface ProvidedContext {
    /** The installed app: a copy of consumer/, the READMEs' examples linked in, in a temporary directory. */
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

// Packs one package and returns the tarball. pnpm pack runs the package's build, applies
// publishConfig and turns workspace and catalog ranges into versions.
const pack = async (name: string, tarballs: string) => {
  const output = await succeed(
    "pnpm",
    ["pack", "--pack-destination", tarballs, "--json"],
    join(kit, "packages", name),
  );

  // The build's own output comes before the JSON, which pnpm prints last and indents.
  const { filename } = Schema.decodeSync(
    Schema.fromJsonString(Schema.Struct({ filename: Schema.String })),
  )(output.slice(output.search(/^\{$/m)));

  return filename;
};

// A test for the app, written from the components' source: it imports every module
// @kutur-kit/effect-ui has and reads every value each exports. The package publishes each file of
// src/ as an entry of its own, and the README's examples import a few, so a tarball that lost
// another module, or shipped one that no longer loads or whose declarations no longer resolve,
// would otherwise pass.
const componentModulesTest = async () => {
  const src = join(kit, "packages/effect-ui/src");

  const modules = await Promise.all(
    (await readdir(src))
      .filter((file) => file.endsWith(".ts"))
      .sort()
      .map(async (file) => ({
        name: file.slice(0, -".ts".length),
        values: Array.from(
          (await readFile(join(src, file), "utf8")).matchAll(/^export const (\w+)/gm),
          ([, value = ""]) => value,
        ),
      })),
  );

  return [
    "// Written by kit's test/packed/setup.ts: every module of @kutur-kit/effect-ui and every value it exports.",
    ...modules.map(
      ({ name }, index) => `import * as m${index} from "@kutur-kit/effect-ui/${name}";`,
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
    `it("loads each of the ${modules.length} modules of @kutur-kit/effect-ui with every value its source exports", () => {`,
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
  const stylex = await pack("effect-ui-stylex", tarballs);
  const components = await pack("effect-ui", tarballs);
  const catalogs = Schema.decodeSync(Catalogs)(setting("catalogs"));

  // Every Effect UI snapshot is version 0.0.0, so the app installs both from the URLs that name
  // the commit, as the packages' READMEs tell it to.
  const snapshots = pinned(
    Schema.decodeSync(Schema.fromJsonString(Versions))(setting("overrides")),
    ["@effect/ui", "@effect/ui-kit"],
    "overrides",
  );

  // The links under src/ become copies of the files they point at: the READMEs' examples.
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
        ...snapshots,
        ...pinned(catalogs.runtime, ["@stylexjs/stylex", "effect"], "catalogs"),
        "@kutur-kit/effect-ui": `file:${components}`,
        "@kutur-kit/effect-ui-stylex": `file:${stylex}`,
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
  await writeFile(join(consumer, "src/modules.test.ts"), await componentModulesTest());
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
