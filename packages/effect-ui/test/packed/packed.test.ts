// The package as it publishes: packed with pnpm, which runs its build and applies
// `publishConfig`, and installed with @kutur-kit/strict-css, packed the same way, into an app
// outside the workspace. The app uses the Vite preset and draws a Button and a Dialog. What the
// workspace's own tests cannot see is here: an export that points at a file the tarball lacks, a
// declaration that does not resolve, a peer that is not declared, a compiled module that draws a
// class its stylesheet has no rule for.
import { execFile, execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { elements, type Rendered } from "../html.ts";

const packageRoot = fileURLToPath(new URL("../..", import.meta.url));

const kit = path.join(packageRoot, "../..");

const Versions = Schema.Record(Schema.String, Schema.String);

const Catalogs = Schema.fromJsonString(Schema.Struct({ runtime: Versions, tooling: Versions }));

const Built = Schema.Struct({ types: Schema.String, default: Schema.String });

const Exports = Schema.Record(Schema.String, Schema.Union([Schema.String, Built]));

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    packageManager: Schema.optional(Schema.String),
    exports: Schema.optional(Exports),
    publishConfig: Schema.optional(Schema.Struct({ exports: Schema.optional(Exports) })),
  }),
);

const Packed = Schema.fromJsonString(Schema.Struct({ filename: Schema.String }));

interface Ran {
  readonly code: number;
  /** What it printed to standard output. */
  readonly output: string;
  readonly errors: string;
}

const run = (command: string, args: ReadonlyArray<string>, cwd: string): Promise<Ran> =>
  new Promise((resolve) => {
    execFile(
      command,
      [...args],
      { cwd, env: { ...process.env, NO_COLOR: "1" }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        resolve({
          code: error === null ? 0 : Number(error.code ?? 1),
          output: stdout,
          errors: stderr,
        });
      },
    );
  });

const pinned = (from: typeof Versions.Type, names: ReadonlyArray<string>) =>
  Object.fromEntries(
    names.map((name) => {
      const version = from[name];

      if (version === undefined) throw new Error(`Kit's catalogs pin no version of ${name}.`);

      return [name, version];
    }),
  );

// The tarball of a workspace package, as `pnpm publish` would upload it.
const pack = (directory: string, into: string): string => {
  // The build's own output comes before the JSON, which pnpm prints last and indents, and
  // closes with a brace at the start of a line.
  const packed = execFileSync("pnpm", ["pack", "--pack-destination", into, "--json"], {
    cwd: directory,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });

  return Schema.decodeSync(Packed)(
    packed.slice(packed.search(/^\{$/m), packed.lastIndexOf("\n}") + 2),
  ).filename;
};

// The classes of the elements drawn that no rule of the stylesheet names.
const unruled = (drawn: ReadonlyArray<Rendered>, css: string): ReadonlyArray<string> => {
  const ruled = new Set(Array.from(css.matchAll(/\.([\w-]+)/g), ([, name = ""]) => name));

  return [...new Set(drawn.flatMap(({ classes }) => classes))].filter((name) => !ruled.has(name));
};

const buttonNamed = (drawn: ReadonlyArray<Rendered>, text: string) =>
  drawn.find((element) => element.tag === "button" && element.text.includes(text));

let root = "";

// The project: its manifest and what is installed for it.
let app = "";

// The Vite root inside it, beside the examples it draws.
let site = "";

let installed: Ran = { code: -1, output: "not run", errors: "" };

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "effect-ui-packed-"));
  app = path.join(root, "app");
  site = path.join(app, "packed-app");

  const strictCss = pack(path.join(kit, "packages/strict-css"), root);
  const effectUi = pack(packageRoot, root);

  const catalogs = Schema.decodeSync(Catalogs)(
    execFileSync("pnpm", ["config", "get", "catalogs", "--json"], { cwd: kit, encoding: "utf8" }),
  );

  const { packageManager } = Schema.decodeSync(Manifest)(
    await readFile(path.join(kit, "package.json"), "utf8"),
  );

  await mkdir(path.join(app, "usage"), { recursive: true });
  await cp(path.join(packageRoot, "test/packed-app"), site, { recursive: true });
  // The examples the documentation shows, as the app's own views.
  await cp(path.join(packageRoot, "test/usage/button.ts"), path.join(app, "usage/button.ts"));
  await cp(path.join(packageRoot, "test/usage/dialog.ts"), path.join(app, "usage/dialog.ts"));
  await writeFile(
    path.join(app, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "Bundler",
        lib: ["ES2022", "DOM", "DOM.Iterable"],
        strict: true,
        exactOptionalPropertyTypes: true,
        noEmit: true,
        allowImportingTsExtensions: true,
        skipLibCheck: false,
        types: ["node"],
      },
      include: ["packed-app/*.ts", "usage/*.ts"],
    }),
  );
  await writeFile(
    path.join(app, "package.json"),
    JSON.stringify({
      name: "consumer",
      private: true,
      type: "module",
      packageManager,
      dependencies: {
        ...pinned(catalogs.runtime, ["effect", "@effect/platform-node"]),
        "@kutur-kit/effect-ui": `file:${effectUi}`,
        "@kutur-kit/strict-css": `file:${strictCss}`,
      },
      devDependencies: pinned(catalogs.tooling, ["tsrs", "vite", "@types/node"]),
    }),
  );
  // An app's own settings: no peer installed for it, and a missing or mismatched peer fails.
  // @effect/platform-node asks for redis, for its NodeRedis module alone, which nothing here
  // loads: kit's own workspace leaves it out the same way.
  await writeFile(
    path.join(app, "pnpm-workspace.yaml"),
    [
      "autoInstallPeers: false",
      "strictPeerDependencies: true",
      "peerDependencyRules:",
      "  ignoreMissing:",
      "    - redis",
      "",
    ].join("\n"),
  );

  installed = await run("pnpm", ["install", "--prefer-offline"], app);
});

afterAll(async () => {
  if (root !== "") await rm(root, { recursive: true, force: true });
});

describe("the packed package, installed outside the workspace", () => {
  it("installs with the peers it declares", () => {
    expect(installed.code, installed.output + installed.errors).toBe(0);
  });

  it("has every file its exports name, types first, and no test", async () => {
    const { publishConfig } = Schema.decodeSync(Manifest)(
      await readFile(path.join(packageRoot, "package.json"), "utf8"),
    );

    const inside = path.join(app, "node_modules/@kutur-kit/effect-ui");
    const files = new Set(await readdir(inside, { recursive: true }));

    const published = Schema.decodeSync(Manifest)(
      await readFile(path.join(inside, "package.json"), "utf8"),
    );

    const named = Object.values(publishConfig?.exports ?? {}).flatMap((entry) =>
      (Schema.is(Built)(entry) ? [entry.types, entry.default] : [entry]).map((file) =>
        file.slice(2),
      ),
    );

    expect(named.length).toBeGreaterThan(180);
    expect(named.filter((file) => !files.has(file))).toEqual([]);
    // pnpm applied `publishConfig`: the installed manifest exports the build.
    expect(published.exports).toEqual(publishConfig?.exports);
    expect([...files].filter((file) => /^(?:test|scratchpad)(?:\/|$)/.test(file))).toEqual([]);
  });

  it("type-checks the app against the published declarations", async () => {
    const checked = await run("pnpm", ["exec", "tsrs", "--noEmit", "-p", "tsconfig.json"], app);

    expect(checked).toEqual({ code: 0, output: "", errors: "" });
  });

  it("builds the app with the preset, and draws a Button and a Dialog with the build's classes", async () => {
    const built = await run("pnpm", ["exec", "vite", "build"], site);

    expect(built.code, built.output + built.errors).toBe(0);

    const server = await run(
      "pnpm",
      ["exec", "vite", "build", "-c", "vite.server.config.ts"],
      site,
    );

    expect(server.code, server.output + server.errors).toBe(0);

    const assets = await readdir(path.join(site, "dist/assets"));
    const sheet = assets.find((name) => /^strict-\w+\.css$/.test(name)) ?? "";
    const css = await readFile(path.join(site, "dist/assets", sheet), "utf8");
    const page = await run("node", ["dist-server/render.js"], site);

    expect(page.code, page.errors).toBe(0);
    expect(await readFile(path.join(site, "dist/index.html"), "utf8")).toContain(
      `<link rel="stylesheet" href="/assets/${sheet}">`,
    );

    const drawn = elements(page.output);
    const save = buttonNamed(drawn, "Save changes");
    const dialog = drawn.find((element) => element.attributes.get("role") === "dialog");

    expect(save?.classes.length).toBeGreaterThan(5);
    expect(dialog?.classes.length).toBeGreaterThan(5);
    expect(
      drawn.some(
        (element) =>
          element.text.includes("Rename the project") &&
          element.ancestors.some((around) => around === dialog),
      ),
    ).toBe(true);
    // Every class of the page is one of this build's stylesheet.
    expect(unruled(drawn, css)).toEqual([]);
    // The app compiled the package's style modules with its own: short names, and only the
    // looks the page draws. The package's own stylesheet has every component's.
    expect(css.length).toBeLessThan(
      (await readFile(path.join(app, "node_modules/@kutur-kit/effect-ui/dist/strict.css"), "utf8"))
        .length / 2,
    );
  });

  it("draws a Button with no plugin, from the compiled modules and the package's stylesheet", async () => {
    const page = await run("node", ["plain.ts"], site);

    expect(page.code, page.errors).toBe(0);

    const drawn = elements(page.output);
    const save = buttonNamed(drawn, "Save changes");

    const css = await readFile(
      path.join(app, "node_modules/@kutur-kit/effect-ui/dist/strict.css"),
      "utf8",
    );

    expect(save?.classes.length).toBeGreaterThan(5);
    expect(unruled(drawn, css)).toEqual([]);
  });
});
